"""Admin document management: upload, list, preview, reprocess, delete.

Processing state machine: uploaded → processing → processed | failed
(bounded synchronous processing, idempotent re-runs, no duplicate vectors).
"""

from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, UploadFile, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from config import settings
from database import get_db
from dependencies import get_client_ip, get_current_admin, require_super_admin
from models import Admin, Document, JobStatus, ProcessingJob, ProcessingStatus
from schemas import DocumentItem, DocumentListResponse, DocumentPreview
from services import (
    document_processing,
    embedding_service,
    storage_service,
    vector_service,
)
from services.document_processing import ProcessingError
from utils import sanitize_filename

router = APIRouter(prefix="/api/admin/documents", tags=["documents"])

MAX_CHUNKS_PER_DOCUMENT = 200  # bounded serverless processing (~160k tokens)


def _file_type_of(filename: str) -> str:
    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
    if ext not in storage_service.ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="Unsupported file type. Allowed: PDF, DOCX, TXT, Markdown.",
        )
    return ext


def _start_job(db: Session, document_id: int) -> ProcessingJob:
    job = ProcessingJob(
        document_id=document_id,
        job_status=JobStatus.RUNNING,
        started_at=datetime.now(timezone.utc),
    )
    db.add(job)
    db.commit()
    db.refresh(job)
    return job


def _finish_job(
    db: Session,
    job: ProcessingJob,
    ok: bool,
    error: str | None = None,
) -> None:
    job.job_status = JobStatus.COMPLETED if ok else JobStatus.FAILED
    job.completed_at = datetime.now(timezone.utc)
    job.error_message = error
    db.commit()


def run_processing(db: Session, document: Document, job: ProcessingJob) -> Document:
    """extract → clean → chunk → embed → upsert, with failure capture."""
    document.processing_status = ProcessingStatus.PROCESSING
    db.commit()

    try:
        raw = storage_service.download(document.storage_path)
        pages = document_processing.extract_pages(raw, document.file_type)
        chunks = document_processing.chunk_pages(pages)

        if len(chunks) > MAX_CHUNKS_PER_DOCUMENT:
            raise ProcessingError(
                f"Document yields {len(chunks)} chunks which exceeds the "
                f"synchronous limit of {MAX_CHUNKS_PER_DOCUMENT}. "
                "Split the document into smaller parts."
            )

        vectors = embedding_service.embed_texts([c.text for c in chunks])

        # Idempotent: remove any previous vectors for this document first.
        vector_service.delete_document(document.id)
        vector_service.upsert_chunks(
            document_id=document.id,
            title=document.title,
            filename=document.original_filename,
            chunks=[
                {
                    "index": chunk.index,
                    "text": chunk.text,
                    "page_number": chunk.page_number,
                    "section_heading": chunk.section_heading,
                    "vector": vector,
                }
                for chunk, vector in zip(chunks, vectors)
            ],
        )

        document.processing_status = ProcessingStatus.PROCESSED
        document.chunk_count = len(chunks)
        document.extracted_page_count = len(pages)
        document.processing_error = None
        db.commit()
        _finish_job(db, job, ok=True)
    except Exception as exc:  # noqa: BLE001 - record any failure on the document
        message = str(exc)[:1500]
        document.processing_status = ProcessingStatus.FAILED
        document.processing_error = message
        db.commit()
        _finish_job(db, job, ok=False, error=message)

    db.refresh(document)
    return document


# ---------- Endpoints ----------
@router.post("/upload", response_model=DocumentItem, status_code=status.HTTP_201_CREATED)
def upload_document(
    request: Request,
    file: UploadFile = File(...),
    title: str = Form(""),
    admin: Admin = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> Document:
    ip = get_client_ip(request)
    from security import upload_limiter

    if not upload_limiter.allow(ip):
        raise HTTPException(status_code=429, detail="Too many uploads, slow down.")

    if not file.filename:
        raise HTTPException(status_code=400, detail="No file provided")

    file_type = _file_type_of(file.filename)
    max_bytes = settings.max_file_size_mb * 1024 * 1024
    raw = file.file.read(max_bytes + 1)
    if len(raw) > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File exceeds the {settings.max_file_size_mb} MB limit",
        )
    if not raw:
        raise HTTPException(status_code=400, detail="Uploaded file is empty")

    storage_path = storage_service.build_storage_path(file.filename)
    storage_service.upload(raw, storage_path, file_type)

    clean_title = title.strip() or sanitize_filename(file.filename).rsplit(".", 1)[0]
    document = Document(
        title=clean_title[:500],
        original_filename=sanitize_filename(file.filename),
        storage_path=storage_path,
        file_type=file_type,
        file_size=len(raw),
        uploaded_by=admin.id,
        processing_status=ProcessingStatus.UPLOADED,
    )
    db.add(document)
    db.commit()
    db.refresh(document)

    job = _start_job(db, document.id)
    return run_processing(db, document, job)


@router.get("", response_model=DocumentListResponse)
def list_documents(
    _: Admin = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> DocumentListResponse:
    total = db.execute(select(func.count(Document.id))).scalar_one()
    rows = db.execute(
        select(Document).order_by(Document.created_at.desc()).limit(500)
    ).scalars().all()
    return DocumentListResponse(
        items=[DocumentItem.model_validate(row) for row in rows],
        total=int(total),
    )


@router.get("/{document_id}", response_model=DocumentItem)
def get_document(
    document_id: int,
    _: Admin = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> Document:
    document = db.get(Document, document_id)
    if document is None:
        raise HTTPException(status_code=404, detail="Document not found")
    return document


@router.get("/{document_id}/preview", response_model=DocumentPreview)
def preview_document(
    document_id: int,
    _: Admin = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> DocumentPreview:
    document = db.get(Document, document_id)
    if document is None:
        raise HTTPException(status_code=404, detail="Document not found")

    try:
        raw = storage_service.download(document.storage_path)
        text, page_count, truncated = document_processing.extract_preview(
            raw, document.file_type
        )
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(status_code=422, detail=f"Preview failed: {exc}") from exc

    return DocumentPreview(
        id=document.id,
        title=document.title,
        original_filename=document.original_filename,
        file_type=document.file_type,
        extracted_text=text,
        page_count=page_count,
        chunk_count=document.chunk_count,
        processing_status=str(document.processing_status),
        truncated=truncated,
    )


@router.post("/{document_id}/reprocess", response_model=DocumentItem)
def reprocess_document(
    document_id: int,
    _: Admin = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> Document:
    document = db.get(Document, document_id)
    if document is None:
        raise HTTPException(status_code=404, detail="Document not found")

    job = _start_job(db, document.id)
    return run_processing(db, document, job)


@router.delete("/{document_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_document(
    document_id: int,
    _: Admin = Depends(require_super_admin),
    db: Session = Depends(get_db),
) -> None:
    document = db.get(Document, document_id)
    if document is None:
        raise HTTPException(status_code=404, detail="Document not found")

    # Vectors first (so no orphaned embeddings), then file, then metadata.
    try:
        vector_service.delete_document(document.id)
    except Exception:  # noqa: BLE001 - continue cleanup
        pass
    try:
        storage_service.delete(document.storage_path)
    except Exception:  # noqa: BLE001
        pass

    db.delete(document)
    db.commit()

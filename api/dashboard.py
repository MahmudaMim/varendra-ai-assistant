"""Admin dashboard statistics and activity logs."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from config import settings
from database import get_db
from dependencies import get_current_admin
from models import Admin, ChatMessage, Document, ProcessingStatus
from schemas import ActivityLogItem, ActivityLogResponse, DashboardStats, SystemStatus
from services import storage_service

router = APIRouter(prefix="/api/admin", tags=["admin"])


@router.get("/dashboard/stats", response_model=DashboardStats)
def dashboard_stats(
    _: Admin = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> DashboardStats:
    def count_documents(status: ProcessingStatus) -> int:
        return int(
            db.execute(
                select(func.count(Document.id)).where(Document.processing_status == status)
            ).scalar_one()
        )

    total_documents = int(db.execute(select(func.count(Document.id))).scalar_one())
    total_chunks = int(
        db.execute(select(func.coalesce(func.sum(Document.chunk_count), 0))).scalar_one()
    )
    total_questions = int(
        db.execute(
            select(func.count(ChatMessage.id)).where(ChatMessage.role == "user")
        ).scalar_one()
    )

    return DashboardStats(
        total_documents=total_documents,
        processed_documents=count_documents(ProcessingStatus.PROCESSED),
        processing_documents=count_documents(ProcessingStatus.PROCESSING)
        + count_documents(ProcessingStatus.UPLOADED),
        failed_documents=count_documents(ProcessingStatus.FAILED),
        total_chunks=total_chunks,
        total_visitor_questions=total_questions if settings.enable_chat_analytics else 0,
    )


@router.get("/chat-logs", response_model=ActivityLogResponse)
def chat_logs(
    limit: int = Query(default=100, ge=1, le=500),
    _: Admin = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> ActivityLogResponse:
    """Recent visitor questions and assistant replies (Activity Logs page)."""
    total = int(db.execute(select(func.count(ChatMessage.id))).scalar_one())
    rows = (
        db.execute(
            select(ChatMessage)
            .order_by(ChatMessage.created_at.desc())
            .limit(limit)
        )
        .scalars()
        .all()
    )
    return ActivityLogResponse(
        items=[ActivityLogItem.model_validate(row) for row in rows],
        total=total,
    )


@router.get("/system/status", response_model=SystemStatus)
def system_status(
    _: Admin = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> SystemStatus:
    """Non-secret configuration snapshot for the Settings page."""
    try:
        db.execute(select(Admin.id).limit(1))
        database_ok = True
    except Exception:  # noqa: BLE001
        database_ok = False

    from services.vector_service import _client as vector_client  # noqa: PLC2701

    try:
        vector_client().get_collections()  # connectivity check
        vector_backend = "qdrant-cloud" if settings.qdrant_url else "local-dev"
    except Exception:  # noqa: BLE001
        vector_backend = "unavailable"

    return SystemStatus(
        environment=settings.environment,
        database="ok" if database_ok else "error",
        storage_backend=storage_service.backend_name(),
        vector_backend=vector_backend,
        embedding_model=settings.embedding_model,
        embedding_configured=bool(settings.effective_embedding_key),
        llm_model=settings.gemini_model,
        llm_configured=bool(settings.gemini_api_key),
        top_k=settings.top_k,
        similarity_threshold=settings.similarity_threshold,
        max_file_size_mb=settings.max_file_size_mb,
        auto_create_tables=settings.auto_create_tables,
        chat_analytics=settings.enable_chat_analytics,
    )

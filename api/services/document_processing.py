"""Document processing pipeline: extract → clean → chunk.

Chunking targets: ~800 tokens (~3200 chars) with ~150 tokens (~600 chars)
overlap. Each chunk keeps its document id, page number and section heading
so retrieval can cite precise sources.
"""

from __future__ import annotations

import io
import re
from dataclasses import dataclass

# ---------- Tunables ----------
CHUNK_SIZE_TOKENS = 800
OVERLAP_TOKENS = 150
CHARS_PER_TOKEN = 4
CHUNK_SIZE = CHUNK_SIZE_TOKENS * CHARS_PER_TOKEN  # 3200 chars
OVERLAP = OVERLAP_TOKENS * CHARS_PER_TOKEN        # 600 chars
MAX_PREVIEW_CHARS = 20_000

_MD_HEADING = re.compile(r"^(#{1,6})\s+(.+?)\s*#*\s*$")
_SENTENCE_END = re.compile(r"(?<=[.!?।])\s+")


class ProcessingError(RuntimeError):
    pass


@dataclass
class PageText:
    number: int
    text: str


@dataclass
class Chunk:
    index: int
    text: str
    page_number: int | None
    section_heading: str | None


# ---------- Extraction ----------
def extract_pages(data: bytes, file_type: str) -> list[PageText]:
    """Extract text per page. Page numbers are preserved for PDFs."""
    if file_type == "pdf":
        import fitz  # PyMuPDF

        try:
            doc = fitz.open(stream=data, filetype="pdf")
        except Exception as exc:  # noqa: BLE001
            raise ProcessingError(f"Could not open PDF: {exc}") from exc
        try:
            pages = [
                PageText(number=i + 1, text=page.get_text("text") or "")
                for i, page in enumerate(doc)
            ]
        finally:
            doc.close()
        if not pages:
            raise ProcessingError("PDF contains no pages")
        if not any(p.text.strip() for p in pages):
            raise ProcessingError(
                "No extractable text found — this looks like a scanned PDF. "
                "Enable OCR or upload a text-based file."
            )
        return pages

    if file_type == "docx":
        from docx import Document as DocxDocument

        try:
            document = DocxDocument(io.BytesIO(data))
        except Exception as exc:  # noqa: BLE001
            raise ProcessingError(f"Could not open DOCX: {exc}") from exc
        parts: list[str] = [p.text for p in document.paragraphs if p.text.strip()]
        for table in document.tables:
            for row in table.rows:
                cells = [c.text.strip() for c in row.cells if c.text.strip()]
                if cells:
                    parts.append(" | ".join(cells))
        text = "\n\n".join(parts)
        if not text.strip():
            raise ProcessingError("No text could be extracted from the DOCX file")
        return [PageText(number=1, text=text)]

    if file_type in ("txt", "md"):
        try:
            text = data.decode("utf-8-sig")
        except UnicodeDecodeError:
            text = data.decode("utf-8", errors="replace")
        if not text.strip():
            raise ProcessingError("File is empty")
        return [PageText(number=1, text=text)]

    raise ProcessingError(f"Unsupported file type: {file_type}")


# ---------- Cleaning ----------
_CONTROL_CHARS = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")
_MULTI_NEWLINES = re.compile(r"\n{3,}")
_TRAILING_SPACE = re.compile(r"[ \t]+\n")


def clean_text(text: str) -> str:
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    text = _CONTROL_CHARS.sub("", text)
    text = _TRAILING_SPACE.sub("\n", text)
    text = _MULTI_NEWLINES.sub("\n\n", text)
    return text.strip()


# ---------- Headings ----------
def _detect_heading(line: str) -> str | None:
    """Markdown headings and short, punctuation-free title lines."""
    stripped = line.strip()
    if not stripped or len(stripped) > 90:
        return None

    md = _MD_HEADING.match(stripped)
    if md:
        return md.group(2).strip()

    if stripped.isupper() and len(stripped.split()) <= 12:
        return stripped.title()

    if (
        len(stripped.split()) <= 10
        and not stripped.endswith((".", ",", ";", ":"))
        and (stripped.istitle() or stripped.isupper())
    ):
        return stripped
    return None


# ---------- Chunking ----------
def _split_long(text: str, size: int = CHUNK_SIZE, overlap: int = OVERLAP) -> list[str]:
    """Split an oversized passage on sentence/word boundaries with overlap."""
    pieces: list[str] = []
    start = 0
    length = len(text)
    while start < length:
        end = min(start + size, length)
        if end < length:
            window = text[start:end]
            cut = max(
                window.rfind(". "),
                window.rfind("। "),
                window.rfind("\n"),
                window.rfind(" "),
            )
            if cut > size * 0.6:
                end = start + cut + 1
        piece = text[start:end].strip()
        if piece:
            pieces.append(piece)
        if end >= length:
            break
        start = max(end - overlap, start + 1)
    return pieces


def chunk_pages(pages: list[PageText]) -> list[Chunk]:
    """Greedy paragraph packing with overlap; tracks page + heading per chunk."""
    units: list[tuple[int, str | None, str]] = []  # (page, heading, text)
    current_heading: str | None = None

    for page in pages:
        cleaned = clean_text(page.text)
        if not cleaned:
            continue
        for block in re.split(r"\n\s*\n", cleaned):
            lines = [ln for ln in block.split("\n") if ln.strip()]
            if not lines:
                continue
            heading = _detect_heading(lines[0])
            body_lines = lines
            if heading:
                current_heading = heading
                body_lines = lines[1:]
            body = "\n".join(body_lines).strip()
            if body:
                for piece in _split_long(body) if len(body) > CHUNK_SIZE else [body]:
                    units.append((page.number, current_heading, piece))

    if not units:
        raise ProcessingError("No text units could be produced from the document")

    chunks: list[Chunk] = []
    buf: list[str] = []
    buf_len = 0
    buf_page: int | None = None
    buf_heading: str | None = None
    carry = ""

    def flush() -> None:
        nonlocal buf, buf_len, buf_page, buf_heading, carry
        if not buf:
            return
        text = (carry + "\n\n" if carry else "") + "\n\n".join(buf)
        chunks.append(
            Chunk(
                index=len(chunks),
                text=text.strip(),
                page_number=buf_page,
                section_heading=buf_heading,
            )
        )
        # tail of this chunk seeds the next one (word-boundary trimmed)
        tail = text[-OVERLAP:] if len(text) > OVERLAP else ""
        if " " in tail:
            tail = tail.split(" ", 1)[1]
        carry = tail.strip()
        buf, buf_len, buf_page, buf_heading = [], 0, None, None

    for page_no, heading, unit in units:
        unit_len = len(unit)
        if buf and buf_len + unit_len + 2 > CHUNK_SIZE:
            flush()
        if not buf:
            buf_page = page_no
            buf_heading = heading
        elif buf_heading is None and heading is not None:
            buf_heading = heading
        buf.append(unit)
        buf_len += unit_len + 2

    flush()
    if not chunks:
        raise ProcessingError("Chunking produced no content")
    return chunks


# ---------- Preview ----------
def extract_preview(data: bytes, file_type: str) -> tuple[str, int, bool]:
    """Returns (text, page_count, was_truncated)."""
    pages = extract_pages(data, file_type)
    text = clean_text("\n\n".join(p.text for p in pages))
    truncated = len(text) > MAX_PREVIEW_CHARS
    return text[:MAX_PREVIEW_CHARS], len(pages), truncated

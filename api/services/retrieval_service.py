"""Retrieval: embed the question, cosine-search Qdrant, build LLM context."""

from __future__ import annotations

from dataclasses import dataclass

from services import embedding_service, vector_service
from utils import truncate


@dataclass
class RetrievedChunk:
    document_id: int
    document_title: str
    filename: str
    page_number: int | None
    section_heading: str | None
    text: str
    score: float


def retrieve(query: str, top_k: int | None = None, threshold: float | None = None) -> list[RetrievedChunk]:
    """Semantic search over the university knowledge base."""
    vector = embedding_service.embed_query(query)
    results = vector_service.search(vector, top_k=top_k, score_threshold=threshold)

    chunks: list[RetrievedChunk] = []
    for item in results:
        payload = item.get("payload", {})
        text = payload.get("text")
        if not text:
            continue
        chunks.append(
            RetrievedChunk(
                document_id=int(payload.get("document_id", 0)),
                document_title=str(payload.get("document_title", "Document")),
                filename=str(payload.get("filename", "")),
                page_number=payload.get("page_number"),
                section_heading=payload.get("section_heading"),
                text=text,
                score=float(item.get("score", 0.0)),
            )
        )
    return chunks


def build_context(chunks: list[RetrievedChunk]) -> str:
    """Numbered context blocks — the numbers match the citation list."""
    blocks: list[str] = []
    for i, chunk in enumerate(chunks, start=1):
        location = f", page {chunk.page_number}" if chunk.page_number else ""
        heading = f"\nSection: {chunk.section_heading}" if chunk.section_heading else ""
        blocks.append(
            f"[{i}] {chunk.document_title} ({chunk.filename}{location}){heading}\n{chunk.text}"
        )
    return "\n\n---\n\n".join(blocks)


def excerpt(chunk: RetrievedChunk, limit: int = 400) -> str:
    return truncate(chunk.text, limit)

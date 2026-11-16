"""Qdrant vector store: persistent cloud storage in production, local path
mode for development.

Supports insertion, cosine similarity search with metadata filtering,
document-scoped deletion and idempotent re-indexing (deterministic point IDs).
"""

from __future__ import annotations

import uuid
from typing import Any

from qdrant_client import QdrantClient
from qdrant_client.models import (
    Distance,
    FieldCondition,
    Filter,
    MatchValue,
    PointStruct,
    VectorParams,
)

from config import settings

_local_client: QdrantClient | None = None


class VectorStoreError(RuntimeError):
    pass


def _client() -> QdrantClient:
    global _local_client
    if settings.qdrant_url:
        return QdrantClient(
            url=settings.qdrant_url,
            api_key=settings.qdrant_api_key or None,
            timeout=30,
        )
    if settings.environment == "production":
        raise VectorStoreError("QDRANT_URL must be set in production")
    # Development fallback: persistent on-disk client (never used on Vercel).
    if _local_client is None:
        _local_client = QdrantClient(path="./.qdrant_local")
    return _local_client


def ensure_collection() -> None:
    client = _client()
    name = settings.qdrant_collection_name
    if not client.collection_exists(name):
        client.create_collection(
            collection_name=name,
            vectors_config=VectorParams(
                size=settings.embedding_dimension,
                distance=Distance.COSINE,
            ),
        )


def _point_id(document_id: int, chunk_index: int) -> str:
    """Deterministic UUIDv5 so re-processing replaces instead of duplicating."""
    return str(
        uuid.uuid5(
            uuid.NAMESPACE_URL,
            f"vu:{settings.qdrant_collection_name}:{document_id}:{chunk_index}",
        )
    )


def upsert_chunks(document_id: int, title: str, filename: str, chunks: list[dict[str, Any]]) -> int:
    """Insert/replace vectors for one document. `chunks` items:
    {"index", "text", "page_number", "section_heading", "vector"}"""
    ensure_collection()
    if not chunks:
        return 0

    points = [
        PointStruct(
            id=_point_id(document_id, int(chunk["index"])),
            vector=chunk["vector"],
            payload={
                "document_id": document_id,
                "document_title": title,
                "filename": filename,
                "chunk_index": int(chunk["index"]),
                "page_number": chunk.get("page_number"),
                "section_heading": chunk.get("section_heading"),
                "text": chunk["text"],
            },
        )
        for chunk in chunks
    ]
    _client().upsert(
        collection_name=settings.qdrant_collection_name,
        points=points,
        wait=True,
    )
    return len(points)


def search(
    vector: list[float],
    top_k: int | None = None,
    score_threshold: float | None = None,
    document_id: int | None = None,
) -> list[dict[str, Any]]:
    """Cosine similarity search returning payload metadata."""
    ensure_collection()
    query_filter = None
    if document_id is not None:
        query_filter = Filter(
            must=[FieldCondition(key="document_id", match=MatchValue(value=document_id))]
        )

    response = _client().query_points(
        collection_name=settings.qdrant_collection_name,
        query=vector,
        limit=top_k or settings.top_k,
        score_threshold=(
            score_threshold if score_threshold is not None else settings.similarity_threshold
        ),
        query_filter=query_filter,
        with_payload=True,
    )
    return [
        {"id": point.id, "score": float(point.score), "payload": point.payload or {}}
        for point in response.points
    ]


def delete_document(document_id: int) -> None:
    """Remove every vector belonging to a document (called on delete/reprocess)."""
    ensure_collection()
    _client().delete(
        collection_name=settings.qdrant_collection_name,
        points_selector=Filter(
            must=[FieldCondition(key="document_id", match=MatchValue(value=document_id))]
        ),
        wait=True,
    )


def count_chunks() -> int:
    try:
        ensure_collection()
        return int(
            _client().count(
                collection_name=settings.qdrant_collection_name, exact=True
            ).count
        )
    except Exception:  # noqa: BLE001 - stats must never break the dashboard
        return 0

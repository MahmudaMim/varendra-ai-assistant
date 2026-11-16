"""Hosted multilingual embeddings (Google Gemini embedding API).

The same model and configuration are used for indexing documents and for
querying, which guarantees the vectors are comparable. No model is ever
downloaded into the deployment package.
"""

from __future__ import annotations

import httpx

from config import settings

API_BASE = "https://generativelanguage.googleapis.com/v1beta"
BATCH_SIZE = 20
MAX_TEXT_CHARS = 8_000  # one embedding request input limit guard


class EmbeddingError(RuntimeError):
    pass


def _api_key() -> str:
    key = settings.effective_embedding_key
    if not key:
        raise EmbeddingError(
            "Embedding API key not configured (set EMBEDDING_API_KEY or GEMINI_API_KEY)"
        )
    return key


def embed_texts(texts: list[str]) -> list[list[float]]:
    """Embed a batch of texts. Returns one vector per input, in order."""
    if not texts:
        return []

    key = _api_key()
    url = f"{API_BASE}/models/{settings.embedding_model}:batchEmbedContents"
    headers = {"x-goog-api-key": key, "Content-Type": "application/json"}

    vectors: list[list[float]] = []
    for start in range(0, len(texts), BATCH_SIZE):
        batch = texts[start : start + BATCH_SIZE]
        body = {
            "requests": [
                {"content": {"parts": [{"text": text[:MAX_TEXT_CHARS]}]}}
                for text in batch
            ]
        }
        try:
            resp = httpx.post(url, json=body, headers=headers, timeout=60)
        except httpx.HTTPError as exc:
            raise EmbeddingError(f"Embedding request failed: {exc}") from exc

        if resp.status_code >= 300:
            raise EmbeddingError(
                f"Embedding API error {resp.status_code}: {resp.text[:400]}"
            )

        items = (resp.json() or {}).get("embeddings") or []
        if len(items) != len(batch):
            raise EmbeddingError("Embedding API returned an unexpected number of vectors")
        vectors.extend(item.get("values") or [] for item in items)

    dim = len(vectors[0]) if vectors else 0
    if dim != settings.embedding_dimension:
        raise EmbeddingError(
            f"Embedding dimension mismatch: model returned {dim}, "
            f"EMBEDDING_DIMENSION is {settings.embedding_dimension}. "
            "Align EMBEDDING_MODEL and EMBEDDING_DIMENSION."
        )
    return vectors


def embed_query(text: str) -> list[float]:
    """Embed a single search query with the same model as indexing."""
    return embed_texts([text])[0]

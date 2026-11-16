"""File storage: Supabase Storage in production, local disk in development.

All persistent production data lives in the cloud — the Vercel filesystem is
never used for uploaded documents (guarded by an explicit production check).
"""

from __future__ import annotations

import uuid
from pathlib import Path

import httpx

from config import settings
from utils import sanitize_filename

ALLOWED_EXTENSIONS = {"pdf", "docx", "txt", "md"}

CONTENT_TYPES = {
    "pdf": "application/pdf",
    "docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "txt": "text/plain",
    "md": "text/markdown",
}

_LOCAL_DIR = Path(".local_storage")


class StorageError(RuntimeError):
    pass


def _supabase_configured() -> bool:
    return bool(settings.supabase_url and settings.supabase_service_role_key)


def backend_name() -> str:
    return "supabase" if _supabase_configured() else "local-dev"


def _guard() -> None:
    """Refuse to write to the local filesystem in production."""
    if settings.environment == "production" and not _supabase_configured():
        raise StorageError(
            "SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required in production"
        )


def build_storage_path(filename: str) -> str:
    """Randomised, collision-free, sanitized object key."""
    return f"documents/{uuid.uuid4().hex}/{sanitize_filename(filename)}"


def upload(raw: bytes, storage_path: str, file_type: str) -> str:
    _guard()
    content_type = CONTENT_TYPES.get(file_type, "application/octet-stream")

    if _supabase_configured():
        url = (
            f"{settings.supabase_url.rstrip('/')}/storage/v1/object/"
            f"{settings.supabase_storage_bucket}/{storage_path}"
        )
        headers = {
            "Authorization": f"Bearer {settings.supabase_service_role_key}",
            "Content-Type": content_type,
            "x-upsert": "false",
        }
        try:
            resp = httpx.post(url, content=raw, headers=headers, timeout=60)
        except httpx.HTTPError as exc:
            raise StorageError(f"Storage request failed: {exc}") from exc
        if resp.status_code >= 300:
            raise StorageError(
                f"Supabase Storage upload failed ({resp.status_code}): {resp.text[:300]}"
            )
    else:
        target = _LOCAL_DIR / storage_path
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(raw)

    return storage_path


def download(storage_path: str) -> bytes:
    _guard()
    if _supabase_configured():
        url = (
            f"{settings.supabase_url.rstrip('/')}/storage/v1/object/"
            f"{settings.supabase_storage_bucket}/{storage_path}"
        )
        headers = {"Authorization": f"Bearer {settings.supabase_service_role_key}"}
        try:
            resp = httpx.get(url, headers=headers, timeout=60)
        except httpx.HTTPError as exc:
            raise StorageError(f"Storage request failed: {exc}") from exc
        if resp.status_code >= 300:
            raise StorageError(
                f"Supabase Storage download failed ({resp.status_code})"
            )
        return resp.content

    target = _LOCAL_DIR / storage_path
    if not target.exists():
        raise StorageError(f"Stored file not found: {storage_path}")
    return target.read_bytes()


def delete(storage_path: str) -> None:
    _guard()
    if _supabase_configured():
        url = (
            f"{settings.supabase_url.rstrip('/')}/storage/v1/object/"
            f"{settings.supabase_storage_bucket}/{storage_path}"
        )
        headers = {"Authorization": f"Bearer {settings.supabase_service_role_key}"}
        try:
            resp = httpx.request("DELETE", url, headers=headers, timeout=60)
        except httpx.HTTPError:
            return  # best effort — orphaned objects are harmless
        if resp.status_code >= 300 and resp.status_code != 404:
            return
    else:
        target = _LOCAL_DIR / storage_path
        if target.exists():
            target.unlink()

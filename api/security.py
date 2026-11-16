"""Security helpers: password hashing (Argon2), JWT tokens, rate limiting."""

from __future__ import annotations

import threading
import time
from collections import defaultdict, deque
from typing import Any

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerifyMismatchError

from config import settings

ADMIN_COOKIE_NAME = "vu_admin_token"

_hasher = PasswordHasher()


# ---------- Passwords (Argon2id) ----------
def hash_password(password: str) -> str:
    return _hasher.hash(password)


def verify_password(password_hash: str, password: str) -> bool:
    try:
        return _hasher.verify(password_hash, password)
    except (VerifyMismatchError, InvalidHashError, Exception):  # noqa: BLE001
        return False


# ---------- JWT ----------
def create_access_token(admin_id: int, role: str) -> str:
    now = int(time.time())
    payload: dict[str, Any] = {
        "sub": str(admin_id),
        "role": role,
        "type": "access",
        "iat": now,
        "exp": now + settings.jwt_expire_minutes * 60,
    }
    return jwt.encode(payload, settings.jwt_secret_key, algorithm=settings.jwt_algorithm)


def decode_access_token(token: str) -> dict[str, Any] | None:
    """Return the decoded payload or None for any invalid/expired token."""
    try:
        payload = jwt.decode(token, settings.jwt_secret_key, algorithms=[settings.jwt_algorithm])
    except jwt.PyJWTError:
        return None
    if payload.get("type") != "access":
        return None
    return payload


# ---------- Rate limiting (per-instance sliding window) ----------
class RateLimiter:
    """Simple in-memory sliding-window limiter.

    Note: on serverless each function instance keeps its own counters, so this
    is a best-effort guard, not a distributed quota.
    """

    def __init__(self, limit: int, window_seconds: int) -> None:
        self.limit = limit
        self.window = window_seconds
        self._hits: dict[str, deque[float]] = defaultdict(deque)
        self._lock = threading.Lock()

    def allow(self, key: str) -> bool:
        now = time.monotonic()
        with self._lock:
            hits = self._hits[key]
            while hits and now - hits[0] > self.window:
                hits.popleft()
            if len(hits) >= self.limit:
                return False
            hits.append(now)
            return True

    def reset(self, key: str | None = None) -> None:
        with self._lock:
            if key is None:
                self._hits.clear()
            else:
                self._hits.pop(key, None)


login_limiter = RateLimiter(limit=10, window_seconds=300)   # 10 attempts / 5 min / IP
chat_limiter = RateLimiter(limit=30, window_seconds=60)     # 30 messages / min / IP
upload_limiter = RateLimiter(limit=20, window_seconds=60)   # 20 uploads / min / IP

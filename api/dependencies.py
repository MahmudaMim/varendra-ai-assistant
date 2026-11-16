"""FastAPI dependencies: database session and admin authentication."""

from __future__ import annotations

import jwt as pyjwt
from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from config import settings
from database import get_db
from models import Admin
from security import ADMIN_COOKIE_NAME, decode_access_token

_bearer = HTTPBearer(auto_error=False)


def _unauthorized(detail: str) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail=detail,
        headers={"WWW-Authenticate": "Bearer"},
    )


def get_client_ip(request: Request) -> str:
    """Best-effort client IP (works behind Vercel's proxy headers)."""
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    if request.client:
        return request.client.host
    return "unknown"


def extract_token(request: Request, credentials: HTTPAuthorizationCredentials | None) -> str | None:
    """Prefer the HTTP-only cookie, fall back to the Authorization header."""
    token = request.cookies.get(ADMIN_COOKIE_NAME)
    if token:
        return token
    if credentials:
        return credentials.credentials
    return None


def get_current_admin(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer),
    db: Session = Depends(get_db),
) -> Admin:
    """Resolve the authenticated, active admin or raise 401."""
    token = extract_token(request, credentials)
    if not token:
        raise _unauthorized("Not authenticated")

    payload = decode_access_token(token)
    if payload is None:
        raise _unauthorized("Invalid or expired session")

    try:
        admin_id = int(payload.get("sub", 0))
    except (TypeError, ValueError):
        raise _unauthorized("Invalid session payload") from None

    admin = db.get(Admin, admin_id)
    if admin is None or not admin.is_active:
        raise _unauthorized("Account not found or disabled")
    return admin


def require_super_admin(admin: Admin = Depends(get_current_admin)) -> Admin:
    """Role-based authorization: only super admins may delete documents."""
    if admin.role.value != "super_admin" and str(admin.role) != "super_admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Super admin privileges required",
        )
    return admin


def decode_token_or_none(token: str) -> dict | None:
    try:
        return pyjwt.decode(  # pragma: no cover - thin alias
            token, settings.jwt_secret_key, algorithms=[settings.jwt_algorithm]
        )
    except pyjwt.PyJWTError:
        return None

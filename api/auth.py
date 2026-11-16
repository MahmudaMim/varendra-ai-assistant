"""Authentication endpoints: /api/auth/login, /api/auth/logout, /api/auth/me."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from config import settings
from database import get_db
from dependencies import get_client_ip, get_current_admin
from models import Admin
from schemas import AdminUser, LoginRequest, LoginResponse
from security import (
    ADMIN_COOKIE_NAME,
    create_access_token,
    login_limiter,
    verify_password,
)

router = APIRouter(prefix="/api/auth", tags=["auth"])


def _cookie_kwargs() -> dict:
    return {
        "key": ADMIN_COOKIE_NAME,
        "httponly": True,
        "samesite": "lax",
        "secure": settings.environment == "production",
        "max_age": settings.jwt_expire_minutes * 60,
        "path": "/",
    }


@router.post("/login", response_model=LoginResponse)
def login(payload: LoginRequest, request: Request, response: Response, db: Session = Depends(get_db)) -> LoginResponse:
    ip = get_client_ip(request)
    if not login_limiter.allow(ip):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many login attempts. Please try again later.",
        )

    email = payload.email.lower().strip()
    admin = db.execute(select(Admin).where(Admin.email == email)).scalar_one_or_none()

    # Same generic error for unknown email / wrong password (no user enumeration).
    if admin is None or not admin.is_active or not verify_password(admin.password_hash, payload.password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )

    token = create_access_token(admin.id, str(admin.role))
    response.set_cookie(value=token, **_cookie_kwargs())

    return LoginResponse(
        access_token=token,
        expires_in=settings.jwt_expire_minutes * 60,
        user=AdminUser.model_validate(admin),
    )


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(response: Response) -> Response:
    response.delete_cookie(ADMIN_COOKIE_NAME, path="/")
    response.status_code = status.HTTP_204_NO_CONTENT
    return response


@router.get("/me", response_model=AdminUser)
def me(admin: Admin = Depends(get_current_admin)) -> AdminUser:
    return AdminUser.model_validate(admin)

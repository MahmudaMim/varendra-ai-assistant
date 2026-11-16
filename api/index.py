"""FastAPI application entrypoint.

Vercel loads the top-level `app` variable from this file (service root: api/).
All routes are under the /api prefix, matching the public API contract:

    GET    /api/health
    POST   /api/auth/login   POST /api/auth/logout   GET  /api/auth/me
    GET    /api/admin/dashboard/stats
    GET    /api/admin/chat-logs
    POST   /api/admin/documents/upload
    GET    /api/admin/documents      GET  /api/admin/documents/{id}
    GET    /api/admin/documents/{id}/preview
    POST   /api/admin/documents/{id}/reprocess
    DELETE /api/admin/documents/{id}
    POST   /api/chat
"""

from contextlib import asynccontextmanager
from datetime import datetime, timezone

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

import auth
import chat
import dashboard
import documents
from config import settings
from database import init_db
from schemas import HealthResponse


@asynccontextmanager
async def lifespan(_: FastAPI):
    """Startup: create tables when AUTO_CREATE_TABLES is enabled (idempotent)."""
    init_db()
    yield


app = FastAPI(
    title=settings.app_name,
    version="1.0.0",
    description="RAG-powered knowledge assistant for Varendra University, Rajshahi, Bangladesh.",
    lifespan=lifespan,
    docs_url="/api/docs",
    openapi_url="/api/openapi.json",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)

# ---------- Routers ----------
app.include_router(auth.router)
app.include_router(dashboard.router)
app.include_router(documents.router)
app.include_router(chat.router)


@app.get("/api/health", response_model=HealthResponse, tags=["health"])
def health() -> HealthResponse:
    """Liveness/readiness probe used by tests and monitoring."""
    return HealthResponse(
        status="ok",
        app=settings.app_name,
        version="1.0.0",
        environment=settings.environment,
        time=datetime.now(timezone.utc),
    )


@app.exception_handler(Exception)
async def unhandled_exception_handler(_: Request, exc: Exception) -> JSONResponse:
    """Never leak internals (stack traces, secrets) to API clients."""
    return JSONResponse(status_code=500, content={"detail": "Internal server error"})

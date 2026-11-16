"""Pydantic request/response schemas (API contract).

Shared with the frontend via frontend/src/types/index.ts — keep in sync.
"""

from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class ErrorResponse(BaseModel):
    detail: str

    model_config = ConfigDict(json_schema_extra={"example": {"detail": "Something went wrong"}})


# ---------- Health ----------
class HealthResponse(BaseModel):
    status: str
    app: str
    version: str
    environment: str
    time: datetime


# ---------- Auth ----------
class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=256)


class AdminUser(BaseModel):
    id: int
    email: EmailStr
    full_name: str
    role: str
    is_active: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class LoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int
    user: AdminUser


# ---------- Dashboard ----------
class DashboardStats(BaseModel):
    total_documents: int
    processed_documents: int
    processing_documents: int
    failed_documents: int
    total_chunks: int
    total_visitor_questions: int


class ActivityLogItem(BaseModel):
    id: int
    session_id: str
    role: str
    content: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class ActivityLogResponse(BaseModel):
    items: list[ActivityLogItem]
    total: int


class SystemStatus(BaseModel):
    """Non-secret configuration snapshot (never includes keys or URLs)."""

    environment: str
    database: str
    storage_backend: str
    vector_backend: str
    embedding_model: str
    embedding_configured: bool
    llm_model: str
    llm_configured: bool
    top_k: int
    similarity_threshold: float
    max_file_size_mb: int
    auto_create_tables: bool
    chat_analytics: bool


# ---------- Documents ----------
class DocumentItem(BaseModel):
    id: int
    title: str
    original_filename: str
    file_type: str
    file_size: int
    processing_status: str
    chunk_count: int
    extracted_page_count: int
    processing_error: str | None = None
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class DocumentListResponse(BaseModel):
    items: list[DocumentItem]
    total: int


class DocumentPreview(BaseModel):
    id: int
    title: str
    original_filename: str
    file_type: str
    extracted_text: str
    page_count: int
    chunk_count: int
    processing_status: str
    truncated: bool


# ---------- Chat ----------
class ChatTurn(BaseModel):
    role: str = Field(pattern="^(user|assistant)$")
    content: str = Field(max_length=4000)


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=2000)
    session_id: str | None = Field(default=None, pattern=r"^[A-Za-z0-9\-]{8,64}$")
    history: list[ChatTurn] = Field(default_factory=list, max_length=12)


class Citation(BaseModel):
    document_id: int
    document_title: str
    filename: str
    page_number: int | None = None
    section_heading: str | None = None
    excerpt: str
    score: float


class ChatResponse(BaseModel):
    answer: str
    session_id: str
    citations: list[Citation]
    language: str
    used_context: bool

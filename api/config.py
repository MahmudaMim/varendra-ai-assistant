"""Application configuration loaded from environment variables.

All secrets come from the environment (Vercel env vars in production,
`.env` in local development). No secret is ever hardcoded.
"""

from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Typed application settings with safe defaults for local development."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    # ---------- Application ----------
    app_name: str = "Varendra University AI Knowledge Assistant"
    environment: str = "development"
    frontend_url: str = "http://localhost:5173"
    cors_origins: str = "http://localhost:5173,http://localhost:4173"

    # ---------- Database ----------
    database_url: str = "sqlite:///./local.db"
    auto_create_tables: bool = True

    # ---------- Supabase Storage ----------
    supabase_url: str = ""
    supabase_service_role_key: str = ""
    supabase_storage_bucket: str = "university-documents"

    # ---------- Qdrant Cloud ----------
    qdrant_url: str = ""
    qdrant_api_key: str = ""
    qdrant_collection_name: str = "varendra_document_chunks"
    qdrant_distance: str = "cosine"

    # ---------- Gemini ----------
    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.5-flash"

    # ---------- Embeddings ----------
    embedding_api_key: str = ""
    embedding_model: str = "gemini-embedding-001"
    embedding_dimension: int = 3072

    # ---------- Authentication ----------
    jwt_secret_key: str = "dev-only-insecure-secret-change-me"
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 720

    # ---------- RAG tuning ----------
    top_k: int = 5
    similarity_threshold: float = 0.35
    max_file_size_mb: int = 20

    # ---------- Chat analytics ----------
    enable_chat_analytics: bool = True

    # ---------- Derived helpers ----------
    def model_post_init(self, __context: object) -> None:
        """Anchor relative SQLite paths to the repository root so the API
        server, scripts and tests always share the same database file,
        regardless of the current working directory."""
        prefix = "sqlite:///./"
        if isinstance(self.database_url, str) and self.database_url.startswith(prefix):
            rel = self.database_url[len(prefix):]
            repo_root = Path(__file__).resolve().parents[1]
            self.database_url = f"sqlite:///{(repo_root / rel).as_posix()}"

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def effective_embedding_key(self) -> str:
        """Embedding API key falls back to the Gemini key when unset."""
        return self.embedding_api_key or self.gemini_api_key

    @property
    def is_sqlite(self) -> bool:
        return self.database_url.startswith("sqlite")


@lru_cache
def get_settings() -> Settings:
    """Cached settings instance (one per process)."""
    return Settings()


settings = get_settings()

"""Database engine, session factory and declarative base.

- PostgreSQL (Supabase) in production
- SQLite for local development / testing (no cloud credentials required)

NullPool is used for serverless execution: a Vercel Function must not hold
a long-lived connection pool between invocations.
"""

from collections.abc import Generator

from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker
from sqlalchemy.pool import NullPool

from config import settings


class Base(DeclarativeBase):
    """Base class for all ORM models."""


def _build_engine():
    url = settings.database_url
    kwargs: dict = {"future": True, "echo": False}

    if settings.is_sqlite:
        kwargs["connect_args"] = {"check_same_thread": False}
    else:
        # Serverless: open/close connections per request instead of pooling.
        kwargs["poolclass"] = NullPool

    return create_engine(url, **kwargs)


engine = _build_engine()
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)


def get_db() -> Generator[Session, None, None]:
    """FastAPI dependency that yields a database session."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db() -> None:
    """Create tables if they do not exist (idempotent).

    Used for local development and first-time setup. Production schema
    changes should be applied with Alembic migrations.
    """
    if not settings.auto_create_tables:
        return
    # Import models so they are registered on Base.metadata before create_all.
    from models import (  # noqa: F401
        Admin,
        ChatMessage,
        ChatSession,
        Document,
        ProcessingJob,
    )

    Base.metadata.create_all(engine)

"""Public RAG chat endpoint: /api/chat."""

from __future__ import annotations

import re
import uuid

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from config import settings
from database import get_db
from dependencies import get_client_ip
from models import ChatMessage, ChatSession
from schemas import ChatRequest, ChatResponse, Citation
from security import chat_limiter
from services import llm_service, retrieval_service
from services.llm_service import LLMError
from utils import detect_language

router = APIRouter(prefix="/api/chat", tags=["chat"])

_SAFE_SESSION = re.compile(r"^[A-Za-z0-9\-]{8,64}$")


@router.post("", response_model=ChatResponse)
def chat(payload: ChatRequest, request: Request, db: Session = Depends(get_db)) -> ChatResponse:
    ip = get_client_ip(request)
    if not chat_limiter.allow(ip):
        raise HTTPException(status_code=429, detail="Too many messages. Please wait a moment.")

    message = payload.message.strip()
    language = detect_language(message)

    # ---------- Retrieval ----------
    try:
        chunks = retrieval_service.retrieve(message)
    except Exception as exc:  # noqa: BLE001 - embedding/Qdrant failures
        raise HTTPException(status_code=503, detail=f"Search unavailable: {exc}") from exc

    citations: list[Citation] = []
    used_context = bool(chunks)

    if not chunks:
        # Knowledge base cannot answer → clear fallback (no LLM fabrication).
        answer = llm_service.fallback_answer(language)
    else:
        context = retrieval_service.build_context(chunks)
        history = [
            {"role": turn.role, "content": turn.content} for turn in payload.history[-6:]
        ]
        try:
            answer = llm_service.generate_answer(
                question=message,
                context=context,
                history=history,
                language=language,
            )
        except LLMError as exc:
            raise HTTPException(status_code=502, detail=str(exc)) from exc

        citations = [
            Citation(
                document_id=chunk.document_id,
                document_title=chunk.document_title,
                filename=chunk.filename,
                page_number=chunk.page_number,
                section_heading=chunk.section_heading,
                excerpt=retrieval_service.excerpt(chunk),
                score=round(chunk.score, 4),
            )
            for chunk in chunks
        ]

    # ---------- Persistence (analytics + continuity) ----------
    session_id = payload.session_id or uuid.uuid4().hex
    if not _SAFE_SESSION.match(session_id):
        session_id = uuid.uuid4().hex

    if settings.enable_chat_analytics:
        try:
            session = db.execute(
                select(ChatSession).where(ChatSession.session_id == session_id)
            ).scalar_one_or_none()
            if session is None:
                session = ChatSession(session_id=session_id)
                db.add(session)
                db.commit()
            db.add_all(
                [
                    ChatMessage(session_id=session_id, role="user", content=message),
                    ChatMessage(session_id=session_id, role="assistant", content=answer),
                ]
            )
            db.commit()
        except Exception:  # noqa: BLE001 - analytics must never break the chat
            db.rollback()

    return ChatResponse(
        answer=answer,
        session_id=session_id,
        citations=citations,
        language=language,
        used_context=used_context,
    )

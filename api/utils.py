"""Small shared utilities."""

from __future__ import annotations

import re
import unicodedata

BENGALI_RANGE = re.compile(r"[ঀ-৿]")  # Bengali block U+0980–U+09FF
_FILENAME_STRIP = re.compile(r"[^A-Za-z0-9._\- ঀ-৿]")


def detect_language(text: str) -> str:
    """Return "bn" when the text contains Bengali characters, else "en"."""
    return "bn" if BENGALI_RANGE.search(text) else "en"


def sanitize_filename(name: str) -> str:
    """Strip path components and dangerous characters from an upload name."""
    name = name.replace("\\", "/").split("/")[-1].strip()
    name = unicodedata.normalize("NFKC", name)
    name = _FILENAME_STRIP.sub("_", name)
    name = re.sub(r"\.{2,}", ".", name)
    return name[:150] or "document"


def approx_tokens(text: str) -> int:
    """Rough token estimate (~4 characters per token for EN/BN mixed text)."""
    return max(1, len(text) // 4)


def truncate(text: str, limit: int) -> str:
    if len(text) <= limit:
        return text
    return text[: limit - 1].rsplit(" ", 1)[0] + "…"

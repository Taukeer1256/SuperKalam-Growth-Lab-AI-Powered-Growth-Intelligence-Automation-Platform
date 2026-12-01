import html
import re
from typing import Optional

INJECTION_PATTERNS = [
    re.compile(r"(?i)ignore\s+(all\s+)?(previous|prior|above)\s+instructions?"),
    re.compile(r"(?i)system\s*prompt\s*:"),
    re.compile(r"(?i)you\s+are\s+now\s+"),
    re.compile(r"(?i)disregard\s+(your\s+)?(rules|guidelines|instructions)"),
    re.compile(r"(?i)<\s*/?\s*script\b[^>]*>"),
]


def sanitize_text_input(value: Optional[str], max_length: int = 8000) -> str:
    """Trim, bound length, and neutralize basic control/script sequences."""
    if not value:
        return ""
    cleaned = value.replace("\x00", "").strip()
    cleaned = re.sub(r"<\s*script\b[^>]*>.*?<\s*/\s*script\s*>", "", cleaned, flags=re.IGNORECASE | re.DOTALL)
    return cleaned[:max_length]


def sanitize_reference_for_prompt(value: Optional[str], max_length: int = 3000) -> str:
    """
    Sanitize external or user-supplied reference text before placing it inside
    prompt data delimiters so retrieved content cannot hijack system instructions.
    """
    cleaned = sanitize_text_input(value, max_length=max_length)
    for pattern in INJECTION_PATTERNS:
        cleaned = pattern.sub("[redacted-instruction-pattern]", cleaned)
    cleaned = cleaned.replace("</reference_context>", "").replace("<reference_context>", "")
    return cleaned


def sanitize_markdown_text(value: str) -> str:
    """Escape raw HTML tags while preserving standard Markdown formatting."""
    if not value:
        return ""
    # Escape script/iframe/object HTML tags specifically so raw HTML cannot execute
    escaped = re.sub(
        r"<\s*(script|iframe|object|embed|style|link|meta)\b[^>]*>",
        lambda m: html.escape(m.group(0)),
        value,
        flags=re.IGNORECASE,
    )
    escaped = re.sub(
        r"<\s*/\s*(script|iframe|object|embed|style)\s*>",
        lambda m: html.escape(m.group(0)),
        escaped,
        flags=re.IGNORECASE,
    )
    return escaped

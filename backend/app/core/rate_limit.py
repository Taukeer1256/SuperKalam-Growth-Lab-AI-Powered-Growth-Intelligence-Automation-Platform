import time
from collections import defaultdict, deque
from threading import Lock
from typing import Deque, Dict

from fastapi import Request
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware

from app.core.config import get_settings


class SecurityAndRateLimitMiddleware(BaseHTTPMiddleware):
    """Enforces max request size, simple per-IP rate limiting, and security headers."""

    def __init__(self, app):
        super().__init__(app)
        self.settings = get_settings()
        self._buckets: Dict[str, Deque[float]] = defaultdict(deque)
        self._lock = Lock()

    async def dispatch(self, request: Request, call_next):
        content_length = request.headers.get("content-length")
        if content_length:
            try:
                if int(content_length) > self.settings.MAX_REQUEST_BODY_BYTES:
                    return JSONResponse(
                        status_code=413,
                        content={"detail": "Request payload exceeds maximum allowed size (1 MB)."},
                    )
            except ValueError:
                return JSONResponse(status_code=400, content={"detail": "Invalid Content-Length header."})

        client_ip = request.client.host if request.client else "unknown"
        now = time.monotonic()
        window_seconds = 60.0
        limit = self.settings.RATE_LIMIT_PER_MINUTE

        if request.url.path != "/api/health":
            with self._lock:
                bucket = self._buckets[client_ip]
                while bucket and (now - bucket[0]) > window_seconds:
                    bucket.popleft()
                if len(bucket) >= limit:
                    return JSONResponse(
                        status_code=429,
                        content={"detail": "Rate limit exceeded. Please wait before retrying."},
                    )
                bucket.append(now)

        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        return response

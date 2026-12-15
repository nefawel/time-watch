from fastapi import Request
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware

from .config import settings


class OriginGuardMiddleware(BaseHTTPMiddleware):
    """Reject cross-origin API mutations when the browser sends credentials."""

    async def dispatch(self, request: Request, call_next):
        if request.url.path.startswith("/api/") and request.method not in {"GET", "HEAD", "OPTIONS"}:
            origin = request.headers.get("origin")
            allowed = {value.strip().rstrip("/") for value in settings.cors_origins.split(",") if value.strip()}
            if origin and origin.rstrip("/") not in allowed:
                return JSONResponse({"detail": "Недопустимый источник запроса"}, status_code=403)
        return await call_next(request)

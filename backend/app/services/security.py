from collections import defaultdict, deque
import os
import re
import threading
import time
from typing import Deque, Dict, Optional, Tuple
from fastapi import HTTPException, status
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import Response


# ── In-memory sliding-window rate limiter & brute-force lockout ──────────────
class _SecurityState:
    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._rate_hits: Dict[str, Deque[float]] = defaultdict(deque)
        self._failed_logins: Dict[str, Deque[float]] = defaultdict(deque)
        self._locked_until: Dict[str, float] = {}
        self._otp_failures: Dict[str, int] = defaultdict(int)
        self._revoked_tokens: Dict[str, float] = {}

    def _prune_deque(self, dq: Deque[float], window_seconds: int, now: float) -> None:
        cutoff = now - window_seconds
        while dq and dq[0] <= cutoff:
            dq.popleft()

    def _prune_revoked(self, now: float) -> None:
        expired = [jti for jti, exp in self._revoked_tokens.items() if exp <= now]
        for jti in expired:
            del self._revoked_tokens[jti]

    def check_rate_limit(self, key: str, max_requests: int, window_seconds: int) -> Tuple[bool, int]:
        now = time.time()
        with self._lock:
            dq = self._rate_hits[key]
            self._prune_deque(dq, window_seconds, now)
            if len(dq) >= max_requests:
                retry_after = max(1, int(window_seconds - (now - dq[0])))
                return False, retry_after
            dq.append(now)
            return True, 0

    def is_locked_out(self, key: str) -> Tuple[bool, int]:
        now = time.time()
        with self._lock:
            until = self._locked_until.get(key)
            if until is None:
                return False, 0
            if now >= until:
                del self._locked_until[key]
                self._failed_logins.pop(key, None)
                return False, 0
            return True, max(1, int(until - now))

    def record_failed_login(
        self,
        key: str,
        max_attempts: int = 5,
        window_seconds: int = 900,
        lockout_seconds: int = 900,
    ) -> Tuple[bool, int]:
        now = time.time()
        with self._lock:
            dq = self._failed_logins[key]
            self._prune_deque(dq, window_seconds, now)
            dq.append(now)
            if len(dq) >= max_attempts:
                self._locked_until[key] = now + lockout_seconds
                return True, lockout_seconds
            return False, max_attempts - len(dq)

    def clear_failed_logins(self, key: str) -> None:
        with self._lock:
            self._failed_logins.pop(key, None)
            self._locked_until.pop(key, None)

    def record_otp_failure(self, key: str, max_attempts: int = 5) -> bool:
        """Returns True when max failed OTP attempts have been reached."""
        with self._lock:
            self._otp_failures[key] += 1
            return self._otp_failures[key] >= max_attempts

    def clear_otp_failures(self, key: str) -> None:
        with self._lock:
            self._otp_failures.pop(key, None)

    def revoke_token(self, jti: str, exp_timestamp: float) -> None:
        if not jti:
            return
        now = time.time()
        with self._lock:
            self._prune_revoked(now)
            self._revoked_tokens[jti] = max(exp_timestamp, now + 60)

    def is_token_revoked(self, jti: Optional[str]) -> bool:
        if not jti:
            return False
        now = time.time()
        with self._lock:
            self._prune_revoked(now)
            return jti in self._revoked_tokens

    def reset(self) -> None:
        with self._lock:
            self._rate_hits.clear()
            self._failed_logins.clear()
            self._locked_until.clear()
            self._otp_failures.clear()
            self._revoked_tokens.clear()


security_state = _SecurityState()


def enforce_rate_limit(key: str, max_requests: int, window_seconds: int, detail: str = "Too many requests. Please slow down.") -> None:
    allowed, retry_after = security_state.check_rate_limit(key, max_requests, window_seconds)
    if not allowed:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=detail,
            headers={"Retry-After": str(retry_after)},
        )


def get_client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()[:64]
    return request.client.host if request.client else "unknown"


# ── Password strength policy ─────────────────────────────────────────────────
_COMMON_WEAK_PASSWORDS = {
    "password",
    "password1",
    "password123",
    "12345678",
    "123456789",
    "1234567890",
    "qwerty123",
    "admin123",
    "letmein123",
    "welcome123",
    "agroconnect",
}


def validate_password_strength(password: str) -> None:
    pwd = password or ""
    if len(pwd) < 8:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password must be at least 8 characters long.",
        )
    if len(pwd) > 128:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password must not exceed 128 characters.",
        )
    if pwd.strip().lower() in _COMMON_WEAK_PASSWORDS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This password is too common. Please choose a stronger password.",
        )
    if not re.search(r"[A-Za-z]", pwd) or not re.search(r"\d", pwd):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password must include both letters and numbers for account security.",
        )


# ── Role normalization & immutability helper ─────────────────────────────────
def canonical_role(role: str) -> str:
    r = (role or "").strip().lower()
    if r in ("transporter", "delivery_agent"):
        return "transporter"
    return r


# ── Upload validation (magic-byte sniffing & size limit) ─────────────────────
MAX_UPLOAD_BYTES = 5 * 1024 * 1024  # 5 MB
ALLOWED_IMAGE_EXTENSIONS = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
    ".gif": "image/gif",
    ".bmp": "image/bmp",
    ".avif": "image/avif",
}


def verify_image_magic_bytes(header: bytes) -> bool:
    """Reject disguised scripts, HTML, SVG, and executables masquerading as images."""
    if not header:
        return False
    # Explicitly block SVG / HTML / XML / script payloads
    head_lower = header[:128].lstrip().lower()
    if head_lower.startswith((b"<svg", b"<?xml", b"<html", b"<!doctype", b"<script", b"#!")):
        return False
    if header.startswith(b"\xff\xd8\xff"):  # JPEG
        return True
    if header.startswith(b"\x89PNG\r\n\x1a\n"):  # PNG
        return True
    if header.startswith((b"GIF87a", b"GIF89a")):  # GIF
        return True
    if len(header) >= 12 and header[:4] == b"RIFF" and header[8:12] == b"WEBP":  # WebP
        return True
    if header.startswith(b"BM"):  # BMP
        return True
    if len(header) >= 12 and header[4:8] == b"ftyp" and header[8:12] in (b"avif", b"avis", b"mif1", b"msf1"):
        return True
    return False


# ── HTTP Security Headers Middleware ─────────────────────────────────────────
_SENSITIVE_PATH_PREFIXES = (
    "/api/auth",
    "/api/admin",
    "/api/payments",
    "/api/orders",
    "/api/deliveries",
    "/api/emails",
    "/api/conversations",
)


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next) -> Response:
        response = await call_next(request)
        path = request.url.path

        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["X-XSS-Protection"] = "1; mode=block"
        response.headers["Permissions-Policy"] = "camera=(self), microphone=(self), geolocation=(self), payment=()"
        response.headers["Cross-Origin-Opener-Policy"] = "same-origin"
        response.headers["Cross-Origin-Resource-Policy"] = "cross-origin"

        # Strict CSP on JSON API endpoints (leaves Swagger /docs & /redoc usable)
        if path.startswith("/api/") and not path.startswith(("/api/docs", "/api/openapi")):
            response.headers["Content-Security-Policy"] = "default-src 'none'; frame-ancestors 'none'"

        if any(path.startswith(prefix) for prefix in _SENSITIVE_PATH_PREFIXES):
            response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate, private"
            response.headers["Pragma"] = "no-cache"

        if request.url.scheme == "https" or os.getenv("ENVIRONMENT", "").lower() == "production":
            response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"

        return response


def mask_identifier(identifier: str) -> str:
    clean = (identifier or "").strip()
    if "@" in clean:
        local, domain = clean.split("@", 1)
        return f"{local[:2]}***@{domain}" if len(local) > 2 else f"*@{domain}"
    if len(clean) <= 4:
        return "****"
    return f"{'*' * (len(clean) - 4)}{clean[-4:]}"

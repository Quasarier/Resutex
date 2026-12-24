import hashlib
import hmac
import secrets
import uuid
from datetime import UTC, datetime, timedelta

import jwt
from argon2 import PasswordHasher, Type
from argon2.exceptions import InvalidHashError, VerificationError, VerifyMismatchError
from fastapi import HTTPException, Request, Response, status

from app.core.config import Settings

_password_hasher = PasswordHasher(
    time_cost=3,
    memory_cost=65536,
    parallelism=4,
    hash_len=32,
    salt_len=16,
    type=Type.ID,
)

# Precomputed dummy Argon2id hash used to equalize login timing on unknown emails.
_DUMMY_PASSWORD_HASH = _password_hasher.hash("dummy-timing-equalizer-password-1")


class AuthTokenError(Exception):
    """Raised when a JWT access token is missing, invalid, or expired."""


def hash_password(plain_password: str) -> str:
    """Hash a plaintext password using Argon2id."""
    return _password_hasher.hash(plain_password)


def verify_password(plain_password: str, password_hash: str) -> bool:
    """Verify a plaintext password against an Argon2id hash."""
    try:
        return _password_hasher.verify(password_hash, plain_password)
    except (VerifyMismatchError, VerificationError, InvalidHashError):
        return False


def dummy_verify_password(plain_password: str) -> None:
    """Perform a constant-cost Argon2id check when a user record does not exist."""
    verify_password(plain_password, _DUMMY_PASSWORD_HASH)


def needs_password_rehash(password_hash: str) -> bool:
    """Check whether a stored Argon2id hash should be upgraded."""
    try:
        return _password_hasher.check_needs_rehash(password_hash)
    except InvalidHashError:
        return True


def create_access_token(user_id: uuid.UUID, settings: Settings) -> str:
    """Create a short-lived signed JWT access token."""
    now = datetime.now(UTC)
    expires = now + timedelta(minutes=settings.access_token_expire_minutes)
    payload: dict[str, object] = {
        "sub": str(user_id),
        "type": "access",
        "iat": int(now.timestamp()),
        "exp": int(expires.timestamp()),
        "jti": str(uuid.uuid4()),
    }
    return jwt.encode(payload, settings.jwt_secret_key, algorithm=settings.jwt_algorithm)


def decode_access_token(token: str, settings: Settings) -> uuid.UUID:
    """Validate and decode a JWT access token into its user UUID."""
    try:
        payload = jwt.decode(
            token,
            settings.jwt_secret_key,
            algorithms=[settings.jwt_algorithm],
            options={"require": ["sub", "exp", "type"]},
        )
    except jwt.PyJWTError as exc:
        raise AuthTokenError("Invalid or expired access token") from exc

    if payload.get("type") != "access":
        raise AuthTokenError("Unexpected token type")

    subject = payload.get("sub")
    if not isinstance(subject, str):
        raise AuthTokenError("Invalid token subject")

    try:
        return uuid.UUID(subject)
    except ValueError as exc:
        raise AuthTokenError("Malformed token subject") from exc


def generate_opaque_token(nbytes: int = 48) -> str:
    """Generate a cryptographically strong URL-safe opaque token."""
    return secrets.token_urlsafe(nbytes)


def hash_token(token: str) -> str:
    """Return the SHA-256 hex digest of an opaque token."""
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def generate_csrf_token() -> str:
    """Generate a CSRF double-submit token."""
    return secrets.token_urlsafe(32)


def set_auth_cookies(
    response: Response,
    *,
    refresh_token: str,
    csrf_token: str,
    settings: Settings,
) -> None:
    """Set HttpOnly refresh token cookie and JS-readable double-submit CSRF cookie."""
    max_age = settings.refresh_token_expire_days * 24 * 60 * 60
    response.set_cookie(
        key=settings.refresh_cookie_name,
        value=refresh_token,
        max_age=max_age,
        httponly=True,
        secure=settings.cookie_secure,
        samesite=settings.cookie_samesite,
        domain=settings.cookie_domain,
        path="/",
    )
    response.set_cookie(
        key=settings.csrf_cookie_name,
        value=csrf_token,
        max_age=max_age,
        httponly=False,
        secure=settings.cookie_secure,
        samesite=settings.cookie_samesite,
        domain=settings.cookie_domain,
        path="/",
    )


def clear_auth_cookies(response: Response, settings: Settings) -> None:
    """Clear refresh and CSRF cookies using matching scope attributes."""
    for cookie_name in (settings.refresh_cookie_name, settings.csrf_cookie_name):
        response.delete_cookie(
            key=cookie_name,
            domain=settings.cookie_domain,
            path="/",
            samesite=settings.cookie_samesite,
            secure=settings.cookie_secure,
        )


def verify_origin(request: Request, settings: Settings) -> None:
    """Validate Origin header against the configured allowlist when present."""
    origin = request.headers.get("origin")
    if origin and origin not in settings.cors_origins:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Request origin is not permitted.",
        )


def verify_csrf_and_origin(request: Request, settings: Settings) -> None:
    """Verify Origin allowlist and double-submit CSRF cookie/header match."""
    verify_origin(request, settings)
    csrf_cookie = request.cookies.get(settings.csrf_cookie_name)
    csrf_header = request.headers.get("x-csrf-token")
    if not csrf_cookie or not csrf_header or not hmac.compare_digest(csrf_cookie, csrf_header):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="CSRF verification failed.",
        )

import uuid
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta

from fastapi import HTTPException, status
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings
from app.core.security import (
    create_access_token,
    dummy_verify_password,
    generate_csrf_token,
    generate_opaque_token,
    hash_password,
    hash_token,
    needs_password_rehash,
    verify_password,
)
from app.db.models.user import PasswordResetToken, RefreshToken, User
from app.services.email import EmailTransport


@dataclass(frozen=True)
class IssuedSession:
    user: User
    access_token: str
    expires_in: int
    refresh_token: str
    csrf_token: str


def _normalize_email(email: str) -> str:
    return email.strip().lower()


async def _issue_session(
    db: AsyncSession,
    *,
    user: User,
    settings: Settings,
    family_id: uuid.UUID | None = None,
) -> tuple[IssuedSession, RefreshToken]:
    now = datetime.now(UTC)
    raw_refresh = generate_opaque_token()
    csrf_token = generate_csrf_token()
    refresh_record = RefreshToken(
        user_id=user.id,
        family_id=family_id or uuid.uuid4(),
        token_hash=hash_token(raw_refresh),
        expires_at=now + timedelta(days=settings.refresh_token_expire_days),
    )
    db.add(refresh_record)
    await db.flush()

    access_token = create_access_token(user.id, settings)
    session = IssuedSession(
        user=user,
        access_token=access_token,
        expires_in=settings.access_token_expire_minutes * 60,
        refresh_token=raw_refresh,
        csrf_token=csrf_token,
    )
    return session, refresh_record


async def _revoke_all_user_refresh_tokens(db: AsyncSession, user_id: uuid.UUID) -> None:
    await db.execute(
        update(RefreshToken)
        .where(RefreshToken.user_id == user_id, RefreshToken.revoked_at.is_(None))
        .values(revoked_at=datetime.now(UTC))
    )


async def register_user(
    db: AsyncSession,
    *,
    email: str,
    full_name: str,
    password: str,
    settings: Settings,
) -> IssuedSession:
    normalized = _normalize_email(email)
    existing = await db.execute(select(User.id).where(User.email == normalized))
    if existing.scalar_one_or_none() is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    user = User(
        email=normalized,
        full_name=full_name.strip(),
        password_hash=hash_password(password),
        is_active=True,
    )
    db.add(user)
    await db.flush()

    session, _ = await _issue_session(db, user=user, settings=settings)
    await db.commit()
    await db.refresh(user)
    return IssuedSession(
        user=user,
        access_token=session.access_token,
        expires_in=session.expires_in,
        refresh_token=session.refresh_token,
        csrf_token=session.csrf_token,
    )


async def authenticate_user(
    db: AsyncSession,
    *,
    email: str,
    password: str,
    settings: Settings,
) -> IssuedSession:
    normalized = _normalize_email(email)
    result = await db.execute(select(User).where(User.email == normalized))
    user = result.scalar_one_or_none()

    if user is None:
        dummy_verify_password(password)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    if not verify_password(password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account is inactive.",
        )

    if needs_password_rehash(user.password_hash):
        user.password_hash = hash_password(password)

    session, _ = await _issue_session(db, user=user, settings=settings)
    await db.commit()
    await db.refresh(user)
    return IssuedSession(
        user=user,
        access_token=session.access_token,
        expires_in=session.expires_in,
        refresh_token=session.refresh_token,
        csrf_token=session.csrf_token,
    )


async def refresh_user_session(
    db: AsyncSession,
    *,
    raw_refresh_token: str | None,
    settings: Settings,
) -> IssuedSession:
    if not raw_refresh_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token missing.",
        )

    token_digest = hash_token(raw_refresh_token)
    result = await db.execute(select(RefreshToken).where(RefreshToken.token_hash == token_digest))
    record = result.scalar_one_or_none()

    if record is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid refresh token.",
        )

    now = datetime.now(UTC)

    # Reuse detection: if an already-revoked token is presented, revoke its entire family.
    if record.revoked_at is not None:
        await db.execute(
            update(RefreshToken)
            .where(RefreshToken.family_id == record.family_id, RefreshToken.revoked_at.is_(None))
            .values(revoked_at=now)
        )
        await db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token reuse detected. Please sign in again.",
        )

    if record.expires_at <= now:
        record.revoked_at = now
        await db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token expired.",
        )

    user_result = await db.execute(select(User).where(User.id == record.user_id))
    user = user_result.scalar_one_or_none()
    if user is None or not user.is_active:
        record.revoked_at = now
        await db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Account unavailable.",
        )

    session, new_record = await _issue_session(
        db, user=user, settings=settings, family_id=record.family_id
    )
    record.revoked_at = now
    record.replaced_by_id = new_record.id
    await db.commit()
    return session


async def logout_user_session(db: AsyncSession, *, raw_refresh_token: str | None) -> None:
    if not raw_refresh_token:
        return
    token_digest = hash_token(raw_refresh_token)
    result = await db.execute(select(RefreshToken).where(RefreshToken.token_hash == token_digest))
    record = result.scalar_one_or_none()
    if record is not None and record.revoked_at is None:
        record.revoked_at = datetime.now(UTC)
        await db.commit()


async def update_user_profile(db: AsyncSession, *, user: User, full_name: str) -> User:
    user.full_name = full_name.strip()
    user.updated_at = datetime.now(UTC)
    await db.commit()
    await db.refresh(user)
    return user


async def change_user_password(
    db: AsyncSession,
    *,
    user: User,
    current_password: str,
    new_password: str,
    settings: Settings,
) -> IssuedSession:
    if not verify_password(current_password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect.",
        )

    user.password_hash = hash_password(new_password)
    user.updated_at = datetime.now(UTC)
    await _revoke_all_user_refresh_tokens(db, user.id)
    session, _ = await _issue_session(db, user=user, settings=settings)
    await db.commit()
    await db.refresh(user)
    return IssuedSession(
        user=user,
        access_token=session.access_token,
        expires_in=session.expires_in,
        refresh_token=session.refresh_token,
        csrf_token=session.csrf_token,
    )


async def request_password_reset(
    db: AsyncSession,
    *,
    email: str,
    settings: Settings,
    email_transport: EmailTransport,
) -> None:
    """Create and dispatch a single-use password reset token without revealing account existence."""
    normalized = _normalize_email(email)
    result = await db.execute(select(User).where(User.email == normalized))
    user = result.scalar_one_or_none()
    if user is None or not user.is_active:
        return

    now = datetime.now(UTC)
    await db.execute(
        update(PasswordResetToken)
        .where(PasswordResetToken.user_id == user.id, PasswordResetToken.used_at.is_(None))
        .values(used_at=now)
    )

    raw_token = generate_opaque_token(32)
    reset_record = PasswordResetToken(
        user_id=user.id,
        token_hash=hash_token(raw_token),
        expires_at=now + timedelta(minutes=settings.password_reset_token_expire_minutes),
    )
    db.add(reset_record)
    await db.commit()

    await email_transport.send_password_reset(
        email=user.email,
        token=raw_token,
        expires_minutes=settings.password_reset_token_expire_minutes,
    )


async def confirm_password_reset(
    db: AsyncSession,
    *,
    raw_token: str,
    new_password: str,
) -> None:
    token_digest = hash_token(raw_token.strip())
    result = await db.execute(
        select(PasswordResetToken).where(PasswordResetToken.token_hash == token_digest)
    )
    record = result.scalar_one_or_none()
    now = datetime.now(UTC)

    if record is None or record.used_at is not None or record.expires_at <= now:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired password reset token.",
        )

    user_result = await db.execute(select(User).where(User.id == record.user_id))
    user = user_result.scalar_one_or_none()
    if user is None or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Account is unavailable for password reset.",
        )

    user.password_hash = hash_password(new_password)
    user.updated_at = now
    record.used_at = now
    await _revoke_all_user_refresh_tokens(db, user.id)
    await db.commit()

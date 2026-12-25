from typing import Annotated

from fastapi import APIRouter, Depends, Request, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.core.config import Settings, get_settings
from app.core.rate_limit import rate_limit
from app.core.security import (
    clear_auth_cookies,
    set_auth_cookies,
    verify_csrf_and_origin,
    verify_origin,
)
from app.db.models.user import User
from app.db.session import get_db
from app.schemas.auth import (
    AuthSessionResponse,
    ChangePasswordRequest,
    LoginRequest,
    MessageResponse,
    PasswordResetConfirmPayload,
    PasswordResetRequestPayload,
    RegisterRequest,
    UpdateProfileRequest,
    UserResponse,
)
from app.services.auth_service import (
    authenticate_user,
    change_user_password,
    confirm_password_reset,
    logout_user_session,
    refresh_user_session,
    register_user,
    request_password_reset,
    update_user_profile,
)
from app.services.email import EmailTransport, get_email_transport

router = APIRouter(prefix="/auth", tags=["authentication"])


@router.post(
    "/register",
    response_model=AuthSessionResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(rate_limit("auth_register", max_requests=10, window_seconds=60))],
)
async def register(
    payload: RegisterRequest,
    request: Request,
    response: Response,
    db: Annotated[AsyncSession, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> AuthSessionResponse:
    verify_origin(request, settings)
    session = await register_user(
        db,
        email=payload.email,
        full_name=payload.full_name,
        password=payload.password,
        settings=settings,
    )
    set_auth_cookies(
        response,
        refresh_token=session.refresh_token,
        csrf_token=session.csrf_token,
        settings=settings,
    )
    return AuthSessionResponse(
        access_token=session.access_token,
        expires_in=session.expires_in,
        user=UserResponse.model_validate(session.user),
    )


@router.post(
    "/login",
    response_model=AuthSessionResponse,
    dependencies=[Depends(rate_limit("auth_login", max_requests=15, window_seconds=60))],
)
async def login(
    payload: LoginRequest,
    request: Request,
    response: Response,
    db: Annotated[AsyncSession, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> AuthSessionResponse:
    verify_origin(request, settings)
    session = await authenticate_user(
        db,
        email=payload.email,
        password=payload.password,
        settings=settings,
    )
    set_auth_cookies(
        response,
        refresh_token=session.refresh_token,
        csrf_token=session.csrf_token,
        settings=settings,
    )
    return AuthSessionResponse(
        access_token=session.access_token,
        expires_in=session.expires_in,
        user=UserResponse.model_validate(session.user),
    )


@router.post(
    "/refresh",
    response_model=AuthSessionResponse,
    dependencies=[Depends(rate_limit("auth_refresh", max_requests=30, window_seconds=60))],
)
async def refresh(
    request: Request,
    response: Response,
    db: Annotated[AsyncSession, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> AuthSessionResponse:
    verify_csrf_and_origin(request, settings)
    raw_refresh = request.cookies.get(settings.refresh_cookie_name)
    session = await refresh_user_session(db, raw_refresh_token=raw_refresh, settings=settings)
    set_auth_cookies(
        response,
        refresh_token=session.refresh_token,
        csrf_token=session.csrf_token,
        settings=settings,
    )
    return AuthSessionResponse(
        access_token=session.access_token,
        expires_in=session.expires_in,
        user=UserResponse.model_validate(session.user),
    )


@router.post("/logout", response_model=MessageResponse)
async def logout(
    request: Request,
    response: Response,
    db: Annotated[AsyncSession, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> MessageResponse:
    raw_refresh = request.cookies.get(settings.refresh_cookie_name)
    if raw_refresh:
        verify_csrf_and_origin(request, settings)
    await logout_user_session(db, raw_refresh_token=raw_refresh)
    clear_auth_cookies(response, settings)
    return MessageResponse(message="Signed out successfully.")


@router.get("/me", response_model=UserResponse)
async def get_me(current_user: Annotated[User, Depends(get_current_user)]) -> UserResponse:
    return UserResponse.model_validate(current_user)


@router.patch("/me", response_model=UserResponse)
async def update_me(
    payload: UpdateProfileRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> UserResponse:
    updated = await update_user_profile(db, user=current_user, full_name=payload.full_name)
    return UserResponse.model_validate(updated)


@router.post("/change-password", response_model=AuthSessionResponse)
async def change_password(
    payload: ChangePasswordRequest,
    response: Response,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> AuthSessionResponse:
    session = await change_user_password(
        db,
        user=current_user,
        current_password=payload.current_password,
        new_password=payload.new_password,
        settings=settings,
    )
    set_auth_cookies(
        response,
        refresh_token=session.refresh_token,
        csrf_token=session.csrf_token,
        settings=settings,
    )
    return AuthSessionResponse(
        access_token=session.access_token,
        expires_in=session.expires_in,
        user=UserResponse.model_validate(session.user),
    )


@router.post(
    "/password-reset/request",
    response_model=MessageResponse,
    dependencies=[Depends(rate_limit("auth_reset_req", max_requests=5, window_seconds=60))],
)
async def password_reset_request(
    payload: PasswordResetRequestPayload,
    db: Annotated[AsyncSession, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_settings)],
    email_transport: Annotated[EmailTransport, Depends(get_email_transport)],
) -> MessageResponse:
    await request_password_reset(
        db,
        email=payload.email,
        settings=settings,
        email_transport=email_transport,
    )
    return MessageResponse(
        message="If an account matches that email, password reset instructions have been prepared."
    )


@router.post(
    "/password-reset/confirm",
    response_model=MessageResponse,
    dependencies=[Depends(rate_limit("auth_reset_confirm", max_requests=10, window_seconds=60))],
)
async def password_reset_confirm(
    payload: PasswordResetConfirmPayload,
    db: Annotated[AsyncSession, Depends(get_db)],
) -> MessageResponse:
    await confirm_password_reset(
        db,
        raw_token=payload.token,
        new_password=payload.new_password,
    )
    return MessageResponse(message="Password has been reset successfully. Please sign in.")

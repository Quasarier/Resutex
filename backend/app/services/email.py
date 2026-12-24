import logging
from typing import Protocol

from app.core.config import get_settings

logger = logging.getLogger(__name__)


class EmailTransport(Protocol):
    """Abstract email delivery interface for password-reset and account notifications."""

    async def send_password_reset(
        self, *, email: str, token: str, expires_minutes: int
    ) -> None: ...


class DevLogEmailTransport:
    """Development email transport logging sanitized reset delivery events."""

    def __init__(self) -> None:
        self.outbox: list[dict[str, object]] = []

    async def send_password_reset(self, *, email: str, token: str, expires_minutes: int) -> None:
        settings = get_settings()
        if settings.app_env.lower() == "testing":
            self.outbox.append({"email": email, "token": token, "expires_minutes": expires_minutes})
        # Never log plaintext reset tokens in production.
        if settings.app_env.lower() == "development":
            logger.info(
                "Password reset email prepared for %s (expires in %s minutes)",
                email,
                expires_minutes,
            )


default_email_transport = DevLogEmailTransport()


def get_email_transport() -> EmailTransport:
    return default_email_transport

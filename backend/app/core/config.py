import logging
from functools import lru_cache
from pathlib import Path
from typing import Literal
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from pydantic import Field, SecretStr, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

logger = logging.getLogger(__name__)

DEV_DEFAULT_JWT_SECRET = "dev-insecure-jwt-secret-change-in-production-min-32-chars"


class Settings(BaseSettings):
    """Application configuration loaded from environment variables."""

    model_config = SettingsConfigDict(
        env_file=("../.env", ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
        populate_by_name=True,
    )

    app_name: str = Field(default="Resutex API", alias="APP_NAME")
    app_version: str = "0.2.0"
    app_env: str = Field(default="development", alias="APP_ENV")
    debug: bool = Field(default=False, alias="DEBUG")
    log_level: str = Field(default="INFO", alias="LOG_LEVEL")

    cors_origins_raw: str = Field(
        default="http://localhost:5173,http://127.0.0.1:5173",
        alias="CORS_ORIGINS",
    )

    database_url: str = Field(
        default="postgresql+asyncpg://resutex:resutex_dev_password_change_me@localhost:5434/resutex",
        alias="DATABASE_URL",
    )
    db_pool_size: int = Field(default=5, ge=1, le=50, alias="DB_POOL_SIZE")
    db_max_overflow: int = Field(default=10, ge=0, le=100, alias="DB_MAX_OVERFLOW")
    db_pool_timeout: int = Field(default=30, ge=5, le=120, alias="DB_POOL_TIMEOUT")
    db_pool_recycle: int = Field(default=1800, ge=60, le=7200, alias="DB_POOL_RECYCLE")

    # Redis / ARQ async rendering queue & artifact storage
    redis_url: str = Field(default="redis://localhost:6380/0", alias="REDIS_URL")
    artifact_storage_backend: Literal["local", "s3"] = Field(
        default="local", alias="ARTIFACT_STORAGE_BACKEND"
    )
    artifact_storage_dir: str = Field(default="./.local_artifacts", alias="ARTIFACT_STORAGE_DIR")
    s3_bucket: str | None = Field(default=None, alias="S3_BUCKET")
    s3_endpoint_url: str | None = Field(default=None, alias="S3_ENDPOINT_URL")
    s3_region: str = Field(default="auto", alias="S3_REGION")
    s3_access_key_id: str | None = Field(default=None, alias="S3_ACCESS_KEY_ID")
    s3_secret_access_key: SecretStr | None = Field(default=None, alias="S3_SECRET_ACCESS_KEY")
    s3_key_prefix: str = Field(default="", alias="S3_KEY_PREFIX")
    renderer_version: str = Field(default="0.1.0", alias="RENDERER_VERSION")
    font_build_version: str = Field(default="2026.05-bookworm-6fonts", alias="FONT_BUILD_VERSION")
    render_job_timeout_seconds: int = Field(
        default=20, ge=5, le=120, alias="RENDER_JOB_TIMEOUT_SECONDS"
    )
    render_job_max_attempts: int = Field(default=3, ge=1, le=5, alias="RENDER_JOB_MAX_ATTEMPTS")
    render_rate_limit_per_minute: int = Field(
        default=20, ge=1, le=200, alias="RENDER_RATE_LIMIT_PER_MINUTE"
    )
    render_max_pages: int = Field(default=10, ge=1, le=25)
    resume_import_max_bytes: int = Field(default=512 * 1024, ge=1024)

    # Authentication & session settings (compatible with both same-origin proxy & shared domain)
    jwt_secret_key: str = Field(default=DEV_DEFAULT_JWT_SECRET, alias="JWT_SECRET_KEY")
    jwt_algorithm: str = Field(default="HS256", alias="JWT_ALGORITHM")
    access_token_expire_minutes: int = Field(
        default=15, ge=1, le=120, alias="ACCESS_TOKEN_EXPIRE_MINUTES"
    )
    refresh_token_expire_days: int = Field(
        default=14, ge=1, le=90, alias="REFRESH_TOKEN_EXPIRE_DAYS"
    )
    password_reset_token_expire_minutes: int = Field(
        default=30, ge=5, le=1440, alias="PASSWORD_RESET_TOKEN_EXPIRE_MINUTES"
    )
    cookie_secure: bool = Field(default=False, alias="COOKIE_SECURE")
    cookie_samesite: Literal["lax", "strict", "none"] = Field(
        default="lax", alias="COOKIE_SAMESITE"
    )
    cookie_domain: str | None = Field(default=None, alias="COOKIE_DOMAIN")
    refresh_cookie_name: str = "resutex_refresh_token"
    csrf_cookie_name: str = "resutex_csrf_token"
    rate_limit_enabled: bool = Field(default=True, alias="RATE_LIMIT_ENABLED")
    rate_limit_backend: Literal["auto", "redis", "memory"] = Field(
        default="auto", alias="RATE_LIMIT_BACKEND"
    )
    rate_limit_fail_mode: Literal["fallback", "closed"] = Field(
        default="fallback", alias="RATE_LIMIT_FAIL_MODE"
    )
    max_request_body_bytes: int = Field(
        default=1024 * 1024, ge=65536, le=10 * 1024 * 1024, alias="MAX_REQUEST_BODY_BYTES"
    )

    # AI Resume Assistant (Phase 8 — strictly backend-only, OpenAI-compatible)
    ai_enabled: bool = Field(default=True, alias="AI_ENABLED")
    ai_provider: str = Field(default="openai_compatible", alias="AI_PROVIDER")
    ai_base_url: str = Field(default="https://api.openai.com/v1", alias="AI_BASE_URL")
    ai_api_key: SecretStr | None = Field(default=None, alias="AI_API_KEY")
    ai_model: str = Field(default="gpt-4o-mini", alias="AI_MODEL")
    ai_temperature: float = Field(default=0.2, ge=0.0, le=1.0, alias="AI_TEMPERATURE")
    ai_timeout_seconds: float = Field(default=25.0, ge=3.0, le=120.0, alias="AI_TIMEOUT_SECONDS")
    ai_max_output_tokens: int = Field(default=1200, ge=128, le=4096, alias="AI_MAX_OUTPUT_TOKENS")
    ai_max_retries: int = Field(default=1, ge=0, le=3, alias="AI_MAX_RETRIES")
    ai_rate_limit_per_minute: int = Field(
        default=10, ge=1, le=120, alias="AI_RATE_LIMIT_PER_MINUTE"
    )
    ai_daily_user_quota: int = Field(default=50, ge=1, le=10000, alias="AI_DAILY_USER_QUOTA")

    shared_dir_override: str | None = Field(default=None, alias="SHARED_DIR")

    @field_validator("database_url", mode="before")
    @classmethod
    def normalize_database_url(cls, value: object) -> object:
        """Normalize postgres:// / postgresql:// URLs and sslmode for SQLAlchemy asyncpg."""
        if not isinstance(value, str):
            return value
        text = value.strip()
        if text.startswith("postgres://"):
            text = "postgresql+asyncpg://" + text[len("postgres://") :]
        elif text.startswith("postgresql://"):
            text = "postgresql+asyncpg://" + text[len("postgresql://") :]

        parts = urlsplit(text)
        if not parts.query:
            return text
        params = parse_qsl(parts.query, keep_blank_values=True)
        keys = {k for k, _ in params}
        if "sslmode" in keys and "ssl" not in keys:
            renamed = [("ssl" if k == "sslmode" else k, v) for k, v in params]
            return urlunsplit(parts._replace(query=urlencode(renamed)))
        return text

    @field_validator("s3_bucket", "s3_endpoint_url", "s3_access_key_id", mode="before")
    @classmethod
    def normalize_optional_s3_str(cls, value: object) -> str | None:
        if value is None:
            return None
        text = str(value).strip()
        return text or None

    @field_validator("s3_secret_access_key", "ai_api_key", mode="before")
    @classmethod
    def normalize_optional_secret(cls, value: object) -> str | None:
        if value is None:
            return None
        if isinstance(value, SecretStr):
            text = value.get_secret_value().strip()
            return text or None
        text = str(value).strip()
        return text or None

    @field_validator("cookie_domain", mode="before")
    @classmethod
    def normalize_cookie_domain(cls, value: object) -> str | None:
        if value is None:
            return None
        text = str(value).strip()
        return text or None

    @property
    def cors_origins(self) -> list[str]:
        """Parse comma-separated CORS origins cleanly."""
        return [origin.strip() for origin in self.cors_origins_raw.split(",") if origin.strip()]

    @property
    def is_ai_configured(self) -> bool:
        """Return True only when AI is enabled with non-empty provider credentials."""
        if not self.ai_enabled or self.ai_api_key is None:
            return False
        return bool(
            self.ai_api_key.get_secret_value().strip()
            and self.ai_base_url.strip()
            and self.ai_model.strip()
        )

    @property
    def shared_dir(self) -> Path:
        """Resolve path to the shared contracts directory (local or Docker mount)."""
        if self.shared_dir_override:
            return Path(self.shared_dir_override).resolve()
        return Path(__file__).resolve().parents[3] / "shared"


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return cached settings instance."""
    settings = Settings()
    if settings.app_env.lower() == "production":
        if settings.jwt_secret_key == DEV_DEFAULT_JWT_SECRET or len(settings.jwt_secret_key) < 32:
            logger.warning(
                "JWT_SECRET_KEY is using a development default or is shorter than 32 characters."
            )
        if not settings.cookie_secure:
            logger.warning("COOKIE_SECURE is false in production; HTTPS cookies are recommended.")
        if settings.debug:
            logger.warning("DEBUG is enabled in production; set DEBUG=false.")
        if "*" in settings.cors_origins:
            logger.warning("CORS_ORIGINS contains wildcard '*' in production.")
        if settings.artifact_storage_backend == "s3" and not settings.s3_bucket:
            logger.warning("ARTIFACT_STORAGE_BACKEND=s3 requires S3_BUCKET to be configured.")
    return settings

from httpx import AsyncClient
from sqlalchemy.dialects.postgresql.asyncpg import PGDialect_asyncpg
from sqlalchemy.engine import make_url

from app.core.config import Settings


def test_cors_origins_parsing() -> None:
    settings = Settings(CORS_ORIGINS="http://localhost:5173, https://example.com ,")
    assert settings.cors_origins == ["http://localhost:5173", "https://example.com"]


def test_database_url_normalization_for_render_asyncpg() -> None:
    assert (
        Settings(DATABASE_URL="postgresql://u:p@host:5432/db").database_url
        == "postgresql+asyncpg://u:p@host:5432/db"
    )
    ssl_settings = Settings(DATABASE_URL="postgres://u:p@host:5432/db?sslmode=require")
    assert ssl_settings.database_url == "postgresql+asyncpg://u:p@host:5432/db?ssl=require"
    assert (
        Settings(DATABASE_URL="postgresql+asyncpg://u:p@host:5432/db?ssl=require").database_url
        == "postgresql+asyncpg://u:p@host:5432/db?ssl=require"
    )
    _, kwargs = PGDialect_asyncpg().create_connect_args(make_url(ssl_settings.database_url))
    assert kwargs["ssl"] == "require"
    assert "sslmode" not in kwargs


async def test_404_returns_structured_error_envelope(client: AsyncClient) -> None:
    response = await client.get("/api/does-not-exist")
    assert response.status_code == 404
    body = response.json()
    assert body["error"]["code"] == "http_404"
    assert isinstance(body["error"]["message"], str)

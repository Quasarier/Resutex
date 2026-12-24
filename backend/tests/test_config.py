from httpx import AsyncClient

from app.core.config import Settings


def test_cors_origins_parsing() -> None:
    settings = Settings(CORS_ORIGINS="http://localhost:5173, https://example.com ,")
    assert settings.cors_origins == ["http://localhost:5173", "https://example.com"]


async def test_404_returns_structured_error_envelope(client: AsyncClient) -> None:
    response = await client.get("/api/does-not-exist")
    assert response.status_code == 404
    body = response.json()
    assert body["error"]["code"] == "http_404"
    assert isinstance(body["error"]["message"], str)

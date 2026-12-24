import uuid
from datetime import UTC, datetime, timedelta

import jwt
import pytest
from httpx import AsyncClient

from app.core.config import Settings, get_settings
from app.core.rate_limit import rate_limiter
from app.core.security import (
    AuthTokenError,
    create_access_token,
    decode_access_token,
    hash_password,
    hash_token,
    verify_password,
)
from app.services.email import default_email_transport


def test_argon2id_password_hashing() -> None:
    hashed = hash_password("StrongPass123")
    assert hashed.startswith("$argon2id$")
    assert verify_password("StrongPass123", hashed) is True
    assert verify_password("WrongPass123", hashed) is False


def test_jwt_encode_decode_and_expiry() -> None:
    settings = Settings(JWT_SECRET_KEY="a" * 40, ACCESS_TOKEN_EXPIRE_MINUTES=5)
    uid = uuid.uuid4()
    token = create_access_token(uid, settings)
    assert decode_access_token(token, settings) == uid

    expired_payload = {
        "sub": str(uid),
        "type": "access",
        "exp": int((datetime.now(UTC) - timedelta(seconds=10)).timestamp()),
    }
    expired_token = jwt.encode(expired_payload, settings.jwt_secret_key, algorithm="HS256")
    with pytest.raises(AuthTokenError):
        decode_access_token(expired_token, settings)


def test_hash_token_is_sha256_hex() -> None:
    digest = hash_token("sample-opaque-token")
    assert len(digest) == 64
    assert digest == hash_token("sample-opaque-token")
    assert digest != hash_token("different-token")


async def _register(
    client: AsyncClient, email: str, password: str = "SecurePass1", full_name: str = "Test User"
) -> dict[str, object]:
    response = await client.post(
        "/api/auth/register",
        json={"email": email, "password": password, "full_name": full_name},
    )
    assert response.status_code == 201, response.text
    return response.json()  # type: ignore[no-any-return]


@pytest.mark.usefixtures("db_clean")
async def test_register_login_me_and_duplicate_email(client: AsyncClient) -> None:
    weak = await client.post(
        "/api/auth/register",
        json={"email": "weak@example.com", "password": "short", "full_name": "Weak"},
    )
    assert weak.status_code == 422

    reg = await _register(client, "Alice@Example.com", full_name="Alice Mercer")
    assert reg["user"]["email"] == "alice@example.com"  # type: ignore[index]
    assert "resutex_refresh_token" in client.cookies
    assert "resutex_csrf_token" in client.cookies

    dup = await client.post(
        "/api/auth/register",
        json={"email": "alice@example.com", "password": "AnotherPass1", "full_name": "Dup"},
    )
    assert dup.status_code == 409

    bad_login = await client.post(
        "/api/auth/login",
        json={"email": "alice@example.com", "password": "WrongPassword1"},
    )
    assert bad_login.status_code == 401

    good_login = await client.post(
        "/api/auth/login",
        json={"email": "alice@example.com", "password": "SecurePass1"},
    )
    assert good_login.status_code == 200
    token = good_login.json()["access_token"]

    unauth_me = await client.get("/api/auth/me")
    assert unauth_me.status_code == 401

    me = await client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["full_name"] == "Alice Mercer"


@pytest.mark.usefixtures("db_clean")
async def test_refresh_rotation_csrf_and_reuse_detection(client: AsyncClient) -> None:
    await _register(client, "bob@example.com", full_name="Bob Stone")
    old_refresh = client.cookies.get("resutex_refresh_token")
    csrf = client.cookies.get("resutex_csrf_token")
    assert old_refresh and csrf

    # Missing CSRF header must be rejected.
    no_csrf = await client.post("/api/auth/refresh")
    assert no_csrf.status_code == 403

    # Valid refresh rotates the token.
    rotated = await client.post("/api/auth/refresh", headers={"X-CSRF-Token": csrf})
    assert rotated.status_code == 200
    new_refresh = client.cookies.get("resutex_refresh_token")
    new_csrf = client.cookies.get("resutex_csrf_token")
    assert new_refresh and new_refresh != old_refresh
    assert new_csrf

    # Reuse old revoked refresh token -> 401 AND revokes entire family (including new_refresh).
    client.cookies.set("resutex_refresh_token", old_refresh)
    reused = await client.post("/api/auth/refresh", headers={"X-CSRF-Token": new_csrf})
    assert reused.status_code == 401

    client.cookies.set("resutex_refresh_token", new_refresh)
    after_family_revoke = await client.post("/api/auth/refresh", headers={"X-CSRF-Token": new_csrf})
    assert after_family_revoke.status_code == 401


@pytest.mark.usefixtures("db_clean")
async def test_logout_revokes_session(client: AsyncClient) -> None:
    await _register(client, "carol@example.com")
    saved_refresh = client.cookies.get("resutex_refresh_token")
    saved_csrf = client.cookies.get("resutex_csrf_token")
    assert saved_refresh and saved_csrf

    out = await client.post("/api/auth/logout", headers={"X-CSRF-Token": saved_csrf})
    assert out.status_code == 200

    # Presenting the logged-out refresh token must fail.
    client.cookies.set("resutex_refresh_token", saved_refresh)
    client.cookies.set("resutex_csrf_token", saved_csrf)
    ref = await client.post("/api/auth/refresh", headers={"X-CSRF-Token": saved_csrf})
    assert ref.status_code == 401


@pytest.mark.usefixtures("db_clean")
async def test_profile_update_and_change_password(client: AsyncClient) -> None:
    reg = await _register(client, "dana@example.com", full_name="Dana Lee")
    access = str(reg["access_token"])
    old_refresh = client.cookies.get("resutex_refresh_token")
    old_csrf = client.cookies.get("resutex_csrf_token")
    assert old_refresh and old_csrf

    upd = await client.patch(
        "/api/auth/me",
        json={"full_name": "Dana K. Lee"},
        headers={"Authorization": f"Bearer {access}"},
    )
    assert upd.status_code == 200
    assert upd.json()["full_name"] == "Dana K. Lee"

    wrong = await client.post(
        "/api/auth/change-password",
        json={"current_password": "WrongPassword1", "new_password": "NewPassword2"},
        headers={"Authorization": f"Bearer {access}"},
    )
    assert wrong.status_code == 400

    changed = await client.post(
        "/api/auth/change-password",
        json={"current_password": "SecurePass1", "new_password": "NewPassword2"},
        headers={"Authorization": f"Bearer {access}"},
    )
    assert changed.status_code == 200

    # Old refresh token must be revoked.
    client.cookies.set("resutex_refresh_token", old_refresh)
    client.cookies.set("resutex_csrf_token", old_csrf)
    old_ref_attempt = await client.post("/api/auth/refresh", headers={"X-CSRF-Token": old_csrf})
    assert old_ref_attempt.status_code == 401

    login_new = await client.post(
        "/api/auth/login",
        json={"email": "dana@example.com", "password": "NewPassword2"},
    )
    assert login_new.status_code == 200


@pytest.mark.usefixtures("db_clean")
async def test_password_reset_flow_is_single_use_and_non_enumerating(client: AsyncClient) -> None:
    await _register(client, "eli@example.com")

    # Unknown email returns identical 200 message without enqueueing token.
    unknown = await client.post(
        "/api/auth/password-reset/request",
        json={"email": "nobody@example.com"},
    )
    assert unknown.status_code == 200
    assert len(default_email_transport.outbox) == 0

    known = await client.post(
        "/api/auth/password-reset/request",
        json={"email": "eli@example.com"},
    )
    assert known.status_code == 200
    assert known.json()["message"] == unknown.json()["message"]
    assert len(default_email_transport.outbox) == 1

    reset_token = str(default_email_transport.outbox[0]["token"])
    confirm = await client.post(
        "/api/auth/password-reset/confirm",
        json={"token": reset_token, "new_password": "ResetPassword9"},
    )
    assert confirm.status_code == 200

    # Token cannot be reused.
    reuse = await client.post(
        "/api/auth/password-reset/confirm",
        json={"token": reset_token, "new_password": "ResetPassword10"},
    )
    assert reuse.status_code == 400

    # New password works; old password rejected.
    old_login = await client.post(
        "/api/auth/login",
        json={"email": "eli@example.com", "password": "SecurePass1"},
    )
    assert old_login.status_code == 401
    new_login = await client.post(
        "/api/auth/login",
        json={"email": "eli@example.com", "password": "ResetPassword9"},
    )
    assert new_login.status_code == 200


@pytest.mark.usefixtures("db_clean")
async def test_rate_limit_enforced_on_login(
    client: AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("RATE_LIMIT_ENABLED", "true")
    get_settings.cache_clear()
    rate_limiter.reset()

    statuses = []
    for _ in range(16):
        resp = await client.post(
            "/api/auth/login",
            json={"email": "ratelimit@example.com", "password": "WrongPassword1"},
        )
        statuses.append(resp.status_code)

    assert 429 in statuses

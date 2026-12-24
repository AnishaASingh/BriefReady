from app.core.config import get_settings


def test_register_returns_user_without_password_hash_and_sets_cookie(client):
    resp = client.post(
        "/api/auth/register",
        json={
            "full_name": "Priya Verma",
            "email": "priya@example.com",
            "password": "StrongPassword123!",
        },
    )
    assert resp.status_code == 201
    body = resp.json()
    assert "access_token" in body
    assert body["user"]["email"] == "priya@example.com"
    assert "password_hash" not in body["user"]

    settings = get_settings()
    assert settings.refresh_cookie_name in resp.cookies


def test_register_duplicate_email_fails(client):
    payload = {
        "full_name": "Priya Verma",
        "email": "dup@example.com",
        "password": "StrongPassword123!",
    }
    assert client.post("/api/auth/register", json=payload).status_code == 201
    assert client.post("/api/auth/register", json=payload).status_code == 409


def test_login_valid_and_invalid_credentials(client):
    client.post(
        "/api/auth/register",
        json={
            "full_name": "Aarav Mehta",
            "email": "aarav@example.com",
            "password": "ValidPassword123!",
        },
    )

    ok = client.post(
        "/api/auth/login",
        json={"email": "aarav@example.com", "password": "ValidPassword123!"},
    )
    assert ok.status_code == 200
    token = ok.json()["access_token"]

    me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["email"] == "aarav@example.com"
    assert "password_hash" not in me.json()

    bad = client.post(
        "/api/auth/login",
        json={"email": "aarav@example.com", "password": "WrongPassword!"},
    )
    assert bad.status_code == 401


def test_refresh_rotation_and_logout_invalidation(client):
    reg = client.post(
        "/api/auth/register",
        json={
            "full_name": "Neha Kapoor",
            "email": "neha@example.com",
            "password": "StrongPassword123!",
        },
    )
    assert reg.status_code == 201

    refreshed = client.post("/api/auth/refresh")
    assert refreshed.status_code == 200
    assert refreshed.json()["access_token"]

    logout = client.post("/api/auth/logout")
    assert logout.status_code == 200

    after_logout = client.post("/api/auth/refresh")
    assert after_logout.status_code == 401


def test_protected_endpoint_requires_auth(client):
    assert client.get("/api/auth/me").status_code == 401
    assert client.get("/api/projects").status_code == 401

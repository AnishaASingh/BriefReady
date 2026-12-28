import json
from tests.conftest import TestingSessionLocal, register_and_auth
from app.services import requirement_service
from app.services.ai.base_provider import BaseAIProvider
from app.services.ai.provider_factory import _resolve_model


class _StubAIProvider(BaseAIProvider):
    provider_name = "stub"
    model_name = "stub-model"

    def __init__(self, payload: dict):
        self._payload = payload

    def generate_structured_json(self, system_prompt: str, user_prompt: str) -> str:
        return json.dumps(self._payload, ensure_ascii=False)


def _create_sample_project(client, headers, **overrides):
    body = {
        "project_name": "Round 3 Test Project",
        "client_name": "Acme Retail",
        "client_email": "owner@acme.example",
        "client_phone": "+919876543210",
        "category": "E-Commerce",
        "original_request": (
            "We need a modern e-commerce website quickly with payment options, "
            "user login, and an admin panel."
        ),
        "currency": "INR",
    }
    body.update(overrides)
    resp = client.post("/api/projects", json=body, headers=headers)
    assert resp.status_code == 201, resp.text
    return resp.json()


def test_demo_info_login_and_isolation(client):
    # Real user creates a private project
    _, real_headers = register_and_auth(client, "Private User", "private@example.com")
    private_proj = _create_sample_project(client, real_headers, project_name="Private Secret Project")

    # Demo info exposes demo credentials only
    info_resp = client.get("/api/auth/demo-info")
    assert info_resp.status_code == 200
    info = info_resp.json()
    assert info["enabled"] is True
    assert info["email"]
    assert info["password"]

    # Demo login issues real JWT and seeds sample project idempotently
    demo_resp = client.post("/api/auth/demo-login")
    assert demo_resp.status_code == 200, demo_resp.text
    demo_data = demo_resp.json()
    assert demo_data["user"]["is_demo"] is True
    assert demo_data["user"]["role"] == "demo"
    demo_headers = {"Authorization": f"Bearer {demo_data['access_token']}"}

    # Demo user sees seeded sample project, NOT the real user's private project
    demo_projects = client.get("/api/projects", headers=demo_headers).json()
    assert len(demo_projects) == 1
    assert "Sample" in demo_projects[0]["project_name"]
    assert demo_projects[0]["id"] != private_proj["id"]

    # Strict cross-user isolation
    assert client.get(f"/api/projects/{private_proj['id']}", headers=demo_headers).status_code == 404
    assert client.delete(f"/api/projects/{private_proj['id']}", headers=demo_headers).status_code == 404

    # Second demo login is idempotent (no duplicate sample projects)
    demo_resp_2 = client.post("/api/auth/demo-login")
    assert demo_resp_2.status_code == 200
    demo_projects_2 = client.get("/api/projects", headers=demo_headers).json()
    assert len(demo_projects_2) == 1


def test_multilingual_analysis_preserves_original_and_verifies_devanagari(client):
    user_data, headers = register_and_auth(client, "Lang Tester", "lang@example.com")
    marathi_request = (
        "आम्हाला आधुनिक ई-कॉमर्स वेबसाइट हवी आहे ज्यात ऑनलाइन पेमेंट पर्याय आणि युझर लॉगिन असेल."
    )
    proj = _create_sample_project(client, headers, original_request=marathi_request)

    stub_payload = {
        "project_objective": "ऑनलाइन स्टोअर तयार करणे",
        "project_type": "ई-कॉमर्स वेबसाइट",
        "timeline": {"value": None, "status": "missing", "source_phrase": None},
        "budget": {"value": None, "status": "missing", "source_phrase": None},
        "requirements": [
            {
                "title": "ऑनलाइन पेमेंट पर्याय",
                "description": "ग्राहकांना ऑनलाइन पेमेंट करता आले पाहिजे.",
                "category": "Payments",
                "status": "confirmed",
                "source_phrase": "ऑनलाइन पेमेंट पर्याय",
                "reason": "मूळ विनंतीमध्ये थेट नमूद आहे.",
            },
            {
                "title": "हॅल्युसिनेटेड रिपोर्ट्स",
                "description": "न सांगितलेले रिपोर्ट्स",
                "category": "Analytics",
                "status": "confirmed",
                "source_phrase": "हे वाक्य मूळ विनंतीमध्ये नाही",
                "reason": "AI claimed confirmed without verbatim phrase.",
            },
        ],
        "ambiguities": [],
        "missing_information": [],
        "important_decisions": [],
    }

    db = TestingSessionLocal()
    try:
        out = requirement_service.run_project_analysis(
            db,
            user_data["user"]["id"],
            proj["id"],
            language="mr",
            provider=_StubAIProvider(stub_payload),
        )
        assert out.analysis_language == "mr"
        # Original request is NEVER modified or translated
        assert out.original_request == marathi_request
        by_title = {r.title: r for r in out.requirements}
        assert by_title["ऑनलाइन पेमेंट पर्याय"].classification == "confirmed"
        # Unsupported phrase MUST be downgraded to review
        assert by_title["हॅल्युसिनेटेड रिपोर्ट्स"].classification == "review"
    finally:
        db.close()

    # History returns analysis_language
    hist = client.get(f"/api/projects/{proj['id']}/requirements/history", headers=headers)
    assert hist.status_code == 200
    assert hist.json()[0]["analysis_language"] == "mr"

    # Invalid language rejected cleanly
    bad = client.post(
        f"/api/projects/{proj['id']}/requirements/analyze",
        json={"language": "xx"},
        headers=headers,
    )
    assert bad.status_code == 422


def test_provider_model_resolution_fixes_groq_default():
    assert _resolve_model("groq", None) == "openai/gpt-oss-120b"
    assert _resolve_model("groq", "gemini-2.5-flash") == "openai/gpt-oss-120b"
    assert _resolve_model("groq", "llama-3.1-8b-instant") == "llama-3.1-8b-instant"
    assert _resolve_model("openai", "gemini-2.5-flash") == "gpt-4o-mini"
    assert _resolve_model("gemini", None) == "gemini-2.5-flash"


def test_notifications_honest_not_configured_and_validation(client, monkeypatch):
    # Ensure env credentials are unset for this test
    from app.core.config import get_settings

    settings = get_settings()
    monkeypatch.setattr(settings, "smtp_host", None)
    monkeypatch.setattr(settings, "smtp_user", None)
    monkeypatch.setattr(settings, "smtp_password", None)
    monkeypatch.setattr(settings, "email_from", None)
    monkeypatch.setattr(settings, "resend_api_key", None)
    monkeypatch.setattr(settings, "whatsapp_api_token", None)
    monkeypatch.setattr(settings, "whatsapp_phone_number_id", None)
    monkeypatch.setattr(settings, "twilio_account_sid", None)
    monkeypatch.setattr(settings, "twilio_auth_token", None)
    monkeypatch.setattr(settings, "twilio_whatsapp_from", None)

    _, headers = register_and_auth(client, "Notif User", "notif@example.com")
    proj = _create_sample_project(client, headers)

    st = client.get("/api/notifications/status", headers=headers)
    assert st.status_code == 200
    assert st.json()["email"]["configured"] is False
    assert st.json()["whatsapp"]["configured"] is False

    # Email send reports not_configured truthfully and logs to DB
    res = client.post(
        f"/api/projects/{proj['id']}/notifications/send",
        json={
            "channel": "email",
            "event_type": "client_review_invite",
            "recipient": "client@example.com",
            "action_url": "/client-review/sample-token",
        },
        headers=headers,
    )
    assert res.status_code == 200, res.text
    data = res.json()
    assert data["delivered"] is False
    assert data["status"] == "not_configured"
    assert data["log"]["status"] == "not_configured"

    # WhatsApp invalid phone rejected
    bad_wa = client.post(
        f"/api/projects/{proj['id']}/notifications/send",
        json={
            "channel": "whatsapp",
            "event_type": "clarification_request",
            "recipient": "abc",
        },
        headers=headers,
    )
    assert bad_wa.status_code == 422

    # Valid WhatsApp phone logs not_configured
    wa = client.post(
        f"/api/projects/{proj['id']}/notifications/send",
        json={
            "channel": "whatsapp",
            "event_type": "scope_change",
            "recipient": "+919876543210",
        },
        headers=headers,
    )
    assert wa.status_code == 200
    assert wa.json()["delivered"] is False
    assert wa.json()["status"] == "not_configured"

    logs = client.get(f"/api/projects/{proj['id']}/notifications", headers=headers).json()
    assert len(logs) == 2

    # Cross-user isolation
    _, other_headers = register_and_auth(client, "Other User", "other@example.com")
    assert client.get(f"/api/projects/{proj['id']}/notifications", headers=other_headers).status_code == 404


def test_estimation_generation_missing_exclusion_and_manual_adjustment(client):
    user_data, headers = register_and_auth(client, "Est User", "est@example.com")
    proj = _create_sample_project(client, headers)

    # Seed analysis with confirmed + unclear + missing requirements
    stub_payload = {
        "project_objective": "Online store",
        "project_type": "E-Commerce",
        "timeline": {"value": None, "status": "missing", "source_phrase": None},
        "budget": {"value": None, "status": "missing", "source_phrase": None},
        "requirements": [
            {
                "title": "Payment options",
                "description": "Accept online payments at checkout",
                "category": "Payments",
                "status": "confirmed",
                "source_phrase": "payment options",
                "reason": "Explicitly requested",
            },
            {
                "title": "Admin panel",
                "description": "Admin management dashboard",
                "category": "Admin",
                "status": "unclear",
                "source_phrase": "admin panel",
                "reason": "Details unspecified",
            },
            {
                "title": "Shipping provider integration",
                "description": "Courier details missing",
                "category": "Shipping",
                "status": "missing",
                "source_phrase": None,
                "reason": "Not stated",
            },
        ],
        "ambiguities": [],
        "missing_information": [],
        "important_decisions": [],
    }
    db = TestingSessionLocal()
    try:
        requirement_service.run_project_analysis(
            db, user_data["user"]["id"], proj["id"], provider=_StubAIProvider(stub_payload)
        )
    finally:
        db.close()

    # Generate WITHOUT hourly rate -> costs must be null (never invented!)
    gen = client.post(
        f"/api/projects/{proj['id']}/estimations/generate",
        json={"currency": "INR", "hours_per_day": "6.00", "contingency_percent": "20.00"},
        headers=headers,
    )
    assert gen.status_code == 201, gen.text
    est = gen.json()
    assert est["cost_expected"] is None
    assert est["cost_low"] is None
    assert est["cost_high"] is None
    assert any("Shipping provider integration" in w for w in est["unconfirmed_warnings"])
    module_names = [m["module_name"] for m in est["modules"]]
    # Missing item category must NOT be counted as confirmed baseline module hours
    assert "Shipping" not in module_names
    assert len(est["high_effort_items"]) >= 1

    # Manual adjustment adds hourly rate and overrides module hours
    adj = client.patch(
        f"/api/projects/{proj['id']}/estimations/{est['id']}",
        json={
            "hourly_rate": "1000.00",
            "module_adjustments": [{"module_name": "Payments", "hours_expected": "24.00"}],
            "adjustment_note": "Added webhook retry handling",
        },
        headers=headers,
    )
    assert adj.status_code == 200, adj.text
    updated = adj.json()
    assert updated["is_manually_adjusted"] is True
    assert updated["cost_expected"] is not None
    assert float(updated["cost_expected"]) > 0
    assert updated["adjustment_note"] == "Added webhook retry handling"

    # Dashboard summary marks modules connected
    summary = client.get("/api/dashboard/summary", headers=headers).json()
    assert summary["decisions_module_connected"] is True
    assert summary["scope_changes_module_connected"] is True

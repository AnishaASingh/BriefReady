"""
Regression tests for all P0, P1, and P2 Round 3 audit fixes.
"""
import json
from datetime import datetime, timedelta, timezone
from decimal import Decimal

from app.core.config import get_settings
from app.models.brief import ProjectBrief
from app.models.client_review import ClientReview
from app.services import requirement_service
from app.services.ai.base_provider import BaseAIProvider
from app.services.ai.provider_factory import get_ai_provider
from tests.conftest import TestingSessionLocal, register_and_auth


class _StubProvider(BaseAIProvider):
    provider_name = "stub"
    model_name = "stub-1"

    def __init__(self, payload: dict):
        self._payload = payload

    def generate_structured_json(self, system_prompt: str, user_prompt: str) -> str:
        return json.dumps(self._payload, ensure_ascii=False)


def _create_project(client, headers, **overrides):
    body = {
        "project_name": "Regression Test App",
        "client_name": "Reg Client",
        "client_email": "reg@client.example",
        "client_phone": "+919876543210",
        "category": "E-Commerce",
        "original_request": (
            "Build a modern online store with payment options, user login, and an admin panel."
        ),
        "currency": "INR",
    }
    body.update(overrides)
    r = client.post("/api/projects", json=body, headers=headers)
    assert r.status_code == 201, r.text
    return r.json()


def test_p0_missing_info_and_important_decision_patch_updates_readiness(client):
    user_data, headers = register_and_auth(client, "P0 User", "p0@example.com")
    _, other_headers = register_and_auth(client, "Other", "p0other@example.com")
    proj = _create_project(client, headers)

    payload = {
        "project_objective": "Online store",
        "project_type": "E-commerce",
        "timeline": {"value": None, "status": "missing", "source_phrase": None},
        "budget": {"value": None, "status": "missing", "source_phrase": None},
        "requirements": [
            {
                "title": "Payment options",
                "description": "Support online payments",
                "category": "Payments",
                "status": "confirmed",
                "source_phrase": "payment options",
                "reason": "Explicitly requested",
            }
        ],
        "ambiguities": [],
        "missing_information": [
            {
                "title": "Payment gateway choice",
                "description": "Need exact gateway",
                "category": "Payments",
                "priority": "critical",
                "suggested_question": "Which payment gateway?",
            }
        ],
        "important_decisions": [
            {
                "title": "Confirm refund rules",
                "description": "Define refund window",
                "reason": "Affects checkout flow",
                "priority": "critical",
            }
        ],
    }
    db = TestingSessionLocal()
    try:
        analysis = requirement_service.run_project_analysis(
            db, user_data["user"]["id"], proj["id"], provider=_StubProvider(payload)
        )
    finally:
        db.close()

    mid = analysis.missing_information[0].id
    did = analysis.important_decisions[0].id

    # Readiness initially lacks points for open critical missing info & pending decision
    before = client.get(f"/api/projects/{proj['id']}/monitoring", headers=headers).json()
    before_score = before["readiness"]["score"]

    # Unauthorized cross-user PATCH must fail with 404
    assert (
        client.patch(
            f"/api/projects/{proj['id']}/missing-information/{mid}",
            json={"status": "answered"},
            headers=other_headers,
        ).status_code
        == 404
    )
    assert (
        client.patch(
            f"/api/projects/{proj['id']}/important-decisions/{did}",
            json={"status": "resolved"},
            headers=other_headers,
        ).status_code
        == 404
    )

    # Mark missing info answered & decision resolved
    r1 = client.patch(
        f"/api/projects/{proj['id']}/missing-information/{mid}",
        json={"status": "answered"},
        headers=headers,
    )
    assert r1.status_code == 200 and r1.json()["status"] == "answered"

    r2 = client.patch(
        f"/api/projects/{proj['id']}/important-decisions/{did}",
        json={"status": "resolved"},
        headers=headers,
    )
    assert r2.status_code == 200 and r2.json()["status"] == "resolved"

    # Invalid status rejected
    assert (
        client.patch(
            f"/api/projects/{proj['id']}/missing-information/{mid}",
            json={"status": "bogus"},
            headers=headers,
        ).status_code
        == 422
    )

    # Readiness score MUST jump by +30 (15 + 15)
    after = client.get(f"/api/projects/{proj['id']}/monitoring", headers=headers).json()
    assert after["readiness"]["score"] == before_score + 30


def test_p0_superseded_brief_blocked_and_rejected_req_excluded_and_draft_recon_excluded(client):
    user_data, headers = register_and_auth(client, "Brief User", "brief@example.com")
    proj = _create_project(client, headers)

    payload = {
        "project_objective": "Online store",
        "project_type": "E-commerce",
        "timeline": {"value": None, "status": "missing", "source_phrase": None},
        "budget": {"value": None, "status": "missing", "source_phrase": None},
        "requirements": [
            {
                "title": "Payment options",
                "description": "Support online payments",
                "category": "Payments",
                "status": "confirmed",
                "source_phrase": "payment options",
                "reason": "Explicit",
            },
            {
                "title": "User login",
                "description": "User authentication",
                "category": "Auth",
                "status": "confirmed",
                "source_phrase": "user login",
                "reason": "Explicit",
            },
        ],
        "ambiguities": [],
        "missing_information": [
            {
                "title": "Hosting owner",
                "description": "Who owns hosting?",
                "category": "Ops",
                "priority": "important",
                "suggested_question": "Will you provide hosting?",
            }
        ],
        "important_decisions": [],
    }
    db = TestingSessionLocal()
    try:
        analysis = requirement_service.run_project_analysis(
            db, user_data["user"]["id"], proj["id"], provider=_StubProvider(payload)
        )
    finally:
        db.close()

    # Freelancer rejects 'User login'
    login_req = next(r for r in analysis.requirements if r.title == "User login")
    rej = client.patch(
        f"/api/projects/{proj['id']}/requirements/{login_req.id}",
        json={"review_status": "rejected"},
        headers=headers,
    )
    assert rej.status_code == 200

    # Create draft client review and save UNSUBMITTED draft response
    rev = client.post(f"/api/projects/{proj['id']}/client-reviews/generate", headers=headers, json={}).json()
    pub = client.post(
        f"/api/projects/{proj['id']}/client-reviews/{rev['id']}/publish",
        headers=headers,
        json={"expires_in_days": 7},
    ).json()
    rtok = pub["share_path"].split("/")[-1]
    dec_key = rev["decisions"][0]["public_key"]
    saved = client.put(
        f"/api/public/client-reviews/{rtok}/responses",
        json={"responses": [{"decision_key": dec_key, "response_type": "deferred"}]},
    )
    assert saved.status_code == 200

    # Reconciliation MUST NOT include unsubmitted draft responses!
    recon = client.get(f"/api/projects/{proj['id']}/reconciliation", headers=headers).json()
    assert len(recon) == 0

    # Generate Brief v1 -> rejected requirement MUST NOT appear in confirmed_requirements
    b1 = client.post(f"/api/projects/{proj['id']}/briefs/generate", headers=headers, json={}).json()
    titles = [r["title"] for r in b1["sections"]["scope"]["confirmed_requirements"]]
    assert "Payment options" in titles
    assert "User login" not in titles

    # Verify HTML export includes all sections A–K
    exp = client.get(f"/api/projects/{proj['id']}/briefs/{b1['id']}/export-html", headers=headers)
    assert exp.status_code == 200
    for marker in ("A. Project Overview", "B. Project Scope", "C. Users", "D. Pages", "E. User Journeys", "F. Deliverables", "G. Freelancer", "H. Timeline", "I. Budget", "J. Acceptance Criteria", "K. Open Decisions"):
        assert marker in exp.text, f"Missing section marker: {marker}"

    # Publish v1, then approve v2 so v1 becomes superseded -> v1 token MUST reject approve & request-changes!
    b1_pub = client.post(
        f"/api/projects/{proj['id']}/briefs/{b1['id']}/publish",
        headers=headers,
        json={"expires_in_days": 7},
    ).json()
    b1_tok = b1_pub["share_path"].split("/")[-1]

    b2 = client.post(f"/api/projects/{proj['id']}/briefs/generate", headers=headers, json={}).json()
    b2_pub = client.post(
        f"/api/projects/{proj['id']}/briefs/{b2['id']}/publish",
        headers=headers,
        json={"expires_in_days": 7},
    ).json()
    b2_tok = b2_pub["share_path"].split("/")[-1]
    assert (
        client.post(f"/api/public/briefs/{b2_tok}/approve", json={"approver_name": "Boss"}).status_code
        == 200
    )

    # Now manually mark v1 superseded (simulating superseded unexpired link)
    db = TestingSessionLocal()
    try:
        old_b = db.get(ProjectBrief, b1["id"])
        old_b.status = "superseded"
        db.commit()
    finally:
        db.close()

    assert (
        client.post(
            f"/api/public/briefs/{b1_tok}/approve", json={"approver_name": "Late Approver"}
        ).status_code
        == 409
    )
    assert (
        client.post(
            f"/api/public/briefs/{b1_tok}/request-changes", json={"comment": "Change old brief please"}
        ).status_code
        == 409
    )


def test_p1_clear_client_email_and_phone_and_groq_provider_label(client, monkeypatch):
    _, headers = register_and_auth(client, "Clear User", "clear@example.com")
    proj = _create_project(client, headers)
    assert proj["client"]["client_email"] == "reg@client.example"
    assert proj["client"]["client_phone"] == "+919876543210"

    upd = client.put(
        f"/api/projects/{proj['id']}",
        json={"client_name": "Reg Client", "client_email": None, "client_phone": None},
        headers=headers,
    )
    assert upd.status_code == 200, upd.text
    assert upd.json()["client"]["client_email"] is None
    assert upd.json()["client"]["client_phone"] is None

    # Groq provider reports provider_name == "groq"
    s = get_settings()
    monkeypatch.setattr(s, "ai_provider", "groq")
    monkeypatch.setattr(s, "ai_api_key", "gsk_test_only_not_real_key_123456")
    monkeypatch.setattr(s, "ai_model", None)
    prov = get_ai_provider()
    assert prov.provider_name == "groq"


def test_p1_monitoring_excludes_expired_links_and_includes_est_and_notif_activity(client):
    _, headers = register_and_auth(client, "Mon User", "mon@example.com")
    proj = _create_project(client, headers)

    # Generate brief & publish, then expire it in DB
    br = client.post(f"/api/projects/{proj['id']}/briefs/generate", headers=headers, json={}).json()
    client.post(
        f"/api/projects/{proj['id']}/briefs/{br['id']}/publish",
        headers=headers,
        json={"expires_in_days": 1},
    )
    db = TestingSessionLocal()
    try:
        b = db.get(ProjectBrief, br["id"])
        b.expires_at = datetime.now(timezone.utc) - timedelta(hours=2)
        db.commit()
    finally:
        db.close()

    # Generate estimation & trigger notification (not_configured)
    client.post(
        f"/api/projects/{proj['id']}/estimations/generate",
        json={"currency": "INR", "hourly_rate": "1000.00"},
        headers=headers,
    )
    client.post(
        f"/api/projects/{proj['id']}/notifications/send",
        json={"channel": "email", "event_type": "client_review_invite", "recipient": "c@example.com"},
        headers=headers,
    )

    mon = client.get(f"/api/projects/{proj['id']}/monitoring", headers=headers).json()
    assert mon["brief_approval"]["published_versions"] == 0
    assert mon["brief_approval"]["pending_client_approval"] is False

    act = client.get(f"/api/projects/{proj['id']}/monitoring/activity", headers=headers).json()
    modules = {e["module"] for e in act}
    assert "Project Estimation" in modules
    assert "Notifications" in modules


def test_p1_scope_change_clarification_does_not_set_decided_at(client):
    _, headers = register_and_auth(client, "SC User", "sc@example.com")
    proj = _create_project(client, headers)
    sc = client.post(
        f"/api/projects/{proj['id']}/scope-changes",
        json={"title": "Add notifications", "original_request": "Please add WhatsApp alerts for orders."},
        headers=headers,
    ).json()
    client.post(f"/api/projects/{proj['id']}/scope-changes/{sc['id']}/analyze", headers=headers)
    pub = client.post(
        f"/api/projects/{proj['id']}/scope-changes/{sc['id']}/publish",
        json={"expires_in_days": 7},
        headers=headers,
    ).json()
    tok = pub["share_path"].split("/")[-1]
    clar = client.post(
        f"/api/public/scope-change-reviews/{tok}/request-clarification",
        json={"comment": "Is WhatsApp billed per message?"},
    )
    assert clar.status_code == 200
    assert clar.json()["status"] == "clarification_requested"
    assert clar.json()["decided_at"] is None


def test_p2_estimation_includes_custom_scope_items_marathi_kw_and_csv_export(client):
    user_data, headers = register_and_auth(client, "Est2 User", "est2@example.com")
    proj = _create_project(
        client,
        headers,
        original_request="आम्हाला आधुनिक ई-कॉमर्स वेबसाइट हवी आहे ज्यात ऑनलाइन पेमेंट आणि अॅडमिन पॅनेल असेल.",
    )
    payload = {
        "project_objective": "ऑनलाइन स्टोअर",
        "project_type": "ई-कॉमर्स",
        "timeline": {"value": None, "status": "missing", "source_phrase": None},
        "budget": {"value": None, "status": "missing", "source_phrase": None},
        "requirements": [
            {
                "title": "ऑनलाइन पेमेंट",
                "description": "ग्राहक ऑनलाइन पेमेंट करतील",
                "category": "पेमेंट्स",
                "status": "confirmed",
                "source_phrase": "ऑनलाइन पेमेंट",
                "reason": "मूळ विनंतीमध्ये आहे",
            }
        ],
        "ambiguities": [],
        "missing_information": [],
        "important_decisions": [],
    }
    db = TestingSessionLocal()
    try:
        requirement_service.run_project_analysis(
            db, user_data["user"]["id"], proj["id"], language="mr", provider=_StubProvider(payload)
        )
    finally:
        db.close()

    # Add custom scope item AFTER analysis
    sc_item = client.post(
        f"/api/projects/{proj['id']}/scope-items",
        json={
            "title": "Analytics Export Dashboard",
            "description": "Custom executive dashboard requested separately",
            "boundary": "confirmed_scope",
            "category": "Custom Analytics",
            "origin": "freelancer",
        },
        headers=headers,
    )
    assert sc_item.status_code == 201

    est = client.post(
        f"/api/projects/{proj['id']}/estimations/generate",
        json={"currency": "INR", "hourly_rate": "1000.00"},
        headers=headers,
    )
    assert est.status_code == 201, est.text
    data = est.json()
    mod_names = {m["module_name"] for m in data["modules"]}
    assert "Custom Analytics" in mod_names

    # Marathi payment requirement must be classified High (18h), NOT Low (6h)!
    pay_mod = next(m for m in data["modules"] if m["module_name"] == "पेमेंट्स")
    assert pay_mod["items"][0]["complexity"] == "High"
    assert pay_mod["items"][0]["hours_expected"] == 18.0

    # Blueprint detects Marathi e-commerce + payment + admin
    und = client.post(f"/api/projects/{proj['id']}/understanding/generate", headers=headers).json()
    screen_names = {s["name"] for s in und["blueprint"]["screens"]}
    assert "Admin Panel" in screen_names

    # CSV export works
    csv_r = client.get(
        f"/api/projects/{proj['id']}/estimations/{data['id']}/export-csv",
        headers=headers,
    )
    assert csv_r.status_code == 200
    assert "text/csv" in csv_r.headers.get("content-type", "")
    assert "Custom Analytics" in csv_r.text


def test_analysis_duplicate_commit_returns_409(client, monkeypatch):
    from fastapi import HTTPException
    from sqlalchemy.exc import IntegrityError

    user_data, headers = register_and_auth(client, "Race User", "race@example.com")
    proj = _create_project(client, headers, original_request="Build a booking portal with calendar sync.")
    payload = {
        "project_objective": "Booking portal",
        "project_type": "Web App",
        "timeline": {"value": None, "status": "missing", "source_phrase": None},
        "budget": {"value": None, "status": "missing", "source_phrase": None},
        "requirements": [],
        "ambiguities": [],
        "missing_information": [],
        "important_decisions": [],
    }
    db = TestingSessionLocal()
    rolled_back = {"flag": False}
    orig_rollback = db.rollback

    def _fail_commit():
        raise IntegrityError("INSERT INTO requirement_analyses", {}, Exception("Duplicate entry"))

    def _track_rollback():
        rolled_back["flag"] = True
        orig_rollback()

    monkeypatch.setattr(db, "commit", _fail_commit)
    monkeypatch.setattr(db, "rollback", _track_rollback)
    try:
        try:
            requirement_service.run_project_analysis(
                db, user_data["user"]["id"], proj["id"], language="en", provider=_StubProvider(payload)
            )
            raise AssertionError("Expected HTTPException 409 on IntegrityError")
        except HTTPException as exc:
            assert exc.status_code == 409
            assert rolled_back["flag"] is True
    finally:
        db.close()

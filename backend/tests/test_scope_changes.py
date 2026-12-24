from datetime import datetime, timedelta, timezone
from decimal import Decimal
import json
from unittest.mock import patch

from app.core.security import hash_token
from app.models.brief import ProjectBrief
from app.models.scope_change import ScopeChangeRequest
from app.services.ai.base_provider import BaseAIProvider
from tests.conftest import TestingSessionLocal, register_and_auth

SAMPLE_REQUEST = (
    "Build a modern e-commerce website quickly. "
    "It should have payment options, user login and an admin panel."
)

MOCK_ANALYSIS = {
    "project_objective": "Build an e-commerce store",
    "project_type": "E-commerce",
    "user_roles": ["Customer", "Admin"],
    "deliverables": ["Responsive web store"],
    "requirements": [
        {
            "title": "Payment options",
            "description": "Accept payments online.",
            "category": "Payments",
            "status": "confirmed",
            "source_phrase": "payment options",
            "reason": "Explicitly requested",
        },
        {
            "title": "User login",
            "description": "Allow customer sign-in.",
            "category": "Authentication",
            "status": "confirmed",
            "source_phrase": "user login",
            "reason": "Explicitly requested",
        },
    ],
    "ambiguities": [],
    "missing_information": [],
    "important_decisions": [],
}


class FakeProvider(BaseAIProvider):
    provider_name = "mock-provider"
    model_name = "mock-model"

    def generate_structured_json(self, system_prompt: str, user_prompt: str) -> str:
        return json.dumps(MOCK_ANALYSIS)


def _setup_project_with_approved_brief(client, email="sc-owner@example.com"):
    _, headers = register_and_auth(client, "SC Owner", email)
    proj = client.post(
        "/api/projects",
        headers=headers,
        json={
            "project_name": "Scope Test Store",
            "client_name": "Store Client",
            "category": "E-Commerce",
            "original_request": SAMPLE_REQUEST,
        },
    ).json()
    pid = proj["id"]
    with patch("app.services.ai.requirement_extractor.get_ai_provider", return_value=FakeProvider()):
        client.post(f"/api/projects/{pid}/requirements/analyze", headers=headers)
    client.post(f"/api/projects/{pid}/understanding/generate", headers=headers)
    brief = client.post(f"/api/projects/{pid}/briefs/generate", headers=headers).json()
    pub = client.post(f"/api/projects/{pid}/briefs/{brief['id']}/publish", headers=headers).json()
    approved = client.post(
        f"/api/public/briefs/{pub['token']}/approve",
        json={"approver_name": "Priya Nair"},
    )
    assert approved.status_code == 200, approved.text
    return proj, brief, headers


def test_scope_change_auth_and_ownership(client):
    assert client.get("/api/projects/1/scope-changes").status_code == 401
    assert client.post(
        "/api/projects/1/scope-changes",
        json={"title": "Test", "original_request": "Please add SMS alerts for orders."},
    ).status_code == 401

    proj, _, headers = _setup_project_with_approved_brief(client, "sc-a@example.com")
    _, other_headers = register_and_auth(client, "Intruder", "sc-b@example.com")

    created = client.post(
        f"/api/projects/{proj['id']}/scope-changes",
        headers=headers,
        json={"title": "SMS alerts", "original_request": "Please also add SMS alerts for orders."},
    )
    assert created.status_code == 201
    cid = created.json()["id"]

    # Another user cannot read, analyze, estimate, publish or revoke
    assert client.get(f"/api/projects/{proj['id']}/scope-changes", headers=other_headers).status_code == 404
    assert client.get(f"/api/projects/{proj['id']}/scope-changes/{cid}", headers=other_headers).status_code == 404
    assert client.post(f"/api/projects/{proj['id']}/scope-changes/{cid}/analyze", headers=other_headers).status_code == 404
    assert client.post(f"/api/projects/{proj['id']}/scope-changes/{cid}/publish", headers=other_headers).status_code == 404
    assert client.post(f"/api/projects/{proj['id']}/scope-changes/{cid}/revoke", headers=other_headers).status_code == 404


def test_detection_correction_impact_and_estimates(client):
    proj, brief, headers = _setup_project_with_approved_brief(client, "sc-detect@example.com")
    pid = proj["id"]

    raw_msg = (
        "Also add WhatsApp order alerts. "
        "Update the payment options to support saved cards. "
        "Remove the user login requirement. "
        "To clarify, customers receive an email receipt. "
        "Make the layout feel cleaner."
    )
    sc = client.post(
        f"/api/projects/{pid}/scope-changes",
        headers=headers,
        json={"title": "Mixed client feedback", "original_request": raw_msg},
    ).json()
    assert sc["baseline_brief_id"] == brief["id"]
    assert sc["baseline_brief_version"] == 1
    assert sc["original_request"] == raw_msg

    analyzed = client.post(f"/api/projects/{pid}/scope-changes/{sc['id']}/analyze", headers=headers)
    assert analyzed.status_code == 200, analyzed.text
    data = analyzed.json()
    assert data["status"] == "analyzed"
    classes = [i["detected_classification"] for i in data["items"]]
    assert "added" in classes
    assert "modified" in classes
    assert "removed" in classes
    assert "clarification" in classes
    assert "unclear" in classes

    # Clarification item must never be classified as added
    clarify_item = next(i for i in data["items"] if "To clarify" in i["requested_requirement"])
    assert clarify_item["detected_classification"] == "clarification"

    # Impact analysis is linked to real areas (integrations, security, roles_permissions, functionality)
    areas = {im["area"] for im in data["impacts"]}
    assert "functionality" in areas
    assert "integrations" in areas
    assert "roles_permissions" in areas

    # Manual freelancer correction preserves detected_classification alongside final_classification
    unclear_item = next(i for i in data["items"] if i["detected_classification"] == "unclear")
    patched = client.patch(
        f"/api/projects/{pid}/scope-changes/{sc['id']}/items/{unclear_item['id']}",
        headers=headers,
        json={
            "final_classification": "clarification",
            "freelancer_decision": "no_scope_impact",
            "freelancer_note": "PRIVATE INTERNAL NOTE: styling tweak only",
            "group_label": "UX polish",
        },
    )
    assert patched.status_code == 200
    updated_item = next(i for i in patched.json()["items"] if i["id"] == unclear_item["id"])
    assert updated_item["detected_classification"] == "unclear"
    assert updated_item["final_classification"] == "clarification"
    assert updated_item["freelancer_decision"] == "no_scope_impact"

    # Complete freelancer review
    reviewed = client.post(
        f"/api/projects/{pid}/scope-changes/{sc['id']}/review",
        headers=headers,
        json={"note": "Checked all 5 clauses"},
    )
    assert reviewed.status_code == 200
    assert reviewed.json()["status"] == "reviewed"

    # Verify all 4 estimate calculation modes
    t_only = client.put(
        f"/api/projects/{pid}/scope-changes/{sc['id']}/estimate",
        headers=headers,
        json={
            "estimate_type": "time_only",
            "currency": "usd",
            "additional_hours": "10.50",
            "hourly_rate": "80.00",
            "additional_days": 3,
        },
    ).json()["estimate"]
    assert Decimal(str(t_only["labour_estimate"])) == Decimal("840.00")
    assert Decimal(str(t_only["total_estimate"])) == Decimal("840.00")
    assert t_only["currency"] == "USD"

    fixed = client.put(
        f"/api/projects/{pid}/scope-changes/{sc['id']}/estimate",
        headers=headers,
        json={"estimate_type": "fixed_cost", "currency": "USD", "fixed_cost": "500.00"},
    ).json()["estimate"]
    assert Decimal(str(fixed["total_estimate"])) == Decimal("500.00")

    both = client.put(
        f"/api/projects/{pid}/scope-changes/{sc['id']}/estimate",
        headers=headers,
        json={
            "estimate_type": "time_and_cost",
            "currency": "USD",
            "additional_hours": "4.00",
            "hourly_rate": "100.00",
            "fixed_cost": "250.00",
            "additional_days": 5,
        },
    ).json()["estimate"]
    assert Decimal(str(both["labour_estimate"])) == Decimal("400.00")
    assert Decimal(str(both["total_estimate"])) == Decimal("650.00")

    free = client.put(
        f"/api/projects/{pid}/scope-changes/{sc['id']}/estimate",
        headers=headers,
        json={"estimate_type": "no_additional_charge"},
    ).json()["estimate"]
    assert Decimal(str(free["total_estimate"])) == Decimal("0.00")


def test_token_security_expiry_revocation_and_private_fields(client):
    proj, _, headers = _setup_project_with_approved_brief(client, "sc-sec@example.com")
    pid = proj["id"]
    sc = client.post(
        f"/api/projects/{pid}/scope-changes",
        headers=headers,
        json={"title": "Coupons", "original_request": "Also add discount coupon codes at checkout."},
    ).json()
    analyzed = client.post(f"/api/projects/{pid}/scope-changes/{sc['id']}/analyze", headers=headers).json()
    item_id = analyzed["items"][0]["id"]
    client.patch(
        f"/api/projects/{pid}/scope-changes/{sc['id']}/items/{item_id}",
        headers=headers,
        json={"freelancer_note": "SECRET_INTERNAL_MARGIN"},
    )
    pub = client.post(
        f"/api/projects/{pid}/scope-changes/{sc['id']}/publish",
        headers=headers,
        json={"expires_in_days": 7},
    ).json()
    raw_token = pub["token"]

    # Raw token is NOT stored in DB
    db = TestingSessionLocal()
    try:
        row = db.get(ScopeChangeRequest, sc["id"])
        assert row.token_hash == hash_token(raw_token)
        assert row.token_hash != raw_token
    finally:
        db.close()

    # Invalid token returns 404
    assert client.get("/api/public/scope-change-reviews/not-a-valid-token-at-all").status_code == 404

    # Valid public response strips private freelancer note & DB IDs
    pub_resp = client.get(f"/api/public/scope-change-reviews/{raw_token}")
    assert pub_resp.status_code == 200
    assert "SECRET_INTERNAL_MARGIN" not in pub_resp.text
    assert "freelancer_note" not in pub_resp.text

    # Expired token returns 410
    db = TestingSessionLocal()
    try:
        row = db.get(ScopeChangeRequest, sc["id"])
        row.expires_at = datetime.now(timezone.utc) - timedelta(hours=1)
        db.commit()
    finally:
        db.close()
    assert client.get(f"/api/public/scope-change-reviews/{raw_token}").status_code == 410

    # Republish and revoke -> token_hash cleared, revoked link rejected with 404
    pub2 = client.post(f"/api/projects/{pid}/scope-changes/{sc['id']}/publish", headers=headers).json()
    assert client.get(f"/api/public/scope-change-reviews/{pub2['token']}").status_code == 200
    rev = client.post(f"/api/projects/{pid}/scope-changes/{sc['id']}/revoke", headers=headers)
    assert rev.status_code == 200
    assert rev.json()["status"] == "revoked"
    assert client.get(f"/api/public/scope-change-reviews/{pub2['token']}").status_code == 404


def test_partial_approval_creates_new_brief_version_and_preserves_baseline(client):
    proj, brief1, headers = _setup_project_with_approved_brief(client, "sc-partial@example.com")
    pid = proj["id"]
    sc = client.post(
        f"/api/projects/{pid}/scope-changes",
        headers=headers,
        json={
            "title": "Two new features",
            "original_request": "Also add SMS order tracking. Also add CSV export reports.",
        },
    ).json()
    analyzed = client.post(f"/api/projects/{pid}/scope-changes/{sc['id']}/analyze", headers=headers).json()
    assert len(analyzed["items"]) == 2
    pub = client.post(f"/api/projects/{pid}/scope-changes/{sc['id']}/publish", headers=headers).json()
    pub_data = client.get(f"/api/public/scope-change-reviews/{pub['token']}").json()
    sms_item = next(i for i in pub_data["items"] if "SMS" in i["requested_requirement"])

    # Approve ONLY SMS item (partial approval)
    app_resp = client.post(
        f"/api/public/scope-change-reviews/{pub['token']}/approve",
        json={
            "approver_name": "Priya Nair",
            "note": "Start with SMS first.",
            "approved_item_keys": [sms_item["public_key"]],
        },
    )
    assert app_resp.status_code == 200, app_resp.text
    assert app_resp.json()["status"] == "partially_approved"

    # Duplicate decision blocked (409)
    assert (
        client.post(
            f"/api/public/scope-change-reviews/{pub['token']}/approve",
            json={"approver_name": "Priya Nair"},
        ).status_code
        == 409
    )

    # Original brief v1 preserved as superseded, new brief v2 created with ONLY SMS
    old_brief = client.get(f"/api/projects/{pid}/briefs/{brief1['id']}", headers=headers).json()
    assert old_brief["status"] == "superseded"
    detail = client.get(f"/api/projects/{pid}/scope-changes/{sc['id']}", headers=headers).json()
    assert detail["resulting_brief_id"] is not None
    new_brief = client.get(
        f"/api/projects/{pid}/briefs/{detail['resulting_brief_id']}", headers=headers
    ).json()
    assert new_brief["status"] == "approved"
    assert new_brief["brief_version"] == 2
    confirmed_titles = [
        r["title"] for r in new_brief["sections"]["scope"]["confirmed_requirements"]
    ]
    assert any("SMS" in t for t in confirmed_titles)
    assert not any("CSV" in t for t in confirmed_titles)

    # Audit events recorded
    audit = client.get(f"/api/projects/{pid}/scope-changes/{sc['id']}/audit", headers=headers).json()
    actions = {a["action"] for a in audit}
    assert {"created", "analyzed", "published", "partially_approved"}.issubset(actions)


def test_full_approval_reject_and_clarification_flows(client):
    proj, brief1, headers = _setup_project_with_approved_brief(client, "sc-flows@example.com")
    pid = proj["id"]

    # 1) Request clarification -> baseline stays approved & unchanged
    sc1 = client.post(
        f"/api/projects/{pid}/scope-changes",
        headers=headers,
        json={"title": "Clarify export", "original_request": "Also add analytics report exports."},
    ).json()
    client.post(f"/api/projects/{pid}/scope-changes/{sc1['id']}/analyze", headers=headers)
    pub1 = client.post(f"/api/projects/{pid}/scope-changes/{sc1['id']}/publish", headers=headers).json()
    clar = client.post(
        f"/api/public/scope-change-reviews/{pub1['token']}/request-clarification",
        json={"comment": "Will this include PDF as well?"},
    )
    assert clar.status_code == 200
    assert clar.json()["status"] == "clarification_requested"
    assert client.get(f"/api/projects/{pid}/briefs/{brief1['id']}", headers=headers).json()["status"] == "approved"

    # 2) Reject -> baseline stays approved & unchanged
    sc2 = client.post(
        f"/api/projects/{pid}/scope-changes",
        headers=headers,
        json={"title": "Multi-currency", "original_request": "Also add multi-currency pricing."},
    ).json()
    client.post(f"/api/projects/{pid}/scope-changes/{sc2['id']}/analyze", headers=headers)
    pub2 = client.post(f"/api/projects/{pid}/scope-changes/{sc2['id']}/publish", headers=headers).json()
    rej = client.post(
        f"/api/public/scope-change-reviews/{pub2['token']}/reject",
        json={"reason": "Out of budget for Phase 1."},
    )
    assert rej.status_code == 200
    assert rej.json()["status"] == "rejected"
    assert client.get(f"/api/projects/{pid}/briefs/{brief1['id']}", headers=headers).json()["status"] == "approved"

    # 3) Full approval -> creates v2 and supersedes v1
    sc3 = client.post(
        f"/api/projects/{pid}/scope-changes",
        headers=headers,
        json={"title": "Wishlist", "original_request": "Also add product wishlist support."},
    ).json()
    client.post(f"/api/projects/{pid}/scope-changes/{sc3['id']}/analyze", headers=headers)
    pub3 = client.post(f"/api/projects/{pid}/scope-changes/{sc3['id']}/publish", headers=headers).json()
    ok = client.post(
        f"/api/public/scope-change-reviews/{pub3['token']}/approve",
        json={"approver_name": "Priya Nair"},
    )
    assert ok.status_code == 200
    assert ok.json()["status"] == "approved"
    assert client.get(f"/api/projects/{pid}/briefs/{brief1['id']}", headers=headers).json()["status"] == "superseded"
    # Original project request never mutated
    assert client.get(f"/api/projects/{pid}", headers=headers).json()["original_request"] == SAMPLE_REQUEST

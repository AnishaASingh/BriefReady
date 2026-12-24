import json
from unittest.mock import patch

from app.core.security import hash_token
from app.models.brief import ProjectBrief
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
            "title": "Admin panel",
            "description": "Admin interface (details TBD).",
            "category": "Admin",
            "status": "unclear",
            "source_phrase": "admin panel",
            "reason": "Features missing",
        },
    ],
    "ambiguities": [],
    "missing_information": [
        {
            "title": "Payment provider",
            "description": "Specify payment gateway.",
            "category": "Payments",
            "priority": "critical",
            "suggested_question": "Which payment provider should we use?",
        }
    ],
    "important_decisions": [],
}


class FakeProvider(BaseAIProvider):
    provider_name = "mock-provider"
    model_name = "mock-model"

    def generate_structured_json(self, system_prompt: str, user_prompt: str) -> str:
        return json.dumps(MOCK_ANALYSIS)


def _setup_full_project(client, email="brief-owner@example.com"):
    _, headers = register_and_auth(client, "Brief Owner", email)
    proj = client.post(
        "/api/projects",
        headers=headers,
        json={
            "project_name": "Brief Storefront",
            "client_name": "Store Client",
            "category": "E-Commerce",
            "original_request": SAMPLE_REQUEST,
        },
    ).json()
    pid = proj["id"]
    with patch("app.services.ai.requirement_extractor.get_ai_provider", return_value=FakeProvider()):
        client.post(f"/api/projects/{pid}/requirements/analyze", headers=headers)
    client.post(f"/api/projects/{pid}/understanding/generate", headers=headers)
    rev = client.post(f"/api/projects/{pid}/client-reviews/generate", headers=headers).json()
    pub = client.post(f"/api/projects/{pid}/client-reviews/{rev['id']}/publish", headers=headers).json()
    pub_data = client.get(f"/api/public/client-reviews/{pub['token']}").json()
    dec = pub_data["decisions"][0]
    client.post(
        f"/api/public/client-reviews/{pub['token']}/submit",
        json={
            "responses": [
                {
                    "decision_key": d["public_key"],
                    "response_type": "changed" if d["public_key"] == dec["public_key"] else "deferred",
                    "selected_option": "Stripe" if d["public_key"] == dec["public_key"] else None,
                    "client_comment": "Team uses Stripe" if d["public_key"] == dec["public_key"] else "Later",
                }
                for d in pub_data["decisions"]
            ]
        },
    )
    return proj, headers


def test_brief_auth_and_ownership(client):
    assert client.get("/api/projects/1/reconciliation").status_code == 401
    assert client.post("/api/projects/1/briefs/generate").status_code == 401
    proj, owner_headers = _setup_full_project(client, "br-a@example.com")
    _, other_headers = register_and_auth(client, "Other", "br-b@example.com")
    assert client.get(f"/api/projects/{proj['id']}/reconciliation", headers=other_headers).status_code == 404
    assert client.get(f"/api/projects/{proj['id']}/briefs", headers=other_headers).status_code == 404


def test_reconciliation_brief_generation_versioning_and_client_approval(client):
    proj, headers = _setup_full_project(client, "br-flow@example.com")
    pid = proj["id"]

    recon = client.get(f"/api/projects/{pid}/reconciliation", headers=headers).json()
    assert len(recon) >= 1
    changed_item = next(r for r in recon if r["response_type"] == "changed")
    deferred_item = next((r for r in recon if r["response_type"] == "deferred"), None)

    # Deferred response cannot be marked include_in_brief (422)
    if deferred_item:
        bad = client.put(
            f"/api/projects/{pid}/reconciliation/{deferred_item['response_id']}",
            headers=headers,
            json={"decision": "include_in_brief"},
        )
        assert bad.status_code == 422

    # Freelancer reconciles changed response separately
    ok = client.put(
        f"/api/projects/{pid}/reconciliation/{changed_item['response_id']}",
        headers=headers,
        json={"decision": "include_in_brief", "rationale": "Stripe fits Phase 1 scope."},
    )
    assert ok.status_code == 200
    assert ok.json()["reconciliation_decision"] == "include_in_brief"

    # Generate Brief v1 & verify sections A–K present and no fake price/deadline
    b1 = client.post(f"/api/projects/{pid}/briefs/generate", headers=headers)
    assert b1.status_code == 201, b1.text
    brief1 = b1.json()
    assert brief1["brief_version"] == 1
    assert brief1["status"] == "draft"
    for key in [
        "overview", "scope", "users_and_roles", "pages_and_areas",
        "user_journeys", "deliverables", "responsibilities", "timeline",
        "budget", "acceptance_criteria", "open_decisions_and_assumptions",
    ]:
        assert key in brief1["sections"]
    assert brief1["sections"]["budget"]["agreed_budget"] is None
    assert brief1["sections"]["timeline"]["target_completion_date"] is None
    assert len(brief1["sections"]["scope"]["reconciled_decisions"]) == 1

    # Export HTML succeeds
    exp = client.get(f"/api/projects/{pid}/briefs/{brief1['id']}/export-html", headers=headers)
    assert exp.status_code == 200
    assert "BriefReady" in exp.text

    # Publish v1 & verify token hashed
    pub1 = client.post(f"/api/projects/{pid}/briefs/{brief1['id']}/publish", headers=headers).json()
    db = TestingSessionLocal()
    try:
        row = db.get(ProjectBrief, brief1["id"])
        assert row.token_hash == hash_token(pub1["token"])
        assert row.token_hash != pub1["token"]
    finally:
        db.close()

    # Client requests changes first
    chg = client.post(
        f"/api/public/briefs/{pub1['token']}/request-changes",
        json={"comment": "Please clarify admin scope before approval."},
    )
    assert chg.status_code == 200
    assert chg.json()["status"] == "changes_requested"

    # Client approves v1
    app1 = client.post(
        f"/api/public/briefs/{pub1['token']}/approve",
        json={"approver_name": "Rohan Kapoor", "approval_note": "Agreed for Phase 1"},
    )
    assert app1.status_code == 200
    assert app1.json()["status"] == "approved"

    # Editing an approved brief is blocked (409)
    assert (
        client.patch(
            f"/api/projects/{pid}/briefs/{brief1['id']}",
            headers=headers,
            json={"title": "Tampered"},
        ).status_code
        == 409
    )

    # Generate v2, publish & approve -> v1 becomes superseded
    b2 = client.post(f"/api/projects/{pid}/briefs/generate", headers=headers).json()
    assert b2["brief_version"] == 2
    pub2 = client.post(f"/api/projects/{pid}/briefs/{b2['id']}/publish", headers=headers).json()
    app2 = client.post(
        f"/api/public/briefs/{pub2['token']}/approve",
        json={"approver_name": "Rohan Kapoor"},
    )
    assert app2.status_code == 200

    old_v1 = client.get(f"/api/projects/{pid}/briefs/{brief1['id']}", headers=headers).json()
    assert old_v1["status"] == "superseded"
    proj_after = client.get(f"/api/projects/{pid}", headers=headers).json()
    assert proj_after["status"] == "Brief Approved"
    assert proj_after["original_request"] == SAMPLE_REQUEST

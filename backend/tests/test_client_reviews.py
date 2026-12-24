from datetime import datetime, timedelta, timezone
import json
from unittest.mock import patch

from app.core.security import hash_token
from app.models.client_review import ClientReview
from app.services.ai.base_provider import BaseAIProvider
from tests.conftest import TestingSessionLocal, register_and_auth

SAMPLE_REQUEST = (
    "Build a modern e-commerce website quickly. "
    "It should have payment options, user login and an admin panel."
)

MOCK_ANALYSIS = {
    "project_objective": "Build an e-commerce website",
    "project_type": "E-commerce",
    "user_roles": ["Customer", "Admin"],
    "requirements": [
        {
            "title": "Payment options",
            "description": "Broad payment support.",
            "category": "Payments",
            "status": "confirmed",
            "source_phrase": "payment options",
            "reason": "Explicitly requested",
        },
        {
            "title": "Admin panel",
            "description": "Admin panel without detailed features.",
            "category": "Administration",
            "status": "unclear",
            "source_phrase": "admin panel",
            "reason": "Details missing",
        },
    ],
    "ambiguities": [
        {
            "original_phrase": "quickly",
            "context": "Build a modern e-commerce website quickly.",
            "explanation": "Quickly is not a measurable date.",
            "clarification_needed": "What is your expected delivery date?",
            "priority": "critical",
        }
    ],
    "missing_information": [
        {
            "title": "Payment provider",
            "description": "Specific payment gateway not named.",
            "category": "Payments",
            "priority": "critical",
            "suggested_question": "Which payment provider would you like to use?",
        },
        {
            "title": "Visual inspiration",
            "description": "Reference stores not shared.",
            "category": "Design",
            "priority": "optional",
            "suggested_question": "Are there 1–2 store designs you like?",
        },
    ],
    "important_decisions": [
        {
            "title": "Define admin panel scope",
            "description": "Decide what admins manage in Phase 1.",
            "reason": "Changes build effort significantly.",
            "priority": "critical",
        }
    ],
}


class FakeProvider(BaseAIProvider):
    provider_name = "mock-provider"
    model_name = "mock-model"

    def generate_structured_json(self, system_prompt: str, user_prompt: str) -> str:
        return json.dumps(MOCK_ANALYSIS)


def _setup_project(client, email="cr-owner@example.com"):
    _, headers = register_and_auth(client, "CR Owner", email)
    proj = client.post(
        "/api/projects",
        headers=headers,
        json={
            "project_name": "Retail Portal",
            "client_name": "Retail Co",
            "category": "E-Commerce",
            "original_request": SAMPLE_REQUEST,
        },
    ).json()
    with patch("app.services.ai.requirement_extractor.get_ai_provider", return_value=FakeProvider()):
        client.post(f"/api/projects/{proj['id']}/requirements/analyze", headers=headers)
    # Also add a proposed assumption (should become a recommended default)
    client.post(
        f"/api/projects/{proj['id']}/scope-items",
        headers=headers,
        json={
            "title": "Use email confirmations",
            "description": "Email confirmations avoid SMS provider fees initially.",
            "boundary": "proposed_assumption",
            "origin": "ai_suggestion",
        },
    )
    return proj, headers


def test_review_auth_and_ownership(client):
    assert client.post("/api/projects/1/client-reviews/generate").status_code == 401
    assert client.get("/api/projects/1/client-reviews").status_code == 401

    proj, owner_headers = _setup_project(client, "cr-a@example.com")
    _, other_headers = register_and_auth(client, "Other", "cr-b@example.com")
    gen = client.post(f"/api/projects/{proj['id']}/client-reviews/generate", headers=owner_headers).json()

    assert client.get(f"/api/projects/{proj['id']}/client-reviews", headers=other_headers).status_code == 404
    assert (
        client.post(
            f"/api/projects/{proj['id']}/client-reviews/{gen['id']}/publish",
            headers=other_headers,
        ).status_code
        == 404
    )


def test_token_hashing_publish_regenerate_revoke_and_expiry(client):
    proj, headers = _setup_project(client, "cr-tok@example.com")
    pid = proj["id"]
    rev = client.post(f"/api/projects/{pid}/client-reviews/generate", headers=headers).json()
    rid = rev["id"]

    # Invalid token rejected cleanly
    assert client.get("/api/public/client-reviews/invalid-token-value-1234").status_code == 404

    # Publish & verify only hash stored in DB
    pub = client.post(
        f"/api/projects/{pid}/client-reviews/{rid}/publish",
        headers=headers,
        json={"expires_in_days": 7},
    )
    assert pub.status_code == 200
    raw_token = pub.json()["token"]
    assert raw_token

    db = TestingSessionLocal()
    try:
        db_row = db.get(ClientReview, rid)
        assert db_row.token_hash == hash_token(raw_token)
        assert db_row.token_hash != raw_token
    finally:
        db.close()

    # Public read succeeds & hides internal DB IDs/notes/original_request
    public_view = client.get(f"/api/public/client-reviews/{raw_token}")
    assert public_view.status_code == 200
    p_json = public_view.json()
    assert "original_request" not in p_json
    assert "project_id" not in p_json
    assert "token_hash" not in p_json
    assert all("source_id" not in d and "id" not in d for d in p_json["decisions"])

    # Regenerate link invalidates old token immediately
    regen = client.post(
        f"/api/projects/{pid}/client-reviews/{rid}/regenerate-link",
        headers=headers,
        json={"expires_in_days": 7},
    ).json()
    new_token = regen["token"]
    assert new_token != raw_token
    assert client.get(f"/api/public/client-reviews/{raw_token}").status_code == 404
    assert client.get(f"/api/public/client-reviews/{new_token}").status_code == 200

    # Expire review and verify 410 Gone
    db = TestingSessionLocal()
    try:
        db_row = db.get(ClientReview, rid)
        db_row.expires_at = datetime.now(timezone.utc) - timedelta(minutes=5)
        db.commit()
    finally:
        db.close()
    assert client.get(f"/api/public/client-reviews/{new_token}").status_code == 410

    # Republish then revoke -> 404/410
    pub2 = client.post(f"/api/projects/{pid}/client-reviews/{rid}/publish", headers=headers).json()
    revoked = client.post(f"/api/projects/{pid}/client-reviews/{rid}/revoke", headers=headers)
    assert revoked.status_code == 200
    assert revoked.json()["status"] == "revoked"
    assert client.get(f"/api/public/client-reviews/{pub2['token']}").status_code == 404


def test_decision_generation_dedup_responses_submission_and_guardrails(client):
    proj, headers = _setup_project(client, "cr-flow@example.com")
    pid = proj["id"]

    # Generate twice -> no duplicate decisions
    g1 = client.post(f"/api/projects/{pid}/client-reviews/generate", headers=headers).json()
    g2 = client.post(f"/api/projects/{pid}/client-reviews/generate", headers=headers).json()
    assert g1["id"] == g2["id"]
    assert g1["counts"]["total"] == g2["counts"]["total"]
    assert g1["counts"]["important"] >= 2
    assert g1["counts"]["recommended_defaults"] >= 1
    assert g1["counts"]["optional_preferences"] >= 1

    # Edit a decision before publishing
    first_dec = g1["decisions"][0]
    edited = client.patch(
        f"/api/projects/{pid}/client-reviews/{g1['id']}",
        headers=headers,
        json={"decisions": [{"id": first_dec["id"], "question": "Updated plain question?"}]},
    ).json()
    assert any(d["is_freelancer_edited"] and d["question"] == "Updated plain question?" for d in edited["decisions"])

    pub = client.post(f"/api/projects/{pid}/client-reviews/{g1['id']}/publish", headers=headers).json()
    tok = pub["token"]
    public_data = client.get(f"/api/public/client-reviews/{tok}").json()

    # Attempting to submit without answering required items -> 422
    fail_sub = client.post(f"/api/public/client-reviews/{tok}/submit", json={"responses": []})
    assert fail_sub.status_code == 422

    # Build valid draft responses (accept, change, defer)
    draft_payload = []
    for i, d in enumerate(public_data["decisions"]):
        if d["category"] == "recommended_default":
            draft_payload.append({
                "decision_key": d["public_key"],
                "response_type": "accepted",
                "selected_option": d["recommended_option"],
            })
        elif d["is_required"] and i == 0:
            draft_payload.append({
                "decision_key": d["public_key"],
                "response_type": "changed",
                "custom_response": "Phase 1 admin needs orders only.",
                "client_comment": "Keep it simple",
            })
        elif d["is_required"]:
            draft_payload.append({
                "decision_key": d["public_key"],
                "response_type": "deferred",
                "client_comment": "Checking with my team",
            })

    # Change without option or custom answer fails (422)
    bad_change = client.put(
        f"/api/public/client-reviews/{tok}/responses",
        json={"responses": [{"decision_key": public_data["decisions"][0]["public_key"], "response_type": "changed"}]},
    )
    assert bad_change.status_code == 422

    # Save progress draft
    saved = client.put(f"/api/public/client-reviews/{tok}/responses", json={"responses": draft_payload})
    assert saved.status_code == 200
    assert saved.json()["counts"]["answered"] >= 2
    assert saved.json()["counts"]["deferred"] >= 1

    # Final submit succeeds
    sub = client.post(f"/api/public/client-reviews/{tok}/submit", json={"responses": []})
    assert sub.status_code == 200
    assert sub.json()["status"] == "submitted"

    # Duplicate submit & post-submit edit blocked (409)
    assert client.post(f"/api/public/client-reviews/{tok}/submit", json={"responses": []}).status_code == 409
    assert client.put(f"/api/public/client-reviews/{tok}/responses", json={"responses": draft_payload}).status_code == 409

    # Freelancer can inspect responses & audit log
    resps = client.get(f"/api/projects/{pid}/client-reviews/{g1['id']}/responses", headers=headers).json()
    assert any(r["response"] and r["response"]["response_type"] == "changed" for r in resps)
    audit = client.get(f"/api/projects/{pid}/client-reviews/{g1['id']}/audit", headers=headers).json()
    actions = {a["action"] for a in audit}
    assert {"generated", "edited", "published", "draft_saved", "submitted"}.issubset(actions)

    # Original project request remains completely untouched
    proj_after = client.get(f"/api/projects/{pid}", headers=headers).json()
    assert proj_after["original_request"] == SAMPLE_REQUEST

    # Generating a NEW review skips already-answered (accepted/changed) items
    g_next = client.post(f"/api/projects/{pid}/client-reviews/generate", headers=headers).json()
    assert g_next["review_version"] == 2
    assert g_next["counts"]["total"] < g1["counts"]["total"]

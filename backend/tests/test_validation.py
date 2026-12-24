import json
from unittest.mock import patch

from app.services.ai.base_provider import BaseAIProvider
from app.services.validation_service import verify_evidence_phrase
from tests.conftest import register_and_auth

SAMPLE_REQUEST = (
    "We need a modern e-commerce website quickly. "
    "It must support   user   login and payment options. No mobile app needed right now."
)

MOCK_ANALYSIS = {
    "project_objective": "Build an e-commerce store",
    "project_type": "E-commerce website",
    "requirements": [
        {
            "title": "User login",
            "description": "Customers can log in to their accounts.",
            "category": "Functional",
            "status": "confirmed",
            "source_phrase": "USER login",  # different case & whitespace from request
            "reason": "Explicitly requested",
        },
        {
            "title": "Payment provider",
            "description": "Specific payment gateway to integrate.",
            "category": "Payments",
            "status": "missing",
            "source_phrase": None,
            "reason": "No provider mentioned",
        },
        {
            "title": "Modern look",
            "description": "Subjective modern aesthetic requested.",
            "category": "Design",
            "status": "unclear",
            "source_phrase": "modern",
            "reason": "Modern is subjective",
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


def _setup_project_with_analysis(client, email="val-owner@example.com"):
    _, headers = register_and_auth(client, "Val Owner", email)
    proj = client.post(
        "/api/projects",
        headers=headers,
        json={
            "project_name": "Validation Store",
            "client_name": "Store Co",
            "category": "E-Commerce",
            "original_request": SAMPLE_REQUEST,
        },
    ).json()
    with patch(
        "app.services.ai.requirement_extractor.get_ai_provider",
        return_value=FakeProvider(),
    ):
        resp = client.post(f"/api/projects/{proj['id']}/requirements/analyze", headers=headers)
        assert resp.status_code == 201
    return proj, headers, resp.json()


def test_evidence_verifier_normalizes_whitespace_and_case():
    ev = verify_evidence_phrase("USER login", SAMPLE_REQUEST, "confirmed")
    assert ev.matched is True
    assert ev.status == "evidence_verified"
    assert ev.matched_text == "user   login"
    assert SAMPLE_REQUEST[ev.match_start : ev.match_end] == "user   login"

    missing = verify_evidence_phrase("fake phrase", SAMPLE_REQUEST, "missing")
    assert missing.matched is False
    assert missing.status == "evidence_unavailable"

    unverified = verify_evidence_phrase("invented feature", SAMPLE_REQUEST, "confirmed")
    assert unverified.matched is False
    assert unverified.status == "needs_human_review"


def test_validation_requires_auth_and_enforces_ownership(client):
    assert client.get("/api/projects/1/validation").status_code == 401
    assert client.post("/api/projects/1/scope-items", json={}).status_code == 401

    proj, _, _ = _setup_project_with_analysis(client, "owner-val@example.com")
    _, other_headers = register_and_auth(client, "Other", "other-val@example.com")
    assert client.get(f"/api/projects/{proj['id']}/validation", headers=other_headers).status_code == 404
    assert (
        client.post(
            f"/api/projects/{proj['id']}/scope-items",
            headers=other_headers,
            json={
                "title": "Intrusion item",
                "description": "Should be blocked",
                "boundary": "proposed_assumption",
            },
        ).status_code
        == 404
    )


def test_requirement_review_workflow_preserves_original_ai_snapshot(client):
    proj, headers, analysis = _setup_project_with_analysis(client, "review-wf@example.com")
    pid = proj["id"]
    target = next(r for r in analysis["requirements"] if r["title"] == "User login")

    # Edit interpretation via review workflow
    rev = client.post(
        f"/api/projects/{pid}/validation/requirements/{target['id']}/review",
        headers=headers,
        json={
            "review_decision": "edited_by_freelancer",
            "title": "Customer account login",
            "description": "Registered customers sign in with email.",
            "reviewer_note": "Clarified phrasing for internal review.",
        },
    )
    assert rev.status_code == 201
    body = rev.json()
    assert body["original_ai_title"] == "User login"
    assert body["original_ai_classification"] == "confirmed"

    overview = client.get(f"/api/projects/{pid}/validation", headers=headers).json()
    item = next(e for e in overview["evidence_map"] if e["requirement_id"] == target["id"])
    assert item["title"] == "Customer account login"
    assert item["original_ai_title"] == "User login"
    assert item["reviewed_by_freelancer"] is True
    assert item["evidence"]["matched"] is True
    assert overview["original_request"] == SAMPLE_REQUEST
    assert overview["summary"]["confirmed_scope"] == 1
    assert overview["summary"]["unclear_scope"] == 1


def test_scope_boundaries_assumptions_guardrails_and_audit(client):
    proj, headers, _ = _setup_project_with_analysis(client, "scope-flow@example.com")
    pid = proj["id"]

    # Add proposed assumption
    asm = client.post(
        f"/api/projects/{pid}/scope-items",
        headers=headers,
        json={
            "title": "Use email/password authentication",
            "description": "Working suggestion until client chooses OAuth or email login.",
            "boundary": "proposed_assumption",
            "category": "Authentication",
            "origin": "ai_suggestion",
        },
    )
    assert asm.status_code == 201, asm.text
    asm_id = asm.json()["id"]

    # Duplicate rejected (409)
    dup = client.post(
        f"/api/projects/{pid}/scope-items",
        headers=headers,
        json={
            "title": "Use email/password authentication",
            "description": "Duplicate",
            "boundary": "proposed_assumption",
        },
    )
    assert dup.status_code == 409

    # Cannot silently convert proposed assumption into confirmed_scope (422)
    promote = client.patch(
        f"/api/projects/{pid}/scope-items/{asm_id}",
        headers=headers,
        json={"boundary": "confirmed_scope"},
    )
    assert promote.status_code == 422

    # Accept as working assumption
    accepted = client.patch(
        f"/api/projects/{pid}/scope-items/{asm_id}",
        headers=headers,
        json={"status": "accepted_working"},
    )
    assert accepted.status_code == 200
    assert accepted.json()["status"] == "accepted_working"

    # Explicit exclusion without phrase or rationale rejected (422)
    bad_excl = client.post(
        f"/api/projects/{pid}/scope-items",
        headers=headers,
        json={
            "title": "Mobile app",
            "description": "Short",
            "boundary": "explicitly_excluded",
        },
    )
    assert bad_excl.status_code == 422

    # Valid explicit exclusion with verbatim source phrase
    excl = client.post(
        f"/api/projects/{pid}/scope-items",
        headers=headers,
        json={
            "title": "Native mobile app",
            "description": "Client explicitly ruled out mobile app for Phase 1.",
            "boundary": "explicitly_excluded",
            "source_phrase": "No mobile app needed right now",
            "origin": "client_request",
        },
    )
    assert excl.status_code == 201

    # Check summary counts & audit trail
    overview = client.get(f"/api/projects/{pid}/validation", headers=headers).json()
    assert overview["summary"]["proposed_assumptions"] == 1
    assert overview["summary"]["explicitly_excluded"] == 1
    assert len(overview["audit_history"]) >= 3

    # Delete scope item and verify audit logs deletion
    del_resp = client.delete(f"/api/projects/{pid}/scope-items/{excl.json()['id']}", headers=headers)
    assert del_resp.status_code == 204
    audit = client.get(f"/api/projects/{pid}/validation/audit", headers=headers).json()
    assert any(a["action"] == "deleted" for a in audit)

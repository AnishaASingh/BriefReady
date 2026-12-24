import json
from unittest.mock import patch

from app.services.ai.base_provider import AIConfigurationError, BaseAIProvider
from app.services.ai.response_parser import parse_and_validate_ai_output
from tests.conftest import register_and_auth

ECOMMERCE_REQUEST = (
    "Build a modern e-commerce website quickly. "
    "It should have payment options, user login and an admin panel."
)

MOCK_VALID_RESPONSE = {
    "project_objective": "Build an e-commerce website",
    "project_type": "E-commerce website",
    "required_pages": [],
    "user_roles": ["Customer", "Admin"],
    "design_preferences": ["Modern design (undefined visual style)"],
    "technical_requirements": [],
    "deliverables": [],
    "client_responsibilities": [],
    "freelancer_responsibilities": [],
    "acceptance_criteria": [],
    "constraints": [],
    "timeline": {"value": None, "status": "missing", "source_phrase": None},
    "budget": {"value": None, "status": "missing", "source_phrase": None},
    "requirements": [
        {
            "title": "E-commerce website",
            "description": "Core online store functionality.",
            "category": "Core",
            "status": "confirmed",
            "source_phrase": "e-commerce website",
            "reason": "Explicitly requested",
        },
        {
            "title": "User login",
            "description": "Users should be able to log in.",
            "category": "Functional",
            "status": "confirmed",
            "source_phrase": "user login",
            "reason": "Explicitly requested",
        },
        {
            "title": "Payment options",
            "description": "Broad payment requirement requested without naming a provider.",
            "category": "Payments",
            "status": "confirmed",
            "source_phrase": "payment options",
            "reason": "Broad payment capability explicitly requested",
        },
        {
            "title": "Modern design",
            "description": "Client requested a modern look and feel.",
            "category": "Design",
            "status": "unclear",
            "source_phrase": "modern",
            "reason": "Modern is subjective and not visually defined",
        },
        {
            "title": "Admin panel",
            "description": "Admin panel requested without detailing managed features.",
            "category": "Admin",
            "status": "unclear",
            "source_phrase": "admin panel",
            "reason": "Mentioned, but functionality is not defined",
        },
        {
            "title": "Payment provider",
            "description": "Specific payment gateway to integrate.",
            "category": "Payments",
            "status": "missing",
            "source_phrase": None,
            "reason": "No provider specified",
        },
        {
            "title": "AI hallucinated item",
            "description": "Invented requirement not in source text.",
            "category": "Functional",
            "status": "confirmed",
            "source_phrase": "multi-warehouse drone delivery",
            "reason": "Claimed confirmed by mock LLM",
        },
    ],
    "ambiguities": [
        {
            "original_phrase": "quickly",
            "context": "Build a modern e-commerce website quickly.",
            "explanation": "Does not specify a measurable delivery date.",
            "clarification_needed": "What is your expected delivery date?",
            "related_requirement_title": None,
            "priority": "critical",
        },
        {
            "original_phrase": "modern",
            "context": "modern e-commerce website",
            "explanation": "Subjective design descriptor.",
            "clarification_needed": "Do you have reference websites or brand guidelines?",
            "related_requirement_title": "Modern design",
            "priority": "important",
        },
    ],
    "missing_information": [
        {
            "title": "Payment provider selection",
            "description": "Which payment gateway (e.g., Stripe, Razorpay) should be used?",
            "category": "Payments",
            "priority": "critical",
            "suggested_question": "Which payment provider would you like to integrate?",
        },
        {
            "title": "Hosting responsibility",
            "description": "No mention of who provides or manages hosting.",
            "category": "Infrastructure",
            "priority": "important",
            "suggested_question": "Will you provide hosting or should we configure it?",
        },
        {
            "title": "Reference aesthetics",
            "description": "Preferred color palette or example stores.",
            "category": "Design",
            "priority": "optional",
            "suggested_question": "Are there 1–2 store designs you admire?",
        },
    ],
    "important_decisions": [
        {
            "title": "Define admin panel scope",
            "description": "Decide what admins must manage in Phase 1.",
            "reason": "Significantly impacts build effort and database design.",
            "priority": "critical",
        }
    ],
}


class FakeProvider(BaseAIProvider):
    provider_name = "mock-provider"
    model_name = "mock-model-1"

    def __init__(self, response_text: str):
        self._response_text = response_text

    def generate_structured_json(self, system_prompt: str, user_prompt: str) -> str:
        return self._response_text


def _create_sample_project(client, headers, text=ECOMMERCE_REQUEST):
    resp = client.post(
        "/api/projects",
        headers=headers,
        json={
            "project_name": "Demo E-Commerce Store",
            "client_name": "Demo Retail Co",
            "category": "E-Commerce",
            "original_request": text,
        },
    )
    assert resp.status_code == 201, resp.text
    return resp.json()


def test_analysis_requires_authentication(client):
    assert client.post("/api/projects/1/requirements/analyze").status_code == 401
    assert client.get("/api/projects/1/requirements").status_code == 401
    assert client.get("/api/projects/1/ambiguities").status_code == 401
    assert client.get("/api/projects/1/missing-information").status_code == 401
    assert client.get("/api/projects/1/important-decisions").status_code == 401


def test_ownership_isolation_on_requirements(client):
    _, owner_headers = register_and_auth(client, "Owner", "req-owner@example.com")
    _, other_headers = register_and_auth(client, "Other", "req-other@example.com")
    project = _create_sample_project(client, owner_headers)
    pid = project["id"]

    with patch(
        "app.services.ai.requirement_extractor.get_ai_provider",
        return_value=FakeProvider(json.dumps(MOCK_VALID_RESPONSE)),
    ):
        analyzed = client.post(f"/api/projects/{pid}/requirements/analyze", headers=owner_headers)
        assert analyzed.status_code == 201

    assert client.get(f"/api/projects/{pid}/requirements", headers=other_headers).status_code == 404
    assert client.post(f"/api/projects/{pid}/requirements/analyze", headers=other_headers).status_code == 404
    assert client.get(f"/api/projects/{pid}/ambiguities", headers=other_headers).status_code == 404


def test_missing_ai_configuration_returns_503(client):
    _, headers = register_and_auth(client, "No Key User", "nokey@example.com")
    project = _create_sample_project(client, headers)

    with patch(
        "app.services.ai.requirement_extractor.get_ai_provider",
        side_effect=AIConfigurationError("AI provider API key is not configured."),
    ):
        resp = client.post(f"/api/projects/{project['id']}/requirements/analyze", headers=headers)
    assert resp.status_code == 503
    assert "not configured" in resp.json()["detail"].lower()


def test_invalid_json_and_bad_classification_rejected(client):
    _, headers = register_and_auth(client, "Bad AI User", "badai@example.com")
    project = _create_sample_project(client, headers)

    with patch(
        "app.services.ai.requirement_extractor.get_ai_provider",
        return_value=FakeProvider("not valid json {{{"),
    ):
        resp = client.post(f"/api/projects/{project['id']}/requirements/analyze", headers=headers)
    assert resp.status_code == 502

    bad_class = {
        "requirements": [
            {
                "title": "Login",
                "description": "User login",
                "category": "Functional",
                "status": "invented_status",
                "source_phrase": "user login",
                "reason": "test",
            }
        ]
    }
    with patch(
        "app.services.ai.requirement_extractor.get_ai_provider",
        return_value=FakeProvider(json.dumps(bad_class)),
    ):
        resp2 = client.post(f"/api/projects/{project['id']}/requirements/analyze", headers=headers)
    assert resp2.status_code == 502


def test_source_phrase_validation_downgrades_unverified_confirmed_item():
    validated = parse_and_validate_ai_output(json.dumps(MOCK_VALID_RESPONSE), ECOMMERCE_REQUEST)
    by_title = {r.title: r for r in validated.requirements}
    assert by_title["User login"].status == "confirmed"
    assert by_title["Payment options"].status == "confirmed"
    assert by_title["Payment provider"].status == "missing"
    # Hallucinated phrase must be downgraded from confirmed -> review
    assert by_title["AI hallucinated item"].status == "review"
    assert "downgraded" in by_title["AI hallucinated item"].reason.lower()


def test_full_save_retrieve_versioning_and_editing_flow(client):
    _, headers = register_and_auth(client, "Flow User", "flow@example.com")
    project = _create_sample_project(client, headers)
    pid = project["id"]

    # Initially no analysis
    initial = client.get(f"/api/projects/{pid}/requirements", headers=headers)
    assert initial.status_code == 200
    assert initial.json() is None

    # Run v1 analysis
    with patch(
        "app.services.ai.requirement_extractor.get_ai_provider",
        return_value=FakeProvider(json.dumps(MOCK_VALID_RESPONSE)),
    ):
        v1_resp = client.post(f"/api/projects/{pid}/requirements/analyze", headers=headers)
    assert v1_resp.status_code == 201, v1_resp.text
    v1 = v1_resp.json()
    assert v1["analysis_version"] == 1
    assert v1["ai_provider"] == "mock-provider"
    assert v1["original_request"] == ECOMMERCE_REQUEST
    assert v1["counts"]["confirmed"] == 3
    assert v1["counts"]["unclear"] == 2
    assert v1["counts"]["missing"] == 1
    assert v1["counts"]["review"] == 1  # downgraded hallucination
    assert all(r["review_status"] == "pending_review" for r in v1["requirements"])

    # Retrieve sub-resources
    ambs = client.get(f"/api/projects/{pid}/ambiguities", headers=headers).json()
    assert len(ambs) == 2
    missing = client.get(f"/api/projects/{pid}/missing-information", headers=headers).json()
    assert len(missing) == 3
    decisions = client.get(f"/api/projects/{pid}/important-decisions", headers=headers).json()
    assert len(decisions) == 1

    # Edit a requirement
    target_req = next(r for r in v1["requirements"] if r["title"] == "Admin panel")
    patched = client.patch(
        f"/api/projects/{pid}/requirements/{target_req['id']}",
        headers=headers,
        json={"classification": "review", "review_status": "needs_clarification"},
    )
    assert patched.status_code == 200
    assert patched.json()["classification"] == "review"
    assert patched.json()["review_status"] == "needs_clarification"

    # Edit an ambiguity
    patched_amb = client.patch(
        f"/api/projects/{pid}/ambiguities/{ambs[0]['id']}",
        headers=headers,
        json={"status": "resolved", "clarification_needed": "Confirmed target launch date"},
    )
    assert patched_amb.status_code == 200
    assert patched_amb.json()["status"] == "resolved"

    # Run v2 analysis — v1 preserved in history
    with patch(
        "app.services.ai.requirement_extractor.get_ai_provider",
        return_value=FakeProvider(json.dumps(MOCK_VALID_RESPONSE)),
    ):
        v2_resp = client.post(f"/api/projects/{pid}/requirements/analyze", headers=headers)
    assert v2_resp.status_code == 201
    assert v2_resp.json()["analysis_version"] == 2

    history = client.get(f"/api/projects/{pid}/requirements/history", headers=headers).json()
    assert [h["analysis_version"] for h in history] == [2, 1]

    # Can still fetch v1 directly and confirm original project request unchanged
    v1_fetch = client.get(f"/api/projects/{pid}/requirements?version=1", headers=headers).json()
    assert v1_fetch["analysis_version"] == 1
    proj_after = client.get(f"/api/projects/{pid}", headers=headers).json()
    assert proj_after["original_request"] == ECOMMERCE_REQUEST

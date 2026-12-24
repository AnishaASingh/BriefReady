import json
from unittest.mock import patch

from app.services.ai.base_provider import BaseAIProvider
from app.services.understanding_service import compute_risk_score
from tests.conftest import register_and_auth

ECOMMERCE_REQUEST = (
    "Build a modern e-commerce website quickly. "
    "It should have payment options, user login and an admin panel."
)

MOCK_ANALYSIS = {
    "project_objective": "Build an e-commerce website",
    "project_type": "E-commerce",
    "user_roles": ["Customer", "Admin"],
    "requirements": [
        {
            "title": "User login",
            "description": "Users log in to accounts.",
            "category": "Authentication",
            "status": "confirmed",
            "source_phrase": "user login",
            "reason": "Explicitly requested",
        },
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
            "description": "Admin panel without defined scope.",
            "category": "Administration",
            "status": "unclear",
            "source_phrase": "admin panel",
            "reason": "Features not defined",
        },
        {
            "title": "Payment provider",
            "description": "Which gateway to integrate.",
            "category": "Payments",
            "status": "missing",
            "source_phrase": None,
            "reason": "Not specified",
        },
    ],
    "ambiguities": [
        {
            "original_phrase": "quickly",
            "context": "Build a modern e-commerce website quickly.",
            "explanation": "No target date.",
            "clarification_needed": "What is the expected deadline?",
            "priority": "critical",
        }
    ],
    "missing_information": [
        {
            "title": "Payment provider",
            "description": "Specify gateway.",
            "category": "Payments",
            "priority": "critical",
            "suggested_question": "Which payment gateway do you prefer?",
        }
    ],
    "important_decisions": [],
}


class FakeProvider(BaseAIProvider):
    provider_name = "mock-provider"
    model_name = "mock-model"

    def generate_structured_json(self, system_prompt: str, user_prompt: str) -> str:
        return json.dumps(MOCK_ANALYSIS)


def _setup_project(client, email="und-owner@example.com"):
    _, headers = register_and_auth(client, "Und Owner", email)
    proj = client.post(
        "/api/projects",
        headers=headers,
        json={
            "project_name": "Demo E-Commerce",
            "client_name": "Demo Retail",
            "category": "E-Commerce",
            "original_request": ECOMMERCE_REQUEST,
        },
    ).json()
    with patch("app.services.ai.requirement_extractor.get_ai_provider", return_value=FakeProvider()):
        resp = client.post(f"/api/projects/{proj['id']}/requirements/analyze", headers=headers)
        assert resp.status_code == 201
    return proj, headers


def test_risk_score_formula():
    assert compute_risk_score(5, 5, 5) == (125, "critical")
    assert compute_risk_score(4, 4, 4) == (64, "critical")
    assert compute_risk_score(3, 4, 3) == (36, "high")
    assert compute_risk_score(3, 3, 2) == (18, "medium")
    assert compute_risk_score(2, 2, 2) == (8, "low")


def test_understanding_auth_and_ownership(client):
    assert client.get("/api/projects/1/understanding").status_code == 401
    assert client.post("/api/projects/1/understanding/generate").status_code == 401
    assert client.post("/api/projects/1/risks", json={}).status_code == 401

    proj, _ = _setup_project(client, "u-a@example.com")
    _, other_headers = register_and_auth(client, "Other", "u-b@example.com")
    assert client.get(f"/api/projects/{proj['id']}/understanding", headers=other_headers).status_code == 404
    assert client.post(f"/api/projects/{proj['id']}/understanding/generate", headers=other_headers).status_code == 404


def test_generate_blueprint_and_deduplicated_risks(client):
    proj, headers = _setup_project(client, "bp-flow@example.com")
    pid = proj["id"]

    # Initially empty
    empty = client.get(f"/api/projects/{pid}/understanding", headers=headers).json()
    assert empty["has_blueprint"] is False
    assert empty["risks"] == []

    # Generate v1 blueprint
    gen1 = client.post(f"/api/projects/{pid}/understanding/generate", headers=headers)
    assert gen1.status_code == 201, gen1.text
    data1 = gen1.json()
    assert data1["has_blueprint"] is True
    assert data1["blueprint"]["version"] == 1
    assert data1["blueprint"]["project_type"] == "E-commerce"
    screen_ids = {s["id"] for s in data1["blueprint"]["screens"]}
    assert {"scr-home", "scr-listing", "scr-detail", "scr-auth", "scr-cart-checkout", "scr-admin"}.issubset(screen_ids)
    assert any(r["origin"] == "proposed" for r in data1["blueprint"]["roles"])
    assert len(data1["blueprint"]["journeys"]) >= 1
    initial_risk_count = len(data1["risks"])
    assert initial_risk_count >= 2

    # Regenerating creates v2 blueprint without duplicating derived risks
    gen2 = client.post(f"/api/projects/{pid}/understanding/generate", headers=headers).json()
    assert gen2["blueprint"]["version"] == 2
    assert len(gen2["risks"]) == initial_risk_count


def test_risk_crud_and_live_recalculation(client):
    proj, headers = _setup_project(client, "risk-crud@example.com")
    pid = proj["id"]

    created = client.post(
        f"/api/projects/{pid}/risks",
        headers=headers,
        json={
            "title": "Gateway approval delay",
            "category": "Payments",
            "description": "Merchant account review may delay checkout launch.",
            "impact": 5,
            "uncertainty": 4,
            "dependency": 3,
            "mitigation": "Apply for merchant account early.",
        },
    )
    assert created.status_code == 201
    risk = created.json()
    assert risk["priority_score"] == 60
    assert risk["severity"] == "critical"

    updated = client.patch(
        f"/api/projects/{pid}/risks/{risk['id']}",
        headers=headers,
        json={"impact": 2, "uncertainty": 2, "dependency": 2, "status": "mitigated"},
    )
    assert updated.status_code == 200
    assert updated.json()["priority_score"] == 8
    assert updated.json()["severity"] == "low"
    assert updated.json()["status"] == "mitigated"

    deleted = client.delete(f"/api/projects/{pid}/risks/{risk['id']}", headers=headers)
    assert deleted.status_code == 204

import json
from unittest.mock import patch

from app.services.ai.base_provider import BaseAIProvider
from tests.conftest import register_and_auth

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
    "important_decisions": [
        {
            "title": "Select payment gateway",
            "description": "Choose Stripe or Razorpay.",
            "reason": "Required before checkout implementation.",
            "priority": "critical",
        }
    ],
}


class FakeProvider(BaseAIProvider):
    provider_name = "mock-provider"
    model_name = "mock-model"

    def generate_structured_json(self, system_prompt: str, user_prompt: str) -> str:
        return json.dumps(MOCK_ANALYSIS)


def _create_project(client, email="mon-owner@example.com"):
    _, headers = register_and_auth(client, "Monitor Owner", email)
    proj = client.post(
        "/api/projects",
        headers=headers,
        json={
            "project_name": "Monitor Storefront",
            "client_name": "Acme Retail",
            "category": "E-Commerce",
            "original_request": SAMPLE_REQUEST,
        },
    ).json()
    return proj, headers


def test_monitoring_auth_and_ownership(client):
    assert client.get("/api/projects/1/monitoring").status_code == 401
    assert client.get("/api/projects/1/monitoring/activity").status_code == 401
    assert client.get("/api/projects/1/reports/clarity").status_code == 401
    assert client.get("/api/projects/1/reports/clarity/export-csv").status_code == 401

    proj, _ = _create_project(client, "mon-a@example.com")
    _, other_headers = register_and_auth(client, "Other", "mon-b@example.com")

    assert client.get(f"/api/projects/{proj['id']}/monitoring", headers=other_headers).status_code == 404
    assert client.get(f"/api/projects/{proj['id']}/monitoring/activity", headers=other_headers).status_code == 404
    assert client.get(f"/api/projects/{proj['id']}/reports/scope_approval", headers=other_headers).status_code == 404
    assert client.get(f"/api/projects/{proj['id']}/reports/activity/export-csv", headers=other_headers).status_code == 404


def test_empty_project_readiness_and_no_fabricated_data(client):
    proj, headers = _create_project(client, "mon-empty@example.com")
    pid = proj["id"]

    res = client.get(f"/api/projects/{pid}/monitoring", headers=headers)
    assert res.status_code == 200, res.text
    data = res.json()

    assert data["overview"]["project_name"] == "Monitor Storefront"
    assert data["overview"]["client_name"] == "Acme Retail"
    assert data["overview"]["latest_approved_brief_version"] is None
    assert data["requirement_health"]["has_analysis"] is False
    assert data["requirement_health"]["total_requirements"] == 0
    assert data["decision_status"]["total_decisions"] == 0
    assert data["brief_approval"]["total_versions"] == 0
    assert data["scope_changes"]["total_requests"] == 0
    assert data["risk_overview"]["total_active_risks"] == 0

    # Missing data MUST NOT count as completed -> readiness score must be very low (only no pending scope changes = 5)
    rd = data["readiness"]
    assert rd["score"] <= 10
    assert rd["level"] == "Not Ready"
    assert len(rd["outstanding_actions"]) >= 4
    assert "does NOT track actual development progress" in rd["disclaimer"]

    # Only genuine project_created event exists
    activity = client.get(f"/api/projects/{pid}/monitoring/activity", headers=headers).json()
    assert len(activity) == 1
    assert activity[0]["event_type"] == "project_created"


def test_ai_analysis_alone_never_marks_project_ready(client):
    proj, headers = _create_project(client, "mon-ai@example.com")
    pid = proj["id"]

    with patch("app.services.ai.requirement_extractor.get_ai_provider", return_value=FakeProvider()):
        client.post(f"/api/projects/{pid}/requirements/analyze", headers=headers)

    mon = client.get(f"/api/projects/{pid}/monitoring", headers=headers).json()
    rh = mon["requirement_health"]
    assert rh["has_analysis"] is True
    assert rh["total_requirements"] == 3
    assert rh["confirmed_requirements"] == 2
    assert rh["unclear_requirements"] == 1
    assert rh["missing_information_items"] == 1
    assert rh["open_critical_missing"] == 1

    # AI analysis alone MUST NOT mark project Ready for Development
    assert mon["readiness"]["level"] != "Ready for Development"
    assert mon["readiness"]["score"] < 50


def test_full_lifecycle_aggregation_readiness_guardrail_reports_and_csv(client):
    proj, headers = _create_project(client, "mon-full@example.com")
    pid = proj["id"]

    # 1. Analyze requirements
    with patch("app.services.ai.requirement_extractor.get_ai_provider", return_value=FakeProvider()):
        req_analysis = client.post(f"/api/projects/{pid}/requirements/analyze", headers=headers).json()

    # 2. Freelancer validates requirements (reviews all 3)
    for r in req_analysis["requirements"]:
        client.post(
            f"/api/projects/{pid}/validation/requirements/{r['id']}/review",
            headers=headers,
            json={"review_decision": "accepted_by_freelancer", "reviewer_note": "Verified."},
        )

    # 3. Generate understanding & risk radar
    client.post(f"/api/projects/{pid}/understanding/generate", headers=headers)

    # 4. Generate, publish & submit client review
    rev = client.post(f"/api/projects/{pid}/client-reviews/generate", headers=headers).json()
    pub_rev = client.post(f"/api/projects/{pid}/client-reviews/{rev['id']}/publish", headers=headers).json()
    pub_data = client.get(f"/api/public/client-reviews/{pub_rev['token']}").json()
    client.post(
        f"/api/public/client-reviews/{pub_rev['token']}/submit",
        json={
            "responses": [
                {
                    "decision_key": d["public_key"],
                    "response_type": "accepted" if d.get("recommended_option") else "changed",
                    "selected_option": d.get("recommended_option") or (d["options"][0] if d["options"] else None),
                    "custom_response": "Confirmed by client" if not d.get("options") else None,
                }
                for d in pub_data["decisions"]
            ]
        },
    )

    # 5. Generate, publish & approve brief v1
    brief = client.post(f"/api/projects/{pid}/briefs/generate", headers=headers).json()
    pub_b = client.post(f"/api/projects/{pid}/briefs/{brief['id']}/publish", headers=headers).json()
    client.post(f"/api/public/briefs/{pub_b['token']}/approve", json={"approver_name": "Acme Owner"})

    # 6. Log, analyze, publish & reject one scope change
    sc = client.post(
        f"/api/projects/{pid}/scope-changes",
        headers=headers,
        json={"title": "Add SMS alerts", "original_request": "Also add SMS order alerts."},
    ).json()
    client.post(f"/api/projects/{pid}/scope-changes/{sc['id']}/analyze", headers=headers)
    pub_sc = client.post(f"/api/projects/{pid}/scope-changes/{sc['id']}/publish", headers=headers).json()
    client.post(
        f"/api/public/scope-change-reviews/{pub_sc['token']}/reject",
        json={"reason": "Phase 2 item."},
    )

    # Check monitoring aggregation
    mon = client.get(f"/api/projects/{pid}/monitoring", headers=headers).json()
    assert mon["overview"]["latest_approved_brief_version"] == 1
    assert mon["decision_status"]["submitted_reviews"] == 1
    assert mon["brief_approval"]["approved_versions"] == 1
    assert mon["scope_changes"]["total_requests"] == 1
    assert mon["scope_changes"]["rejected"] == 1
    assert mon["risk_overview"]["total_active_risks"] >= 1

    # Verify guardrail: open_critical_missing == 1 caps level at 'Almost Ready' even with approved brief
    assert mon["readiness"]["level"] != "Ready for Development"

    # Activity timeline contains events across modules without duplicate keys
    activity = client.get(f"/api/projects/{pid}/monitoring/activity", headers=headers).json()
    keys = [e["event_key"] for e in activity]
    assert len(keys) == len(set(keys))
    modules = {e["module"] for e in activity}
    assert "Project Workspace" in modules
    assert "Requirement Intelligence" in modules
    assert "Client Decision Inbox" in modules
    assert "Project Brief & Approval" in modules
    assert "Scope Change Management" in modules

    # All 4 report types return structured real data
    for rtype in ("clarity", "scope_approval", "risk_readiness", "activity"):
        rep = client.get(f"/api/projects/{pid}/reports/{rtype}", headers=headers)
        assert rep.status_code == 200, f"{rtype}: {rep.text}"
        rjson = rep.json()
        assert rjson["report_type"] == rtype
        assert rjson["project_name"] == "Monitor Storefront"
        assert "No budgets, deadlines" in rjson["disclaimer"]

    # CSV exports succeed with proper content-type and attachment header
    for rtype in ("clarity", "scope_approval", "risk_readiness", "activity"):
        csv_resp = client.get(f"/api/projects/{pid}/reports/{rtype}/export-csv", headers=headers)
        assert csv_resp.status_code == 200
        assert "text/csv" in csv_resp.headers["content-type"]
        assert "attachment;" in csv_resp.headers["content-disposition"]

from tests.conftest import register_and_auth

SAMPLE_REQUEST = (
    "Build a clean wholesale ordering portal where approved cafe partners can log in, "
    "view their agreed pricing, and reorder past shipments easily."
)


def test_dashboard_summary_counts_real_user_projects_only(client):
    _, headers = register_and_auth(client, "Freelancer One", "f1@example.com")
    _, other_headers = register_and_auth(client, "Freelancer Two", "f2@example.com")

    # Empty dashboard initially
    empty = client.get("/api/dashboard/summary", headers=headers)
    assert empty.status_code == 200
    assert empty.json()["total_projects"] == 0
    assert empty.json()["decisions_module_connected"] is True
    assert empty.json()["scope_changes_module_connected"] is True
    assert empty.json()["projects_with_pending_decisions"] == 0
    assert empty.json()["pending_scope_changes"] == 0
    assert empty.json()["projects_requiring_clarification"] == 0
    assert empty.json()["approved_briefs"] == 0

    # Add 2 projects for Freelancer One, 1 for Freelancer Two
    p1 = client.post(
        "/api/projects",
        headers=headers,
        json={
            "project_name": "Project One",
            "client_name": "Client One",
            "category": "E-Commerce",
            "original_request": SAMPLE_REQUEST,
        },
    ).json()
    p2 = client.post(
        "/api/projects",
        headers=headers,
        json={
            "project_name": "Project Two",
            "client_name": "Client Two",
            "category": "SaaS Dashboard",
            "original_request": SAMPLE_REQUEST,
        },
    ).json()
    client.put(
        f"/api/projects/{p1['id']}",
        headers=headers,
        json={"status": "Awaiting Client Review"},
    )
    client.put(
        f"/api/projects/{p2['id']}",
        headers=headers,
        json={"status": "Completed"},
    )

    client.post(
        "/api/projects",
        headers=other_headers,
        json={
            "project_name": "Other User Project",
            "client_name": "Other Client",
            "category": "Web Application",
            "original_request": SAMPLE_REQUEST,
        },
    )

    summary = client.get("/api/dashboard/summary", headers=headers).json()
    assert summary["total_projects"] == 2
    assert summary["active_projects"] == 1
    assert summary["completed_projects"] == 1
    assert summary["awaiting_client_review"] == 1
    assert len(summary["recently_updated_projects"]) == 2
    assert len(summary["recent_activity"]) == 2
    assert summary["pending_scope_changes"] == 0
    assert summary["projects_with_pending_decisions"] == 0

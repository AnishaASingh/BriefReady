from tests.conftest import register_and_auth


SAMPLE_REQUEST = (
    "We need a mobile-friendly booking portal where patients can pick a clinic, "
    "select a dentist, and confirm a time slot without calling the front desk."
)


def test_create_list_get_update_delete_project(client):
    _, headers = register_and_auth(client, "Owner User", "owner@example.com")

    create_resp = client.post(
        "/api/projects",
        headers=headers,
        json={
            "project_name": "Northstar Booking Portal",
            "client_name": "Northstar Clinic",
            "client_email": "ops@northstar.example.com",
            "category": "Booking & Scheduling",
            "original_request": SAMPLE_REQUEST,
            "deadline": "2027-02-15",
            "estimated_budget": "4500.00",
            "currency": "USD",
            "additional_notes": "Phase 1 scope intake",
        },
    )
    assert create_resp.status_code == 201, create_resp.text
    created = create_resp.json()
    project_id = created["id"]
    assert created["project_code"].startswith("PRJ-")
    assert created["client"]["client_name"] == "Northstar Clinic"
    assert created["original_request"] == SAMPLE_REQUEST
    assert created["status"] == "Intake Captured"

    # List projects
    listed = client.get("/api/projects", headers=headers)
    assert listed.status_code == 200
    assert len(listed.json()) == 1

    # Retrieve single project
    detail = client.get(f"/api/projects/{project_id}", headers=headers)
    assert detail.status_code == 200
    assert detail.json()["project_name"] == "Northstar Booking Portal"

    # Update editable fields — original_request remains preserved
    upd = client.put(
        f"/api/projects/{project_id}",
        headers=headers,
        json={
            "project_name": "Northstar Booking Portal v2",
            "status": "Awaiting Client Review",
            "additional_notes": "Updated notes",
        },
    )
    assert upd.status_code == 200
    updated = upd.json()
    assert updated["project_name"] == "Northstar Booking Portal v2"
    assert updated["status"] == "Awaiting Client Review"
    assert updated["original_request"] == SAMPLE_REQUEST

    # Attempting to overwrite original_request is rejected (extra="forbid")
    tamper = client.put(
        f"/api/projects/{project_id}",
        headers=headers,
        json={"original_request": "Overwritten fake text!"},
    )
    assert tamper.status_code == 422

    # Confirm DB still holds exact original text
    verify = client.get(f"/api/projects/{project_id}", headers=headers)
    assert verify.json()["original_request"] == SAMPLE_REQUEST

    # Delete project
    deleted = client.delete(f"/api/projects/{project_id}", headers=headers)
    assert deleted.status_code == 204
    assert client.get(f"/api/projects/{project_id}", headers=headers).status_code == 404


def test_project_ownership_isolation(client):
    _, user_a_headers = register_and_auth(client, "User A", "usera@example.com")
    _, user_b_headers = register_and_auth(client, "User B", "userb@example.com")

    created = client.post(
        "/api/projects",
        headers=user_a_headers,
        json={
            "project_name": "Private Client App",
            "client_name": "Confidential Co",
            "category": "Web Application",
            "original_request": SAMPLE_REQUEST,
        },
    ).json()
    project_id = created["id"]

    # User B cannot see, read, edit, or delete User A's project
    assert client.get("/api/projects", headers=user_b_headers).json() == []
    assert client.get(f"/api/projects/{project_id}", headers=user_b_headers).status_code == 404
    assert (
        client.put(
            f"/api/projects/{project_id}",
            headers=user_b_headers,
            json={"project_name": "Hacked"},
        ).status_code
        == 404
    )
    assert client.delete(f"/api/projects/{project_id}", headers=user_b_headers).status_code == 404

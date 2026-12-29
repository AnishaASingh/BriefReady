from datetime import datetime
from pydantic import BaseModel
from app.schemas.project import ProjectOut


class StatusCount(BaseModel):
    status: str
    count: int


class ActivityEvent(BaseModel):
    id: str
    project_id: int
    project_code: str
    project_name: str
    event: str
    timestamp: datetime


class DashboardSummary(BaseModel):
    total_projects: int
    active_projects: int
    completed_projects: int
    awaiting_client_review: int
    projects_requiring_clarification: int = 0
    approved_briefs: int = 0
    projects_with_pending_decisions: int | None = None
    pending_scope_changes: int | None = None
    decisions_module_connected: bool = False
    scope_changes_module_connected: bool = False
    status_breakdown: list[StatusCount]
    recently_updated_projects: list[ProjectOut]
    recent_activity: list[ActivityEvent]

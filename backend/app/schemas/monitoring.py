from datetime import datetime
from typing import Literal
from pydantic import BaseModel, Field

ReportType = Literal["clarity", "scope_approval", "risk_readiness", "activity"]
ReadinessLevel = Literal[
    "Not Ready", "Needs Clarification", "Almost Ready", "Ready for Development"
]
CriterionStatus = Literal["met", "partial", "unmet", "missing_data"]


class ProjectOverviewOut(BaseModel):
    project_id: int
    project_code: str
    project_name: str
    client_name: str | None = None
    category: str
    status: str
    created_at: datetime
    latest_approved_brief_version: int | None = None
    last_activity_at: datetime | None = None
    readiness_level: ReadinessLevel
    readiness_score: int


class RequirementHealthOut(BaseModel):
    has_analysis: bool
    latest_analysis_version: int | None = None
    total_requirements: int = 0
    confirmed_requirements: int = 0
    unclear_requirements: int = 0
    missing_requirements: int = 0
    missing_information_items: int = 0
    open_critical_missing: int = 0
    review_requirements: int = 0
    pending_freelancer_review: int = 0


class DecisionStatusOut(BaseModel):
    total_reviews: int = 0
    published_reviews: int = 0
    submitted_reviews: int = 0
    total_decisions: int = 0
    pending_decisions: int = 0
    accepted_decisions: int = 0
    changed_decisions: int = 0
    deferred_decisions: int = 0


class BriefApprovalStatusOut(BaseModel):
    total_versions: int = 0
    draft_versions: int = 0
    published_versions: int = 0
    approved_versions: int = 0
    superseded_versions: int = 0
    changes_requested_versions: int = 0
    latest_approved_version: int | None = None
    latest_approved_at: datetime | None = None
    latest_approved_by: str | None = None
    pending_client_approval: bool = False


class ScopeChangeOverviewOut(BaseModel):
    total_requests: int = 0
    pending_freelancer_review: int = 0
    awaiting_client_decision: int = 0
    fully_approved: int = 0
    partially_approved: int = 0
    rejected: int = 0
    clarification_requested: int = 0


class RiskSnapshotOut(BaseModel):
    id: int
    title: str
    category: str
    impact: int
    uncertainty: int
    dependency: int
    priority_score: int
    severity: str
    status: str
    mitigation: str | None = None


class RiskOverviewOut(BaseModel):
    total_active_risks: int = 0
    critical_risks: int = 0
    high_risks: int = 0
    high_priority_total: int = 0
    medium_priority_risks: int = 0
    low_priority_risks: int = 0
    highest_unresolved_risks: list[RiskSnapshotOut] = Field(default_factory=list)


class ReadinessCriterionOut(BaseModel):
    key: str
    label: str
    weight: int
    earned: int
    status: CriterionStatus
    reason: str
    action_needed: str | None = None


class ProjectReadinessOut(BaseModel):
    score: int
    level: ReadinessLevel
    capped_by_guardrail: bool = False
    guardrail_note: str | None = None
    disclaimer: str
    criteria: list[ReadinessCriterionOut] = Field(default_factory=list)
    outstanding_actions: list[str] = Field(default_factory=list)


class ActivityEventOut(BaseModel):
    event_key: str
    module: str
    event_type: str
    description: str
    actor_type: str
    timestamp: datetime


class ProjectMonitoringOut(BaseModel):
    overview: ProjectOverviewOut
    requirement_health: RequirementHealthOut
    decision_status: DecisionStatusOut
    brief_approval: BriefApprovalStatusOut
    scope_changes: ScopeChangeOverviewOut
    risk_overview: RiskOverviewOut
    readiness: ProjectReadinessOut
    recent_activity: list[ActivityEventOut] = Field(default_factory=list)
    generated_at: datetime


class ProjectReportOut(BaseModel):
    report_type: ReportType
    title: str
    generated_at: datetime
    project_id: int
    project_code: str
    project_name: str
    client_name: str | None = None
    project_status: str
    disclaimer: str
    sections: dict

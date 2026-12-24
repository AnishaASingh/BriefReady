from datetime import datetime
from decimal import Decimal
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field

ChangeClassType = Literal["added", "modified", "removed", "clarification", "unclear"]
FreelancerDecisionType = Literal[
    "pending", "accepted_for_estimation", "rejected", "needs_clarification", "no_scope_impact"
]
ClientItemDecisionType = Literal["pending", "approved", "rejected", "clarification_requested"]
EstimateType = Literal["time_only", "fixed_cost", "time_and_cost", "no_additional_charge"]
ImpactAreaType = Literal[
    "functionality",
    "screens",
    "roles_permissions",
    "backend_database",
    "integrations",
    "security",
    "testing",
    "deployment",
    "deliverables",
    "dependencies",
    "risks",
]


class ScopeChangeCreateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str = Field(..., min_length=2, max_length=220)
    original_request: str = Field(..., min_length=10, max_length=10000)
    linked_review_response_id: int | None = None


class ScopeChangeItemUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    requested_requirement: str | None = Field(default=None, min_length=2, max_length=3000)
    final_classification: ChangeClassType | None = None
    explanation: str | None = Field(default=None, min_length=2, max_length=2000)
    freelancer_decision: FreelancerDecisionType | None = None
    freelancer_note: str | None = Field(default=None, max_length=2000)
    group_label: str | None = Field(default=None, max_length=100)


class ScopeChangeReviewRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    note: str | None = Field(default=None, max_length=1500)


class ScopeChangeEstimateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    estimate_type: EstimateType
    currency: str | None = Field(default=None, min_length=3, max_length=3)
    additional_hours: Decimal | None = Field(default=None, ge=0, max_digits=8, decimal_places=2)
    hourly_rate: Decimal | None = Field(default=None, ge=0, max_digits=12, decimal_places=2)
    fixed_cost: Decimal | None = Field(default=None, ge=0, max_digits=12, decimal_places=2)
    additional_days: int | None = Field(default=None, ge=0, le=365)
    assumptions_note: str | None = Field(default=None, max_length=3000)


class PublishScopeChangeRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    expires_in_days: int = Field(default=14, ge=1, le=90)


class ScopeChangeItemOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    public_key: str
    original_requirement: str | None = None
    requested_requirement: str
    detected_classification: str
    final_classification: str
    explanation: str
    source_text: str | None = None
    confidence_note: str | None = None
    linked_brief_section: str | None = None
    linked_requirement_id: int | None = None
    group_label: str | None = None
    freelancer_decision: str
    freelancer_note: str | None = None
    client_item_decision: str


class ScopeChangeImpactOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    change_item_id: int | None = None
    area: str
    linked_entity: str | None = None
    explanation: str
    severity: str


class ScopeChangeEstimateOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    estimate_type: str
    currency: str | None = None
    additional_hours: Decimal | None = None
    hourly_rate: Decimal | None = None
    fixed_cost: Decimal | None = None
    labour_estimate: Decimal | None = None
    total_estimate: Decimal | None = None
    additional_days: int | None = None
    assumptions_note: str | None = None
    updated_at: datetime


class ScopeChangeAuditOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    action: str
    actor_type: str
    metadata_json: dict | None = None
    created_at: datetime


class ScopeChangeSummaryOut(BaseModel):
    id: int
    project_id: int
    change_code: str
    title: str
    status: str
    baseline_brief_id: int | None = None
    baseline_brief_version: int | None = None
    resulting_brief_id: int | None = None
    item_count: int = 0
    total_estimate: Decimal | None = None
    currency: str | None = None
    additional_days: int | None = None
    created_at: datetime
    updated_at: datetime


class ScopeChangeDetailOut(ScopeChangeSummaryOut):
    original_request: str
    linked_review_response_id: int | None = None
    is_revoked: bool
    expires_at: datetime | None = None
    published_at: datetime | None = None
    decided_at: datetime | None = None
    client_approver_name: str | None = None
    client_decision_note: str | None = None
    items: list[ScopeChangeItemOut] = Field(default_factory=list)
    impacts: list[ScopeChangeImpactOut] = Field(default_factory=list)
    estimate: ScopeChangeEstimateOut | None = None
    audit_events: list[ScopeChangeAuditOut] = Field(default_factory=list)


class ScopeChangeShareOut(BaseModel):
    change_id: int
    status: str
    token: str
    share_path: str
    expires_at: datetime


# === Public Client Views (Zero internal IDs or private notes) ===

class PublicScopeChangeItemOut(BaseModel):
    public_key: str
    original_requirement: str | None = None
    requested_requirement: str
    classification: str
    explanation: str
    linked_brief_section: str | None = None
    client_item_decision: str


class PublicScopeChangeImpactOut(BaseModel):
    area: str
    linked_entity: str | None = None
    explanation: str
    severity: str


class PublicScopeChangeOut(BaseModel):
    project_name: str
    change_code: str
    title: str
    baseline_brief_version: int | None = None
    original_request: str
    status: str
    expires_at: datetime | None = None
    decided_at: datetime | None = None
    client_approver_name: str | None = None
    client_decision_note: str | None = None
    items: list[PublicScopeChangeItemOut] = Field(default_factory=list)
    impacts: list[PublicScopeChangeImpactOut] = Field(default_factory=list)
    estimate: ScopeChangeEstimateOut | None = None


class PublicApproveScopeChangeRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    approver_name: str = Field(..., min_length=2, max_length=150)
    note: str | None = Field(default=None, max_length=2000)
    # Optional list of public_keys for partial approval (defaults to all presented items)
    approved_item_keys: list[str] | None = None


class PublicRejectScopeChangeRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    reason: str = Field(..., min_length=3, max_length=2000)


class PublicClarifyScopeChangeRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    comment: str = Field(..., min_length=3, max_length=2000)

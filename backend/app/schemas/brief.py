from datetime import datetime
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field

ReconciliationDecisionType = Literal[
    "include_in_brief",
    "request_clarification",
    "keep_unresolved",
    "reject",
]
BriefStatusType = Literal[
    "draft",
    "proposed",
    "approved",
    "changes_requested",
    "superseded",
    "revoked",
]


class ReconciliationUpsertRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    decision: ReconciliationDecisionType
    rationale: str | None = Field(default=None, max_length=2000)


class ReconciliationItemOut(BaseModel):
    response_id: int
    decision_id: int
    review_version: int
    category: str
    question: str
    recommended_option: str | None = None
    source_type: str | None = None
    source_id: int | None = None
    response_type: str
    selected_option: str | None = None
    custom_response: str | None = None
    client_comment: str | None = None
    responded_at: datetime
    reconciliation_decision: str | None = None
    reconciliation_rationale: str | None = None
    reconciled_at: datetime | None = None


class BriefAuditOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    action: str
    actor_type: str
    metadata_json: dict | None = None
    created_at: datetime


class ProjectBriefSummaryOut(BaseModel):
    id: int
    project_id: int
    brief_version: int
    title: str
    status: BriefStatusType
    is_revoked: bool
    expires_at: datetime | None = None
    published_at: datetime | None = None
    approved_at: datetime | None = None
    approver_name: str | None = None
    created_at: datetime
    updated_at: datetime


class ProjectBriefDetailOut(ProjectBriefSummaryOut):
    sections: dict
    approval_note: str | None = None
    change_request_comment: str | None = None
    audit_events: list[BriefAuditOut] = Field(default_factory=list)


class GenerateBriefRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str | None = Field(default=None, max_length=220)


class UpdateBriefRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str | None = Field(default=None, min_length=2, max_length=220)
    sections: dict | None = None


class PublishBriefRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    expires_in_days: int = Field(default=14, ge=1, le=90)


class BriefShareOut(BaseModel):
    brief_id: int
    status: BriefStatusType
    token: str
    share_path: str
    expires_at: datetime


# === Public Client Brief Approval Schemas (Zero internal DB IDs) ===

class PublicBriefOut(BaseModel):
    project_name: str
    title: str
    brief_version: int
    status: BriefStatusType
    sections: dict
    expires_at: datetime | None = None
    approved_at: datetime | None = None
    approver_name: str | None = None
    change_request_comment: str | None = None


class PublicBriefApproveRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    approver_name: str = Field(..., min_length=2, max_length=150)
    approval_note: str | None = Field(default=None, max_length=2000)


class PublicBriefRequestChangesRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    comment: str = Field(..., min_length=5, max_length=3000)

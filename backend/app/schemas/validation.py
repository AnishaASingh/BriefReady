from datetime import datetime
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field, field_validator

ScopeBoundaryType = Literal[
    "confirmed_scope",
    "unclear_scope",
    "proposed_assumption",
    "explicitly_excluded",
]
ScopeOriginType = Literal["client_request", "ai_suggestion", "freelancer"]
ScopeStatusType = Literal[
    "pending_review",
    "accepted_working",
    "edited",
    "rejected",
    "needs_clarification",
]
EvidenceStatusType = Literal[
    "evidence_verified",
    "evidence_unavailable",
    "needs_human_review",
    "reviewed_by_freelancer",
]
ReviewDecisionType = Literal[
    "pending_review",
    "accepted_by_freelancer",
    "edited_by_freelancer",
    "rejected_by_freelancer",
    "needs_clarification",
]
ClassificationType = Literal["confirmed", "unclear", "missing", "review"]


class EvidenceVerification(BaseModel):
    status: EvidenceStatusType
    matched: bool
    match_start: int | None = None
    match_end: int | None = None
    matched_text: str | None = None
    explanation: str


class RequirementReviewCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    review_decision: ReviewDecisionType
    reviewer_note: str | None = Field(default=None, max_length=2000)
    title: str | None = Field(default=None, min_length=2, max_length=255)
    description: str | None = Field(default=None, min_length=2, max_length=4000)
    classification: ClassificationType | None = None
    reason: str | None = Field(default=None, min_length=2, max_length=2000)


class RequirementReviewOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    project_id: int
    requirement_id: int
    reviewer_user_id: int
    original_ai_title: str
    original_ai_description: str
    original_ai_classification: str
    original_ai_reason: str
    review_decision: str
    evidence_status: str
    reviewer_note: str | None
    created_at: datetime


class EvidenceMapItem(BaseModel):
    requirement_id: int
    analysis_id: int
    title: str
    description: str
    category: str
    classification: str
    source_phrase: str | None
    reason: str
    review_status: str
    latest_review_decision: str
    reviewed_by_freelancer: bool
    evidence: EvidenceVerification
    original_ai_title: str | None = None
    original_ai_description: str | None = None
    original_ai_classification: str | None = None
    original_ai_reason: str | None = None
    latest_reviewer_note: str | None = None


class ScopeItemCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str = Field(..., min_length=2, max_length=255)
    description: str = Field(..., min_length=2, max_length=4000)
    boundary: ScopeBoundaryType
    category: str = Field(default="General", min_length=2, max_length=100)
    source_phrase: str | None = Field(default=None, max_length=2000)
    origin: ScopeOriginType = "freelancer"
    requirement_id: int | None = None
    analysis_id: int | None = None

    @field_validator("title", "description", "category")
    @classmethod
    def strip_text(cls, v: str) -> str:
        return v.strip()


class ScopeItemUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str | None = Field(default=None, min_length=2, max_length=255)
    description: str | None = Field(default=None, min_length=2, max_length=4000)
    boundary: ScopeBoundaryType | None = None
    category: str | None = Field(default=None, min_length=2, max_length=100)
    source_phrase: str | None = Field(default=None, max_length=2000)
    status: ScopeStatusType | None = None
    note: str | None = Field(default=None, max_length=1000)


class ScopeItemOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    project_id: int
    analysis_id: int | None
    requirement_id: int | None
    title: str
    description: str
    boundary: ScopeBoundaryType
    category: str
    source_phrase: str | None
    origin: ScopeOriginType
    status: ScopeStatusType
    evidence_status: str
    created_at: datetime
    updated_at: datetime


class ScopeAuditOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    project_id: int
    actor_user_id: int | None
    entity_type: str
    entity_id: int
    action: str
    summary: str
    created_at: datetime


class ValidationSummaryCounts(BaseModel):
    confirmed_scope: int = 0
    unclear_scope: int = 0
    proposed_assumptions: int = 0
    explicitly_excluded: int = 0
    awaiting_review: int = 0
    evidence_issues: int = 0


class ValidationOverviewOut(BaseModel):
    project_id: int
    project_code: str
    project_name: str
    original_request: str
    has_analysis: bool
    analysis_id: int | None = None
    analysis_version: int | None = None
    summary: ValidationSummaryCounts
    evidence_map: list[EvidenceMapItem] = Field(default_factory=list)
    scope_items: list[ScopeItemOut] = Field(default_factory=list)
    audit_history: list[ScopeAuditOut] = Field(default_factory=list)

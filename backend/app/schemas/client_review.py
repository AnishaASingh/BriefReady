from datetime import datetime
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field, field_validator

DecisionCategoryType = Literal["important_decision", "recommended_default", "optional_preference"]
DecisionPriorityType = Literal["critical", "important", "optional"]
ResponseType = Literal["accepted", "changed", "deferred"]
ReviewStatusType = Literal["draft", "published", "submitted", "expired", "revoked"]


# === Freelancer Schemas ===

class ReviewResponseOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    response_type: ResponseType
    selected_option: str | None = None
    custom_response: str | None = None
    client_comment: str | None = None
    responded_at: datetime


class ReviewDecisionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    public_key: str
    category: DecisionCategoryType
    question: str
    plain_explanation: str
    why_it_matters: str
    options: list[str] = Field(default_factory=list)
    recommended_option: str | None = None
    recommendation_explanation: str | None = None
    source_type: str | None = None
    source_id: int | None = None
    is_freelancer_edited: bool
    priority: DecisionPriorityType
    is_required: bool
    display_order: int
    response: ReviewResponseOut | None = None


class ReviewAuditOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    action: str
    actor_type: str
    metadata_json: dict | None = None
    created_at: datetime


class ReviewCounts(BaseModel):
    total: int = 0
    important: int = 0
    recommended_defaults: int = 0
    optional_preferences: int = 0
    answered: int = 0
    deferred: int = 0


class ClientReviewSummaryOut(BaseModel):
    id: int
    project_id: int
    review_version: int
    title: str
    status: ReviewStatusType
    is_revoked: bool
    expires_at: datetime | None
    published_at: datetime | None
    submitted_at: datetime | None
    counts: ReviewCounts
    created_at: datetime
    updated_at: datetime


class ClientReviewDetailOut(ClientReviewSummaryOut):
    intro_message: str | None = None
    decisions: list[ReviewDecisionOut] = Field(default_factory=list)
    audit_events: list[ReviewAuditOut] = Field(default_factory=list)


class ClientReviewShareOut(BaseModel):
    review_id: int
    status: ReviewStatusType
    token: str
    share_path: str
    expires_at: datetime


class GenerateReviewRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str | None = Field(default=None, max_length=200)
    intro_message: str | None = Field(default=None, max_length=2000)


class PublishReviewRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    expires_in_days: int = Field(default=14, ge=1, le=90)


class DecisionUpdateItem(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: int
    category: DecisionCategoryType | None = None
    question: str | None = Field(default=None, min_length=4, max_length=1500)
    plain_explanation: str | None = Field(default=None, min_length=2, max_length=2000)
    why_it_matters: str | None = Field(default=None, min_length=2, max_length=2000)
    options: list[str] | None = None
    recommended_option: str | None = Field(default=None, max_length=255)
    recommendation_explanation: str | None = Field(default=None, max_length=1500)
    priority: DecisionPriorityType | None = None
    is_required: bool | None = None
    display_order: int | None = None


class ClientReviewUpdateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str | None = Field(default=None, min_length=2, max_length=200)
    intro_message: str | None = Field(default=None, max_length=2000)
    decisions: list[DecisionUpdateItem] | None = None
    remove_decision_ids: list[int] | None = None


# === Public Client Schemas (Zero internal DB IDs, zero private notes) ===

class PublicDecisionOut(BaseModel):
    public_key: str
    category: DecisionCategoryType
    question: str
    plain_explanation: str
    why_it_matters: str
    options: list[str] = Field(default_factory=list)
    recommended_option: str | None = None
    recommendation_explanation: str | None = None
    is_required: bool
    display_order: int
    response: ReviewResponseOut | None = None


class PublicClientReviewOut(BaseModel):
    project_name: str
    title: str
    intro_message: str | None = None
    review_version: int
    status: ReviewStatusType
    expires_at: datetime | None = None
    submitted_at: datetime | None = None
    counts: ReviewCounts
    decisions: list[PublicDecisionOut] = Field(default_factory=list)


class ClientResponseInputItem(BaseModel):
    model_config = ConfigDict(extra="forbid")

    decision_key: str = Field(..., min_length=8, max_length=64)
    response_type: ResponseType
    selected_option: str | None = Field(default=None, max_length=255)
    custom_response: str | None = Field(default=None, max_length=3000)
    client_comment: str | None = Field(default=None, max_length=2000)

    @field_validator("selected_option", "custom_response", "client_comment")
    @classmethod
    def strip_optional(cls, v: str | None) -> str | None:
        return v.strip() if v is not None else None


class SavePublicResponsesRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    responses: list[ClientResponseInputItem] = Field(..., max_length=100)


class SubmitPublicReviewRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    responses: list[ClientResponseInputItem] = Field(default_factory=list, max_length=100)


class SubmitPublicReviewOut(BaseModel):
    status: ReviewStatusType
    submitted_at: datetime
    counts: ReviewCounts
    message: str

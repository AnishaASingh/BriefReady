from datetime import datetime
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field, field_validator

ClassificationType = Literal["confirmed", "unclear", "missing", "review"]
ReviewStatusType = Literal["pending_review", "approved", "needs_clarification", "rejected"]
PriorityType = Literal["critical", "important", "optional"]
FieldStatusType = Literal["confirmed", "unclear", "missing"]
AmbiguityStatusType = Literal["open", "resolved", "dismissed"]
MissingStatusType = Literal["open", "answered", "deferred"]
DecisionStatusType = Literal["pending", "resolved"]
AnalysisLanguageType = Literal["en", "hi", "mr"]


class AnalyzeRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    language: AnalysisLanguageType = "en"


# === AI Structured Extraction Schemas (validated before saving) ===

class ExtractedFieldInfo(BaseModel):
    value: str | None = None
    status: FieldStatusType = "missing"
    source_phrase: str | None = None


class ExtractedRequirement(BaseModel):
    title: str = Field(..., min_length=2, max_length=255)
    description: str = Field(..., min_length=2, max_length=4000)
    category: str = Field(default="Functional", min_length=2, max_length=100)
    status: ClassificationType
    source_phrase: str | None = None
    reason: str = Field(..., min_length=2, max_length=2000)

    @field_validator("status", mode="before")
    @classmethod
    def normalize_status(cls, v: str) -> str:
        return str(v).strip().lower() if v is not None else v


class ExtractedAmbiguity(BaseModel):
    original_phrase: str = Field(..., min_length=1, max_length=500)
    context: str | None = None
    explanation: str = Field(..., min_length=2, max_length=2000)
    clarification_needed: str = Field(..., min_length=2, max_length=2000)
    related_requirement_title: str | None = None
    priority: PriorityType = "important"

    @field_validator("priority", mode="before")
    @classmethod
    def normalize_priority(cls, v: str) -> str:
        return str(v).strip().lower() if v is not None else "important"


class ExtractedMissingInfo(BaseModel):
    title: str = Field(..., min_length=2, max_length=255)
    description: str = Field(..., min_length=2, max_length=2000)
    category: str = Field(default="Planning", min_length=2, max_length=100)
    priority: PriorityType = "important"
    suggested_question: str = Field(..., min_length=2, max_length=1000)

    @field_validator("priority", mode="before")
    @classmethod
    def normalize_priority(cls, v: str) -> str:
        return str(v).strip().lower() if v is not None else "important"


class ExtractedDecision(BaseModel):
    title: str = Field(..., min_length=2, max_length=255)
    description: str = Field(..., min_length=2, max_length=2000)
    reason: str = Field(..., min_length=2, max_length=2000)
    priority: PriorityType = "critical"

    @field_validator("priority", mode="before")
    @classmethod
    def normalize_priority(cls, v: str) -> str:
        return str(v).strip().lower() if v is not None else "critical"


class AIExtractionPayload(BaseModel):
    """Strict Pydantic schema validating raw LLM JSON output."""

    project_objective: str | None = None
    project_type: str | None = None
    required_pages: list[str] = Field(default_factory=list)
    user_roles: list[str] = Field(default_factory=list)
    design_preferences: list[str] = Field(default_factory=list)
    technical_requirements: list[str] = Field(default_factory=list)
    deliverables: list[str] = Field(default_factory=list)
    client_responsibilities: list[str] = Field(default_factory=list)
    freelancer_responsibilities: list[str] = Field(default_factory=list)
    acceptance_criteria: list[str] = Field(default_factory=list)
    constraints: list[str] = Field(default_factory=list)
    timeline: ExtractedFieldInfo = Field(default_factory=ExtractedFieldInfo)
    budget: ExtractedFieldInfo = Field(default_factory=ExtractedFieldInfo)
    requirements: list[ExtractedRequirement] = Field(default_factory=list)
    ambiguities: list[ExtractedAmbiguity] = Field(default_factory=list)
    missing_information: list[ExtractedMissingInfo] = Field(default_factory=list)
    important_decisions: list[ExtractedDecision] = Field(default_factory=list)


# === API Output & Update Schemas ===

class RequirementOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    analysis_id: int
    title: str
    description: str
    category: str
    classification: ClassificationType
    source_phrase: str | None
    reason: str
    review_status: ReviewStatusType
    created_at: datetime
    updated_at: datetime


class RequirementUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str | None = Field(default=None, min_length=2, max_length=255)
    description: str | None = Field(default=None, min_length=2, max_length=4000)
    category: str | None = Field(default=None, min_length=2, max_length=100)
    classification: ClassificationType | None = None
    reason: str | None = Field(default=None, min_length=2, max_length=2000)
    review_status: ReviewStatusType | None = None


class AmbiguityOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    analysis_id: int
    requirement_id: int | None
    original_phrase: str
    context: str | None
    explanation: str
    clarification_needed: str
    priority: PriorityType
    status: AmbiguityStatusType
    created_at: datetime


class AmbiguityUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    explanation: str | None = Field(default=None, min_length=2, max_length=2000)
    clarification_needed: str | None = Field(default=None, min_length=2, max_length=2000)
    priority: PriorityType | None = None
    status: AmbiguityStatusType | None = None


class MissingInformationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    analysis_id: int
    title: str
    description: str
    category: str
    priority: PriorityType
    suggested_question: str
    status: MissingStatusType
    created_at: datetime


class MissingInformationUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: MissingStatusType | None = None
    priority: PriorityType | None = None
    suggested_question: str | None = Field(default=None, min_length=2, max_length=1000)


class ImportantDecisionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    analysis_id: int
    title: str
    description: str
    reason: str
    priority: PriorityType
    status: DecisionStatusType
    created_at: datetime


class ImportantDecisionUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: DecisionStatusType | None = None
    priority: PriorityType | None = None
    reason: str | None = Field(default=None, min_length=2, max_length=2000)


class ClassificationSummary(BaseModel):
    confirmed: int = 0
    unclear: int = 0
    missing: int = 0
    review: int = 0


class RequirementAnalysisSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    project_id: int
    analysis_version: int
    project_objective: str | None
    project_type: str | None
    analysis_status: str
    analysis_language: str = "en"
    ai_provider: str | None
    model_name: str | None
    counts: ClassificationSummary
    created_at: datetime
    updated_at: datetime


class RequirementAnalysisOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    project_id: int
    project_code: str | None = None
    project_name: str | None = None
    original_request: str | None = None
    analysis_version: int
    project_objective: str | None
    project_type: str | None
    timeline_value: str | None
    timeline_status: str
    budget_value: str | None
    budget_status: str
    required_pages: list[str] = Field(default_factory=list)
    user_roles: list[str] = Field(default_factory=list)
    design_preferences: list[str] = Field(default_factory=list)
    technical_requirements: list[str] = Field(default_factory=list)
    deliverables: list[str] = Field(default_factory=list)
    client_responsibilities: list[str] = Field(default_factory=list)
    freelancer_responsibilities: list[str] = Field(default_factory=list)
    acceptance_criteria: list[str] = Field(default_factory=list)
    constraints: list[str] = Field(default_factory=list)
    analysis_status: str
    analysis_language: str = "en"
    ai_provider: str | None
    model_name: str | None
    counts: ClassificationSummary
    requirements: list[RequirementOut] = Field(default_factory=list)
    ambiguities: list[AmbiguityOut] = Field(default_factory=list)
    missing_information: list[MissingInformationOut] = Field(default_factory=list)
    important_decisions: list[ImportantDecisionOut] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime

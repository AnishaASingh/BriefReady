from datetime import datetime
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field, field_validator

RiskSeverityType = Literal["low", "medium", "high", "critical"]
RiskStatusType = Literal["open", "mitigated", "accepted", "resolved"]
ElementStatusType = Literal["confirmed", "proposed", "needs_clarification"]


class BlueprintSection(BaseModel):
    label: str
    status: ElementStatusType = "proposed"


class BlueprintScreen(BaseModel):
    id: str
    name: str
    template: str  # home | listing | detail | auth | cart | checkout | booking | admin | dashboard | generic
    purpose: str
    functionality: list[str] = Field(default_factory=list)
    sections: list[BlueprintSection] = Field(default_factory=list)
    interactions: list[str] = Field(default_factory=list)
    related_requirement_ids: list[int] = Field(default_factory=list)
    evidence_or_reasoning: str
    unresolved_questions: list[str] = Field(default_factory=list)
    status: ElementStatusType = "proposed"


class BlueprintRole(BaseModel):
    name: str
    origin: Literal["explicitly_requested", "proposed"]
    description: str
    evidence_note: str | None = None


class FunctionalArea(BaseModel):
    name: str
    status: ElementStatusType = "proposed"
    requirement_ids: list[int] = Field(default_factory=list)
    requirement_titles: list[str] = Field(default_factory=list)
    note: str | None = None


class JourneyStep(BaseModel):
    step_number: int
    title: str
    explanation: str
    status: ElementStatusType = "proposed"
    related_requirement_ids: list[int] = Field(default_factory=list)
    unresolved_decision: str | None = None


class UserJourney(BaseModel):
    id: str
    name: str
    role: str
    status: ElementStatusType = "proposed"
    steps: list[JourneyStep] = Field(default_factory=list)


class ProjectBlueprintOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    project_id: int
    analysis_id: int | None
    version: int
    project_objective: str | None
    project_type: str | None
    screens: list[BlueprintScreen]
    roles: list[BlueprintRole]
    functional_areas: list[FunctionalArea]
    journeys: list[UserJourney]
    source_summary: str | None
    created_at: datetime
    updated_at: datetime


class RiskCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str = Field(..., min_length=2, max_length=255)
    category: str = Field(default="Scope", min_length=2, max_length=100)
    description: str = Field(..., min_length=2, max_length=3000)
    source_note: str | None = Field(default=None, max_length=1000)
    impact: int = Field(default=3, ge=1, le=5)
    uncertainty: int = Field(default=3, ge=1, le=5)
    dependency: int = Field(default=3, ge=1, le=5)
    mitigation: str | None = Field(default=None, max_length=2000)
    requirement_id: int | None = None

    @field_validator("title", "category", "description")
    @classmethod
    def strip_text(cls, v: str) -> str:
        return v.strip()


class RiskUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str | None = Field(default=None, min_length=2, max_length=255)
    category: str | None = Field(default=None, min_length=2, max_length=100)
    description: str | None = Field(default=None, min_length=2, max_length=3000)
    impact: int | None = Field(default=None, ge=1, le=5)
    uncertainty: int | None = Field(default=None, ge=1, le=5)
    dependency: int | None = Field(default=None, ge=1, le=5)
    mitigation: str | None = Field(default=None, max_length=2000)
    status: RiskStatusType | None = None


class RiskOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    project_id: int
    analysis_id: int | None
    requirement_id: int | None
    title: str
    category: str
    description: str
    source_note: str | None
    impact: int
    uncertainty: int
    dependency: int
    priority_score: int
    severity: RiskSeverityType
    mitigation: str | None
    status: RiskStatusType
    origin: str
    created_at: datetime
    updated_at: datetime


class UnderstandingSummaryCounts(BaseModel):
    total_screens: int = 0
    confirmed_screens: int = 0
    proposed_screens: int = 0
    clarification_screens: int = 0
    explicit_roles: int = 0
    proposed_roles: int = 0
    total_risks: int = 0
    critical_risks: int = 0
    high_risks: int = 0


class UnderstandingOverviewOut(BaseModel):
    project_id: int
    project_code: str
    project_name: str
    has_blueprint: bool
    has_analysis: bool
    analysis_version: int | None = None
    blueprint: ProjectBlueprintOut | None = None
    risks: list[RiskOut] = Field(default_factory=list)
    summary: UnderstandingSummaryCounts

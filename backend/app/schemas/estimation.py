from datetime import datetime
from decimal import Decimal
from pydantic import BaseModel, ConfigDict, Field


class EstimationItemOut(BaseModel):
    requirement_id: int | None = None
    title: str
    classification: str
    complexity: str
    base_hours: float
    hours_low: float
    hours_expected: float
    hours_high: float
    is_high_effort: bool
    basis: str


class EstimationModuleOut(BaseModel):
    module_name: str
    item_count: int
    complexity: str
    hours_low: float
    hours_expected: float
    hours_high: float
    cost_expected: float | None = None
    is_manually_adjusted: bool = False
    items: list[EstimationItemOut] = Field(default_factory=list)


class GenerateEstimationRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    currency: str = Field(default="USD", min_length=3, max_length=3)
    hourly_rate: Decimal | None = Field(default=None, ge=0, max_digits=12, decimal_places=2)
    hours_per_day: Decimal = Field(default=Decimal("6.00"), gt=0, le=16, decimal_places=2)
    contingency_percent: Decimal = Field(default=Decimal("20.00"), ge=0, le=100, decimal_places=2)


class ModuleAdjustment(BaseModel):
    model_config = ConfigDict(extra="forbid")

    module_name: str = Field(..., min_length=1, max_length=120)
    hours_expected: Decimal = Field(..., ge=0, le=5000)


class AdjustEstimationRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    currency: str | None = Field(default=None, min_length=3, max_length=3)
    hourly_rate: Decimal | None = Field(default=None, ge=0, max_digits=12, decimal_places=2)
    hours_per_day: Decimal | None = Field(default=None, gt=0, le=16, decimal_places=2)
    contingency_percent: Decimal | None = Field(default=None, ge=0, le=100, decimal_places=2)
    module_adjustments: list[ModuleAdjustment] = Field(default_factory=list)
    adjustment_note: str | None = Field(default=None, max_length=2000)


class EstimationSummaryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    project_id: int
    estimation_version: int
    currency: str
    total_hours_expected: Decimal
    duration_days_expected: int
    cost_expected: Decimal | None
    overall_complexity: str
    uncertainty_level: str
    is_manually_adjusted: bool
    created_at: datetime


class EstimationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    project_id: int
    analysis_id: int | None
    estimation_version: int
    currency: str
    hourly_rate: Decimal | None
    hours_per_day: Decimal
    contingency_percent: Decimal
    total_hours_low: Decimal
    total_hours_expected: Decimal
    total_hours_high: Decimal
    duration_days_low: int
    duration_days_expected: int
    duration_days_high: int
    cost_low: Decimal | None
    cost_expected: Decimal | None
    cost_high: Decimal | None
    overall_complexity: str
    uncertainty_level: str
    modules: list[EstimationModuleOut] = Field(default_factory=list)
    high_effort_items: list[EstimationItemOut] = Field(default_factory=list)
    assumptions: list[str] = Field(default_factory=list)
    unconfirmed_warnings: list[str] = Field(default_factory=list)
    methodology_note: str
    is_manually_adjusted: bool
    adjustment_note: str | None
    indicative_label: str = "Indicative estimate only — not a guaranteed quote or delivery commitment."
    created_at: datetime
    updated_at: datetime

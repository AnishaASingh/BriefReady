from datetime import date, datetime
from decimal import Decimal
from typing import Literal
from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

ALLOWED_PROJECT_STATUSES = Literal[
    "Intake Captured",
    "Awaiting Client Review",
    "Brief Proposed",
    "Brief Approved",
    "Changes Requested",
    "In Progress",
    "Completed",
    "Archived",
]

ALLOWED_CURRENCIES = {"USD", "EUR", "GBP", "INR", "CAD", "AUD"}


class ClientSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    client_name: str
    client_email: EmailStr | None = None
    client_phone: str | None = None


class ProjectCreate(BaseModel):
    project_name: str = Field(..., min_length=2, max_length=200)
    client_name: str = Field(..., min_length=1, max_length=150)
    client_email: EmailStr | None = None
    client_phone: str | None = Field(default=None, max_length=32)
    category: str = Field(default="Web Application", min_length=2, max_length=100)
    original_request: str = Field(..., min_length=20, max_length=20000)
    deadline: date | None = None
    estimated_budget: Decimal | None = Field(default=None, ge=0, max_digits=12, decimal_places=2)
    currency: str = Field(default="USD", min_length=3, max_length=3)
    additional_notes: str | None = Field(default=None, max_length=5000)

    @field_validator("project_name", "client_name", "category", "original_request")
    @classmethod
    def strip_text(cls, v: str) -> str:
        return v.strip()

    @field_validator("currency")
    @classmethod
    def validate_currency(cls, v: str) -> str:
        code = v.strip().upper()
        if code not in ALLOWED_CURRENCIES:
            raise ValueError(f"Currency must be one of: {', '.join(sorted(ALLOWED_CURRENCIES))}.")
        return code


class ProjectUpdate(BaseModel):
    """
    Ordinary project update schema.
    Intentionally excludes `original_request` so raw client source text remains immutable.
    """

    model_config = ConfigDict(extra="forbid")

    project_name: str | None = Field(default=None, min_length=2, max_length=200)
    client_name: str | None = Field(default=None, min_length=1, max_length=150)
    client_email: EmailStr | None = None
    client_phone: str | None = Field(default=None, max_length=32)
    category: str | None = Field(default=None, min_length=2, max_length=100)
    deadline: date | None = None
    estimated_budget: Decimal | None = Field(default=None, ge=0, max_digits=12, decimal_places=2)
    currency: str | None = Field(default=None, min_length=3, max_length=3)
    additional_notes: str | None = Field(default=None, max_length=5000)
    status: ALLOWED_PROJECT_STATUSES | None = None

    @field_validator("currency")
    @classmethod
    def validate_currency(cls, v: str | None) -> str | None:
        if v is None:
            return None
        code = v.strip().upper()
        if code not in ALLOWED_CURRENCIES:
            raise ValueError(f"Currency must be one of: {', '.join(sorted(ALLOWED_CURRENCIES))}.")
        return code


class ProjectOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    project_code: str
    user_id: int
    client_id: int | None
    client: ClientSummary | None = None
    project_name: str
    category: str
    original_request: str
    deadline: date | None
    estimated_budget: Decimal | None
    currency: str
    additional_notes: str | None
    status: str
    created_at: datetime
    updated_at: datetime

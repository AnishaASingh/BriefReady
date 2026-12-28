from datetime import datetime
from decimal import Decimal
from sqlalchemy import (
    Boolean,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    JSON,
    Numeric,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.database.base import Base


class ProjectEstimation(Base):
    __tablename__ = "project_estimations"
    __table_args__ = (
        UniqueConstraint("project_id", "estimation_version", name="uq_estimation_project_version"),
        Index("ix_project_estimations_project_version", "project_id", "estimation_version"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    project_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("projects.id", ondelete="CASCADE"), index=True, nullable=False
    )
    analysis_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("requirement_analyses.id", ondelete="SET NULL"), nullable=True
    )
    created_by_user_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    estimation_version: Mapped[int] = mapped_column(Integer, nullable=False)
    currency: Mapped[str] = mapped_column(String(3), nullable=False, default="USD")
    hourly_rate: Mapped[Decimal | None] = mapped_column(Numeric(12, 2), nullable=True)
    hours_per_day: Mapped[Decimal] = mapped_column(Numeric(4, 2), nullable=False, default=Decimal("6.00"))
    contingency_percent: Mapped[Decimal] = mapped_column(Numeric(5, 2), nullable=False, default=Decimal("20.00"))

    total_hours_low: Mapped[Decimal] = mapped_column(Numeric(8, 2), nullable=False)
    total_hours_expected: Mapped[Decimal] = mapped_column(Numeric(8, 2), nullable=False)
    total_hours_high: Mapped[Decimal] = mapped_column(Numeric(8, 2), nullable=False)

    duration_days_low: Mapped[int] = mapped_column(Integer, nullable=False)
    duration_days_expected: Mapped[int] = mapped_column(Integer, nullable=False)
    duration_days_high: Mapped[int] = mapped_column(Integer, nullable=False)

    cost_low: Mapped[Decimal | None] = mapped_column(Numeric(12, 2), nullable=True)
    cost_expected: Mapped[Decimal | None] = mapped_column(Numeric(12, 2), nullable=True)
    cost_high: Mapped[Decimal | None] = mapped_column(Numeric(12, 2), nullable=True)

    overall_complexity: Mapped[str] = mapped_column(String(32), nullable=False, default="Moderate")
    uncertainty_level: Mapped[str] = mapped_column(String(32), nullable=False, default="Moderate")

    modules_json: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    high_effort_items_json: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    assumptions_json: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    unconfirmed_warnings_json: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    methodology_note: Mapped[str] = mapped_column(Text, nullable=False)

    is_manually_adjusted: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    adjustment_note: Mapped[str | None] = mapped_column(Text, nullable=True)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )

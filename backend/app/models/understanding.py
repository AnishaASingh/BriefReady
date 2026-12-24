from datetime import datetime
from sqlalchemy import (
    DateTime,
    ForeignKey,
    Index,
    Integer,
    JSON,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base


class ProjectBlueprint(Base):
    """
    Versioned Project Understanding snapshot generated from actual project,
    requirement analysis, and validated scope records.
    All screens, journeys, and unstated roles remain clearly labeled as Proposed.
    """

    __tablename__ = "project_blueprints"
    __table_args__ = (
        UniqueConstraint("project_id", "version", name="uq_blueprint_project_version"),
        Index("ix_blueprints_project_version", "project_id", "version"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    project_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("projects.id", ondelete="CASCADE"), index=True, nullable=False
    )
    analysis_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("requirement_analyses.id", ondelete="SET NULL"), nullable=True
    )
    version: Mapped[int] = mapped_column(Integer, nullable=False)
    project_objective: Mapped[str | None] = mapped_column(Text, nullable=True)
    project_type: Mapped[str | None] = mapped_column(String(150), nullable=True)
    screens_json: Mapped[list] = mapped_column(JSON, nullable=False)
    roles_json: Mapped[list] = mapped_column(JSON, nullable=False)
    functional_areas_json: Mapped[list] = mapped_column(JSON, nullable=False)
    journeys_json: Mapped[list] = mapped_column(JSON, nullable=False)
    source_summary: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )

    project = relationship("Project")


class ProjectRisk(Base):
    """
    Transparent, editable risk record using the prioritisation heuristic:
      priority_score = impact * uncertainty * dependency  (each 1..5, max 125)
    NOT a statistical probability of project failure.
    """

    __tablename__ = "project_risks"
    __table_args__ = (
        Index("ix_project_risks_project_score", "project_id", "priority_score"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    project_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("projects.id", ondelete="CASCADE"), index=True, nullable=False
    )
    analysis_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("requirement_analyses.id", ondelete="SET NULL"), nullable=True
    )
    requirement_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("requirements.id", ondelete="SET NULL"), nullable=True
    )
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    category: Mapped[str] = mapped_column(String(100), nullable=False, default="Scope")
    description: Mapped[str] = mapped_column(Text, nullable=False)
    source_note: Mapped[str | None] = mapped_column(Text, nullable=True)

    impact: Mapped[int] = mapped_column(Integer, nullable=False, default=3)
    uncertainty: Mapped[int] = mapped_column(Integer, nullable=False, default=3)
    dependency: Mapped[int] = mapped_column(Integer, nullable=False, default=3)
    priority_score: Mapped[int] = mapped_column(Integer, nullable=False, default=27)
    # low | medium | high | critical
    severity: Mapped[str] = mapped_column(String(20), nullable=False, default="medium")

    mitigation: Mapped[str | None] = mapped_column(Text, nullable=True)
    # open | mitigated | accepted | resolved
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="open")
    # derived | freelancer
    origin: Mapped[str] = mapped_column(String(32), nullable=False, default="derived")
    source_key: Mapped[str | None] = mapped_column(String(120), nullable=True)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )

    project = relationship("Project")

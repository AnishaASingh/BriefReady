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


class RequirementAnalysis(Base):
    __tablename__ = "requirement_analyses"
    __table_args__ = (
        UniqueConstraint("project_id", "analysis_version", name="uq_analysis_project_version"),
        Index("ix_req_analyses_project_version", "project_id", "analysis_version"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    project_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("projects.id", ondelete="CASCADE"), index=True, nullable=False
    )
    analysis_version: Mapped[int] = mapped_column(Integer, nullable=False)
    project_objective: Mapped[str | None] = mapped_column(Text, nullable=True)
    project_type: Mapped[str | None] = mapped_column(String(150), nullable=True)

    # Explicit timeline & budget (never invented — null when missing)
    timeline_value: Mapped[str | None] = mapped_column(String(255), nullable=True)
    timeline_status: Mapped[str] = mapped_column(String(32), nullable=False, default="missing")
    budget_value: Mapped[str | None] = mapped_column(String(255), nullable=True)
    budget_status: Mapped[str] = mapped_column(String(32), nullable=False, default="missing")

    # Structured supplementary extracted lists (MySQL 8.0 JSON columns)
    required_pages_json: Mapped[list | None] = mapped_column(JSON, nullable=True)
    user_roles_json: Mapped[list | None] = mapped_column(JSON, nullable=True)
    design_preferences_json: Mapped[list | None] = mapped_column(JSON, nullable=True)
    technical_requirements_json: Mapped[list | None] = mapped_column(JSON, nullable=True)
    deliverables_json: Mapped[list | None] = mapped_column(JSON, nullable=True)
    client_responsibilities_json: Mapped[list | None] = mapped_column(JSON, nullable=True)
    freelancer_responsibilities_json: Mapped[list | None] = mapped_column(JSON, nullable=True)
    acceptance_criteria_json: Mapped[list | None] = mapped_column(JSON, nullable=True)
    constraints_json: Mapped[list | None] = mapped_column(JSON, nullable=True)

    analysis_status: Mapped[str] = mapped_column(
        String(32), nullable=False, default="completed", index=True
    )
    analysis_language: Mapped[str] = mapped_column(
        String(16), nullable=False, default="en"
    )
    ai_provider: Mapped[str | None] = mapped_column(String(64), nullable=True)
    model_name: Mapped[str | None] = mapped_column(String(120), nullable=True)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )

    project = relationship("Project", back_populates="analyses")
    requirements = relationship(
        "Requirement", back_populates="analysis", cascade="all, delete-orphan"
    )
    ambiguities = relationship(
        "Ambiguity", back_populates="analysis", cascade="all, delete-orphan"
    )
    missing_information = relationship(
        "MissingInformation", back_populates="analysis", cascade="all, delete-orphan"
    )
    important_decisions = relationship(
        "ImportantDecision", back_populates="analysis", cascade="all, delete-orphan"
    )


class Requirement(Base):
    __tablename__ = "requirements"
    __table_args__ = (Index("ix_requirements_analysis_class", "analysis_id", "classification"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    analysis_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("requirement_analyses.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    category: Mapped[str] = mapped_column(String(100), nullable=False, default="Functional")
    classification: Mapped[str] = mapped_column(
        String(32), nullable=False, default="review", index=True
    )  # confirmed | unclear | missing | review
    source_phrase: Mapped[str | None] = mapped_column(Text, nullable=True)
    reason: Mapped[str] = mapped_column(Text, nullable=False)
    review_status: Mapped[str] = mapped_column(
        String(32), nullable=False, default="pending_review"
    )  # pending_review | approved | needs_clarification | rejected
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )

    analysis = relationship("RequirementAnalysis", back_populates="requirements")
    ambiguities = relationship("Ambiguity", back_populates="requirement")


class Ambiguity(Base):
    __tablename__ = "ambiguities"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    analysis_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("requirement_analyses.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    requirement_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("requirements.id", ondelete="SET NULL"), nullable=True
    )
    original_phrase: Mapped[str] = mapped_column(String(500), nullable=False)
    context: Mapped[str | None] = mapped_column(Text, nullable=True)
    explanation: Mapped[str] = mapped_column(Text, nullable=False)
    clarification_needed: Mapped[str] = mapped_column(Text, nullable=False)
    priority: Mapped[str] = mapped_column(
        String(32), nullable=False, default="important"
    )  # critical | important | optional
    status: Mapped[str] = mapped_column(
        String(32), nullable=False, default="open"
    )  # open | resolved | dismissed
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    analysis = relationship("RequirementAnalysis", back_populates="ambiguities")
    requirement = relationship("Requirement", back_populates="ambiguities")


class MissingInformation(Base):
    __tablename__ = "missing_information"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    analysis_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("requirement_analyses.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    category: Mapped[str] = mapped_column(String(100), nullable=False, default="Planning")
    priority: Mapped[str] = mapped_column(
        String(32), nullable=False, default="important"
    )  # critical | important | optional
    suggested_question: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(
        String(32), nullable=False, default="open"
    )  # open | answered | deferred
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    analysis = relationship("RequirementAnalysis", back_populates="missing_information")


class ImportantDecision(Base):
    __tablename__ = "important_decisions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    analysis_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("requirement_analyses.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    reason: Mapped[str] = mapped_column(Text, nullable=False)
    priority: Mapped[str] = mapped_column(
        String(32), nullable=False, default="critical"
    )  # critical | important | optional
    status: Mapped[str] = mapped_column(
        String(32), nullable=False, default="pending"
    )  # pending | resolved
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    analysis = relationship("RequirementAnalysis", back_populates="important_decisions")

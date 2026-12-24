from datetime import datetime
from sqlalchemy import DateTime, ForeignKey, Index, Integer, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base


class ScopeItem(Base):
    """
    Represents an explicit scope boundary item for a project.
    Boundaries:
      - confirmed_scope
      - unclear_scope
      - proposed_assumption
      - explicitly_excluded
    Missing information is NOT automatically converted to explicitly_excluded.
    """

    __tablename__ = "scope_items"
    __table_args__ = (
        Index("ix_scope_items_project_boundary", "project_id", "boundary"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    project_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("projects.id", ondelete="CASCADE"), index=True, nullable=False
    )
    analysis_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("requirement_analyses.id", ondelete="SET NULL"), index=True, nullable=True
    )
    requirement_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("requirements.id", ondelete="SET NULL"), index=True, nullable=True
    )
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    boundary: Mapped[str] = mapped_column(String(40), nullable=False, index=True)
    category: Mapped[str] = mapped_column(String(100), nullable=False, default="General")
    source_phrase: Mapped[str | None] = mapped_column(Text, nullable=True)
    # client_request | ai_suggestion | freelancer
    origin: Mapped[str] = mapped_column(String(40), nullable=False, default="freelancer")
    # pending_review | accepted_working | edited | rejected | needs_clarification
    status: Mapped[str] = mapped_column(String(40), nullable=False, default="pending_review")
    # evidence_verified | evidence_unavailable | needs_human_review
    evidence_status: Mapped[str] = mapped_column(
        String(40), nullable=False, default="evidence_unavailable"
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )

    project = relationship("Project")
    requirement = relationship("Requirement")


class RequirementReview(Base):
    """
    Immutable audit snapshot of a freelancer's validation decision on an extracted requirement.
    Always captures the original AI interpretation before edits are applied.
    Freelancer acceptance is NEVER treated as client approval.
    """

    __tablename__ = "requirement_reviews"
    __table_args__ = (
        Index("ix_req_reviews_project_req", "project_id", "requirement_id"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    project_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("projects.id", ondelete="CASCADE"), index=True, nullable=False
    )
    requirement_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("requirements.id", ondelete="CASCADE"), index=True, nullable=False
    )
    reviewer_user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )

    original_ai_title: Mapped[str] = mapped_column(String(255), nullable=False)
    original_ai_description: Mapped[str] = mapped_column(Text, nullable=False)
    original_ai_classification: Mapped[str] = mapped_column(String(32), nullable=False)
    original_ai_reason: Mapped[str] = mapped_column(Text, nullable=False)

    # pending_review | accepted_by_freelancer | edited_by_freelancer | rejected_by_freelancer | needs_clarification
    review_decision: Mapped[str] = mapped_column(String(40), nullable=False)
    # evidence_verified | evidence_unavailable | needs_human_review | reviewed_by_freelancer
    evidence_status: Mapped[str] = mapped_column(String(40), nullable=False)
    reviewer_note: Mapped[str | None] = mapped_column(Text, nullable=True)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )


class ScopeAuditHistory(Base):
    """Chronological audit trail for validation reviews, scope boundary changes, and assumptions."""

    __tablename__ = "scope_audit_history"
    __table_args__ = (
        Index("ix_scope_audit_project_created", "project_id", "created_at"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    project_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("projects.id", ondelete="CASCADE"), index=True, nullable=False
    )
    actor_user_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    entity_type: Mapped[str] = mapped_column(String(40), nullable=False)
    entity_id: Mapped[int] = mapped_column(Integer, nullable=False)
    action: Mapped[str] = mapped_column(String(60), nullable=False)
    summary: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

from datetime import datetime
from sqlalchemy import (
    Boolean,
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


class ClientResponseReconciliation(Base):
    """
    Separate freelancer reconciliation record for each ClientReviewResponse.
    Preserves both the client's original answer and the freelancer's decision without
    silently overwriting requirements or approved scope.
    """

    __tablename__ = "client_response_reconciliations"
    __table_args__ = (
        UniqueConstraint("response_id", name="uq_reconciliation_response"),
        Index("ix_reconciliation_project", "project_id"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    project_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("projects.id", ondelete="CASCADE"), nullable=False
    )
    response_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("client_review_responses.id", ondelete="CASCADE"), nullable=False
    )
    decision_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("client_review_decisions.id", ondelete="CASCADE"), nullable=False
    )
    reconciled_by_user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    # include_in_brief | request_clarification | keep_unresolved | reject
    decision: Mapped[str] = mapped_column(String(32), nullable=False)
    rationale: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )


class ProjectBrief(Base):
    """
    Versioned Project Brief document containing structured sections A–K.
    Once `approved`, this exact version is locked and immutable.
    Not automatically a legal contract.
    """

    __tablename__ = "project_briefs"
    __table_args__ = (
        UniqueConstraint("project_id", "brief_version", name="uq_project_brief_proj_ver"),
        Index("ix_project_briefs_proj_status", "project_id", "status"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    project_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("projects.id", ondelete="CASCADE"), index=True, nullable=False
    )
    analysis_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("requirement_analyses.id", ondelete="SET NULL"), nullable=True
    )
    blueprint_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("project_blueprints.id", ondelete="SET NULL"), nullable=True
    )
    review_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("client_reviews.id", ondelete="SET NULL"), nullable=True
    )
    created_by_user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    brief_version: Mapped[int] = mapped_column(Integer, nullable=False)
    title: Mapped[str] = mapped_column(String(220), nullable=False)
    # draft | proposed | approved | changes_requested | superseded | revoked
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="draft", index=True)
    sections_json: Mapped[dict] = mapped_column(JSON, nullable=False)

    token_hash: Mapped[str | None] = mapped_column(
        String(64), unique=True, index=True, nullable=True
    )
    expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    is_revoked: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)

    approver_name: Mapped[str | None] = mapped_column(String(150), nullable=True)
    approval_note: Mapped[str | None] = mapped_column(Text, nullable=True)
    change_request_comment: Mapped[str | None] = mapped_column(Text, nullable=True)

    published_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    approved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )

    project = relationship("Project")
    audit_events = relationship(
        "ProjectBriefAudit",
        back_populates="brief",
        cascade="all, delete-orphan",
        order_by="ProjectBriefAudit.created_at.desc()",
    )


class ProjectBriefAudit(Base):
    """Chronological audit trail for brief edits, publishing, revocations, and client sign-offs."""

    __tablename__ = "project_brief_audit"
    __table_args__ = (
        Index("ix_project_brief_audit_brief_created", "brief_id", "created_at"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    brief_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("project_briefs.id", ondelete="CASCADE"), index=True, nullable=False
    )
    action: Mapped[str] = mapped_column(String(60), nullable=False)
    actor_type: Mapped[str] = mapped_column(String(20), nullable=False)
    metadata_json: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    brief = relationship("ProjectBrief", back_populates="audit_events")

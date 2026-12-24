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


class ClientReview(Base):
    """
    Consolidated client review session for a project.
    Only the SHA-256 hash of the public access token is stored (never raw tokens).
    """

    __tablename__ = "client_reviews"
    __table_args__ = (
        UniqueConstraint("project_id", "review_version", name="uq_client_review_proj_ver"),
        Index("ix_client_reviews_project_status", "project_id", "status"),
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
    created_by_user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    review_version: Mapped[int] = mapped_column(Integer, nullable=False)
    title: Mapped[str] = mapped_column(
        String(200), nullable=False, default="Project Clarification Review"
    )
    intro_message: Mapped[str | None] = mapped_column(Text, nullable=True)

    token_hash: Mapped[str | None] = mapped_column(
        String(64), unique=True, index=True, nullable=True
    )
    expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    is_revoked: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    # draft | published | submitted | expired | revoked
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="draft", index=True)

    published_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    submitted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )

    project = relationship("Project")
    decisions = relationship(
        "ClientReviewDecision",
        back_populates="review",
        cascade="all, delete-orphan",
        order_by="ClientReviewDecision.display_order",
    )
    audit_events = relationship(
        "ClientReviewAudit",
        back_populates="review",
        cascade="all, delete-orphan",
        order_by="ClientReviewAudit.created_at.desc()",
    )


class ClientReviewDecision(Base):
    """
    A single plain-language question presented inside a consolidated ClientReview.
    `public_key` is exposed on public endpoints so internal integer IDs never leak.
    """

    __tablename__ = "client_review_decisions"
    __table_args__ = (
        Index("ix_review_decisions_review_cat", "review_id", "category"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    review_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("client_reviews.id", ondelete="CASCADE"), index=True, nullable=False
    )
    public_key: Mapped[str] = mapped_column(String(36), unique=True, index=True, nullable=False)
    # important_decision | recommended_default | optional_preference
    category: Mapped[str] = mapped_column(String(40), nullable=False, default="important_decision")
    question: Mapped[str] = mapped_column(Text, nullable=False)
    plain_explanation: Mapped[str] = mapped_column(Text, nullable=False)
    why_it_matters: Mapped[str] = mapped_column(Text, nullable=False)
    options_json: Mapped[list | None] = mapped_column(JSON, nullable=True)
    recommended_option: Mapped[str | None] = mapped_column(String(255), nullable=True)
    recommendation_explanation: Mapped[str | None] = mapped_column(Text, nullable=True)

    # Traceability back to source project record (internal only — never sent to public API)
    source_type: Mapped[str | None] = mapped_column(String(40), nullable=True)
    source_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    source_key: Mapped[str | None] = mapped_column(String(120), nullable=True, index=True)
    is_freelancer_edited: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)

    # critical | important | optional
    priority: Mapped[str] = mapped_column(String(20), nullable=False, default="important")
    is_required: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    display_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )

    review = relationship("ClientReview", back_populates="decisions")
    response = relationship(
        "ClientReviewResponse",
        back_populates="decision",
        uselist=False,
        cascade="all, delete-orphan",
    )


class ClientReviewResponse(Base):
    """
    Client response to one decision. Never silently mutates requirements or approved scope.
    """

    __tablename__ = "client_review_responses"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    decision_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("client_review_decisions.id", ondelete="CASCADE"),
        unique=True,
        index=True,
        nullable=False,
    )
    # accepted | changed | deferred
    response_type: Mapped[str] = mapped_column(String(24), nullable=False)
    selected_option: Mapped[str | None] = mapped_column(String(255), nullable=True)
    custom_response: Mapped[str | None] = mapped_column(Text, nullable=True)
    client_comment: Mapped[str | None] = mapped_column(Text, nullable=True)
    responded_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )

    decision = relationship("ClientReviewDecision", back_populates="response")


class ClientReviewAudit(Base):
    """Audit log of freelancer and client actions on a review."""

    __tablename__ = "client_review_audit"
    __table_args__ = (
        Index("ix_client_review_audit_review_created", "review_id", "created_at"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    review_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("client_reviews.id", ondelete="CASCADE"), index=True, nullable=False
    )
    action: Mapped[str] = mapped_column(String(60), nullable=False)
    # freelancer | client
    actor_type: Mapped[str] = mapped_column(String(20), nullable=False)
    metadata_json: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    review = relationship("ClientReview", back_populates="audit_events")

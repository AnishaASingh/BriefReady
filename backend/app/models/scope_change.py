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
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base


class ScopeChangeRequest(Base):
    """
    A client scope change request compared against the latest approved ProjectBrief baseline.
    `original_request` is immutable once submitted.
    """

    __tablename__ = "scope_change_requests"
    __table_args__ = (
        Index("ix_scope_change_proj_status", "project_id", "status"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    project_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("projects.id", ondelete="CASCADE"), index=True, nullable=False
    )
    baseline_brief_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("project_briefs.id", ondelete="SET NULL"), nullable=True
    )
    baseline_brief_version: Mapped[int | None] = mapped_column(Integer, nullable=True)
    resulting_brief_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("project_briefs.id", ondelete="SET NULL"), nullable=True
    )
    linked_review_response_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("client_review_responses.id", ondelete="SET NULL"), nullable=True
    )
    created_by_user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    change_code: Mapped[str] = mapped_column(String(32), unique=True, index=True, nullable=False)
    title: Mapped[str] = mapped_column(String(220), nullable=False)
    original_request: Mapped[str] = mapped_column(Text, nullable=False)

    # draft | analyzed | reviewed | estimated | published | approved | partially_approved | rejected | clarification_requested | revoked | expired
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="draft", index=True)

    token_hash: Mapped[str | None] = mapped_column(
        String(64), unique=True, index=True, nullable=True
    )
    expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    is_revoked: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)

    client_approver_name: Mapped[str | None] = mapped_column(String(150), nullable=True)
    client_decision_note: Mapped[str | None] = mapped_column(Text, nullable=True)

    published_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    decided_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )

    project = relationship("Project")
    items = relationship(
        "ScopeChangeItem",
        back_populates="change_request",
        cascade="all, delete-orphan",
        order_by="ScopeChangeItem.id",
    )
    impacts = relationship(
        "ScopeChangeImpact",
        back_populates="change_request",
        cascade="all, delete-orphan",
        order_by="ScopeChangeImpact.id",
    )
    estimate = relationship(
        "ScopeChangeEstimate",
        back_populates="change_request",
        uselist=False,
        cascade="all, delete-orphan",
    )
    audit_events = relationship(
        "ScopeChangeAudit",
        back_populates="change_request",
        cascade="all, delete-orphan",
        order_by="ScopeChangeAudit.created_at.desc()",
    )


class ScopeChangeItem(Base):
    """Individual detected or manually entered change item within a ScopeChangeRequest."""

    __tablename__ = "scope_change_items"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    change_request_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("scope_change_requests.id", ondelete="CASCADE"), index=True, nullable=False
    )
    public_key: Mapped[str] = mapped_column(String(36), unique=True, index=True, nullable=False)
    original_requirement: Mapped[str | None] = mapped_column(Text, nullable=True)
    requested_requirement: Mapped[str] = mapped_column(Text, nullable=False)
    # added | modified | removed | clarification | unclear
    detected_classification: Mapped[str] = mapped_column(String(32), nullable=False)
    final_classification: Mapped[str] = mapped_column(String(32), nullable=False)
    explanation: Mapped[str] = mapped_column(Text, nullable=False)
    source_text: Mapped[str | None] = mapped_column(Text, nullable=True)
    confidence_note: Mapped[str | None] = mapped_column(Text, nullable=True)
    linked_brief_section: Mapped[str | None] = mapped_column(String(100), nullable=True)
    linked_requirement_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    group_label: Mapped[str | None] = mapped_column(String(100), nullable=True)

    # pending | accepted_for_estimation | rejected | needs_clarification | no_scope_impact
    freelancer_decision: Mapped[str] = mapped_column(String(32), nullable=False, default="pending")
    freelancer_note: Mapped[str | None] = mapped_column(Text, nullable=True)
    # pending | approved | rejected | clarification_requested
    client_item_decision: Mapped[str] = mapped_column(String(32), nullable=False, default="pending")

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )

    change_request = relationship("ScopeChangeRequest", back_populates="items")


class ScopeChangeImpact(Base):
    """Specific impact linked to an actual project requirement, screen, risk, or brief section."""

    __tablename__ = "scope_change_impacts"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    change_request_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("scope_change_requests.id", ondelete="CASCADE"), index=True, nullable=False
    )
    change_item_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("scope_change_items.id", ondelete="SET NULL"), nullable=True
    )
    area: Mapped[str] = mapped_column(String(50), nullable=False)
    linked_entity: Mapped[str | None] = mapped_column(String(200), nullable=True)
    explanation: Mapped[str] = mapped_column(Text, nullable=False)
    severity: Mapped[str] = mapped_column(String(20), nullable=False, default="medium")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )

    change_request = relationship("ScopeChangeRequest", back_populates="impacts")


class ScopeChangeEstimate(Base):
    """Freelancer-entered commercial and timeline estimate. Never invented automatically."""

    __tablename__ = "scope_change_estimates"
    __table_args__ = (UniqueConstraint("change_request_id", name="uq_sc_estimate_request"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    change_request_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("scope_change_requests.id", ondelete="CASCADE"), index=True, nullable=False
    )
    # time_only | fixed_cost | time_and_cost | no_additional_charge
    estimate_type: Mapped[str] = mapped_column(String(32), nullable=False, default="time_only")
    currency: Mapped[str | None] = mapped_column(String(3), nullable=True)
    additional_hours: Mapped[Decimal | None] = mapped_column(Numeric(8, 2), nullable=True)
    hourly_rate: Mapped[Decimal | None] = mapped_column(Numeric(12, 2), nullable=True)
    fixed_cost: Mapped[Decimal | None] = mapped_column(Numeric(12, 2), nullable=True)
    labour_estimate: Mapped[Decimal | None] = mapped_column(Numeric(12, 2), nullable=True)
    total_estimate: Mapped[Decimal | None] = mapped_column(Numeric(12, 2), nullable=True)
    additional_days: Mapped[int | None] = mapped_column(Integer, nullable=True)
    assumptions_note: Mapped[str | None] = mapped_column(Text, nullable=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )

    change_request = relationship("ScopeChangeRequest", back_populates="estimate")


class ScopeChangeAudit(Base):
    """Chronological audit log for scope change lifecycle events."""

    __tablename__ = "scope_change_audit"
    __table_args__ = (Index("ix_sc_audit_req_created", "change_request_id", "created_at"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    change_request_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("scope_change_requests.id", ondelete="CASCADE"), index=True, nullable=False
    )
    action: Mapped[str] = mapped_column(String(60), nullable=False)
    actor_type: Mapped[str] = mapped_column(String(20), nullable=False)
    metadata_json: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    change_request = relationship("ScopeChangeRequest", back_populates="audit_events")

"""Add scope change management tables

Revision ID: 0007_scope_change_management
Revises: 0006_project_brief_approval
Create Date: 2026-12-22 21:49:00
"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = "0007_scope_change_management"
down_revision: Union[str, None] = "0006_project_brief_approval"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "scope_change_requests",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("project_id", sa.Integer(), nullable=False),
        sa.Column("baseline_brief_id", sa.Integer(), nullable=True),
        sa.Column("baseline_brief_version", sa.Integer(), nullable=True),
        sa.Column("resulting_brief_id", sa.Integer(), nullable=True),
        sa.Column("linked_review_response_id", sa.Integer(), nullable=True),
        sa.Column("created_by_user_id", sa.Integer(), nullable=False),
        sa.Column("change_code", sa.String(length=32), nullable=False),
        sa.Column("title", sa.String(length=220), nullable=False),
        sa.Column("original_request", sa.Text(), nullable=False),
        sa.Column("status", sa.String(length=32), nullable=False, server_default="draft"),
        sa.Column("token_hash", sa.String(length=64), nullable=True),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("is_revoked", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("client_approver_name", sa.String(length=150), nullable=True),
        sa.Column("client_decision_note", sa.Text(), nullable=True),
        sa.Column("published_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("decided_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["baseline_brief_id"], ["project_briefs.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["created_by_user_id"], ["users.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["linked_review_response_id"], ["client_review_responses.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["project_id"], ["projects.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["resulting_brief_id"], ["project_briefs.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_scope_change_requests_project_id", "scope_change_requests", ["project_id"], unique=False)
    op.create_index("ix_scope_change_requests_change_code", "scope_change_requests", ["change_code"], unique=True)
    op.create_index("ix_scope_change_requests_status", "scope_change_requests", ["status"], unique=False)
    op.create_index("ix_scope_change_requests_token_hash", "scope_change_requests", ["token_hash"], unique=True)
    op.create_index("ix_scope_change_proj_status", "scope_change_requests", ["project_id", "status"], unique=False)

    op.create_table(
        "scope_change_items",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("change_request_id", sa.Integer(), nullable=False),
        sa.Column("public_key", sa.String(length=36), nullable=False),
        sa.Column("original_requirement", sa.Text(), nullable=True),
        sa.Column("requested_requirement", sa.Text(), nullable=False),
        sa.Column("detected_classification", sa.String(length=32), nullable=False),
        sa.Column("final_classification", sa.String(length=32), nullable=False),
        sa.Column("explanation", sa.Text(), nullable=False),
        sa.Column("source_text", sa.Text(), nullable=True),
        sa.Column("confidence_note", sa.Text(), nullable=True),
        sa.Column("linked_brief_section", sa.String(length=100), nullable=True),
        sa.Column("linked_requirement_id", sa.Integer(), nullable=True),
        sa.Column("group_label", sa.String(length=100), nullable=True),
        sa.Column("freelancer_decision", sa.String(length=32), nullable=False, server_default="pending"),
        sa.Column("freelancer_note", sa.Text(), nullable=True),
        sa.Column("client_item_decision", sa.String(length=32), nullable=False, server_default="pending"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["change_request_id"], ["scope_change_requests.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_scope_change_items_change_request_id", "scope_change_items", ["change_request_id"], unique=False)
    op.create_index("ix_scope_change_items_public_key", "scope_change_items", ["public_key"], unique=True)

    op.create_table(
        "scope_change_impacts",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("change_request_id", sa.Integer(), nullable=False),
        sa.Column("change_item_id", sa.Integer(), nullable=True),
        sa.Column("area", sa.String(length=50), nullable=False),
        sa.Column("linked_entity", sa.String(length=200), nullable=True),
        sa.Column("explanation", sa.Text(), nullable=False),
        sa.Column("severity", sa.String(length=20), nullable=False, server_default="medium"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["change_item_id"], ["scope_change_items.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["change_request_id"], ["scope_change_requests.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_scope_change_impacts_change_request_id", "scope_change_impacts", ["change_request_id"], unique=False)

    op.create_table(
        "scope_change_estimates",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("change_request_id", sa.Integer(), nullable=False),
        sa.Column("estimate_type", sa.String(length=32), nullable=False, server_default="time_only"),
        sa.Column("currency", sa.String(length=3), nullable=True),
        sa.Column("additional_hours", sa.Numeric(precision=8, scale=2), nullable=True),
        sa.Column("hourly_rate", sa.Numeric(precision=12, scale=2), nullable=True),
        sa.Column("fixed_cost", sa.Numeric(precision=12, scale=2), nullable=True),
        sa.Column("labour_estimate", sa.Numeric(precision=12, scale=2), nullable=True),
        sa.Column("total_estimate", sa.Numeric(precision=12, scale=2), nullable=True),
        sa.Column("additional_days", sa.Integer(), nullable=True),
        sa.Column("assumptions_note", sa.Text(), nullable=True),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["change_request_id"], ["scope_change_requests.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("change_request_id", name="uq_sc_estimate_request"),
    )
    op.create_index("ix_scope_change_estimates_change_request_id", "scope_change_estimates", ["change_request_id"], unique=True)

    op.create_table(
        "scope_change_audit",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("change_request_id", sa.Integer(), nullable=False),
        sa.Column("action", sa.String(length=60), nullable=False),
        sa.Column("actor_type", sa.String(length=20), nullable=False),
        sa.Column("metadata_json", sa.JSON(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["change_request_id"], ["scope_change_requests.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_scope_change_audit_change_request_id", "scope_change_audit", ["change_request_id"], unique=False)
    op.create_index("ix_sc_audit_req_created", "scope_change_audit", ["change_request_id", "created_at"], unique=False)


def downgrade() -> None:
    op.drop_table("scope_change_audit")
    op.drop_table("scope_change_estimates")
    op.drop_table("scope_change_impacts")
    op.drop_table("scope_change_items")
    op.drop_table("scope_change_requests")

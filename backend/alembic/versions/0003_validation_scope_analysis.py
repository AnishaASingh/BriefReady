"""Add validation, scope boundary, and audit tables

Revision ID: 0003_validation_scope_analysis
Revises: 0002_requirement_intelligence
Create Date: 2026-12-22 21:18:00
"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = "0003_validation_scope_analysis"
down_revision: Union[str, None] = "0002_requirement_intelligence"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "scope_items",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("project_id", sa.Integer(), nullable=False),
        sa.Column("analysis_id", sa.Integer(), nullable=True),
        sa.Column("requirement_id", sa.Integer(), nullable=True),
        sa.Column("title", sa.String(length=255), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("boundary", sa.String(length=40), nullable=False),
        sa.Column("category", sa.String(length=100), nullable=False, server_default="General"),
        sa.Column("source_phrase", sa.Text(), nullable=True),
        sa.Column("origin", sa.String(length=40), nullable=False, server_default="freelancer"),
        sa.Column("status", sa.String(length=40), nullable=False, server_default="pending_review"),
        sa.Column("evidence_status", sa.String(length=40), nullable=False, server_default="evidence_unavailable"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["analysis_id"], ["requirement_analyses.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["project_id"], ["projects.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["requirement_id"], ["requirements.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_scope_items_project_id", "scope_items", ["project_id"], unique=False)
    op.create_index("ix_scope_items_analysis_id", "scope_items", ["analysis_id"], unique=False)
    op.create_index("ix_scope_items_requirement_id", "scope_items", ["requirement_id"], unique=False)
    op.create_index("ix_scope_items_boundary", "scope_items", ["boundary"], unique=False)
    op.create_index("ix_scope_items_project_boundary", "scope_items", ["project_id", "boundary"], unique=False)

    op.create_table(
        "requirement_reviews",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("project_id", sa.Integer(), nullable=False),
        sa.Column("requirement_id", sa.Integer(), nullable=False),
        sa.Column("reviewer_user_id", sa.Integer(), nullable=False),
        sa.Column("original_ai_title", sa.String(length=255), nullable=False),
        sa.Column("original_ai_description", sa.Text(), nullable=False),
        sa.Column("original_ai_classification", sa.String(length=32), nullable=False),
        sa.Column("original_ai_reason", sa.Text(), nullable=False),
        sa.Column("review_decision", sa.String(length=40), nullable=False),
        sa.Column("evidence_status", sa.String(length=40), nullable=False),
        sa.Column("reviewer_note", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["project_id"], ["projects.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["requirement_id"], ["requirements.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["reviewer_user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_requirement_reviews_project_id", "requirement_reviews", ["project_id"], unique=False)
    op.create_index("ix_requirement_reviews_requirement_id", "requirement_reviews", ["requirement_id"], unique=False)
    op.create_index("ix_req_reviews_project_req", "requirement_reviews", ["project_id", "requirement_id"], unique=False)

    op.create_table(
        "scope_audit_history",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("project_id", sa.Integer(), nullable=False),
        sa.Column("actor_user_id", sa.Integer(), nullable=True),
        sa.Column("entity_type", sa.String(length=40), nullable=False),
        sa.Column("entity_id", sa.Integer(), nullable=False),
        sa.Column("action", sa.String(length=60), nullable=False),
        sa.Column("summary", sa.Text(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["actor_user_id"], ["users.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["project_id"], ["projects.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_scope_audit_history_project_id", "scope_audit_history", ["project_id"], unique=False)
    op.create_index("ix_scope_audit_project_created", "scope_audit_history", ["project_id", "created_at"], unique=False)


def downgrade() -> None:
    op.drop_table("scope_audit_history")
    op.drop_table("requirement_reviews")
    op.drop_table("scope_items")

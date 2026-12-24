"""Add client review and decision inbox tables

Revision ID: 0005_client_review_inbox
Revises: 0004_understanding_risk_radar
Create Date: 2026-12-22 21:30:00
"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = "0005_client_review_inbox"
down_revision: Union[str, None] = "0004_understanding_risk_radar"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "client_reviews",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("project_id", sa.Integer(), nullable=False),
        sa.Column("analysis_id", sa.Integer(), nullable=True),
        sa.Column("blueprint_id", sa.Integer(), nullable=True),
        sa.Column("created_by_user_id", sa.Integer(), nullable=False),
        sa.Column("review_version", sa.Integer(), nullable=False),
        sa.Column("title", sa.String(length=200), nullable=False, server_default="Project Clarification Review"),
        sa.Column("intro_message", sa.Text(), nullable=True),
        sa.Column("token_hash", sa.String(length=64), nullable=True),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("is_revoked", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("status", sa.String(length=32), nullable=False, server_default="draft"),
        sa.Column("published_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("submitted_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["analysis_id"], ["requirement_analyses.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["blueprint_id"], ["project_blueprints.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["created_by_user_id"], ["users.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["project_id"], ["projects.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("project_id", "review_version", name="uq_client_review_proj_ver"),
    )
    op.create_index("ix_client_reviews_project_id", "client_reviews", ["project_id"], unique=False)
    op.create_index("ix_client_reviews_token_hash", "client_reviews", ["token_hash"], unique=True)
    op.create_index("ix_client_reviews_status", "client_reviews", ["status"], unique=False)
    op.create_index("ix_client_reviews_project_status", "client_reviews", ["project_id", "status"], unique=False)

    op.create_table(
        "client_review_decisions",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("review_id", sa.Integer(), nullable=False),
        sa.Column("public_key", sa.String(length=36), nullable=False),
        sa.Column("category", sa.String(length=40), nullable=False, server_default="important_decision"),
        sa.Column("question", sa.Text(), nullable=False),
        sa.Column("plain_explanation", sa.Text(), nullable=False),
        sa.Column("why_it_matters", sa.Text(), nullable=False),
        sa.Column("options_json", sa.JSON(), nullable=True),
        sa.Column("recommended_option", sa.String(length=255), nullable=True),
        sa.Column("recommendation_explanation", sa.Text(), nullable=True),
        sa.Column("source_type", sa.String(length=40), nullable=True),
        sa.Column("source_id", sa.Integer(), nullable=True),
        sa.Column("source_key", sa.String(length=120), nullable=True),
        sa.Column("is_freelancer_edited", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("priority", sa.String(length=20), nullable=False, server_default="important"),
        sa.Column("is_required", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("display_order", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["review_id"], ["client_reviews.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_client_review_decisions_review_id", "client_review_decisions", ["review_id"], unique=False)
    op.create_index("ix_client_review_decisions_public_key", "client_review_decisions", ["public_key"], unique=True)
    op.create_index("ix_client_review_decisions_source_key", "client_review_decisions", ["source_key"], unique=False)
    op.create_index("ix_review_decisions_review_cat", "client_review_decisions", ["review_id", "category"], unique=False)

    op.create_table(
        "client_review_responses",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("decision_id", sa.Integer(), nullable=False),
        sa.Column("response_type", sa.String(length=24), nullable=False),
        sa.Column("selected_option", sa.String(length=255), nullable=True),
        sa.Column("custom_response", sa.Text(), nullable=True),
        sa.Column("client_comment", sa.Text(), nullable=True),
        sa.Column("responded_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["decision_id"], ["client_review_decisions.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("decision_id", name="uq_review_response_decision"),
    )
    op.create_index("ix_client_review_responses_decision_id", "client_review_responses", ["decision_id"], unique=True)

    op.create_table(
        "client_review_audit",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("review_id", sa.Integer(), nullable=False),
        sa.Column("action", sa.String(length=60), nullable=False),
        sa.Column("actor_type", sa.String(length=20), nullable=False),
        sa.Column("metadata_json", sa.JSON(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["review_id"], ["client_reviews.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_client_review_audit_review_id", "client_review_audit", ["review_id"], unique=False)
    op.create_index("ix_client_review_audit_review_created", "client_review_audit", ["review_id", "created_at"], unique=False)


def downgrade() -> None:
    op.drop_table("client_review_audit")
    op.drop_table("client_review_responses")
    op.drop_table("client_review_decisions")
    op.drop_table("client_reviews")

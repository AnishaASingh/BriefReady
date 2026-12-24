"""Add requirement intelligence tables

Revision ID: 0002_requirement_intelligence
Revises: 0001_initial_schema
Create Date: 2026-12-22 21:05:00
"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = "0002_requirement_intelligence"
down_revision: Union[str, None] = "0001_initial_schema"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "requirement_analyses",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("project_id", sa.Integer(), nullable=False),
        sa.Column("analysis_version", sa.Integer(), nullable=False),
        sa.Column("project_objective", sa.Text(), nullable=True),
        sa.Column("project_type", sa.String(length=150), nullable=True),
        sa.Column("timeline_value", sa.String(length=255), nullable=True),
        sa.Column("timeline_status", sa.String(length=32), nullable=False, server_default="missing"),
        sa.Column("budget_value", sa.String(length=255), nullable=True),
        sa.Column("budget_status", sa.String(length=32), nullable=False, server_default="missing"),
        sa.Column("required_pages_json", sa.JSON(), nullable=True),
        sa.Column("user_roles_json", sa.JSON(), nullable=True),
        sa.Column("design_preferences_json", sa.JSON(), nullable=True),
        sa.Column("technical_requirements_json", sa.JSON(), nullable=True),
        sa.Column("deliverables_json", sa.JSON(), nullable=True),
        sa.Column("client_responsibilities_json", sa.JSON(), nullable=True),
        sa.Column("freelancer_responsibilities_json", sa.JSON(), nullable=True),
        sa.Column("acceptance_criteria_json", sa.JSON(), nullable=True),
        sa.Column("constraints_json", sa.JSON(), nullable=True),
        sa.Column("analysis_status", sa.String(length=32), nullable=False, server_default="completed"),
        sa.Column("ai_provider", sa.String(length=64), nullable=True),
        sa.Column("model_name", sa.String(length=120), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["project_id"], ["projects.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("project_id", "analysis_version", name="uq_analysis_project_version"),
    )
    op.create_index("ix_requirement_analyses_project_id", "requirement_analyses", ["project_id"], unique=False)
    op.create_index("ix_requirement_analyses_analysis_status", "requirement_analyses", ["analysis_status"], unique=False)
    op.create_index("ix_req_analyses_project_version", "requirement_analyses", ["project_id", "analysis_version"], unique=False)

    op.create_table(
        "requirements",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("analysis_id", sa.Integer(), nullable=False),
        sa.Column("title", sa.String(length=255), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("category", sa.String(length=100), nullable=False, server_default="Functional"),
        sa.Column("classification", sa.String(length=32), nullable=False, server_default="review"),
        sa.Column("source_phrase", sa.Text(), nullable=True),
        sa.Column("reason", sa.Text(), nullable=False),
        sa.Column("review_status", sa.String(length=32), nullable=False, server_default="pending_review"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["analysis_id"], ["requirement_analyses.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_requirements_analysis_id", "requirements", ["analysis_id"], unique=False)
    op.create_index("ix_requirements_classification", "requirements", ["classification"], unique=False)
    op.create_index("ix_requirements_analysis_class", "requirements", ["analysis_id", "classification"], unique=False)

    op.create_table(
        "ambiguities",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("analysis_id", sa.Integer(), nullable=False),
        sa.Column("requirement_id", sa.Integer(), nullable=True),
        sa.Column("original_phrase", sa.String(length=500), nullable=False),
        sa.Column("context", sa.Text(), nullable=True),
        sa.Column("explanation", sa.Text(), nullable=False),
        sa.Column("clarification_needed", sa.Text(), nullable=False),
        sa.Column("priority", sa.String(length=32), nullable=False, server_default="important"),
        sa.Column("status", sa.String(length=32), nullable=False, server_default="open"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["analysis_id"], ["requirement_analyses.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["requirement_id"], ["requirements.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_ambiguities_analysis_id", "ambiguities", ["analysis_id"], unique=False)

    op.create_table(
        "missing_information",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("analysis_id", sa.Integer(), nullable=False),
        sa.Column("title", sa.String(length=255), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("category", sa.String(length=100), nullable=False, server_default="Planning"),
        sa.Column("priority", sa.String(length=32), nullable=False, server_default="important"),
        sa.Column("suggested_question", sa.Text(), nullable=False),
        sa.Column("status", sa.String(length=32), nullable=False, server_default="open"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["analysis_id"], ["requirement_analyses.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_missing_information_analysis_id", "missing_information", ["analysis_id"], unique=False)

    op.create_table(
        "important_decisions",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("analysis_id", sa.Integer(), nullable=False),
        sa.Column("title", sa.String(length=255), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("reason", sa.Text(), nullable=False),
        sa.Column("priority", sa.String(length=32), nullable=False, server_default="critical"),
        sa.Column("status", sa.String(length=32), nullable=False, server_default="pending"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["analysis_id"], ["requirement_analyses.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_important_decisions_analysis_id", "important_decisions", ["analysis_id"], unique=False)


def downgrade() -> None:
    op.drop_table("important_decisions")
    op.drop_table("missing_information")
    op.drop_table("ambiguities")
    op.drop_table("requirements")
    op.drop_table("requirement_analyses")

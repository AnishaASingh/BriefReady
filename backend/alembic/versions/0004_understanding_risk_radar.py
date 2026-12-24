"""Add project understanding blueprints and risk radar tables

Revision ID: 0004_understanding_risk_radar
Revises: 0003_validation_scope_analysis
Create Date: 2026-12-22 21:24:00
"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = "0004_understanding_risk_radar"
down_revision: Union[str, None] = "0003_validation_scope_analysis"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "project_blueprints",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("project_id", sa.Integer(), nullable=False),
        sa.Column("analysis_id", sa.Integer(), nullable=True),
        sa.Column("version", sa.Integer(), nullable=False),
        sa.Column("project_objective", sa.Text(), nullable=True),
        sa.Column("project_type", sa.String(length=150), nullable=True),
        sa.Column("screens_json", sa.JSON(), nullable=False),
        sa.Column("roles_json", sa.JSON(), nullable=False),
        sa.Column("functional_areas_json", sa.JSON(), nullable=False),
        sa.Column("journeys_json", sa.JSON(), nullable=False),
        sa.Column("source_summary", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["analysis_id"], ["requirement_analyses.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["project_id"], ["projects.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("project_id", "version", name="uq_blueprint_project_version"),
    )
    op.create_index("ix_project_blueprints_project_id", "project_blueprints", ["project_id"], unique=False)
    op.create_index("ix_blueprints_project_version", "project_blueprints", ["project_id", "version"], unique=False)

    op.create_table(
        "project_risks",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("project_id", sa.Integer(), nullable=False),
        sa.Column("analysis_id", sa.Integer(), nullable=True),
        sa.Column("requirement_id", sa.Integer(), nullable=True),
        sa.Column("title", sa.String(length=255), nullable=False),
        sa.Column("category", sa.String(length=100), nullable=False, server_default="Scope"),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("source_note", sa.Text(), nullable=True),
        sa.Column("impact", sa.Integer(), nullable=False, server_default="3"),
        sa.Column("uncertainty", sa.Integer(), nullable=False, server_default="3"),
        sa.Column("dependency", sa.Integer(), nullable=False, server_default="3"),
        sa.Column("priority_score", sa.Integer(), nullable=False, server_default="27"),
        sa.Column("severity", sa.String(length=20), nullable=False, server_default="medium"),
        sa.Column("mitigation", sa.Text(), nullable=True),
        sa.Column("status", sa.String(length=32), nullable=False, server_default="open"),
        sa.Column("origin", sa.String(length=32), nullable=False, server_default="derived"),
        sa.Column("source_key", sa.String(length=120), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["analysis_id"], ["requirement_analyses.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["project_id"], ["projects.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["requirement_id"], ["requirements.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_project_risks_project_id", "project_risks", ["project_id"], unique=False)
    op.create_index("ix_project_risks_project_score", "project_risks", ["project_id", "priority_score"], unique=False)


def downgrade() -> None:
    op.drop_table("project_risks")
    op.drop_table("project_blueprints")

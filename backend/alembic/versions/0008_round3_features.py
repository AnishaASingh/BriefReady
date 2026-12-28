"""Add Round 3 features: demo user flag, client phone, analysis language, notification logs, project estimations

Revision ID: 0008_round3_features
Revises: 0007_scope_change_management
Create Date: 2026-12-28 19:10:00
"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = "0008_round3_features"
down_revision: Union[str, None] = "0007_scope_change_management"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "users",
        sa.Column("is_demo", sa.Boolean(), nullable=False, server_default=sa.false()),
    )
    op.add_column(
        "clients",
        sa.Column("client_phone", sa.String(length=32), nullable=True),
    )
    op.add_column(
        "requirement_analyses",
        sa.Column("analysis_language", sa.String(length=16), nullable=False, server_default="en"),
    )

    op.create_table(
        "notification_logs",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("project_id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=True),
        sa.Column("channel", sa.String(length=20), nullable=False),
        sa.Column("event_type", sa.String(length=40), nullable=False),
        sa.Column("recipient", sa.String(length=255), nullable=False),
        sa.Column("subject", sa.String(length=255), nullable=True),
        sa.Column("related_entity_type", sa.String(length=50), nullable=True),
        sa.Column("related_entity_id", sa.Integer(), nullable=True),
        sa.Column("provider", sa.String(length=50), nullable=True),
        sa.Column("status", sa.String(length=32), nullable=False, server_default="not_configured"),
        sa.Column("provider_message_id", sa.String(length=255), nullable=True),
        sa.Column("error_message", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["project_id"], ["projects.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_notification_logs_project_id", "notification_logs", ["project_id"], unique=False)
    op.create_index("ix_notification_logs_user_id", "notification_logs", ["user_id"], unique=False)
    op.create_index("ix_notification_logs_project_created", "notification_logs", ["project_id", "created_at"], unique=False)
    op.create_index("ix_notification_logs_channel_status", "notification_logs", ["channel", "status"], unique=False)

    op.create_table(
        "project_estimations",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("project_id", sa.Integer(), nullable=False),
        sa.Column("analysis_id", sa.Integer(), nullable=True),
        sa.Column("created_by_user_id", sa.Integer(), nullable=True),
        sa.Column("estimation_version", sa.Integer(), nullable=False),
        sa.Column("currency", sa.String(length=3), nullable=False, server_default="USD"),
        sa.Column("hourly_rate", sa.Numeric(precision=12, scale=2), nullable=True),
        sa.Column("hours_per_day", sa.Numeric(precision=4, scale=2), nullable=False, server_default="6.00"),
        sa.Column("contingency_percent", sa.Numeric(precision=5, scale=2), nullable=False, server_default="20.00"),
        sa.Column("total_hours_low", sa.Numeric(precision=8, scale=2), nullable=False),
        sa.Column("total_hours_expected", sa.Numeric(precision=8, scale=2), nullable=False),
        sa.Column("total_hours_high", sa.Numeric(precision=8, scale=2), nullable=False),
        sa.Column("duration_days_low", sa.Integer(), nullable=False),
        sa.Column("duration_days_expected", sa.Integer(), nullable=False),
        sa.Column("duration_days_high", sa.Integer(), nullable=False),
        sa.Column("cost_low", sa.Numeric(precision=12, scale=2), nullable=True),
        sa.Column("cost_expected", sa.Numeric(precision=12, scale=2), nullable=True),
        sa.Column("cost_high", sa.Numeric(precision=12, scale=2), nullable=True),
        sa.Column("overall_complexity", sa.String(length=32), nullable=False, server_default="Moderate"),
        sa.Column("uncertainty_level", sa.String(length=32), nullable=False, server_default="Moderate"),
        sa.Column("modules_json", sa.JSON(), nullable=False),
        sa.Column("high_effort_items_json", sa.JSON(), nullable=False),
        sa.Column("assumptions_json", sa.JSON(), nullable=False),
        sa.Column("unconfirmed_warnings_json", sa.JSON(), nullable=False),
        sa.Column("methodology_note", sa.Text(), nullable=False),
        sa.Column("is_manually_adjusted", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("adjustment_note", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["analysis_id"], ["requirement_analyses.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["created_by_user_id"], ["users.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["project_id"], ["projects.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("project_id", "estimation_version", name="uq_estimation_project_version"),
    )
    op.create_index("ix_project_estimations_project_id", "project_estimations", ["project_id"], unique=False)
    op.create_index(
        "ix_project_estimations_project_version",
        "project_estimations",
        ["project_id", "estimation_version"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_table("project_estimations")
    op.drop_table("notification_logs")
    op.drop_column("requirement_analyses", "analysis_language")
    op.drop_column("clients", "client_phone")
    op.drop_column("users", "is_demo")

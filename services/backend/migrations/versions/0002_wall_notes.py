"""wall notes: public motivation notes and their reports

Revision ID: 0002
Revises: 0001
Create Date: 2026-12-12
"""

from alembic import op
import sqlalchemy as sa

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "wall_notes",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("owner_id", sa.String(64), nullable=False),
        sa.Column("session_id", sa.Uuid(), sa.ForeignKey("sessions.id", ondelete="SET NULL")),
        sa.Column("first_name", sa.String(40), nullable=False),
        sa.Column("message", sa.String(280), nullable=False),
        sa.Column("status", sa.String(16), nullable=False, server_default="visible"),
        sa.Column("report_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_wall_notes_status_created", "wall_notes", ["status", "created_at"])
    op.create_index("ix_wall_notes_owner_id", "wall_notes", ["owner_id"])
    op.create_table(
        "wall_reports",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("note_id", sa.Uuid(), sa.ForeignKey("wall_notes.id", ondelete="CASCADE"), nullable=False),
        sa.Column("owner_id", sa.String(64), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("note_id", "owner_id", name="uq_wall_reports_note_owner"),
    )


def downgrade() -> None:
    op.drop_table("wall_reports")
    op.drop_table("wall_notes")

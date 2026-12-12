"""initial schema

Revision ID: 0001
Revises:
Create Date: 2026-12-11

UNVERIFIED: hand-written to mirror app/models/*.py exactly (no Python
runtime was available to run `alembic revision --autogenerate` while
writing this). Before trusting it against a real Postgres instance, run
`alembic upgrade head` against a throwaway database and diff
`alembic revision --autogenerate` against it to confirm there's no drift.
"""

from alembic import op
import sqlalchemy as sa

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "sessions",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("owner_id", sa.String(64), nullable=False),
        sa.Column("first_name", sa.String(60)),
        sa.Column("target_year", sa.Integer(), nullable=False),
        sa.Column("experience_mode", sa.String(32), nullable=False, server_default="tell_my_story"),
        sa.Column("selected_theme", sa.String(32)),
        sa.Column("status", sa.String(32), nullable=False, server_default="draft"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_sessions_owner_id", "sessions", ["owner_id"])

    op.create_table(
        "media_manifests",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("session_id", sa.Uuid(), sa.ForeignKey("sessions.id", ondelete="CASCADE"), nullable=False),
        sa.Column("total_selected", sa.Integer(), server_default="0"),
        sa.Column("processing_summary", sa.JSON(), server_default="{}"),
        sa.Column("metadata_json", sa.JSON(), server_default="{}"),
        sa.Column("date_coverage", sa.JSON(), server_default="{}"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_media_manifests_session_id", "media_manifests", ["session_id"])

    op.create_table(
        "media_assets",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("session_id", sa.Uuid(), sa.ForeignKey("sessions.id", ondelete="CASCADE"), nullable=False),
        sa.Column("media_type", sa.String(16), nullable=False),
        sa.Column("storage_path", sa.String(512), nullable=False),
        sa.Column("thumbnail_path", sa.String(512)),
        sa.Column("normalized_path", sa.String(512)),
        sa.Column("captured_at_local", sa.DateTime(timezone=False)),
        sa.Column("timezone_offset", sa.Integer()),
        sa.Column("date_source", sa.String(32), server_default="unknown"),
        sa.Column("date_confidence", sa.String(16), server_default="none"),
        sa.Column("width", sa.Integer()),
        sa.Column("height", sa.Integer()),
        sa.Column("duration", sa.Float()),
        sa.Column("quality_score", sa.Float()),
        sa.Column("duplicate_group_id", sa.String(64)),
        sa.Column("processing_status", sa.String(32), server_default="pending"),
        sa.Column("approval_status", sa.String(32), server_default="pending_review"),
        sa.Column("category", sa.String(64)),
        sa.Column("ai_analysis", sa.JSON()),
        sa.Column("consent_status", sa.String(32), server_default="not_requested"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_media_assets_session_id", "media_assets", ["session_id"])

    op.create_table(
        "memory_clusters",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("session_id", sa.Uuid(), sa.ForeignKey("sessions.id", ondelete="CASCADE"), nullable=False),
        sa.Column("cluster_type", sa.String(32), server_default="time_window"),
        sa.Column("representative_media_id", sa.Uuid(), sa.ForeignKey("media_assets.id", ondelete="SET NULL")),
        sa.Column("start_date", sa.DateTime(timezone=False)),
        sa.Column("end_date", sa.DateTime(timezone=False)),
        sa.Column("confidence", sa.Float(), server_default="0"),
        sa.Column("metadata_json", sa.JSON(), server_default="{}"),
    )
    op.create_index("ix_memory_clusters_session_id", "memory_clusters", ["session_id"])

    op.create_table(
        "answers",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("session_id", sa.Uuid(), sa.ForeignKey("sessions.id", ondelete="CASCADE"), nullable=False),
        sa.Column("question_id", sa.String(80), nullable=False),
        sa.Column("answer_type", sa.String(16), nullable=False),
        sa.Column("answer_value", sa.JSON(), server_default="{}"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("session_id", "question_id", name="uq_answers_session_question"),
    )
    op.create_index("ix_answers_session_id", "answers", ["session_id"])

    op.create_table(
        "statistics",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("session_id", sa.Uuid(), sa.ForeignKey("sessions.id", ondelete="CASCADE"), nullable=False),
        sa.Column("statistic_key", sa.String(64), nullable=False),
        sa.Column("statistic_value", sa.JSON(), nullable=False),
        sa.Column("source_scope", sa.String(32), server_default="uploaded_highlights"),
        sa.Column("denominator", sa.Integer()),
        sa.Column("metadata_json", sa.JSON(), server_default="{}"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_statistics_session_id", "statistics", ["session_id"])

    op.create_table(
        "storyboards",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("session_id", sa.Uuid(), sa.ForeignKey("sessions.id", ondelete="CASCADE"), nullable=False),
        sa.Column("schema_version", sa.String(16), server_default="1.0"),
        sa.Column("storyboard_json", sa.JSON(), nullable=False),
        sa.Column("version", sa.Integer(), server_default="1"),
        sa.Column("is_fallback", sa.Boolean(), server_default=sa.false()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_storyboards_session_id", "storyboards", ["session_id"])

    op.create_table(
        "render_jobs",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("session_id", sa.Uuid(), sa.ForeignKey("sessions.id", ondelete="CASCADE"), nullable=False),
        sa.Column("storyboard_id", sa.Uuid(), sa.ForeignKey("storyboards.id", ondelete="CASCADE"), nullable=False),
        sa.Column("idempotency_key", sa.String(128), nullable=False),
        sa.Column("status", sa.String(32), nullable=False, server_default="queued"),
        sa.Column("progress", sa.Float(), server_default="0"),
        sa.Column("attempts", sa.Integer(), server_default="0"),
        sa.Column("worker_id", sa.String(128)),
        sa.Column("lease_expires_at", sa.DateTime(timezone=True)),
        sa.Column("output_path", sa.String(512)),
        sa.Column("error_code", sa.String(64)),
        sa.Column("error_message", sa.String(1000)),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("started_at", sa.DateTime(timezone=True)),
        sa.Column("completed_at", sa.DateTime(timezone=True)),
        sa.UniqueConstraint("idempotency_key", name="uq_render_jobs_idempotency_key"),
    )
    op.create_index("ix_render_jobs_session_id", "render_jobs", ["session_id"])
    op.create_index("ix_render_jobs_status", "render_jobs", ["status"])

    op.create_table(
        "published_movies",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("session_id", sa.Uuid(), sa.ForeignKey("sessions.id", ondelete="CASCADE"), nullable=False),
        sa.Column("render_job_id", sa.Uuid(), sa.ForeignKey("render_jobs.id", ondelete="CASCADE"), nullable=False),
        sa.Column("public_token", sa.String(64), nullable=False),
        sa.Column("visibility", sa.String(16), server_default="unlisted"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("revoked_at", sa.DateTime(timezone=True)),
        sa.UniqueConstraint("public_token", name="uq_published_movies_public_token"),
    )
    op.create_index("ix_published_movies_session_id", "published_movies", ["session_id"])

    op.create_table(
        "consent_records",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("session_id", sa.Uuid(), sa.ForeignKey("sessions.id", ondelete="CASCADE"), nullable=False),
        sa.Column("consent_type", sa.String(32), nullable=False),
        sa.Column("consent_version", sa.String(16), server_default="1.0"),
        sa.Column("granted_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("revoked_at", sa.DateTime(timezone=True)),
    )
    op.create_index("ix_consent_records_session_id", "consent_records", ["session_id"])

    op.create_table(
        "contributions",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("session_id", sa.Uuid(), sa.ForeignKey("sessions.id", ondelete="CASCADE"), nullable=False),
        sa.Column("contributor_name", sa.String(80)),
        sa.Column("contribution_type", sa.String(16), nullable=False),
        sa.Column("storage_path", sa.String(512)),
        sa.Column("text_value", sa.String(500)),
        sa.Column("approved", sa.Boolean(), server_default=sa.false()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_contributions_session_id", "contributions", ["session_id"])


def downgrade() -> None:
    op.drop_table("contributions")
    op.drop_table("consent_records")
    op.drop_table("published_movies")
    op.drop_table("render_jobs")
    op.drop_table("storyboards")
    op.drop_table("statistics")
    op.drop_table("answers")
    op.drop_table("memory_clusters")
    op.drop_table("media_assets")
    op.drop_table("media_manifests")
    op.drop_table("sessions")

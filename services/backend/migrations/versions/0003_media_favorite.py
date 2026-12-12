"""media favourites: starred photos always make the hero montage

Revision ID: 0003
Revises: 0002
Create Date: 2026-12-12
"""

from alembic import op
import sqlalchemy as sa

revision = "0003"
down_revision = "0002"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("media_assets") as batch:
        batch.add_column(sa.Column("is_favorite", sa.Boolean(), nullable=False, server_default=sa.false()))


def downgrade() -> None:
    with op.batch_alter_table("media_assets") as batch:
        batch.drop_column("is_favorite")

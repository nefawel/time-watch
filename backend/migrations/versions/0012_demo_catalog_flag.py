"""Explicitly identify development-only demo catalog items."""

from alembic import op
import sqlalchemy as sa


revision = "0012_demo_catalog_flag"
down_revision = "0011_login_throttle_cleanup"
branch_labels = depends_on = None


def upgrade():
    op.add_column("products", sa.Column("is_demo", sa.Boolean(), nullable=False, server_default=sa.false()))


def downgrade():
    op.drop_column("products", "is_demo")

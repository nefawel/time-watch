"""Index login throttle timestamps for bounded cleanup."""

from alembic import op


revision = "0011_login_throttle_cleanup"
down_revision = "0010_verified_product_specs"
branch_labels = depends_on = None


def upgrade():
    op.create_index("ix_login_throttles_updated_at", "login_throttles", ["updated_at"])


def downgrade():
    op.drop_index("ix_login_throttles_updated_at", table_name="login_throttles")

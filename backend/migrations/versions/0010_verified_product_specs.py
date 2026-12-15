"""Track whether catalog specifications have been checked."""

from alembic import op
import sqlalchemy as sa


revision = "0010_verified_product_specs"
down_revision = "0009_integration_event_log"
branch_labels = depends_on = None


def upgrade():
    op.add_column(
        "products",
        sa.Column("specs_verified", sa.Boolean(), nullable=False, server_default=sa.false()),
    )


def downgrade():
    op.drop_column("products", "specs_verified")

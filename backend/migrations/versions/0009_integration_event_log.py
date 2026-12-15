"""Store sanitized integration errors for staff review."""

from alembic import op
import sqlalchemy as sa


revision = "0009_integration_event_log"
down_revision = "0008_optional_verified_specs"
branch_labels = depends_on = None


def upgrade():
    op.create_table(
        "integration_events",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("provider", sa.String(80), nullable=False),
        sa.Column("event_type", sa.String(80), nullable=False),
        sa.Column("error_code", sa.String(80), nullable=False),
        sa.Column("order_id", sa.Integer(), sa.ForeignKey("orders.id"), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index("ix_integration_events_order_id", "integration_events", ["order_id"])


def downgrade():
    op.drop_index("ix_integration_events_order_id", table_name="integration_events")
    op.drop_table("integration_events")

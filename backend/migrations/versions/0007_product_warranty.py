"""Store confirmed product warranty terms."""

from alembic import op
import sqlalchemy as sa


revision = "0007_product_warranty"
down_revision = "0006_store_operations"
branch_labels = depends_on = None


def upgrade():
    op.add_column("products", sa.Column("warranty_terms", sa.String(1000), nullable=False, server_default=""))
    op.add_column("orders", sa.Column("checkout_payload_hash", sa.String(64), nullable=True))


def downgrade():
    op.drop_column("orders", "checkout_payload_hash")
    op.drop_column("products", "warranty_terms")

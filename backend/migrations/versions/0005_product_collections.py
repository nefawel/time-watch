"""Attach products to model collections."""
from alembic import op
import sqlalchemy as sa

revision = "0005_product_collections"
down_revision = "0004_customer_accounts"
branch_labels = depends_on = None

def upgrade():
    op.add_column("products", sa.Column("collection_slug", sa.String(80), nullable=True))

def downgrade():
    op.drop_column("products", "collection_slug")

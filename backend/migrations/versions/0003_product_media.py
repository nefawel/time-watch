"""Add product-specific gallery and video fields."""

from alembic import op
import sqlalchemy as sa


revision = "0003_product_media"
down_revision = "0002_watch_attributes"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Early local installations already added these two columns at startup.
    existing = {col["name"] for col in sa.inspect(op.get_bind()).get_columns("products")}
    if "gallery" not in existing:
        op.add_column("products", sa.Column("gallery", sa.JSON(), nullable=False, server_default="[]"))
    if "video" not in existing:
        op.add_column("products", sa.Column("video", sa.String(length=255), nullable=True))


def downgrade() -> None:
    op.drop_column("products", "video")
    op.drop_column("products", "gallery")

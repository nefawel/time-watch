"""Customer accounts, sessions and order ownership."""
from alembic import op
import sqlalchemy as sa

revision = "0004_customer_accounts"
down_revision = "0003_product_media"
branch_labels = depends_on = None

def upgrade():
    op.create_table("customers",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("email", sa.String(254), nullable=False, unique=True),
        sa.Column("password_hash", sa.String(180), nullable=False),
        sa.Column("name", sa.String(120), nullable=False),
        sa.Column("phone", sa.String(40), nullable=False),
        sa.Column("address", sa.String(500), nullable=False))
    op.create_table("customer_sessions",
        sa.Column("digest", sa.String(64), primary_key=True),
        sa.Column("customer_id", sa.Integer(), sa.ForeignKey("customers.id"), nullable=False),
        sa.Column("expires", sa.Integer(), nullable=False))
    with op.batch_alter_table("orders") as batch:
        batch.add_column(sa.Column("customer_id", sa.Integer(), nullable=True))
        batch.create_foreign_key("fk_orders_customer", "customers", ["customer_id"], ["id"])
        batch.add_column(sa.Column("address", sa.String(500), nullable=True))
        batch.add_column(sa.Column("checkout_key", sa.String(64), nullable=True))
        batch.create_unique_constraint("uq_orders_checkout", ["checkout_key"])
        batch.create_index("ix_orders_customer_id", ["customer_id"])

def downgrade():
    with op.batch_alter_table("orders") as batch:
        batch.drop_index("ix_orders_customer_id")
        batch.drop_constraint("uq_orders_checkout", type_="unique")
        batch.drop_constraint("fk_orders_customer", type_="foreignkey")
        for name in ("checkout_key", "address", "customer_id"):
            batch.drop_column(name)
    op.drop_table("customer_sessions")
    op.drop_table("customers")

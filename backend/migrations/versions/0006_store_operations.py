"""Add checkout configuration, reservations, payment events and admin accounts."""

from alembic import op
import sqlalchemy as sa


revision = "0006_store_operations"
down_revision = "0005_product_collections"
branch_labels = depends_on = None


def upgrade():
    op.add_column("products", sa.Column("sku", sa.String(80), nullable=True))
    op.add_column("products", sa.Column("seo_title", sa.String(160), nullable=True))
    op.add_column("products", sa.Column("seo_description", sa.String(320), nullable=True))
    op.add_column("products", sa.Column("reserved_stock", sa.Integer(), nullable=False, server_default="0"))
    op.create_index("uq_products_sku", "products", ["sku"], unique=True)

    op.add_column("orders", sa.Column("subtotal", sa.Integer(), nullable=True))
    op.add_column("orders", sa.Column("shipping_code", sa.String(80), nullable=True))
    op.add_column("orders", sa.Column("shipping_name", sa.String(120), nullable=True))
    op.add_column("orders", sa.Column("shipping_cost", sa.Integer(), nullable=False, server_default="0"))
    op.add_column("orders", sa.Column("payment_code", sa.String(80), nullable=True))
    op.add_column("orders", sa.Column("payment_instructions", sa.String(1000), nullable=False, server_default=""))
    op.add_column("orders", sa.Column("payment_provider", sa.String(80), nullable=True))
    op.add_column("orders", sa.Column("payment_reference", sa.String(200), nullable=True))
    op.add_column("orders", sa.Column("payment_status", sa.String(40), nullable=False, server_default="manual_pending"))
    op.add_column("orders", sa.Column("inventory_state", sa.String(30), nullable=False, server_default="committed"))
    op.add_column("orders", sa.Column("reservation_expires_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("orders", sa.Column("tracking_number", sa.String(120), nullable=True))
    op.execute("UPDATE orders SET subtotal = total WHERE subtotal IS NULL")
    with op.batch_alter_table("orders") as batch:
        batch.alter_column("subtotal", existing_type=sa.Integer(), nullable=False, server_default="0")

    op.create_table(
        "admin_users",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("email", sa.String(254), nullable=False, unique=True),
        sa.Column("password_hash", sa.String(180), nullable=False),
        sa.Column("name", sa.String(120), nullable=False),
        sa.Column("role", sa.String(30), nullable=False, server_default="owner"),
        sa.Column("active", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("failed_attempts", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("locked_until", sa.Integer(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_table(
        "admin_sessions",
        sa.Column("digest", sa.String(64), primary_key=True),
        sa.Column("admin_user_id", sa.Integer(), sa.ForeignKey("admin_users.id"), nullable=False),
        sa.Column("expires", sa.Integer(), nullable=False),
    )
    op.create_index("ix_admin_sessions_admin_user_id", "admin_sessions", ["admin_user_id"])
    op.create_table(
        "login_throttles",
        sa.Column("subject", sa.String(64), primary_key=True),
        sa.Column("failures", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("locked_until", sa.Integer(), nullable=True),
        sa.Column("updated_at", sa.Integer(), nullable=False),
    )
    op.create_table(
        "shipping_methods",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("code", sa.String(80), nullable=False, unique=True),
        sa.Column("name", sa.String(120), nullable=False),
        sa.Column("description", sa.String(500), nullable=False, server_default=""),
        sa.Column("price", sa.Integer(), nullable=False),
        sa.Column("provider_code", sa.String(80), nullable=False, server_default="manual"),
        sa.Column("address_required", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("active", sa.Boolean(), nullable=False, server_default=sa.true()),
    )
    op.create_table(
        "payment_methods",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("code", sa.String(80), nullable=False, unique=True),
        sa.Column("name", sa.String(120), nullable=False),
        sa.Column("provider_code", sa.String(80), nullable=False),
        sa.Column("instructions", sa.String(1000), nullable=False, server_default=""),
        sa.Column("active", sa.Boolean(), nullable=False, server_default=sa.true()),
    )
    op.create_table(
        "inventory_reservations",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("order_id", sa.Integer(), sa.ForeignKey("orders.id"), nullable=False),
        sa.Column("product_id", sa.Integer(), sa.ForeignKey("products.id"), nullable=False),
        sa.Column("quantity", sa.Integer(), nullable=False),
        sa.Column("status", sa.String(20), nullable=False, server_default="reserved"),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.CheckConstraint("quantity > 0", name="ck_reservation_quantity"),
        sa.UniqueConstraint("order_id", "product_id", name="uq_reservation_order_product"),
    )
    op.create_index("ix_inventory_reservations_order_id", "inventory_reservations", ["order_id"])
    op.create_index("ix_inventory_reservations_product_id", "inventory_reservations", ["product_id"])
    op.create_table(
        "payment_attempts",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("order_id", sa.Integer(), sa.ForeignKey("orders.id"), nullable=False),
        sa.Column("provider", sa.String(80), nullable=False),
        sa.Column("reference", sa.String(200), nullable=True),
        sa.Column("status", sa.String(30), nullable=False, server_default="pending"),
        sa.Column("amount", sa.Integer(), nullable=False),
        sa.Column("idempotency_key", sa.String(120), nullable=False, unique=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index("ix_payment_attempts_order_id", "payment_attempts", ["order_id"])
    op.create_table(
        "payment_webhook_events",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("provider", sa.String(80), nullable=False),
        sa.Column("event_id", sa.String(200), nullable=False),
        sa.Column("order_id", sa.Integer(), sa.ForeignKey("orders.id"), nullable=True),
        sa.Column("outcome", sa.String(30), nullable=False),
        sa.Column("received_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.UniqueConstraint("provider", "event_id", name="uq_payment_webhook_provider_event"),
    )
    op.create_table(
        "product_reviews",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("product_id", sa.Integer(), sa.ForeignKey("products.id"), nullable=False),
        sa.Column("customer_id", sa.Integer(), sa.ForeignKey("customers.id"), nullable=False),
        sa.Column("order_id", sa.Integer(), sa.ForeignKey("orders.id"), nullable=False),
        sa.Column("rating", sa.Integer(), nullable=False),
        sa.Column("title", sa.String(120), nullable=False, server_default=""),
        sa.Column("body", sa.String(3000), nullable=False),
        sa.Column("status", sa.String(20), nullable=False, server_default="pending"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.CheckConstraint("rating >= 1 AND rating <= 5", name="ck_review_rating"),
        sa.UniqueConstraint("product_id", "customer_id", "order_id", name="uq_review_purchase"),
    )
    op.create_index("ix_product_reviews_product_id", "product_reviews", ["product_id"])
    op.create_index("ix_product_reviews_customer_id", "product_reviews", ["customer_id"])
    op.create_index("ix_product_reviews_order_id", "product_reviews", ["order_id"])
    op.create_table(
        "admin_audit_logs",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("admin_user_id", sa.Integer(), sa.ForeignKey("admin_users.id"), nullable=True),
        sa.Column("action", sa.String(80), nullable=False),
        sa.Column("entity_type", sa.String(80), nullable=False),
        sa.Column("entity_id", sa.String(120), nullable=True),
        sa.Column("details", sa.JSON(), nullable=False, server_default="{}"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index("ix_admin_audit_logs_admin_user_id", "admin_audit_logs", ["admin_user_id"])


def downgrade():
    op.drop_index("ix_admin_audit_logs_admin_user_id", table_name="admin_audit_logs")
    op.drop_table("admin_audit_logs")
    op.drop_index("ix_product_reviews_order_id", table_name="product_reviews")
    op.drop_index("ix_product_reviews_customer_id", table_name="product_reviews")
    op.drop_index("ix_product_reviews_product_id", table_name="product_reviews")
    op.drop_table("product_reviews")
    op.drop_table("payment_webhook_events")
    op.drop_index("ix_payment_attempts_order_id", table_name="payment_attempts")
    op.drop_table("payment_attempts")
    op.drop_index("ix_inventory_reservations_product_id", table_name="inventory_reservations")
    op.drop_index("ix_inventory_reservations_order_id", table_name="inventory_reservations")
    op.drop_table("inventory_reservations")
    op.drop_table("payment_methods")
    op.drop_table("shipping_methods")
    op.drop_table("login_throttles")
    op.drop_index("ix_admin_sessions_admin_user_id", table_name="admin_sessions")
    op.drop_table("admin_sessions")
    op.drop_table("admin_users")
    op.drop_column("orders", "tracking_number")
    op.drop_column("orders", "reservation_expires_at")
    op.drop_column("orders", "inventory_state")
    op.drop_column("orders", "payment_status")
    op.drop_column("orders", "payment_reference")
    op.drop_column("orders", "payment_provider")
    op.drop_column("orders", "payment_code")
    op.drop_column("orders", "payment_instructions")
    op.drop_column("orders", "shipping_cost")
    op.drop_column("orders", "shipping_name")
    op.drop_column("orders", "shipping_code")
    op.drop_column("orders", "subtotal")
    op.drop_index("uq_products_sku", table_name="products")
    op.drop_column("products", "reserved_stock")
    op.drop_column("products", "seo_description")
    op.drop_column("products", "seo_title")
    op.drop_column("products", "sku")

"""Allow products to omit unverified mechanism and diameter values."""

from alembic import op
import sqlalchemy as sa


revision = "0008_optional_verified_specs"
down_revision = "0007_product_warranty"
branch_labels = depends_on = None


def upgrade():
    with op.batch_alter_table("products") as batch:
        batch.alter_column("mechanism", existing_type=sa.String(length=40), nullable=True)
        batch.alter_column("diameter", existing_type=sa.Integer(), existing_server_default="40", nullable=True, server_default=None)
        previous_defaults = {
            "case_material": (60, "Сталь"),
            "strap_material": (60, "Кожа"),
            "water_resistance": (30, "5 ATM"),
            "crystal": (50, "Сапфировое"),
            "dial_color": (40, "Чёрный"),
            "condition": (30, "Новые"),
            "country": (60, "Швейцария"),
            "gender": (20, "Унисекс"),
            "category": (30, "Повседневные"),
        }
        for name, (length, previous_default) in previous_defaults.items():
            batch.alter_column(
                name,
                existing_type=sa.String(length),
                existing_server_default=previous_default,
                server_default="",
            )


def downgrade():
    op.execute("UPDATE products SET mechanism = '' WHERE mechanism IS NULL")
    op.execute("UPDATE products SET diameter = 0 WHERE diameter IS NULL")
    with op.batch_alter_table("products") as batch:
        batch.alter_column("mechanism", existing_type=sa.String(length=40), nullable=False)
        batch.alter_column("diameter", existing_type=sa.Integer(), nullable=False, server_default="40")
        previous_defaults = {
            "case_material": (60, "Сталь"),
            "strap_material": (60, "Кожа"),
            "water_resistance": (30, "5 ATM"),
            "crystal": (50, "Сапфировое"),
            "dial_color": (40, "Чёрный"),
            "condition": (30, "Новые"),
            "country": (60, "Швейцария"),
            "gender": (20, "Унисекс"),
            "category": (30, "Повседневные"),
        }
        for name, (length, previous_default) in previous_defaults.items():
            batch.alter_column(
                name,
                existing_type=sa.String(length),
                server_default=previous_default,
            )

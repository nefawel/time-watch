"""Add watch-specific catalog attributes."""
from alembic import op
import sqlalchemy as sa

revision = "0002_watch_attributes"
down_revision = "0001_initial"
branch_labels = None
depends_on = None

def upgrade():
    op.add_column("products", sa.Column("diameter", sa.Integer(), nullable=False, server_default="40"))
    for name, length, default in [
        ("case_material", 60, "Сталь"), ("strap_material", 60, "Кожа"),
        ("water_resistance", 30, "5 ATM"), ("crystal", 50, "Сапфировое"),
        ("dial_color", 40, "Чёрный"), ("condition", 30, "Новые"),
        ("country", 60, "Швейцария"), ("gender", 20, "Унисекс"),
        ("category", 30, "Повседневные"),
    ]:
        op.add_column("products", sa.Column(name, sa.String(length), nullable=False, server_default=default))
    op.add_column("products", sa.Column("featured", sa.Boolean(), nullable=False, server_default=sa.false()))

def downgrade():
    for name in ["featured", "category", "gender", "country", "condition", "dial_color", "crystal", "water_resistance", "strap_material", "case_material", "diameter"]:
        op.drop_column("products", name)

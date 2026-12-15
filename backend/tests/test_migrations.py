from pathlib import Path
import tempfile

from alembic import command
from alembic.config import Config
from sqlalchemy import create_engine, inspect, text


def test_legacy_product_order_and_items_survive_all_migrations():
    from app.config import settings

    backend_dir = Path(__file__).resolve().parents[1]
    previous_database_url = settings.database_url

    with tempfile.TemporaryDirectory() as directory:
        database_path = Path(directory) / "legacy.db"
        database_url = "sqlite:///" + database_path.as_posix()
        settings.database_url = database_url
        config = Config(str(backend_dir / "alembic.ini"))
        engine = create_engine(database_url)

        try:
            command.upgrade(config, "0005_product_collections")
            with engine.begin() as connection:
                connection.execute(text(
                    "INSERT INTO products (name, brand, price, stock, mechanism, image, active) "
                    "VALUES ('Legacy watch', 'Time', 12500, 3, 'automatic', '/assets/legacy.jpg', 1)"
                ))
                connection.execute(text(
                    "INSERT INTO orders (customer_name, phone, status, total) "
                    "VALUES ('Legacy buyer', '123456', 'completed', 12500)"
                ))
                connection.execute(text(
                    "INSERT INTO order_items (order_id, product_id, product_name, unit_price, quantity) "
                    "VALUES (1, 1, 'Time Legacy watch', 12500, 1)"
                ))

            command.upgrade(config, "head")
            with engine.begin() as connection:
                connection.execute(text(
                    "INSERT INTO products (name, brand, price, stock, image) "
                    "VALUES ('Unverified draft', 'Time', 100, 0, '/assets/draft.jpg')"
                ))
            with engine.connect() as connection:
                product = connection.execute(text(
                    "SELECT name, price, stock, specs_verified, mechanism, diameter, reserved_stock, is_demo "
                    "FROM products WHERE id = 1"
                )).one()
                order = connection.execute(text(
                    "SELECT customer_name, total, subtotal, inventory_state FROM orders WHERE id = 1"
                )).one()
                item = connection.execute(text(
                    "SELECT product_name, unit_price, quantity FROM order_items WHERE order_id = 1"
                )).one()
                unspecified = connection.execute(text(
                    "SELECT mechanism, diameter, country, case_material FROM products WHERE id = 2"
                )).one()
                product_columns = {column["name"]: column for column in inspect(connection).get_columns("products")}

            assert product.name == "Legacy watch"
            assert (product.price, product.stock, product.specs_verified, product.mechanism, product.diameter, product.reserved_stock, product.is_demo) == (12500, 3, 0, "automatic", 40, 0, 0)
            assert (order.customer_name, order.total, order.subtotal, order.inventory_state) == ("Legacy buyer", 12500, 12500, "committed")
            assert (item.product_name, item.unit_price, item.quantity) == ("Time Legacy watch", 12500, 1)
            assert unspecified == (None, None, "", "")
            assert product_columns["mechanism"]["nullable"] is True
            assert product_columns["diameter"]["nullable"] is True
        finally:
            engine.dispose()
            settings.database_url = previous_database_url

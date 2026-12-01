"""Insert sample products once into an empty catalog."""
from sqlalchemy import func, select
from app.db import SessionLocal
from app.models import Product

samples = [
    ("Arden", "Monarch Steel", 89900, "automatic"),
    ("Norr", "Chronograph 02", 52900, "quartz"),
    ("Alba", "Soleil Gold", 124900, "automatic"),
    ("Meridian", "Atlantic Blue", 67900, "quartz"),
    ("Voss", "Imperial Gold", 149900, "mechanical"),
    ("Hedlund", "Heritage 1964", 74900, "automatic"),
]

with SessionLocal.begin() as db:
    if db.scalar(select(func.count()).select_from(Product)):
        print("Каталог уже содержит товары; примеры не добавлены.")
    else:
        for i, (brand, name, price, mechanism) in enumerate(samples, 1):
            db.add(Product(brand=brand, name=name, price=price, stock=3, mechanism=mechanism, image=f"/assets/watch-{i:02}.jpg", description="Демонстрационная модель.", active=True))
        print("Добавлено 6 демонстрационных моделей.")

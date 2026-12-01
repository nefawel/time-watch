"""Insert sample products once into an empty catalog."""
from sqlalchemy import func, select
from app.db import SessionLocal
from app.models import Product

samples = [
    ("Arden", "Monarch Steel", 89900, "automatic", 40, "Сталь", "Кожа", "10 ATM", "Сапфировое", "Чёрный", "Швейцария", "Деловые", "Мужские"),
    ("Norr", "Chronograph 02", 52900, "quartz", 42, "Сталь", "Сталь", "10 ATM", "Минеральное", "Синий", "Япония", "Спортивные", "Мужские"),
    ("Alba", "Soleil Gold", 124900, "automatic", 34, "Сталь PVD", "Кожа", "5 ATM", "Сапфировое", "Слоновая кость", "Швейцария", "Подарочные", "Женские"),
    ("Meridian", "Atlantic Blue", 67900, "quartz", 38, "Сталь", "Текстиль", "10 ATM", "Сапфировое", "Синий", "Германия", "Повседневные", "Унисекс"),
    ("Voss", "Imperial Gold", 149900, "mechanical", 41, "Сталь PVD", "Кожа", "5 ATM", "Сапфировое", "Зелёный", "Швейцария", "Деловые", "Унисекс"),
    ("Hedlund", "Heritage 1964", 74900, "automatic", 39, "Сталь", "Кожа", "5 ATM", "Минеральное", "Белый", "Швеция", "Подарочные", "Унисекс"),
]

with SessionLocal.begin() as db:
    if db.scalar(select(func.count()).select_from(Product)):
        print("Каталог уже содержит товары; примеры не добавлены.")
    else:
        for i, (brand, name, price, mechanism, diameter, case_material, strap_material, water_resistance, crystal, dial_color, country, category, gender) in enumerate(samples, 1):
            db.add(Product(brand=brand, name=name, price=price, stock=3, mechanism=mechanism, image=f"/assets/watch-{i:02}.jpg", description="Демонстрационная модель.", active=True, diameter=diameter, case_material=case_material, strap_material=strap_material, water_resistance=water_resistance, crystal=crystal, dial_color=dial_color, country=country, category=category, gender=gender, featured=i <= 3))
        print("Добавлено 6 демонстрационных моделей.")

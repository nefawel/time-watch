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
    ("Serein", "Nocturne 38", 45900, "quartz", 38, "Сталь", "Кожа", "5 ATM", "Сапфировое", "Чёрный", "Франция", "Повседневные", "Женские"),
    ("Kronen", "Pilot Field", 58900, "automatic", 41, "Сталь", "Текстиль", "10 ATM", "Сапфировое", "Зелёный", "Германия", "Спортивные", "Мужские"),
    ("Aster", "Linea Pearl", 63900, "quartz", 32, "Сталь PVD", "Кожа", "5 ATM", "Минеральное", "Белый", "Италия", "Подарочные", "Женские"),
    ("Nordmark", "Arctic 40", 81900, "mechanical", 40, "Титан", "Текстиль", "10 ATM", "Сапфировое", "Синий", "Швеция", "Спортивные", "Унисекс"),
    ("Ravel", "Classique Moon", 98900, "automatic", 39, "Сталь", "Кожа", "5 ATM", "Сапфировое", "Серебристый", "Швейцария", "Деловые", "Женские"),
    ("Boreal", "Diver 300", 112900, "automatic", 42, "Сталь", "Каучук", "30 ATM", "Сапфировое", "Синий", "Япония", "Спортивные", "Мужские"),
    ("Canto", "Roma Verde", 139900, "mechanical", 40, "Бронза", "Кожа", "5 ATM", "Сапфировое", "Зелёный", "Италия", "Деловые", "Унисекс"),
    ("Elara", "Petite Rose", 119900, "automatic", 30, "Сталь PVD", "Кожа", "5 ATM", "Сапфировое", "Розовый", "Швейцария", "Подарочные", "Женские"),
    ("Morrow", "Urban GMT", 159900, "mechanical", 42, "Сталь", "Сталь", "10 ATM", "Сапфировое", "Чёрный", "Германия", "Деловые", "Мужские"),
    ("Vela", "Sienna 36", 39900, "quartz", 36, "Сталь", "Кожа", "5 ATM", "Минеральное", "Коричневый", "Франция", "Повседневные", "Женские"),
    ("Horizon", "Coastline", 72900, "quartz", 40, "Сталь", "Текстиль", "20 ATM", "Сапфировое", "Синий", "Япония", "Спортивные", "Унисекс"),
]

with SessionLocal.begin() as db:
    existing = {name for name in db.scalars(select(Product.name)).all()}
    added = 0
    for i, (brand, name, price, mechanism, diameter, case_material, strap_material, water_resistance, crystal, dial_color, country, category, gender) in enumerate(samples, 1):
        if name in existing:
            continue
        image_number = ((i - 1) % 6) + 1
        db.add(Product(brand=brand, name=name, price=price, stock=3, mechanism=mechanism, image=f"/assets/watch-{image_number:02}.jpg", description="Демонстрационная модель.", active=True, diameter=diameter, case_material=case_material, strap_material=strap_material, water_resistance=water_resistance, crystal=crystal, dial_color=dial_color, country=country, category=category, gender=gender, featured=i <= 3))
        added += 1
    print(f"Добавлено новых моделей: {added}.")

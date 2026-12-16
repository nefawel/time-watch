"""Insert fictional sample products and classify them for local development."""
import sys
from sqlalchemy import select
from app.config import settings
from app.db import SessionLocal
from app.models import PaymentMethod, Product, ShippingMethod

if settings.app_environment != "development":
    print("Демонстрационные товары можно добавлять только при APP_ENVIRONMENT=development.")
    sys.exit(2)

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

# Fictional, development-only products are grouped so every collection page can
# be previewed locally. These assignments never apply to real catalog records.
demo_collections = {
    "Monarch Steel": "monarch-blue",
    "Chronograph 02": "gmt-black",
    "Soleil Gold": "arabic-gold",
    "Atlantic Blue": "monarch-blue",
    "Imperial Gold": "arabic-gold",
    "Heritage 1964": "arabic-gold",
    "Nocturne 38": "datejust-black",
    "Pilot Field": "gmt-black",
    "Linea Pearl": "arabic-gold",
    "Arctic 40": "gmt-black",
    "Classique Moon": "arabic-gold",
    "Diver 300": "gmt-black",
    "Roma Verde": "oak-green",
    "Petite Rose": "datejust-black",
    "Urban GMT": "gmt-black",
    "Sienna 36": "datejust-black",
    "Coastline": "monarch-blue",
}

with SessionLocal.begin() as db:
    # Local checkout options keep the fictional development store usable from
    # product card through order confirmation. They never represent real
    # payment or delivery services and are blocked from production by the
    # development-only guard above.
    demo_shipping_code = "local-demo-pickup"
    demo_payment_code = "local-demo-manual-payment"
    checkout_options_added = 0
    if db.scalar(select(ShippingMethod).where(ShippingMethod.code == demo_shipping_code)) is None:
        db.add(ShippingMethod(
            code=demo_shipping_code,
            name="Демо: самовывоз",
            description="Тестовый вариант для локальной проверки. Реальная доставка не оформляется.",
            price=0,
            provider_code="manual",
            address_required=False,
        ))
        checkout_options_added += 1
    if db.scalar(select(PaymentMethod).where(PaymentMethod.code == demo_payment_code)) is None:
        db.add(PaymentMethod(
            code=demo_payment_code,
            name="Демо: оплата при получении",
            provider_code="manual",
            instructions="Тестовый заказ для локальной разработки. Платёж не выполняется.",
        ))
        checkout_options_added += 1

    current_products = db.scalars(select(Product)).all()
    existing = {product.name for product in current_products}
    added = 0
    updated = 0
    for product in current_products:
        if product.is_demo and product.collection_slug is None and product.name in demo_collections:
            product.collection_slug = demo_collections[product.name]
            updated += 1
    for i, (brand, name, price, mechanism, diameter, case_material, strap_material, water_resistance, crystal, dial_color, country, category, gender) in enumerate(samples, 1):
        if name in existing:
            continue
        image_number = ((i - 1) % 6) + 1
        db.add(Product(brand=brand, name=name, price=price, stock=3, mechanism=mechanism, image=f"/assets/watch-{image_number:02}.jpg", description="Демонстрационная модель для локального макета. Название, цена, остаток и характеристики вымышлены и не предназначены для продажи.", active=True, is_demo=True, specs_verified=True, diameter=diameter, case_material=case_material, strap_material=strap_material, water_resistance=water_resistance, crystal=crystal, dial_color=dial_color, country=country, category=category, gender=gender, featured=i <= 3, collection_slug=demo_collections[name]))
        added += 1
    print(f"Добавлено новых моделей: {added}. Коллекций демо-моделей обновлено: {updated}. Демо-способов оплаты и доставки добавлено: {checkout_options_added}.")

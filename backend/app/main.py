import asyncio
import hashlib
import hmac
import json
import re
import secrets
import uuid
from collections import Counter
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Annotated

from fastapi import Depends, FastAPI, File, Header, HTTPException, Query, Request, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from sqlalchemy import delete, func, or_, select, update
from sqlalchemy.exc import IntegrityError, OperationalError
from sqlalchemy.orm import Session, selectinload

from .account import current_customer, router as account_router
from .admin_auth import require_admin, require_roles, router as admin_auth_router
from .commerce import commit_inventory, expire_reservations, release_inventory, reservation_expiry, reserve_inventory
from .config import get_catalog_background, set_catalog_background, settings
from .db import SessionLocal, get_db
from .models import (
    AdminAuditLog,
    AdminUser,
    Customer,
    InventoryReservation,
    IntegrationEvent,
    Order,
    OrderItem,
    PaymentAttempt,
    PaymentMethod,
    PaymentWebhookEvent,
    Product,
    ProductReview,
    ShippingMethod,
)
from .payments import payment_provider
from .schemas import (
    AdminUserInput,
    CatalogBackgroundInput,
    ManualRefundConfirmation,
    OrderInput,
    OrderOut,
    OrderStatus,
    PaymentMethodInput,
    PaymentWebhook,
    ProductInput,
    ProductOut,
    ReviewInput,
    ReviewStatus,
    ShippingMethodInput,
)
from .security import OriginGuardMiddleware
from .shipping import shipping_quote
from .storage import ASSETS_DIR, get_asset_storage


ALLOWED_MEDIA_TYPES = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "video/mp4": ".mp4",
    "video/webm": ".webm",
    "video/quicktime": ".mov",
}
VIDEO_EXTENSIONS = {".mp4", ".webm", ".mov"}
Db = Annotated[Session, Depends(get_db)]


def expire_batch() -> None:
    with SessionLocal() as db:
        if expire_reservations(db):
            db.commit()


async def reservation_worker() -> None:
    while True:
        await asyncio.sleep(60)
        await asyncio.to_thread(expire_batch)


@asynccontextmanager
async def lifespan(_: FastAPI):
    worker = asyncio.create_task(reservation_worker())
    try:
        yield
    finally:
        worker.cancel()
        try:
            await worker
        except asyncio.CancelledError:
            pass


app = FastAPI(title="Time Watch API", lifespan=lifespan)
app.include_router(account_router)
app.include_router(admin_auth_router)
app.add_middleware(OriginGuardMiddleware)
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=[value.strip() for value in settings.cors_origins.split(",") if value.strip()],
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization", "X-Payment-Signature"],
)


def catalog_background_payload() -> dict:
    url = get_catalog_background()
    return {"url": url, "kind": "video" if url and Path(url).suffix.lower() in VIDEO_EXTENSIONS else ("image" if url else None)}


def is_video_url(url: str | None) -> bool:
    if not url:
        return False
    pathname = url.split("?", 1)[0].split("#", 1)[0]
    return Path(pathname).suffix.lower() in VIDEO_EXTENSIONS


def normalize_product(product: Product) -> Product:
    if not product.gallery:
        product.gallery = [product.image] if product.image and not is_video_url(product.image) else []
    elif product.image and product.image not in product.gallery and not is_video_url(product.image):
        product.image = product.gallery[0]
    product.available_stock = max(0, product.stock - product.reserved_stock)
    if product.mechanism == "":
        product.mechanism = None
    if product.diameter == 0:
        product.diameter = None
    return product


def public_product(product: Product) -> Product:
    normalize_product(product)
    if not product.specs_verified:
        product.mechanism = None
        product.diameter = None
        product.case_material = ""
        product.strap_material = ""
        product.water_resistance = ""
        product.crystal = ""
        product.dial_color = ""
        product.condition = ""
        product.country = ""
        product.gender = ""
        product.category = ""
        product.warranty_terms = ""
    return product


def public_product_filters():
    filters = [Product.active.is_(True)]
    if settings.app_environment == "production":
        filters.append(Product.is_demo.is_(False))
    return filters


def record_admin_action(db: Session, admin: AdminUser, action: str, entity_type: str, entity_id: int | str | None = None, details: dict | None = None) -> None:
    db.add(
        AdminAuditLog(
            admin_user_id=admin.id,
            action=action,
            entity_type=entity_type,
            entity_id=str(entity_id) if entity_id is not None else None,
            details=details or {},
        )
    )


def record_integration_error(db: Session, provider: str, event_type: str, error_code: str, order_id: int | None = None) -> None:
    db.add(IntegrationEvent(provider=provider, event_type=event_type, error_code=error_code, order_id=order_id))
    db.flush()
    stale_ids = db.scalars(select(IntegrationEvent.id).order_by(IntegrationEvent.id.desc()).offset(500)).all()
    if stale_ids:
        db.execute(delete(IntegrationEvent).where(IntegrationEvent.id.in_(stale_ids)))
    db.commit()


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/api/products", response_model=list[ProductOut])
def list_products(db: Db, limit: int | None = Query(default=None, ge=1, le=500), offset: int = Query(default=0, ge=0)):
    query = select(Product).where(*public_product_filters()).order_by(Product.featured.desc(), Product.id)
    if limit is not None:
        query = query.limit(limit).offset(offset)
    return [public_product(product) for product in db.scalars(query).all()]


@app.get("/api/catalog")
def catalog(
    db: Db,
    q: str = Query(default="", max_length=120),
    category: str | None = Query(default=None, max_length=30),
    brand: str | None = Query(default=None, max_length=80),
    mechanism: str | None = Query(default=None, max_length=40),
    gender: str | None = Query(default=None, max_length=20),
    country: str | None = Query(default=None, max_length=60),
    collection: str | None = Query(default=None, max_length=80),
    min_price: int | None = Query(default=None, ge=0),
    max_price: int | None = Query(default=None, ge=0),
    min_diameter: int | None = Query(default=None, ge=20, le=70),
    max_diameter: int | None = Query(default=None, ge=20, le=70),
    case_material: str | None = Query(default=None, max_length=60),
    dial_color: str | None = Query(default=None, max_length=40),
    available: bool | None = None,
    sort: str = Query(default="featured", pattern="^(featured|price_asc|price_desc|name)$"),
    limit: int = Query(default=24, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
):
    filters = public_product_filters()
    if category or mechanism or gender or country or min_diameter is not None or max_diameter is not None or case_material or dial_color:
        filters.append(Product.specs_verified.is_(True))
    if q.strip():
        search = f"%{q.strip()}%"
        filters.append(or_(Product.name.ilike(search), Product.brand.ilike(search), Product.sku.ilike(search)))
    if category:
        filters.append(Product.category == category)
    if brand:
        filters.append(Product.brand == brand)
    if mechanism:
        filters.append(Product.mechanism == mechanism)
    if gender:
        filters.append(Product.gender == gender)
    if country:
        filters.append(Product.country == country)
    if collection:
        filters.append(Product.collection_slug == collection)
    if min_price is not None:
        filters.append(Product.price >= min_price)
    if max_price is not None:
        filters.append(Product.price <= max_price)
    if min_diameter is not None:
        filters.append(Product.diameter >= min_diameter)
    if max_diameter is not None:
        filters.append(Product.diameter <= max_diameter)
    if case_material:
        filters.append(Product.case_material == case_material)
    if dial_color:
        filters.append(Product.dial_color == dial_color)
    if available is True:
        filters.append(Product.stock > Product.reserved_stock)
    elif available is False:
        filters.append(Product.stock <= Product.reserved_stock)

    order_by = {
        "featured": (Product.featured.desc(), Product.id),
        "price_asc": (Product.price, Product.id),
        "price_desc": (Product.price.desc(), Product.id),
        "name": (Product.name, Product.id),
    }[sort]
    total = db.scalar(select(func.count()).select_from(Product).where(*filters)) or 0
    products = db.scalars(select(Product).where(*filters).order_by(*order_by).limit(limit).offset(offset)).all()
    return {"items": [public_product(product) for product in products], "total": total, "limit": limit, "offset": offset}


@app.get("/api/catalog/facets")
def catalog_facets(db: Db):
    products = db.execute(select(Product.brand, Product.country, Product.category, Product.case_material, Product.dial_color, Product.specs_verified).where(*public_product_filters())).all()
    return {
        "brands": sorted({row.brand for row in products if row.brand}),
        "countries": sorted({row.country for row in products if row.specs_verified and row.country}),
        "categories": sorted({row.category for row in products if row.specs_verified and row.category}),
        "case_materials": sorted({row.case_material for row in products if row.specs_verified and row.case_material}),
        "dial_colors": sorted({row.dial_color for row in products if row.specs_verified and row.dial_color}),
    }


@app.get("/api/products/{product_id}", response_model=ProductOut)
def get_product(product_id: int, db: Db):
    product = db.scalar(select(Product).where(Product.id == product_id, *public_product_filters()))
    if not product:
        raise HTTPException(status_code=404, detail="Товар не найден")
    return public_product(product)


@app.get("/api/catalog-background")
def catalog_background():
    return catalog_background_payload()


def checkout_digest(payload: OrderInput, customer: Customer | None) -> str | None:
    if not payload.checkout_key:
        return None
    owner_id = customer.id if customer else "guest"
    return hashlib.sha256(f"{owner_id}:{payload.checkout_key}".encode()).hexdigest()


def checkout_payload_hash(payload: OrderInput) -> str:
    values = payload.model_dump(mode="json", exclude={"checkout_key"})
    canonical = json.dumps(values, sort_keys=True, separators=(",", ":"), ensure_ascii=False)
    return hashlib.sha256(canonical.encode()).hexdigest()


def legacy_checkout_digest(payload: OrderInput, customer: Customer | None) -> str:
    owner_id = customer.id if customer else None
    return hashlib.sha256(f"{owner_id}:{payload.model_dump_json()}".encode()).hexdigest()


def matching_checkout_order(order: Order, payload: OrderInput) -> bool:
    if order.checkout_payload_hash:
        return order.checkout_payload_hash == checkout_payload_hash(payload)

    expected_items = Counter()
    for item in payload.items:
        expected_items[item.product_id] += item.quantity
    stored_items = Counter()
    for item in order.items:
        stored_items[item.product_id] += item.quantity
    return (
        order.customer_name == payload.customer_name.strip()
        and order.phone == payload.phone.strip()
        and (order.address or "") == payload.address.strip()
        and order.shipping_code == payload.shipping_code
        and order.payment_code == payload.payment_code
        and (payload.expected_total is None or order.total == payload.expected_total)
        and stored_items == expected_items
    )


def require_matching_checkout(order: Order, payload: OrderInput) -> None:
    if not matching_checkout_order(order, payload):
        raise HTTPException(status_code=409, detail="Ключ оформления уже использован для другого заказа")


def order_receipt(order: Order) -> dict:
    return {
        "id": order.id,
        "total": order.total,
        "subtotal": order.subtotal,
        "shipping_cost": order.shipping_cost,
        "shipping_name": order.shipping_name,
        "status": order.status,
        "payment_status": order.payment_status,
        "payment_instructions": order.payment_instructions,
    }


@app.get("/api/checkout/options")
def checkout_options(db: Db):
    shipping_methods = db.scalars(select(ShippingMethod).where(ShippingMethod.active.is_(True)).order_by(ShippingMethod.price, ShippingMethod.name)).all()
    payment_methods = db.scalars(select(PaymentMethod).where(PaymentMethod.active.is_(True)).order_by(PaymentMethod.name)).all()
    available_payments = []
    for method in payment_methods:
        if method.provider_code == "manual":
            available_payments.append(method)
        elif method.provider_code == "sandbox" and settings.app_environment in {"development", "test"} and settings.payment_provider == "sandbox":
            available_payments.append(method)
    available_shipping = [
        method for method in shipping_methods
        if method.provider_code == "manual" or (method.provider_code == "sandbox" and settings.app_environment in {"development", "test"})
    ]
    return {
        "shipping_methods": [
            {"code": method.code, "name": method.name, "description": method.description, "price": method.price, "address_required": method.address_required}
            for method in available_shipping
        ],
        "payment_methods": [
            {"code": method.code, "name": method.name, "provider_code": method.provider_code, "instructions": method.instructions}
            for method in available_payments
        ],
        "checkout_ready": bool(available_shipping and available_payments),
        "environment": settings.app_environment,
    }


@app.post("/api/orders/confirmation")
def order_confirmation(payload: OrderInput, db: Db, customer: Annotated[Customer | None, Depends(current_customer)]):
    key = checkout_digest(payload, customer)
    legacy_key = legacy_checkout_digest(payload, customer) if payload.checkout_key else None
    keys = [value for value in (key, legacy_key) if value]
    order = db.scalar(select(Order).where(Order.checkout_key.in_(keys)).options(selectinload(Order.items))) if keys else None
    if order:
        require_matching_checkout(order, payload)
    return order_receipt(order) if order else None


@app.post("/api/orders", status_code=status.HTTP_201_CREATED)
def create_order(payload: OrderInput, db: Db, customer: Annotated[Customer | None, Depends(current_customer)]):
    if expire_reservations(db):
        db.commit()

    key = checkout_digest(payload, customer)
    legacy_key = legacy_checkout_digest(payload, customer) if payload.checkout_key else None
    keys = [value for value in (key, legacy_key) if value]
    previous = db.scalar(select(Order).where(Order.checkout_key.in_(keys)).options(selectinload(Order.items))) if keys else None
    if previous:
        require_matching_checkout(previous, payload)
        return order_receipt(previous)

    if not payload.checkout_key:
        raise HTTPException(status_code=422, detail="Ключ оформления заказа обязателен")
    if not payload.shipping_code or not payload.payment_code:
        raise HTTPException(status_code=422, detail="Выберите способ доставки и оплаты")
    if payload.expected_total is None:
        raise HTTPException(status_code=422, detail="Подтвердите сумму заказа перед оформлением")

    shipping = db.scalar(select(ShippingMethod).where(ShippingMethod.code == payload.shipping_code, ShippingMethod.active.is_(True)))
    payment = db.scalar(select(PaymentMethod).where(PaymentMethod.code == payload.payment_code, PaymentMethod.active.is_(True)))
    if not shipping or not payment:
        raise HTTPException(status_code=409, detail="Выберите доступные способы доставки и оплаты")
    shipping_cost = shipping_quote(shipping, payload.address).amount
    if payment.provider_code == "sandbox":
        payment_provider("sandbox")

    quantities: Counter[int] = Counter()
    for item in payload.items:
        quantities[item.product_id] += item.quantity
    if any(quantity > 20 for quantity in quantities.values()):
        raise HTTPException(status_code=422, detail="Не более 20 единиц одной модели")

    order = Order(
        customer_id=customer.id if customer else None,
        address=payload.address.strip(),
        checkout_key=key,
        checkout_payload_hash=checkout_payload_hash(payload),
        customer_name=payload.customer_name.strip(),
        phone=payload.phone.strip(),
        total=0,
        subtotal=0,
        shipping_code=shipping.code,
        shipping_name=shipping.name,
        shipping_cost=shipping_cost,
        payment_code=payment.code,
        payment_instructions=payment.instructions if payment.provider_code == "manual" else "Тестовая оплата подтверждена автоматически в локальном sandbox.",
        payment_provider=payment.provider_code,
        payment_status="manual_pending" if payment.provider_code == "manual" else "pending",
        status="new",
        inventory_state="none",
    )
    db.add(order)
    try:
        db.flush()
        expires_at = reservation_expiry()
        snapshots = reserve_inventory(db, order, quantities, expires_at)
        for product_id, quantity in sorted(quantities.items()):
            name, brand, price = snapshots[product_id]
            order.subtotal += price * quantity
            order.items.append(OrderItem(product_id=product_id, product_name=f"{brand} {name}", unit_price=price, quantity=quantity))
        order.total = order.subtotal + shipping_cost
        if payload.expected_total != order.total:
            raise HTTPException(status_code=409, detail="Итоговая стоимость изменилась. Проверьте сумму перед подтверждением.")

        if payment.provider_code == "sandbox":
            provider = payment_provider("sandbox")
            result = provider.create_payment(order_id=order.id, amount=order.total, idempotency_key=f"order-{order.id}")
            order.payment_reference = result.reference
            order.payment_status = "paid" if result.status == "succeeded" else "pending"
            db.add(PaymentAttempt(order_id=order.id, provider=provider.code, reference=result.reference, status=result.status, amount=order.total, idempotency_key=f"order-{order.id}"))
            if result.status == "succeeded":
                order.status = "confirmed"
                commit_inventory(db, order)
        db.commit()
        db.refresh(order)
        return order_receipt(order)
    except IntegrityError:
        db.rollback()
        previous = db.scalar(select(Order).where(Order.checkout_key == key).options(selectinload(Order.items))) if key else None
        if previous:
            require_matching_checkout(previous, payload)
            return order_receipt(previous)
        raise HTTPException(status_code=409, detail="Не удалось создать заказ. Повторите попытку.")
    except OperationalError as error:
        db.rollback()
        database_message = str(error.orig).lower()
        database_code = getattr(error.orig, "sqlstate", getattr(error.orig, "pgcode", None))
        if "locked" in database_message or database_code in {"40001", "40P01"}:
            raise HTTPException(status_code=409, detail="Остаток товара изменился во время оформления. Обновите корзину и повторите попытку.") from error
        raise
    except Exception:
        db.rollback()
        raise


@app.post("/api/payments/webhooks/{provider_code}")
async def payment_webhook(provider_code: str, request: Request, db: Db, signature: str | None = Header(default=None, alias="X-Payment-Signature")):
    if provider_code != "sandbox" or settings.app_environment == "production" or settings.payment_provider != "sandbox":
        raise HTTPException(status_code=404, detail="Обработчик провайдера не настроен")
    if not settings.payment_webhook_secret:
        record_integration_error(db, provider_code, "payment_webhook", "missing_webhook_secret")
        raise HTTPException(status_code=503, detail="Секрет webhook не настроен")
    raw_body = await request.body()
    expected = hmac.new(settings.payment_webhook_secret.encode(), raw_body, hashlib.sha256).hexdigest()
    if not signature or not hmac.compare_digest(signature, expected):
        record_integration_error(db, provider_code, "payment_webhook", "invalid_signature")
        raise HTTPException(status_code=401, detail="Подпись webhook недействительна")
    try:
        event = PaymentWebhook.model_validate_json(raw_body)
    except Exception as error:
        record_integration_error(db, provider_code, "payment_webhook", "invalid_payload")
        raise HTTPException(status_code=422, detail="Некорректный формат webhook") from error
    if db.scalar(select(PaymentWebhookEvent.id).where(PaymentWebhookEvent.provider == provider_code, PaymentWebhookEvent.event_id == event.event_id)):
        return {"accepted": True, "duplicate": True}
    order = db.scalar(select(Order).where(Order.id == event.order_id).options(selectinload(Order.items)).with_for_update())
    if not order:
        record_integration_error(db, provider_code, "payment_webhook", "order_not_found")
        raise HTTPException(status_code=404, detail="Заказ не найден")
    attempt = db.scalar(select(PaymentAttempt).where(PaymentAttempt.order_id == order.id, PaymentAttempt.provider == provider_code).order_by(PaymentAttempt.id.desc()))
    if not attempt:
        record_integration_error(db, provider_code, "payment_webhook", "payment_attempt_not_found", order.id)
        raise HTTPException(status_code=409, detail="Платёжная попытка не найдена")
    if event.amount != attempt.amount or event.reference != attempt.reference:
        record_integration_error(db, provider_code, "payment_webhook", "payment_details_mismatch", order.id)
        raise HTTPException(status_code=409, detail="Сумма или ссылка webhook не совпадает с платёжной попыткой")
    outcome = event.outcome
    if order.payment_status in {"paid", "manual_paid", "refunded", "expired"} or order.status == "cancelled":
        outcome = "stale"
    elif event.outcome == "succeeded":
        commit_inventory(db, order)
        order.status = "confirmed"
        order.payment_status = "paid"
        attempt.status = "succeeded"
    else:
        release_inventory(db, order)
        order.status = "cancelled"
        order.payment_status = "failed"
        attempt.status = "failed"
    db.add(PaymentWebhookEvent(provider=provider_code, event_id=event.event_id, order_id=order.id, outcome=outcome))
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        if db.scalar(select(PaymentWebhookEvent.id).where(PaymentWebhookEvent.provider == provider_code, PaymentWebhookEvent.event_id == event.event_id)):
            return {"accepted": True, "duplicate": True}
        raise
    return {"accepted": True, "duplicate": False}


@app.get("/api/products/{product_id}/reviews")
def product_reviews(product_id: int, db: Db):
    rows = db.execute(
        select(ProductReview.rating, ProductReview.title, ProductReview.body, ProductReview.created_at)
        .where(ProductReview.product_id == product_id, ProductReview.status == "approved")
        .order_by(ProductReview.created_at.desc())
    ).all()
    return [
        {"rating": row.rating, "title": row.title, "body": row.body, "created_at": row.created_at, "customer_name": "Покупатель"}
        for row in rows
    ]


@app.post("/api/products/{product_id}/reviews", status_code=201)
def create_review(product_id: int, payload: ReviewInput, db: Db, customer: Annotated[Customer | None, Depends(current_customer)]):
    if customer is None:
        raise HTTPException(status_code=401, detail="Войдите в кабинет, чтобы оставить отзыв")
    purchased = db.scalar(
        select(Order.id)
        .join(OrderItem, OrderItem.order_id == Order.id)
        .where(Order.id == payload.order_id, Order.customer_id == customer.id, Order.status == "completed", OrderItem.product_id == product_id)
    )
    if not purchased:
        raise HTTPException(status_code=403, detail="Отзыв доступен после покупки и получения товара")
    review = ProductReview(product_id=product_id, customer_id=customer.id, order_id=payload.order_id, rating=payload.rating, title=payload.title.strip(), body=payload.body.strip(), status="pending")
    db.add(review)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Отзыв по этой покупке уже отправлен")
    return {"id": review.id, "status": review.status}


@app.get("/api/admin/session", dependencies=[Depends(require_admin)])
def admin_session():
    return {"authorized": True}


@app.get("/api/admin/products", response_model=list[ProductOut], dependencies=[Depends(require_roles("catalog"))])
def admin_products(db: Db):
    return [normalize_product(product) for product in db.scalars(select(Product).order_by(Product.id)).all()]


@app.post("/api/admin/products", response_model=ProductOut, status_code=201, dependencies=[Depends(require_roles("catalog"))])
def add_product(payload: ProductInput, db: Db, admin: Annotated[AdminUser, Depends(require_roles("catalog"))]):
    values = payload.model_dump()
    values["gallery"] = values["gallery"] or ([values["image"]] if values["image"] else [])
    product = Product(**values)
    db.add(product)
    try:
        db.flush()
        record_admin_action(db, admin, "product_created", "product", product.id)
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Артикул уже используется")
    db.refresh(product)
    return normalize_product(product)


@app.put("/api/admin/products/{product_id}", response_model=ProductOut, dependencies=[Depends(require_roles("catalog"))])
def edit_product(product_id: int, payload: ProductInput, db: Db, admin: Annotated[AdminUser, Depends(require_roles("catalog"))]):
    product = db.get(Product, product_id)
    if not product:
        raise HTTPException(status_code=404, detail="Товар не найден")
    values = payload.model_dump()
    values["gallery"] = values["gallery"] or ([values["image"]] if values["image"] else [])
    try:
        updated = db.execute(
            update(Product)
            .where(Product.id == product_id, Product.reserved_stock <= payload.stock)
            .values(**values)
            .returning(Product.id)
        ).first()
        if updated is None:
            raise HTTPException(status_code=409, detail="Остаток не может быть меньше уже зарезервированного количества")
        record_admin_action(db, admin, "product_updated", "product", product.id)
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Артикул уже используется")
    db.refresh(product)
    return normalize_product(product)


@app.delete("/api/admin/products/{product_id}", response_model=ProductOut, dependencies=[Depends(require_roles("catalog"))])
def remove_product_from_catalog(product_id: int, db: Db, admin: Annotated[AdminUser, Depends(require_roles("catalog"))]):
    product = db.get(Product, product_id)
    if not product:
        raise HTTPException(status_code=404, detail="Товар не найден")
    product.active = False
    product.featured = False
    record_admin_action(db, admin, "product_hidden", "product", product.id)
    db.commit()
    db.refresh(product)
    return normalize_product(product)


@app.get("/api/admin/shipping-methods", dependencies=[Depends(require_roles("catalog"))])
def admin_shipping_methods(db: Db):
    return db.scalars(select(ShippingMethod).order_by(ShippingMethod.name)).all()


@app.post("/api/admin/shipping-methods", status_code=201, dependencies=[Depends(require_roles("catalog"))])
def add_shipping_method(payload: ShippingMethodInput, db: Db, admin: Annotated[AdminUser, Depends(require_roles("catalog"))]):
    method = ShippingMethod(**payload.model_dump())
    db.add(method)
    try:
        db.flush()
        record_admin_action(db, admin, "shipping_method_created", "shipping_method", method.code)
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Код способа доставки уже используется")
    db.refresh(method)
    return method


@app.put("/api/admin/shipping-methods/{code}", dependencies=[Depends(require_roles("catalog"))])
def update_shipping_method(code: str, payload: ShippingMethodInput, db: Db, admin: Annotated[AdminUser, Depends(require_roles("catalog"))]):
    method = db.scalar(select(ShippingMethod).where(ShippingMethod.code == code))
    if not method:
        raise HTTPException(status_code=404, detail="Способ доставки не найден")
    for key, value in payload.model_dump().items():
        setattr(method, key, value)
    record_admin_action(db, admin, "shipping_method_updated", "shipping_method", method.code)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Код способа доставки уже используется")
    db.refresh(method)
    return method


@app.delete("/api/admin/shipping-methods/{code}", dependencies=[Depends(require_roles("catalog"))])
def disable_shipping_method(code: str, db: Db, admin: Annotated[AdminUser, Depends(require_roles("catalog"))]):
    method = db.scalar(select(ShippingMethod).where(ShippingMethod.code == code))
    if not method:
        raise HTTPException(status_code=404, detail="Способ доставки не найден")
    method.active = False
    record_admin_action(db, admin, "shipping_method_disabled", "shipping_method", method.code)
    db.commit()
    return {"disabled": True}


@app.get("/api/admin/payment-methods", dependencies=[Depends(require_roles("catalog"))])
def admin_payment_methods(db: Db):
    return db.scalars(select(PaymentMethod).order_by(PaymentMethod.name)).all()


@app.post("/api/admin/payment-methods", status_code=201, dependencies=[Depends(require_roles("catalog"))])
def add_payment_method(payload: PaymentMethodInput, db: Db, admin: Annotated[AdminUser, Depends(require_roles("catalog"))]):
    if payload.provider_code == "sandbox" and settings.app_environment == "production":
        raise HTTPException(status_code=400, detail="Тестовый способ оплаты доступен только в development/test")
    method = PaymentMethod(**payload.model_dump())
    db.add(method)
    try:
        db.flush()
        record_admin_action(db, admin, "payment_method_created", "payment_method", method.code)
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Код способа оплаты уже используется")
    db.refresh(method)
    return method


@app.put("/api/admin/payment-methods/{code}", dependencies=[Depends(require_roles("catalog"))])
def update_payment_method(code: str, payload: PaymentMethodInput, db: Db, admin: Annotated[AdminUser, Depends(require_roles("catalog"))]):
    method = db.scalar(select(PaymentMethod).where(PaymentMethod.code == code))
    if not method:
        raise HTTPException(status_code=404, detail="Способ оплаты не найден")
    if payload.provider_code == "sandbox" and settings.app_environment == "production":
        raise HTTPException(status_code=400, detail="Тестовый способ оплаты доступен только в development/test")
    for key, value in payload.model_dump().items():
        setattr(method, key, value)
    record_admin_action(db, admin, "payment_method_updated", "payment_method", method.code)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Код способа оплаты уже используется")
    db.refresh(method)
    return method


@app.delete("/api/admin/payment-methods/{code}", dependencies=[Depends(require_roles("catalog"))])
def disable_payment_method(code: str, db: Db, admin: Annotated[AdminUser, Depends(require_roles("catalog"))]):
    method = db.scalar(select(PaymentMethod).where(PaymentMethod.code == code))
    if not method:
        raise HTTPException(status_code=404, detail="Способ оплаты не найден")
    method.active = False
    record_admin_action(db, admin, "payment_method_disabled", "payment_method", method.code)
    db.commit()
    return {"disabled": True}


@app.get("/api/admin/users", dependencies=[Depends(require_roles())])
def admin_users(db: Db):
    users = db.scalars(select(AdminUser).order_by(AdminUser.id)).all()
    return [{"id": user.id, "email": user.email, "name": user.name, "role": user.role, "active": user.active} for user in users]


@app.post("/api/admin/users", status_code=201, dependencies=[Depends(require_roles())])
def create_admin_user(payload: AdminUserInput, db: Db, admin: Annotated[AdminUser, Depends(require_roles())]):
    salt = secrets.token_bytes(16)
    from .account import password_digest

    user = AdminUser(email=payload.email, name=payload.name.strip(), role=payload.role, password_hash=f"{salt.hex()}.{password_digest(payload.password, salt)}")
    db.add(user)
    try:
        db.flush()
        record_admin_action(db, admin, "admin_user_created", "admin_user", user.id, {"role": user.role})
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Пользователь с такой почтой уже существует")
    return {"id": user.id, "email": user.email, "name": user.name, "role": user.role, "active": user.active}


@app.patch("/api/admin/users/{user_id}/disable", dependencies=[Depends(require_roles())])
def disable_admin_user(user_id: int, db: Db, admin: Annotated[AdminUser, Depends(require_roles())]):
    user = db.get(AdminUser, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="Пользователь не найден")
    if user.id == admin.id:
        raise HTTPException(status_code=409, detail="Нельзя отключить текущую учётную запись")
    user.active = False
    record_admin_action(db, admin, "admin_user_disabled", "admin_user", user.id)
    db.commit()
    return {"disabled": True}


@app.get("/api/admin/reviews", dependencies=[Depends(require_roles("catalog"))])
def admin_reviews(db: Db, review_status: str = Query(default="pending", pattern="^(pending|approved|rejected|all)$")):
    query = select(ProductReview).order_by(ProductReview.created_at.desc())
    if review_status != "all":
        query = query.where(ProductReview.status == review_status)
    return db.scalars(query).all()


@app.patch("/api/admin/reviews/{review_id}", dependencies=[Depends(require_roles("catalog"))])
def moderate_review(review_id: int, payload: ReviewStatus, db: Db, admin: Annotated[AdminUser, Depends(require_roles("catalog"))]):
    review = db.get(ProductReview, review_id)
    if not review:
        raise HTTPException(status_code=404, detail="Отзыв не найден")
    review.status = payload.status
    record_admin_action(db, admin, "review_moderated", "review", review.id, {"status": payload.status})
    db.commit()
    return {"id": review.id, "status": review.status}


@app.get("/api/admin/catalog-background", dependencies=[Depends(require_roles("catalog"))])
def admin_catalog_background():
    return catalog_background_payload()


@app.put("/api/admin/catalog-background", dependencies=[Depends(require_roles("catalog"))])
def update_catalog_background(payload: CatalogBackgroundInput, db: Db, admin: Annotated[AdminUser, Depends(require_roles("catalog"))]):
    set_catalog_background(payload.url)
    record_admin_action(db, admin, "catalog_background_updated", "catalog_background")
    db.commit()
    return catalog_background_payload()


@app.get("/api/admin/assets", dependencies=[Depends(require_roles("catalog"))])
def admin_assets():
    return get_asset_storage().list()


@app.get("/assets/{filename}")
def serve_local_asset(filename: str):
    if settings.storage_backend != "local":
        raise HTTPException(status_code=404, detail="Медиафайл не найден")

    candidate = Path(filename)
    if candidate.name != filename or candidate.suffix.lower() not in ALLOWED_MEDIA_TYPES.values():
        raise HTTPException(status_code=404, detail="Медиафайл не найден")

    try:
        asset_root = ASSETS_DIR.resolve(strict=True)
        asset_path = (asset_root / filename).resolve(strict=True)
    except OSError as error:
        raise HTTPException(status_code=404, detail="Медиафайл не найден") from error

    if asset_root not in asset_path.parents or not asset_path.is_file():
        raise HTTPException(status_code=404, detail="Медиафайл не найден")

    return FileResponse(asset_path)


def valid_media_signature(content_type: str, content: bytes) -> bool:
    signatures = {
        "image/jpeg": content.startswith(b"\xff\xd8\xff"),
        "image/png": content.startswith(b"\x89PNG\r\n\x1a\n"),
        "image/webp": len(content) >= 12 and content[:4] == b"RIFF" and content[8:12] == b"WEBP",
        "video/mp4": len(content) >= 12 and content[4:8] == b"ftyp",
        "video/quicktime": len(content) >= 12 and content[4:8] == b"ftyp",
        "video/webm": content.startswith(b"\x1a\x45\xdf\xa3"),
    }
    return signatures.get(content_type, False)


@app.post("/api/admin/assets", dependencies=[Depends(require_roles("catalog"))])
async def upload_asset(file: UploadFile = File(...), db: Session = Depends(get_db), admin: AdminUser = Depends(require_roles("catalog"))):
    content_type = file.content_type or ""
    extension = ALLOWED_MEDIA_TYPES.get(content_type)
    if not extension:
        raise HTTPException(status_code=415, detail="Поддерживаются JPG, PNG, WebP, MP4, WebM и MOV")
    is_video = content_type.startswith("video/")
    max_size = 50 * 1024 * 1024 if is_video else 8 * 1024 * 1024
    content = await file.read(max_size + 1)
    if len(content) > max_size:
        raise HTTPException(status_code=413, detail=f"Размер файла не должен превышать {50 if is_video else 8} МБ")
    if not valid_media_signature(content_type, content):
        raise HTTPException(status_code=415, detail="Содержимое файла не соответствует заявленному формату")
    stem = re.sub(r"[^a-zA-Z0-9_-]+", "-", Path(file.filename or "media").stem).strip("-").lower()[:40] or "media"
    filename = f"{stem}-{uuid.uuid4().hex[:12]}{extension}"
    url = get_asset_storage().put(filename, content, content_type)
    record_admin_action(db, admin, "asset_uploaded", "asset", filename, {"kind": "video" if is_video else "image", "size": len(content)})
    db.commit()
    return {"name": filename, "url": url, "size": len(content), "kind": "video" if is_video else "image"}


@app.delete("/api/admin/assets/{filename}", dependencies=[Depends(require_roles("catalog"))])
def delete_asset(filename: str, db: Db, admin: Annotated[AdminUser, Depends(require_roles("catalog"))]):
    if Path(filename).name != filename or Path(filename).suffix.lower() not in ALLOWED_MEDIA_TYPES.values():
        raise HTTPException(status_code=400, detail="Некорректное имя медиафайла")
    candidates = [asset for asset in get_asset_storage().list() if asset["name"] == filename]
    if not candidates:
        raise HTTPException(status_code=404, detail="Медиафайл не найден")
    url = candidates[0]["url"]
    if get_catalog_background() == url:
        raise HTTPException(status_code=409, detail="Файл используется как фон каталога. Сначала замените фон.")
    for product in db.scalars(select(Product)).all():
        used_urls = [product.image, product.video, *(product.gallery or [])]
        if url in used_urls:
            raise HTTPException(status_code=409, detail="Файл используется карточкой товара. Сначала замените его.")
    get_asset_storage().delete(filename)
    record_admin_action(db, admin, "asset_deleted", "asset", filename)
    db.commit()
    return {"deleted": filename}


@app.get("/api/admin/orders", response_model=list[OrderOut], dependencies=[Depends(require_roles("orders"))])
def admin_orders(db: Db):
    if expire_reservations(db):
        db.commit()
    return db.scalars(select(Order).options(selectinload(Order.items)).order_by(Order.id.desc())).all()


@app.get("/api/admin/integration-events", dependencies=[Depends(require_roles("orders"))])
def admin_integration_events(db: Db, limit: int = Query(default=100, ge=1, le=500)):
    events = db.scalars(select(IntegrationEvent).order_by(IntegrationEvent.id.desc()).limit(limit)).all()
    return [
        {
            "id": event.id,
            "provider": event.provider,
            "event_type": event.event_type,
            "error_code": event.error_code,
            "order_id": event.order_id,
            "created_at": event.created_at,
        }
        for event in events
    ]


ORDER_TRANSITIONS = {
    "new": {"confirmed", "cancelled"},
    "confirmed": {"processing", "cancelled"},
    "processing": {"shipped", "completed", "cancelled"},
    "shipped": {"completed"},
    "completed": set(),
    "cancelled": set(),
    "refunded": set(),
}


@app.patch("/api/admin/orders/{order_id}", response_model=OrderOut, dependencies=[Depends(require_roles("orders"))])
def set_order_status(order_id: int, payload: OrderStatus, db: Db, admin: Annotated[AdminUser, Depends(require_roles("orders"))]):
    order = db.scalar(select(Order).where(Order.id == order_id).options(selectinload(Order.items)).with_for_update())
    if not order:
        raise HTTPException(status_code=404, detail="Заказ не найден")
    if payload.status not in ORDER_TRANSITIONS.get(order.status, set()):
        raise HTTPException(status_code=409, detail=f"Нельзя изменить статус с «{order.status}» на «{payload.status}»")
    if payload.status == "confirmed":
        if order.payment_status == "manual_pending":
            order.payment_status = "manual_paid"
        elif order.payment_status != "paid":
            raise HTTPException(status_code=409, detail="Платёж не подтверждён")
        commit_inventory(db, order)
    elif payload.status in {"processing", "shipped", "completed"} and order.payment_status not in {"paid", "manual_paid"}:
        raise HTTPException(status_code=409, detail="Перед обработкой заказа подтвердите оплату")
    elif payload.status == "cancelled":
        if order.payment_status in {"paid", "manual_paid"}:
            if order.payment_provider != "sandbox":
                raise HTTPException(status_code=409, detail="Сначала подтвердите возврат через настроенный платёжный сервис")
            provider = payment_provider("sandbox")
            if not provider.refund(reference=order.payment_reference or "", idempotency_key=f"refund-{order.id}"):
                raise HTTPException(status_code=502, detail="Платёжный сервис не подтвердил возврат")
            order.payment_status = "refunded"
        else:
            order.payment_status = "cancelled"
        release_inventory(db, order, restock_committed=True)
    order.status = payload.status
    if payload.tracking_number is not None:
        order.tracking_number = payload.tracking_number.strip() or None
    record_admin_action(db, admin, "order_status_changed", "order", order.id, {"status": payload.status})
    db.commit()
    db.refresh(order)
    return order


@app.post("/api/admin/orders/{order_id}/refund", response_model=OrderOut, dependencies=[Depends(require_roles("orders"))])
def refund_order(order_id: int, db: Db, admin: Annotated[AdminUser, Depends(require_roles("orders"))]):
    order = db.scalar(select(Order).where(Order.id == order_id).options(selectinload(Order.items)).with_for_update())
    if not order:
        raise HTTPException(status_code=404, detail="Заказ не найден")
    if order.payment_status == "refunded":
        return order
    if order.payment_status not in {"paid", "manual_paid"}:
        raise HTTPException(status_code=409, detail="Для заказа нет подтверждённой оплаты")
    if order.payment_provider != "sandbox":
        raise HTTPException(status_code=409, detail="Ручной возврат нужно подтвердить отдельной операцией")
    provider = payment_provider("sandbox")
    if not provider.refund(reference=order.payment_reference or "", idempotency_key=f"refund-{order.id}"):
        raise HTTPException(status_code=502, detail="Платёжный сервис не подтвердил возврат")
    previous_status = order.status
    order.payment_status = "refunded"
    order.status = "refunded"
    if previous_status not in {"shipped", "completed"}:
        release_inventory(db, order, restock_committed=True)
    record_admin_action(db, admin, "order_refunded", "order", order.id)
    db.commit()
    db.refresh(order)
    return order


@app.post("/api/admin/orders/{order_id}/refund/manual", response_model=OrderOut, dependencies=[Depends(require_roles())])
def confirm_manual_refund(order_id: int, payload: ManualRefundConfirmation, db: Db, admin: Annotated[AdminUser, Depends(require_roles())]):
    if not payload.refund_completed:
        raise HTTPException(status_code=422, detail="Подтвердите, что возврат уже выполнен вне сайта")
    order = db.scalar(select(Order).where(Order.id == order_id).options(selectinload(Order.items)).with_for_update())
    if not order:
        raise HTTPException(status_code=404, detail="Заказ не найден")
    if order.payment_provider != "manual" or order.payment_status != "manual_paid":
        raise HTTPException(status_code=409, detail="Для заказа нет подтверждённого ручного платежа")
    order.status = "refunded"
    order.payment_status = "refunded"
    if payload.restock_received_items:
        release_inventory(db, order, restock_committed=True)
    record_admin_action(db, admin, "manual_refund_confirmed", "order", order.id, {"restock_received_items": payload.restock_received_items})
    db.commit()
    db.refresh(order)
    return order


@app.get("/api/admin/audit-log", dependencies=[Depends(require_roles())])
def admin_audit_log(db: Db, limit: int = Query(default=100, ge=1, le=500)):
    rows = db.scalars(select(AdminAuditLog).order_by(AdminAuditLog.id.desc()).limit(limit)).all()
    return [{"id": row.id, "admin_user_id": row.admin_user_id, "action": row.action, "entity_type": row.entity_type, "entity_id": row.entity_id, "details": row.details, "created_at": row.created_at} for row in rows]

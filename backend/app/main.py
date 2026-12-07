import hashlib
import secrets
import re
from pathlib import Path
from collections import Counter
from typing import Annotated
from fastapi import Depends, FastAPI, File, Header, HTTPException, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError
from .account import router as account_router, current_customer
from sqlalchemy.orm import Session, selectinload
from .config import get_admin_token, get_catalog_background, set_admin_token, set_catalog_background, settings
from .db import get_db
from .models import Customer, Order, OrderItem, Product
from .schemas import AdminKeyInput, CatalogBackgroundInput, OrderInput, OrderOut, OrderStatus, ProductInput, ProductOut

app = FastAPI(title="Time Watch API")
app.include_router(account_router)
app.add_middleware(CORSMiddleware, allow_credentials=True, allow_origins=[x.strip() for x in settings.cors_origins.split(",") if x.strip()], allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"], allow_headers=["Content-Type", "Authorization"])
Db = Annotated[Session, Depends(get_db)]
ASSETS_DIR = Path(__file__).resolve().parents[2] / "frontend" / "public" / "assets"
ALLOWED_MEDIA_TYPES = {"image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp", "video/mp4": ".mp4", "video/webm": ".webm", "video/quicktime": ".mov"}
VIDEO_EXTENSIONS = {".mp4", ".webm", ".mov"}

def catalog_background_payload():
    url = get_catalog_background()
    return {"url": url, "kind": "video" if url and Path(url).suffix.lower() in VIDEO_EXTENSIONS else ("image" if url else None)}

def normalize_product(product: Product):
    if not product.gallery:
        product.gallery = [product.image]
    elif product.image not in product.gallery:
        product.image = product.gallery[0]
    return product

def require_admin(authorization: Annotated[str | None, Header()] = None):
    token = get_admin_token()
    expected = f"Bearer {token}"
    if not token or not authorization or not secrets.compare_digest(authorization, expected):
        raise HTTPException(status_code=401, detail="Требуется доступ администратора")

@app.get("/health")
def health():
    return {"status": "ok"}

@app.get("/api/products", response_model=list[ProductOut])
def list_products(db: Db):
    return [normalize_product(product) for product in db.scalars(select(Product).where(Product.active.is_(True)).order_by(Product.id)).all()]

@app.get("/api/products/{product_id}", response_model=ProductOut)
def get_product(product_id: int, db: Db):
    product = db.scalar(select(Product).where(Product.id == product_id, Product.active.is_(True)))
    if not product:
        raise HTTPException(status_code=404, detail="Товар не найден")
    return normalize_product(product)

@app.get("/api/catalog-background")
def catalog_background():
    return catalog_background_payload()

def checkout_digest(payload: OrderInput, customer: Customer | None):
    if not payload.checkout_key:
        return None
    owner_id = customer.id if customer else None
    return hashlib.sha256(f"{owner_id}:{payload.model_dump_json()}".encode()).hexdigest()

@app.post("/api/orders/confirmation")
def order_confirmation(payload: OrderInput, db: Db, customer: Annotated[Customer | None, Depends(current_customer)]):
    key = checkout_digest(payload, customer)
    order = db.scalar(select(Order).where(Order.checkout_key == key)) if key else None
    return {"id": order.id, "total": order.total, "status": order.status} if order else None

@app.post("/api/orders", status_code=status.HTTP_201_CREATED)
def create_order(payload: OrderInput, db: Db, customer: Annotated[Customer | None, Depends(current_customer)]):
    quantities = Counter()
    for item in payload.items:
        quantities[item.product_id] += item.quantity
    if any(quantity > 20 for quantity in quantities.values()):
        raise HTTPException(status_code=422, detail="Не более 20 единиц одной модели")
    owner_id = customer.id if customer else None
    key = checkout_digest(payload, customer)
    order = Order(customer_id=owner_id, address=payload.address.strip(), checkout_key=key, customer_name=payload.customer_name.strip(), phone=payload.phone.strip(), total=0, status="new")
    if len(order.customer_name) < 2 or len(order.phone) < 5:
        raise HTTPException(status_code=422, detail="Укажите имя и телефон")
    db.add(order)
    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        previous = db.scalar(select(Order).where(Order.checkout_key == key)) if key else None
        if previous:
            return {"id": previous.id, "total": previous.total, "status": previous.status}
        raise
    for product_id in sorted(quantities):
        quantity = quantities[product_id]
        result = db.execute(update(Product).where(Product.id == product_id, Product.active.is_(True), Product.stock >= quantity).values(stock=Product.stock - quantity).returning(Product.name, Product.brand, Product.price))
        product = result.first()
        if not product:
            db.rollback()
            raise HTTPException(status_code=409, detail="Товар недоступен или его количество изменилось. Обновите каталог.")
        order.total += product.price * quantity
        order.items.append(OrderItem(product_id=product_id, product_name=f"{product.brand} {product.name}", unit_price=product.price, quantity=quantity))
    if payload.expected_total is not None and payload.expected_total != order.total:
        db.rollback()
        raise HTTPException(409, "Стоимость изменилась. Проверьте новую сумму перед подтверждением.")
    db.commit()
    db.refresh(order)
    return {"id": order.id, "total": order.total, "status": order.status}

@app.get("/api/admin/products", response_model=list[ProductOut], dependencies=[Depends(require_admin)])
def admin_products(db: Db):
    return [normalize_product(product) for product in db.scalars(select(Product).order_by(Product.id)).all()]

@app.get("/api/admin/session", dependencies=[Depends(require_admin)])
def admin_session():
    return {"authorized": True}

@app.post("/api/admin/products", response_model=ProductOut, status_code=201, dependencies=[Depends(require_admin)])
def add_product(payload: ProductInput, db: Db):
    values = payload.model_dump()
    values["gallery"] = values["gallery"] or [values["image"]]
    product = Product(**values)
    db.add(product)
    db.commit()
    db.refresh(product)
    return product

@app.put("/api/admin/products/{product_id}", response_model=ProductOut, dependencies=[Depends(require_admin)])
def edit_product(product_id: int, payload: ProductInput, db: Db):
    product = db.get(Product, product_id)
    if not product:
        raise HTTPException(status_code=404, detail="Товар не найден")
    values = payload.model_dump()
    values["gallery"] = values["gallery"] or [values["image"]]
    for key, value in values.items():
        setattr(product, key, value)
    db.commit()
    db.refresh(product)
    return normalize_product(product)

@app.delete("/api/admin/products/{product_id}", response_model=ProductOut, dependencies=[Depends(require_admin)])
def remove_product_from_catalog(product_id: int, db: Db):
    product = db.get(Product, product_id)
    if not product:
        raise HTTPException(status_code=404, detail="Товар не найден")
    product.active = False
    product.featured = False
    db.commit()
    db.refresh(product)
    return product

@app.put("/api/admin/access-key", dependencies=[Depends(require_admin)])
def change_admin_key(payload: AdminKeyInput):
    set_admin_token(payload.key)
    return {"updated": True}

@app.get("/api/admin/catalog-background", dependencies=[Depends(require_admin)])
def admin_catalog_background():
    return catalog_background_payload()

@app.put("/api/admin/catalog-background", dependencies=[Depends(require_admin)])
def update_catalog_background(payload: CatalogBackgroundInput):
    set_catalog_background(payload.url)
    return catalog_background_payload()

@app.get("/api/admin/assets", dependencies=[Depends(require_admin)])
def admin_assets():
    ASSETS_DIR.mkdir(parents=True, exist_ok=True)
    return [{"name": item.name, "url": f"/assets/{item.name}", "size": item.stat().st_size, "kind": "video" if item.suffix.lower() in {".mp4", ".webm", ".mov"} else "image"} for item in sorted(ASSETS_DIR.iterdir()) if item.is_file() and item.suffix.lower() in ALLOWED_MEDIA_TYPES.values()]

@app.post("/api/admin/assets", dependencies=[Depends(require_admin)])
async def upload_asset(file: UploadFile = File(...)):
    extension = ALLOWED_MEDIA_TYPES.get(file.content_type or "")
    if not extension:
        raise HTTPException(status_code=415, detail="Поддерживаются JPG, PNG, WebP, MP4, WebM и MOV")
    content = await file.read()
    max_size = 50 * 1024 * 1024 if file.content_type.startswith("video/") else 8 * 1024 * 1024
    if len(content) > max_size:
        raise HTTPException(status_code=413, detail=f"Размер файла не должен превышать {50 if file.content_type.startswith('video/') else 8} МБ")
    original = Path(file.filename or "photo").stem
    safe_name = re.sub(r"[^a-zA-Z0-9_-]+", "-", original).strip("-").lower() or "photo"
    target = ASSETS_DIR / f"{safe_name}{extension}"
    counter = 1
    while target.exists():
        target = ASSETS_DIR / f"{safe_name}-{counter}{extension}"
        counter += 1
    ASSETS_DIR.mkdir(parents=True, exist_ok=True)
    target.write_bytes(content)
    return {"name": target.name, "url": f"/assets/{target.name}", "size": len(content), "kind": "video" if file.content_type.startswith("video/") else "image"}

@app.delete("/api/admin/assets/{filename}", dependencies=[Depends(require_admin)])
def delete_asset(filename: str, db: Db):
    if Path(filename).name != filename or Path(filename).suffix.lower() not in ALLOWED_MEDIA_TYPES.values():
        raise HTTPException(status_code=400, detail="Некорректное имя изображения")
    url = f"/assets/{filename}"
    if get_catalog_background() == url:
        raise HTTPException(status_code=409, detail="Это изображение используется как фон каталога. Сначала выберите другой фон.")
    for product in db.scalars(select(Product)).all():
        if product.image == url or product.video == url or url in (product.gallery or []):
            raise HTTPException(status_code=409, detail="Медиафайл используется товаром. Сначала замените его в карточке товара.")
    target = ASSETS_DIR / filename
    if not target.is_file():
        raise HTTPException(status_code=404, detail="Изображение не найдено")
    target.unlink()
    return {"deleted": filename}

@app.get("/api/admin/orders", response_model=list[OrderOut], dependencies=[Depends(require_admin)])
def admin_orders(db: Db):
    return db.scalars(select(Order).options(selectinload(Order.items)).order_by(Order.id.desc())).all()

@app.patch("/api/admin/orders/{order_id}", response_model=OrderOut, dependencies=[Depends(require_admin)])
def set_order_status(order_id: int, payload: OrderStatus, db: Db):
    order = db.get(Order, order_id)
    if not order:
        raise HTTPException(status_code=404, detail="Заказ не найден")
    order.status = payload.status
    db.commit()
    db.refresh(order)
    return order

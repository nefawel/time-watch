import secrets
from collections import Counter
from typing import Annotated
from fastapi import Depends, FastAPI, Header, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import select, update
from sqlalchemy.orm import Session, selectinload
from .config import settings
from .db import get_db
from .models import Order, OrderItem, Product
from .schemas import OrderInput, OrderOut, OrderStatus, ProductInput, ProductOut

app = FastAPI(title="Time Watch API")
app.add_middleware(CORSMiddleware, allow_origins=[x.strip() for x in settings.cors_origins.split(",") if x.strip()], allow_methods=["GET", "POST", "PUT", "PATCH"], allow_headers=["Content-Type", "Authorization"])
Db = Annotated[Session, Depends(get_db)]

def require_admin(authorization: Annotated[str | None, Header()] = None):
    expected = f"Bearer {settings.admin_token}"
    if not settings.admin_token or not authorization or not secrets.compare_digest(authorization, expected):
        raise HTTPException(status_code=401, detail="Требуется доступ администратора")

@app.get("/health")
def health():
    return {"status": "ok"}

@app.get("/api/products", response_model=list[ProductOut])
def list_products(db: Db):
    return db.scalars(select(Product).where(Product.active.is_(True)).order_by(Product.id)).all()

@app.get("/api/products/{product_id}", response_model=ProductOut)
def get_product(product_id: int, db: Db):
    product = db.scalar(select(Product).where(Product.id == product_id, Product.active.is_(True)))
    if not product:
        raise HTTPException(status_code=404, detail="Товар не найден")
    return product

@app.post("/api/orders", status_code=status.HTTP_201_CREATED)
def create_order(payload: OrderInput, db: Db):
    quantities = Counter()
    for item in payload.items:
        quantities[item.product_id] += item.quantity
    if any(quantity > 20 for quantity in quantities.values()):
        raise HTTPException(status_code=422, detail="Не более 20 единиц одной модели")
    order = Order(customer_name=payload.customer_name.strip(), phone=payload.phone.strip(), total=0, status="new")
    if len(order.customer_name) < 2 or len(order.phone) < 5:
        raise HTTPException(status_code=422, detail="Укажите имя и телефон")
    for product_id in sorted(quantities):
        quantity = quantities[product_id]
        result = db.execute(update(Product).where(Product.id == product_id, Product.active.is_(True), Product.stock >= quantity).values(stock=Product.stock - quantity).returning(Product.name, Product.brand, Product.price))
        product = result.first()
        if not product:
            db.rollback()
            raise HTTPException(status_code=409, detail="Товар недоступен или его количество изменилось. Обновите каталог.")
        order.total += product.price * quantity
        order.items.append(OrderItem(product_id=product_id, product_name=f"{product.brand} {product.name}", unit_price=product.price, quantity=quantity))
    db.add(order)
    db.commit()
    db.refresh(order)
    return {"id": order.id, "total": order.total, "status": order.status}

@app.get("/api/admin/products", response_model=list[ProductOut], dependencies=[Depends(require_admin)])
def admin_products(db: Db):
    return db.scalars(select(Product).order_by(Product.id)).all()

@app.post("/api/admin/products", response_model=ProductOut, status_code=201, dependencies=[Depends(require_admin)])
def add_product(payload: ProductInput, db: Db):
    product = Product(**payload.model_dump())
    db.add(product)
    db.commit()
    db.refresh(product)
    return product

@app.put("/api/admin/products/{product_id}", response_model=ProductOut, dependencies=[Depends(require_admin)])
def edit_product(product_id: int, payload: ProductInput, db: Db):
    product = db.get(Product, product_id)
    if not product:
        raise HTTPException(status_code=404, detail="Товар не найден")
    for key, value in payload.model_dump().items():
        setattr(product, key, value)
    db.commit()
    db.refresh(product)
    return product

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

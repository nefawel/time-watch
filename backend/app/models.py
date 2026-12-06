from datetime import datetime
from sqlalchemy import Boolean, CheckConstraint, DateTime, ForeignKey, Integer, JSON, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship
from .db import Base

class Product(Base):
    __tablename__ = "products"
    __table_args__ = (CheckConstraint("price >= 0", name="ck_product_price"), CheckConstraint("stock >= 0", name="ck_product_stock"))
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(120))
    brand: Mapped[str] = mapped_column(String(80))
    description: Mapped[str] = mapped_column(Text, default="")
    price: Mapped[int] = mapped_column(Integer)
    stock: Mapped[int] = mapped_column(Integer)
    mechanism: Mapped[str] = mapped_column(String(40))
    image: Mapped[str] = mapped_column(String(255))
    gallery: Mapped[list[str]] = mapped_column(JSON, default=list)
    video: Mapped[str | None] = mapped_column(String(255), nullable=True, default=None)
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    diameter: Mapped[int] = mapped_column(Integer, default=40)
    case_material: Mapped[str] = mapped_column(String(60), default="Сталь")
    strap_material: Mapped[str] = mapped_column(String(60), default="Кожа")
    water_resistance: Mapped[str] = mapped_column(String(30), default="5 ATM")
    crystal: Mapped[str] = mapped_column(String(50), default="Сапфировое")
    dial_color: Mapped[str] = mapped_column(String(40), default="Чёрный")
    condition: Mapped[str] = mapped_column(String(30), default="Новые")
    country: Mapped[str] = mapped_column(String(60), default="Швейцария")
    gender: Mapped[str] = mapped_column(String(20), default="Унисекс")
    category: Mapped[str] = mapped_column(String(30), default="Повседневные")
    collection_slug: Mapped[str | None] = mapped_column(String(80), nullable=True, default=None)
    featured: Mapped[bool] = mapped_column(Boolean, default=False)

class Customer(Base):
    __tablename__ = "customers"
    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(254), unique=True)
    password_hash: Mapped[str] = mapped_column(String(180))
    name: Mapped[str] = mapped_column(String(120))
    phone: Mapped[str] = mapped_column(String(40), default="")
    address: Mapped[str] = mapped_column(String(500), default="")

class CustomerSession(Base):
    __tablename__ = "customer_sessions"
    digest: Mapped[str] = mapped_column(String(64), primary_key=True)
    customer_id: Mapped[int] = mapped_column(ForeignKey("customers.id"))
    expires: Mapped[int] = mapped_column(Integer)

class Order(Base):
    __tablename__ = "orders"
    id: Mapped[int] = mapped_column(primary_key=True)
    customer_id: Mapped[int | None] = mapped_column(ForeignKey("customers.id"), index=True)
    address: Mapped[str | None] = mapped_column(String(500))
    checkout_key: Mapped[str | None] = mapped_column(String(64), unique=True)
    customer_name: Mapped[str] = mapped_column(String(120))
    phone: Mapped[str] = mapped_column(String(40))
    status: Mapped[str] = mapped_column(String(30), default="new")
    total: Mapped[int] = mapped_column(Integer)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    items: Mapped[list["OrderItem"]] = relationship(cascade="all, delete-orphan")

class OrderItem(Base):
    __tablename__ = "order_items"
    id: Mapped[int] = mapped_column(primary_key=True)
    order_id: Mapped[int] = mapped_column(ForeignKey("orders.id"))
    product_id: Mapped[int] = mapped_column(ForeignKey("products.id"))
    product_name: Mapped[str] = mapped_column(String(200))
    unit_price: Mapped[int] = mapped_column(Integer)
    quantity: Mapped[int] = mapped_column(Integer)

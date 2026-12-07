from datetime import datetime
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field

class ProductInput(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    brand: str = Field(min_length=1, max_length=80)
    description: str = Field(default="", max_length=5000)
    price: int = Field(ge=0, le=100_000_000)
    stock: int = Field(ge=0, le=100_000)
    mechanism: Literal["automatic", "quartz", "mechanical"]
    image: str = Field(default="/assets/watch-01.jpg", max_length=255, pattern=r"^/assets/[a-zA-Z0-9._-]+$")
    gallery: list[str] = Field(default_factory=list, max_length=10)
    video: str | None = Field(default=None, max_length=255, pattern=r"^/assets/[a-zA-Z0-9._-]+$")
    active: bool = True
    diameter: int = Field(default=40, ge=20, le=70)
    case_material: str = Field(default="Сталь", max_length=60)
    strap_material: str = Field(default="Кожа", max_length=60)
    water_resistance: str = Field(default="5 ATM", max_length=30)
    crystal: str = Field(default="Сапфировое", max_length=50)
    dial_color: str = Field(default="Чёрный", max_length=40)
    condition: str = Field(default="Новые", max_length=30)
    country: str = Field(default="Швейцария", max_length=60)
    gender: str = Field(default="Унисекс", max_length=20)
    category: str = Field(default="Повседневные", max_length=30)
    collection_slug: str | None = Field(default=None, max_length=80, pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
    featured: bool = False

class ProductOut(ProductInput):
    model_config = ConfigDict(from_attributes=True)
    id: int

class AdminKeyInput(BaseModel):
    key: str = Field(min_length=8, max_length=128)

class CatalogBackgroundInput(BaseModel):
    url: str | None = Field(default=None, max_length=255, pattern=r"^/assets/[a-zA-Z0-9._-]+$")

class CartItem(BaseModel):
    product_id: int = Field(gt=0)
    quantity: int = Field(ge=1, le=20)

class OrderInput(BaseModel):
    expected_total: int | None = Field(default=None, ge=0)
    address: str = Field(default="", max_length=500)
    checkout_key: str | None = Field(default=None, pattern=r"^[0-9a-fA-F-]{36}$")
    customer_name: str = Field(min_length=2, max_length=120)
    phone: str = Field(min_length=5, max_length=40)
    items: list[CartItem] = Field(min_length=1, max_length=50)

class OrderItemOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    product_name: str
    unit_price: int
    quantity: int

class OrderOut(BaseModel):
    address: str | None = None
    model_config = ConfigDict(from_attributes=True)
    id: int
    customer_name: str
    phone: str
    status: str
    total: int
    created_at: datetime
    items: list[OrderItemOut]

class OrderStatus(BaseModel):
    status: Literal["new", "confirmed", "completed"]

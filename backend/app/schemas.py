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
    active: bool = True

class ProductOut(ProductInput):
    model_config = ConfigDict(from_attributes=True)
    id: int

class CartItem(BaseModel):
    product_id: int = Field(gt=0)
    quantity: int = Field(ge=1, le=20)

class OrderInput(BaseModel):
    customer_name: str = Field(min_length=2, max_length=120)
    phone: str = Field(min_length=5, max_length=40)
    items: list[CartItem] = Field(min_length=1, max_length=50)

class OrderItemOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    product_name: str
    unit_price: int
    quantity: int

class OrderOut(BaseModel):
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

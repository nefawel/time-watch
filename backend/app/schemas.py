from datetime import datetime
import re
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

class ProductInput(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    brand: str = Field(min_length=1, max_length=80)
    description: str = Field(default="", max_length=5000)
    price: int = Field(ge=0, le=100_000_000)
    stock: int = Field(ge=0, le=100_000)
    specs_verified: bool = False
    mechanism: Literal["automatic", "quartz", "mechanical"] | None = None
    image: str = Field(default="", max_length=255)
    gallery: list[str] = Field(default_factory=list, max_length=10)
    video: str | None = Field(default=None, max_length=255)
    active: bool = True
    diameter: int | None = Field(default=None, ge=20, le=70)
    case_material: str = Field(default="", max_length=60)
    strap_material: str = Field(default="", max_length=60)
    water_resistance: str = Field(default="", max_length=30)
    crystal: str = Field(default="", max_length=50)
    dial_color: str = Field(default="", max_length=40)
    condition: str = Field(default="", max_length=30)
    country: str = Field(default="", max_length=60)
    gender: str = Field(default="", max_length=20)
    category: str = Field(default="", max_length=30)
    collection_slug: str | None = Field(default=None, max_length=80, pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
    featured: bool = False
    sku: str | None = Field(default=None, max_length=80, pattern=r"^[A-Za-z0-9._/-]+$")
    seo_title: str | None = Field(default=None, max_length=160)
    seo_description: str | None = Field(default=None, max_length=320)
    warranty_terms: str = Field(default="", max_length=1000)

    @field_validator("image")
    @classmethod
    def valid_image_url(cls, value: str) -> str:
        if value == "":
            return value
        if value.startswith("/assets/") and re.fullmatch(r"/assets/[a-zA-Z0-9._-]+", value):
            return value
        if value.startswith("https://") and len(value) <= 255:
            return value
        raise ValueError("Укажите путь /assets/… или HTTPS-ссылку")

    @field_validator("video")
    @classmethod
    def valid_video_url(cls, value: str | None) -> str | None:
        if value is None or value == "":
            return None
        if value.startswith("/assets/") and re.fullmatch(r"/assets/[a-zA-Z0-9._-]+", value):
            return value
        if value.startswith("https://") and len(value) <= 255:
            return value
        raise ValueError("Укажите путь /assets/… или HTTPS-ссылку")

    @field_validator("gallery")
    @classmethod
    def valid_gallery_urls(cls, values: list[str]) -> list[str]:
        for value in values:
            if len(value) > 255:
                raise ValueError("Ссылка на фото не должна превышать 255 символов")
            if not ((value.startswith("/assets/") and re.fullmatch(r"/assets/[a-zA-Z0-9._-]+", value)) or value.startswith("https://")):
                raise ValueError("Галерея принимает локальные пути /assets/… или HTTPS-ссылки")
        return values

    @model_validator(mode="after")
    def active_product_requires_image(self):
        if self.active and not self.image:
            raise ValueError("Для опубликованного товара загрузите фотографию")
        return self

class ProductOut(ProductInput):
    model_config = ConfigDict(from_attributes=True)
    id: int
    is_demo: bool = False
    reserved_stock: int = 0
    available_stock: int = 0

class CatalogBackgroundInput(BaseModel):
    url: str | None = Field(default=None, max_length=255)

    @field_validator("url")
    @classmethod
    def valid_background_url(cls, value: str | None) -> str | None:
        if value is None or value == "":
            return None
        if (value.startswith("/assets/") and re.fullmatch(r"/assets/[a-zA-Z0-9._-]+", value)) or value.startswith("https://"):
            return value
        raise ValueError("Укажите путь /assets/… или HTTPS-ссылку")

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
    shipping_code: str | None = Field(default=None, max_length=80)
    payment_code: str | None = Field(default=None, max_length=80)

class OrderItemOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    product_id: int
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
    subtotal: int = 0
    shipping_code: str | None = None
    shipping_name: str | None = None
    shipping_cost: int = 0
    payment_code: str | None = None
    payment_instructions: str = ""
    payment_status: str = "manual_pending"
    inventory_state: str = "committed"
    tracking_number: str | None = None
    created_at: datetime
    items: list[OrderItemOut]

class OrderStatus(BaseModel):
    status: Literal["new", "confirmed", "processing", "shipped", "completed", "cancelled", "refunded"]
    tracking_number: str | None = Field(default=None, max_length=120)


class ManualRefundConfirmation(BaseModel):
    refund_completed: bool
    restock_received_items: bool = False


class ShippingMethodInput(BaseModel):
    code: str = Field(min_length=2, max_length=80, pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
    name: str = Field(min_length=2, max_length=120)
    description: str = Field(default="", max_length=500)
    price: int = Field(ge=0, le=100_000_000)
    provider_code: Literal["manual", "sandbox"] = "manual"
    address_required: bool = True
    active: bool = True


class PaymentMethodInput(BaseModel):
    code: str = Field(min_length=2, max_length=80, pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
    name: str = Field(min_length=2, max_length=120)
    provider_code: Literal["manual", "sandbox"]
    instructions: str = Field(default="", max_length=1000)
    active: bool = True


class ReviewInput(BaseModel):
    order_id: int = Field(gt=0)
    rating: int = Field(ge=1, le=5)
    title: str = Field(default="", max_length=120)
    body: str = Field(min_length=10, max_length=3000)


class ReviewStatus(BaseModel):
    status: Literal["approved", "rejected"]


class AdminUserInput(BaseModel):
    email: str = Field(max_length=254)
    name: str = Field(min_length=2, max_length=120)
    password: str = Field(min_length=12, max_length=128)
    role: Literal["catalog", "orders"]

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        email = value.strip().casefold()
        if not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", email):
            raise ValueError("Введите адрес электронной почты")
        return email


class PaymentWebhook(BaseModel):
    event_id: str = Field(min_length=1, max_length=200)
    order_id: int = Field(gt=0)
    amount: int = Field(ge=0)
    reference: str = Field(min_length=1, max_length=200)
    outcome: Literal["succeeded", "failed"]

from dataclasses import dataclass
from typing import Protocol

from fastapi import HTTPException

from .config import settings
from .models import ShippingMethod


@dataclass(frozen=True)
class ShippingQuote:
    amount: int
    description: str


class ShippingProvider(Protocol):
    code: str

    def quote(self, method: ShippingMethod, address: str) -> ShippingQuote: ...


class FlatRateShippingProvider:
    code = "manual"

    def quote(self, method: ShippingMethod, address: str) -> ShippingQuote:
        if method.address_required and len(address.strip()) < 5:
            raise HTTPException(status_code=422, detail="Укажите адрес доставки")
        return ShippingQuote(amount=method.price, description=method.description)


class SandboxShippingProvider(FlatRateShippingProvider):
    code = "sandbox"

    def quote(self, method: ShippingMethod, address: str) -> ShippingQuote:
        if settings.app_environment == "production":
            raise HTTPException(status_code=503, detail="Тестовая доставка недоступна в production")
        return super().quote(method, address)


def shipping_quote(method: ShippingMethod, address: str) -> ShippingQuote:
    if method.provider_code == "manual":
        return FlatRateShippingProvider().quote(method, address)
    if method.provider_code == "sandbox":
        return SandboxShippingProvider().quote(method, address)
    raise HTTPException(status_code=503, detail="Провайдер доставки не настроен")

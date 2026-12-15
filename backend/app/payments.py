from dataclasses import dataclass
from typing import Protocol
import uuid

from fastapi import HTTPException

from .config import settings


@dataclass(frozen=True)
class PaymentResult:
    status: str
    reference: str


class PaymentProvider(Protocol):
    code: str

    def create_payment(self, *, order_id: int, amount: int, idempotency_key: str) -> PaymentResult: ...

    def refund(self, *, reference: str, idempotency_key: str) -> bool: ...


class SandboxPaymentProvider:
    """Local-only deterministic payment simulator. It never contacts a processor."""

    code = "sandbox"

    def create_payment(self, *, order_id: int, amount: int, idempotency_key: str) -> PaymentResult:
        return PaymentResult(status="succeeded", reference=f"sandbox-{order_id}-{uuid.uuid4().hex}")

    def refund(self, *, reference: str, idempotency_key: str) -> bool:
        return reference.startswith("sandbox-")


def payment_provider(code: str) -> PaymentProvider:
    if code == "sandbox" and settings.app_environment in {"development", "test"} and settings.payment_provider == "sandbox":
        return SandboxPaymentProvider()
    raise HTTPException(status_code=503, detail="Платёжный провайдер не настроен для этого окружения")

from collections import Counter
from datetime import datetime, timedelta, timezone

from fastapi import HTTPException
from sqlalchemy import select, update
from sqlalchemy.orm import Session, selectinload

from .config import settings
from .models import InventoryReservation, Order, OrderItem, Product


def reserve_inventory(db: Session, order: Order, quantities: Counter[int], expires_at: datetime) -> dict[int, tuple[str, str, int]]:
    snapshots: dict[int, tuple[str, str, int]] = {}
    for product_id, quantity in sorted(quantities.items()):
        result = db.execute(
            update(Product)
            .where(
                Product.id == product_id,
                Product.active.is_(True),
                Product.stock - Product.reserved_stock >= quantity,
            )
            .values(reserved_stock=Product.reserved_stock + quantity)
            .returning(Product.name, Product.brand, Product.price)
        )
        row = result.first()
        if row is None:
            raise HTTPException(status_code=409, detail="Товар недоступен или количество изменилось. Обновите корзину.")
        snapshots[product_id] = (row.name, row.brand, row.price)
        db.add(
            InventoryReservation(
                order_id=order.id,
                product_id=product_id,
                quantity=quantity,
                status="reserved",
                expires_at=expires_at,
            )
        )
    order.reservation_expires_at = expires_at
    order.inventory_state = "reserved"
    return snapshots


def commit_inventory(db: Session, order: Order) -> None:
    reservations = db.scalars(
        select(InventoryReservation)
        .where(InventoryReservation.order_id == order.id, InventoryReservation.status == "reserved")
        .with_for_update()
    ).all()
    for reservation in reservations:
        result = db.execute(
            update(Product)
            .where(
                Product.id == reservation.product_id,
                Product.stock >= reservation.quantity,
                Product.reserved_stock >= reservation.quantity,
            )
            .values(
                stock=Product.stock - reservation.quantity,
                reserved_stock=Product.reserved_stock - reservation.quantity,
            )
        )
        if result.rowcount != 1:
            raise HTTPException(status_code=409, detail="Остаток изменился. Заказ нельзя подтвердить.")
        reservation.status = "committed"
    if reservations:
        order.inventory_state = "committed"
        order.reservation_expires_at = None


def release_inventory(db: Session, order: Order, *, restock_committed: bool = False) -> None:
    reservations = db.scalars(
        select(InventoryReservation)
        .where(InventoryReservation.order_id == order.id)
        .with_for_update()
    ).all()
    if reservations:
        for reservation in reservations:
            if reservation.status == "reserved":
                db.execute(
                    update(Product)
                    .where(Product.id == reservation.product_id, Product.reserved_stock >= reservation.quantity)
                    .values(reserved_stock=Product.reserved_stock - reservation.quantity)
                )
                reservation.status = "released"
            elif reservation.status == "committed" and restock_committed:
                db.execute(
                    update(Product)
                    .where(Product.id == reservation.product_id)
                    .values(stock=Product.stock + reservation.quantity)
                )
                reservation.status = "returned"
        order.inventory_state = "returned" if restock_committed else "released"
    elif order.inventory_state == "committed" and restock_committed:
        # Existing orders predate reservation records. Their stock was deducted at checkout.
        items = db.execute(select(OrderItem.product_id, OrderItem.quantity).where(OrderItem.order_id == order.id)).all()
        for product_id, quantity in items:
            db.execute(update(Product).where(Product.id == product_id).values(stock=Product.stock + quantity))
        order.inventory_state = "returned"
    else:
        order.inventory_state = "released"
    order.reservation_expires_at = None


def expire_reservations(db: Session) -> int:
    now = datetime.now(timezone.utc)
    orders = db.scalars(
        select(Order)
        .where(
            Order.inventory_state == "reserved",
            Order.reservation_expires_at <= now,
            Order.status.in_(["new", "confirmed"]),
        )
        .options(selectinload(Order.items))
        .with_for_update()
    ).all()
    for order in orders:
        release_inventory(db, order)
        order.status = "cancelled"
        order.payment_status = "expired"
    return len(orders)


def reservation_expiry() -> datetime:
    minutes = max(5, min(settings.reservation_minutes, 240))
    return datetime.now(timezone.utc) + timedelta(minutes=minutes)

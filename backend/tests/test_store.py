import os
import tempfile
from pathlib import Path
from uuid import uuid4

test_dir = tempfile.TemporaryDirectory()
os.environ["DATABASE_URL"] = "sqlite:///" + str(Path(test_dir.name) / "test.db").replace("\\", "/")
os.environ["APP_ENVIRONMENT"] = "test"
os.environ["PAYMENT_PROVIDER"] = "unconfigured"

from fastapi.testclient import TestClient
from app.db import Base, engine, SessionLocal
from app.account import password_digest
from app.models import AdminUser, PaymentMethod, Product, ShippingMethod
from app.main import app

from app import config
config.CATALOG_BACKGROUND_FILE = Path(test_dir.name) / ".catalog-background"

Base.metadata.create_all(engine)
client = TestClient(app)
headers = {"Authorization": "Bearer test-admin-token"}

with SessionLocal.begin() as db:
    salt = b"time-watch-test-salt"
    db.add(AdminUser(email="owner@example.test", name="Owner", role="owner", password_hash=f"{salt.hex()}.{password_digest('test-admin-password', salt)}"))
    db.add(ShippingMethod(code="test-shipping", name="Тестовая доставка", description="Тестовый тариф", price=500, provider_code="manual"))
    db.add(PaymentMethod(code="test-payment", name="Ручная оплата", provider_code="manual", instructions="Оплата подтверждается магазином."))

def teardown_module():
    client.close()
    engine.dispose()
    test_dir.cleanup()

def test_catalog_order_and_admin():
    product = {"name": "Test", "brand": "Time", "description": "", "price": 12000, "stock": 2, "mechanism": "quartz", "image": "/assets/watch-01.jpg", "active": True}
    assert client.post("/api/admin/products", json=product).status_code == 401
    assert client.post("/api/admin/products", json=product, headers=headers).status_code == 401
    assert client.post("/api/admin/auth/login", json={"email": "owner@example.test", "password": "test-admin-password"}).status_code == 200
    result = client.post("/api/admin/products", json=product)
    assert result.status_code == 201
    product_id = result.json()["id"]
    assert client.get("/api/products").json()[0]["available_stock"] == 2
    assert client.get(f"/api/products/{product_id}").json()["name"] == "Test"
    assert client.get("/api/products/99999").status_code == 404
    order = {"customer_name": "Покупатель", "phone": "+70000000000", "address": "Тестовая улица, 1", "checkout_key": str(uuid4()), "expected_total": 24500, "shipping_code": "test-shipping", "payment_code": "test-payment", "items": [{"product_id": product_id, "quantity": 2}]}
    result = client.post("/api/orders", json=order)
    assert result.status_code == 201
    assert result.json()["total"] == 24500
    assert client.get("/api/products").json()[0]["available_stock"] == 0
    assert client.post("/api/orders", json=order).json()["id"] == result.json()["id"]
    orders = client.get("/api/admin/orders").json()
    assert len(orders) == 1 and orders[0]["items"][0]["unit_price"] == 12000
    assert client.patch(f"/api/admin/orders/{orders[0]['id']}", json={"status": "confirmed"}).json()["status"] == "confirmed"
    assert client.get("/api/products").json()[0]["stock"] == 0
    product["active"] = False
    assert client.put(f"/api/admin/products/{product_id}", json=product).status_code == 200
    assert client.get(f"/api/products/{product_id}").status_code == 404

def test_failed_multi_item_order_rolls_back():
    product = {"name": "Rollback", "brand": "Time", "description": "", "price": 100, "stock": 1, "mechanism": "automatic", "image": "/assets/watch-02.jpg", "active": True}
    product_id = client.post("/api/admin/products", json=product).json()["id"]
    missing_key = client.post("/api/orders", json={"customer_name": "Тест", "phone": "123456", "address": "Тестовая улица, 1", "expected_total": 600, "shipping_code": "test-shipping", "payment_code": "test-payment", "items": [{"product_id": product_id, "quantity": 1}]})
    assert missing_key.status_code == 422
    incomplete = client.post("/api/orders", json={"customer_name": "Тест", "phone": "123456", "checkout_key": str(uuid4()), "expected_total": 100, "items": [{"product_id": product_id, "quantity": 1}]})
    assert incomplete.status_code == 422
    response = client.post("/api/orders", json={"customer_name": "Тест", "phone": "123456", "address": "Тестовая улица, 1", "checkout_key": str(uuid4()), "expected_total": 600, "shipping_code": "test-shipping", "payment_code": "test-payment", "items": [{"product_id": product_id, "quantity": 1}, {"product_id": 99999, "quantity": 1}]})
    assert response.status_code == 409
    assert next(p for p in client.get("/api/products").json() if p["id"] == product_id)["stock"] == 1
def test_customer_checkout_and_privacy():
    from uuid import uuid4
    with TestClient(app) as buyer, TestClient(app) as stranger:
        credentials = {"email": "Buyer@Example.com", "password": "a-long-test-password"}
        assert buyer.get("/api/account/me").json() is None
        assert buyer.post("/api/account/register", json={**credentials, "name": "Buyer"}).status_code == 201
        assert buyer.cookies.get("tw_session")
        assert buyer.get("/api/account/me").json()["email"] == "buyer@example.com"
        assert stranger.post("/api/account/register", json={**credentials, "name": "Buyer"}).status_code == 409
        assert buyer.put("/api/account/me", json={"name":"Buyer","phone":"123456","address":"Example street"}).status_code == 200
        product = {"name":"Checkout", "brand":"Time","price":100,"stock":2,"mechanism":"quartz", "image":"/assets/watch-03.jpg"}
        product_id = client.post("/api/admin/products", json=product).json()["id"]
        payload = {"customer_name":"Buyer","phone":"123456","address":"Example street", "expected_total":700,
                   "shipping_code":"test-shipping", "payment_code":"test-payment",
                   "checkout_key":str(uuid4()),"items":[{"product_id":product_id,"quantity":2}]}
        assert buyer.post("/api/orders", json={**payload, "expected_total": 1}).status_code == 409
        assert buyer.post("/api/orders/confirmation", json=payload).json() is None
        order = buyer.post("/api/orders", json=payload)
        assert order.status_code == 201
        assert buyer.post("/api/orders", json=payload).json() == order.json()
        assert buyer.post("/api/orders/confirmation", json=payload).json() == order.json()
        assert stranger.post("/api/orders/confirmation", json=payload).json() is None
        history = buyer.get("/api/account/orders").json()
        assert [item["id"] for item in history] == [order.json()["id"]]
        assert history[0]["total"] == 700 and history[0]["address"] == "Example street"
        assert stranger.get("/api/account/orders").status_code == 401
        assert stranger.post("/api/account/register", json={**credentials, "email":"another@example.com","name":"Other"}).status_code == 201
        assert stranger.get("/api/account/orders").json() == []
        assert buyer.post("/api/account/logout").status_code == 200
        assert buyer.get("/api/account/orders").status_code == 401
        assert buyer.post("/api/account/login", json={**credentials,"password":"wrong-password"}).status_code == 401
        assert buyer.post("/api/account/login", json=credentials).status_code == 200
        assert buyer.get("/api/account/orders").json() == history
        assert buyer.put("/api/account/password", json={"current":"bad-password","password":"next-password"}).status_code == 403
        assert buyer.put("/api/account/password", json={"current":credentials["password"],"password":"next-password"}).status_code == 200
        assert buyer.post("/api/account/login", json=credentials).status_code == 401
        assert buyer.get("/api/account/orders").json() == history


def test_checkout_reserves_inventory_and_rejects_changed_idempotency_payload():
    from uuid import uuid4

    assert client.post("/api/admin/auth/login", json={"email": "owner@example.test", "password": "test-admin-password"}).status_code == 200
    product = {"name": "Reserved", "brand": "Time", "price": 1000, "stock": 2, "mechanism": "automatic", "image": "/assets/watch-04.jpg"}
    created = client.post("/api/admin/products", json=product)
    assert created.status_code == 201
    product_id = created.json()["id"]
    key = str(uuid4())
    payload = {
        "customer_name": "Покупатель",
        "phone": "+70000000000",
        "address": "Тестовая улица, 1",
        "checkout_key": key,
        "expected_total": 1500,
        "shipping_code": "test-shipping",
        "payment_code": "test-payment",
        "items": [{"product_id": product_id, "quantity": 1}],
    }
    first = client.post("/api/orders", json=payload)
    assert first.status_code == 201
    assert first.json()["subtotal"] == 1000 and first.json()["shipping_cost"] == 500
    reserved_product = next(item for item in client.get("/api/products").json() if item["id"] == product_id)
    assert reserved_product["available_stock"] == 1
    assert client.post("/api/orders", json=payload).json()["id"] == first.json()["id"]
    over_reserved = {**created.json(), "stock": 0}
    assert client.put(f"/api/admin/products/{product_id}", json=over_reserved).status_code == 409

    changed_payload = {**payload, "expected_total": 1501}
    assert client.post("/api/orders", json=changed_payload).status_code == 409
    assert client.post("/api/orders/confirmation", json=changed_payload).status_code == 409

    cancelled = client.patch(f"/api/admin/orders/{first.json()['id']}", json={"status": "cancelled"})
    assert cancelled.status_code == 200
    assert cancelled.json()["status"] == "cancelled"
    returned_product = next(item for item in client.get("/api/products").json() if item["id"] == product_id)
    assert returned_product["available_stock"] == 2


def test_active_product_requires_real_image():
    response = client.post("/api/admin/products", json={
        "name": "No image",
        "brand": "Time",
        "price": 100,
        "stock": 1,
        "mechanism": "quartz",
    })
    assert response.status_code == 422


def test_catalog_material_and_color_filters_use_verified_facets_only():
    assert client.post("/api/admin/auth/login", json={"email": "owner@example.test", "password": "test-admin-password"}).status_code == 200
    verified = client.post("/api/admin/products", json={
        "name": "Verified filter sample", "brand": "Time", "price": 1200, "stock": 2,
        "image": "/assets/watch-05.jpg", "specs_verified": True,
        "case_material": "Сталь", "dial_color": "Синий", "diameter": 40,
    })
    unverified = client.post("/api/admin/products", json={
        "name": "Unverified filter sample", "brand": "Time", "price": 900, "stock": 2,
        "image": "/assets/watch-06.jpg", "specs_verified": False,
        "case_material": "Сталь", "dial_color": "Синий",
    })
    assert verified.status_code == 201 and unverified.status_code == 201
    filtered = client.get("/api/catalog", params={"case_material": "Сталь", "dial_color": "Синий", "available": "true"}).json()
    assert [item["id"] for item in filtered["items"]] == [verified.json()["id"]]
    facets = client.get("/api/catalog/facets").json()
    assert "Сталь" in facets["case_materials"] and "Синий" in facets["dial_colors"]
    hidden = next(item for item in client.get("/api/products").json() if item["id"] == unverified.json()["id"])
    assert hidden["case_material"] == "" and hidden["dial_color"] == ""


def test_demo_products_are_explicit_and_hidden_from_production(monkeypatch):
    from app.config import settings
    from app.models import Product

    with SessionLocal.begin() as db:
        product = Product(name="Local demo", brand="Time", price=500, stock=1, image="/assets/watch-01.jpg", is_demo=True)
        db.add(product)
        db.flush()
        product_id = product.id

    monkeypatch.setattr(settings, "app_environment", "production")
    try:
        assert client.get(f"/api/products/{product_id}").status_code == 404
        assert all(item["id"] != product_id for item in client.get("/api/products").json())
        assert all(item["id"] != product_id for item in client.get("/api/catalog").json()["items"])
    finally:
        monkeypatch.setattr(settings, "app_environment", "test")


def test_cross_origin_mutation_is_rejected():
    with TestClient(app) as guest:
        response = guest.post("/api/account/logout", headers={"Origin": "https://attacker.example"})
        assert response.status_code == 403


def test_unknown_specs_and_s3_video_url_are_supported():
    response = client.post("/api/admin/products", json={
        "name": "Unverified model",
        "brand": "Verified brand",
        "price": 100,
        "stock": 1,
        "image": "/assets/verified-watch.jpg",
        "video": "https://media.example.test/watch.mp4",
        "mechanism": "automatic",
        "diameter": 40,
        "country": "Unverified source",
    })
    assert response.status_code == 201
    product = response.json()
    assert product["mechanism"] == "automatic" and product["diameter"] == 40
    assert product["video"] == "https://media.example.test/watch.mp4"
    public_product = client.get(f"/api/products/{product['id']}").json()
    assert public_product["mechanism"] is None and public_product["diameter"] is None
    assert public_product["country"] == "" and public_product["specs_verified"] is False

    assert client.put(f"/api/admin/products/{product['id']}", json={**product, "specs_verified": True}).status_code == 200
    verified_product = client.get(f"/api/products/{product['id']}").json()
    assert verified_product["mechanism"] == "automatic" and verified_product["diameter"] == 40
    assert verified_product["country"] == "Unverified source" and verified_product["specs_verified"] is True


def test_order_role_cannot_access_catalog_or_manage_staff():
    with TestClient(app) as owner, TestClient(app) as staff:
        assert owner.post("/api/admin/auth/login", json={"email": "owner@example.test", "password": "test-admin-password"}).status_code == 200
        response = owner.post("/api/admin/users", json={
            "email": "orders@example.test",
            "name": "Order Staff",
            "password": "a-long-staff-password",
            "role": "orders",
        })
        assert response.status_code == 201
        assert staff.post("/api/admin/auth/login", json={"email": "orders@example.test", "password": "a-long-staff-password"}).status_code == 200
        assert staff.get("/api/admin/orders").status_code == 200
        assert staff.get("/api/admin/integration-events").status_code == 200
        assert staff.get("/api/admin/products").status_code == 403
        assert staff.get("/api/admin/users").status_code == 403


def test_two_guest_checkouts_cannot_sell_the_last_item():
    from concurrent.futures import ThreadPoolExecutor
    from uuid import uuid4

    product = {"name": "Last item", "brand": "Time", "price": 100, "stock": 1, "mechanism": "quartz", "image": "/assets/last-item.jpg"}
    product_id = client.post("/api/admin/products", json=product).json()["id"]

    def place_order():
        from fastapi.testclient import TestClient

        with TestClient(app) as guest:
            return guest.post("/api/orders", json={
                "customer_name": "Guest Buyer",
                "phone": "123456",
                "address": "Test address",
                "expected_total": 600,
                "shipping_code": "test-shipping",
                "payment_code": "test-payment",
                "checkout_key": str(uuid4()),
                "items": [{"product_id": product_id, "quantity": 1}],
            }).status_code

    with ThreadPoolExecutor(max_workers=2) as pool:
        statuses = list(pool.map(lambda _: place_order(), range(2)))

    assert statuses.count(201) == 1
    assert statuses.count(409) == 1
    remaining = client.get(f"/api/products/{product_id}").json()
    assert remaining["available_stock"] == 0


def test_signed_webhooks_validate_signature_amount_and_deduplicate_events():
    import hashlib
    import hmac
    import json
    from collections import Counter
    from uuid import uuid4
    from app.commerce import reserve_inventory, reservation_expiry
    from app.models import Order, OrderItem, PaymentAttempt

    old_provider = config.settings.payment_provider
    old_secret = config.settings.payment_webhook_secret
    config.settings.payment_provider = "sandbox"
    config.settings.payment_webhook_secret = "test-webhook-secret"

    def pending_payment_order():
        with SessionLocal.begin() as db:
            product = Product(name="Pending payment", brand="Time", price=1000, stock=1, mechanism="quartz", image="/assets/pending.jpg")
            db.add(product)
            db.flush()
            order = Order(
                address="Test address",
                customer_name="Webhook Buyer",
                phone="123456",
                total=1000,
                subtotal=1000,
                payment_provider="sandbox",
                payment_status="pending",
                status="new",
                inventory_state="none",
            )
            db.add(order)
            db.flush()
            reserve_inventory(db, order, Counter({product.id: 1}), reservation_expiry())
            order.items.append(OrderItem(product_id=product.id, product_name=product.name, unit_price=1000, quantity=1))
            order.payment_reference = f"sandbox-{uuid4()}"
            db.add(PaymentAttempt(order_id=order.id, provider="sandbox", reference=order.payment_reference, status="pending", amount=1000, idempotency_key=f"webhook-test-{order.id}"))
            return order.id, product.id

    try:
        order_id, product_id = pending_payment_order()

        def signed_request(body):
            raw = json.dumps(body, separators=(",", ":")).encode()
            signature = hmac.new(config.settings.payment_webhook_secret.encode(), raw, hashlib.sha256).hexdigest()
            return client.post("/api/payments/webhooks/sandbox", content=raw, headers={"Content-Type": "application/json", "X-Payment-Signature": signature})

        event = {"event_id": "evt-success", "order_id": order_id, "amount": 1000, "reference": f"sandbox-{uuid4()}", "outcome": "succeeded"}
        assert signed_request(event).status_code == 409
        event["reference"] = None
        bad_signature = client.post("/api/payments/webhooks/sandbox", json={**event, "reference": "wrong"}, headers={"X-Payment-Signature": "invalid"})
        assert bad_signature.status_code == 401
        with SessionLocal() as db:
            attempt = db.query(PaymentAttempt).filter(PaymentAttempt.order_id == order_id).one()
            event["reference"] = attempt.reference

        event["amount"] = 999
        assert signed_request(event).status_code == 409
        event["amount"] = 1000
        success = signed_request(event)
        assert success.status_code == 200 and success.json()["duplicate"] is False
        duplicate = signed_request(event)
        assert duplicate.status_code == 200 and duplicate.json()["duplicate"] is True
        errors = client.get("/api/admin/integration-events").json()
        error_codes = {entry["error_code"] for entry in errors}
        assert {"invalid_signature", "payment_details_mismatch"}.issubset(error_codes)

        with SessionLocal() as db:
            order = db.get(Order, order_id)
            product = db.get(Product, product_id)
            assert order.payment_status == "paid" and order.status == "confirmed"
            assert product.stock == 0 and product.reserved_stock == 0

        failed_order_id, failed_product_id = pending_payment_order()
        with SessionLocal() as db:
            attempt = db.query(PaymentAttempt).filter(PaymentAttempt.order_id == failed_order_id).one()
            failed_event = {
                "event_id": "evt-failed",
                "order_id": failed_order_id,
                "amount": attempt.amount,
                "reference": attempt.reference,
                "outcome": "failed",
            }
        assert signed_request(failed_event).status_code == 200
        with SessionLocal() as db:
            failed_order = db.get(Order, failed_order_id)
            failed_product = db.get(Product, failed_product_id)
            assert failed_order.payment_status == "failed" and failed_order.status == "cancelled"
            assert failed_product.stock == 1 and failed_product.reserved_stock == 0
    finally:
        config.settings.payment_provider = old_provider
        config.settings.payment_webhook_secret = old_secret


def test_manual_refund_can_restock_returned_items():
    from uuid import uuid4

    product = {"name": "Returned item", "brand": "Time", "price": 1000, "stock": 1, "mechanism": "quartz", "image": "/assets/returned.jpg"}
    product_id = client.post("/api/admin/products", json=product).json()["id"]
    payload = {
        "customer_name": "Return Buyer",
        "phone": "123456",
        "address": "Test address",
        "expected_total": 1500,
        "shipping_code": "test-shipping",
        "payment_code": "test-payment",
        "checkout_key": str(uuid4()),
        "items": [{"product_id": product_id, "quantity": 1}],
    }
    order = client.post("/api/orders", json=payload).json()
    for next_status in ("confirmed", "processing", "completed"):
        response = client.patch(f"/api/admin/orders/{order['id']}", json={"status": next_status})
        assert response.status_code == 200
    refunded = client.post(f"/api/admin/orders/{order['id']}/refund/manual", json={"refund_completed": True, "restock_received_items": True})
    assert refunded.status_code == 200
    assert refunded.json()["payment_status"] == "refunded"
    assert client.get(f"/api/products/{product_id}").json()["available_stock"] == 1


def test_customer_login_throttle_locks_repeated_failures():
    with TestClient(app) as guest:
        credentials = {"email": "unknown-rate-limit@example.test", "password": "wrong-password"}
        for _ in range(5):
            assert guest.post("/api/account/login", json=credentials).status_code == 401
        assert guest.post("/api/account/login", json=credentials).status_code == 429


def test_admin_login_throttle_locks_repeated_failures():
    with TestClient(app) as guest:
        credentials = {"email": "unknown-admin-rate-limit@example.test", "password": "wrong-password"}
        for _ in range(5):
            assert guest.post("/api/admin/auth/login", json=credentials).status_code == 401
        assert guest.post("/api/admin/auth/login", json=credentials).status_code == 429


def test_integration_error_log_retains_at_most_500_entries():
    from sqlalchemy import func, select
    from app.main import record_integration_error
    from app.models import IntegrationEvent

    with SessionLocal.begin() as db:
        db.add_all([
            IntegrationEvent(provider="sandbox", event_type="test", error_code=f"old-{index}")
            for index in range(505)
        ])
    with SessionLocal() as db:
        record_integration_error(db, "sandbox", "test", "newest")
    with SessionLocal() as db:
        count = db.scalar(select(func.count()).select_from(IntegrationEvent))
        newest = db.scalar(select(IntegrationEvent.error_code).order_by(IntegrationEvent.id.desc()))
    assert count == 500
    assert newest == "newest"

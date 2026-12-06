import os
import tempfile
from pathlib import Path

test_dir = tempfile.TemporaryDirectory()
os.environ["DATABASE_URL"] = "sqlite:///" + str(Path(test_dir.name) / "test.db").replace("\\", "/")
os.environ["ADMIN_TOKEN"] = "test-admin-token"

from fastapi.testclient import TestClient
from app.db import Base, engine
from app.main import app

from app import config
config.ADMIN_TOKEN_FILE = Path(test_dir.name) / ".admin-token"
config.CATALOG_BACKGROUND_FILE = Path(test_dir.name) / ".catalog-background"

Base.metadata.create_all(engine)
client = TestClient(app)
headers = {"Authorization": "Bearer test-admin-token"}

def teardown_module():
    client.close()
    engine.dispose()
    test_dir.cleanup()

def test_catalog_order_and_admin():
    product = {"name": "Test", "brand": "Time", "description": "", "price": 12000, "stock": 2, "mechanism": "quartz", "image": "/assets/watch-01.jpg", "active": True}
    assert client.post("/api/admin/products", json=product).status_code == 401
    result = client.post("/api/admin/products", json=product, headers=headers)
    assert result.status_code == 201
    product_id = result.json()["id"]
    assert client.get("/api/products").json()[0]["stock"] == 2
    assert client.get(f"/api/products/{product_id}").json()["name"] == "Test"
    assert client.get("/api/products/99999").status_code == 404
    order = {"customer_name": "Покупатель", "phone": "+70000000000", "items": [{"product_id": product_id, "quantity": 2}]}
    result = client.post("/api/orders", json=order)
    assert result.status_code == 201
    assert result.json()["total"] == 24000
    assert client.get("/api/products").json()[0]["stock"] == 0
    assert client.post("/api/orders", json=order).status_code == 409
    orders = client.get("/api/admin/orders", headers=headers).json()
    assert len(orders) == 1 and orders[0]["items"][0]["unit_price"] == 12000
    assert client.patch(f"/api/admin/orders/{orders[0]['id']}", json={"status": "confirmed"}, headers=headers).json()["status"] == "confirmed"
    product["active"] = False
    assert client.put(f"/api/admin/products/{product_id}", json=product, headers=headers).status_code == 200
    assert client.get(f"/api/products/{product_id}").status_code == 404

def test_failed_multi_item_order_rolls_back():
    product = {"name": "Rollback", "brand": "Time", "description": "", "price": 100, "stock": 1, "mechanism": "automatic", "image": "/assets/watch-02.jpg", "active": True}
    product_id = client.post("/api/admin/products", json=product, headers=headers).json()["id"]
    response = client.post("/api/orders", json={"customer_name": "Тест", "phone": "123456", "items": [{"product_id": product_id, "quantity": 1}, {"product_id": 99999, "quantity": 1}]})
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
        product = {"name":"Checkout", "brand":"Time","price":100,"stock":2,"mechanism":"quartz"}
        product_id = client.post("/api/admin/products", json=product, headers=headers).json()["id"]
        payload = {"customer_name":"Buyer","phone":"123456","address":"Example street",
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
        assert history[0]["total"] == 200 and history[0]["address"] == "Example street"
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

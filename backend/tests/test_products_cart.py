def test_farmer_create_product(client, farmer_token):
    headers = {"Authorization": f"Bearer {farmer_token}"}
    payload = {
        "name": "Garden Eggs",
        "category": "Vegetables",
        "description": "Crisp local Ghanaian garden eggs",
        "price_pesewas": 2500,  # 25.00 GHS
        "unit": "basket",
        "quantity": 30.0,
        "location": "Takoradi",
        "availability_status": "available"
    }
    response = client.post("/api/products", json=payload, headers=headers)
    assert response.status_code == 201
    data = response.json()
    assert data["name"] == "Garden Eggs"
    assert data["price_ghs"] == 25.0
    assert data["price_pesewas"] == 2500

def test_buyer_cannot_create_product(client, buyer_token):
    headers = {"Authorization": f"Bearer {buyer_token}"}
    payload = {
        "name": "Illegal Product",
        "category": "Vegetables",
        "description": "Should fail",
        "price_pesewas": 1000,
        "unit": "kg",
        "quantity": 10.0,
        "location": "Takoradi"
    }
    response = client.post("/api/products", json=payload, headers=headers)
    assert response.status_code == 403

def test_list_products_and_filter(client):
    response = client.get("/api/products?category=Tubers")
    assert response.status_code == 200
    data = response.json()
    assert len(data) >= 1
    assert any("Plantain" in p["name"] for p in data)

def test_cart_operations_and_stock_validation(client, buyer_token, test_users):
    headers = {"Authorization": f"Bearer {buyer_token}"}
    prod = test_users["product"]

    # 1. Add valid quantity to cart
    res1 = client.post("/api/cart/items", json={"product_id": prod.id, "quantity": 2.0}, headers=headers)
    assert res1.status_code == 200

    # 2. Inspect cart totals
    res2 = client.get("/api/cart", headers=headers)
    assert res2.status_code == 200
    cart_data = res2.json()
    assert cart_data["total_items"] == 1  # 1 distinct product type in cart
    assert cart_data["total_pesewas"] == 10000  # 2 * 5000 = 10000 pesewas
    assert cart_data["total_ghs"] == 100.0

    # 3. Add quantity exceeding available stock (FR-CART-03 validation)
    res3 = client.post("/api/cart/items", json={"product_id": prod.id, "quantity": 999.0}, headers=headers)
    assert res3.status_code == 400
    assert "available in stock" in res3.json()["detail"].lower()

def test_upload_product_image_from_device(client):
    import io
    fake_image = io.BytesIO(b"\xff\xd8\xff\xe0\x00\x10JFIF\x00\x01\x01\x01\x00`\x00`\x00\x00\xff\xdb\x00C\x00")
    response = client.post(
        "/api/products/upload-image",
        files={"file": ("garden_eggs.jpg", fake_image, "image/jpeg")}
    )
    assert response.status_code == 200
    data = response.json()
    assert "url" in data
    assert data["url"].startswith("/uploads/")


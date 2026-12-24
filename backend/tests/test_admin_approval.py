def test_product_requires_admin_approval_before_live(client, farmer_token, admin_token, buyer_token, test_users):
    farmer_headers = {"Authorization": f"Bearer {farmer_token}"}
    admin_headers = {"Authorization": f"Bearer {admin_token}"}
    buyer_headers = {"Authorization": f"Bearer {buyer_token}"}

    # 1. Farmer creates a product -> should be PENDING
    payload = {
        "name": "Pending Sweet Yam",
        "category": "Tubers & Roots",
        "description": "Fresh Pona Yam awaiting moderation",
        "price_pesewas": 3500,
        "unit": "tuber",
        "quantity": 20.0,
        "location": "Takoradi",
        "availability_status": "available",
        "approval_status": "APPROVED"  # Attempt to bypass should be ignored for farmer
    }
    create_res = client.post("/api/products", json=payload, headers=farmer_headers)
    assert create_res.status_code == 201
    created = create_res.json()
    assert created["approval_status"] == "PENDING"
    prod_id = created["id"]

    # 2. Public marketplace must NOT include PENDING product
    public_res = client.get("/api/products")
    assert public_res.status_code == 200
    assert all(p["id"] != prod_id for p in public_res.json())

    # 3. Farmer can see their own PENDING product
    farmer_id = test_users["farmer"].id
    farmer_prods_res = client.get(f"/api/products?farmer_id={farmer_id}", headers=farmer_headers)
    assert farmer_prods_res.status_code == 200
    assert any(p["id"] == prod_id and p["approval_status"] == "PENDING" for p in farmer_prods_res.json())

    # 4. Buyer cannot add unapproved product to cart
    cart_res = client.post("/api/cart/items", json={"product_id": prod_id, "quantity": 1.0}, headers=buyer_headers)
    assert cart_res.status_code == 400

    # 5. Admin lists pending products and approves it
    admin_list = client.get("/api/admin/products?approval_status=PENDING", headers=admin_headers)
    assert admin_list.status_code == 200
    assert any(p["id"] == prod_id for p in admin_list.json())

    approve_res = client.put(
        f"/api/admin/products/{prod_id}/approval",
        json={"approval_status": "APPROVED"},
        headers=admin_headers
    )
    assert approve_res.status_code == 200
    assert approve_res.json()["approval_status"] == "APPROVED"

    # 6. Now product IS live on public marketplace
    live_res = client.get("/api/products")
    assert live_res.status_code == 200
    assert any(p["id"] == prod_id for p in live_res.json())

    # 7. Admin edits the product
    edit_res = client.put(
        f"/api/admin/products/{prod_id}",
        json={"name": "Approved Pona Yam", "price_pesewas": 4000},
        headers=admin_headers
    )
    assert edit_res.status_code == 200
    assert edit_res.json()["name"] == "Approved Pona Yam"
    assert edit_res.json()["price_pesewas"] == 4000

    # 8. Admin deletes the product
    del_res = client.delete(f"/api/admin/products/{prod_id}", headers=admin_headers)
    assert del_res.status_code == 200
    after_del = client.get("/api/products")
    assert all(p["id"] != prod_id for p in after_del.json())


def test_admin_edit_and_remove_user(client, admin_token, db_session, test_users):
    from app.models import User
    from app.services.auth import get_password_hash

    admin_headers = {"Authorization": f"Bearer {admin_token}"}

    # Create disposable user to test edit + deletion
    temp_user = User(
        email="temp.remove@agroconnect.com",
        hashed_password=get_password_hash("TempPass123!"),
        full_name="Temp User",
        role="buyer",
        location="Kumasi",
        is_active=True
    )
    db_session.add(temp_user)
    db_session.commit()
    db_session.refresh(temp_user)

    # Admin edits non-role details cleanly (without changing role)
    edit_res = client.put(
        f"/api/admin/users/{temp_user.id}",
        json={
            "full_name": "Updated Temp Buyer",
            "location": "Accra",
            "phone_number": "0241234567",
            "is_verified": True
        },
        headers=admin_headers
    )
    assert edit_res.status_code == 200
    updated = edit_res.json()
    assert updated["full_name"] == "Updated Temp Buyer"
    assert updated["role"] == "buyer"
    assert updated["location"] == "Accra"
    assert updated["phone_number"] == "0241234567"
    assert updated["is_verified"] is True

    # Admin CANNOT change a user's role
    role_attempt = client.put(
        f"/api/admin/users/{temp_user.id}",
        json={"role": "transporter"},
        headers=admin_headers
    )
    assert role_attempt.status_code == 403
    assert "permanent" in role_attempt.json()["detail"].lower()

    role_endpoint_attempt = client.put(
        f"/api/admin/users/{temp_user.id}/role?role=farmer",
        headers=admin_headers
    )
    assert role_endpoint_attempt.status_code == 403
    assert "permanent" in role_endpoint_attempt.json()["detail"].lower()

    # Admin cannot remove their own account
    admin_id = test_users["admin"].id
    self_del = client.delete(f"/api/admin/users/{admin_id}", headers=admin_headers)
    assert self_del.status_code == 400

    # Admin removes temp user
    del_res = client.delete(f"/api/admin/users/{temp_user.id}", headers=admin_headers)
    assert del_res.status_code == 200

    users_res = client.get("/api/admin/users", headers=admin_headers)
    assert users_res.status_code == 200
    assert all(u["id"] != temp_user.id for u in users_res.json())

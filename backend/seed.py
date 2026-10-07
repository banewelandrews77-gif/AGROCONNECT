import os
import sys

# Ensure backend root is in sys.path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app.database import SessionLocal, Base, engine
from app.models import (
    User,
    Farmer,
    FarmerPaymentAccount,
    Product,
    Order,
    OrderItem,
    Payment,
    PaymentSplit,
    Delivery,
    LocationEvent,
    Review,
    AuditLog
)
from app.services.auth import get_password_hash

def seed_database():
    print("Initializing database tables...")
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()

    try:
        if db.query(User).count() > 0:
            print("Database already has records. Skipping seed.")
            return

        print("Seeding users...")
        pwd = get_password_hash("password123")

        # 1. Admin
        admin = User(
            email="admin@agroconnect.com",
            hashed_password=pwd,
            full_name="Admin Administrator",
            phone_number="0241000001",
            role="admin",
            location="Takoradi",
            is_active=True
        )
        db.add(admin)

        # 2. Farmers
        f_user1 = User(
            email="farmer.kofi@agroconnect.com",
            hashed_password=pwd,
            full_name="Kofi Mensah",
            phone_number="0241000002",
            role="farmer",
            location="Takoradi, Western Region",
            is_active=True
        )
        f_user2 = User(
            email="farmer.ama@agroconnect.com",
            hashed_password=pwd,
            full_name="Ama Serwaa",
            phone_number="0241000003",
            role="farmer",
            location="Agona Nkwanta, Western Region",
            is_active=True
        )
        f_user3 = User(
            email="farmer.kwesi@agroconnect.com",
            hashed_password=pwd,
            full_name="Kwesi Appiah",
            phone_number="0241000004",
            role="farmer",
            location="Sekondi, Western Region",
            is_active=True
        )
        db.add_all([f_user1, f_user2, f_user3])

        # 3. Buyers
        b_user1 = User(
            email="buyer.emmanuel@agroconnect.com",
            hashed_password=pwd,
            full_name="Emmanuel Osei",
            phone_number="0241000005",
            role="buyer",
            location="Market Circle, Takoradi",
            is_active=True
        )
        b_user2 = User(
            email="buyer.abena@agroconnect.com",
            hashed_password=pwd,
            full_name="Abena Boateng",
            phone_number="0241000006",
            role="buyer",
            location="Anaji, Takoradi",
            is_active=True
        )
        db.add_all([b_user1, b_user2])

        # 4. Delivery Agent
        d_agent = User(
            email="agent.yaw@agroconnect.com",
            hashed_password=pwd,
            full_name="Yaw Boateng",
            phone_number="0241000007",
            role="delivery_agent",
            location="Takoradi",
            is_active=True
        )
        db.add(d_agent)
        db.flush()

        print("Seeding farmer profiles and Paystack payout accounts...")
        farmer1 = Farmer(
            user_id=f_user1.id,
            farm_name="Kofi Mensah Farms",
            phone=f_user1.phone_number,
            location="Mpohor / Takoradi",
            business_description="Specializing in premium plantain, cassava tubers and organic fresh garden produce."
        )
        farmer2 = Farmer(
            user_id=f_user2.id,
            farm_name="Ama Serwaa Organic Orchards",
            phone=f_user2.phone_number,
            location="Agona Nkwanta",
            business_description="Freshly harvested farm tomatoes, bell peppers, oranges and tropical fruits direct from farm gate."
        )
        farmer3 = Farmer(
            user_id=f_user3.id,
            farm_name="Sekondi Grains & Tubers Enterprise",
            phone=f_user3.phone_number,
            location="Sekondi Hub",
            business_description="High yield Ghana rice, local corn, white yam and legumes harvested sustainably."
        )
        db.add_all([farmer1, farmer2, farmer3])
        db.flush()

        # Paystack Subaccount linkage for each farmer (PRD Section 11.2)
        pay_acc1 = FarmerPaymentAccount(
            farmer_id=farmer1.id,
            provider="paystack",
            subaccount_code="ACCT_sub_kmensah01",
            business_name="Kofi Mensah Farms",
            settlement_bank="Ghana Commercial Bank",
            account_number="1041002938192",
            currency="GHS",
            verification_status="verified",
            is_active=True
        )
        pay_acc2 = FarmerPaymentAccount(
            farmer_id=farmer2.id,
            provider="paystack",
            subaccount_code="ACCT_sub_aserwaa02",
            business_name="Ama Serwaa Organic Orchards",
            settlement_bank="Ecobank Ghana",
            account_number="1441009876543",
            currency="GHS",
            verification_status="verified",
            is_active=True
        )
        pay_acc3 = FarmerPaymentAccount(
            farmer_id=farmer3.id,
            provider="paystack",
            subaccount_code="ACCT_sub_kappiah03",
            business_name="Sekondi Grains Enterprise",
            settlement_bank="Fidelity Bank Ghana",
            account_number="2041005544332",
            currency="GHS",
            verification_status="verified",
            is_active=True
        )
        db.add_all([pay_acc1, pay_acc2, pay_acc3])

        print("Seeding agricultural products...")
        products = [
            Product(
                farmer_id=farmer1.id,
                name="Fresh Apem Plantain",
                category="Tubers & Roots",
                description="Organic, freshly harvested Apem plantain bunches straight from Western Region farmlands. High starch content and ideal for boiled or roasted dishes.",
                price_pesewas=4500,  # 45.00 GHS
                unit="bunch",
                quantity=120.0,
                location="Mpohor, Western Region",
                images="https://images.unsplash.com/photo-1571771894821-ce9b6c11b08e?auto=format&fit=crop&w=600&q=80",
                availability_status="available"
            ),
            Product(
                farmer_id=farmer1.id,
                name="Pona White Yam",
                category="Tubers & Roots",
                description="Selected grade-A Pona yam tubers with smooth texture and excellent taste. Freshly dug and cured for lasting freshness.",
                price_pesewas=3500,  # 35.00 GHS
                unit="tuber",
                quantity=85.0,
                location="Takoradi Central",
                images="https://images.unsplash.com/photo-1596755094514-f87e34085b2c?auto=format&fit=crop&w=600&q=80",
                availability_status="available"
            ),
            Product(
                farmer_id=farmer2.id,
                name="Ripe Fresh Roma Tomatoes",
                category="Vegetables",
                description="Juicy, deep red Roma tomatoes harvested at peak ripeness. Perfect for domestic sauces, stews, and commercial culinary uses.",
                price_pesewas=12000,  # 120.00 GHS
                unit="crate",
                quantity=40.0,
                location="Agona Nkwanta",
                images="https://images.unsplash.com/photo-1592924357228-91a4daadcfea?auto=format&fit=crop&w=600&q=80",
                availability_status="available"
            ),
            Product(
                farmer_id=farmer2.id,
                name="Scotch Bonnet Hot Peppers (Kpakpo Shito)",
                category="Vegetables",
                description="Extremely aromatic and fiery fresh peppers, carefully hand-picked for superior spice level and cooking flavor.",
                price_pesewas=3000,  # 30.00 GHS
                unit="basket",
                quantity=65.0,
                location="Agona Nkwanta",
                images="https://images.unsplash.com/photo-1588252303782-cb80119abd6d?auto=format&fit=crop&w=600&q=80",
                availability_status="available"
            ),
            Product(
                farmer_id=farmer2.id,
                name="Sweet Tropical Oranges",
                category="Fruits",
                description="Naturally sun-ripened citrus oranges full of sweet vitamin C juice. Farm-fresh, picked directly from our orchards.",
                price_pesewas=5000,  # 50.00 GHS
                unit="basket",
                quantity=50.0,
                location="Agona Nkwanta",
                images="https://images.unsplash.com/photo-1582979512210-99b6a53386f9?auto=format&fit=crop&w=600&q=80",
                availability_status="available"
            ),
            Product(
                farmer_id=farmer3.id,
                name="Ghana Brown Rice (50kg Bag)",
                category="Grains & Cereals",
                description="Nutrient-rich, unpolished local brown rice cultivated in sustainable irrigation beds. Stone-free and highly fragrant.",
                price_pesewas=38000,  # 380.00 GHS
                unit="bag",
                quantity=30.0,
                location="Sekondi Hub",
                images="https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=600&q=80",
                availability_status="available"
            ),
            Product(
                farmer_id=farmer3.id,
                name="Fresh Yellow Maize / Corn (Bag)",
                category="Grains & Cereals",
                description="High grade yellow feed & meal corn, dried to optimal moisture levels. Ideal for flour milling, kenkey, or livestock feed.",
                price_pesewas=22000,  # 220.00 GHS
                unit="bag",
                quantity=45.0,
                location="Sekondi Hub",
                images="https://images.unsplash.com/photo-1551754655-cd27e38d2076?auto=format&fit=crop&w=600&q=80",
                availability_status="available"
            ),
            Product(
                farmer_id=farmer1.id,
                name="Fresh Organic Cassava",
                category="Tubers & Roots",
                description="Firm, healthy cassava roots high in starch. Suitable for fufu, gari processing, or boiling.",
                price_pesewas=6000,  # 60.00 GHS
                unit="bag",
                quantity=50.0,
                location="Mpohor",
                images="https://images.unsplash.com/photo-1596755094514-f87e34085b2c?auto=format&fit=crop&w=600&q=80",
                availability_status="available"
            )
        ]
        db.add_all(products)
        db.flush()

        print("Seeding sample completed order and Paystack splits...")
        sample_order = Order(
            order_number="AGC-DEMO-001",
            buyer_id=b_user1.id,
            total_amount_pesewas=16500,  # 165.00 GHS
            payment_status="SUCCESSFUL",
            order_status="DELIVERED",
            delivery_address="House 44, New Takoradi Road",
            delivery_city="Takoradi",
            contact_phone="0241000005",
            notes="Please leave at main gate reception"
        )
        db.add(sample_order)
        db.flush()

        item1 = OrderItem(
            order_id=sample_order.id,
            product_id=products[0].id,  # Plantain (45 GHS)
            farmer_id=farmer1.id,
            quantity=1,
            unit_price_pesewas=4500,
            subtotal_pesewas=4500
        )
        item2 = OrderItem(
            order_id=sample_order.id,
            product_id=products[2].id,  # Tomatoes (120 GHS)
            farmer_id=farmer2.id,
            quantity=1,
            unit_price_pesewas=12000,
            subtotal_pesewas=12000
        )
        db.add_all([item1, item2])
        db.flush()

        # Payment & Split allocations
        payment = Payment(
            order_id=sample_order.id,
            reference="AGC-1-DEMOREF99",
            provider="paystack",
            amount_pesewas=16500,
            currency="GHS",
            status="SUCCESSFUL",
            authorization_url="https://checkout.paystack.com/demo",
            access_code="acc_democode99",
            paystack_response='{"status": "success", "gateway_response": "Approved"}'
        )
        db.add(payment)
        db.flush()

        # Split 1 (Farmer 1: 4500 pesewas - 5% platform fee = 4275 farmer share, 225 platform fee)
        split1 = PaymentSplit(
            payment_id=payment.id,
            farmer_id=farmer1.id,
            subaccount_code=pay_acc1.subaccount_code,
            farmer_share_pesewas=4275,
            platform_fee_pesewas=225,
            settlement_status="SETTLED"
        )
        # Split 2 (Farmer 2: 12000 pesewas - 5% fee = 11400 farmer share, 600 platform fee)
        split2 = PaymentSplit(
            payment_id=payment.id,
            farmer_id=farmer2.id,
            subaccount_code=pay_acc2.subaccount_code,
            farmer_share_pesewas=11400,
            platform_fee_pesewas=600,
            settlement_status="SETTLED"
        )
        db.add_all([split1, split2])

        # Delivery record
        delivery = Delivery(
            order_id=sample_order.id,
            delivery_agent_id=d_agent.id,
            status="DELIVERED",
            pickup_location="Mpohor & Agona Nkwanta",
            delivery_location="House 44, New Takoradi Road, Takoradi",
            current_lat=4.9016,
            current_lng=-1.7831,
            notes="Order safely handed over to buyer"
        )
        db.add(delivery)
        db.flush()

        loc1 = LocationEvent(
            delivery_id=delivery.id,
            latitude=4.8950,
            longitude=-1.7580,
            location_name="Picked up from Farmer Hub",
            status="PICKED_UP"
        )
        loc2 = LocationEvent(
            delivery_id=delivery.id,
            latitude=4.9000,
            longitude=-1.7750,
            location_name="In transit near Market Circle",
            status="IN_TRANSIT"
        )
        loc3 = LocationEvent(
            delivery_id=delivery.id,
            latitude=4.9016,
            longitude=-1.7831,
            location_name="Delivered at Destination",
            status="DELIVERED"
        )
        db.add_all([loc1, loc2, loc3])

        # Verified Review
        review = Review(
            product_id=products[0].id,
            buyer_id=b_user1.id,
            order_id=sample_order.id,
            rating=5,
            comment="The plantain was exceptionally fresh and arrived without any bruises. Excellent service from Kofi Mensah Farms!"
        )
        db.add(review)

        # Audit logs
        db.add(AuditLog(
            user_id=admin.id,
            action="ADMIN_ACTION",
            resource="system/seed",
            details="System seeded with initial master data and demo catalog",
            status="SUCCESS"
        ))

        db.commit()
        print("Database seeding completed successfully!")

    except Exception as e:
        db.rollback()
        print(f"Error seeding database: {e}")
        raise
    finally:
        db.close()

if __name__ == "__main__":
    seed_database()

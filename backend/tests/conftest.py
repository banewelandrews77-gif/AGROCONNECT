import os
import sys

# Set fast bcrypt rounds for testing
os.environ["BCRYPT_ROUNDS"] = "4"
os.environ["TESTING"] = "true"

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

# Ensure backend root is in sys.path
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.database import Base, get_db
from app.main import app
from app.services.auth import get_password_hash, create_access_token
from app.models import User, Farmer, FarmerPaymentAccount, Product

TEST_DATABASE_URL = "sqlite:///./test_agroconnect.db"
test_engine = create_engine(TEST_DATABASE_URL, connect_args={"check_same_thread": False})
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)

@pytest.fixture(scope="session", autouse=True)
def setup_test_db():
    Base.metadata.drop_all(bind=test_engine)
    Base.metadata.create_all(bind=test_engine)
    yield
    Base.metadata.drop_all(bind=test_engine)
    if os.path.exists("./test_agroconnect.db"):
        try:
            os.remove("./test_agroconnect.db")
        except Exception:
            pass

@pytest.fixture
def db_session():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()

@pytest.fixture
def client(db_session):
    def override_get_db():
        try:
            yield db_session
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()

@pytest.fixture
def test_users(db_session):
    # Check if users already seeded
    existing = db_session.query(User).filter(User.email == "test.buyer@agroconnect.com").first()
    if existing:
        farmer = db_session.query(Farmer).filter(Farmer.farm_name == "Green Valley Farms").first()
        prod = db_session.query(Product).filter(Product.name == "Test Fresh Plantain").first()
        return {
            "buyer": existing,
            "farmer_user": db_session.query(User).filter(User.email == "test.farmer@agroconnect.com").first(),
            "farmer": farmer,
            "product": prod,
            "admin": db_session.query(User).filter(User.email == "test.admin@agroconnect.com").first(),
            "agent": db_session.query(User).filter(User.email == "test.agent@agroconnect.com").first(),
        }

    pwd = get_password_hash("password123")
    buyer = User(email="test.buyer@agroconnect.com", hashed_password=pwd, full_name="Test Buyer", role="buyer", location="Takoradi")
    farmer_user = User(email="test.farmer@agroconnect.com", hashed_password=pwd, full_name="Test Farmer", role="farmer", location="Takoradi")
    agent = User(email="test.agent@agroconnect.com", hashed_password=pwd, full_name="Test Agent", role="delivery_agent", location="Takoradi")
    admin = User(email="test.admin@agroconnect.com", hashed_password=pwd, full_name="Test Admin", role="admin", location="Takoradi")

    db_session.add_all([buyer, farmer_user, agent, admin])
    db_session.flush()

    farmer = Farmer(user_id=farmer_user.id, farm_name="Green Valley Farms", location="Takoradi", business_description="Organic produce")
    db_session.add(farmer)
    db_session.flush()

    pay_acc = FarmerPaymentAccount(
        farmer_id=farmer.id,
        subaccount_code="ACCT_sub_test123",
        business_name="Green Valley Farms",
        settlement_bank="GCB Bank",
        account_number="1234567890",
        verification_status="verified"
    )
    db_session.add(pay_acc)
    db_session.flush()

    prod = Product(
        farmer_id=farmer.id,
        name="Test Fresh Plantain",
        category="Tubers & Roots",
        description="Fresh plantain bunch",
        price_pesewas=5000,
        unit="bunch",
        quantity=50.0,
        location="Takoradi",
        availability_status="available",
        approval_status="APPROVED"
    )
    db_session.add(prod)
    db_session.commit()

    return {
        "buyer": buyer,
        "farmer_user": farmer_user,
        "farmer": farmer,
        "product": prod,
        "admin": admin,
        "agent": agent
    }

@pytest.fixture
def buyer_token(test_users):
    return create_access_token({"sub": test_users["buyer"].email, "user_id": test_users["buyer"].id, "role": "buyer"})

@pytest.fixture
def farmer_token(test_users):
    return create_access_token({"sub": test_users["farmer_user"].email, "user_id": test_users["farmer_user"].id, "role": "farmer"})

@pytest.fixture
def agent_token(test_users):
    return create_access_token({"sub": test_users["agent"].email, "user_id": test_users["agent"].id, "role": "delivery_agent"})

@pytest.fixture
def admin_token(test_users):
    return create_access_token({"sub": test_users["admin"].email, "user_id": test_users["admin"].id, "role": "admin"})

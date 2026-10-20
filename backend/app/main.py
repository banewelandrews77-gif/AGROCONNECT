import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.config import settings
from app.database import engine
from app.models import Base
from app.routers import (
    auth,
    farmers,
    products,
    cart,
    orders,
    payments,
    deliveries,
    reviews,
    messages,
    recommendations,
    admin
)

# Auto-create database tables
Base.metadata.create_all(bind=engine)

def init_system_admin():
    from app.database import SessionLocal
    from app.models.user import User
    from app.services.auth import get_password_hash, verify_password
    db = SessionLocal()
    try:
        admin_user = db.query(User).filter(
            (User.email == "admin@agroconnect.com") | (User.role == "admin")
        ).first()
        if not admin_user:
            master_admin = User(
                email="admin@agroconnect.com",
                hashed_password=get_password_hash("admin123"),
                full_name="System Administrator",
                phone_number="+233240000000",
                role="admin",
                location="Takoradi, Western Region",
                is_active=True
            )
            db.add(master_admin)
            db.commit()
            print("System Administrator account bootstrapped: admin@agroconnect.com / admin123")
        else:
            if not verify_password("admin123", admin_user.hashed_password):
                admin_user.hashed_password = get_password_hash("admin123")
                db.commit()
                print("System Administrator password synchronized to master admin123")
    except Exception as e:
        db.rollback()
        print(f"Error bootstrapping system admin: {e}")
    finally:
        db.close()

init_system_admin()

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="Takoradi Technical University - Final Year Computer Science Project: AGROCONNECT Backend API"
)

# Enable CORS for frontend clients
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount uploads directory for static product images
if os.path.exists(settings.UPLOAD_DIR):
    app.mount("/uploads", StaticFiles(directory=settings.UPLOAD_DIR), name="uploads")

# Include Routers
app.include_router(auth.router, prefix=settings.API_V1_STR)
app.include_router(farmers.router, prefix=settings.API_V1_STR)
app.include_router(products.router, prefix=settings.API_V1_STR)
app.include_router(cart.router, prefix=settings.API_V1_STR)
app.include_router(orders.router, prefix=settings.API_V1_STR)
app.include_router(payments.router, prefix=settings.API_V1_STR)
app.include_router(deliveries.router, prefix=settings.API_V1_STR)
app.include_router(reviews.router, prefix=settings.API_V1_STR)
app.include_router(messages.router, prefix=settings.API_V1_STR)
app.include_router(recommendations.router, prefix=settings.API_V1_STR)
app.include_router(admin.router, prefix=settings.API_V1_STR)

@app.get("/")
def root():
    return {
        "message": "Welcome to AGROCONNECT API",
        "institution": "Takoradi Technical University",
        "department": "Computer Science",
        "docs_url": "/docs"
    }

@app.get("/api/health")
def health_check():
    return {"status": "healthy", "service": "AGROCONNECT API"}

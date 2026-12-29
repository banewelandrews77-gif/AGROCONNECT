import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.config import settings
from app.database import engine
from app.models import Base
from app.services.security import SecurityHeadersMiddleware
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
    admin,
    live,
    emails,
    notifications,
    chatbot
)

# Auto-create database tables
if os.environ.get("TESTING") != "true":
    Base.metadata.create_all(bind=engine)
    # Ensure schema migrations for existing SQLite databases
    try:
        from sqlalchemy import text, inspect
        inspector = inspect(engine)
        if "products" in inspector.get_table_names():
            cols = [c["name"] for c in inspector.get_columns("products")]
            if "approval_status" not in cols:
                with engine.begin() as conn:
                    conn.execute(text("ALTER TABLE products ADD COLUMN approval_status VARCHAR(50) DEFAULT 'PENDING' NOT NULL"))
        if "farmers" in inspector.get_table_names():
            fcols = [c["name"] for c in inspector.get_columns("farmers")]
            if "is_live_suspended" not in fcols:
                default_bool = "FALSE" if engine.dialect.name == "postgresql" else "0"
                with engine.begin() as conn:
                    conn.execute(text(f"ALTER TABLE farmers ADD COLUMN is_live_suspended BOOLEAN DEFAULT {default_bool} NOT NULL"))
            if engine.dialect.name == "postgresql":
                with engine.begin() as conn:
                    conn.execute(text("ALTER TABLE farmers ALTER COLUMN phone TYPE VARCHAR(255)"))
                    conn.execute(text("ALTER TABLE farmers ALTER COLUMN location TYPE VARCHAR(500)"))
        if "users" in inspector.get_table_names() and engine.dialect.name == "postgresql":
            with engine.begin() as conn:
                conn.execute(text("ALTER TABLE users ALTER COLUMN phone_number TYPE VARCHAR(255)"))
                conn.execute(text("ALTER TABLE users ALTER COLUMN location TYPE VARCHAR(500)"))
                conn.execute(text("ALTER TABLE users ALTER COLUMN national_id TYPE VARCHAR(255)"))
    except Exception as e:
        print(f"Schema migration check warning: {e}")

def init_system_admin():
    if os.environ.get("TESTING") == "true":
        return
    from app.database import SessionLocal
    from app.models.user import User
    from app.services.auth import get_password_hash
    db = SessionLocal()
    try:
        admin_email = settings.ADMIN_BOOTSTRAP_EMAIL.strip().lower()
        admin_password = settings.ADMIN_BOOTSTRAP_PASSWORD
        admin_user = db.query(User).filter(
            (User.email == admin_email) | (User.role == "admin")
        ).first()
        if not admin_user:
            master_admin = User(
                email=admin_email,
                hashed_password=get_password_hash(admin_password),
                full_name="System Administrator",
                phone_number="+233240000000",
                role="admin",
                location="Takoradi, Western Region",
                is_active=True
            )
            db.add(master_admin)
            db.commit()
            if admin_password == "admin123":
                print(
                    f"WARNING: System admin bootstrapped ({admin_email}) with default password. "
                    "Set ADMIN_BOOTSTRAP_PASSWORD in production environment."
                )
            else:
                print(f"System Administrator account bootstrapped: {admin_email}")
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

# HTTP Security Headers Middleware
app.add_middleware(SecurityHeadersMiddleware)

# Strict CORS configuration (no wildcard origins with credentials)
configured_origins = [
    origin.strip()
    for origin in settings.ALLOWED_ORIGINS.split(",")
    if origin.strip() and origin.strip() != "*"
]
cors_kwargs = {
    "allow_origins": configured_origins,
    "allow_credentials": True,
    "allow_methods": ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    "allow_headers": ["Authorization", "Content-Type", "Accept", "X-Requested-With"],
}
if settings.ENVIRONMENT.lower() != "production":
    cors_kwargs["allow_origin_regex"] = r"^http://(localhost|127\.0\.0\.1)(:\d+)?$"
app.add_middleware(CORSMiddleware, **cors_kwargs)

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
app.include_router(live.router, prefix=settings.API_V1_STR)
app.include_router(emails.router, prefix=settings.API_V1_STR)
app.include_router(notifications.router, prefix=settings.API_V1_STR)
app.include_router(chatbot.router, prefix=settings.API_V1_STR)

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

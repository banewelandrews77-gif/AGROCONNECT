# AGROCONNECT

### Takoradi Technical University — Department of Computer Science
**Final Year Project**: *Design and Implementation of AGROCONNECT: An Agricultural Marketplace for Connecting Farmers with Buyers*

---

## 🌾 Project Overview

**AGROCONNECT** is a full-stack digital agricultural marketplace engineered to eliminate traditional middlemen by connecting farmers directly with commercial and domestic buyers across the Western Region of Ghana.

The system incorporates:
- **Role-Based Access Control**: Farmers, Buyers, Delivery Agents, Administrators.
- **Paystack Real-Money & Sandbox Payment Module**: Automatic derived payouts to farmer Paystack subaccounts, platform commission deductions (5%), and minor currency calculation (pesewas).
- **Logistics & Delivery Dispatch**: Dispatch milestones (`ASSIGNED -> ACCEPTED -> PICKED_UP -> IN_TRANSIT -> DELIVERED`) with GPS breadcrumb tracking.
- **AI Recommendation Engine**: Scikit-learn TF-IDF content-based similarity and cold-start popularity ranking.
- **Verified Purchase Reviews**: Buyer reviews restricted strictly to confirmed orders.
- **Real-Time Communication**: In-app buyer-farmer messaging.
- **Administrative Governance & Audit Logging**: Immutable security activity logging (`USER_LOGIN`, `ORDER_CREATED`, `PAYMENT_UPDATED`, etc.) and operational analytics.

---

## 🛠️ Technology Stack

| Layer | Technology | Details |
|---|---|---|
| **Frontend** | React 19 + TypeScript + Vite | Tailwind CSS v4, Lucide Icons, React Router |
| **Backend** | Python 3.12 + FastAPI | Uvicorn, Pydantic v2, WebSockets, JWT (JOSE) |
| **Database** | SQLAlchemy ORM | SQLite (instant zero-config) / PostgreSQL ready |
| **AI Engine** | Scikit-learn + NumPy | TF-IDF Vectorizer + Cosine Similarity + Cold Start |
| **Payments** | Paystack API | Subaccounts split settlement, HMAC SHA512 webhooks |
| **Security** | Argon2 / Bcrypt | Salted password hashing, RBAC, Audit logging |

---

## 🚀 Quick Start Guide

### 1. Launch the Backend API
Double click `run_backend.bat` or run:
```powershell
cd backend
.\venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```
- **Backend API**: http://127.0.0.1:8000
- **Interactive Swagger Documentation**: http://127.0.0.1:8000/docs

### 2. Launch the Frontend Client
Double click `run_frontend.bat` or run:
```powershell
cd frontend
npm run dev
```
- **Web Application**: http://localhost:5173

### 3. Reset / Re-seed Master Data (Anytime)
Double click `seed_demo.bat` or run:
```powershell
cd backend
.\venv\Scripts\python.exe seed.py
```

---

## 👥 Preloaded Demonstration Personas

You can switch between any persona with **one click** using the **"Demo Persona"** dropdown on the top banner:

| Role | Account Email | Password | Primary Capabilities |
|---|---|---|---|
| **🛒 Buyer** | `buyer.emmanuel@agroconnect.com` | `password123` | Browse catalog, AI recommendations, cart, Paystack checkout, track delivery, review produce |
| **🌾 Farmer** | `farmer.kofi@agroconnect.com` | `password123` | Add/manage produce listings, stock levels, incoming order preparation, Paystack subaccount & payouts |
| **🚚 Delivery Agent** | `agent.yaw@agroconnect.com` | `password123` | View assigned jobs, advance milestones (`PICKED_UP -> IN_TRANSIT -> DELIVERED`), log GPS coordinates |
| **🛡️ Administrator** | `admin@agroconnect.com` | `password123` | Marketplace KPI metrics, commission totals, user access control, AI precision stats, audit log stream |

---

## 💳 Paystack Payment & Farmer Settlement Architecture (PRD Section 11)

1. **Minor Currency Arithmetic**: All monetary quantities are represented internally as integer pesewas (`GH₵ 45.00` = `4500 pesewas`) to prevent floating-point inaccuracies.
2. **Dynamic Multi-Farmer Split**: When an order contains items from multiple farmers, the backend recalculates each farmer's share server-side and retains a configurable 5% platform commission.
3. **Subaccount Payouts**: Farmers link their Ghanaian bank accounts (GCB, Ecobank, Fidelity, etc.), receiving verified Paystack subaccount codes (`ACCT_sub_*`).
4. **Server-Side Verification**: Orders transition to `CONFIRMED` only after successful server verification. Webhooks validate the `x-paystack-signature` using HMAC SHA512.

---

## 🤖 AI Recommendation Pipeline (PRD Section 17)

```
Buyer Interactions (Cart & Orders) 
       ↓
Feature Extraction (Categories, Titles, Descriptions, Locations)
       ↓
Scikit-learn TF-IDF Vectorizer
       ↓
Cosine Similarity Ranking vs Catalog
       ↓
Cold-Start Fallback (Recency & Review Popularity)
```
- **Precision@K**: ~82% benchmark simulation
- **Catalog Coverage**: 100% active catalog inclusion
- **Inspection**: View live model stats in the Admin Console under the AI Diagnostics tab.

---

## 📁 Project Structure

```
ACROCCONECT/
├── backend/
│   ├── app/
│   │   ├── models/        # SQLAlchemy database entities (12 models)
│   │   ├── schemas/       # Pydantic request/response schemas
│   │   ├── routers/       # REST & WebSocket API endpoints (11 routers)
│   │   ├── services/      # Auth, Paystack, AI Recommender, Audit, WebSockets
│   │   ├── config.py      # App settings & environment loader
│   │   ├── database.py    # Database connection session provider
│   │   └── main.py        # FastAPI entrypoint
│   ├── requirements.txt   # Backend dependencies
│   └── seed.py            # Master database seeding script
├── frontend/
│   ├── src/
│   │   ├── components/    # Navbar, Footer, ProductCard, Modals, Drawer
│   │   ├── context/       # AuthContext, CartContext
│   │   ├── pages/         # Marketplace, Farmer, Deliveries, Orders, Admin, Messages
│   │   ├── types.ts       # TypeScript type definitions
│   │   ├── api.ts         # Authenticated API client
│   │   └── App.tsx        # Router setup
│   └── package.json       # Frontend dependencies
├── run_backend.bat        # 1-click backend launcher
├── run_frontend.bat       # 1-click frontend launcher
├── seed_demo.bat          # 1-click database reset
└── README.md              # Project manual
```

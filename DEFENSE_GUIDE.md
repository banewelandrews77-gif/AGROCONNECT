# AGROCONNECT — Project Defense & Viva Presentation Guide

### Takoradi Technical University — Department of Computer Science
**Project Title**: *Design and Implementation of AGROCONNECT: An Agricultural Marketplace for Connecting Farmers with Buyers*

---

## 🎯 1. Academic Abstract & Problem Statement

### Problem Statement
In Ghana and the wider sub-Saharan Africa, smallholder farmers often struggle with post-harvest losses and depressed farm-gate prices due to multiple layers of middlemen, lack of market discovery, opaque transportation logistics, and delayed payment settlements.

### Proposed Solution
**AGROCONNECT** is an integrated digital marketplace designed specifically for Ghanaian agriculture:
1. Direct farmer-to-buyer listing and discovery.
2. Real-money Paystack payment routing with automatic split payouts to farmer subaccounts and transparent platform commission (5%).
3. GPS-coordinated delivery dispatch lifecycle with milestone progression.
4. AI-assisted content-based product recommendations using Scikit-learn.
5. Strict verified-buyer purchase gating for product ratings and reviews.
6. Comprehensive role-based access control and immutable security audit logging.

---

## 🏛️ 2. Architectural Blueprint

```
                      ┌────────────────────────────────────────┐
                      │     Web Client: React 19 + TypeScript  │
                      │   (Tailwind CSS v4 + Responsive UI)    │
                      └───────────────────┬────────────────────┘
                                          │ REST / WebSocket
                                          ▼
                      ┌────────────────────────────────────────┐
                      │      FastAPI High-Performance Backend  │
                      │    (Python 3.12, Uvicorn, Pydantic v2) │
                      └───────┬───────────┬────────────┬───────┘
                              │           │            │
             ┌────────────────┘           │            └────────────────┐
             ▼                            ▼                             ▼
┌─────────────────────────┐  ┌────────────────────────┐  ┌─────────────────────────┐
│ Paystack Payment Engine │  │ Scikit-learn AI Engine │  │ Real-time WebSockets    │
│ • Subaccount Payouts    │  │ • TF-IDF Vector Space  │  │ • Buyer-Farmer Chat     │
│ • Dynamic Splits        │  │ • Cosine Similarity    │  │ • Delivery Waypoints    │
│ • HMAC SHA512 Webhooks  │  │ • Cold-Start Fallback  │  │                         │
└─────────────────────────┘  └────────────────────────┘  └─────────────────────────┘
                                          │
                                          ▼
                      ┌────────────────────────────────────────┐
                      │        Relational Database Layer       │
                      │   (SQLAlchemy ORM + SQLite/PostgreSQL) │
                      └────────────────────────────────────────┘
```

---

## 💡 3. Step-by-Step Defense Demonstration Script

When presenting to your supervisor or defense panel:

### Step 1: System Boot & Architecture
1. Open the project in browser: **`http://localhost:5173`**
2. Explain the TTU CS department header and note that the application runs with an asynchronous FastAPI backend (**`http://127.0.0.1:8000/docs`**).

### Step 2: Buyer Discovery & AI Recommendation (PRD Section 8 & 17)
1. In the top bar, select **`🛒 Buyer (Emmanuel)`**.
2. Point out the **AI-Curated Recommendations** section powered by Scikit-learn TF-IDF ranking.
3. Use the category filters (`Tubers & Roots`, `Vegetables`, etc.) and search for *"Plantain"*.
4. Open the product details modal: show stock units, farm location, verified customer reviews, and unit prices in Ghanaian Cedis (GH₵).
5. Add 2 bunches of Fresh Apem Plantain and 1 crate of Roma Tomatoes to cart.

### Step 3: Transparent Paystack Split Checkout (PRD Section 11)
1. Open the Cart Drawer and click **`Proceed to Checkout`**.
2. Enter delivery address in Takoradi.
3. Click **`Continue to Paystack`**.
4. **Highlight to the panel**:
   - The backend server derived the participating farmers from immutable order items.
   - Shows the exact breakdown in integer pesewas: 95% allocated to each farmer's Paystack subaccount (`ACCT_sub_*`) and 5% retained by AgroConnect.
5. Click **`Confirm Paystack Payment`** — the system validates the transaction server-side and marks the order as **CONFIRMED**.

### Step 4: Farmer Portal & Settlement Ledger (PRD Section 7 & 11)
1. Switch to **`🌾 Farmer (Kofi Mensah)`**.
2. Navigate to **`Farmer Hub`**.
3. Point out:
   - Live inventory management table.
   - Incoming orders awaiting fulfillment.
   - Click **`Mark Processing`** or **`Ready for Dispatch`**.
   - Show the **Paystack Split Settlement History**: displays the immutable reference, net proceeds, and settlement status.

### Step 5: Logistics Dispatch & Tracking (PRD Section 12 & 13)
1. Switch to **`🚚 Delivery (Yaw Boateng)`**.
2. Navigate to **`Delivery Dispatch`**.
3. Select the active delivery job.
4. Advance the milestone stepper:
   - `ASSIGNED → ACCEPTED → PICKED_UP → IN_TRANSIT → DELIVERED`
5. Show the GPS breadcrumb log recording real coordinates within the Takoradi area.

### Step 6: Administration, AI Diagnostics & Audit Logs (PRD Section 18 & 19)
1. Switch to **`🛡️ Admin Console`**.
2. Navigate to **`Admin Portal`**.
3. Highlight:
   - **Financial KPIs**: Gross marketplace volume and accumulated platform commissions in GH₵.
   - **AI Evaluation Panel**: Precision@K (82%), catalog coverage (100%), and model strategy explanation.
   - **User Directory**: Account activation and role alteration.
   - **Security Audit Stream**: Immutable audit records for `USER_LOGIN`, `ORDER_CREATED`, `PAYMENT_UPDATED`, etc.

---

## ❓ 4. Frequently Asked Questions by Defense Panels

**Q1: Why did you choose FastAPI over traditional Django or Flask?**
> *FastAPI is built on modern Python 3.12 asynchronous primitives (ASGI), providing native support for WebSockets, automatic OpenAPI/Swagger documentation, and Pydantic v2 data validation with near Go/NodeJS throughput.*

**Q2: How does the Paystack integration work if internet is unavailable or in sandbox mode?**
> *The system implements a resilient dual-mode provider architecture. If live Paystack keys are provided, it connects to Paystack's official API and validates webhooks via HMAC SHA512 signatures. If in sandbox/demonstration mode, it provides zero-latency server-side simulation matching the exact Paystack data schema.*

**Q3: How is monetary precision handled?**
> *Per PRD Section 11.3, monetary arithmetic is never executed using floating-point types due to IEEE 754 precision issues. All transactions and split balances are stored as integer minor units (pesewas, where GH₵ 1.00 = 100 pesewas).*

**Q4: How does the AI recommendation handle new users with no order history (Cold-Start)?**
> *Per PRD Section 17.4, when a buyer has no prior order or cart corpus, the recommender automatically falls back to an explainable hybrid ranking combining catalog recency and review rating popularity.*

**Q5: How do you prevent fake reviews?**
> *Per PRD Section 15, the `POST /api/reviews` endpoint validates database integrity: the review is permitted only if the buyer has a verified order containing that specific product that reached `DELIVERED` status.*

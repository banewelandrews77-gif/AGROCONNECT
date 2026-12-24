# AGROCONNECT Public Deployment Guide

This guide deploys all three parts of AGROCONNECT over real public **HTTPS** (so live camera, microphone, back-camera flip, and WebSockets work on any phone and browser without certificate warnings).

| Component | Recommended Host | Directory |
| :--- | :--- | :--- |
| **Backend API + PostgreSQL** | Render (`render.yaml`) or Railway | `backend/` |
| **Web Application (Next.js)** | Vercel | `frontend/` |
| **Mobile App (Flutter Web PWA)** | Cloudflare Pages or Netlify | `mobile_flutter/` |

---

## Step 1 — Push Your Code to GitHub

1. Create a new repository on [GitHub](https://github.com/new) (e.g., `agroconnect`).
2. From the project root (`ACROCCONECT`), commit and push:
   ```powershell
   git add .
   git commit -m "Prepare AGROCONNECT for public deployment"
   git remote add origin https://github.com/<YOUR-USERNAME>/agroconnect.git
   git branch -M main
   git push -u origin main
   ```
   *(Local `.db` files, `.env`, `venv/`, `.certs/`, and `mobile_flutter/build/` are excluded by `.gitignore`.)*

---

## Step 2 — Deploy Backend API + PostgreSQL (Render)

1. Sign in at [Render](https://render.com) with GitHub.
2. Click **New → Blueprint** and select your `agroconnect` repo.
   - Render detects [`render.yaml`](render.yaml) automatically and provisions:
     - `agroconnect-api` (FastAPI web service, health check `/api/health`)
     - `agroconnect-db` (managed PostgreSQL database; `postgres://` is normalized automatically in `backend/app/database.py`)
   - *Alternative (Railway):* Create a new service pointing to `backend/` — Railway detects [`backend/Dockerfile`](backend/Dockerfile) automatically. Attach a PostgreSQL plugin and set the same env vars below.
3. Fill in these environment variables when prompted (or in **Environment** after creation):
   - `ALLOWED_ORIGINS`: Your live frontend + mobile URLs, comma-separated (update after Steps 3 & 4), e.g.
     `https://agroconnect.vercel.app,https://agroconnect-mobile.pages.dev`
   - `FRONTEND_URL`: `https://agroconnect.vercel.app`
   - `ADMIN_BOOTSTRAP_PASSWORD`: A strong password (do **not** leave `admin123`)
   - `PAYSTACK_SECRET_KEY` / `PAYSTACK_PUBLIC_KEY`: Test or live keys from Paystack
   - `SMTP_HOST`, `SMTP_USER`, `SMTP_PASSWORD` *(optional for OTP & transporter emails)*
4. After deploy, copy your backend URL (e.g., `https://agroconnect-api.onrender.com`) and verify:
   `https://agroconnect-api.onrender.com/api/health` → `{"status":"healthy","service":"AGROCONNECT API"}`

---

## Step 3 — Deploy the Web Application (Vercel)

1. Sign in at [Vercel](https://vercel.com) with GitHub → **Add New → Project** → select `agroconnect`.
2. Set **Root Directory** to `frontend`.
3. Add these **Environment Variables**:
   - `BACKEND_API_URL` = `https://agroconnect-api.onrender.com` *(no trailing slash; used by `next.config.ts` rewrites for `/api/*` and `/uploads/*`)*
   - `NEXT_PUBLIC_WS_BASE_URL` = `wss://agroconnect-api.onrender.com/api` *(used by `LivePage.tsx` for real-time live video & chat)*
4. Click **Deploy**. Note your live web URL (e.g., `https://agroconnect.vercel.app`).

---

## Step 4 — Deploy the Mobile App (Flutter Web PWA on Cloudflare Pages or Netlify)

You can build locally and upload `mobile_flutter/build/web` (fastest — no cloud Flutter SDK setup needed):

1. Build the Flutter web bundle pointing to your live backend HTTPS URL:
   ```powershell
   cd mobile_flutter
   flutter build web --release --dart-define=API_BASE_URL=https://agroconnect-api.onrender.com/api
   ```
   *(This automatically includes [`web/_redirects`](mobile_flutter/web/_redirects) for SPA routing and [`web/_headers`](mobile_flutter/web/_headers) with `Permissions-Policy: camera=(self), microphone=(self), geolocation=(self), payment=()`.)*
2. Upload `mobile_flutter\build\web`:
   - **Cloudflare Pages:** Dashboard → **Workers & Pages → Create → Pages → Upload assets** → drag & drop the contents of `mobile_flutter\build\web`.
   - **Netlify:** Dashboard → **Add new site → Deploy manually** → drag & drop `mobile_flutter\build\web`.
3. Note your mobile app URL (e.g., `https://agroconnect-mobile.pages.dev`). Users on Android/iOS can open it in Chrome/Safari and tap **Add to Home Screen** to install it like an app!

*(Optional — Native Android `.apk`: Once Android Studio / Android SDK is installed on your PC, run:)*
```powershell
cd mobile_flutter
flutter build apk --release --dart-define=API_BASE_URL=https://agroconnect-api.onrender.com/api
```

---

## Step 5 — Final Wiring Checklist

1. Go back to Render → `agroconnect-api` → **Environment** and update:
   - `ALLOWED_ORIGINS` = `https://<your-vercel-url>,https://<your-mobile-url>`
   - `FRONTEND_URL` = `https://<your-vercel-url>`
   - Redeploy the backend service so CORS updates apply.
2. In your **Paystack Dashboard** → Settings → API Keys & Webhooks:
   - Set **Webhook URL** to `https://<your-backend-url>/api/payments/webhook`.
3. **Production Storage Note:** Uploaded product images on free Render/Railway instances are stored on ephemeral disk. When you scale beyond a demo, connect Cloudinary or Cloudflare R2 so uploads persist across restarts.
4. **Live Video on Different Networks:** WebRTC works directly on Wi-Fi and most mobile networks via STUN, but for strict corporate/cellular NATs add a TURN service (e.g., Metered TURN) or set `AGORA_APP_ID` on the backend.

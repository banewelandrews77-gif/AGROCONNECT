# AGROCONNECT Flutter Mobile App

Premium Material 3 mobile application for **AGROCONNECT** (Ghana Farm-to-Buyer Marketplace), built with MVVM + Repository architecture and connected directly to the FastAPI backend (`backend/`).

## Full Feature Parity With the Web App
- **Smartphone Chassis Preview on Desktop/Web**: When launched on Windows Desktop or Chrome, `MobileDeviceFrame` presents the app inside an interactive smartphone frame (`406 × 844`) with a status bar, dynamic island, home gesture bar, and **Expand** toggle. On mobile devices it runs edge-to-edge natively.
- **Buyer Marketplace & Home**: Curved emerald hero header, tappable **Deliver To** picker (all 16 Ghana regions), elevated search bar + filter/sort bottom sheet, Farm Stories strip, Quick Actions, Swipeable Spotlight carousel, Category rail, AI Picks carousel, 2-column produce grid, Product Detail sheet with verified buyer reviews & **Chat Farmer**, Cart & Paystack Checkout (`CheckoutSheet`), and Orders with 5-step progress & **Submit Review**.
- **Farmer Hub (`FarmerHubView`)**: Add/edit/delete produce listings with approval badges, manage incoming orders (`Pack Produce`, `Ready for Dispatch`), configure Paystack payout subaccount, inspect split settlements, and launch **Go Live** broadcasts.
- **Transporter GPS Dispatch (`TransporterHubView`)**: Filter active/delivered jobs, step through dispatch milestones (`ASSIGNED -> ACCEPTED -> PICKED_UP -> IN_TRANSIT -> DELIVERED`), push Ghana regional GPS coordinates, simulate highway routes, and inspect GPS breadcrumbs.
- **Admin Governance Portal (`AdminPortalView`)**: Platform KPIs (`Total Users`, `Pending Approvals`, `Gross Volume`, `Commission 5%`), Approve/Reject/Delete listings, manage/suspend/change user roles, moderate live streams & reports, configure & test Paystack and SMTP Email integrations, inspect AI model metrics, and stream security Audit Logs.
- **AgroConnect Live (`LiveView`)**: Discover live farm broadcasts, join viewer chat, shop pinned produce directly into cart, report streams, view replays, and host **Go Live** broadcasts (for Farmers/Admins).
- **Messages, Email Inbox & Notifications**: Direct Buyer–Farmer chat threads (`MessagesView`), SMTP/IMAP Email Inbox + Compose, and real-time Notifications sheet.
- **AgroBot AI Assistant**: Floating `Ask AgroBot` FAB & interactive sheet backed by `POST /api/chatbot/ask` with inline produce cards, 1-tap Add to Cart, quick chips, and offline fallback.

## Running Locally

1. Start the FastAPI backend (`run_backend.bat` from the project root) on port `8000`.
2. Double-click `run_mobile.bat`, or run from `mobile_flutter/`:
   ```powershell
   cd mobile_flutter
   flutter pub get
   flutter run -d chrome
   ```
   Or target Android/Windows with a custom backend URL:
   ```powershell
   flutter run --dart-define=API_BASE_URL=http://192.168.1.50:8000/api
   ```

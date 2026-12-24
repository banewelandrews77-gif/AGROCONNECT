import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { ToastProvider } from './context/ToastContext';
import { Navbar } from './components/Navbar';
import { MobileBottomNav } from './components/MobileBottomNav';
import { CartDrawer } from './components/CartDrawer';
import { Footer } from './components/Footer';
import { MarketplacePage } from './views/MarketplacePage';
import { FarmerDashboardPage } from './views/FarmerDashboardPage';
import { DeliveriesPage } from './views/DeliveriesPage';
import { OrdersPage } from './views/OrdersPage';
import { AdminPage } from './views/AdminPage';
import { MessagesPage } from './views/MessagesPage';
import { RegisterPage } from './views/RegisterPage';
import { LoginPage } from './views/LoginPage';
import { LivePage } from './views/LivePage';

function AppContent() {
  const { isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-emerald-950 text-white flex flex-col items-center justify-center p-4">
        <div className="w-14 h-14 border-4 border-emerald-400 border-t-transparent rounded-full animate-spin mb-4" />
        <div className="text-base font-bold tracking-tight">Initializing AGROCONNECT...</div>
        <div className="text-xs text-emerald-300/80 mt-1">Takoradi Technical University • Computer Science Department</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col justify-between bg-slate-50 text-slate-900 font-sans selection:bg-emerald-600 selection:text-white pb-16 md:pb-0">
      <div>
        <Navbar />
        <CartDrawer />
        <main>
          <Routes>
            <Route path="/" element={<MarketplacePage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/farmer" element={<FarmerDashboardPage />} />
            <Route path="/deliveries" element={<DeliveriesPage />} />
            <Route path="/orders" element={<OrdersPage />} />
            <Route path="/admin" element={<AdminPage />} />
            <Route path="/messages" element={<MessagesPage />} />
            <Route path="/live" element={<LivePage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
      <Footer />
      {/* Native App-Style Mobile Bottom Navigation Bar */}
      <MobileBottomNav />
    </div>
  );
}

export function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <CartProvider>
          <BrowserRouter>
            <AppContent />
          </BrowserRouter>
        </CartProvider>
      </AuthProvider>
    </ToastProvider>
  );
}

export default App;

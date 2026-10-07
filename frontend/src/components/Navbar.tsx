import React from 'react';
import { Link } from 'react-router-dom';
import {
  ShoppingBag,
  Sprout,
  Truck,
  ShieldCheck,
  MessageSquare,
  LogOut,
  LogIn,
  UserPlus,
  Layers
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';

export const Navbar: React.FC = () => {
  const { user, logout } = useAuth();
  const { totalItems, setIsCartOpen } = useCart();

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-emerald-100 shadow-xs">
      {/* Top Academic Banner */}
      <div className="bg-emerald-900 text-emerald-100 text-xs py-1.5 px-4 font-medium flex justify-between items-center">
        <div className="flex items-center gap-2">
          <span className="bg-emerald-700/80 px-2 py-0.5 rounded text-[10px] uppercase font-bold tracking-wider">
            TTU • Computer Science
          </span>
          <span className="hidden sm:inline">Final Year Project: Agricultural Marketplace for Connecting Farmers with Buyers</span>
        </div>

        <div className="flex items-center gap-3 text-xs">
          {user ? (
            <span className="text-emerald-300 font-semibold">
              Signed in as: <span className="text-white capitalize">{user.full_name} ({user.role.replace('_', ' ')})</span>
            </span>
          ) : (
            <div className="flex items-center gap-2">
              <Link to="/login" className="text-emerald-200 hover:text-white transition-colors">
                Sign In
              </Link>
              <span>•</span>
              <Link to="/register" className="text-emerald-200 hover:text-white font-bold transition-colors">
                Register
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Main Navigation Bar */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Brand */}
        <Link to="/" className="flex items-center gap-2 group">
          <div className="w-10 h-10 rounded-xl bg-emerald-600 flex items-center justify-center text-white shadow-sm group-hover:bg-emerald-700 transition-colors">
            <Sprout className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xl font-bold tracking-tight text-slate-900 flex items-center gap-1.5">
              AGRO<span className="text-emerald-600">CONNECT</span>
            </div>
            <p className="text-[10px] text-slate-500 leading-none">Takoradi Digital Farm Market</p>
          </div>
        </Link>

        {/* Navigation Links */}
        <nav className="hidden md:flex items-center gap-1 text-sm font-medium text-slate-600">
          <Link
            to="/"
            className="px-3 py-2 rounded-lg hover:text-emerald-700 hover:bg-emerald-50 transition-colors"
          >
            Marketplace
          </Link>

          {user?.role === 'farmer' && (
            <Link
              to="/farmer"
              className="px-3 py-2 rounded-lg text-emerald-700 bg-emerald-50 flex items-center gap-1.5 font-semibold"
            >
              <Sprout className="w-4 h-4" />
              Farmer Hub
            </Link>
          )}

          {user?.role === 'delivery_agent' && (
            <Link
              to="/deliveries"
              className="px-3 py-2 rounded-lg text-emerald-700 bg-emerald-50 flex items-center gap-1.5 font-semibold"
            >
              <Truck className="w-4 h-4" />
              Delivery Dispatch
            </Link>
          )}

          {user?.role === 'admin' && (
            <Link
              to="/admin"
              className="px-3 py-2 rounded-lg text-purple-700 bg-purple-50 flex items-center gap-1.5 font-semibold"
            >
              <ShieldCheck className="w-4 h-4" />
              Admin Portal
            </Link>
          )}

          {user && (
            <>
              <Link
                to="/orders"
                className="px-3 py-2 rounded-lg hover:text-emerald-700 hover:bg-emerald-50 transition-colors flex items-center gap-1"
              >
                <Layers className="w-4 h-4" />
                Orders
              </Link>
              <Link
                to="/messages"
                className="px-3 py-2 rounded-lg hover:text-emerald-700 hover:bg-emerald-50 transition-colors flex items-center gap-1"
              >
                <MessageSquare className="w-4 h-4" />
                Messages
              </Link>
            </>
          )}
        </nav>

        {/* Actions */}
        <div className="flex items-center gap-3">
          {/* Shopping Cart Button */}
          <button
            onClick={() => setIsCartOpen(true)}
            className="relative p-2.5 rounded-xl border border-slate-200 text-slate-700 hover:border-emerald-500 hover:text-emerald-600 hover:bg-emerald-50/50 transition-all flex items-center"
            title="View Cart"
          >
            <ShoppingBag className="w-5 h-5" />
            {totalItems > 0 && (
              <span className="absolute -top-1.5 -right-1.5 bg-emerald-600 text-white text-[11px] font-bold w-5 h-5 rounded-full flex items-center justify-center shadow-xs">
                {totalItems}
              </span>
            )}
          </button>

          {/* User Profile / Auth State */}
          {user ? (
            <div className="flex items-center gap-2 border-l border-slate-200 pl-3">
              <div className="text-right hidden sm:block">
                <div className="text-xs font-semibold text-slate-900">{user.full_name}</div>
                <div className="text-[10px] text-emerald-600 font-medium capitalize">
                  {user.role.replace('_', ' ')}
                </div>
              </div>
              <button
                onClick={logout}
                className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                title="Logout"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:text-emerald-700 hover:bg-slate-100 rounded-xl transition-colors"
              >
                <LogIn className="w-4 h-4" />
                Sign In
              </Link>
              <Link
                to="/register"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-600 rounded-xl hover:bg-emerald-700 transition-colors shadow-xs"
              >
                <UserPlus className="w-4 h-4" />
                Register
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

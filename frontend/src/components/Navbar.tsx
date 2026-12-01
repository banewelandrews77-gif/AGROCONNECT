'use client';

import React from 'react';
import { Link, useLocation } from './NavigationAdapter';
import {
  ShoppingBag,
  Sprout,
  Truck,
  ShieldCheck,
  MessageSquare,
  LogOut,
  LogIn,
  UserPlus,
  Layers,
  Store,
  Radio
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';

export const Navbar: React.FC = () => {
  const { user, logout } = useAuth();
  const { totalItems, setIsCartOpen } = useCart();
  const location = useLocation();

  const isActive = (path: string) => location.pathname === path;

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/80 shadow-xs">
      {/* Top Academic Departmental Bar */}
      <div className="bg-emerald-950 text-emerald-100 text-[11px] py-1 px-4 font-medium flex justify-between items-center border-b border-emerald-900/60">
        <div className="flex items-center gap-2">
          <span className="bg-emerald-700/70 text-emerald-100 px-2 py-0.5 rounded text-[9px] uppercase font-extrabold tracking-wider border border-emerald-600/50">
            TTU • Computer Science
          </span>
          <span className="hidden sm:inline text-emerald-200/90 font-medium">
            Final Year Project: Agricultural Marketplace for Connecting Farmers with Buyers
          </span>
        </div>

        <div className="flex items-center gap-3">
          {user ? (
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span className="text-emerald-200 font-semibold text-[11px]">
                {user.full_name} <span className="text-emerald-400 font-mono">({user.role === 'delivery_agent' ? 'transporter' : user.role.replace('_', ' ')})</span>
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-[11px]">
              <Link to="/login" className="text-emerald-200 hover:text-white font-medium transition-colors">
                Sign In
              </Link>
              <span className="text-emerald-700">•</span>
              <Link to="/register" className="text-emerald-100 hover:text-white font-bold transition-colors">
                Register
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Main App Navigation Bar */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
        {/* Brand / Logo */}
        <Link to="/" className="flex items-center gap-2.5 group shrink-0">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-600 to-emerald-800 flex items-center justify-center text-white shadow-sm shadow-emerald-900/20 group-hover:scale-105 transition-transform">
            <Sprout className="w-5 h-5 text-emerald-100" />
          </div>
          <div>
            <div className="text-lg sm:text-xl font-extrabold tracking-tight text-slate-900 flex items-center gap-1">
              AGRO<span className="text-emerald-600">CONNECT</span>
            </div>
            <p className="text-[10px] text-slate-500 font-medium leading-none hidden sm:block">
              Ghana's Farm-to-Buyer Marketplace
            </p>
          </div>
        </Link>

        {/* Desktop Navigation Links */}
        <nav className="hidden md:flex items-center gap-1.5 text-xs font-semibold text-slate-600">
          <Link
            to="/"
            className={`px-3.5 py-2 rounded-xl transition-all flex items-center gap-1.5 ${
              isActive('/')
                ? 'bg-emerald-50 text-emerald-800 font-bold border border-emerald-200/80 shadow-xs'
                : 'hover:text-emerald-700 hover:bg-slate-100/70'
            }`}
          >
            <Store className="w-4 h-4 text-emerald-600" />
            Marketplace
          </Link>

          <Link
            to="/live"
            className={`px-3.5 py-2 rounded-xl transition-all flex items-center gap-1.5 ${
              isActive('/live')
                ? 'bg-rose-50 text-rose-700 font-bold border border-rose-200/80 shadow-xs'
                : 'hover:text-rose-600 hover:bg-rose-50/60'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
            Live
          </Link>

          {user?.role === 'farmer' && (
            <Link
              to="/farmer"
              className={`px-3.5 py-2 rounded-xl transition-all flex items-center gap-1.5 ${
                isActive('/farmer')
                  ? 'bg-emerald-50 text-emerald-800 font-bold border border-emerald-200/80 shadow-xs'
                  : 'hover:text-emerald-700 hover:bg-slate-100/70'
              }`}
            >
              <Sprout className="w-4 h-4 text-emerald-600" />
              Farmer Hub
            </Link>
          )}

          {(user?.role === 'delivery_agent' || user?.role === 'transporter') && (
            <Link
              to="/deliveries"
              className={`px-3.5 py-2 rounded-xl transition-all flex items-center gap-1.5 ${
                isActive('/deliveries')
                  ? 'bg-blue-50 text-blue-800 font-bold border border-blue-200/80 shadow-xs'
                  : 'hover:text-blue-700 hover:bg-slate-100/70'
              }`}
            >
              <Truck className="w-4 h-4 text-blue-600" />
              Transporter Hub
            </Link>
          )}

          {user?.role === 'admin' && (
            <Link
              to="/admin"
              className={`px-3.5 py-2 rounded-xl transition-all flex items-center gap-1.5 ${
                isActive('/admin')
                  ? 'bg-purple-50 text-purple-800 font-bold border border-purple-200/80 shadow-xs'
                  : 'hover:text-purple-700 hover:bg-slate-100/70'
              }`}
            >
              <ShieldCheck className="w-4 h-4 text-purple-600" />
              Admin Portal
            </Link>
          )}

          {user && (
            <>
              <Link
                to="/orders"
                className={`px-3.5 py-2 rounded-xl transition-all flex items-center gap-1.5 ${
                  isActive('/orders')
                    ? 'bg-emerald-50 text-emerald-800 font-bold border border-emerald-200/80 shadow-xs'
                    : 'hover:text-emerald-700 hover:bg-slate-100/70'
                }`}
              >
                <Layers className="w-4 h-4 text-emerald-600" />
                Orders
              </Link>
              <Link
                to="/messages"
                className={`px-3.5 py-2 rounded-xl transition-all flex items-center gap-1.5 ${
                  isActive('/messages')
                    ? 'bg-emerald-50 text-emerald-800 font-bold border border-emerald-200/80 shadow-xs'
                    : 'hover:text-emerald-700 hover:bg-slate-100/70'
                }`}
              >
                <MessageSquare className="w-4 h-4 text-emerald-600" />
                Messages
              </Link>
            </>
          )}
        </nav>

        {/* Right Side Actions & Cart Trigger */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Mobile Quick Live Shortcut */}
          <Link
            to="/live"
            className={`md:hidden inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold border transition-colors ${
              isActive('/live')
                ? 'bg-rose-600 text-white border-rose-600'
                : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
            }`}
          >
            <Radio className="w-3.5 h-3.5" />
            <span>LIVE</span>
          </Link>

          {/* Shopping Cart Button */}
          <button
            onClick={() => setIsCartOpen(true)}
            className="relative p-2.5 rounded-2xl border border-slate-200 text-slate-700 hover:border-emerald-500 hover:text-emerald-700 hover:bg-emerald-50/50 transition-all flex items-center shadow-xs"
            title="Open Shopping Cart"
          >
            <ShoppingBag className="w-5 h-5" />
            {totalItems > 0 && (
              <span className="absolute -top-1.5 -right-1.5 bg-emerald-600 text-white text-[11px] font-extrabold w-5 h-5 rounded-full flex items-center justify-center shadow-xs animate-bounce">
                {totalItems}
              </span>
            )}
          </button>

          {/* User Profile / Auth State */}
          {user ? (
            <div className="flex items-center gap-2 border-l border-slate-200 pl-2 sm:pl-3">
              <div className="text-right hidden sm:block">
                <div className="text-xs font-bold text-slate-900 leading-tight">{user.full_name}</div>
                <div className="text-[10px] text-emerald-700 font-semibold capitalize font-mono">
                  {user.role === 'delivery_agent' ? 'transporter' : user.role.replace('_', ' ')}
                </div>
              </div>
              <button
                onClick={logout}
                className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-colors"
                title="Sign Out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 sm:gap-2">
              <Link
                to="/login"
                className="inline-flex items-center gap-1 px-3 py-2 text-xs font-bold text-slate-700 hover:text-emerald-700 hover:bg-slate-100 rounded-xl transition-colors"
              >
                <LogIn className="w-4 h-4" />
                <span className="hidden sm:inline">Sign In</span>
              </Link>
              <Link
                to="/register"
                className="inline-flex items-center gap-1 px-3.5 py-2 text-xs font-bold text-white bg-emerald-600 rounded-xl hover:bg-emerald-700 transition-colors shadow-sm"
              >
                <UserPlus className="w-4 h-4" />
                <span>Register</span>
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

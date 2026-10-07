import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ShoppingBag,
  User as UserIcon,
  Sprout,
  Truck,
  ShieldCheck,
  MessageSquare,
  LogOut,
  LogIn,
  Layers,
  ChevronDown,
  Sparkles
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { UserRole } from '../types';

export const Navbar: React.FC = () => {
  const { user, logout, quickSwitchUser } = useAuth();
  const { totalItems, setIsCartOpen } = useCart();
  const navigate = useNavigate();
  const [roleMenuOpen, setRoleMenuOpen] = useState(false);

  const handleRoleSwitch = async (role: UserRole) => {
    await quickSwitchUser(role);
    setRoleMenuOpen(false);
    if (role === 'farmer') navigate('/farmer');
    else if (role === 'delivery_agent') navigate('/deliveries');
    else if (role === 'admin') navigate('/admin');
    else navigate('/');
  };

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

        {/* Demo Persona Quick Switcher */}
        <div className="flex items-center gap-1.5 text-xs">
          <span className="text-emerald-300 hidden md:inline">Demo Persona:</span>
          <div className="relative">
            <button
              onClick={() => setRoleMenuOpen(!roleMenuOpen)}
              className="flex items-center gap-1 bg-emerald-800 hover:bg-emerald-700 px-2.5 py-0.5 rounded-full text-emerald-100 transition-colors"
            >
              <span className="capitalize font-semibold">{user ? user.role.replace('_', ' ') : 'Select Persona'}</span>
              <ChevronDown className="w-3 h-3" />
            </button>

            {roleMenuOpen && (
              <div className="absolute right-0 mt-1 w-48 bg-white rounded-lg shadow-xl border border-slate-200 py-1 text-slate-800 z-50 text-xs">
                <div className="px-3 py-1.5 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Switch User Role
                </div>
                <button
                  onClick={() => handleRoleSwitch('buyer')}
                  className="w-full text-left px-3 py-1.5 hover:bg-emerald-50 flex items-center justify-between"
                >
                  <span>🛒 Buyer (Emmanuel)</span>
                  {user?.role === 'buyer' && <span className="text-emerald-600 font-bold">✓</span>}
                </button>
                <button
                  onClick={() => handleRoleSwitch('farmer')}
                  className="w-full text-left px-3 py-1.5 hover:bg-emerald-50 flex items-center justify-between"
                >
                  <span>🌾 Farmer (Kofi Mensah)</span>
                  {user?.role === 'farmer' && <span className="text-emerald-600 font-bold">✓</span>}
                </button>
                <button
                  onClick={() => handleRoleSwitch('delivery_agent')}
                  className="w-full text-left px-3 py-1.5 hover:bg-emerald-50 flex items-center justify-between"
                >
                  <span>🚚 Delivery (Yaw Boateng)</span>
                  {user?.role === 'delivery_agent' && <span className="text-emerald-600 font-bold">✓</span>}
                </button>
                <button
                  onClick={() => handleRoleSwitch('admin')}
                  className="w-full text-left px-3 py-1.5 hover:bg-emerald-50 flex items-center justify-between"
                >
                  <span>🛡️ Admin Console</span>
                  {user?.role === 'admin' && <span className="text-emerald-600 font-bold">✓</span>}
                </button>
              </div>
            )}
          </div>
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

        {/* Links */}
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
            <button
              onClick={() => handleRoleSwitch('buyer')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-600 rounded-xl hover:bg-emerald-700 transition-colors shadow-xs"
            >
              <LogIn className="w-4 h-4" />
              Sign In
            </button>
          )}
        </div>
      </div>
    </header>
  );
};

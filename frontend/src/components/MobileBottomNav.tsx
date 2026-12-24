'use client';

import React from 'react';
import { NavLink } from './NavigationAdapter';
import {
  Store,
  Layers,
  Truck,
  MessageSquare,
  Sprout,
  ShieldCheck,
  User,
  LogIn
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';

export const MobileBottomNav: React.FC = () => {
  const { user } = useAuth();
  const { totalItems, canPurchase } = useCart();

  const getProfileLink = () => {
    if (!user) return { to: '/login', label: 'Sign In', icon: LogIn };
    if (user.role === 'farmer') return { to: '/farmer', label: 'Farmer Hub', icon: Sprout };
    if (user.role === 'admin') return { to: '/admin', label: 'Admin', icon: ShieldCheck };
    if (user.role === 'delivery_agent' || user.role === 'transporter') return { to: '/deliveries', label: 'Transporter', icon: Truck };
    return { to: '/orders', label: 'Account', icon: User };
  };

  const profileItem = getProfileLink();
  const ProfileIcon = profileItem.icon;

  return (
    <nav className="fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 shadow-xl md:hidden pb-safe">
      <div className="grid grid-cols-5 h-16 max-w-lg mx-auto items-center px-1">
        {/* Marketplace */}
        <NavLink
          to="/"
          end
          className={({ isActive }) =>
            `flex flex-col items-center justify-center h-full transition-colors relative py-1 ${
              isActive ? 'text-emerald-700 font-bold' : 'text-slate-500 hover:text-slate-800 font-medium'
            }`
          }
        >
          {({ isActive }) => (
            <>
              <div className={`p-1 rounded-xl transition-all ${isActive ? 'bg-emerald-50 scale-105' : ''}`}>
                <Store className="w-5 h-5" />
              </div>
              <span className="text-[10px] tracking-tight mt-0.5">Market</span>
            </>
          )}
        </NavLink>

        {/* Orders */}
        <NavLink
          to="/orders"
          className={({ isActive }) =>
            `flex flex-col items-center justify-center h-full transition-colors relative py-1 ${
              isActive ? 'text-emerald-700 font-bold' : 'text-slate-500 hover:text-slate-800 font-medium'
            }`
          }
        >
          {({ isActive }) => (
            <>
              <div className={`p-1 rounded-xl transition-all relative ${isActive ? 'bg-emerald-50 scale-105' : ''}`}>
                <Layers className="w-5 h-5" />
                {canPurchase && totalItems > 0 && (
                  <span className="absolute -top-1 -right-1 bg-emerald-600 text-white text-[9px] font-extrabold w-4 h-4 rounded-full flex items-center justify-center shadow-xs">
                    {totalItems}
                  </span>
                )}
              </div>
              <span className="text-[10px] tracking-tight mt-0.5">Orders</span>
            </>
          )}
        </NavLink>

        {/* Deliveries / Live GPS Dispatch */}
        <NavLink
          to="/deliveries"
          className={({ isActive }) =>
            `flex flex-col items-center justify-center h-full transition-colors relative py-1 ${
              isActive ? 'text-blue-600 font-bold' : 'text-slate-500 hover:text-slate-800 font-medium'
            }`
          }
        >
          {({ isActive }) => (
            <>
              <div className={`p-1 rounded-xl transition-all relative ${isActive ? 'bg-blue-50 scale-105' : ''}`}>
                <Truck className="w-5 h-5" />
                <span className="absolute top-0.5 right-0.5 w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              </div>
              <span className="text-[10px] tracking-tight mt-0.5">Tracking</span>
            </>
          )}
        </NavLink>

        {/* Messages */}
        <NavLink
          to="/messages"
          className={({ isActive }) =>
            `flex flex-col items-center justify-center h-full transition-colors relative py-1 ${
              isActive ? 'text-emerald-700 font-bold' : 'text-slate-500 hover:text-slate-800 font-medium'
            }`
          }
        >
          {({ isActive }) => (
            <>
              <div className={`p-1 rounded-xl transition-all ${isActive ? 'bg-emerald-50 scale-105' : ''}`}>
                <MessageSquare className="w-5 h-5" />
              </div>
              <span className="text-[10px] tracking-tight mt-0.5">Chat</span>
            </>
          )}
        </NavLink>

        {/* Profile / Role Hub */}
        <NavLink
          to={profileItem.to}
          className={({ isActive }) =>
            `flex flex-col items-center justify-center h-full transition-colors relative py-1 ${
              isActive ? 'text-emerald-700 font-bold' : 'text-slate-500 hover:text-slate-800 font-medium'
            }`
          }
        >
          {({ isActive }) => (
            <>
              <div className={`p-1 rounded-xl transition-all ${isActive ? 'bg-emerald-50 scale-105' : ''}`}>
                <ProfileIcon className="w-5 h-5" />
              </div>
              <span className="text-[10px] tracking-tight mt-0.5 truncate max-w-[55px]">
                {profileItem.label}
              </span>
            </>
          )}
        </NavLink>
      </div>
    </nav>
  );
};

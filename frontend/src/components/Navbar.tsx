'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from './NavigationAdapter';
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
  Radio,
  Bell,
  CheckCheck,
  Check,
  X,
  Headphones
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../api';
import { NotificationItem } from '../types';

export const Navbar: React.FC = () => {
  const { user, logout } = useAuth();
  const { totalItems, setIsCartOpen, canPurchase } = useCart();
  const toast = useToast();
  const location = useLocation();
  const navigate = useNavigate();

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [showNotifs, setShowNotifs] = useState(false);
  const seenNotifIdsRef = useRef<Set<number>>(new Set());
  const hasLoadedNotifsRef = useRef(false);
  const notifDropdownRef = useRef<HTMLDivElement>(null);

  const isActive = (path: string) => location.pathname === path;

  const isTransporterOrAdmin =
    user?.role === 'delivery_agent' || user?.role === 'transporter' || user?.role === 'admin';

  const extractDeliveryId = (link?: string | null): number | null => {
    if (!link) return null;
    const match = link.match(/\/deliveries\?delivery_id=(\d+)/);
    return match ? Number(match[1]) : null;
  };

  const getNotifLinkLabel = (link: string): string => {
    if (link.startsWith('/deliveries')) return 'Respond to Dispatch';
    if (link.startsWith('/live')) return 'Watch Live';
    if (link.startsWith('/orders')) return 'View Order';
    if (link.startsWith('/messages')) return 'Open Messages';
    if (link.startsWith('/admin')) return 'Open Admin';
    return 'View Details';
  };

  const [respondingDeliveryId, setRespondingDeliveryId] = useState<number | null>(null);

  const handleNotificationRespondDelivery = async (
    e: React.MouseEvent,
    item: NotificationItem,
    deliveryId: number,
    decision: 'ACCEPT' | 'DECLINE'
  ) => {
    e.stopPropagation();
    setRespondingDeliveryId(deliveryId);
    try {
      await apiRequest(`/deliveries/${deliveryId}/respond`, {
        method: 'POST',
        body: JSON.stringify({ decision })
      });
      setNotifications((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, is_read: true } : n))
      );
      toast.success(
        decision === 'ACCEPT'
          ? 'Delivery accepted! Opening Transporter Hub.'
          : 'Delivery offer declined.',
        decision === 'ACCEPT' ? 'Dispatch Accepted' : 'Dispatch Declined'
      );
      if (decision === 'ACCEPT') {
        setShowNotifs(false);
        navigate(`/deliveries?delivery_id=${deliveryId}`);
      }
    } catch (err: any) {
      toast.error(err?.message || `Could not ${decision.toLowerCase()} delivery`);
    } finally {
      setRespondingDeliveryId(null);
    }
  };

  const fetchNotifications = async () => {
    if (!user) return;
    try {
      const items = await apiRequest<NotificationItem[]>('/notifications?limit=20');
      const list = Array.isArray(items) ? items : [];
      if (hasLoadedNotifsRef.current) {
        const brandNewLive = list.find(
          (n) => !n.is_read && !seenNotifIdsRef.current.has(n.id) && n.link?.startsWith('/live')
        );
        if (brandNewLive && brandNewLive.link) {
          toast.info(brandNewLive.message, brandNewLive.title, {
            label: 'Watch Live Now',
            href: brandNewLive.link
          });
        }
        const brandNewDelivery = list.find(
          (n) => !n.is_read && !seenNotifIdsRef.current.has(n.id) && n.link?.startsWith('/deliveries')
        );
        if (brandNewDelivery && brandNewDelivery.link) {
          toast.info(brandNewDelivery.message, brandNewDelivery.title, {
            label: 'Accept / Decline',
            href: brandNewDelivery.link
          });
        }
      }
      seenNotifIdsRef.current = new Set(list.map((n) => n.id));
      hasLoadedNotifsRef.current = true;
      setNotifications(list);
    } catch {
      // Ignore transient polling failures
    }
  };

  useEffect(() => {
    hasLoadedNotifsRef.current = false;
    seenNotifIdsRef.current = new Set();
    if (!user) {
      setNotifications([]);
      return;
    }
    fetchNotifications();
    const timer = setInterval(fetchNotifications, 15000);
    return () => clearInterval(timer);
  }, [user]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (notifDropdownRef.current && !notifDropdownRef.current.contains(e.target as Node)) {
        setShowNotifs(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const unreadNotifCount = notifications.filter((n) => !n.is_read).length;

  const handleOpenNotification = async (item: NotificationItem) => {
    setShowNotifs(false);
    if (!item.is_read) {
      try {
        await apiRequest(`/notifications/${item.id}/read`, { method: 'PUT' });
        setNotifications((prev) => prev.map((n) => (n.id === item.id ? { ...n, is_read: true } : n)));
      } catch {}
    }
    if (item.link) {
      navigate(item.link);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await apiRequest('/notifications/read-all', { method: 'PUT' });
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    } catch {}
  };

  return (
    <header className="sticky top-0 z-30 bg-[#faf9f5]/92 backdrop-blur-lg border-b border-stone-200/80 shadow-[0_1px_12px_-4px_rgba(4,31,24,0.08)]">
      {/* Top Academic Departmental Bar (desktop/tablet only to keep mobile header compact) */}
      <div className="hidden md:flex bg-[#041f18] text-emerald-100 text-[11px] py-1.5 px-4 font-medium justify-between items-center border-b border-emerald-900/50">
        <div className="flex items-center gap-2">
          <span className="bg-[#c9972b]/20 text-[#f3cb6c] px-2 py-0.5 rounded-full text-[9px] uppercase font-extrabold tracking-wider border border-[#c9972b]/35">
            TTU • Computer Science
          </span>
          <span className="hidden sm:inline text-emerald-100/85 font-medium">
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
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 md:h-16 flex items-center justify-between gap-3">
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
          <Link
            to="/support"
            className={`px-3.5 py-2 rounded-xl transition-all flex items-center gap-1.5 ${
              isActive('/support')
                ? 'bg-emerald-50 text-emerald-800 font-bold border border-emerald-200/80 shadow-xs'
                : 'hover:text-emerald-700 hover:bg-slate-100/70'
            }`}
          >
            <Headphones className="w-4 h-4 text-emerald-600" />
            Support
          </Link>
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

          {/* Notifications Bell (Authenticated Users) */}
          {user && (
            <div className="relative" ref={notifDropdownRef}>
              <button
                type="button"
                onClick={() => {
                  setShowNotifs((prev) => !prev);
                  if (!showNotifs) fetchNotifications();
                }}
                className="relative p-2.5 rounded-2xl border border-slate-200 text-slate-700 hover:border-emerald-500 hover:text-emerald-700 hover:bg-emerald-50/50 transition-all flex items-center shadow-xs cursor-pointer"
                title="Notifications"
              >
                <Bell className="w-5 h-5" />
                {unreadNotifCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 bg-rose-600 text-white text-[10px] font-extrabold min-w-[18px] h-[18px] px-1 rounded-full flex items-center justify-center shadow-xs animate-pulse">
                    {unreadNotifCount > 9 ? '9+' : unreadNotifCount}
                  </span>
                )}
              </button>

              {showNotifs && (
                <div className="fixed sm:absolute right-3 sm:right-0 left-3 sm:left-auto top-20 sm:top-12 sm:w-88 bg-white rounded-2xl border border-slate-200 shadow-2xl z-50 overflow-hidden">
                  <div className="p-3.5 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
                    <span className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                      <Bell className="w-3.5 h-3.5 text-emerald-600" />
                      Notifications ({unreadNotifCount} unread)
                    </span>
                    {unreadNotifCount > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkAllRead}
                        className="text-[11px] font-bold text-emerald-700 hover:text-emerald-800 flex items-center gap-1 cursor-pointer"
                      >
                        <CheckCheck className="w-3.5 h-3.5" />
                        Mark all read
                      </button>
                    )}
                  </div>

                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                    {notifications.length === 0 ? (
                      <div className="p-6 text-center text-xs text-slate-400">
                        No notifications yet. Live farm alerts and updates appear here.
                      </div>
                    ) : (
                      notifications.map((item) => {
                        const offerDeliveryId = extractDeliveryId(item.link);
                        const showOfferControls =
                          isTransporterOrAdmin && offerDeliveryId !== null && !item.is_read;
                        return (
                          <div
                            key={item.id}
                            onClick={() => handleOpenNotification(item)}
                            role="button"
                            tabIndex={0}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') handleOpenNotification(item);
                            }}
                            className={`w-full text-left p-3.5 transition-colors cursor-pointer ${
                              item.is_read ? 'bg-white hover:bg-slate-50' : 'bg-emerald-50/60 hover:bg-emerald-50'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <span className="text-xs font-bold text-slate-900">{item.title}</span>
                              {!item.is_read && (
                                <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0 mt-1" />
                              )}
                            </div>
                            <p className="text-[11px] text-slate-600 mt-1 leading-snug">{item.message}</p>
                            {showOfferControls && offerDeliveryId !== null && (
                              <div className="mt-2.5 flex items-center gap-2">
                                <button
                                  type="button"
                                  disabled={respondingDeliveryId === offerDeliveryId}
                                  onClick={(e) =>
                                    handleNotificationRespondDelivery(e, item, offerDeliveryId, 'ACCEPT')
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold shadow-xs cursor-pointer disabled:opacity-50"
                                >
                                  <Check className="w-3 h-3" />
                                  Accept Delivery
                                </button>
                                <button
                                  type="button"
                                  disabled={respondingDeliveryId === offerDeliveryId}
                                  onClick={(e) =>
                                    handleNotificationRespondDelivery(e, item, offerDeliveryId, 'DECLINE')
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-bold cursor-pointer disabled:opacity-50"
                                >
                                  <X className="w-3 h-3" />
                                  Decline
                                </button>
                              </div>
                            )}
                            <div className="flex items-center justify-between gap-2 mt-1.5">
                              {item.created_at && (
                                <span className="text-[10px] text-slate-400">
                                  {new Date(item.created_at).toLocaleString()}
                                </span>
                              )}
                              {item.link && (
                                <span className="text-[10px] font-extrabold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                                  {getNotifLinkLabel(item.link)} &rarr;
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Shopping Cart Button (Buyers, Admins & Guests only) */}
          {canPurchase && (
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
          )}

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

'use client';

import React, { useState, useEffect } from 'react';
import {
  Search,
  Sparkles,
  RefreshCw,
  Globe2,
  ShieldCheck,
  Truck,
  Zap,
  ArrowRight,
  TrendingUp,
  Leaf,
  ChevronRight,
  Star,
  MessageSquare,
  Phone,
  Bot,
  MapPin,
  Navigation,
  Calculator,
  Wallet,
  BadgeCheck,
  Heart,
  Bell,
  BarChart2,
  Users,
  Package,
  Handshake,
  PiggyBank,
  ClipboardList,
  Megaphone,
} from 'lucide-react';
import { Product } from '../types';
import { apiRequest } from '../api';
import { ProductCard } from '../components/ProductCard';
import { ProductDetailsModal } from '../components/ProductDetailsModal';
import { GHANA_REGIONS } from '../utils/ghanaGeo';
import { Link } from '../components/NavigationAdapter';

/* ─── Category config ──────────────────────────────────────────── */
const CATEGORIES = [
  { label: 'All', emoji: '🛒' },
  { label: 'Tubers & Roots', emoji: '🥔' },
  { label: 'Vegetables', emoji: '🥦' },
  { label: 'Fruits', emoji: '🍍' },
  { label: 'Grains & Cereals', emoji: '🌾' },
  { label: 'Spices', emoji: '🌶️' },
];

/* ─── Top 4 highlight cards (already live) ─────────────────────── */
const FEATURES = [
  {
    icon: <BadgeCheck className="w-6 h-6" />,
    color: 'bg-emerald-100 text-emerald-700',
    title: 'Verified Farmer Badges',
    desc: 'Every seller is vetted and badged — shop with confidence knowing your farmer is genuine.',
  },
  {
    icon: <ShieldCheck className="w-6 h-6" />,
    color: 'bg-blue-100 text-blue-700',
    title: 'Escrow & Secure Payments',
    desc: 'Paystack escrow holds funds until delivery is confirmed — protecting both buyers and farmers.',
  },
  {
    icon: <Truck className="w-6 h-6" />,
    color: 'bg-orange-100 text-orange-700',
    title: 'Live GPS Delivery Tracking',
    desc: 'Real-time OpenStreetMap routing with optimised routes across all 16 Ghana regions.',
  },
  {
    icon: <Bot className="w-6 h-6" />,
    color: 'bg-purple-100 text-purple-700',
    title: 'AI-Powered Intelligence',
    desc: 'Price prediction, crop recommendations, demand forecasting — all powered by machine learning.',
  },
];

/* ─── Full feature showcase grouped by category ─────────────────── */
const FEATURE_GROUPS = [
  {
    category: 'Core Marketplace',
    color: 'emerald',
    items: [
      { icon: <Leaf className="w-4 h-4" />, label: 'Smart Product Marketplace' },
      { icon: <Zap className="w-4 h-4" />, label: 'Live Produce Availability' },
      { icon: <BadgeCheck className="w-4 h-4" />, label: 'Verified Farmer Badges' },
      { icon: <MessageSquare className="w-4 h-4" />, label: 'In-App Chat' },
      { icon: <Phone className="w-4 h-4" />, label: 'One-Tap Call & WhatsApp' },
    ],
  },
  {
    category: 'AI-Powered Features',
    color: 'purple',
    items: [
      { icon: <TrendingUp className="w-4 h-4" />, label: 'AI Market Price Predictor' },
      { icon: <Bot className="w-4 h-4" />, label: 'AI Crop Recommendation' },
      { icon: <BarChart2 className="w-4 h-4" />, label: 'AI Demand Forecasting' },
      { icon: <Sparkles className="w-4 h-4" />, label: 'AI Product Recommendations' },
    ],
  },
  {
    category: 'Location & Mapping',
    color: 'blue',
    items: [
      { icon: <MapPin className="w-4 h-4" />, label: 'GPS Farm Locations' },
      { icon: <Globe2 className="w-4 h-4" />, label: 'Nearby Produce Search' },
      { icon: <Navigation className="w-4 h-4" />, label: 'Route Optimisation' },
    ],
  },
  {
    category: 'Logistics & Delivery',
    color: 'orange',
    items: [
      { icon: <ClipboardList className="w-4 h-4" />, label: 'Transport Booking' },
      { icon: <Truck className="w-4 h-4" />, label: 'Delivery Tracking' },
      { icon: <Calculator className="w-4 h-4" />, label: 'Transport Cost Calculator' },
    ],
  },
  {
    category: 'Payments',
    color: 'green',
    items: [
      { icon: <Phone className="w-4 h-4" />, label: 'Mobile Money Integration' },
      { icon: <ShieldCheck className="w-4 h-4" />, label: 'Escrow Payment System' },
      { icon: <Wallet className="w-4 h-4" />, label: 'Digital Wallet' },
    ],
  },
  {
    category: 'Trust & Reputation',
    color: 'yellow',
    items: [
      { icon: <Star className="w-4 h-4" />, label: 'Ratings & Reviews' },
      { icon: <ClipboardList className="w-4 h-4" />, label: 'Transaction History' },
      { icon: <Handshake className="w-4 h-4" />, label: 'Dispute Resolution' },
    ],
  },
  {
    category: 'Buyer Engagement',
    color: 'pink',
    items: [
      { icon: <Heart className="w-4 h-4" />, label: 'Favourite Farmers' },
      { icon: <Bell className="w-4 h-4" />, label: 'Price Alerts' },
      { icon: <Package className="w-4 h-4" />, label: 'Bulk Purchase Requests' },
    ],
  },
  {
    category: 'Notifications & Marketing',
    color: 'indigo',
    items: [
      { icon: <Bell className="w-4 h-4" />, label: 'Smart Notifications' },
      { icon: <Megaphone className="w-4 h-4" />, label: 'Seasonal Campaigns' },
    ],
  },
  {
    category: 'Analytics Dashboard',
    color: 'teal',
    items: [
      { icon: <BarChart2 className="w-4 h-4" />, label: 'Sales Analytics' },
      { icon: <PiggyBank className="w-4 h-4" />, label: 'Earnings Tracking' },
      { icon: <Users className="w-4 h-4" />, label: 'Buyer Insights' },
    ],
  },
  {
    category: 'Competitive Advantage',
    color: 'rose',
    items: [
      { icon: <Handshake className="w-4 h-4" />, label: 'Buyer Request Marketplace' },
    ],
  },
];

const GROUP_COLORS: Record<string, { bg: string; text: string; border: string; badge: string }> = {
  emerald: { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200', badge: 'bg-emerald-600' },
  purple:  { bg: 'bg-purple-50',  text: 'text-purple-700',  border: 'border-purple-200',  badge: 'bg-purple-600'  },
  blue:    { bg: 'bg-blue-50',    text: 'text-blue-700',    border: 'border-blue-200',    badge: 'bg-blue-600'    },
  orange:  { bg: 'bg-orange-50',  text: 'text-orange-700',  border: 'border-orange-200',  badge: 'bg-orange-500'  },
  green:   { bg: 'bg-green-50',   text: 'text-green-700',   border: 'border-green-200',   badge: 'bg-green-600'   },
  yellow:  { bg: 'bg-yellow-50',  text: 'text-yellow-700',  border: 'border-yellow-200',  badge: 'bg-yellow-500'  },
  pink:    { bg: 'bg-pink-50',    text: 'text-pink-700',    border: 'border-pink-200',    badge: 'bg-pink-500'    },
  indigo:  { bg: 'bg-indigo-50',  text: 'text-indigo-700',  border: 'border-indigo-200',  badge: 'bg-indigo-600'  },
  teal:    { bg: 'bg-teal-50',    text: 'text-teal-700',    border: 'border-teal-200',    badge: 'bg-teal-600'    },
  rose:    { bg: 'bg-rose-50',    text: 'text-rose-700',    border: 'border-rose-200',    badge: 'bg-rose-600'    },
};

/* ─── Stats ────────────────────────────────────────────────────── */
const STATS = [
  { value: '500+', label: 'Verified Farmers' },
  { value: '16', label: 'Ghana Regions' },
  { value: 'GHS', label: 'Paystack Secured' },
  { value: 'AI', label: 'Smart Matching' },
];

/* ═══════════════════════════════════════════════════════════════ */
export const MarketplacePage: React.FC = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [recommendations, setRecommendations] = useState<Product[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [selectedRegion, setSelectedRegion] = useState('All');
  const [maxPrice, setMaxPrice] = useState<number>(400);

  /* ─── Data fetching ──────────────────────────────────────────── */
  const fetchProducts = async () => {
    setIsLoading(true);
    try {
      const queryParams = new URLSearchParams();
      if (search) queryParams.append('search', search);
      if (category !== 'All') queryParams.append('category', category);
      if (selectedRegion !== 'All') queryParams.append('location', selectedRegion);
      if (maxPrice < 400) queryParams.append('max_price', maxPrice.toString());

      const data = await apiRequest<Product[]>(`/products?${queryParams.toString()}`);
      setProducts(data);
    } catch (err) {
      console.error('Error fetching products:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchRecommendations = async () => {
    try {
      const data = await apiRequest<Product[]>('/recommendations?limit=4');
      setRecommendations(data);
    } catch (err) {
      console.error('Error fetching recommendations:', err);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, [category, selectedRegion, maxPrice]);

  useEffect(() => {
    fetchRecommendations();
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchProducts();
  };

  const resetFilters = () => {
    setSearch('');
    setCategory('All');
    setSelectedRegion('All');
    setMaxPrice(400);
  };

  /* ─── Active filter count ────────────────────────────────────── */
  const activeFilters =
    (category !== 'All' ? 1 : 0) +
    (selectedRegion !== 'All' ? 1 : 0) +
    (maxPrice < 400 ? 1 : 0);

  /* ═══ RENDER ══════════════════════════════════════════════════ */
  return (
    <div className="min-h-screen bg-slate-50 pb-20 md:pb-0">

      {/* ══════════════════════════════════════════════════════════
          HERO SECTION
      ══════════════════════════════════════════════════════════ */}
      <section className="relative bg-gradient-to-br from-emerald-950 via-emerald-900 to-teal-900 text-white overflow-hidden">
        {/* Background texture */}
        <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#10b981_1px,transparent_1px)] [background-size:20px_20px]" />
        {/* Decorative blobs */}
        <div className="absolute -top-10 -right-10 w-48 h-48 bg-emerald-500/10 rounded-full blur-3xl" />
        <div className="absolute -bottom-8 -left-8 w-40 h-40 bg-teal-400/10 rounded-full blur-3xl" />

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 sm:py-3">
          <div className="max-w-xl flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            {/* Left: text */}
            <div>
              <h1 className="text-base sm:text-xl font-extrabold tracking-tight leading-snug">
                Fresh Farm Produce,{' '}
                <span className="text-emerald-400">Delivered Across Ghana</span>
              </h1>
              <p className="mt-0.5 text-[10px] text-emerald-100/70 max-w-xs hidden sm:block">
                Verified farmers · 16 regions · GPS delivery · Paystack secured
              </p>
            </div>

            {/* Right: CTA buttons */}
            <div className="flex flex-row gap-2 shrink-0">
              <button
                onClick={() => document.getElementById('marketplace-grid')?.scrollIntoView({ behavior: 'smooth' })}
                className="inline-flex items-center gap-1 bg-emerald-500 hover:bg-emerald-400 text-white font-bold px-3.5 py-1.5 rounded-lg text-[11px] shadow-md transition-all"
              >
                Shop Now
                <ArrowRight className="w-3 h-3" />
              </button>
              <Link
                to="/register"
                className="inline-flex items-center gap-1 bg-white/10 hover:bg-white/20 text-white border border-white/20 font-bold px-3.5 py-1.5 rounded-lg text-[11px] transition-all"
              >
                Sell Here
                <Leaf className="w-3 h-3" />
              </Link>
            </div>
          </div>
        </div>

        {/* Search bar — overlapping card */}
        <div className="relative z-10 max-w-xl mx-auto px-4 sm:px-6 pb-0 -mb-5">
          <form onSubmit={handleSearchSubmit}>
            <div className="bg-white rounded-lg shadow-xl shadow-emerald-900/30 flex items-center gap-2 p-1.5 border border-slate-200">
              <Search className="w-4 h-4 text-slate-400 ml-1.5 shrink-0" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search plantain, tomatoes, yam..."
                className="flex-1 py-1.5 px-1 text-slate-900 text-xs bg-transparent focus:outline-none placeholder:text-slate-400 font-medium"
              />
              <button
                type="submit"
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-3.5 py-1.5 rounded-md text-[11px] transition-colors shrink-0"
              >
                Search
              </button>
            </div>
          </form>
        </div>

        <div className="h-7" />
      </section>

      {/* ══════════════════════════════════════════════════════════
          FULL FEATURE SHOWCASE
      ══════════════════════════════════════════════════════════ */}
      <section className="bg-slate-50 border-b border-slate-100 py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-8">
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
              Everything You Need, Built In
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              A complete farm-to-buyer ecosystem — from AI tools to payments and logistics.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {FEATURE_GROUPS.map((group) => {
              const c = GROUP_COLORS[group.color];
              return (
                <div
                  key={group.category}
                  className={`rounded-2xl border ${c.border} ${c.bg} p-4`}
                >
                  <div className="flex items-center gap-2 mb-3">
                    <span className={`w-2 h-2 rounded-full ${c.badge}`} />
                    <h3 className={`text-xs font-extrabold uppercase tracking-wide ${c.text}`}>
                      {group.category}
                    </h3>
                  </div>
                  <ul className="space-y-2">
                    {group.items.map((item) => (
                      <li key={item.label} className="flex items-center gap-2">
                        <span className={`shrink-0 ${c.text}`}>{item.icon}</span>
                        <span className="text-xs text-slate-700 font-medium">{item.label}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════════
          FEATURES STRIP (why AgroConnect)
      ══════════════════════════════════════════════════════════ */}
      <section className="bg-white border-b border-slate-100 mt-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {FEATURES.map((f) => (
              <div key={f.title} className="flex items-start gap-4 group">
                <div className={`p-3 rounded-2xl shrink-0 ${f.color} transition-transform group-hover:scale-110`}>
                  {f.icon}
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">{f.title}</h3>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">{f.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════════
          FULL FEATURE SHOWCASE
      ══════════════════════════════════════════════════════════ */}
      <section className="bg-slate-50 border-b border-slate-100 py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-8">
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
              Everything You Need, Built In
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              A complete farm-to-buyer ecosystem — from AI tools to payments and logistics.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {FEATURE_GROUPS.map((group) => {
              const c = GROUP_COLORS[group.color];
              return (
                <div
                  key={group.category}
                  className={`rounded-2xl border ${c.border} ${c.bg} p-4`}
                >
                  <div className="flex items-center gap-2 mb-3">
                    <span className={`w-2 h-2 rounded-full ${c.badge}`} />
                    <h3 className={`text-xs font-extrabold uppercase tracking-wide ${c.text}`}>
                      {group.category}
                    </h3>
                  </div>
                  <ul className="space-y-2">
                    {group.items.map((item) => (
                      <li key={item.label} className="flex items-center gap-2">
                        <span className={`shrink-0 ${c.text}`}>{item.icon}</span>
                        <span className="text-xs text-slate-700 font-medium">{item.label}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════════
          MAIN MARKETPLACE CONTENT
      ══════════════════════════════════════════════════════════ */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7" id="marketplace-grid">

        {/* ── AI Recommendations ────────────────────────────────── */}
        {recommendations.length > 0 && (
          <section className="mb-14">
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-sm">
                  <TrendingUp className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900">Trending Fresh Today</h2>
                  <p className="text-xs text-slate-500">Curated by AI · updated in real-time</p>
                </div>
              </div>
              <button
                onClick={() => document.getElementById('marketplace-grid')?.scrollIntoView({ behavior: 'smooth' })}
                className="text-xs text-emerald-700 font-bold hover:underline flex items-center gap-1 hidden sm:flex"
              >
                View all <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
              {recommendations.map((prod) => (
                <ProductCard key={`rec-${prod.id}`} product={prod} onSelect={setSelectedProduct} />
              ))}
            </div>
          </section>
        )}

        {/* -- FULL FEATURE SHOWCASE -- */}
        <section className="bg-slate-50 rounded-2xl border border-slate-100 py-8 mb-8">
          <div className="text-center mb-6">
            <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">
              Everything You Need, Built In
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              A complete farm-to-buyer ecosystem — from AI tools to payments and logistics.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 px-2">
            {FEATURE_GROUPS.map((group) => {
              const c = GROUP_COLORS[group.color];
              return (
                <div
                  key={group.category}
                  className={`rounded-2xl border ${c.border} ${c.bg} p-4`}
                >
                  <div className="flex items-center gap-2 mb-3">
                    <span className={`w-2 h-2 rounded-full ${c.badge}`} />
                    <h3 className={`text-xs font-extrabold uppercase tracking-wide ${c.text}`}>
                      {group.category}
                    </h3>
                  </div>
                  <ul className="space-y-2">
                    {group.items.map((item) => (
                      <li key={item.label} className="flex items-center gap-2">
                        <span className={`shrink-0 ${c.text}`}>{item.icon}</span>
                        <span className="text-xs text-slate-700 font-medium">{item.label}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </section>

        {/* ── Category Quick-Access ─────────────────────────────── */}
        <section className="mb-6">
          <h2 className="text-base font-extrabold text-slate-900 mb-4">Browse by Category</h2>
          <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-none">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.label}
                onClick={() => setCategory(cat.label)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-bold transition-all shrink-0 cursor-pointer border ${
                  category === cat.label
                    ? 'bg-emerald-700 text-white border-emerald-700 shadow-md shadow-emerald-200'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-400 hover:text-emerald-700 hover:bg-emerald-50'
                }`}
              >
                <span className="text-base">{cat.emoji}</span>
                <span>{cat.label}</span>
              </button>
            ))}
          </div>
        </section>

      {/* ══════════════════════════════════════════════════════════
          FULL FEATURE SHOWCASE
      ══════════════════════════════════════════════════════════ */}
      <section className="bg-slate-50 border-b border-slate-100 py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-8">
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
              Everything You Need, Built In
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              A complete farm-to-buyer ecosystem — from AI tools to payments and logistics.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {FEATURE_GROUPS.map((group) => {
              const c = GROUP_COLORS[group.color];
              return (
                <div
                  key={group.category}
                  className={`rounded-2xl border ${c.border} ${c.bg} p-4`}
                >
                  <div className="flex items-center gap-2 mb-3">
                    <span className={`w-2 h-2 rounded-full ${c.badge}`} />
                    <h3 className={`text-xs font-extrabold uppercase tracking-wide ${c.text}`}>
                      {group.category}
                    </h3>
                  </div>
                  <ul className="space-y-2">
                    {group.items.map((item) => (
                      <li key={item.label} className="flex items-center gap-2">
                        <span className={`shrink-0 ${c.text}`}>{item.icon}</span>
                        <span className="text-xs text-slate-700 font-medium">{item.label}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </div>
      </section>

        {/* ── Region Filter ─────────────────────────────────────── */}
        <section className="mb-6">
          <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
            <span className="text-xs font-bold text-slate-500 flex items-center gap-1.5 shrink-0">
              <Globe2 className="w-4 h-4 text-emerald-600" />
              Region:
            </span>
            <button
              onClick={() => setSelectedRegion('All')}
              className={`text-xs px-3.5 py-2 rounded-xl font-bold transition-all shrink-0 cursor-pointer border ${
                selectedRegion === 'All'
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-600 border-slate-200 hover:border-slate-400 hover:bg-slate-50'
              }`}
            >
              All Regions
            </button>
            {Object.keys(GHANA_REGIONS).map((r) => (
              <button
                key={r}
                onClick={() => setSelectedRegion(r)}
                className={`text-xs px-3.5 py-2 rounded-xl font-medium transition-all shrink-0 cursor-pointer border ${
                  selectedRegion === r
                    ? 'bg-emerald-700 text-white border-emerald-700 font-bold'
                    : 'bg-white text-slate-600 border-slate-200 hover:border-emerald-400 hover:text-emerald-700 hover:bg-emerald-50'
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </section>

      {/* ══════════════════════════════════════════════════════════
          FULL FEATURE SHOWCASE
      ══════════════════════════════════════════════════════════ */}
      <section className="bg-slate-50 border-b border-slate-100 py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-8">
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
              Everything You Need, Built In
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              A complete farm-to-buyer ecosystem — from AI tools to payments and logistics.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {FEATURE_GROUPS.map((group) => {
              const c = GROUP_COLORS[group.color];
              return (
                <div
                  key={group.category}
                  className={`rounded-2xl border ${c.border} ${c.bg} p-4`}
                >
                  <div className="flex items-center gap-2 mb-3">
                    <span className={`w-2 h-2 rounded-full ${c.badge}`} />
                    <h3 className={`text-xs font-extrabold uppercase tracking-wide ${c.text}`}>
                      {group.category}
                    </h3>
                  </div>
                  <ul className="space-y-2">
                    {group.items.map((item) => (
                      <li key={item.label} className="flex items-center gap-2">
                        <span className={`shrink-0 ${c.text}`}>{item.icon}</span>
                        <span className="text-xs text-slate-700 font-medium">{item.label}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </div>
      </section>

        {/* ── Filter Bar ───────────────────────────────────────────── */}
        <div className="flex items-center justify-between gap-4 mb-6 flex-wrap">
          <div className="flex items-center gap-3 flex-wrap">
            <h2 className="text-lg font-extrabold text-slate-900">
              {category === 'All' ? 'All Listings' : `${category}`}
              <span className="ml-2 text-sm font-semibold text-slate-400">({products.length})</span>
            </h2>
            {activeFilters > 0 && (
              <span className="bg-emerald-100 text-emerald-800 text-[11px] font-bold px-2.5 py-0.5 rounded-full border border-emerald-200">
                {activeFilters} filter{activeFilters > 1 ? 's' : ''} active
              </span>
            )}
          </div>

          <div className="flex items-center gap-4 flex-wrap">
            {/* Price Slider */}
            <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-3 py-2 shadow-xs">
              <span className="text-xs text-slate-500 font-medium whitespace-nowrap">Max Price:</span>
              <span className="text-xs font-extrabold text-emerald-700">GH₵{maxPrice}</span>
              <input
                type="range"
                min="20"
                max="400"
                step="10"
                value={maxPrice}
                onChange={(e) => setMaxPrice(Number(e.target.value))}
                className="w-20 accent-emerald-600 cursor-pointer"
              />
            </div>

            {/* Reset */}
            {activeFilters > 0 && (
              <button
                onClick={resetFilters}
                className="text-xs text-rose-600 hover:text-rose-700 font-bold flex items-center gap-1 hover:underline"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Reset
              </button>
            )}
          </div>
        </div>

        {/* ── Product Grid ─────────────────────────────────────────── */}
        {isLoading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="bg-white rounded-3xl overflow-hidden border border-slate-100 animate-pulse">
                <div className="bg-slate-100 h-44 w-full" />
                <div className="p-4 space-y-2">
                  <div className="bg-slate-100 h-3 rounded w-3/4" />
                  <div className="bg-slate-100 h-3 rounded w-1/2" />
                  <div className="bg-slate-200 h-8 rounded-xl mt-3" />
                </div>
              </div>
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="bg-white rounded-3xl p-14 text-center border border-slate-200 max-w-lg mx-auto shadow-xs">
            <div className="w-20 h-20 rounded-3xl bg-emerald-50 text-emerald-500 flex items-center justify-center mx-auto mb-5">
              <Sparkles className="w-10 h-10" />
            </div>
            <h3 className="font-extrabold text-slate-800 text-xl mb-2">
              No produce found
            </h3>
            <p className="text-sm text-slate-500 max-w-sm mx-auto leading-relaxed mb-6">
              {activeFilters > 0
                ? 'Try adjusting your filters to see more listings from farmers across Ghana.'
                : 'The marketplace is fresh and ready. Register as a farmer to publish your first produce listing.'}
            </p>
            <div className="flex justify-center gap-3">
              {activeFilters > 0 ? (
                <button
                  onClick={resetFilters}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm px-6 py-2.5 rounded-xl shadow-sm transition-colors"
                >
                  Clear Filters
                </button>
              ) : (
                <>
                  <Link
                    to="/register"
                    className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm px-6 py-2.5 rounded-xl shadow-sm transition-colors"
                  >
                    Register as Farmer
                  </Link>
                  <Link
                    to="/login"
                    className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-sm px-6 py-2.5 rounded-xl transition-colors"
                  >
                    Sign In
                  </Link>
                </>
              )}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
            {products.map((prod) => (
              <ProductCard key={prod.id} product={prod} onSelect={setSelectedProduct} />
            ))}
          </div>
        )}

        {/* ── Bottom Trust Strip ───────────────────────────────────── */}
        {!isLoading && products.length > 0 && (
          <div className="mt-16 bg-gradient-to-br from-emerald-900 to-teal-900 rounded-3xl p-8 text-white text-center">
            <h3 className="text-xl font-extrabold mb-2">Ready to sell your harvest?</h3>
            <p className="text-emerald-100/80 text-sm mb-6 max-w-md mx-auto">
              Join 500+ farmers already earning more by selling directly to buyers across Ghana.
            </p>
            <Link
              to="/register"
              className="inline-flex items-center gap-2 bg-emerald-500 hover:bg-emerald-400 text-white font-bold px-7 py-3 rounded-2xl text-sm transition-all hover:scale-105 active:scale-95 shadow-lg shadow-emerald-900/40"
            >
              Start Selling Today
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        )}
      </div>

      {/* Product Modal */}
      <ProductDetailsModal
        product={selectedProduct}
        onClose={() => setSelectedProduct(null)}
      />
    </div>
  );
};

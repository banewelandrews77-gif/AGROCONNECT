'use client';

import React, { useState, useEffect } from 'react';
import {
  Search,
  Sparkles,
  RefreshCw,
  Globe2,
  ShieldCheck,
  Truck,
  ArrowRight,
  TrendingUp,
  Leaf,
  ChevronRight,
  BadgeCheck,
  Bot,
  MapPin,
  SlidersHorizontal,
  X,
  PackagePlus,
  Store,
  Tag,
  PhoneCall,
  CheckCircle2,
  Heart,
  Sprout,
  Radio
} from 'lucide-react';
import { Product } from '../types';
import { apiRequest } from '../api';
import { ProductCard } from '../components/ProductCard';
import { ProductDetailsModal } from '../components/ProductDetailsModal';
import { GHANA_REGIONS } from '../utils/ghanaGeo';
import { Link } from '../components/NavigationAdapter';
import { useAuth } from '../context/AuthContext';

/* ─── Category config with vibrant mobile icons ───────────────── */
const CATEGORIES = [
  { label: 'All', emoji: '🛒', desc: 'All Produce' },
  { label: 'Tubers & Roots', emoji: '🥔', desc: 'Yam, Plantain, Cassava' },
  { label: 'Vegetables', emoji: '🥦', desc: 'Tomatoes, Pepper, Onion' },
  { label: 'Fruits', emoji: '🍍', desc: 'Pineapple, Orange, Mango' },
  { label: 'Grains & Cereals', emoji: '🌾', desc: 'Rice, Maize, Millet' },
  { label: 'Spices', emoji: '🌶️', desc: 'Ginger, Pepper, Spices' },
];

/* ─── Highlights for mobile app trust banner ──────────────────── */
const QUICK_HIGHLIGHTS = [
  { icon: <BadgeCheck className="w-4 h-4 text-emerald-500" />, text: 'Verified Farmers' },
  { icon: <ShieldCheck className="w-4 h-4 text-blue-500" />, text: 'Paystack Escrow' },
  { icon: <Truck className="w-4 h-4 text-orange-500" />, text: 'Transporter Tracking' },
  { icon: <Bot className="w-4 h-4 text-purple-500" />, text: 'AI Matching' },
];

export const MarketplacePage: React.FC = () => {
  const { user } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [recommendations, setRecommendations] = useState<Product[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [selectedRegion, setSelectedRegion] = useState('All');
  const [maxPrice, setMaxPrice] = useState<number>(400);
  const [showFilterDrawer, setShowFilterDrawer] = useState(false);

  const fetchProducts = async () => {
    setIsLoading(true);
    try {
      const queryParams = new URLSearchParams();
      if (search) queryParams.append('search', search);
      if (category !== 'All') queryParams.append('category', category);
      if (selectedRegion !== 'All') queryParams.append('location', selectedRegion);
      if (maxPrice < 400) queryParams.append('max_price', maxPrice.toString());
      const data = await apiRequest<Product[]>(`/products?${queryParams.toString()}`);
      setProducts(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Error fetching products:', err);
      setProducts([]);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchRecommendations = async () => {
    try {
      const data = await apiRequest<Product[]>('/recommendations?limit=4');
      setRecommendations(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Error fetching recommendations:', err);
      setRecommendations([]);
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
    setShowFilterDrawer(false);
  };

  const activeFiltersCount =
    (category !== 'All' ? 1 : 0) +
    (selectedRegion !== 'All' ? 1 : 0) +
    (maxPrice < 400 ? 1 : 0) +
    (search ? 1 : 0);

  return (
    <div className="min-h-screen bg-slate-50/80 pb-28 md:pb-16 antialiased selection:bg-emerald-500 selection:text-white">

      {/* ── MOBILE APP HEADER & HERO ────────────────────────────── */}
      <div className="bg-gradient-to-b from-emerald-950 via-emerald-900 to-teal-900 text-white pt-3 pb-8 px-4 sm:px-6 lg:px-8 relative overflow-hidden shadow-sm">
        {/* Subtle decorative background circles */}
        <div className="absolute -top-16 -right-16 w-56 h-56 bg-emerald-500/10 rounded-full blur-2xl pointer-events-none" />
        <div className="absolute top-1/2 -left-12 w-44 h-44 bg-teal-400/10 rounded-full blur-2xl pointer-events-none" />

        <div className="max-w-7xl mx-auto relative z-10">
          {/* Top Bar Location & Quick Action */}
          <div className="flex items-center justify-between mb-3 gap-2">
            <div className="flex items-center gap-1.5 text-xs text-emerald-200/90 font-medium bg-emerald-900/60 px-2.5 py-1 rounded-full border border-emerald-800/80 backdrop-blur-xs">
              <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>Deliver to:</span>
              <span className="font-bold text-white truncate max-w-[120px] sm:max-w-none">
                {selectedRegion === 'All' ? 'All Ghana (16 Regions)' : `${selectedRegion} Region`}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <Link
                to="/live"
                className="inline-flex items-center gap-1.5 bg-rose-600 hover:bg-rose-500 text-white font-bold px-2.5 py-1 rounded-full text-[11px] shadow-xs transition-transform active:scale-95"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                <Radio className="w-3 h-3" />
                <span>Live</span>
              </Link>

              {user?.role === 'farmer' ? (
                <Link
                  to="/farmer"
                  className="inline-flex items-center gap-1 bg-emerald-500 hover:bg-emerald-400 text-white font-bold px-3 py-1 rounded-full text-xs transition-transform active:scale-95 shadow-xs"
                >
                  <PackagePlus className="w-3.5 h-3.5" />
                  <span>Add Produce</span>
                </Link>
              ) : (
                <Link
                  to="/register"
                  className="inline-flex items-center gap-1 bg-white/10 hover:bg-white/20 text-emerald-100 font-semibold px-2.5 py-1 rounded-full text-[11px] border border-white/20 backdrop-blur-xs transition-colors"
                >
                  <span>Sell Harvest</span>
                  <ArrowRight className="w-3 h-3 text-emerald-300" />
                </Link>
              )}
            </div>
          </div>

          {/* App Title & Slogan */}
          <div className="mb-4">
            <h1 className="text-xl sm:text-3xl font-extrabold tracking-tight leading-snug">
              Farm-Fresh Produce,{' '}
              <span className="text-emerald-400">Direct From Source</span>
            </h1>
            <p className="text-xs text-emerald-100/75 mt-0.5 line-clamp-1">
              Connect with verified farmers · Transporter GPS dispatch · Paystack protection
            </p>
          </div>

          {/* Mobile App Search Input */}
          <form onSubmit={handleSearchSubmit} className="relative flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search tomatoes, plantain, yam, brown rice..."
                className="w-full pl-10 pr-4 py-2.5 bg-white text-slate-900 rounded-2xl text-xs sm:text-sm font-medium placeholder:text-slate-400 shadow-md focus:outline-none focus:ring-2 focus:ring-emerald-500 transition-all"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => { setSearch(''); fetchProducts(); }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <button
              type="submit"
              className="bg-emerald-500 hover:bg-emerald-400 text-white font-bold px-4 py-2.5 rounded-2xl text-xs transition-all active:scale-95 shadow-md flex items-center gap-1.5 shrink-0"
            >
              <span>Search</span>
            </button>

            <button
              type="button"
              onClick={() => setShowFilterDrawer(!showFilterDrawer)}
              className={`p-2.5 rounded-2xl border transition-all shrink-0 flex items-center justify-center relative ${
                activeFiltersCount > 0
                  ? 'bg-emerald-500 text-white border-emerald-400'
                  : 'bg-white/10 text-white border-white/20 hover:bg-white/20'
              }`}
              title="Filters"
            >
              <SlidersHorizontal className="w-4 h-4" />
              {activeFiltersCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 bg-rose-500 text-white text-[9px] font-extrabold rounded-full flex items-center justify-center shadow-xs">
                  {activeFiltersCount}
                </span>
              )}
            </button>
          </form>

          {/* Quick trust pill strip */}
          <div className="flex items-center justify-between gap-2 mt-4 overflow-x-auto pb-1 scrollbar-none text-[11px] text-emerald-100/90">
            {QUICK_HIGHLIGHTS.map((item, idx) => (
              <div
                key={idx}
                className="flex items-center gap-1.5 shrink-0 bg-white/5 border border-white/10 px-2.5 py-1 rounded-xl backdrop-blur-xs"
              >
                {item.icon}
                <span className="font-semibold text-white/90">{item.text}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── FILTER DRAWER (Mobile-friendly toggle panel) ─────────── */}
      {showFilterDrawer && (
        <div className="bg-white border-b border-slate-200 px-4 py-4 shadow-sm animate-in slide-in-from-top duration-200">
          <div className="max-w-7xl mx-auto space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                <SlidersHorizontal className="w-3.5 h-3.5 text-emerald-600" />
                Filter Produce
              </span>
              <button
                onClick={resetFilters}
                className="text-xs text-rose-600 hover:text-rose-700 font-bold flex items-center gap-1"
              >
                <RefreshCw className="w-3 h-3" /> Reset
              </button>
            </div>

            {/* Price Slider */}
            <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200/80">
              <div className="flex justify-between items-center text-xs mb-1.5">
                <span className="font-semibold text-slate-600">Max Budget:</span>
                <span className="font-extrabold text-emerald-700 text-sm">GH₵ {maxPrice}</span>
              </div>
              <input
                type="range"
                min="20"
                max="400"
                step="10"
                value={maxPrice}
                onChange={(e) => setMaxPrice(Number(e.target.value))}
                className="w-full accent-emerald-600 cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-slate-400 mt-1 font-mono">
                <span>GH₵ 20</span>
                <span>GH₵ 400</span>
              </div>
            </div>

            {/* Region Dropdown */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Filter by Ghana Region
              </label>
              <select
                value={selectedRegion}
                onChange={(e) => setSelectedRegion(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-emerald-500"
              >
                <option value="All">🇬🇭 All 16 Ghana Regions</option>
                {Object.keys(GHANA_REGIONS).map((r) => (
                  <option key={r} value={r}>
                    {r} Region
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      )}

      {/* ── HORIZONTAL CATEGORIES BAR (App Stories Style) ───────── */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-3 mb-6 relative z-20">
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200/80 p-2 sm:p-3 overflow-x-auto scrollbar-none flex items-center gap-2">
          {CATEGORIES.map((cat) => {
            const isActive = category === cat.label;
            return (
              <button
                key={cat.label}
                onClick={() => setCategory(cat.label)}
                className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-emerald-600 text-white shadow-xs scale-102'
                    : 'bg-slate-50 text-slate-700 hover:bg-slate-100 border border-slate-200/60'
                }`}
              >
                <span className="text-base leading-none">{cat.emoji}</span>
                <span className="whitespace-nowrap">{cat.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ── GHANA REGIONS PILL STRIP ────────────────────────────── */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-5">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none text-xs">
          <span className="font-bold text-slate-400 flex items-center gap-1 shrink-0 px-1">
            <Globe2 className="w-3.5 h-3.5 text-emerald-600" />
            <span>Region:</span>
          </span>

          <button
            onClick={() => setSelectedRegion('All')}
            className={`px-3 py-1 rounded-full font-bold transition-all shrink-0 text-xs ${
              selectedRegion === 'All'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            All Ghana
          </button>

          {Object.keys(GHANA_REGIONS).map((r) => {
            const isSel = selectedRegion === r;
            return (
              <button
                key={r}
                onClick={() => setSelectedRegion(r)}
                className={`px-3 py-1 rounded-full transition-all shrink-0 text-xs font-medium ${
                  isSel
                    ? 'bg-emerald-600 text-white font-bold shadow-xs'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                }`}
              >
                {r}
              </button>
            );
          })}
        </div>
      </div>

      {/* ── MAIN MARKETPLACE BODY ───────────────────────────────── */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8" id="marketplace-grid">

        {/* Section Header with Count and Active Filters */}
        <div className="flex items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
              {category === 'All' ? 'Fresh Listings' : category}
            </h2>
            <span className="text-xs font-semibold bg-emerald-50 text-emerald-700 px-2.5 py-0.5 rounded-full border border-emerald-200">
              {products.length} {products.length === 1 ? 'item' : 'items'}
            </span>
          </div>

          {activeFiltersCount > 0 && (
            <button
              onClick={resetFilters}
              className="text-xs text-rose-600 hover:text-rose-700 font-bold flex items-center gap-1"
            >
              <RefreshCw className="w-3 h-3" /> Clear filters
            </button>
          )}
        </div>

        {/* Product Grid or Clean Empty State */}
        {isLoading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="bg-white rounded-3xl overflow-hidden border border-slate-200/80 shadow-xs animate-pulse">
                <div className="bg-slate-100 h-36 sm:h-44 w-full" />
                <div className="p-3 sm:p-4 space-y-2">
                  <div className="bg-slate-100 h-3 rounded-full w-3/4" />
                  <div className="bg-slate-100 h-3 rounded-full w-1/2" />
                  <div className="bg-slate-200 h-8 rounded-xl mt-3" />
                </div>
              </div>
            ))}
          </div>
        ) : products.length === 0 ? (
          /* Mobile App Standard Empty State */
          <div className="bg-white rounded-3xl p-8 sm:p-12 text-center border border-slate-200/80 shadow-sm max-w-md mx-auto my-6">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center mx-auto mb-4 shadow-md shadow-emerald-500/20">
              <Sprout className="w-8 h-8" />
            </div>

            <h3 className="font-extrabold text-slate-900 text-lg mb-1.5">
              {activeFiltersCount > 0 ? 'No produce matches your filters' : 'Marketplace is Fresh & Ready'}
            </h3>

            <p className="text-xs text-slate-500 max-w-xs mx-auto leading-relaxed mb-6">
              {activeFiltersCount > 0
                ? 'Try adjusting your region or category filter to discover available harvest listings across Ghana.'
                : 'All demo produce has been reset. Farmers can now upload verified farm-gate listings with photo and pricing.'}
            </p>

            <div className="flex flex-col sm:flex-row justify-center gap-2">
              {activeFiltersCount > 0 ? (
                <button
                  onClick={resetFilters}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs px-5 py-2.5 rounded-xl shadow-xs transition-colors"
                >
                  Reset All Filters
                </button>
              ) : (
                <>
                  <Link
                    to="/farmer"
                    className="inline-flex items-center justify-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs px-5 py-2.5 rounded-xl shadow-xs transition-transform active:scale-95"
                  >
                    <PackagePlus className="w-4 h-4" />
                    <span>Post Harvest as Farmer</span>
                  </Link>

                  <Link
                    to="/register"
                    className="inline-flex items-center justify-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs px-4 py-2.5 rounded-xl transition-colors"
                  >
                    <span>Register New Account</span>
                  </Link>
                </>
              )}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
            {products.map((prod) => (
              <ProductCard key={prod.id} product={prod} onSelect={setSelectedProduct} />
            ))}
          </div>
        )}

        {/* AI Recommendations section (if available) */}
        {recommendations.length > 0 && (
          <div className="mt-12 pt-8 border-t border-slate-200">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-xl bg-purple-100 text-purple-700">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900">Recommended For You</h3>
                  <p className="text-[11px] text-slate-500">Curated by AI Content Scoring</p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
              {recommendations.map((prod) => (
                <ProductCard key={`rec-${prod.id}`} product={prod} onSelect={setSelectedProduct} />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Product Details Bottom Sheet / Modal */}
      <ProductDetailsModal
        product={selectedProduct}
        onClose={() => setSelectedProduct(null)}
      />
    </div>
  );
};

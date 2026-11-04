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

/* ─── Static feature cards ─────────────────────────────────────── */
const FEATURES = [
  {
    icon: <Leaf className="w-6 h-6" />,
    color: 'bg-emerald-100 text-emerald-700',
    title: 'Farm-Gate Fresh',
    desc: 'Products listed directly by verified farmers — zero middlemen, maximum freshness guaranteed.',
  },
  {
    icon: <ShieldCheck className="w-6 h-6" />,
    color: 'bg-blue-100 text-blue-700',
    title: 'Secure Payments',
    desc: 'Paystack split-payout technology protects every transaction and automates farmer payouts.',
  },
  {
    icon: <Truck className="w-6 h-6" />,
    color: 'bg-orange-100 text-orange-700',
    title: 'Live GPS Tracking',
    desc: 'Track your delivery in real-time with OpenStreetMap routing across all 16 Ghana regions.',
  },
  {
    icon: <Zap className="w-6 h-6" />,
    color: 'bg-purple-100 text-purple-700',
    title: 'AI Recommendations',
    desc: 'Scikit-learn TF-IDF engine curates the freshest and most relevant produce just for you.',
  },
];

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
        <div className="absolute -top-24 -right-24 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl" />
        <div className="absolute -bottom-16 -left-16 w-80 h-80 bg-teal-400/10 rounded-full blur-3xl" />

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 lg:py-28">
          <div className="max-w-3xl">
            {/* Badge */}
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-800/80 text-emerald-200 text-xs font-semibold mb-6 border border-emerald-700/60 backdrop-blur-sm">
              <Star className="w-3.5 h-3.5 text-yellow-400 fill-yellow-400" />
              <span>Ghana's #1 Farm-to-Buyer Marketplace</span>
            </div>

            {/* Headline */}
            <h1 className="text-3xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-tight">
              Fresh Farm Produce,
              <br />
              <span className="text-emerald-400">Delivered Across Ghana</span>
            </h1>
            <p className="mt-5 text-sm sm:text-lg text-emerald-100/80 leading-relaxed max-w-2xl">
              Connect directly with verified farmers across all 16 regions. No middlemen — just
              fresh produce, transparent pricing, and nationwide GPS-tracked delivery.
            </p>

            {/* CTA Buttons */}
            <div className="mt-8 flex flex-col sm:flex-row gap-3">
              <button
                onClick={() => document.getElementById('marketplace-grid')?.scrollIntoView({ behavior: 'smooth' })}
                className="inline-flex items-center justify-center gap-2 bg-emerald-500 hover:bg-emerald-400 text-white font-bold px-7 py-3.5 rounded-2xl text-sm shadow-lg shadow-emerald-900/40 transition-all hover:scale-105 active:scale-95"
              >
                Shop Fresh Produce
                <ArrowRight className="w-4 h-4" />
              </button>
              <Link
                to="/register"
                className="inline-flex items-center justify-center gap-2 bg-white/10 hover:bg-white/20 text-white border border-white/20 font-bold px-7 py-3.5 rounded-2xl text-sm backdrop-blur-sm transition-all hover:scale-105 active:scale-95"
              >
                Sell Your Harvest
                <Leaf className="w-4 h-4" />
              </Link>
            </div>

            {/* Stats Row */}
            <div className="mt-10 grid grid-cols-2 sm:grid-cols-4 gap-4">
              {STATS.map((s) => (
                <div key={s.label} className="bg-white/8 border border-white/10 rounded-2xl px-4 py-3 backdrop-blur-sm text-center">
                  <div className="text-xl font-extrabold text-emerald-300">{s.value}</div>
                  <div className="text-[11px] text-emerald-100/70 mt-0.5 font-medium">{s.label}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Search bar — overlapping card */}
        <div className="relative z-10 max-w-3xl mx-auto px-4 sm:px-6 pb-0 -mb-7">
          <form onSubmit={handleSearchSubmit}>
            <div className="bg-white rounded-2xl shadow-2xl shadow-emerald-900/30 flex items-center gap-2 p-2 border border-emerald-100/40">
              <Search className="w-5 h-5 text-slate-400 ml-2 shrink-0" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search plantain, tomatoes, brown rice, yam..."
                className="flex-1 py-2.5 px-2 text-slate-900 text-sm bg-transparent focus:outline-none placeholder:text-slate-400 font-medium"
              />
              <button
                type="submit"
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-5 py-2.5 rounded-xl text-sm transition-colors shrink-0 shadow-sm"
              >
                Search
              </button>
            </div>
          </form>
        </div>

        {/* Bottom wave */}
        <div className="h-10 mt-0" />
      </section>

      {/* ══════════════════════════════════════════════════════════
          FEATURES STRIP (why AgroConnect)
      ══════════════════════════════════════════════════════════ */}
      <section className="bg-white border-b border-slate-100 mt-7">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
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
          MAIN MARKETPLACE CONTENT
      ══════════════════════════════════════════════════════════ */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10" id="marketplace-grid">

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

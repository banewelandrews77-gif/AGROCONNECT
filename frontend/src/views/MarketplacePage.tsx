'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Search,
  Sparkles,
  RefreshCw,
  ShieldCheck,
  Truck,
  ArrowRight,
  ChevronDown,
  Bot,
  MapPin,
  SlidersHorizontal,
  X,
  PackagePlus,
  Sprout,
  Radio,
  ArrowUpDown,
  Check,
  Navigation,
  Star,
  Leaf,
  Wallet
} from 'lucide-react';
import { LiveStream, Product } from '../types';
import { apiRequest } from '../api';
import { ProductCard } from '../components/ProductCard';
import { ProductDetailsModal } from '../components/ProductDetailsModal';
import { GHANA_REGIONS } from '../utils/ghanaGeo';
import { Link } from '../components/NavigationAdapter';
import { useAuth } from '../context/AuthContext';

/* ─── Category config with refined icons ────────────────────────── */
const CATEGORIES = [
  { label: 'All', short: 'All', emoji: '🌿' },
  { label: 'Tubers & Roots', short: 'Tubers', emoji: '🍠' },
  { label: 'Vegetables', short: 'Veggies', emoji: '🍅' },
  { label: 'Fruits', short: 'Fruits', emoji: '🍍' },
  { label: 'Grains & Cereals', short: 'Grains', emoji: '🌾' },
  { label: 'Spices', short: 'Spices', emoji: '🌶️' },
];

const REGIONAL_HUBS = [
  { region: 'Western', label: 'Western', crop: 'Plantain & Cocoa', accent: 'from-emerald-600 to-teal-700' },
  { region: 'Ashanti', label: 'Ashanti', crop: 'Tomatoes & Yam', accent: 'from-rose-600 to-amber-700' },
  { region: 'Bono East', label: 'Bono East', crop: 'Yam & Maize', accent: 'from-amber-600 to-orange-700' },
  { region: 'Volta', label: 'Volta', crop: 'Local Rice', accent: 'from-emerald-700 to-lime-700' },
  { region: 'Central', label: 'Central', crop: 'Pineapple & Citrus', accent: 'from-yellow-600 to-amber-700' },
  { region: 'Northern', label: 'Northern', crop: 'Shea & Grains', accent: 'from-teal-700 to-cyan-800' },
];

type SortOption = 'newest' | 'price_asc' | 'rating_desc';

const SORT_LABELS: { value: SortOption; label: string }[] = [
  { value: 'newest', label: 'Newest' },
  { value: 'price_asc', label: 'Lowest Price' },
  { value: 'rating_desc', label: 'Top Rated' },
];

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function openChatbot(prompt?: string) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('agroconnect:open-chatbot', { detail: { prompt } }));
  }
}

/* ─── Helper for Safari/legacy <dialog closedby="any"> fallback ── */
function attachBackdropDismissFallback(
  dialog: HTMLDialogElement | null,
  onDismiss: () => void
) {
  if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return () => {};

  const isOutside = (e: PointerEvent) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };

  let pressedOutside = false;
  const onDown = (e: PointerEvent) => {
    pressedOutside = isOutside(e);
  };
  const onUp = (e: PointerEvent) => {
    if (pressedOutside && isOutside(e)) {
      onDismiss();
    }
    pressedOutside = false;
  };

  dialog.addEventListener('pointerdown', onDown);
  dialog.addEventListener('pointerup', onUp);
  return () => {
    dialog.removeEventListener('pointerdown', onDown);
    dialog.removeEventListener('pointerup', onUp);
  };
}

export const MarketplacePage: React.FC = () => {
  const { user } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [recommendations, setRecommendations] = useState<Product[]>([]);
  const [liveStreams, setLiveStreams] = useState<LiveStream[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Filters & Sort
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [selectedRegion, setSelectedRegion] = useState('All');
  const [maxPrice, setMaxPrice] = useState<number>(400);
  const [sortBy, setSortBy] = useState<SortOption>('newest');

  // Native <dialog> sheet states
  const [showFilterSheet, setShowFilterSheet] = useState(false);
  const [showRegionSheet, setShowRegionSheet] = useState(false);
  const [regionQuery, setRegionQuery] = useState('');
  const filterDialogRef = useRef<HTMLDialogElement>(null);
  const regionDialogRef = useRef<HTMLDialogElement>(null);

  const fetchProducts = async (overrideSearch?: string) => {
    setIsLoading(true);
    try {
      const effectiveSearch = overrideSearch !== undefined ? overrideSearch : search;
      const queryParams = new URLSearchParams();
      if (effectiveSearch.trim()) queryParams.append('search', effectiveSearch.trim());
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
      const data = await apiRequest<Product[]>('/recommendations?limit=6');
      setRecommendations(Array.isArray(data) ? data : []);
    } catch {
      setRecommendations([]);
    }
  };

  const fetchLiveStreams = async () => {
    try {
      const data = await apiRequest<LiveStream[]>('/live/streams?status=LIVE');
      setLiveStreams(Array.isArray(data) ? data : []);
    } catch {
      setLiveStreams([]);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, [category, selectedRegion, maxPrice]);

  useEffect(() => {
    fetchRecommendations();
    fetchLiveStreams();
  }, []);

  // Sync native Filter <dialog>
  useEffect(() => {
    const dialog = filterDialogRef.current;
    if (!dialog) return;
    if (showFilterSheet && !dialog.open) {
      dialog.showModal();
    } else if (!showFilterSheet && dialog.open) {
      dialog.close();
    }
    return attachBackdropDismissFallback(dialog, () => setShowFilterSheet(false));
  }, [showFilterSheet]);

  // Sync native Region <dialog>
  useEffect(() => {
    const dialog = regionDialogRef.current;
    if (!dialog) return;
    if (showRegionSheet && !dialog.open) {
      setRegionQuery('');
      dialog.showModal();
    } else if (!showRegionSheet && dialog.open) {
      dialog.close();
    }
    return attachBackdropDismissFallback(dialog, () => setShowRegionSheet(false));
  }, [showRegionSheet]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchProducts();
    const el = document.getElementById('marketplace-grid');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const resetFilters = () => {
    setSearch('');
    setCategory('All');
    setSelectedRegion('All');
    setMaxPrice(400);
    setSortBy('newest');
    setShowFilterSheet(false);
    fetchProducts('');
  };

  const sortedProducts = useMemo(() => {
    const list = [...products];
    if (sortBy === 'price_asc') {
      list.sort((a, b) => a.price_pesewas - b.price_pesewas);
    } else if (sortBy === 'rating_desc') {
      list.sort((a, b) => (b.average_rating || 5) - (a.average_rating || 5));
    }
    return list;
  }, [products, sortBy]);

  const activeFiltersCount =
    (category !== 'All' ? 1 : 0) +
    (selectedRegion !== 'All' ? 1 : 0) +
    (maxPrice < 400 ? 1 : 0) +
    (search.trim() ? 1 : 0);

  const filteredRegions = useMemo(() => {
    const q = regionQuery.trim().toLowerCase();
    return Object.entries(GHANA_REGIONS).filter(
      ([name, info]) =>
        !q ||
        name.toLowerCase().includes(q) ||
        info.capital.toLowerCase().includes(q) ||
        info.majorHubs.some((h) => h.toLowerCase().includes(q))
    );
  }, [regionQuery]);

  const firstName = user?.full_name?.split(' ')[0];
  const featuredLive = liveStreams[0];

  return (
    <div className="min-h-screen bg-[#faf9f5] pb-28 md:pb-16 antialiased selection:bg-emerald-700 selection:text-white">

      {/* ── FLAGSHIP EDITORIAL HERO ───────────────────────────────────── */}
      <section className="relative overflow-hidden bg-[#041f18] text-white">
        {/* LCP Hero Photograph — eager loaded with fetchPriority="high" */}
        <img
          src="/images/hero-harvest.jpg"
          alt="Fresh Ghanaian farm harvest including plantains, yams, tomatoes, pineapples, and leafy greens"
          width={1920}
          height={1080}
          loading="eager"
          fetchPriority="high"
          className="absolute inset-0 w-full h-full object-cover object-[72%_center] sm:object-right scale-[1.01] select-none pointer-events-none"
        />

        {/* Editorial gradient scrims ensuring crisp typography contrast */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#041f18]/96 via-[#041f18]/82 to-[#041f18]/28 pointer-events-none" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#041f18]/92 via-transparent to-[#041f18]/45 pointer-events-none" />
        <div className="absolute inset-0 hero-surface-pattern opacity-40 pointer-events-none" />

        {/* Subtle warm harvest-gold radial halo */}
        <div className="absolute -top-24 left-1/4 w-96 h-96 rounded-full bg-[#c9972b]/15 blur-3xl pointer-events-none" />

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-16 sm:pt-8 sm:pb-20 lg:pt-12 lg:pb-24">
          {/* Top Hero Utility Row */}
          <div className="flex items-center justify-between gap-2 hero-rise">
            <button
              type="button"
              onClick={() => setShowRegionSheet(true)}
              className="group inline-flex items-center gap-2.5 bg-white/10 hover:bg-white/16 backdrop-blur-md border border-white/20 pl-2 pr-3.5 py-1.5 rounded-full transition-colors cursor-pointer max-w-[68%]"
            >
              <span className="w-7 h-7 rounded-full bg-[#c9972b] text-[#041f18] flex items-center justify-center shrink-0 shadow-sm">
                <MapPin className="w-3.5 h-3.5 stroke-[2.5]" />
              </span>
              <div className="text-left min-w-0 leading-tight">
                <div className="text-[9px] font-bold text-emerald-200/85 uppercase tracking-[0.14em]">
                  Delivering to
                </div>
                <div className="text-xs font-bold text-white truncate flex items-center gap-1">
                  <span>{selectedRegion === 'All' ? 'All Ghana (16 Regions)' : `${selectedRegion} Region`}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-emerald-200 group-hover:text-white shrink-0" />
                </div>
              </div>
            </button>

            <div className="flex items-center gap-2 shrink-0">
              <Link
                to="/live"
                className={`inline-flex items-center gap-1.5 font-bold px-3.5 py-2 rounded-full text-[11px] backdrop-blur-md transition-transform active:scale-95 ${
                  liveStreams.length > 0
                    ? 'bg-rose-600 text-white shadow-lg shadow-rose-950/40'
                    : 'bg-white/12 hover:bg-white/20 text-white border border-white/20'
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full motion-safe:animate-pulse ${liveStreams.length > 0 ? 'bg-white' : 'bg-rose-400'}`} />
                <Radio className="w-3 h-3" />
                <span>{liveStreams.length > 0 ? `${liveStreams.length} Live` : 'Live Farms'}</span>
              </Link>

              {user?.role === 'farmer' ? (
                <Link
                  to="/farmer"
                  className="hidden sm:inline-flex items-center gap-1.5 bg-[#c9972b] hover:bg-[#b8861e] text-[#041f18] font-extrabold px-4 py-2 rounded-full text-xs shadow-sm transition-colors"
                >
                  <PackagePlus className="w-3.5 h-3.5" />
                  <span>Add Produce</span>
                </Link>
              ) : (
                <Link
                  to="/register"
                  className="hidden sm:inline-flex items-center gap-1.5 bg-white/12 hover:bg-white/20 text-white border border-white/20 font-semibold px-4 py-2 rounded-full text-xs backdrop-blur-md transition-colors"
                >
                  <span>Sell Harvest</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              )}
            </div>
          </div>

          {/* Main Editorial Copy */}
          <div className="mt-8 sm:mt-10 lg:mt-12 max-w-2xl">
            <div className="hero-rise hero-rise-delay-1 inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-400/12 border border-emerald-300/25 text-emerald-200 text-[11px] font-semibold tracking-wide backdrop-blur-xs">
              <Leaf className="w-3.5 h-3.5 text-[#f0c059]" />
              <span>
                {firstName
                  ? `${getGreeting()}, ${firstName} — Fresh Harvests Await`
                  : `${getGreeting()} • Ghana's Verified Farm-to-Table Exchange`}
              </span>
            </div>

            <h1 className="hero-rise hero-rise-delay-1 mt-4 text-3xl sm:text-5xl lg:text-[3.55rem] font-extrabold tracking-[-0.03em] leading-[1.06] text-white">
              Fresh harvests,{' '}
              <span className="font-display italic font-semibold text-[#f3cb6c]">
                straight from farms.
              </span>
            </h1>

            <p className="hero-rise hero-rise-delay-2 mt-4 text-sm sm:text-base text-emerald-50/85 max-w-xl leading-relaxed font-normal">
              Source hand-picked plantains, yams, tomatoes, grains, and spices directly from trusted Ghanaian growers — protected by Paystack split escrow and tracked live via GPS.
            </p>

            {/* Floating Glassmorphic Search Command Bar */}
            <form
              onSubmit={handleSearchSubmit}
              className="hero-rise hero-rise-delay-2 mt-6 sm:mt-7 flex items-center gap-2 max-w-xl"
            >
              <div className="relative flex-1 flex items-center bg-white rounded-2xl shadow-[0_18px_45px_-12px_rgba(0,0,0,0.45)] ring-1 ring-white/40 focus-within:ring-2 focus-within:ring-[#f0c059] transition-all">
                <Search className="w-4 h-4 ml-4 text-stone-400 shrink-0" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search plantain, tomatoes, yam, rice..."
                  aria-label="Search produce"
                  className="w-full bg-transparent px-3 py-3.5 sm:py-4 text-xs sm:text-sm font-medium text-slate-900 placeholder:text-stone-400 focus:outline-none"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearch('');
                      fetchProducts('');
                    }}
                    aria-label="Clear search"
                    className="mr-1 p-1.5 rounded-full text-stone-400 hover:text-stone-700 hover:bg-stone-100 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="submit"
                  className="mr-1.5 bg-[#073327] hover:bg-emerald-700 text-white font-bold px-4 sm:px-5 py-2 sm:py-2.5 rounded-xl text-xs transition-colors cursor-pointer shrink-0"
                >
                  Search
                </button>
              </div>

              <button
                type="button"
                onClick={() => setShowFilterSheet(true)}
                aria-label="Open filters and sorting"
                className={`relative h-[50px] sm:h-[54px] px-4 rounded-2xl border font-bold text-xs flex items-center gap-1.5 backdrop-blur-md transition-all shrink-0 cursor-pointer active:scale-95 ${
                  activeFiltersCount > 0
                    ? 'bg-[#c9972b] text-[#041f18] border-[#f0c059] shadow-lg'
                    : 'bg-white/12 hover:bg-white/22 text-white border-white/25'
                }`}
              >
                <SlidersHorizontal className="w-4 h-4" />
                <span className="hidden sm:inline">Filter</span>
                {activeFiltersCount > 0 && (
                  <span className="w-4 h-4 bg-rose-600 text-white text-[10px] font-extrabold rounded-full flex items-center justify-center">
                    {activeFiltersCount}
                  </span>
                )}
              </button>
            </form>

            {/* Proof Metrics Bar */}
            <div className="hero-rise hero-rise-delay-3 mt-7 pt-6 border-t border-white/15 grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-x-8 gap-y-3 text-xs">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center text-[#f3cb6c]">
                  <Wallet className="w-4 h-4" />
                </span>
                <div>
                  <div className="font-extrabold text-white leading-tight tabular-nums">95% Payout</div>
                  <div className="text-[10px] text-emerald-200/75">Direct to farmers</div>
                </div>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center text-[#f3cb6c]">
                  <Navigation className="w-4 h-4" />
                </span>
                <div>
                  <div className="font-extrabold text-white leading-tight tabular-nums">16 Regions</div>
                  <div className="text-[10px] text-emerald-200/75">Live GPS dispatch</div>
                </div>
              </div>
              <div className="flex items-center gap-2.5 col-span-2 sm:col-span-1">
                <span className="w-8 h-8 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center text-[#f3cb6c]">
                  <ShieldCheck className="w-4 h-4" />
                </span>
                <div>
                  <div className="font-extrabold text-white leading-tight">Paystack Escrow</div>
                  <div className="text-[10px] text-emerald-200/75">MoMo &amp; Card verified</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── FLOATING QUICK ACTION DOCK (Overlaps Hero Bottom Edge) ────── */}
      <section className="relative z-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-8 sm:-mt-9">
        <div className="bg-white/95 backdrop-blur-xl rounded-3xl border border-stone-200/90 shadow-[0_18px_48px_-22px_rgba(4,31,24,0.22)] p-2.5 sm:p-3 grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-2.5">
          <Link
            to="/live"
            className="group flex items-center gap-3 p-2.5 sm:p-3 rounded-2xl hover:bg-rose-50/70 transition-colors"
          >
            <div className="relative w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-gradient-to-br from-rose-500 to-orange-500 text-white flex items-center justify-center shadow-sm shadow-rose-500/20 shrink-0 motion-safe:group-hover:scale-105 transition-transform">
              <Radio className="w-5 h-5" />
              {liveStreams.length > 0 && (
                <span className="absolute -top-1 -right-1 px-1.5 bg-slate-900 text-white text-[9px] font-extrabold rounded-full">
                  {liveStreams.length}
                </span>
              )}
            </div>
            <div className="min-w-0">
              <div className="text-xs sm:text-[13px] font-extrabold text-slate-900 group-hover:text-rose-700 truncate">
                Live Farms
              </div>
              <div className="text-[10px] sm:text-[11px] text-stone-500 truncate">
                {liveStreams.length > 0 ? `${liveStreams.length} streaming now` : 'Watch harvests live'}
              </div>
            </div>
          </Link>

          <a
            href="#ai-picks"
            className="group flex items-center gap-3 p-2.5 sm:p-3 rounded-2xl hover:bg-violet-50/70 transition-colors"
          >
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-gradient-to-br from-violet-600 to-indigo-600 text-white flex items-center justify-center shadow-sm shadow-violet-500/20 shrink-0 motion-safe:group-hover:scale-105 transition-transform">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs sm:text-[13px] font-extrabold text-slate-900 group-hover:text-violet-700 truncate">
                AI Picks
              </div>
              <div className="text-[10px] sm:text-[11px] text-stone-500 truncate">
                Curated fresh matches
              </div>
            </div>
          </a>

          <Link
            to="/deliveries"
            className="group flex items-center gap-3 p-2.5 sm:p-3 rounded-2xl hover:bg-sky-50/70 transition-colors"
          >
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-gradient-to-br from-blue-600 to-cyan-600 text-white flex items-center justify-center shadow-sm shadow-blue-500/20 shrink-0 motion-safe:group-hover:scale-105 transition-transform">
              <Truck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs sm:text-[13px] font-extrabold text-slate-900 group-hover:text-blue-700 truncate">
                Track GPS
              </div>
              <div className="text-[10px] sm:text-[11px] text-stone-500 truncate">
                Live road telemetry
              </div>
            </div>
          </Link>

          <button
            type="button"
            onClick={() => openChatbot()}
            className="group flex items-center gap-3 p-2.5 sm:p-3 rounded-2xl bg-emerald-50/70 hover:bg-emerald-100/75 text-left transition-colors cursor-pointer"
          >
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-gradient-to-br from-[#073327] to-emerald-600 text-white flex items-center justify-center shadow-sm shadow-emerald-900/20 shrink-0 motion-safe:group-hover:scale-105 transition-transform">
              <Bot className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs sm:text-[13px] font-extrabold text-emerald-950 truncate">
                AgroBot AI
              </div>
              <div className="text-[10px] sm:text-[11px] text-emerald-800/75 truncate">
                Ask prices &amp; deals
              </div>
            </div>
          </button>
        </div>
      </section>

      {/* ── CURATED BENTO SPOTLIGHT ───────────────────────────────────── */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8 sm:mt-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Primary Cinematic Farmer & Live Card (7 cols) */}
          <Link
            to="/live"
            className="lg:col-span-7 group relative min-h-[250px] sm:min-h-[300px] rounded-[1.85rem] overflow-hidden shadow-[0_14px_38px_-16px_rgba(4,31,24,0.28)] flex flex-col justify-end p-6 sm:p-8 text-white"
          >
            <img
              src="/images/farmer-spotlight.jpg"
              alt="Smiling Ghanaian farmer holding freshly harvested tomatoes, plantains, and leafy greens"
              width={1600}
              height={900}
              loading="eager"
              className="absolute inset-0 w-full h-full object-cover object-top motion-safe:group-hover:scale-105 transition-transform duration-700 ease-out"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#041f18]/94 via-[#041f18]/45 to-transparent" />
            <div className="absolute inset-0 bg-gradient-to-r from-[#041f18]/65 via-transparent to-transparent" />

            <div className="relative z-10 max-w-lg">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-600/95 backdrop-blur-xs text-white text-[10px] font-extrabold uppercase tracking-wider shadow-sm">
                <span className="w-1.5 h-1.5 rounded-full bg-white motion-safe:animate-pulse" />
                {featuredLive ? `Live Now • ${featuredLive.viewer_count} watching` : 'AgroConnect Live Studio'}
              </span>
              <h2 className="mt-3 text-xl sm:text-2xl lg:text-[1.75rem] font-extrabold tracking-tight leading-tight">
                {featuredLive ? featuredLive.title : 'Meet the farmers before your harvest leaves the soil'}
              </h2>
              <p className="mt-1.5 text-xs sm:text-sm text-emerald-50/85 line-clamp-2">
                {featuredLive
                  ? `${featuredLive.farm_name} • ${featuredLive.farmer_location}`
                  : 'Join live farm walkthroughs across Ghana, inspect freshness on camera, and order in one tap.'}
              </p>
              <span className="mt-4 inline-flex items-center gap-2 text-xs font-extrabold text-[#f3cb6c] group-hover:gap-3 transition-all">
                <span>{featuredLive ? 'Join Live Stream' : 'Explore Live Farms'}</span>
                <ArrowRight className="w-4 h-4" />
              </span>
            </div>
          </Link>

          {/* Right Stacked Editorial Cards (5 cols) */}
          <div className="lg:col-span-5 flex flex-col gap-4">
            {/* AgroBot Concierge Card */}
            <button
              type="button"
              onClick={() => openChatbot('Recommend produce for me')}
              className="flex-1 text-left rounded-[1.85rem] p-6 bg-gradient-to-br from-[#07261e] via-[#073327] to-[#0d4a3a] text-white relative overflow-hidden shadow-[0_10px_28px_-14px_rgba(4,31,24,0.3)] group cursor-pointer flex flex-col justify-between"
            >
              <div className="absolute -right-8 -top-8 w-36 h-36 rounded-full bg-[#c9972b]/20 blur-2xl pointer-events-none" />
              <div className="relative z-10">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-[#f3cb6c] text-[10px] font-extrabold uppercase tracking-wider">
                    <Bot className="w-3.5 h-3.5" />
                    AI Concierge
                  </span>
                  <ArrowRight className="w-4 h-4 text-emerald-200 motion-safe:group-hover:translate-x-1 transition-transform" />
                </div>
                <h3 className="mt-3 text-lg sm:text-xl font-extrabold tracking-tight leading-snug">
                  Ask AgroBot for the best harvest deals
                </h3>
                <p className="mt-1 text-xs text-emerald-100/80 leading-relaxed">
                  Compare prices by region, match your GH₵ budget, or track deliveries in plain conversation.
                </p>
              </div>
              <div className="relative z-10 mt-4 flex flex-wrap gap-1.5">
                {['“Plantain under GH₵ 50”', '“Fresh tomatoes”'].map((chip) => (
                  <span
                    key={chip}
                    className="text-[10px] font-semibold bg-white/10 border border-white/15 text-emerald-100 px-2.5 py-1 rounded-full"
                  >
                    {chip}
                  </span>
                ))}
              </div>
            </button>

            {/* Buyer Protection / Direct Farm Economics Card */}
            <div className="rounded-[1.85rem] p-6 bg-gradient-to-br from-[#f8f1dd] via-[#faf5e7] to-[#eef5f0] border border-[#e6d7b0] text-slate-900 relative overflow-hidden shadow-xs flex flex-col justify-between">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#073327] text-white text-[10px] font-extrabold uppercase tracking-wider">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#f3cb6c]" />
                  Direct Economics
                </span>
                <span className="font-display italic font-semibold text-lg text-[#9a7118] tabular-nums">95%</span>
              </div>
              <h3 className="mt-2.5 text-base sm:text-lg font-extrabold text-emerald-950 tracking-tight">
                Fair prices for buyers. Direct payouts to farmers.
              </h3>
              <p className="mt-1 text-xs text-stone-600 leading-relaxed">
                Every order settles automatically via Paystack split accounts across Mobile Money and cards.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ── REGIONAL HARVEST HUBS STRIP ───────────────────────────────── */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8">
        <div className="flex items-end justify-between gap-3 mb-3">
          <div>
            <h2 className="text-sm sm:text-base font-extrabold text-slate-900 tracking-tight">
              Shop by Ghana Harvest Belt
            </h2>
            <p className="text-[11px] text-stone-500">Tap a region to filter fresh listings near you</p>
          </div>
          {selectedRegion !== 'All' && (
            <button
              type="button"
              onClick={() => setSelectedRegion('All')}
              className="text-xs font-bold text-emerald-700 hover:text-emerald-800 cursor-pointer"
            >
              Show all
            </button>
          )}
        </div>
        <div className="flex gap-2.5 overflow-x-auto scrollbar-none pb-1">
          {REGIONAL_HUBS.map((hub) => {
            const active = selectedRegion === hub.region;
            return (
              <button
                key={hub.region}
                type="button"
                onClick={() => setSelectedRegion(active ? 'All' : hub.region)}
                className={`shrink-0 group flex items-center gap-2.5 pl-2 pr-4 py-2 rounded-2xl border transition-all cursor-pointer active:scale-95 ${
                  active
                    ? 'bg-[#073327] text-white border-[#073327] shadow-md shadow-emerald-950/15'
                    : 'bg-white text-slate-800 border-stone-200/90 hover:border-emerald-500/40 shadow-[0_1px_4px_rgba(0,0,0,0.03)]'
                }`}
              >
                <span className={`w-8 h-8 rounded-xl bg-gradient-to-br ${hub.accent} text-white flex items-center justify-center shrink-0 text-[11px] font-black`}>
                  {hub.label.slice(0, 2).toUpperCase()}
                </span>
                <div className="text-left leading-tight">
                  <div className="text-xs font-extrabold whitespace-nowrap">{hub.label}</div>
                  <div className={`text-[10px] whitespace-nowrap ${active ? 'text-emerald-200' : 'text-stone-500'}`}>
                    {hub.crop}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* ── AI RECOMMENDATIONS SECTION ────────────────────────────────── */}
      {recommendations.length > 0 && activeFiltersCount === 0 && (
        <section id="ai-picks" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-9 scroll-mt-24">
          <div className="rounded-[2rem] bg-gradient-to-br from-white via-[#fcfaf2] to-emerald-50/45 border border-stone-200/80 p-4 sm:p-6 shadow-[0_10px_34px_-22px_rgba(4,31,24,0.18)]">
            <div className="flex flex-wrap items-end justify-between gap-3 mb-4 sm:mb-5">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-[#073327] text-[#f3cb6c] flex items-center justify-center shadow-sm">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base sm:text-xl font-extrabold text-slate-900 tracking-tight leading-tight">
                    Picked For You
                  </h2>
                  <p className="text-[11px] sm:text-xs text-stone-500">
                    AI-ranked fresh harvests curated from verified growers
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => openChatbot('Recommend produce for me')}
                className="text-xs font-bold text-emerald-800 hover:text-emerald-950 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/80 px-3.5 py-2 rounded-full inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Bot className="w-3.5 h-3.5" />
                <span>Personalize with AgroBot</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex gap-3 overflow-x-auto snap-x snap-mandatory scrollbar-none pb-1 sm:grid sm:grid-cols-2 lg:grid-cols-4 sm:gap-4 sm:overflow-visible">
              {recommendations.slice(0, 4).map((prod) => (
                <div key={`rec-${prod.id}`} className="snap-start shrink-0 w-[68%] sm:w-auto">
                  <ProductCard product={prod} onSelect={setSelectedProduct} compact />
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ── MAIN FRESH HARVESTS FEED ──────────────────────────────────── */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-9 sm:mt-11" id="marketplace-grid">
        {/* Category Rail */}
        <div className="flex items-center gap-2 overflow-x-auto scrollbar-none pb-3 mb-4 border-b border-stone-200/80">
          {CATEGORIES.map((cat) => {
            const isActive = category === cat.label;
            return (
              <button
                key={cat.label}
                type="button"
                onClick={() => setCategory(cat.label)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-full text-xs font-bold transition-all shrink-0 cursor-pointer active:scale-95 ${
                  isActive
                    ? 'bg-[#073327] text-white shadow-md shadow-emerald-950/20'
                    : 'bg-white text-stone-700 hover:bg-stone-100 border border-stone-200/90'
                }`}
              >
                <span className="text-sm leading-none">{cat.emoji}</span>
                <span className="whitespace-nowrap sm:hidden">{cat.short}</span>
                <span className="whitespace-nowrap hidden sm:inline">{cat.label}</span>
              </button>
            );
          })}
        </div>

        {/* Section Header & Sort Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
          <div className="flex items-center gap-2.5">
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
              {category === 'All' ? 'Fresh Harvests' : category}
            </h2>
            <span className="text-[11px] font-bold bg-emerald-50 text-emerald-900 px-3 py-1 rounded-full border border-emerald-200/80 tabular-nums">
              {sortedProducts.length} {sortedProducts.length === 1 ? 'listing' : 'listings'}
            </span>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none">
            <span className="text-[11px] font-semibold text-stone-400 flex items-center gap-1 mr-1 shrink-0">
              <ArrowUpDown className="w-3.5 h-3.5" /> Sort:
            </span>
            {SORT_LABELS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setSortBy(opt.value)}
                className={`px-3 py-1.5 rounded-full text-[11px] font-bold transition-colors shrink-0 cursor-pointer ${
                  sortBy === opt.value
                    ? 'bg-[#073327] text-white'
                    : 'bg-white text-stone-600 border border-stone-200 hover:bg-stone-100'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Active Filter Pills */}
        {activeFiltersCount > 0 && (
          <div className="flex items-center gap-1.5 flex-wrap mb-5">
            {selectedRegion !== 'All' && (
              <button
                type="button"
                onClick={() => setSelectedRegion('All')}
                className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-900 border border-emerald-200 px-3 py-1 rounded-full text-[11px] font-bold cursor-pointer hover:bg-emerald-100"
              >
                <MapPin className="w-3 h-3" />
                {selectedRegion}
                <X className="w-3 h-3 ml-0.5" />
              </button>
            )}
            {maxPrice < 400 && (
              <button
                type="button"
                onClick={() => setMaxPrice(400)}
                className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-900 border border-emerald-200 px-3 py-1 rounded-full text-[11px] font-bold cursor-pointer hover:bg-emerald-100"
              >
                Max GH₵ {maxPrice}
                <X className="w-3 h-3 ml-0.5" />
              </button>
            )}
            {category !== 'All' && (
              <button
                type="button"
                onClick={() => setCategory('All')}
                className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-900 border border-emerald-200 px-3 py-1 rounded-full text-[11px] font-bold cursor-pointer hover:bg-emerald-100"
              >
                {category}
                <X className="w-3 h-3 ml-0.5" />
              </button>
            )}
            {search.trim() && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  fetchProducts('');
                }}
                className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-900 border border-emerald-200 px-3 py-1 rounded-full text-[11px] font-bold cursor-pointer hover:bg-emerald-100"
              >
                “{search.trim()}”
                <X className="w-3 h-3 ml-0.5" />
              </button>
            )}
            <button
              type="button"
              onClick={resetFilters}
              className="text-[11px] text-rose-600 hover:text-rose-700 font-bold px-2.5 py-1 cursor-pointer"
            >
              Reset all
            </button>
          </div>
        )}

        {/* Product Grid or Loading / Empty State */}
        {isLoading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="bg-white rounded-[1.5rem] overflow-hidden border border-stone-200/70 shadow-xs animate-pulse">
                <div className="bg-stone-200/70 aspect-[4/3] w-full" />
                <div className="p-4 space-y-2.5">
                  <div className="bg-stone-200/70 h-4 rounded-full w-4/5" />
                  <div className="bg-stone-100 h-3 rounded-full w-3/5" />
                  <div className="flex justify-between items-center pt-2 border-t border-stone-100">
                    <div className="bg-stone-200/70 h-4 rounded-full w-1/2" />
                    <div className="bg-stone-200/70 w-10 h-10 rounded-full" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : sortedProducts.length === 0 ? (
          <div className="bg-white rounded-[2rem] p-8 sm:p-12 text-center border border-stone-200/80 shadow-xs max-w-md mx-auto my-6">
            <div className="w-16 h-16 rounded-2xl bg-[#073327] text-[#f3cb6c] flex items-center justify-center mx-auto mb-4 shadow-md">
              <Sprout className="w-8 h-8" />
            </div>

            <h3 className="font-extrabold text-slate-900 text-lg mb-1.5">
              {activeFiltersCount > 0 ? 'No harvests match those filters' : 'Marketplace is Fresh & Ready'}
            </h3>

            <p className="text-xs text-stone-500 max-w-xs mx-auto leading-relaxed mb-5">
              {activeFiltersCount > 0
                ? 'Try widening your budget or region, or ask AgroBot to locate similar produce.'
                : 'Approved farmer produce listings appear here as soon as they go live.'}
            </p>

            <div className="flex flex-col sm:flex-row justify-center gap-2">
              {activeFiltersCount > 0 ? (
                <>
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="bg-[#073327] hover:bg-emerald-800 text-white font-bold text-xs px-5 py-2.5 rounded-full shadow-xs transition-colors cursor-pointer"
                  >
                    Reset All Filters
                  </button>
                  <button
                    type="button"
                    onClick={() => openChatbot('Show cheapest fresh produce')}
                    className="bg-stone-100 hover:bg-stone-200 text-slate-800 font-bold text-xs px-4 py-2.5 rounded-full transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5"
                  >
                    <Bot className="w-3.5 h-3.5 text-emerald-700" />
                    Ask AgroBot
                  </button>
                </>
              ) : user?.role === 'farmer' || user?.role === 'admin' ? (
                <Link
                  to="/farmer"
                  className="inline-flex items-center justify-center gap-1.5 bg-[#073327] hover:bg-emerald-800 text-white font-bold text-xs px-5 py-2.5 rounded-full shadow-xs"
                >
                  <PackagePlus className="w-4 h-4" />
                  <span>Post Harvest as Farmer</span>
                </Link>
              ) : (
                <Link
                  to="/live"
                  className="inline-flex items-center justify-center gap-1.5 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs px-5 py-2.5 rounded-full shadow-xs"
                >
                  <Radio className="w-4 h-4" />
                  <span>Watch Live Farms</span>
                </Link>
              )}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5">
            {sortedProducts.map((prod) => (
              <ProductCard key={prod.id} product={prod} onSelect={setSelectedProduct} />
            ))}
          </div>
        )}
      </section>

      {/* ── TRUST & QUALITY PILLARS (Below-the-fold optimized) ────────── */}
      <section className="below-fold-section max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-14 sm:mt-16">
        <div className="text-center max-w-2xl mx-auto mb-8">
          <span className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#9a7118]">
            The AgroConnect Standard
          </span>
          <h2 className="mt-2 text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Built for trust from{' '}
            <span className="font-display italic font-semibold text-emerald-800">
              farm gate to table.
            </span>
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
          <div className="bg-white rounded-[1.75rem] border border-stone-200/80 p-6 shadow-[0_8px_24px_-16px_rgba(4,31,24,0.12)]">
            <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-800 flex items-center justify-center mb-4">
              <Leaf className="w-5 h-5" />
            </div>
            <h3 className="text-base font-extrabold text-slate-900">Verified Growers Only</h3>
            <p className="mt-1.5 text-xs text-stone-600 leading-relaxed">
              Every listing is reviewed before going live so buyers get authentic produce directly from registered farms — zero middleman markups.
            </p>
          </div>

          <div className="bg-white rounded-[1.75rem] border border-stone-200/80 p-6 shadow-[0_8px_24px_-16px_rgba(4,31,24,0.12)]">
            <div className="w-11 h-11 rounded-2xl bg-[#f8f1dd] text-[#9a7118] flex items-center justify-center mb-4">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h3 className="text-base font-extrabold text-slate-900">Escrow &amp; Instant Splits</h3>
            <p className="mt-1.5 text-xs text-stone-600 leading-relaxed">
              Pay with MTN MoMo, Telecel Cash, AT Money, or card via Paystack. Farmers automatically receive 95% of each confirmed sale.
            </p>
          </div>

          <div className="bg-white rounded-[1.75rem] border border-stone-200/80 p-6 shadow-[0_8px_24px_-16px_rgba(4,31,24,0.12)]">
            <div className="w-11 h-11 rounded-2xl bg-sky-50 text-blue-700 flex items-center justify-center mb-4">
              <Star className="w-5 h-5" />
            </div>
            <h3 className="text-base font-extrabold text-slate-900">Confirmed Dispatch Loop</h3>
            <p className="mt-1.5 text-xs text-stone-600 leading-relaxed">
              Once paid, vetted transporters receive instant app and email offers with direct pickup and drop-off contacts and live GPS routing.
            </p>
          </div>
        </div>
      </section>

      {/* ── PREMIUM FARMER & BUYER CTA BAND ───────────────────────────── */}
      <section className="below-fold-section max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-10 sm:mt-12">
        <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-r from-[#041f18] via-[#073327] to-[#0e4a38] text-white p-7 sm:p-10 lg:p-12 shadow-[0_20px_50px_-24px_rgba(4,31,24,0.45)] flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="absolute right-0 top-0 w-72 h-72 rounded-full bg-[#c9972b]/18 blur-3xl pointer-events-none" />
          <div className="absolute inset-0 hero-surface-pattern opacity-25 pointer-events-none" />
          <div className="relative z-10 max-w-xl">
            <div className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#f3cb6c]">
              Join Ghana&apos;s Modern Agricultural Network
            </div>
            <h2 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight">
              Harvest ready to sell, or stocking your kitchen?
            </h2>
            <p className="mt-2 text-xs sm:text-sm text-emerald-100/80 leading-relaxed">
              Open a free farmer storefront with live video selling, or sign up as a buyer for verified nationwide delivery.
            </p>
          </div>

          <div className="relative z-10 flex flex-wrap items-center gap-3 shrink-0">
            <Link
              to={user?.role === 'farmer' ? '/farmer' : '/register'}
              className="inline-flex items-center gap-2 bg-[#c9972b] hover:bg-[#b8861e] text-[#041f18] font-extrabold text-xs sm:text-sm px-6 py-3.5 rounded-full shadow-md transition-colors"
            >
              <span>{user?.role === 'farmer' ? 'Open Farmer Hub' : 'Start Selling Today'}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <button
              type="button"
              onClick={() => openChatbot('How do I buy or sell on AgroConnect?')}
              className="inline-flex items-center gap-2 bg-white/10 hover:bg-white/20 text-white border border-white/20 font-bold text-xs sm:text-sm px-5 py-3.5 rounded-full backdrop-blur-xs transition-colors cursor-pointer"
            >
              <Bot className="w-4 h-4 text-[#f3cb6c]" />
              <span>Ask AgroBot</span>
            </button>
          </div>
        </div>
      </section>

      {/* ── NATIVE <dialog> REGION PICKER BOTTOM SHEET ────────────────── */}
      <dialog
        ref={regionDialogRef}
        aria-labelledby="region-sheet-title"
        closedby="any"
        onClose={() => setShowRegionSheet(false)}
        className="m-0 mt-auto sm:m-auto w-full sm:max-w-md max-h-[85dvh] rounded-t-3xl sm:rounded-3xl bg-white p-0 shadow-2xl border border-stone-200/80 overflow-hidden"
      >
        <div className="flex flex-col max-h-[85dvh]">
          <div className="pt-2.5 pb-3 px-5 border-b border-stone-100">
            <div className="w-10 h-1 rounded-full bg-stone-200 mx-auto mb-3 sm:hidden" />
            <div className="flex items-center justify-between">
              <h2 id="region-sheet-title" className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <MapPin className="w-4 h-4 text-emerald-700" />
                Choose Delivery Region
              </h2>
              <button
                type="button"
                onClick={() => setShowRegionSheet(false)}
                aria-label="Close region picker"
                className="p-1.5 rounded-full hover:bg-stone-100 text-stone-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="relative mt-3">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
              <input
                type="search"
                value={regionQuery}
                onChange={(e) => setRegionQuery(e.target.value)}
                placeholder="Search region or hub (e.g., Takoradi, Kumasi)..."
                className="w-full pl-8 pr-3 py-2 bg-stone-100 rounded-xl text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
          </div>

          <div className="overflow-y-auto p-3 space-y-1.5 flex-1">
            <button
              type="button"
              onClick={() => {
                setSelectedRegion('All');
                setShowRegionSheet(false);
              }}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-left text-xs font-bold transition-colors cursor-pointer ${
                selectedRegion === 'All'
                  ? 'bg-emerald-50 text-emerald-900 border border-emerald-200'
                  : 'hover:bg-stone-50 text-slate-800'
              }`}
            >
              <div>
                <div>All Ghana (16 Regions)</div>
                <div className="text-[10px] font-medium text-stone-500">Show produce nationwide</div>
              </div>
              {selectedRegion === 'All' && <Check className="w-4 h-4 text-emerald-700" />}
            </button>

            {filteredRegions.map(([rName, info]) => {
              const isSelected = selectedRegion === rName;
              return (
                <button
                  key={rName}
                  type="button"
                  onClick={() => {
                    setSelectedRegion(rName);
                    setShowRegionSheet(false);
                  }}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-left text-xs transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-emerald-50 text-emerald-900 border border-emerald-200 font-bold'
                      : 'hover:bg-stone-50 text-slate-800 font-semibold'
                  }`}
                >
                  <div className="min-w-0 pr-2">
                    <div className="truncate">{rName} Region</div>
                    <div className="text-[10px] font-medium text-stone-500 truncate">
                      {info.capital} • {info.majorHubs.slice(0, 2).join(', ')}
                    </div>
                  </div>
                  {isSelected && <Check className="w-4 h-4 text-emerald-700 shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>
      </dialog>

      {/* ── NATIVE <dialog> FILTER & BUDGET BOTTOM SHEET ──────────────── */}
      <dialog
        ref={filterDialogRef}
        aria-labelledby="filter-sheet-title"
        closedby="any"
        onClose={() => setShowFilterSheet(false)}
        className="m-0 mt-auto sm:m-auto w-full sm:max-w-md max-h-[85dvh] rounded-t-3xl sm:rounded-3xl bg-white p-0 shadow-2xl border border-stone-200/80 overflow-hidden"
      >
        <div className="p-5 space-y-5">
          <div>
            <div className="w-10 h-1 rounded-full bg-stone-200 mx-auto mb-3 sm:hidden" />
            <div className="flex items-center justify-between">
              <h2 id="filter-sheet-title" className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-emerald-700" />
                Filters &amp; Budget
              </h2>
              <button
                type="button"
                onClick={resetFilters}
                className="text-xs font-bold text-rose-600 hover:text-rose-700 inline-flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" /> Reset
              </button>
            </div>
          </div>

          <div className="bg-stone-50 p-4 rounded-2xl border border-stone-200/80">
            <div className="flex justify-between items-center text-xs mb-2">
              <span className="font-bold text-slate-700">Max Unit Budget</span>
              <span className="font-extrabold text-emerald-800 text-sm tabular-nums">
                {maxPrice >= 400 ? 'Any price' : `Up to GH₵ ${maxPrice}`}
              </span>
            </div>
            <input
              type="range"
              min="20"
              max="400"
              step="10"
              value={maxPrice}
              onChange={(e) => setMaxPrice(Number(e.target.value))}
              className="w-full accent-[#073327] cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-stone-400 mt-1 font-mono">
              <span>GH₵ 20</span>
              <span>GH₵ 200</span>
              <span>GH₵ 400+</span>
            </div>
          </div>

          <div>
            <label htmlFor="filter-region-select" className="block text-xs font-bold text-slate-700 mb-1.5">
              Ghana Region
            </label>
            <select
              id="filter-region-select"
              value={selectedRegion}
              onChange={(e) => setSelectedRegion(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-2xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            >
              <option value="All">All 16 Ghana Regions</option>
              {Object.keys(GHANA_REGIONS).map((r) => (
                <option key={r} value={r}>
                  {r} Region
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="text-xs font-bold text-slate-700 mb-2">Sort Listings By</div>
            <div className="grid grid-cols-3 gap-2">
              {SORT_LABELS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setSortBy(opt.value)}
                  className={`py-2 px-2.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                    sortBy === opt.value
                      ? 'bg-[#073327] text-white border-[#073327]'
                      : 'bg-white text-slate-700 border-stone-200 hover:bg-stone-50'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowFilterSheet(false)}
            className="w-full bg-[#073327] hover:bg-emerald-800 text-white font-bold py-3 rounded-2xl text-sm shadow-md transition-colors active:scale-98 cursor-pointer"
          >
            Show {sortedProducts.length} {sortedProducts.length === 1 ? 'Listing' : 'Listings'}
          </button>
        </div>
      </dialog>

      {/* Product Details Modal */}
      <ProductDetailsModal
        product={selectedProduct}
        onClose={() => setSelectedProduct(null)}
      />
    </div>
  );
};

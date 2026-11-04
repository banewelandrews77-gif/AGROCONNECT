'use client';

import React, { useState, useEffect } from 'react';
import { Search, Sparkles, Filter, SlidersHorizontal, RefreshCw, MapPin, Globe2 } from 'lucide-react';
import { Product } from '../types';
import { apiRequest } from '../api';
import { ProductCard } from '../components/ProductCard';
import { ProductDetailsModal } from '../components/ProductDetailsModal';
import { GHANA_REGIONS } from '../utils/ghanaGeo';

const CATEGORIES = [
  'All',
  'Tubers & Roots',
  'Vegetables',
  'Fruits',
  'Grains & Cereals',
  'Spices'
];

export const MarketplacePage: React.FC = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [recommendations, setRecommendations] = useState<Product[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [selectedRegion, setSelectedRegion] = useState('All');
  const [location, setLocation] = useState('');
  const [maxPrice, setMaxPrice] = useState<number>(400);

  const fetchProducts = async () => {
    setIsLoading(true);
    try {
      const queryParams = new URLSearchParams();
      if (search) queryParams.append('search', search);
      if (category !== 'All') queryParams.append('category', category);
      if (selectedRegion !== 'All') {
        queryParams.append('location', selectedRegion);
      } else if (location) {
        queryParams.append('location', location);
      }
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
  }, [category, location, selectedRegion, maxPrice]);

  useEffect(() => {
    fetchRecommendations();
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchProducts();
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-20 md:pb-16">
      {/* Hero Section */}
      <div className="relative bg-emerald-950 text-white overflow-hidden py-12 sm:py-16 px-4 sm:px-6 lg:px-8 border-b border-emerald-900">
        <div className="absolute inset-0 opacity-15 bg-[radial-gradient(#10b981_1px,transparent_1px)] [background-size:16px_16px]"></div>
        <div className="max-w-7xl mx-auto relative z-10">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-900/90 text-emerald-200 text-xs font-semibold mb-4 border border-emerald-700/80 shadow-inner">
            <Sparkles className="w-3.5 h-3.5 text-emerald-300" />
            <span>Takoradi Technical University • Computer Science Department Final Year Project</span>
          </div>

          <h1 className="text-2xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-white max-w-3xl leading-tight sm:leading-tight">
            Direct Farm-to-Buyer Marketplace for Produce Across Ghana
          </h1>
          <p className="mt-3 text-xs sm:text-base text-emerald-100/80 max-w-2xl leading-relaxed">
            Eliminating middlemen by connecting local farmers directly with bulk and retail buyers nationwide across Ghana.
            Powered by Paystack split payouts, OpenStreetMap GPS delivery tracking covering all 16 regions, and AI recommendations.
          </p>

          {/* Quick Stats & Trust Badges */}
          <div className="mt-5 flex flex-wrap items-center gap-2 text-[11px] text-emerald-200">
            <span className="bg-emerald-900/80 border border-emerald-800 px-3 py-1 rounded-full flex items-center gap-1.5 font-bold">
              🇬🇭 Nationwide Ghana Coverage • 16 Regions
            </span>
            <span className="bg-emerald-900/80 border border-emerald-800 px-3 py-1 rounded-full flex items-center gap-1.5">
              🌾 Direct Farm Gate Produce
            </span>
            <span className="bg-emerald-900/80 border border-emerald-800 px-3 py-1 rounded-full flex items-center gap-1.5">
              💳 Automated Paystack Payouts
            </span>
            <span className="bg-emerald-900/80 border border-emerald-800 px-3 py-1 rounded-full flex items-center gap-1.5">
              🚚 OpenStreetMap Live GPS Tracking
            </span>
          </div>

          {/* Search Bar Form */}
          <form onSubmit={handleSearchSubmit} className="mt-6 max-w-2xl flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search plantain, fresh tomatoes, brown rice, yam..."
                className="w-full pl-11 pr-4 py-3 bg-white text-slate-900 rounded-2xl shadow-lg border-0 text-sm focus:outline-emerald-500 font-medium"
              />
            </div>
            <button
              type="submit"
              className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-6 py-3 rounded-2xl text-sm shadow-lg transition-colors flex items-center justify-center gap-1.5"
            >
              <Search className="w-4 h-4 sm:hidden" />
              <span>Search Produce</span>
            </button>
          </form>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-10">
        {/* AI Recommendations Section */}
        {recommendations.length > 0 && (
          <div className="mb-12">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-emerald-100 text-emerald-700">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-slate-900">AI-Curated Recommendations</h2>
                  <p className="text-xs text-slate-500">
                    Ranked by scikit-learn TF-IDF content similarity & popularity scoring
                  </p>
                </div>
              </div>
              <span className="text-[11px] font-semibold bg-emerald-50 text-emerald-700 px-2.5 py-1 rounded-full border border-emerald-200">
                PRD Module 17
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {recommendations.map((prod) => (
                <ProductCard key={`rec-${prod.id}`} product={prod} onSelect={setSelectedProduct} />
              ))}
            </div>
          </div>
        )}

        {/* Categories Bar */}
        <div className="flex items-center justify-between gap-4 overflow-x-auto pb-2 scrollbar-none mb-3">
          <div className="flex gap-2">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => setCategory(cat)}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
                  category === cat
                    ? 'bg-emerald-700 text-white shadow-sm'
                    : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="text-xs text-slate-500 flex items-center gap-1">
              <span>Max Price:</span>
              <span className="font-bold text-slate-800">GH₵ {maxPrice}</span>
            </div>
            <input
              type="range"
              min="20"
              max="400"
              step="10"
              value={maxPrice}
              onChange={(e) => setMaxPrice(Number(e.target.value))}
              className="w-24 accent-emerald-600 cursor-pointer"
            />
          </div>
        </div>

        {/* Ghana Nationwide Region Filter Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none mb-8">
          <span className="text-xs font-bold text-slate-600 flex items-center gap-1 shrink-0 bg-slate-100 px-2.5 py-1.5 rounded-lg border border-slate-200">
            <Globe2 className="w-3.5 h-3.5 text-emerald-600" />
            <span>Region:</span>
          </span>

          <button
            type="button"
            onClick={() => setSelectedRegion('All')}
            className={`text-xs px-3 py-1.5 rounded-xl font-bold transition-all shrink-0 cursor-pointer ${
              selectedRegion === 'All'
                ? 'bg-emerald-900 text-emerald-200 shadow-xs border border-emerald-800'
                : 'bg-white text-slate-600 hover:bg-slate-50 border border-slate-200'
            }`}
          >
            🇬🇭 All 16 Regions
          </button>

          {Object.keys(GHANA_REGIONS).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setSelectedRegion(r)}
              className={`text-xs px-3 py-1.5 rounded-xl font-medium transition-all shrink-0 cursor-pointer ${
                selectedRegion === r
                  ? 'bg-emerald-700 text-white font-bold shadow-xs'
                  : 'bg-white text-slate-600 hover:bg-slate-50 border border-slate-200'
              }`}
            >
              {r}
            </button>
          ))}
        </div>

        {/* Product Grid */}
        <div className="mb-8 flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">
            {category === 'All' ? 'All Farm Listings' : `${category} Listings`} ({products.length})
          </h2>
          <button
            onClick={() => {
              setSearch('');
              setCategory('All');
              setLocation('');
              setMaxPrice(400);
            }}
            className="text-xs text-emerald-700 hover:underline flex items-center gap-1"
          >
            <RefreshCw className="w-3 h-3" /> Reset Filters
          </button>
        </div>

        {isLoading ? (
          <div className="py-20 text-center text-slate-400 text-sm">Loading agricultural produce...</div>
        ) : products.length === 0 ? (
          <div className="bg-white rounded-3xl p-12 text-center border border-slate-200 max-w-lg mx-auto space-y-4 shadow-xs">
            <div className="w-16 h-16 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
              <Sparkles className="w-8 h-8" />
            </div>
            <h3 className="font-bold text-slate-800 text-lg">No agricultural products listed yet</h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
              The marketplace database is fresh and ready. Register as a farmer to publish your fresh farm produce listings, or sign in to your existing account.
            </p>
            <div className="flex justify-center gap-3 pt-2">
              <a
                href="/register"
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs px-5 py-2.5 rounded-xl shadow-xs transition-colors"
              >
                Register as Farmer
              </a>
              <a
                href="/login"
                className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs px-5 py-2.5 rounded-xl transition-colors"
              >
                Sign In
              </a>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {products.map((prod) => (
              <ProductCard key={prod.id} product={prod} onSelect={setSelectedProduct} />
            ))}
          </div>
        )}
      </div>

      <ProductDetailsModal
        product={selectedProduct}
        onClose={() => setSelectedProduct(null)}
      />
    </div>
  );
};


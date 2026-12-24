'use client';

import React from 'react';
import { Star, MapPin, Plus, Check, Store, Lock } from 'lucide-react';
import { Product } from '../types';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';

interface ProductCardProps {
  product: Product;
  onSelect: (product: Product) => void;
  compact?: boolean;
}

const FALLBACK_IMAGE =
  'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=600&q=80';

export const ProductCard: React.FC<ProductCardProps> = ({ product, onSelect, compact = false }) => {
  const { addToCart, canPurchase } = useCart();
  const toast = useToast();
  const [added, setAdded] = React.useState(false);

  const handleAddToCart = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!canPurchase) {
      toast.info('Only Buyer and Admin accounts can purchase products.', 'Purchase Restricted');
      return;
    }
    try {
      await addToCart(product.id, 1);
      setAdded(true);
      toast.success(`Added 1 ${product.unit} of ${product.name} to cart!`);
      setTimeout(() => setAdded(false), 1500);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Could not add to cart';
      toast.error(msg);
    }
  };

  const imageUrl = product.images ? product.images.split(',')[0].trim() : FALLBACK_IMAGE;
  const isOutOfStock = product.availability_status === 'out_of_stock' || product.quantity <= 0;
  const isLowStock = !isOutOfStock && product.quantity <= 5;
  const ratingValue = product.average_rating && product.average_rating > 0 ? product.average_rating.toFixed(1) : '5.0';

  return (
    <article
      onClick={() => onSelect(product)}
      className="group bg-white rounded-[1.35rem] sm:rounded-[1.6rem] border border-stone-200/80 hover:border-emerald-600/35 shadow-[0_2px_10px_-3px_rgba(4,31,24,0.06)] hover:shadow-[0_20px_40px_-18px_rgba(7,51,39,0.22)] transition-all duration-300 overflow-hidden cursor-pointer flex flex-col justify-between motion-safe:hover:-translate-y-0.5 active:scale-[0.985]"
    >
      <div>
        {/* Product Image */}
        <div className={`relative ${compact ? 'aspect-[5/4]' : 'aspect-[4/3]'} overflow-hidden bg-stone-100`}>
          <img
            src={imageUrl}
            alt={product.name}
            loading="lazy"
            className="w-full h-full object-cover block motion-safe:group-hover:scale-105 transition-transform duration-500 ease-out"
            onError={(e) => {
              (e.target as HTMLImageElement).src = FALLBACK_IMAGE;
            }}
          />

          {/* Subtle bottom gradient for badge legibility */}
          <div className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#041f18]/45 via-[#041f18]/10 to-transparent pointer-events-none" />

          {/* Top Left Category Pill */}
          <div className="absolute top-2.5 left-2.5">
            <span className="inline-flex items-center bg-white/92 backdrop-blur-md text-emerald-950 text-[10px] sm:text-[11px] font-bold px-2.5 py-1 rounded-full shadow-[0_2px_8px_rgba(0,0,0,0.08)] border border-white/60">
              {product.category}
            </span>
          </div>

          {/* Top Right Rating Pill */}
          <div className="absolute top-2.5 right-2.5">
            <span className="inline-flex items-center gap-1 bg-[#041f18]/75 backdrop-blur-md text-white text-[10px] sm:text-[11px] font-bold px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full border border-white/15">
              <Star className="w-3 h-3 text-[#f0c059] fill-[#f0c059]" />
              <span className="tabular-nums">{ratingValue}</span>
            </span>
          </div>

          {/* Low Stock Tag */}
          {isLowStock && (
            <div className="absolute bottom-2.5 left-2.5">
              <span className="bg-[#c9972b] text-white text-[10px] font-bold px-2.5 py-0.5 rounded-full shadow-xs">
                Only {product.quantity} left
              </span>
            </div>
          )}

          {isOutOfStock && (
            <div className="absolute inset-0 bg-[#041f18]/60 backdrop-blur-xs flex items-center justify-center">
              <span className="bg-rose-600 text-white text-xs font-bold px-3.5 py-1.5 rounded-full shadow-sm">
                Out of Stock
              </span>
            </div>
          )}
        </div>

        {/* Content */}
        <div className="p-3.5 sm:p-4 pb-2">
          <h3 className="font-bold text-slate-900 text-sm sm:text-[15.5px] leading-snug tracking-[-0.01em] group-hover:text-emerald-800 transition-colors line-clamp-1">
            {product.name}
          </h3>

          <div className="flex items-center gap-1.5 text-stone-500 text-[11px] mt-1.5">
            <MapPin className="w-3 h-3 text-emerald-700 shrink-0" />
            <span className="truncate font-medium">{product.location}</span>
          </div>

          {product.farmer_name && (
            <div className="flex items-center gap-1.5 text-stone-400 text-[11px] mt-0.5">
              <Store className="w-3 h-3 shrink-0" />
              <span className="truncate">{product.farmer_name}</span>
            </div>
          )}
        </div>
      </div>

      {/* Footer: Price & Tap-Friendly Add Button */}
      <div className="px-3.5 pb-3.5 sm:px-4 sm:pb-4 pt-2.5 mt-1 border-t border-stone-100 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[10px] text-stone-400 font-semibold uppercase tracking-wider leading-none mb-1">
            per {product.unit}
          </div>
          <div className="text-[15px] sm:text-[17px] font-extrabold text-emerald-950 leading-tight truncate tabular-nums">
            GH₵ {product.price_ghs.toFixed(2)}
          </div>
        </div>

        <button
          type="button"
          onClick={handleAddToCart}
          disabled={isOutOfStock || !canPurchase}
          aria-label={canPurchase ? `Add ${product.name} to cart` : 'Purchasing restricted to Buyer and Admin accounts'}
          className={`w-10 h-10 sm:w-10 sm:h-10 rounded-full transition-all duration-200 flex items-center justify-center shrink-0 ${
            !canPurchase || isOutOfStock
              ? 'bg-stone-100 text-stone-400 cursor-not-allowed'
              : added
              ? 'bg-emerald-700 text-white shadow-md shadow-emerald-900/20 cursor-pointer active:scale-90'
              : 'bg-[#073327] text-white hover:bg-emerald-700 shadow-[0_4px_12px_-3px_rgba(7,51,39,0.38)] cursor-pointer active:scale-90'
          }`}
          title={canPurchase ? 'Add to Cart' : 'Only Buyer & Admin accounts can buy'}
        >
          {!canPurchase ? (
            <Lock className="w-3.5 h-3.5" />
          ) : added ? (
            <Check className="w-4 h-4 stroke-[2.5]" />
          ) : (
            <Plus className="w-4 h-4 stroke-[2.5]" />
          )}
        </button>
      </div>
    </article>
  );
};

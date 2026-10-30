'use client';

import React from 'react';
import { Star, MapPin, Plus, Check } from 'lucide-react';
import { Product } from '../types';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';

interface ProductCardProps {
  product: Product;
  onSelect: (product: Product) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product, onSelect }) => {
  const { addToCart } = useCart();
  const toast = useToast();
  const [added, setAdded] = React.useState(false);

  const handleAddToCart = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await addToCart(product.id, 1);
      setAdded(true);
      toast.success(`Added 1 ${product.unit} of ${product.name} to cart!`);
      setTimeout(() => setAdded(false), 1500);
    } catch (err: any) {
      toast.error(err.message || 'Could not add to cart');
    }
  };

  const imageUrl = product.images
    ? product.images.split(',')[0]
    : 'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=600&q=80';

  const isOutOfStock = product.availability_status === 'out_of_stock' || product.quantity <= 0;

  return (
    <div
      onClick={() => onSelect(product)}
      className="group bg-white rounded-2xl border border-slate-200/80 hover:border-emerald-500/50 shadow-xs hover:shadow-md transition-all duration-200 overflow-hidden cursor-pointer flex flex-col justify-between"
    >
      <div>
        {/* Product Image */}
        <div className="relative aspect-4/3 overflow-hidden bg-slate-100">
          <img
            src={imageUrl}
            alt={product.name}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            onError={(e) => {
              (e.target as HTMLImageElement).src =
                'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=600&q=80';
            }}
          />
          <div className="absolute top-2.5 left-2.5">
            <span className="bg-white/95 backdrop-blur-xs text-emerald-800 text-[11px] font-semibold px-2.5 py-1 rounded-full shadow-xs">
              {product.category}
            </span>
          </div>
          {isOutOfStock && (
            <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center">
              <span className="bg-rose-600 text-white text-xs font-bold px-3 py-1 rounded-full">
                Out of Stock
              </span>
            </div>
          )}
        </div>

        {/* Content */}
        <div className="p-4">
          <div className="flex items-center gap-1 text-amber-500 text-xs mb-1">
            <Star className="w-3.5 h-3.5 fill-current" />
            <span className="font-semibold">{product.average_rating || '5.0'}</span>
            <span className="text-slate-400">({product.review_count || 1})</span>
          </div>

          <h3 className="font-bold text-slate-900 text-base group-hover:text-emerald-700 transition-colors line-clamp-1">
            {product.name}
          </h3>

          <div className="flex items-center gap-1 text-slate-500 text-xs mt-1">
            <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
            <span className="truncate">{product.location}</span>
          </div>

          <p className="text-xs text-slate-500 mt-2 line-clamp-2 leading-relaxed">
            {product.description}
          </p>
        </div>
      </div>

      {/* Footer / Price & Add */}
      <div className="p-4 pt-0 border-t border-slate-100 flex items-center justify-between mt-2">
        <div>
          <div className="text-[10px] text-slate-400 uppercase tracking-wider font-medium">Price</div>
          <div className="text-lg font-extrabold text-emerald-700 leading-tight">
            GH₵ {product.price_ghs.toFixed(2)}
            <span className="text-xs font-normal text-slate-500"> /{product.unit}</span>
          </div>
        </div>

        <button
          onClick={handleAddToCart}
          disabled={isOutOfStock}
          className={`p-2.5 rounded-xl transition-all shadow-xs flex items-center justify-center ${
            isOutOfStock
              ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
              : added
              ? 'bg-emerald-600 text-white'
              : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-600 hover:text-white'
          }`}
          title="Add to Cart"
        >
          {added ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );
};


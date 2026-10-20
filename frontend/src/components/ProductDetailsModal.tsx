import React, { useState, useEffect } from 'react';
import { X, Star, MapPin, Phone, MessageSquare, Plus, Minus, ShoppingBag, ShieldCheck } from 'lucide-react';
import { Product, Review } from '../types';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../api';
import { useNavigate } from 'react-router-dom';

interface ProductDetailsModalProps {
  product: Product | null;
  onClose: () => void;
}

export const ProductDetailsModal: React.FC<ProductDetailsModalProps> = ({ product, onClose }) => {
  const { addToCart } = useCart();
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [quantity, setQuantity] = useState(1);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [isLoadingReviews, setIsLoadingReviews] = useState(false);

  useEffect(() => {
    if (product) {
      setQuantity(1);
      setIsLoadingReviews(true);
      apiRequest<Review[]>(`/products/${product.id}/reviews`)
        .then(setReviews)
        .catch(console.error)
        .finally(() => setIsLoadingReviews(false));
    }
  }, [product]);

  if (!product) return null;

  const imageUrl = product.images
    ? product.images.split(',')[0]
    : 'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=600&q=80';

  const handleAddToCart = async () => {
    try {
      await addToCart(product.id, quantity);
      toast.success(`Added ${quantity} ${product.unit}${quantity > 1 ? 's' : ''} of ${product.name} to cart!`);
      onClose();
    } catch (err: any) {
      toast.error(err.message || 'Failed to add to cart');
    }
  };

  const handleStartChat = async () => {
    if (!user) {
      toast.warning('Please sign in to message this farmer.', 'Authentication Required');
      return;
    }
    try {
      await apiRequest('/conversations', {
        method: 'POST',
        body: JSON.stringify({ farmer_id: product.farmer_id })
      });
      onClose();
      navigate('/messages');
    } catch (error) {
      console.error(error);
      navigate('/messages');
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-2xl w-full overflow-hidden shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="relative">
          <img
            src={imageUrl}
            alt={product.name}
            className="w-full h-64 sm:h-72 object-cover"
          />
          <button
            onClick={onClose}
            className="absolute top-4 right-4 bg-white/80 hover:bg-white text-slate-700 p-2 rounded-full shadow-md backdrop-blur-xs transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="absolute bottom-4 left-4 flex gap-2">
            <span className="bg-emerald-600 text-white text-xs font-semibold px-3 py-1 rounded-full shadow-md">
              {product.category}
            </span>
            <span className="bg-white text-slate-800 text-xs font-semibold px-3 py-1 rounded-full shadow-md flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-emerald-600" />
              {product.location}
            </span>
          </div>
        </div>

        {/* Details Body */}
        <div className="p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-2xl font-bold text-slate-900">{product.name}</h2>
              <p className="text-xs text-slate-500 mt-1">
                Sold by <span className="font-semibold text-emerald-700">{product.farmer_name || 'Western Region Farm'}</span>
              </p>
            </div>
            <div className="text-left sm:text-right">
              <div className="text-xs text-slate-400 uppercase font-medium">Unit Price</div>
              <div className="text-2xl font-extrabold text-emerald-700">
                GH₵ {product.price_ghs.toFixed(2)}
                <span className="text-xs font-normal text-slate-500"> /{product.unit}</span>
              </div>
            </div>
          </div>

          {/* Description */}
          <div className="py-4 border-b border-slate-100">
            <h4 className="text-xs font-bold uppercase text-slate-400 tracking-wider mb-1.5">Description</h4>
            <p className="text-sm text-slate-600 leading-relaxed">{product.description}</p>
            
            <div className="mt-3 flex items-center gap-4 text-xs text-slate-500">
              <div>
                Available Stock: <span className="font-bold text-slate-800">{product.quantity} {product.unit}s</span>
              </div>
              <div className="flex items-center gap-1 text-emerald-600 font-medium">
                <ShieldCheck className="w-4 h-4" /> Fresh Farm Guaranteed
              </div>
            </div>
          </div>

          {/* Farmer Contact & Messaging */}
          <div className="py-4 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold text-sm">
                {(product.farmer_name || 'F')[0]}
              </div>
              <div>
                <div className="text-sm font-semibold text-slate-900">{product.farmer_name || 'Local Farmer'}</div>
                <div className="text-xs text-slate-500 flex items-center gap-1">
                  <Phone className="w-3 h-3 text-slate-400" /> {product.farmer_phone || 'Contact via message'}
                </div>
              </div>
            </div>

            <button
              onClick={handleStartChat}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-emerald-600 text-emerald-700 text-xs font-semibold hover:bg-emerald-50 transition-colors"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              Chat Farmer
            </button>
          </div>

          {/* Reviews Section */}
          <div className="py-4">
            <h4 className="text-xs font-bold uppercase text-slate-400 tracking-wider mb-2 flex items-center justify-between">
              <span>Verified Buyer Reviews ({reviews.length})</span>
              <span className="text-amber-500 font-semibold flex items-center gap-1 normal-case">
                <Star className="w-3.5 h-3.5 fill-current" /> {product.average_rating || 5.0} / 5
              </span>
            </h4>

            {isLoadingReviews ? (
              <div className="text-xs text-slate-400 py-2">Loading reviews...</div>
            ) : reviews.length === 0 ? (
              <div className="text-xs text-slate-400 italic py-2">No reviews yet for this listing. Be the first to order and review!</div>
            ) : (
              <div className="space-y-3 max-h-40 overflow-y-auto pr-1">
                {reviews.map((rev) => (
                  <div key={rev.id} className="bg-slate-50 p-3 rounded-xl border border-slate-100 text-xs">
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-semibold text-slate-800">{rev.buyer_name || 'Verified Customer'}</span>
                      <div className="flex text-amber-500">
                        {Array.from({ length: rev.rating }).map((_, i) => (
                          <Star key={i} className="w-3 h-3 fill-current" />
                        ))}
                      </div>
                    </div>
                    <p className="text-slate-600 italic">"{rev.comment}"</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Action Row */}
          <div className="pt-2 flex items-center justify-between gap-4">
            {/* Quantity Controls */}
            <div className="flex items-center border border-slate-200 rounded-xl p-1 bg-slate-50">
              <button
                onClick={() => setQuantity(Math.max(1, quantity - 1))}
                className="p-1.5 rounded-lg hover:bg-white text-slate-600 transition-colors"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="px-3 text-sm font-bold text-slate-800">{quantity}</span>
              <button
                onClick={() => setQuantity(Math.min(product.quantity, quantity + 1))}
                className="p-1.5 rounded-lg hover:bg-white text-slate-600 transition-colors"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            {/* Total and Add to Cart */}
            <button
              onClick={handleAddToCart}
              disabled={product.availability_status === 'out_of_stock' || product.quantity <= 0}
              className="flex-1 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white font-semibold py-3 px-6 rounded-xl shadow-md flex items-center justify-center gap-2 transition-colors text-sm"
            >
              <ShoppingBag className="w-4 h-4" />
              Add to Cart • GH₵ {(product.price_ghs * quantity).toFixed(2)}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

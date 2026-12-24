'use client';

import React, { useState, useEffect } from 'react';
import { Layers, Star, Truck, CheckCircle2, AlertCircle, Clock, ShoppingBag } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../api';
import { Order, OrderItem } from '../types';
import { useNavigate } from '../components/NavigationAdapter';

export const OrdersPage: React.FC = () => {
  const { user } = useAuth();
  const { clearCart } = useCart();
  const toast = useToast();
  const navigate = useNavigate();
  const [orders, setOrders] = useState<Order[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Review Modal State
  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [selectedOrderItem, setSelectedOrderItem] = useState<{ item: OrderItem; orderId: number } | null>(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);

  const fetchOrders = async () => {
    if (!user) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    try {
      const data = await apiRequest<Order[]>('/orders');
      setOrders(data);
    } catch (err: any) {
      if (!err?.message?.includes('authenticated')) {
        console.error('Failed to fetch orders:', err);
      }
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (user) {
      fetchOrders();
    } else {
      setIsLoading(false);
      setOrders([]);
    }
  }, [user]);

  // Auto-verify Paystack payment when redirected back to /orders?reference=...
  useEffect(() => {
    if (!user || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const ref = params.get('reference') || params.get('trxref');
    if (!ref) return;

    const verifyRedirect = async () => {
      try {
        const verifyResult = await apiRequest<any>(`/payments/verify?reference=${encodeURIComponent(ref)}`, {
          method: 'POST'
        });
        if (verifyResult.status === 'SUCCESSFUL') {
          await clearCart().catch(() => {});
          toast.success('Paystack payment confirmed! Your order is scheduled for dispatch.', 'Payment Verified');
          fetchOrders();
        } else {
          toast.error(verifyResult.message || 'Payment verification unsuccessful');
        }
      } catch (err: any) {
        toast.error(err.message || 'Payment verification failed');
      } finally {
        const cleanUrl = window.location.pathname;
        window.history.replaceState({}, '', cleanUrl);
      }
    };

    verifyRedirect();
  }, [user]);

  const handleOpenReview = (item: OrderItem, orderId: number) => {
    setSelectedOrderItem({ item, orderId });
    setRating(5);
    setComment('');
    setReviewModalOpen(true);
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrderItem) return;
    setIsSubmittingReview(true);

    try {
      await apiRequest('/reviews', {
        method: 'POST',
        body: JSON.stringify({
          product_id: selectedOrderItem.item.product_id,
          order_id: selectedOrderItem.orderId,
          rating,
          comment
        })
      });
      toast.success('Thank you! Your verified purchase review has been published.', 'Review Submitted');
      setReviewModalOpen(false);
    } catch (err: any) {
      toast.error(err.message || 'Failed to submit review');
    } finally {
      setIsSubmittingReview(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header */}
        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/80 shadow-xs flex justify-between items-center">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 text-xs font-semibold mb-2 border border-emerald-200">
              <Layers className="w-3.5 h-3.5 text-emerald-600" />
              Order Management • PRD Section 10 & 15
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">Your Order History</h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Track delivery dispatch milestones and leave verified ratings for purchased produce.
            </p>
          </div>
        </div>

        {/* Orders List */}
        {!user ? (
          <div className="bg-white rounded-3xl p-10 text-center border border-slate-200 max-w-md mx-auto space-y-4">
            <ShoppingBag className="w-12 h-12 text-emerald-600 mx-auto" />
            <h3 className="font-bold text-slate-900 text-base">Sign In to View Orders</h3>
            <p className="text-xs text-slate-500">
              Please log in to track your order deliveries and submit produce reviews.
            </p>
            <div className="pt-2 flex gap-3 justify-center">
              <button
                onClick={() => navigate('/login')}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs"
              >
                Sign In
              </button>
            </div>
          </div>
        ) : isLoading ? (
          <div className="py-20 text-center text-slate-400 text-sm">Loading your orders...</div>
        ) : orders.length === 0 ? (
          <div className="bg-white rounded-3xl p-12 text-center border border-slate-200 max-w-md mx-auto space-y-3">
            <ShoppingBag className="w-12 h-12 text-slate-300 mx-auto" />
            <h3 className="font-bold text-slate-800 text-base">No orders placed yet</h3>
            <p className="text-xs text-slate-500">
              Browse our fresh farm catalog and place your first order directly from Western Region farmers.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {orders.map((order) => (
              <div
                key={order.id}
                className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden"
              >
                {/* Order Top Bar */}
                <div className="p-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 bg-slate-50/50">
                  <div>
                    <span className="font-mono text-xs font-bold text-slate-900">
                      Order #{order.order_number}
                    </span>
                    <span className="text-[11px] text-slate-400 ml-2">
                      {new Date(order.created_at).toLocaleDateString()}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`text-[10px] font-bold px-2.5 py-1 rounded-full ${
                        order.payment_status === 'SUCCESSFUL'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      Payment: {order.payment_status}
                    </span>

                    <span
                      className={`text-[10px] font-bold px-2.5 py-1 rounded-full ${
                        order.order_status === 'DELIVERED'
                          ? 'bg-emerald-100 text-emerald-800'
                          : order.order_status === 'OUT_FOR_DELIVERY'
                          ? 'bg-purple-100 text-purple-800 animate-pulse'
                          : order.order_status === 'PROCESSING' || order.order_status === 'READY_FOR_DELIVERY'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-blue-100 text-blue-800'
                      }`}
                    >
                      {order.order_status === 'CONFIRMED'
                        ? 'Order Accepted'
                        : order.order_status === 'PROCESSING'
                        ? 'Packing at Farm'
                        : order.order_status === 'READY_FOR_DELIVERY'
                        ? 'Ready for Dispatch'
                        : order.order_status === 'OUT_FOR_DELIVERY'
                        ? 'Courier En Route'
                        : order.order_status === 'DELIVERED'
                        ? 'Delivered'
                        : order.order_status}
                    </span>

                    <button
                      onClick={() => navigate('/deliveries')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs transition-colors"
                    >
                      <Truck className="w-3.5 h-3.5" />
                      Live Map Track
                    </button>
                  </div>
                </div>

                {/* Items */}
                <div className="p-5 divide-y divide-slate-100">
                  {order.items.map((item) => (
                    <div key={item.id} className="py-3 first:pt-0 last:pb-0 flex justify-between items-center">
                      <div>
                        <h4 className="text-xs font-bold text-slate-900">{item.product_name || 'Produce Item'}</h4>
                        <p className="text-[11px] text-slate-500">
                          Qty: {item.quantity} • GH₵ {item.unit_price_ghs.toFixed(2)} each
                        </p>
                      </div>

                      <div className="flex items-center gap-4">
                        <span className="text-xs font-bold text-emerald-700">
                          GH₵ {item.subtotal_ghs.toFixed(2)}
                        </span>

                        {/* Leave Verified Review Button (PRD Section 15) */}
                        <button
                          onClick={() => handleOpenReview(item, order.id)}
                          className="px-2.5 py-1 text-xs font-semibold rounded-lg border border-amber-300 text-amber-700 hover:bg-amber-50 flex items-center gap-1 transition-colors"
                        >
                          <Star className="w-3 h-3 fill-current" />
                          Review
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Order Footer */}
                <div className="p-4 bg-slate-50 border-t border-slate-100 flex justify-between items-center text-xs">
                  <div className="text-slate-500">
                    Delivery To: <span className="text-slate-800 font-medium">{order.delivery_address}, {order.delivery_city}</span>
                  </div>
                  <div className="text-sm font-extrabold text-slate-900">
                    Total: <span className="text-emerald-700">GH₵ {order.total_amount_ghs.toFixed(2)}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Verified Review Modal (PRD Section 15) */}
      {reviewModalOpen && selectedOrderItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100">
            <h3 className="text-lg font-bold text-slate-900 mb-1">Write Verified Review</h3>
            <p className="text-xs text-slate-500 mb-4">
              Share your feedback for <span className="font-semibold text-slate-800">{selectedOrderItem.item.product_name}</span>.
            </p>

            <form onSubmit={handleSubmitReview} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold mb-1">Rating</label>
                <div className="flex gap-2">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setRating(s)}
                      className={`p-2 rounded-xl border flex items-center gap-1 ${
                        rating >= s
                          ? 'border-amber-400 bg-amber-50 text-amber-600 font-bold'
                          : 'border-slate-200 text-slate-400'
                      }`}
                    >
                      <Star className="w-4 h-4 fill-current" /> {s}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1">Comment</label>
                <textarea
                  rows={3}
                  required
                  placeholder="Produce freshness, flavor, delivery quality..."
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-emerald-600"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setReviewModalOpen(false)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingReview}
                  className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                >
                  Submit Verified Review
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

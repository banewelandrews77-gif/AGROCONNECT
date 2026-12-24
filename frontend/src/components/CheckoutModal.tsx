'use client';

import React, { useState } from 'react';
import { X, ShieldCheck, CheckCircle2, AlertCircle, CreditCard, ExternalLink, Loader2 } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../api';
import { useNavigate } from './NavigationAdapter';
import { GHANA_REGIONS } from '../utils/ghanaGeo';

interface CheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const CheckoutModal: React.FC<CheckoutModalProps> = ({ isOpen, onClose }) => {
  const { items, totalGhs, totalPesewas, clearCart, canPurchase } = useCart();
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [address, setAddress] = useState(user?.location || 'House 22, Market Circle');
  const [city, setCity] = useState('Takoradi');
  const [region, setRegion] = useState('Western');
  const [phone, setPhone] = useState(user?.phone_number || '0241000005');
  const [notes, setNotes] = useState('');

  const [step, setStep] = useState<'details' | 'payment_review' | 'success'>('details');
  const [loading, setLoading] = useState(false);
  const [createdOrder, setCreatedOrder] = useState<any>(null);
  const [paymentInit, setPaymentInit] = useState<any>(null);
  const [errorMsg, setErrorMsg] = useState('');

  if (!isOpen) return null;

  // Step 1: Create Order & derive splits
  const handleProceedToPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (user && !canPurchase) {
      setErrorMsg('Only Buyer and Admin accounts are permitted to purchase products.');
      return;
    }
    setLoading(true);
    setErrorMsg('');

    try {
      // 1. Create order
      const order = await apiRequest<any>('/orders', {
        method: 'POST',
        body: JSON.stringify({
          delivery_address: address,
          delivery_city: `${city.trim()}, ${region} Region`,
          contact_phone: phone,
          notes
        })
      });
      setCreatedOrder(order);

      // 2. Initialize Paystack payment
      const callbackOrigin = typeof window !== 'undefined' ? window.location.origin : '';
      const initResult = await apiRequest<any>('/payments/initialize', {
        method: 'POST',
        body: JSON.stringify({
          order_id: order.id,
          callback_url: callbackOrigin + '/orders'
        })
      });
      setPaymentInit(initResult);

      setStep('payment_review');
    } catch (err: any) {
      setErrorMsg(err.message || 'Error initializing checkout');
    } finally {
      setLoading(false);
    }
  };

  // Step 2: Confirm Payment (Simulated verification or Paystack redirect)
  const handleVerifyAndConfirmPayment = async () => {
    if (!paymentInit) return;
    setLoading(true);
    setErrorMsg('');

    try {
      // Call server-side verification endpoint (PRD FR-PAY-02 & Section 11.5)
      const verifyResult = await apiRequest<any>(`/payments/verify?reference=${paymentInit.reference}`, {
        method: 'POST'
      });

      if (verifyResult.status === 'SUCCESSFUL') {
        await clearCart();
        toast.success('Payment verified! Your order has been placed and assigned for dispatch.', 'Order Confirmed');
        setStep('success');
      } else {
        setErrorMsg('Payment verification failed. Please try again.');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Payment verification failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-xl w-full overflow-hidden shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="px-6 py-4 bg-emerald-800 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-emerald-300" />
            <h3 className="font-bold text-base">Paystack Checkout & Settlement</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-full hover:bg-emerald-700 text-emerald-200 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6">
          {errorMsg && (
            <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {step === 'details' && (
            <form onSubmit={handleProceedToPayment} className="space-y-4">
              <div>
                <h4 className="text-sm font-bold text-slate-800 mb-1">Delivery Destination</h4>
                <p className="text-xs text-slate-500 mb-3">Where should the farmer delivery agent deliver your produce?</p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Street Address / Landmark</label>
                <input
                  type="text"
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="e.g. House 44, New Takoradi Road"
                  className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 focus:outline-emerald-600 focus:border-emerald-600"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Region (Ghana)</label>
                  <select
                    value={region}
                    onChange={(e) => setRegion(e.target.value)}
                    className="w-full px-3 py-2.5 text-xs rounded-xl border border-slate-200 bg-white focus:outline-emerald-600 focus:border-emerald-600 cursor-pointer"
                  >
                    {Object.keys(GHANA_REGIONS).map((r) => (
                      <option key={r} value={r}>
                        {r} Region
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">City / Town</label>
                  <input
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="e.g. Accra, Kumasi, Takoradi"
                    className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 focus:outline-emerald-600 focus:border-emerald-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Contact Phone</label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0241000000"
                    className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 focus:outline-emerald-600 focus:border-emerald-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Special Delivery Notes (Optional)</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Call when arriving at junction"
                  className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 focus:outline-emerald-600 focus:border-emerald-600"
                />
              </div>

              {/* Order total */}
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 flex items-center justify-between">
                <div>
                  <div className="text-xs text-slate-500">Total ({items.length} items)</div>
                  <div className="text-xl font-extrabold text-emerald-800">GH₵ {totalGhs.toFixed(2)}</div>
                  <div className="text-[10px] text-slate-400 font-mono">({totalPesewas} pesewas minor currency)</div>
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold py-2.5 px-5 rounded-xl shadow-md text-xs flex items-center gap-2 transition-colors disabled:bg-slate-300"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Continue to Paystack'}
                </button>
              </div>
            </form>
          )}

          {step === 'payment_review' && paymentInit && (
            <div className="space-y-4">
              <div className="bg-emerald-50 border border-emerald-200 p-3.5 rounded-2xl text-xs text-emerald-900">
                <div className="font-bold flex items-center gap-1.5 text-emerald-800 mb-1">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  Paystack Split Settlement Derived
                </div>
                <p className="text-[11px] text-emerald-700">
                  Transactions are secured via server-side verification with automatic farmer payout splits and a 5% platform commission.
                </p>
              </div>

              {/* Splits Breakdown */}
              <div>
                <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                  Participating Farmer Subaccount Allocations
                </h4>
                <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                  {paymentInit.splits.map((s: any, idx: number) => (
                    <div key={idx} className="p-3 rounded-xl border border-slate-200 bg-white text-xs flex justify-between items-center">
                      <div>
                        <div className="font-semibold text-slate-800">Farmer Subaccount</div>
                        <div className="text-[11px] font-mono text-slate-400">{s.subaccount_code}</div>
                      </div>
                      <div className="text-right">
                        <div className="font-bold text-emerald-700">Farmer: GH₵ {s.farmer_share_ghs.toFixed(2)}</div>
                        <div className="text-[10px] text-slate-400">Platform (5%): GH₵ {s.platform_fee_ghs.toFixed(2)}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Total Card & Paystack Action */}
              {(() => {
                const isLiveGateway = Boolean(
                  paymentInit.authorization_url && !paymentInit.authorization_url.includes('paystack_ref=')
                );
                return (
                  <div className="space-y-3">
                    <div className="p-4 bg-slate-900 text-white rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="text-xs text-slate-400">Paystack Transaction Reference</div>
                        <div className="font-mono text-xs text-emerald-400 font-semibold">{paymentInit.reference}</div>
                        <div className="text-base font-extrabold mt-1">Total: GH₵ {paymentInit.amount_ghs.toFixed(2)}</div>
                      </div>

                      {isLiveGateway ? (
                        <button
                          type="button"
                          onClick={() => {
                            window.location.href = paymentInit.authorization_url;
                          }}
                          className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold py-3 px-5 rounded-xl shadow-md text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
                        >
                          <span>Pay Now on Paystack (MoMo / Card)</span>
                          <ExternalLink className="w-4 h-4" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={handleVerifyAndConfirmPayment}
                          disabled={loading}
                          className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold py-2.5 px-5 rounded-xl shadow-md text-xs flex items-center justify-center gap-2 transition-colors disabled:bg-slate-700 cursor-pointer"
                        >
                          {loading ? (
                            <Loader2 className="w-4 h-4 animate-spin text-slate-950" />
                          ) : (
                            'Confirm Sandbox Payment'
                          )}
                        </button>
                      )}
                    </div>

                    {isLiveGateway && (
                      <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <a
                          href={paymentInit.authorization_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-emerald-700 font-bold hover:underline inline-flex items-center gap-1"
                        >
                          <span>Open Paystack in new tab</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                        <button
                          type="button"
                          onClick={handleVerifyAndConfirmPayment}
                          disabled={loading}
                          className="px-3.5 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 font-bold transition-colors disabled:opacity-50 cursor-pointer"
                        >
                          {loading ? 'Verifying...' : 'Already Paid? Verify Payment'}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          )}

          {step === 'success' && (
            <div className="text-center py-6 space-y-4">
              <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-10 h-10" />
              </div>

              <div>
                <h3 className="text-xl font-bold text-slate-900">Payment & Order Confirmed!</h3>
                <p className="text-xs text-slate-500 mt-1">
                  Order <span className="font-mono font-semibold text-slate-800">{createdOrder?.order_number}</span> has been paid and dispatched for delivery.
                </p>
              </div>

              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 text-left text-xs space-y-2">
                <div className="flex justify-between">
                  <span className="text-slate-500">Payment Status:</span>
                  <span className="font-bold text-emerald-700">SUCCESSFUL (Verified)</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Order Status:</span>
                  <span className="font-bold text-emerald-700">CONFIRMED</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Delivery Address:</span>
                  <span className="font-medium text-slate-800">{address}, {city}</span>
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  onClick={() => {
                    onClose();
                    navigate('/orders');
                  }}
                  className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold py-2.5 rounded-xl text-xs transition-colors"
                >
                  View My Orders
                </button>
                <button
                  onClick={() => {
                    onClose();
                    navigate('/');
                  }}
                  className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold py-2.5 rounded-xl text-xs transition-colors"
                >
                  Continue Shopping
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

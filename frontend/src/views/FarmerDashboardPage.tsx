'use client';

import React, { useState, useEffect } from 'react';
import {
  Sprout,
  Plus,
  Package,
  Layers,
  CreditCard,
  Edit2,
  Trash2,
  CheckCircle2,
  AlertCircle,
  TrendingUp,
  Building,
  RefreshCw,
  Camera,
  UploadCloud,
  ImageIcon,
  X,
  MapPin,
  Clock,
  ChevronRight,
  ShieldCheck,
  Check,
  Truck,
  Radio
} from 'lucide-react';
import { Link } from '../components/NavigationAdapter';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiRequest, uploadProductImage } from '../api';
import { Product, Order, Farmer, FarmerPaymentAccount } from '../types';
import { GHANA_REGIONS_LIST } from '../utils/ghanaGeo';

export const FarmerDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const toast = useToast();
  const [farmer, setFarmer] = useState<Farmer | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [settlements, setSettlements] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<'products' | 'orders' | 'payouts'>('products');
  const [isLoading, setIsLoading] = useState(true);

  // Add / Edit Product Form State
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingProductId, setEditingProductId] = useState<number | null>(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Vegetables');
  const [description, setDescription] = useState('');
  const [priceGhs, setPriceGhs] = useState('');
  const [unit, setUnit] = useState('crate');
  const [quantity, setQuantity] = useState('');
  const [farmRegion, setFarmRegion] = useState(user?.region || 'Western');
  const [location, setLocation] = useState(user?.location || 'Takoradi');
  const [image, setImage] = useState('');
  const [imagePreview, setImagePreview] = useState('');
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Bank Account Update State
  const [showBankModal, setShowBankModal] = useState(false);
  const [bankName, setBankName] = useState('GCB Bank');
  const [accountNumber, setAccountNumber] = useState('');
  const [businessName, setBusinessName] = useState('');

  const isFarmerOrAdmin = Boolean(user && (user.role === 'farmer' || user.role === 'admin'));

  const fetchData = async () => {
    if (!isFarmerOrAdmin) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    try {
      // 1. Get farmer profile
      const f = await apiRequest<Farmer>('/farmers/me');
      setFarmer(f);

      // 2. Get farmer products
      const p = await apiRequest<Product[]>(`/products?farmer_id=${f.id}&availability=all&approval_status=all`);
      setProducts(Array.isArray(p) ? p : []);

      // 3. Get farmer orders
      const o = await apiRequest<Order[]>('/orders');
      setOrders(o);

      // 4. Get settlements
      const s = await apiRequest<any[]>(`/farmers/${f.id}/settlements`);
      setSettlements(s);
    } catch (err: any) {
      if (!err?.message?.includes('authenticated')) {
        console.error('Error fetching farmer dashboard data:', err);
      }
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isFarmerOrAdmin) {
      fetchData();
    } else {
      setIsLoading(false);
    }
  }, [user]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Instant local preview
    const objectUrl = URL.createObjectURL(file);
    setImagePreview(objectUrl);

    // Upload directly from device to server
    setIsUploadingImage(true);
    try {
      const serverUrl = await uploadProductImage(file);
      setImage(serverUrl);
      toast.success('Produce photo uploaded from device!', 'Upload Success');
    } catch (err: any) {
      toast.error(err.message || 'Image upload failed. You can also paste an image URL.');
    } finally {
      setIsUploadingImage(false);
    }
  };

  const handleClearImage = () => {
    setImage('');
    setImagePreview('');
  };

  const openCreateModal = () => {
    setEditingProductId(null);
    setName('');
    setCategory('Vegetables');
    setDescription('');
    setPriceGhs('');
    setUnit('crate');
    setQuantity('');
    setImage('');
    setImagePreview('');
    setShowAddModal(true);
  };

  const openEditProductModal = (prod: Product) => {
    setEditingProductId(prod.id);
    setName(prod.name);
    setCategory(prod.category);
    setDescription(prod.description || '');
    setPriceGhs((prod.price_pesewas / 100).toFixed(2));
    setUnit(prod.unit);
    setQuantity(String(prod.quantity));
    setLocation(prod.location);
    const firstImg = prod.images?.split(',')[0] || '';
    setImage(firstImg);
    setImagePreview(firstImg);
    setShowAddModal(true);
  };

  const handleDeleteProduct = async (prod: Product) => {
    try {
      await apiRequest(`/products/${prod.id}`, { method: 'DELETE' });
      toast.success(`Deleted "${prod.name}".`);
      fetchData();
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete product');
    }
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const payload = {
        name,
        category,
        description,
        price_pesewas: Math.round(parseFloat(priceGhs) * 100),
        unit,
        quantity: parseFloat(quantity),
        location: location.toLowerCase().includes(farmRegion.toLowerCase()) ? location : `${location}, ${farmRegion} Region`,
        images: image || 'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=600&q=80',
        availability_status: parseFloat(quantity) > 0 ? 'available' : 'out_of_stock'
      };

      if (editingProductId) {
        await apiRequest(`/products/${editingProductId}`, {
          method: 'PUT',
          body: JSON.stringify(payload)
        });
        toast.success(`Produce "${name}" updated!`, 'Listing Updated');
      } else {
        await apiRequest('/products', {
          method: 'POST',
          body: JSON.stringify(payload)
        });
        toast.success(
          user?.role === 'admin'
            ? `Produce "${name}" published live!`
            : `Produce "${name}" submitted! Waiting for Admin approval before going live.`,
          'Approval Pending'
        );
      }

      setShowAddModal(false);
      setEditingProductId(null);
      // Reset form
      setName('');
      setDescription('');
      setPriceGhs('');
      setQuantity('');
      setImage('');
      setImagePreview('');
      fetchData();
    } catch (err: any) {
      toast.error(err.message || 'Failed to save product');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateOrderStatus = async (orderId: number, newStatus: string) => {
    try {
      await apiRequest(`/orders/${orderId}/status`, {
        method: 'PUT',
        body: JSON.stringify({ order_status: newStatus })
      });
      toast.success(`Order stage changed to ${newStatus}`, 'Fulfillment Updated');
      fetchData();
    } catch (err: any) {
      toast.error(err.message || 'Failed to update order status');
    }
  };

  const handleUpdatePaymentAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/farmers/me/payment-account', {
        method: 'POST',
        body: JSON.stringify({
          business_name: businessName || farmer?.farm_name || 'Farmer Enterprise',
          settlement_bank: bankName,
          account_number: accountNumber
        })
      });
      setShowBankModal(false);
      toast.success('Paystack settlement account configured successfully!', 'Direct Payout Ready');
      fetchData();
    } catch (err: any) {
      toast.error(err.message || 'Failed to link Paystack subaccount');
    }
  };

  const totalSettledGhs = settlements.reduce((acc, s) => acc + (s.farmer_share_ghs || 0), 0);
  const pendingOrdersCount = orders.filter((o) => o.order_status !== 'DELIVERED' && o.order_status !== 'CANCELLED').length;
  const pendingApprovalCount = products.filter((p) => (p.approval_status || 'PENDING') === 'PENDING').length;

  if (!user || !isFarmerOrAdmin) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6 pb-28">
        <div className="bg-white rounded-3xl border border-slate-200 shadow-xs p-8 max-w-md w-full text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto border border-emerald-100">
            <Sprout className="w-7 h-7" />
          </div>
          <h2 className="text-xl font-extrabold text-slate-900">Farmer Hub Access Only</h2>
          <p className="text-xs text-slate-500 leading-relaxed">
            {user
              ? `Your account (${user.full_name}) is currently signed in as a ${
                  user.role === 'delivery_agent' ? 'Transporter' : user.role
                }. Only registered Farmers and Admins can upload or manage farm produce.`
              : 'Sign in with a verified Farmer account to upload harvests, manage orders, and receive Paystack settlements.'}
          </p>
          <div className="flex flex-col sm:flex-row gap-2.5 justify-center pt-2">
            <Link
              to="/"
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-colors"
            >
              Browse Marketplace
            </Link>
            {!user ? (
              <Link
                to="/login"
                className="px-5 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold transition-colors"
              >
                Sign In as Farmer
              </Link>
            ) : (
              <Link
                to="/register"
                className="px-5 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold transition-colors"
              >
                Register Farmer Account
              </Link>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50/80 pb-28 md:pb-16 antialiased selection:bg-emerald-500 selection:text-white">

      {/* ── MOBILE APP HEADER CARD ──────────────────────────────── */}
      <div className="bg-gradient-to-b from-emerald-950 via-emerald-900 to-teal-900 text-white pt-4 pb-8 px-4 sm:px-6 lg:px-8 shadow-sm">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-200 shrink-0 shadow-inner">
                <Sprout className="w-6 h-6 text-emerald-300" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-lg sm:text-2xl font-extrabold tracking-tight">
                    {farmer?.farm_name || 'Farmer Hub'}
                  </h1>
                  <span className="bg-emerald-500/30 text-emerald-200 text-[10px] font-bold px-2 py-0.5 rounded-full border border-emerald-400/30">
                    Verified Producer
                  </span>
                </div>
                <p className="text-xs text-emerald-100/75 flex items-center gap-1 mt-0.5">
                  <MapPin className="w-3 h-3 text-emerald-400" />
                  <span>{farmer?.location || 'Ghana Farmlands'}</span>
                </p>
              </div>
            </div>

            {/* Quick action buttons */}
            <div className="flex items-center gap-2 flex-wrap">
              <Link
                to="/live"
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 bg-rose-600 hover:bg-rose-500 text-white font-bold px-3.5 py-2.5 rounded-2xl text-xs shadow-md transition-transform active:scale-95"
              >
                <Radio className="w-4 h-4" />
                <span>Go Live</span>
              </Link>
              <button
                onClick={openCreateModal}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 bg-emerald-500 hover:bg-emerald-400 text-white font-bold px-4 py-2.5 rounded-2xl text-xs shadow-md shadow-emerald-900/30 transition-transform active:scale-95 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add Produce</span>
              </button>
              <button
                onClick={() => setShowBankModal(true)}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 bg-white/10 hover:bg-white/20 text-emerald-100 font-semibold px-3 py-2.5 rounded-2xl text-xs border border-white/20 backdrop-blur-xs transition-colors cursor-pointer"
              >
                <CreditCard className="w-4 h-4" />
                <span>Bank Account</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ── 4 KPI CARDS (Mobile 2x2 grid) ───────────────────────── */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-4 mb-6 relative z-10">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
          <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200/80 shadow-xs">
            <div className="flex items-center justify-between text-slate-400 text-xs">
              <span className="font-semibold text-slate-500 text-[11px]">Listings</span>
              <Package className="w-3.5 h-3.5 text-emerald-600" />
            </div>
            <div className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-1">{products.length}</div>
            <div className="text-[10px] text-emerald-700 font-medium mt-0.5">Active farm produce</div>
          </div>

          <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200/80 shadow-xs">
            <div className="flex items-center justify-between text-slate-400 text-xs">
              <span className="font-semibold text-slate-500 text-[11px]">Pending Orders</span>
              <Layers className="w-3.5 h-3.5 text-blue-600" />
            </div>
            <div className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-1">{pendingOrdersCount}</div>
            <div className="text-[10px] text-blue-700 font-medium mt-0.5">Awaiting fulfillment</div>
          </div>

          <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200/80 shadow-xs">
            <div className="flex items-center justify-between text-slate-400 text-xs">
              <span className="font-semibold text-slate-500 text-[11px]">Total Payouts</span>
              <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
            </div>
            <div className="text-xl sm:text-2xl font-extrabold text-emerald-700 mt-1">
              GH₵ {totalSettledGhs.toFixed(2)}
            </div>
            <div className="text-[10px] text-slate-400 font-medium mt-0.5">Paystack 95% net share</div>
          </div>

          <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200/80 shadow-xs">
            <div className="flex items-center justify-between text-slate-400 text-xs">
              <span className="font-semibold text-slate-500 text-[11px]">Paystack Subaccount</span>
              <ShieldCheck className="w-3.5 h-3.5 text-purple-600" />
            </div>
            <div className="text-xs sm:text-sm font-bold font-mono text-slate-800 mt-2 truncate">
              {farmer?.payment_account?.subaccount_code || 'Not Linked'}
            </div>
            <div className="text-[10px] text-emerald-600 font-semibold flex items-center gap-1 mt-0.5">
              <Check className="w-3 h-3" />
              <span>{farmer?.payment_account?.verification_status || 'Auto-split active'}</span>
            </div>
          </div>
        </div>
      </div>

      {/* ── APP SEGMENTED CONTROL TABS ──────────────────────────── */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-5">
        <div className="bg-white p-1 rounded-2xl border border-slate-200/80 shadow-xs flex items-center gap-1 max-w-md mx-auto">
          <button
            onClick={() => setActiveTab('products')}
            className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'products'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <Package className="w-3.5 h-3.5" />
            <span>My Produce</span>
            <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-extrabold ${activeTab === 'products' ? 'bg-emerald-700 text-white' : 'bg-slate-100 text-slate-600'}`}>
              {products.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('orders')}
            className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'orders'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Orders</span>
            {pendingOrdersCount > 0 && (
              <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-extrabold ${activeTab === 'orders' ? 'bg-emerald-700 text-white' : 'bg-rose-500 text-white'}`}>
                {pendingOrdersCount}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('payouts')}
            className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'payouts'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <CreditCard className="w-3.5 h-3.5" />
            <span>Payouts</span>
          </button>
        </div>
      </div>

      {/* ── TAB CONTENT ─────────────────────────────────────────── */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">

        {/* TAB 1: MY PRODUCE */}
        {activeTab === 'products' && (
          <div className="space-y-4">
            {pendingApprovalCount > 0 && (
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3.5 flex items-start gap-3 text-xs text-amber-950">
                <Clock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-extrabold">
                    {pendingApprovalCount} produce item{pendingApprovalCount === 1 ? '' : 's'} awaiting Admin approval:
                  </span>{' '}
                  New farmer listings are held as <strong>Pending Admin Approval</strong> and will appear live on the Buyer Marketplace immediately once an Admin approves them in the Admin Portal.
                </div>
              </div>
            )}
            {isLoading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="bg-white rounded-2xl p-4 border border-slate-200 animate-pulse h-28" />
                ))}
              </div>
            ) : products.length === 0 ? (
              <div className="bg-white rounded-3xl p-8 sm:p-12 text-center border border-slate-200/80 shadow-xs max-w-md mx-auto my-4">
                <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-3">
                  <Package className="w-7 h-7" />
                </div>
                <h3 className="font-extrabold text-slate-800 text-base mb-1">No Produce Uploaded Yet</h3>
                <p className="text-xs text-slate-500 max-w-xs mx-auto mb-5 leading-relaxed">
                  Start selling by publishing your first crop harvest directly to buyers across Ghana.
                </p>
                <button
                  onClick={openCreateModal}
                  className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs px-5 py-2.5 rounded-xl shadow-xs transition-transform active:scale-95 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Upload Fresh Produce</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
                {products.map((p) => {
                  const img = p.images?.split(',')[0] || 'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=600&q=80';
                  const isAvailable = p.availability_status === 'available' && p.quantity > 0;
                  const approvalStatus = p.approval_status || 'PENDING';
                  const approvalBadge =
                    approvalStatus === 'APPROVED'
                      ? { text: 'Live', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' }
                      : approvalStatus === 'REJECTED'
                      ? { text: 'Rejected', cls: 'bg-rose-50 text-rose-700 border-rose-200' }
                      : { text: 'Pending Admin Approval', cls: 'bg-amber-50 text-amber-800 border-amber-200' };

                  return (
                    <div
                      key={p.id}
                      className="bg-white rounded-2xl border border-slate-200/80 p-3 sm:p-4 shadow-xs flex flex-col justify-between gap-3 hover:border-emerald-500/40 transition-colors"
                    >
                      <div className="flex gap-3 items-center">
                        <img
                          src={img}
                          alt={p.name}
                          className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl object-cover shrink-0 bg-slate-100"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-1 flex-wrap">
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider truncate">
                              {p.category}
                            </span>
                            <span className={`text-[9px] font-extrabold px-2 py-0.5 rounded-full border ${approvalBadge.cls}`}>
                              {approvalBadge.text}
                            </span>
                          </div>
                          <h4 className="font-bold text-slate-900 text-sm truncate mt-0.5">{p.name}</h4>
                          <div className="text-emerald-700 font-extrabold text-xs mt-1">
                            GH₵ {p.price_ghs.toFixed(2)}{' '}
                            <span className="text-slate-400 font-normal">/{p.unit}</span>
                          </div>
                          <div className="flex items-center gap-2 text-[11px] text-slate-500 mt-0.5">
                            <span>
                              Stock: <span className="font-semibold text-slate-800">{p.quantity} {p.unit}s</span>
                            </span>
                            <span
                              className={`text-[9px] font-bold px-1.5 py-0.2 rounded-full ${
                                isAvailable
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-rose-50 text-rose-700'
                              }`}
                            >
                              {isAvailable ? 'In Stock' : 'Out of Stock'}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-slate-100 flex items-center justify-end gap-2">
                        <button
                          onClick={() => openEditProductModal(p)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
                        >
                          <Edit2 className="w-3 h-3" />
                          <span>Edit</span>
                        </button>
                        <button
                          onClick={() => handleDeleteProduct(p)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: INCOMING ORDERS */}
        {activeTab === 'orders' && (
          <div>
            {orders.length === 0 ? (
              <div className="bg-white rounded-3xl p-8 sm:p-12 text-center border border-slate-200/80 shadow-xs max-w-md mx-auto my-4">
                <div className="w-14 h-14 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-3">
                  <Layers className="w-7 h-7" />
                </div>
                <h3 className="font-extrabold text-slate-800 text-base mb-1">No Orders Yet</h3>
                <p className="text-xs text-slate-500 max-w-xs mx-auto leading-relaxed">
                  When buyers purchase your listed produce, their orders will appear here for packaging and transporter dispatch.
                </p>
              </div>
            ) : (
              <div className="space-y-3 max-w-2xl mx-auto">
                {orders.map((ord) => (
                  <div
                    key={ord.id}
                    className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-slate-900 bg-slate-100 px-2 py-0.5 rounded-lg">
                          {ord.order_number}
                        </span>
                        <span className="text-xs font-extrabold text-emerald-700">
                          GH₵ {ord.total_amount_ghs.toFixed(2)}
                        </span>
                      </div>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        ord.order_status === 'DELIVERED'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-amber-50 text-amber-800 border border-amber-200'
                      }`}>
                        {ord.order_status}
                      </span>
                    </div>

                    <div className="text-xs text-slate-600 flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">Destination: {ord.delivery_address}, {ord.delivery_city}</span>
                    </div>

                    {/* Order action buttons for farmer */}
                    <div className="pt-2 border-t border-slate-100 flex items-center gap-2 flex-wrap">
                      <span className="text-[10px] text-slate-400 font-semibold uppercase">Update Stage:</span>
                      <button
                        onClick={() => handleUpdateOrderStatus(ord.id, 'PROCESSING')}
                        className="px-2.5 py-1 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold transition-colors cursor-pointer"
                      >
                        Packaging
                      </button>
                      <button
                        onClick={() => handleUpdateOrderStatus(ord.id, 'READY_FOR_DELIVERY')}
                        className="px-2.5 py-1 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1"
                      >
                        <Truck className="w-3 h-3" />
                        <span>Ready for Transporter</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: PAYSTACK PAYOUTS */}
        {activeTab === 'payouts' && (
          <div className="max-w-2xl mx-auto space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs flex items-center justify-between">
              <div>
                <div className="text-xs text-slate-500 font-medium">Linked Paystack Subaccount</div>
                <div className="text-sm font-bold font-mono text-slate-900 mt-0.5">
                  {farmer?.payment_account?.subaccount_code || 'Pending Link'}
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  Bank: {farmer?.payment_account?.settlement_bank || 'Not set'} · Acc: {farmer?.payment_account?.account_number || 'Not set'}
                </div>
              </div>
              <button
                onClick={() => setShowBankModal(true)}
                className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold text-xs rounded-xl border border-emerald-200 transition-colors cursor-pointer"
              >
                Change Bank
              </button>
            </div>

            {settlements.length === 0 ? (
              <div className="bg-white rounded-3xl p-8 text-center border border-slate-200/80 shadow-xs">
                <p className="text-xs text-slate-400 italic">No disbursement transactions recorded yet.</p>
              </div>
            ) : (
              <div className="space-y-2">
                {settlements.map((s) => (
                  <div key={s.id} className="bg-white p-3.5 rounded-2xl border border-slate-200/80 shadow-xs flex justify-between items-center text-xs">
                    <div>
                      <span className="font-mono font-bold text-slate-800">{s.payment_reference}</span>
                      <div className="text-[10px] text-slate-400 mt-0.5">Subaccount: {s.subaccount_code}</div>
                    </div>
                    <div className="text-right">
                      <div className="font-extrabold text-emerald-700">GH₵ {s.farmer_share_ghs.toFixed(2)}</div>
                      <div className="text-[10px] text-emerald-600 font-semibold">{s.settlement_status}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* ── MOBILE BOTTOM-SHEET MODAL: ADD PRODUCE ──────────────── */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full max-w-lg rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-4 animate-in slide-in-from-bottom duration-200">
            {/* Sheet Handle for mobile */}
            <div className="w-10 h-1 bg-slate-300 rounded-full mx-auto sm:hidden" />

            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold">
                  {editingProductId ? <Edit2 className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                </div>
                <h3 className="font-extrabold text-slate-900 text-base">
                  {editingProductId ? 'Edit Farm Produce' : 'List Fresh Farm Produce'}
                </h3>
              </div>
              <button
                onClick={() => setShowAddModal(false)}
                className="p-1 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateProduct} className="space-y-3.5 text-xs">
              {/* Photo Upload Box */}
              <div>
                <label className="block text-slate-700 font-bold mb-1">Produce Photo (Camera or Device)</label>
                {imagePreview ? (
                  <div className="relative rounded-2xl overflow-hidden border border-slate-200 aspect-16/9 bg-slate-100">
                    <img src={imagePreview} alt="Preview" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={handleClearImage}
                      className="absolute top-2 right-2 p-1.5 rounded-full bg-slate-900/70 text-white hover:bg-slate-900"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <label className="border-2 border-dashed border-slate-200 hover:border-emerald-500 rounded-2xl p-4 flex flex-col items-center justify-center gap-1.5 cursor-pointer bg-slate-50/50 hover:bg-emerald-50/20 transition-colors">
                    <Camera className="w-6 h-6 text-emerald-600" />
                    <span className="font-bold text-slate-700">Take Photo / Upload Image</span>
                    <span className="text-[10px] text-slate-400">Directly from phone camera or gallery</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                  </label>
                )}
                {isUploadingImage && (
                  <div className="text-[11px] text-emerald-600 font-semibold mt-1 animate-pulse">
                    Uploading image to secure storage...
                  </div>
                )}
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1">Produce Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Fresh Roma Tomatoes, Plantain Bunches"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white font-medium focus:outline-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-slate-700 font-bold mb-1">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white font-medium focus:outline-emerald-500"
                  >
                    <option value="Vegetables">🥦 Vegetables</option>
                    <option value="Tubers & Roots">🥔 Tubers & Roots</option>
                    <option value="Fruits">🍍 Fruits</option>
                    <option value="Grains & Cereals">🌾 Grains & Cereals</option>
                    <option value="Spices">🌶️ Spices</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">Selling Unit</label>
                  <select
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white font-medium focus:outline-emerald-500"
                  >
                    <option value="crate">crate</option>
                    <option value="bag">bag (50kg)</option>
                    <option value="bunch">bunch</option>
                    <option value="tuber">tuber</option>
                    <option value="basket">basket</option>
                    <option value="kg">kg</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-slate-700 font-bold mb-1">Price in GH₵</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    placeholder="e.g. 45.00"
                    value={priceGhs}
                    onChange={(e) => setPriceGhs(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white font-medium focus:outline-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">Stock Quantity Available</label>
                  <input
                    type="number"
                    step="1"
                    required
                    placeholder="e.g. 50"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white font-medium focus:outline-emerald-500"
                  />
                </div>
              </div>

              {/* Ghana Region & Farm Town */}
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-slate-700 font-bold mb-1">Farm Region</label>
                  <select
                    value={farmRegion}
                    onChange={(e) => setFarmRegion(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white font-medium focus:outline-emerald-500"
                  >
                    {GHANA_REGIONS_LIST.map((r) => (
                      <option key={r.name} value={r.name}>
                        {r.name} ({r.capital})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">Town / Farm Gate</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Mpohor, Agona Nkwanta"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white font-medium focus:outline-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1">Description / Quality Notes</label>
                <textarea
                  rows={2}
                  placeholder="Freshly harvested, organic grade-A produce ready for immediate dispatch..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white font-medium focus:outline-emerald-500"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={isSubmitting || isUploadingImage}
                  className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 rounded-2xl shadow-md transition-transform active:scale-98 disabled:bg-slate-300 disabled:cursor-not-allowed cursor-pointer"
                >
                  {isSubmitting
                    ? 'Saving Produce...'
                    : editingProductId
                    ? 'Save Produce Changes'
                    : 'Submit Produce for Approval'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── MODAL: BANK / PAYSTACK SETUP ────────────────────────── */}
      {showBankModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl p-6 space-y-4 animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-extrabold text-slate-900 text-base">Paystack Payout Account</h3>
              <button
                onClick={() => setShowBankModal(false)}
                className="p-1 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdatePaymentAccount} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-700 font-bold mb-1">Business / Registered Farmer Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Mensah Farms Enterprise"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 font-medium"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1">Settlement Bank</label>
                <select
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 font-medium"
                >
                  <option value="GCB Bank">GCB Bank</option>
                  <option value="Ecobank Ghana">Ecobank Ghana</option>
                  <option value="Stanbic Bank">Stanbic Bank</option>
                  <option value="Absa Bank Ghana">Absa Bank Ghana</option>
                  <option value="Fidelity Bank Ghana">Fidelity Bank Ghana</option>
                  <option value="MTN Mobile Money">MTN Mobile Money</option>
                  <option value="Vodafone Cash / Telecel">Vodafone Cash / Telecel</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1">Bank Account / MoMo Number</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 0241000000 / 1029384756"
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 font-medium font-mono"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 rounded-2xl shadow-md transition-transform active:scale-98 cursor-pointer"
                >
                  Save Settlement Account
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

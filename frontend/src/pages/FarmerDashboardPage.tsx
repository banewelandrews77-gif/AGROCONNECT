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
  RefreshCw
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../api';
import { Product, Order, Farmer, FarmerPaymentAccount } from '../types';

export const FarmerDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const [farmer, setFarmer] = useState<Farmer | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [settlements, setSettlements] = useState<any[]>([]);

  // Add Product Form State
  const [showAddModal, setShowAddModal] = useState(false);
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Vegetables');
  const [description, setDescription] = useState('');
  const [priceGhs, setPriceGhs] = useState('');
  const [unit, setUnit] = useState('crate');
  const [quantity, setQuantity] = useState('');
  const [location, setLocation] = useState(user?.location || 'Takoradi');
  const [image, setImage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Bank Account Update State
  const [showBankModal, setShowBankModal] = useState(false);
  const [bankName, setBankName] = useState('GCB Bank');
  const [accountNumber, setAccountNumber] = useState('');
  const [businessName, setBusinessName] = useState('');

  const fetchData = async () => {
    try {
      // 1. Get farmer profile
      const f = await apiRequest<Farmer>('/farmers/me');
      setFarmer(f);

      // 2. Get farmer products
      const p = await apiRequest<Product[]>(`/products?farmer_id=${f.id}&availability=all`);
      setProducts(p);

      // 3. Get farmer orders
      const o = await apiRequest<Order[]>('/orders');
      setOrders(o);

      // 4. Get settlements
      const s = await apiRequest<any[]>(`/farmers/${f.id}/settlements`);
      setSettlements(s);
    } catch (err) {
      console.error('Error fetching farmer dashboard data:', err);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await apiRequest('/products', {
        method: 'POST',
        body: JSON.stringify({
          name,
          category,
          description,
          price_pesewas: Math.round(parseFloat(priceGhs) * 100),
          unit,
          quantity: parseFloat(quantity),
          location,
          images: image || 'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=600&q=80',
          availability_status: 'available'
        })
      });
      setShowAddModal(false);
      // Reset form
      setName('');
      setDescription('');
      setPriceGhs('');
      setQuantity('');
      fetchData();
    } catch (err: any) {
      alert(err.message || 'Failed to create product');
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
      fetchData();
    } catch (err: any) {
      alert(err.message || 'Failed to update order status');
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
      fetchData();
    } catch (err: any) {
      alert(err.message || 'Failed to link Paystack subaccount');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Header */}
        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/80 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 text-xs font-semibold mb-2 border border-emerald-200">
              <Sprout className="w-3.5 h-3.5 text-emerald-600" />
              Farmer Portal • PRD Section 7 & 11
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              {farmer?.farm_name || 'My Farm Dashboard'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              {farmer?.location} • {farmer?.business_description}
            </p>
          </div>

          <div className="flex gap-2">
            <button
              onClick={() => setShowAddModal(true)}
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold px-4 py-2.5 rounded-xl shadow-xs text-xs flex items-center gap-2 transition-colors"
            >
              <Plus className="w-4 h-4" />
              Add Product Listing
            </button>
            <button
              onClick={() => setShowBankModal(true)}
              className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold px-4 py-2.5 rounded-xl text-xs flex items-center gap-2 transition-colors"
            >
              <CreditCard className="w-4 h-4" />
              Paystack Payout Account
            </button>
          </div>
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
            <div className="text-xs text-slate-500 font-medium">Active Products</div>
            <div className="text-2xl font-bold text-slate-900 mt-1">{products.length}</div>
            <div className="text-[11px] text-emerald-600 mt-1">Listed on Takoradi Marketplace</div>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
            <div className="text-xs text-slate-500 font-medium">Orders Involving Farm</div>
            <div className="text-2xl font-bold text-slate-900 mt-1">{orders.length}</div>
            <div className="text-[11px] text-blue-600 mt-1">Incoming & Fulfilled</div>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
            <div className="text-xs text-slate-500 font-medium">Total Settlement Volume</div>
            <div className="text-2xl font-bold text-emerald-700 mt-1">
              GH₵ {settlements.reduce((acc, s) => acc + s.farmer_share_ghs, 0).toFixed(2)}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">Net farmer proceeds (95%)</div>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
            <div className="text-xs text-slate-500 font-medium">Paystack Subaccount</div>
            <div className="text-sm font-bold font-mono text-slate-800 mt-2 truncate">
              {farmer?.payment_account?.subaccount_code || 'Pending Link'}
            </div>
            <div className="text-[11px] text-emerald-600 flex items-center gap-1 mt-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {farmer?.payment_account?.verification_status || 'Unlinked'}
            </div>
          </div>
        </div>

        {/* Product Inventory Table */}
        <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-6 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">Your Agricultural Listings</h2>
              <p className="text-xs text-slate-500">Manage stock availability and marketplace catalog pricing</p>
            </div>
            <span className="text-xs font-semibold text-slate-500">{products.length} items</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] tracking-wider font-semibold">
                <tr>
                  <th className="px-6 py-3">Product</th>
                  <th className="px-6 py-3">Category</th>
                  <th className="px-6 py-3">Price (GHS)</th>
                  <th className="px-6 py-3">Stock Available</th>
                  <th className="px-6 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {products.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="px-6 py-4 font-semibold text-slate-900">{p.name}</td>
                    <td className="px-6 py-4 text-slate-600">{p.category}</td>
                    <td className="px-6 py-4 font-bold text-emerald-700">
                      GH₵ {p.price_ghs.toFixed(2)} /{p.unit}
                    </td>
                    <td className="px-6 py-4 text-slate-700">
                      {p.quantity} {p.unit}s
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                          p.availability_status === 'available'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-rose-50 text-rose-700 border border-rose-200'
                        }`}
                      >
                        {p.availability_status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Incoming Orders Section */}
        <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-6 border-b border-slate-100">
            <h2 className="text-base font-bold text-slate-900">Orders Awaiting Farm Fulfillment</h2>
            <p className="text-xs text-slate-500">Update order fulfillment status for dispatch agent collection</p>
          </div>

          <div className="p-6 space-y-4">
            {orders.length === 0 ? (
              <div className="text-center py-8 text-slate-400 text-xs italic">
                No orders for this farm currently.
              </div>
            ) : (
              orders.map((ord) => (
                <div key={ord.id} className="p-4 rounded-2xl border border-slate-200 bg-slate-50/40 space-y-3">
                  <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-2">
                    <div>
                      <span className="font-mono text-xs font-bold text-slate-900">{ord.order_number}</span>
                      <span className="text-slate-400 text-xs ml-2">
                        Destination: {ord.delivery_address}, {ord.delivery_city}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2.5 py-1 rounded-full">
                        {ord.order_status}
                      </span>
                      <span className="font-bold text-emerald-700 text-xs">
                        GH₵ {ord.total_amount_ghs.toFixed(2)}
                      </span>
                    </div>
                  </div>

                  {/* Fulfillment Action Buttons */}
                  <div className="flex items-center gap-2 pt-2 border-t border-slate-200/60">
                    <span className="text-[11px] text-slate-500 font-medium">Update Stage:</span>
                    <button
                      onClick={() => handleUpdateOrderStatus(ord.id, 'PROCESSING')}
                      className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 text-xs font-semibold transition-colors"
                    >
                      Mark Processing
                    </button>
                    <button
                      onClick={() => handleUpdateOrderStatus(ord.id, 'READY_FOR_DELIVERY')}
                      className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-700 hover:bg-amber-100 text-xs font-semibold transition-colors"
                    >
                      Ready for Dispatch
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Paystack Settlement History Table (PRD Section 11.7) */}
        <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-6 border-b border-slate-100">
            <h2 className="text-base font-bold text-slate-900">Paystack Split Settlement History</h2>
            <p className="text-xs text-slate-500">Immutable ledger of disbursed sales and platform commissions</p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] tracking-wider font-semibold">
                <tr>
                  <th className="px-6 py-3">Reference</th>
                  <th className="px-6 py-3">Subaccount</th>
                  <th className="px-6 py-3">Farmer Net (95%)</th>
                  <th className="px-6 py-3">Platform Fee (5%)</th>
                  <th className="px-6 py-3">Settlement Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {settlements.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/50">
                    <td className="px-6 py-3 font-mono font-bold text-slate-800">{s.payment_reference}</td>
                    <td className="px-6 py-3 font-mono text-slate-500">{s.subaccount_code}</td>
                    <td className="px-6 py-3 font-bold text-emerald-700">GH₵ {s.farmer_share_ghs.toFixed(2)}</td>
                    <td className="px-6 py-3 text-slate-500">GH₵ {s.platform_fee_ghs.toFixed(2)}</td>
                    <td className="px-6 py-3">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700">
                        {s.settlement_status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Add Product Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-100">
            <h3 className="text-lg font-bold text-slate-900 mb-4">Add Agricultural Listing</h3>
            <form onSubmit={handleCreateProduct} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">Produce Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Fresh Apem Plantain"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  >
                    <option>Tubers & Roots</option>
                    <option>Vegetables</option>
                    <option>Fruits</option>
                    <option>Grains & Cereals</option>
                    <option>Spices</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Price in GHS</label>
                  <input
                    type="number"
                    step="0.5"
                    required
                    placeholder="e.g. 45.00"
                    value={priceGhs}
                    onChange={(e) => setPriceGhs(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Stock Unit</label>
                  <input
                    type="text"
                    required
                    placeholder="bunch, crate, bag, tuber"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Available Quantity</label>
                  <input
                    type="number"
                    required
                    placeholder="50"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1">Description</label>
                <textarea
                  rows={2}
                  required
                  placeholder="Harvest details, freshness, organic certification..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1">Image URL (Optional)</label>
                <input
                  type="url"
                  placeholder="https://..."
                  value={image}
                  onChange={(e) => setImage(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>

              <div className="flex gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                >
                  Publish Listing
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Paystack Bank Account Modal */}
      {showBankModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100">
            <h3 className="text-lg font-bold text-slate-900 mb-1">Paystack Payout Subaccount</h3>
            <p className="text-xs text-slate-500 mb-4">
              Enter your Ghanaian bank account to automatically receive 95% split settlements from every sale.
            </p>

            <form onSubmit={handleUpdatePaymentAccount} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">Bank Name</label>
                <select
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                >
                  <option>GCB Bank</option>
                  <option>Ecobank Ghana</option>
                  <option>Fidelity Bank Ghana</option>
                  <option>Stanbic Bank</option>
                  <option>Absa Bank Ghana</option>
                  <option>CalBank</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold mb-1">Account Number</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 1041002938192"
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>

              <div className="flex gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setShowBankModal(false)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                >
                  Link Account
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

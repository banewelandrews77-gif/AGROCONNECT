'use client';

import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  TrendingUp,
  Users,
  ShoppingBag,
  CreditCard,
  BrainCircuit,
  Search,
  CheckCircle2,
  XCircle,
  FileText,
  RefreshCw,
  Clock,
  Package,
  Edit2,
  Trash2,
  X,
  MapPin,
  AlertTriangle,
  Check,
  Radio,
  Flag,
  PhoneOff,
  EyeOff,
  Ban,
  Mail,
  KeyRound,
  Plug,
  Save,
  Send,
  Server,
  Lock
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../api';
import { User, AuditLog, Product, LiveStream, LiveReport, IntegrationStatus } from '../types';
import { GHANA_REGIONS_LIST } from '../utils/ghanaGeo';

export const AdminPage: React.FC = () => {
  const { user } = useAuth();
  const toast = useToast();
  const [metrics, setMetrics] = useState<any>(null);
  const [aiMetrics, setAiMetrics] = useState<any>(null);
  const [usersList, setUsersList] = useState<User[]>([]);
  const [productsList, setProductsList] = useState<Product[]>([]);
  const [liveStreams, setLiveStreams] = useState<LiveStream[]>([]);
  const [liveReports, setLiveReports] = useState<LiveReport[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [integrationStatus, setIntegrationStatus] = useState<IntegrationStatus | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const [activeTab, setActiveTab] = useState<'products' | 'users' | 'live' | 'integrations' | 'ai' | 'audit'>('products');

  // Integrations Form State (Paystack + System Email)
  const [paystackForm, setPaystackForm] = useState({
    public_key: '',
    secret_key: '',
    commission_percent: '5',
    business_name: 'AgroConnect Ghana',
    settlement_bank: '',
    account_number: ''
  });
  const [emailForm, setEmailForm] = useState({
    smtp_host: 'smtp.gmail.com',
    smtp_port: '587',
    smtp_user: '',
    smtp_password: '',
    imap_host: 'imap.gmail.com',
    imap_port: '993',
    from_email: '',
    from_name: 'AgroConnect Ghana',
    enabled: true
  });
  const [testEmailAddress, setTestEmailAddress] = useState('');
  const [isSavingPaystack, setIsSavingPaystack] = useState(false);
  const [isTestingPaystack, setIsTestingPaystack] = useState(false);
  const [isSavingEmail, setIsSavingEmail] = useState(false);
  const [isTestingEmail, setIsTestingEmail] = useState(false);
  const [isSyncingEmails, setIsSyncingEmails] = useState(false);
  const [emailTestResult, setEmailTestResult] = useState<{
    success: boolean;
    message: string;
  } | null>(null);
  const [userRoleFilter, setUserRoleFilter] = useState<string>('all');
  const [userSearch, setUserSearch] = useState<string>('');
  const [productApprovalFilter, setProductApprovalFilter] = useState<string>('all');
  const [productSearch, setProductSearch] = useState<string>('');

  // Edit Product Modal State
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [prodForm, setProdForm] = useState({
    name: '',
    category: 'Vegetables',
    description: '',
    priceGhs: '',
    unit: 'crate',
    quantity: '',
    location: '',
    availability_status: 'available',
    approval_status: 'PENDING'
  });
  const [isSavingProduct, setIsSavingProduct] = useState(false);

  // Edit User Modal State
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [userForm, setUserForm] = useState({
    full_name: '',
    email: '',
    phone_number: '',
    role: 'buyer',
    location: '',
    national_id: '',
    is_active: true,
    is_verified: false
  });
  const [isSavingUser, setIsSavingUser] = useState(false);

  // Delete Confirmation Modal State
  const [confirmDelete, setConfirmDelete] = useState<{
    type: 'product' | 'user';
    id: number;
    label: string;
  } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const fetchAdminData = async () => {
    if (!user || user.role !== 'admin') {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    try {
      const [m, ai, u, p, ls, lr, a, integ] = await Promise.all([
        apiRequest<any>('/admin/metrics'),
        apiRequest<any>('/recommendations/metrics'),
        apiRequest<User[]>('/admin/users'),
        apiRequest<Product[]>('/admin/products'),
        apiRequest<LiveStream[]>('/admin/live/streams'),
        apiRequest<LiveReport[]>('/admin/live/reports'),
        apiRequest<AuditLog[]>('/admin/audit-logs?limit=40'),
        apiRequest<IntegrationStatus>('/admin/integrations').catch(() => null)
      ]);
      setMetrics(m);
      setAiMetrics(ai);
      setUsersList(Array.isArray(u) ? u : []);
      setProductsList(Array.isArray(p) ? p : []);
      setLiveStreams(Array.isArray(ls) ? ls : []);
      setLiveReports(Array.isArray(lr) ? lr : []);
      setAuditLogs(Array.isArray(a) ? a : []);
      if (integ) {
        setIntegrationStatus(integ);
        setPaystackForm((prev) => ({
          ...prev,
          public_key: integ.paystack_public_key || '',
          secret_key: '',
          commission_percent: String(integ.platform_commission_percent ?? 5),
          business_name: integ.paystack_business_name || 'AgroConnect Ghana',
          settlement_bank: integ.paystack_settlement_bank || '',
          account_number: ''
        }));
        setEmailForm((prev) => ({
          ...prev,
          smtp_host: integ.smtp_host || 'smtp.gmail.com',
          smtp_port: String(integ.smtp_port || 587),
          smtp_user: integ.smtp_user || '',
          smtp_password: '',
          imap_host: integ.imap_host || 'imap.gmail.com',
          imap_port: String(integ.imap_port || 993),
          from_email: integ.emails_from_email || '',
          from_name: integ.emails_from_name || 'AgroConnect Ghana',
          enabled: integ.email_enabled
        }));
        if (!testEmailAddress && user?.email) {
          setTestEmailAddress(user.email);
        }
      }
    } catch (err: any) {
      if (!err?.message?.includes('authenticated')) {
        console.error('Error fetching admin data:', err);
      }
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (user && user.role === 'admin') {
      fetchAdminData();
    } else {
      setIsLoading(false);
    }
  }, [user]);

  const handleSavePaystack = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingPaystack(true);
    try {
      const payload: Record<string, any> = {
        public_key: paystackForm.public_key.trim(),
        commission_percent: Number(paystackForm.commission_percent) || 5,
        business_name: paystackForm.business_name.trim(),
        settlement_bank: paystackForm.settlement_bank.trim()
      };
      if (paystackForm.secret_key.trim()) {
        payload.secret_key = paystackForm.secret_key.trim();
      }
      if (paystackForm.account_number.trim()) {
        payload.account_number = paystackForm.account_number.trim();
      }
      const updated = await apiRequest<IntegrationStatus>('/admin/integrations/paystack', {
        method: 'PUT',
        body: JSON.stringify(payload)
      });
      setIntegrationStatus(updated);
      setPaystackForm((prev) => ({ ...prev, secret_key: '', account_number: '' }));
      toast.success('Paystack settlement & API credentials saved!');
    } catch (err: any) {
      toast.error(err.message || 'Failed to save Paystack settings');
    } finally {
      setIsSavingPaystack(false);
    }
  };

  const handleTestPaystack = async () => {
    setIsTestingPaystack(true);
    try {
      const res = await apiRequest<{ valid: boolean; mode: string; message: string }>(
        '/admin/integrations/paystack/test',
        { method: 'POST' }
      );
      if (res.valid) {
        toast.success(`Paystack Verified (${res.mode}): ${res.message}`);
      } else {
        toast.error(res.message || 'Paystack connection check failed');
      }
    } catch (err: any) {
      toast.error(err.message || 'Could not test Paystack credentials');
    } finally {
      setIsTestingPaystack(false);
    }
  };

  const handleSaveEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingEmail(true);
    try {
      const payload: Record<string, any> = {
        smtp_host: emailForm.smtp_host.trim(),
        smtp_port: Number(emailForm.smtp_port) || 587,
        smtp_user: emailForm.smtp_user.trim(),
        imap_host: emailForm.imap_host.trim(),
        imap_port: Number(emailForm.imap_port) || 993,
        from_email: (emailForm.from_email || emailForm.smtp_user).trim(),
        from_name: emailForm.from_name.trim(),
        enabled: emailForm.enabled
      };
      if (emailForm.smtp_password.trim()) {
        payload.smtp_password = emailForm.smtp_password.trim();
      }
      const updated = await apiRequest<IntegrationStatus>('/admin/integrations/email', {
        method: 'PUT',
        body: JSON.stringify(payload)
      });
      setIntegrationStatus(updated);
      setEmailForm((prev) => ({ ...prev, smtp_password: '' }));
      toast.success('Platform email account configuration saved!');
    } catch (err: any) {
      toast.error(err.message || 'Failed to save email settings');
    } finally {
      setIsSavingEmail(false);
    }
  };

  const handleTestEmail = async () => {
    if (!testEmailAddress.trim()) {
      toast.error('Enter a recipient email address for the test message.');
      return;
    }
    setIsTestingEmail(true);
    setEmailTestResult(null);
    try {
      const res = await apiRequest<{ success: boolean; status: string; message: string }>(
        '/admin/integrations/email/test',
        {
          method: 'POST',
          body: JSON.stringify({ recipient_email: testEmailAddress.trim() })
        }
      );
      setEmailTestResult({ success: res.success, message: res.message });
      if (res.success) {
        toast.success(res.message);
      } else {
        toast.error(res.message || 'Email delivery failed');
      }
    } catch (err: any) {
      const errMsg = err.message || 'Email test failed';
      setEmailTestResult({ success: false, message: errMsg });
      toast.error(errMsg);
    } finally {
      setIsTestingEmail(false);
    }
  };

  const handleSyncEmails = async () => {
    setIsSyncingEmails(true);
    try {
      const res = await apiRequest<{ synced_count: number; message: string }>('/emails/sync', {
        method: 'POST'
      });
      toast.success(res.message || `Synced ${res.synced_count} email(s).`);
    } catch (err: any) {
      toast.error(err.message || 'IMAP inbox sync failed');
    } finally {
      setIsSyncingEmails(false);
    }
  };

  /* ── PRODUCT APPROVAL & CRUD HANDLERS ──────────────────────── */
  const handleProductApproval = async (productId: number, statusValue: 'APPROVED' | 'REJECTED' | 'PENDING') => {
    try {
      await apiRequest(`/admin/products/${productId}/approval`, {
        method: 'PUT',
        body: JSON.stringify({ approval_status: statusValue })
      });
      toast.success(
        statusValue === 'APPROVED'
          ? 'Produce approved and is now live on the marketplace!'
          : statusValue === 'REJECTED'
          ? 'Produce listing rejected and hidden from marketplace.'
          : 'Produce moved to pending review.'
      );
      fetchAdminData();
    } catch (err: any) {
      toast.error(err.message || 'Approval update failed');
    }
  };

  const openEditProduct = (prod: Product) => {
    setEditingProduct(prod);
    setProdForm({
      name: prod.name,
      category: prod.category,
      description: prod.description || '',
      priceGhs: (prod.price_pesewas / 100).toFixed(2),
      unit: prod.unit,
      quantity: String(prod.quantity),
      location: prod.location,
      availability_status: prod.availability_status,
      approval_status: prod.approval_status || 'PENDING'
    });
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    setIsSavingProduct(true);
    try {
      await apiRequest(`/admin/products/${editingProduct.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          name: prodForm.name,
          category: prodForm.category,
          description: prodForm.description,
          price_pesewas: Math.round(parseFloat(prodForm.priceGhs) * 100),
          unit: prodForm.unit,
          quantity: parseFloat(prodForm.quantity),
          location: prodForm.location,
          availability_status: prodForm.availability_status,
          approval_status: prodForm.approval_status
        })
      });
      toast.success(`Updated "${prodForm.name}" successfully.`);
      setEditingProduct(null);
      fetchAdminData();
    } catch (err: any) {
      toast.error(err.message || 'Failed to update product');
    } finally {
      setIsSavingProduct(false);
    }
  };

  /* ── USER CRUD HANDLERS ────────────────────────────────────── */
  const handleToggleUserStatus = async (userId: number, currentActive: boolean) => {
    try {
      await apiRequest(`/admin/users/${userId}/status?is_active=${!currentActive}`, {
        method: 'PUT'
      });
      toast.success(`User account ${currentActive ? 'deactivated' : 'activated'} successfully.`);
      fetchAdminData();
    } catch (err: any) {
      toast.error(err.message || 'Status update failed');
    }
  };

  const openEditUser = (target: User) => {
    setEditingUser(target);
    setUserForm({
      full_name: target.full_name,
      email: target.email,
      phone_number: target.phone_number || '',
      role: target.role === 'delivery_agent' ? 'transporter' : target.role,
      location: target.location || '',
      national_id: target.national_id || '',
      is_active: target.is_active,
      is_verified: Boolean(target.is_verified)
    });
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    setIsSavingUser(true);
    try {
      // Explicitly omit role — user roles are permanently locked
      const { role: _immutableRole, ...editableFields } = userForm;
      void _immutableRole;
      await apiRequest(`/admin/users/${editingUser.id}`, {
        method: 'PUT',
        body: JSON.stringify(editableFields)
      });
      toast.success(`Updated user "${userForm.full_name}" successfully.`);
      setEditingUser(null);
      fetchAdminData();
    } catch (err: any) {
      toast.error(err.message || 'Failed to update user');
    } finally {
      setIsSavingUser(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return;
    setIsDeleting(true);
    try {
      if (confirmDelete.type === 'product') {
        await apiRequest(`/admin/products/${confirmDelete.id}`, { method: 'DELETE' });
        toast.success(`Deleted product "${confirmDelete.label}".`);
      } else {
        await apiRequest(`/admin/users/${confirmDelete.id}`, { method: 'DELETE' });
        toast.success(`Removed user "${confirmDelete.label}".`);
      }
      setConfirmDelete(null);
      fetchAdminData();
    } catch (err: any) {
      toast.error(err.message || 'Delete failed');
    } finally {
      setIsDeleting(false);
    }
  };

  /* ── LIVE MODERATION HANDLERS ─────────────────────────────── */
  const handleEndLiveStream = async (streamId: number) => {
    try {
      await apiRequest(`/live/streams/${streamId}/end`, { method: 'POST' });
      toast.success('Live broadcast terminated by moderator.');
      fetchAdminData();
    } catch (err: any) {
      toast.error(err.message || 'Could not terminate stream');
    }
  };

  const handleToggleFarmerLiveSuspension = async (farmerId: number, suspend: boolean) => {
    try {
      await apiRequest(`/admin/farmers/${farmerId}/live-suspension?suspended=${suspend}`, { method: 'PUT' });
      toast.success(suspend ? 'Farmer live streaming suspended.' : 'Farmer live streaming restored.');
      fetchAdminData();
    } catch (err: any) {
      toast.error(err.message || 'Could not update streaming status');
    }
  };

  const handleResolveLiveReport = async (
    reportId: number,
    options: { status: 'RESOLVED' | 'DISMISSED'; hide_comment?: boolean; end_stream?: boolean; suspend_farmer?: boolean }
  ) => {
    try {
      await apiRequest(`/admin/live/reports/${reportId}`, {
        method: 'PUT',
        body: JSON.stringify({
          status: options.status,
          hide_comment: Boolean(options.hide_comment),
          end_stream: Boolean(options.end_stream),
          suspend_farmer: Boolean(options.suspend_farmer),
          resolution_notes: `Moderated by Admin (${options.status})`
        })
      });
      toast.success('Live report moderation applied.');
      fetchAdminData();
    } catch (err: any) {
      toast.error(err.message || 'Moderation failed');
    }
  };

  const openReportsCount = liveReports.filter((r) => r.status === 'OPEN').length;
  const activeLiveStreamsCount = liveStreams.filter((s) => s.status === 'LIVE').length;
  const pendingProductsCount = productsList.filter((p) => (p.approval_status || 'PENDING') === 'PENDING').length;

  const filteredProducts = productsList.filter((p) => {
    const status = p.approval_status || 'PENDING';
    const statusMatch = productApprovalFilter === 'all' || status === productApprovalFilter;
    const searchMatch =
      !productSearch ||
      p.name.toLowerCase().includes(productSearch.toLowerCase()) ||
      (p.farmer_name || '').toLowerCase().includes(productSearch.toLowerCase()) ||
      p.location.toLowerCase().includes(productSearch.toLowerCase());
    return statusMatch && searchMatch;
  });

  const filteredUsers = usersList.filter((u) => {
    const roleMatch =
      userRoleFilter === 'all' ||
      (userRoleFilter === 'farmer' && u.role === 'farmer') ||
      (userRoleFilter === 'buyer' && u.role === 'buyer') ||
      (userRoleFilter === 'transporter' && (u.role === 'transporter' || u.role === 'delivery_agent')) ||
      (userRoleFilter === 'admin' && u.role === 'admin');

    const searchMatch =
      !userSearch ||
      u.full_name.toLowerCase().includes(userSearch.toLowerCase()) ||
      u.email.toLowerCase().includes(userSearch.toLowerCase());

    return roleMatch && searchMatch;
  });

  return (
    <div className="min-h-screen bg-slate-50/80 pb-28 md:pb-16 antialiased selection:bg-purple-500 selection:text-white">

      {/* ── MOBILE APP HEADER ───────────────────────────────────── */}
      <div className="bg-gradient-to-b from-purple-950 via-slate-900 to-slate-950 text-white pt-4 pb-8 px-4 sm:px-6 lg:px-8 shadow-sm">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-purple-500/20 border border-purple-400/40 flex items-center justify-center text-purple-200 shrink-0 shadow-inner">
                <ShieldCheck className="w-6 h-6 text-purple-300" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-lg sm:text-2xl font-extrabold tracking-tight">
                    Admin Portal
                  </h1>
                  <span className="bg-purple-500/20 text-purple-300 text-[10px] font-bold px-2 py-0.5 rounded-full border border-purple-400/30">
                    Master Console
                  </span>
                </div>
                <p className="text-xs text-slate-300/80 mt-0.5">
                  Item approvals, produce & user governance, escrow splits & diagnostics
                </p>
              </div>
            </div>

            <button
              onClick={fetchAdminData}
              className="inline-flex items-center justify-center gap-1.5 bg-white/10 hover:bg-white/20 text-purple-200 px-3.5 py-2 rounded-2xl text-xs border border-white/20 transition-colors cursor-pointer self-start sm:self-auto"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh Console</span>
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-4 space-y-6 relative z-10">

        {/* ── KPI METRICS CARDS (Mobile 2x2 grid) ─────────────────── */}
        {metrics && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
            <div
              onClick={() => { setActiveTab('products'); setProductApprovalFilter('PENDING'); }}
              className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200/80 shadow-xs cursor-pointer hover:border-amber-400 transition-colors"
            >
              <div className="flex items-center justify-between text-slate-400 text-xs">
                <span className="font-semibold text-slate-500 text-[11px]">Pending Approvals</span>
                <Clock className="w-3.5 h-3.5 text-amber-600" />
              </div>
              <div className="text-lg sm:text-2xl font-extrabold text-amber-600 mt-1">
                {metrics.pending_approvals ?? pendingProductsCount}
              </div>
              <div className="text-[10px] text-slate-500 mt-0.5">
                {metrics.approved_products ?? 0} live of {metrics.total_products} total
              </div>
            </div>

            <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200/80 shadow-xs">
              <div className="flex items-center justify-between text-slate-400 text-xs">
                <span className="font-semibold text-slate-500 text-[11px]">Gross Volume</span>
                <CreditCard className="w-3.5 h-3.5 text-emerald-600" />
              </div>
              <div className="text-lg sm:text-2xl font-extrabold text-emerald-700 mt-1">
                GH₵ {metrics.total_gross_volume_ghs.toFixed(2)}
              </div>
              <div className="text-[10px] text-purple-600/90 font-medium mt-0.5">
                5% Fee: GH₵ {metrics.total_platform_commission_ghs.toFixed(2)}
              </div>
            </div>

            <div
              onClick={() => setActiveTab('users')}
              className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200/80 shadow-xs cursor-pointer hover:border-blue-400 transition-colors"
            >
              <div className="flex items-center justify-between text-slate-400 text-xs">
                <span className="font-semibold text-slate-500 text-[11px]">Total Users</span>
                <Users className="w-3.5 h-3.5 text-blue-600" />
              </div>
              <div className="text-lg sm:text-2xl font-extrabold text-slate-900 mt-1">
                {metrics.total_users}
              </div>
              <div className="text-[10px] text-slate-500 font-medium mt-0.5 truncate">
                {metrics.total_farmers} Farmers · {metrics.total_transporters ?? metrics.total_delivery_agents} Transporters
              </div>
            </div>

            <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200/80 shadow-xs">
              <div className="flex items-center justify-between text-slate-400 text-xs">
                <span className="font-semibold text-slate-500 text-[11px]">Fulfillment</span>
                <ShoppingBag className="w-3.5 h-3.5 text-purple-600" />
              </div>
              <div className="text-lg sm:text-2xl font-extrabold text-slate-900 mt-1">
                {metrics.completed_orders} / {metrics.total_orders}
              </div>
              <div className="text-[10px] text-amber-700 font-medium mt-0.5">
                {metrics.pending_orders} pending fulfillment
              </div>
            </div>
          </div>
        )}

        {/* ── APP SEGMENTED CONTROL TABS ──────────────────────────── */}
        <div className="bg-white p-1 rounded-2xl border border-slate-200/80 shadow-xs flex items-center gap-1 max-w-2xl mx-auto overflow-x-auto scrollbar-none">
          <button
            onClick={() => setActiveTab('products')}
            className={`flex-1 min-w-[100px] py-2 px-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'products'
                ? 'bg-purple-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <Package className="w-3.5 h-3.5 shrink-0" />
            <span>Approvals</span>
            <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-extrabold ${
              activeTab === 'products'
                ? 'bg-purple-700 text-white'
                : pendingProductsCount > 0
                ? 'bg-amber-500 text-white'
                : 'bg-slate-100 text-slate-600'
            }`}>
              {pendingProductsCount > 0 ? `${pendingProductsCount} new` : productsList.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('users')}
            className={`flex-1 min-w-[90px] py-2 px-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'users'
                ? 'bg-purple-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <Users className="w-3.5 h-3.5 shrink-0" />
            <span>Users</span>
            <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-extrabold ${activeTab === 'users' ? 'bg-purple-700 text-white' : 'bg-slate-100 text-slate-600'}`}>
              {usersList.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('live')}
            className={`flex-1 min-w-[100px] py-2 px-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'live'
                ? 'bg-purple-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <Radio className="w-3.5 h-3.5 shrink-0" />
            <span>Live Mod</span>
            {(openReportsCount > 0 || activeLiveStreamsCount > 0) && (
              <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-extrabold ${
                activeTab === 'live'
                  ? 'bg-purple-700 text-white'
                  : openReportsCount > 0
                  ? 'bg-rose-600 text-white'
                  : 'bg-emerald-600 text-white'
              }`}>
                {openReportsCount > 0 ? `${openReportsCount} rpt` : `${activeLiveStreamsCount} live`}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('integrations')}
            className={`flex-1 min-w-[125px] py-2 px-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'integrations'
                ? 'bg-purple-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <Plug className="w-3.5 h-3.5 shrink-0" />
            <span>Paystack & Email</span>
          </button>

          <button
            onClick={() => setActiveTab('ai')}
            className={`flex-1 min-w-[85px] py-2 px-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'ai'
                ? 'bg-purple-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <BrainCircuit className="w-3.5 h-3.5 shrink-0" />
            <span>AI Engine</span>
          </button>

          <button
            onClick={() => setActiveTab('audit')}
            className={`flex-1 min-w-[95px] py-2 px-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'audit'
                ? 'bg-purple-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <FileText className="w-3.5 h-3.5 shrink-0" />
            <span>Audit Trail</span>
          </button>
        </div>

        {/* ── TAB 1: PRODUCE APPROVALS & MODERATION ───────────────── */}
        {activeTab === 'products' && (
          <div className="space-y-4">
            <div className="bg-white p-3 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row gap-2 justify-between items-center">
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search produce, farm or location..."
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:outline-purple-500"
                />
              </div>

              <div className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0 w-full sm:w-auto scrollbar-none">
                {[
                  { key: 'all', label: 'All Items' },
                  { key: 'PENDING', label: `Pending (${pendingProductsCount})` },
                  { key: 'APPROVED', label: 'Approved / Live' },
                  { key: 'REJECTED', label: 'Rejected' }
                ].map((tab) => (
                  <button
                    key={tab.key}
                    onClick={() => setProductApprovalFilter(tab.key)}
                    className={`px-2.5 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 ${
                      productApprovalFilter === tab.key
                        ? 'bg-purple-600 text-white shadow-xs'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {isLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="bg-white rounded-2xl p-4 border border-slate-200 animate-pulse h-24" />
                ))}
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="bg-white rounded-3xl p-10 text-center border border-slate-200/80 shadow-xs max-w-md mx-auto">
                <Package className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                <h3 className="font-extrabold text-slate-800 text-sm">No Produce Items Found</h3>
                <p className="text-xs text-slate-500 mt-1">
                  {productApprovalFilter === 'PENDING'
                    ? 'All farmer submissions have been reviewed.'
                    : 'No produce listings match the current filter.'}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredProducts.map((prod) => {
                  const status = prod.approval_status || 'PENDING';
                  const img =
                    prod.images?.split(',')[0] ||
                    'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=600&q=80';
                  const statusBadge =
                    status === 'APPROVED'
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : status === 'REJECTED'
                      ? 'bg-rose-50 text-rose-700 border-rose-200'
                      : 'bg-amber-50 text-amber-800 border-amber-200';

                  return (
                    <div
                      key={prod.id}
                      className="bg-white rounded-2xl border border-slate-200/80 p-3.5 sm:p-4 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3.5"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <img
                          src={img}
                          alt={prod.name}
                          className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl object-cover shrink-0 bg-slate-100 border border-slate-100"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h4 className="font-bold text-slate-900 text-sm truncate">{prod.name}</h4>
                            <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full border ${statusBadge}`}>
                              {status === 'APPROVED' ? 'LIVE / APPROVED' : status}
                            </span>
                            <span className="text-[10px] font-semibold bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">
                              {prod.category}
                            </span>
                          </div>
                          <div className="text-xs font-extrabold text-emerald-700 mt-1">
                            GH₵ {prod.price_ghs.toFixed(2)}{' '}
                            <span className="text-slate-400 font-normal">/{prod.unit}</span>
                            <span className="text-slate-500 font-medium ml-2">
                              · Qty: {prod.quantity} ({prod.availability_status})
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-2 flex-wrap">
                            <span>Farmer: <strong className="text-slate-700">{prod.farmer_name || `Farmer #${prod.farmer_id}`}</strong></span>
                            <span className="flex items-center gap-0.5 text-slate-400">
                              <MapPin className="w-3 h-3" /> {prod.location}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Admin Moderation & Edit/Delete Controls */}
                      <div className="flex items-center gap-1.5 flex-wrap self-end md:self-center shrink-0">
                        {status !== 'APPROVED' && (
                          <button
                            onClick={() => handleProductApproval(prod.id, 'APPROVED')}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Approve Live</span>
                          </button>
                        )}
                        {status !== 'REJECTED' && (
                          <button
                            onClick={() => handleProductApproval(prod.id, 'REJECTED')}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-bold transition-colors cursor-pointer"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Reject</span>
                          </button>
                        )}
                        <button
                          onClick={() => openEditProduct(prod)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
                          title="Edit Product"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          onClick={() => setConfirmDelete({ type: 'product', id: prod.id, label: prod.name })}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold transition-colors cursor-pointer"
                          title="Delete Product"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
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

        {/* ── TAB 2: USER DIRECTORY & ROLE MANAGEMENT ─────────────── */}
        {activeTab === 'users' && (
          <div className="space-y-4">
            {/* Filter & Search Bar */}
            <div className="bg-white p-3 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row gap-2 justify-between items-center">
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search name or email..."
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:outline-purple-500"
                />
              </div>

              {/* Role filter chips */}
              <div className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0 w-full sm:w-auto scrollbar-none">
                {['all', 'farmer', 'buyer', 'transporter', 'admin'].map((r) => (
                  <button
                    key={r}
                    onClick={() => setUserRoleFilter(r)}
                    className={`px-2.5 py-1 rounded-xl text-xs font-bold capitalize transition-all cursor-pointer ${
                      userRoleFilter === r
                        ? 'bg-purple-600 text-white shadow-xs'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            {/* Users Card List (Mobile-friendly cards) */}
            <div className="space-y-2.5">
              {filteredUsers.map((u) => {
                const isSelf = user?.id === u.id;
                const roleBadgeColor =
                  u.role === 'admin'
                    ? 'bg-purple-50 text-purple-700 border-purple-200'
                    : u.role === 'farmer'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : u.role === 'transporter' || u.role === 'delivery_agent'
                    ? 'bg-blue-50 text-blue-700 border-blue-200'
                    : 'bg-slate-100 text-slate-700 border-slate-200';

                return (
                  <div
                    key={u.id}
                    className="bg-white rounded-2xl border border-slate-200/80 p-3.5 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center font-bold text-sm shrink-0">
                        {u.full_name.charAt(0)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="font-bold text-slate-900 text-sm truncate">{u.full_name}</h4>
                          <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full border ${roleBadgeColor}`}>
                            {u.role === 'delivery_agent' ? 'transporter' : u.role}
                          </span>
                          {!u.is_active && (
                            <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700">
                              Inactive
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500 font-mono truncate">{u.email}</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          Location: {u.location || 'Ghana'} {u.phone_number ? `· ${u.phone_number}` : ''}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap self-end lg:self-center">
                      <span
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-600 capitalize"
                        title="Account roles are permanent and cannot be changed"
                      >
                        <Lock className="w-3 h-3 text-slate-400" />
                        <span>{u.role === 'delivery_agent' ? 'transporter' : u.role}</span>
                      </span>

                      <button
                        onClick={() => openEditUser(u)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>

                      {!isSelf && (
                        <>
                          <button
                            onClick={() => handleToggleUserStatus(u.id, u.is_active)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                              u.is_active
                                ? 'bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-200'
                                : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200'
                            }`}
                          >
                            {u.is_active ? 'Deactivate' : 'Activate'}
                          </button>

                          <button
                            onClick={() => setConfirmDelete({ type: 'user', id: u.id, label: `${u.full_name} (${u.email})` })}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold transition-colors cursor-pointer"
                            title="Remove User"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Remove</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ── TAB 3: AGROCONNECT LIVE MODERATION ───────────────────── */}
        {activeTab === 'live' && (
          <div className="space-y-6">
            {/* Stream & Comment Reports */}
            <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
              <div className="p-4 border-b border-slate-100 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Flag className="w-4 h-4 text-rose-600" />
                  <div>
                    <h3 className="text-sm font-extrabold text-slate-900">Reported Streams & Comments ({liveReports.length})</h3>
                    <p className="text-[11px] text-slate-500">Review viewer reports, hide offensive comments, end streams or suspend hosts</p>
                  </div>
                </div>
                <span className="text-xs font-bold text-rose-600">{openReportsCount} Open</span>
              </div>

              {liveReports.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400">No live stream reports submitted.</div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {liveReports.map((rep) => (
                    <div key={rep.id} className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs">
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                            rep.status === 'OPEN'
                              ? 'bg-rose-50 text-rose-700 border border-rose-200'
                              : 'bg-slate-100 text-slate-600'
                          }`}>
                            {rep.status}
                          </span>
                          <span className="font-bold text-slate-900">{rep.stream_title || `Stream #${rep.stream_id}`}</span>
                          {rep.farm_name && <span className="text-slate-500">· {rep.farm_name}</span>}
                        </div>
                        <p className="text-slate-700 font-medium">Reason: {rep.reason}</p>
                        {rep.comment_text && (
                          <div className="bg-slate-50 border border-slate-200 rounded-xl p-2 text-slate-600 italic">
                            Reported Comment: "{rep.comment_text}"
                          </div>
                        )}
                        <div className="text-[11px] text-slate-400">
                          Reported by {rep.reporter_name || `User #${rep.reporter_id}`}
                        </div>
                      </div>

                      {rep.status === 'OPEN' && (
                        <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                          {rep.comment_id && (
                            <button
                              onClick={() => handleResolveLiveReport(rep.id, { status: 'RESOLVED', hide_comment: true })}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-bold cursor-pointer"
                            >
                              <EyeOff className="w-3.5 h-3.5" /> Hide Comment
                            </button>
                          )}
                          <button
                            onClick={() =>
                              handleResolveLiveReport(rep.id, {
                                status: 'RESOLVED',
                                hide_comment: Boolean(rep.comment_id),
                                end_stream: true,
                                suspend_farmer: true
                              })
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold cursor-pointer"
                          >
                            <Ban className="w-3.5 h-3.5" /> End & Suspend Host
                          </button>
                          <button
                            onClick={() => handleResolveLiveReport(rep.id, { status: 'DISMISSED' })}
                            className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer"
                          >
                            Dismiss
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* All Live & Recent Streams */}
            <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
              <div className="p-4 border-b border-slate-100 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">All Live Sessions ({liveStreams.length})</h3>
                  <p className="text-[11px] text-slate-500">Monitor broadcasts and manage farmer live privileges</p>
                </div>
              </div>

              {liveStreams.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400">No live broadcasts recorded yet.</div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {liveStreams.map((ls) => (
                    <div key={ls.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                            ls.status === 'LIVE'
                              ? 'bg-rose-600 text-white'
                              : ls.status === 'TERMINATED'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-slate-100 text-slate-600'
                          }`}>
                            {ls.status}
                          </span>
                          <span className="font-bold text-slate-900">{ls.title}</span>
                          {ls.farmer_is_suspended && (
                            <span className="text-[10px] font-bold bg-rose-50 text-rose-700 px-2 py-0.5 rounded-full border border-rose-200">
                              Host Suspended
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-1">
                          {ls.farm_name} · {ls.viewer_count} viewers · {ls.attached_products.length} products
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {ls.status === 'LIVE' && (
                          <button
                            onClick={() => handleEndLiveStream(ls.id)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold cursor-pointer"
                          >
                            <PhoneOff className="w-3.5 h-3.5" /> End Stream
                          </button>
                        )}
                        <button
                          onClick={() => handleToggleFarmerLiveSuspension(ls.farmer_id, !ls.farmer_is_suspended)}
                          className={`px-3 py-1.5 rounded-xl font-bold border cursor-pointer ${
                            ls.farmer_is_suspended
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                        >
                          {ls.farmer_is_suspended ? 'Restore Streaming' : 'Suspend Host'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── TAB 4: AI RECOMMENDATIONS ENGINE DIAGNOSTICS ────────── */}
        {activeTab === 'ai' && aiMetrics && (
          <div className="bg-gradient-to-br from-slate-900 via-purple-950 to-slate-950 text-white rounded-3xl p-6 shadow-sm border border-purple-900/60 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BrainCircuit className="w-5 h-5 text-purple-400" />
                <h3 className="font-extrabold text-base">Machine Learning Recommendation Engine</h3>
              </div>
              <span className="text-[11px] font-bold bg-emerald-500/20 text-emerald-300 px-2.5 py-0.5 rounded-full border border-emerald-400/30">
                {aiMetrics.status}
              </span>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div className="bg-white/10 p-3.5 rounded-2xl backdrop-blur-xs">
                <div className="text-slate-400 text-[11px]">Algorithm Pipeline</div>
                <div className="font-bold text-white mt-1">{aiMetrics.model_type}</div>
              </div>
              <div className="bg-white/10 p-3.5 rounded-2xl backdrop-blur-xs">
                <div className="text-slate-400 text-[11px]">Cold-Start Strategy</div>
                <div className="font-bold text-white mt-1">{aiMetrics.cold_start_strategy}</div>
              </div>
              <div className="bg-white/10 p-3.5 rounded-2xl backdrop-blur-xs">
                <div className="text-slate-400 text-[11px]">Precision @ K</div>
                <div className="text-lg font-extrabold text-emerald-400 mt-1">
                  {(aiMetrics.precision_at_k * 100).toFixed(0)}%
                </div>
              </div>
              <div className="bg-white/10 p-3.5 rounded-2xl backdrop-blur-xs">
                <div className="text-slate-400 text-[11px]">Catalog Coverage</div>
                <div className="text-lg font-extrabold text-emerald-400 mt-1">
                  {aiMetrics.catalog_coverage_percent}%
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── TAB 4: AUDIT TRAIL & COMPLIANCE LOGS ─────────────────── */}
        {activeTab === 'audit' && (
          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">Security Audit Logs</h3>
                <p className="text-[11px] text-slate-500">Immutable ledger of sensitive operations and transactions</p>
              </div>
              <span className="text-xs font-semibold text-slate-500">{auditLogs.length} events</span>
            </div>

            <div className="divide-y divide-slate-100 max-h-[60vh] overflow-y-auto">
              {auditLogs.map((log) => (
                <div key={log.id} className="p-3.5 hover:bg-slate-50/50 transition-colors text-xs flex justify-between items-center gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-[11px] bg-slate-100 text-slate-800 px-2 py-0.5 rounded-md">
                        {log.action}
                      </span>
                      <span className="font-mono text-slate-500 text-[11px] truncate">{log.resource}</span>
                    </div>
                    <p className="text-slate-600 text-xs mt-1 truncate">{log.details}</p>
                  </div>
                  <div className="text-right shrink-0 text-[11px] text-slate-400">
                    <div>
                      {log.timestamp
                        ? new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                        : ''}
                    </div>
                    <div className="font-mono text-[10px] text-slate-400">{log.ip_address}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── TAB 4B: PAYSTACK & EMAIL INTEGRATIONS ───────────────── */}
        {activeTab === 'integrations' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Paystack Account Configuration */}
            <div className="bg-white rounded-3xl border border-slate-200 shadow-xs p-5 sm:p-6 space-y-5">
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center border border-emerald-200 shrink-0">
                    <CreditCard className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-extrabold text-slate-900">Paystack Payment Account</h3>
                    <p className="text-[11px] text-slate-500">
                      Configure MoMo & card split payouts, platform fee, and settlement bank account.
                    </p>
                  </div>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wider shrink-0 ${
                    integrationStatus?.paystack_configured
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {integrationStatus?.paystack_configured
                    ? `${integrationStatus.paystack_mode} Ready`
                    : 'Not Set'}
                </span>
              </div>

              <form onSubmit={handleSavePaystack} className="space-y-3.5 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Paystack Public Key</label>
                  <input
                    type="text"
                    value={paystackForm.public_key}
                    onChange={(e) => setPaystackForm({ ...paystackForm, public_key: e.target.value })}
                    placeholder="pk_live_... or pk_test_..."
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono text-xs focus:outline-purple-500"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-bold text-slate-700">Paystack Secret Key</label>
                    {integrationStatus?.paystack_secret_key_masked && (
                      <span className="text-[10px] font-mono text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
                        Saved: {integrationStatus.paystack_secret_key_masked}
                      </span>
                    )}
                  </div>
                  <div className="relative">
                    <KeyRound className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      value={paystackForm.secret_key}
                      onChange={(e) => setPaystackForm({ ...paystackForm, secret_key: e.target.value })}
                      placeholder={
                        integrationStatus?.paystack_configured
                          ? 'Leave blank to keep existing secret key'
                          : 'sk_live_... or sk_test_...'
                      }
                      className="w-full pl-9 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono text-xs focus:outline-purple-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Settlement Business Name</label>
                    <input
                      type="text"
                      value={paystackForm.business_name}
                      onChange={(e) => setPaystackForm({ ...paystackForm, business_name: e.target.value })}
                      placeholder="AgroConnect Ghana Ltd"
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium focus:outline-purple-500"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Platform Commission (%)</label>
                    <input
                      type="number"
                      min="0"
                      max="50"
                      step="0.5"
                      value={paystackForm.commission_percent}
                      onChange={(e) => setPaystackForm({ ...paystackForm, commission_percent: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold focus:outline-purple-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Settlement Bank / MoMo</label>
                    <input
                      type="text"
                      value={paystackForm.settlement_bank}
                      onChange={(e) => setPaystackForm({ ...paystackForm, settlement_bank: e.target.value })}
                      placeholder="e.g. GCB Bank / MTN MoMo"
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium focus:outline-purple-500"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="font-bold text-slate-700">Account Number</label>
                      {integrationStatus?.paystack_account_number_masked && (
                        <span className="text-[10px] font-mono text-slate-500">
                          {integrationStatus.paystack_account_number_masked}
                        </span>
                      )}
                    </div>
                    <input
                      type="text"
                      value={paystackForm.account_number}
                      onChange={(e) => setPaystackForm({ ...paystackForm, account_number: e.target.value })}
                      placeholder={integrationStatus?.paystack_account_number_masked ? 'Update number...' : '024... or bank acc'}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono focus:outline-purple-500"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-2.5 pt-2">
                  <button
                    type="submit"
                    disabled={isSavingPaystack}
                    className="flex-1 py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <Save className="w-4 h-4" />
                    {isSavingPaystack ? 'Saving...' : 'Save Paystack Account'}
                  </button>
                  <button
                    type="button"
                    onClick={handleTestPaystack}
                    disabled={isTestingPaystack}
                    className="py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-xl flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    {isTestingPaystack ? 'Verifying...' : 'Verify Key'}
                  </button>
                </div>
              </form>
            </div>

            {/* System & User Email Account Configuration */}
            <div className="bg-white rounded-3xl border border-slate-200 shadow-xs p-5 sm:p-6 space-y-5">
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-purple-50 text-purple-700 flex items-center justify-center border border-purple-200 shrink-0">
                    <Mail className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-extrabold text-slate-900">Email Account (SMTP & IMAP)</h3>
                    <p className="text-[11px] text-slate-500">
                      Power OTP codes, order receipts, product alerts, and two-way user email inbox.
                    </p>
                  </div>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wider shrink-0 ${
                    integrationStatus?.email_configured
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {integrationStatus?.email_configured ? 'SMTP Connected' : 'Setup Needed'}
                </span>
              </div>

              {/* Quick Provider Presets */}
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className="font-bold text-slate-500 mr-1">Quick Presets:</span>
                <button
                  type="button"
                  onClick={() =>
                    setEmailForm((prev) => ({
                      ...prev,
                      smtp_host: 'smtp.gmail.com',
                      smtp_port: '465',
                      imap_host: 'imap.gmail.com',
                      imap_port: '993'
                    }))
                  }
                  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-purple-50 hover:text-purple-700 font-semibold text-slate-700 transition-colors cursor-pointer"
                >
                  Gmail (SSL 465)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setEmailForm((prev) => ({
                      ...prev,
                      smtp_host: 'smtp-relay.brevo.com',
                      smtp_port: '2525',
                      imap_host: '',
                      imap_port: '993'
                    }))
                  }
                  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-purple-50 hover:text-purple-700 font-semibold text-slate-700 transition-colors cursor-pointer"
                >
                  Brevo Relay (2525)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setEmailForm((prev) => ({
                      ...prev,
                      smtp_host: 'smtp.zoho.com',
                      smtp_port: '465',
                      imap_host: 'imap.zoho.com',
                      imap_port: '993'
                    }))
                  }
                  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-purple-50 hover:text-purple-700 font-semibold text-slate-700 transition-colors cursor-pointer"
                >
                  Zoho Mail
                </button>
              </div>

              <form onSubmit={handleSaveEmail} className="space-y-3.5 text-xs">
                <div className="grid grid-cols-3 gap-2.5">
                  <div className="col-span-2">
                    <label className="block font-bold text-slate-700 mb-1">SMTP Host (Outgoing)</label>
                    <input
                      type="text"
                      value={emailForm.smtp_host}
                      onChange={(e) => setEmailForm({ ...emailForm, smtp_host: e.target.value })}
                      placeholder="smtp.gmail.com"
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono text-xs focus:outline-purple-500"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">SMTP Port</label>
                    <input
                      type="number"
                      value={emailForm.smtp_port}
                      onChange={(e) => setEmailForm({ ...emailForm, smtp_port: e.target.value })}
                      className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono text-xs focus:outline-purple-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Email Login Username</label>
                    <input
                      type="email"
                      value={emailForm.smtp_user}
                      onChange={(e) => setEmailForm({ ...emailForm, smtp_user: e.target.value })}
                      placeholder="support@agroconnect.gh"
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium focus:outline-purple-500"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="font-bold text-slate-700">SMTP App Password</label>
                      {integrationStatus?.smtp_password_configured && (
                        <span className="text-[10px] font-bold text-emerald-700">Saved</span>
                      )}
                    </div>
                    <input
                      type="password"
                      value={emailForm.smtp_password}
                      onChange={(e) => setEmailForm({ ...emailForm, smtp_password: e.target.value })}
                      placeholder={
                        integrationStatus?.smtp_password_configured ? 'Keep existing password' : 'App password...'
                      }
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono focus:outline-purple-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div className="col-span-2">
                    <label className="block font-bold text-slate-700 mb-1">IMAP Host (Incoming Replies)</label>
                    <input
                      type="text"
                      value={emailForm.imap_host}
                      onChange={(e) => setEmailForm({ ...emailForm, imap_host: e.target.value })}
                      placeholder="imap.gmail.com"
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono text-xs focus:outline-purple-500"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">IMAP Port</label>
                    <input
                      type="number"
                      value={emailForm.imap_port}
                      onChange={(e) => setEmailForm({ ...emailForm, imap_port: e.target.value })}
                      className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono text-xs focus:outline-purple-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Sender Display Name</label>
                    <input
                      type="text"
                      value={emailForm.from_name}
                      onChange={(e) => setEmailForm({ ...emailForm, from_name: e.target.value })}
                      placeholder="AgroConnect Ghana"
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium focus:outline-purple-500"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">From Email Address</label>
                    <input
                      type="email"
                      value={emailForm.from_email}
                      onChange={(e) => setEmailForm({ ...emailForm, from_email: e.target.value })}
                      placeholder="noreply@agroconnect.gh"
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium focus:outline-purple-500"
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2 pt-1 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={emailForm.enabled}
                    onChange={(e) => setEmailForm({ ...emailForm, enabled: e.target.checked })}
                    className="rounded text-purple-600 focus:ring-purple-500"
                  />
                  <span className="font-semibold text-slate-700">
                    Enable live outbound & inbound email dispatching
                  </span>
                </label>

                <div className="flex flex-wrap gap-2.5 pt-1">
                  <button
                    type="submit"
                    disabled={isSavingEmail}
                    className="flex-1 py-2.5 px-4 bg-purple-600 hover:bg-purple-700 text-white font-bold rounded-xl shadow-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <Save className="w-4 h-4" />
                    {isSavingEmail ? 'Saving...' : 'Save Email Account'}
                  </button>
                  <button
                    type="button"
                    onClick={handleSyncEmails}
                    disabled={isSyncingEmails}
                    className="py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-xl flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <RefreshCw className={`w-4 h-4 ${isSyncingEmails ? 'animate-spin' : ''}`} />
                    {isSyncingEmails ? 'Syncing...' : 'Sync Inbox'}
                  </button>
                </div>
              </form>

              {/* Send Test Email Box */}
              <div className="pt-3 border-t border-slate-100 space-y-2">
                <label className="text-[11px] font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1.5">
                  <Server className="w-3.5 h-3.5 text-purple-600" />
                  Send Verification Test Email
                </label>
                <div className="flex gap-2">
                  <input
                    type="email"
                    value={testEmailAddress}
                    onChange={(e) => setTestEmailAddress(e.target.value)}
                    placeholder="recipient@example.com"
                    className="flex-1 px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-purple-500"
                  />
                  <button
                    type="button"
                    onClick={handleTestEmail}
                    disabled={isTestingEmail}
                    className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer disabled:opacity-60 shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {isTestingEmail ? 'Sending...' : 'Send Test'}
                  </button>
                </div>
                {emailTestResult && (
                  <div
                    className={`p-3 rounded-xl text-[11px] leading-relaxed border ${
                      emailTestResult.success
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        : 'bg-rose-50 border-rose-200 text-rose-900'
                    }`}
                  >
                    {emailTestResult.message}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ── MODAL: EDIT PRODUCT ──────────────────────────────────── */}
      {editingProduct && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full max-w-lg rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-4">
            <div className="w-10 h-1 bg-slate-300 rounded-full mx-auto sm:hidden" />
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center">
                  <Edit2 className="w-4 h-4" />
                </div>
                <h3 className="font-extrabold text-slate-900 text-base">Edit Produce Listing</h3>
              </div>
              <button onClick={() => setEditingProduct(null)} className="p-1 rounded-xl text-slate-400 hover:bg-slate-100">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-700 font-bold mb-1">Produce Name</label>
                <input
                  type="text"
                  required
                  value={prodForm.name}
                  onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 font-medium focus:outline-purple-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-slate-700 font-bold mb-1">Category</label>
                  <select
                    value={prodForm.category}
                    onChange={(e) => setProdForm({ ...prodForm, category: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 font-medium"
                  >
                    <option value="Vegetables">Vegetables</option>
                    <option value="Tubers & Roots">Tubers & Roots</option>
                    <option value="Fruits">Fruits</option>
                    <option value="Grains & Cereals">Grains & Cereals</option>
                    <option value="Spices">Spices</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">Approval Status</label>
                  <select
                    value={prodForm.approval_status}
                    onChange={(e) => setProdForm({ ...prodForm, approval_status: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 font-bold"
                  >
                    <option value="PENDING">Pending Review</option>
                    <option value="APPROVED">Approved (Live)</option>
                    <option value="REJECTED">Rejected</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-slate-700 font-bold mb-1">Price (GH₵)</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={prodForm.priceGhs}
                    onChange={(e) => setProdForm({ ...prodForm, priceGhs: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 font-medium"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-bold mb-1">Stock Qty</label>
                  <input
                    type="number"
                    step="0.5"
                    required
                    value={prodForm.quantity}
                    onChange={(e) => setProdForm({ ...prodForm, quantity: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 font-medium"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-bold mb-1">Unit</label>
                  <input
                    type="text"
                    required
                    value={prodForm.unit}
                    onChange={(e) => setProdForm({ ...prodForm, unit: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 font-medium"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-slate-700 font-bold mb-1">Location</label>
                  <input
                    type="text"
                    required
                    value={prodForm.location}
                    onChange={(e) => setProdForm({ ...prodForm, location: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 font-medium"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-bold mb-1">Availability</label>
                  <select
                    value={prodForm.availability_status}
                    onChange={(e) => setProdForm({ ...prodForm, availability_status: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 font-medium"
                  >
                    <option value="available">Available</option>
                    <option value="out_of_stock">Out of Stock</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1">Description</label>
                <textarea
                  rows={2}
                  value={prodForm.description}
                  onChange={(e) => setProdForm({ ...prodForm, description: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 font-medium"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingProduct(null)}
                  className="flex-1 py-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingProduct}
                  className="flex-1 py-2.5 rounded-2xl bg-purple-600 hover:bg-purple-700 text-white font-bold shadow-md disabled:opacity-60 cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Check className="w-4 h-4" />
                  <span>{isSavingProduct ? 'Saving...' : 'Save Changes'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── MODAL: EDIT USER ─────────────────────────────────────── */}
      {editingUser && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full max-w-lg rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-4">
            <div className="w-10 h-1 bg-slate-300 rounded-full mx-auto sm:hidden" />
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center">
                  <Edit2 className="w-4 h-4" />
                </div>
                <h3 className="font-extrabold text-slate-900 text-base">Edit User Account</h3>
              </div>
              <button onClick={() => setEditingUser(null)} className="p-1 rounded-xl text-slate-400 hover:bg-slate-100">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveUser} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-700 font-bold mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={userForm.full_name}
                  onChange={(e) => setUserForm({ ...userForm, full_name: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 font-medium focus:outline-purple-500"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1">Email Address</label>
                <input
                  type="email"
                  required
                  value={userForm.email}
                  onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 font-medium focus:outline-purple-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-slate-700 font-bold mb-1">Phone Number</label>
                  <input
                    type="text"
                    value={userForm.phone_number}
                    onChange={(e) => setUserForm({ ...userForm, phone_number: e.target.value })}
                    placeholder="e.g. 0240000000"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 font-medium"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-bold mb-1">Account Role (Locked)</label>
                  <div className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-100 text-slate-600 font-bold flex items-center gap-1.5 capitalize">
                    <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>{userForm.role}</span>
                  </div>
                  <p className="text-[10px] text-slate-500 mt-1">
                    Roles are permanent and cannot be modified.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-slate-700 font-bold mb-1">Location / Region</label>
                  <input
                    type="text"
                    value={userForm.location}
                    onChange={(e) => setUserForm({ ...userForm, location: e.target.value })}
                    list="ghana-regions-admin-edit"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 font-medium"
                  />
                  <datalist id="ghana-regions-admin-edit">
                    {GHANA_REGIONS_LIST.map((r) => (
                      <option key={r.name} value={`${r.capital}, ${r.name} Region`} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block text-slate-700 font-bold mb-1">Ghana Card / National ID</label>
                  <input
                    type="text"
                    value={userForm.national_id}
                    onChange={(e) => setUserForm({ ...userForm, national_id: e.target.value })}
                    placeholder="GHA-XXXXXXXXX-X"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 font-mono"
                  />
                </div>
              </div>

              <div className="flex items-center gap-6 pt-1">
                <label className="flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={userForm.is_active}
                    disabled={user?.id === editingUser.id}
                    onChange={(e) => setUserForm({ ...userForm, is_active: e.target.checked })}
                    className="rounded accent-purple-600"
                  />
                  <span>Active Account</span>
                </label>

                <label className="flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={userForm.is_verified}
                    onChange={(e) => setUserForm({ ...userForm, is_verified: e.target.checked })}
                    className="rounded accent-emerald-600"
                  />
                  <span>Verified Badge</span>
                </label>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="flex-1 py-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingUser}
                  className="flex-1 py-2.5 rounded-2xl bg-purple-600 hover:bg-purple-700 text-white font-bold shadow-md disabled:opacity-60 cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Check className="w-4 h-4" />
                  <span>{isSavingUser ? 'Saving...' : 'Save User'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── MODAL: CONFIRM DELETE ────────────────────────────────── */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-sm rounded-3xl shadow-2xl p-6 space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div className="text-center">
              <h3 className="font-extrabold text-slate-900 text-base">
                {confirmDelete.type === 'product' ? 'Delete Produce Listing?' : 'Remove User Account?'}
              </h3>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                Are you sure you want to permanently remove{' '}
                <strong className="text-slate-800">{confirmDelete.label}</strong>? This action cannot be undone.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setConfirmDelete(null)}
                disabled={isDeleting}
                className="flex-1 py-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmDelete}
                disabled={isDeleting}
                className="flex-1 py-2.5 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-md disabled:opacity-60 cursor-pointer"
              >
                {isDeleting ? 'Removing...' : 'Yes, Remove'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

'use client';

import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  TrendingUp,
  Users,
  ShoppingBag,
  CreditCard,
  BrainCircuit,
  Lock,
  Search,
  CheckCircle2,
  XCircle,
  FileText,
  UserCheck,
  Truck,
  Sprout,
  Filter,
  RefreshCw,
  Clock,
  Sparkles
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../api';
import { User, AuditLog } from '../types';

export const AdminPage: React.FC = () => {
  const { user } = useAuth();
  const toast = useToast();
  const [metrics, setMetrics] = useState<any>(null);
  const [aiMetrics, setAiMetrics] = useState<any>(null);
  const [usersList, setUsersList] = useState<User[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [activeTab, setActiveTab] = useState<'users' | 'ai' | 'audit'>('users');
  const [userRoleFilter, setUserRoleFilter] = useState<string>('all');
  const [userSearch, setUserSearch] = useState<string>('');

  const fetchAdminData = async () => {
    if (!user || user.role !== 'admin') {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    try {
      const [m, ai, u, a] = await Promise.all([
        apiRequest<any>('/admin/metrics'),
        apiRequest<any>('/recommendations/metrics'),
        apiRequest<User[]>('/admin/users'),
        apiRequest<AuditLog[]>('/admin/audit-logs?limit=40')
      ]);
      setMetrics(m);
      setAiMetrics(ai);
      setUsersList(u);
      setAuditLogs(a);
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

  const handleChangeRole = async (userId: number, newRole: string) => {
    try {
      await apiRequest(`/admin/users/${userId}/role?role=${newRole}`, {
        method: 'PUT'
      });
      toast.success(`User role updated to ${newRole}.`);
      fetchAdminData();
    } catch (err: any) {
      toast.error(err.message || 'Role change failed');
    }
  };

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
                  Platform governance, Paystack split revenue, AI diagnostics & user access controls
                </p>
              </div>
            </div>

            <button
              onClick={fetchAdminData}
              className="inline-flex items-center justify-center gap-1.5 bg-white/10 hover:bg-white/20 text-purple-200 px-3.5 py-2 rounded-2xl text-xs border border-white/20 transition-colors cursor-pointer self-start sm:self-auto"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh Metrics</span>
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-4 space-y-6 relative z-10">

        {/* ── KPI METRICS CARDS (Mobile 2x2 grid) ─────────────────── */}
        {metrics && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
            <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200/80 shadow-xs">
              <div className="flex items-center justify-between text-slate-400 text-xs">
                <span className="font-semibold text-slate-500 text-[11px]">Gross Volume</span>
                <CreditCard className="w-3.5 h-3.5 text-emerald-600" />
              </div>
              <div className="text-lg sm:text-2xl font-extrabold text-emerald-700 mt-1">
                GH₵ {metrics.total_gross_volume_ghs.toFixed(2)}
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5">Paystack Escrow transactions</div>
            </div>

            <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200/80 shadow-xs">
              <div className="flex items-center justify-between text-slate-400 text-xs">
                <span className="font-semibold text-slate-500 text-[11px]">Commission (5%)</span>
                <TrendingUp className="w-3.5 h-3.5 text-purple-600" />
              </div>
              <div className="text-lg sm:text-2xl font-extrabold text-purple-700 mt-1">
                GH₵ {metrics.total_platform_commission_ghs.toFixed(2)}
              </div>
              <div className="text-[10px] text-purple-600/80 font-medium mt-0.5">Retained platform revenues</div>
            </div>

            <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200/80 shadow-xs">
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
                <ShoppingBag className="w-3.5 h-3.5 text-amber-600" />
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
        <div className="bg-white p-1 rounded-2xl border border-slate-200/80 shadow-xs flex items-center gap-1 max-w-md mx-auto">
          <button
            onClick={() => setActiveTab('users')}
            className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'users'
                ? 'bg-purple-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Users</span>
            <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-extrabold ${activeTab === 'users' ? 'bg-purple-700 text-white' : 'bg-slate-100 text-slate-600'}`}>
              {usersList.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('ai')}
            className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'ai'
                ? 'bg-purple-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <BrainCircuit className="w-3.5 h-3.5" />
            <span>AI Diagnostics</span>
          </button>

          <button
            onClick={() => setActiveTab('audit')}
            className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'audit'
                ? 'bg-purple-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Audit Trail</span>
          </button>
        </div>

        {/* ── TAB 1: USER DIRECTORY & ROLE MANAGEMENT ─────────────── */}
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
                    className="bg-white rounded-2xl border border-slate-200/80 p-3.5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center font-bold text-sm shrink-0">
                        {u.full_name.charAt(0)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h4 className="font-bold text-slate-900 text-sm truncate">{u.full_name}</h4>
                          <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full border ${roleBadgeColor}`}>
                            {u.role === 'delivery_agent' ? 'transporter' : u.role}
                          </span>
                        </div>
                        <div className="text-xs text-slate-500 font-mono truncate">{u.email}</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">Location: {u.location || 'Ghana'}</div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-center">
                      <select
                        value={u.role === 'delivery_agent' ? 'transporter' : u.role}
                        onChange={(e) => handleChangeRole(u.id, e.target.value)}
                        className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-purple-500"
                      >
                        <option value="buyer">Buyer</option>
                        <option value="farmer">Farmer</option>
                        <option value="transporter">Transporter</option>
                        <option value="admin">Admin</option>
                      </select>

                      <button
                        onClick={() => handleToggleUserStatus(u.id, u.is_active)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                          u.is_active
                            ? 'bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200'
                            : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200'
                        }`}
                      >
                        {u.is_active ? 'Deactivate' : 'Activate'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ── TAB 2: AI RECOMMENDATIONS ENGINE DIAGNOSTICS ────────── */}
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

        {/* ── TAB 3: AUDIT TRAIL & COMPLIANCE LOGS ─────────────────── */}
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
                    <div>{new Date(log.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
                    <div className="font-mono text-[10px] text-slate-400">{log.ip_address}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

      </div>
    </div>
  );
};

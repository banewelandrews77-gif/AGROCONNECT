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
  FileText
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

  return (
    <div className="min-h-screen bg-slate-50 py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Header */}
        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/80 shadow-xs flex justify-between items-center">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-50 text-purple-800 text-xs font-semibold mb-2 border border-purple-200">
              <ShieldCheck className="w-3.5 h-3.5 text-purple-600" />
              Administrative Governance & Security • PRD Section 18 & 19
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              Platform Administration Console
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Comprehensive marketplace oversight, financial split monitoring, AI recommendation diagnostics, and security audit logs.
            </p>
          </div>
        </div>

        {/* Financial & Operational KPI Cards (PRD Section 18: Reports) */}
        {metrics && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
              <div className="text-xs text-slate-500 font-medium">Gross Marketplace Volume</div>
              <div className="text-2xl font-extrabold text-emerald-700 mt-1">
                GH₵ {metrics.total_gross_volume_ghs.toFixed(2)}
              </div>
              <div className="text-[11px] text-slate-400 mt-1">Paid through Paystack</div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
              <div className="text-xs text-slate-500 font-medium">Platform Commission (5%)</div>
              <div className="text-2xl font-extrabold text-purple-700 mt-1">
                GH₵ {metrics.total_platform_commission_ghs.toFixed(2)}
              </div>
              <div className="text-[11px] text-slate-400 mt-1">Marketplace revenues retained</div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
              <div className="text-xs text-slate-500 font-medium">Platform Registered Users</div>
              <div className="text-2xl font-extrabold text-slate-900 mt-1">
                {metrics.total_users}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                {metrics.total_farmers} Farmers • {metrics.total_buyers} Buyers • {metrics.total_delivery_agents} Agents
              </div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
              <div className="text-xs text-slate-500 font-medium">Order Fulfillment</div>
              <div className="text-2xl font-extrabold text-blue-700 mt-1">
                {metrics.completed_orders} / {metrics.total_orders}
              </div>
              <div className="text-[11px] text-amber-600 mt-1">
                {metrics.pending_orders} pending orders
              </div>
            </div>
          </div>
        )}

        {/* AI Recommendation Engine Diagnostics (PRD Section 17 & 17.5) */}
        {aiMetrics && (
          <div className="bg-gradient-to-br from-slate-900 to-emerald-950 text-white rounded-3xl p-6 sm:p-8 shadow-md border border-slate-800">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <BrainCircuit className="w-6 h-6 text-emerald-400" />
                <h3 className="text-lg font-bold">AI Recommendation Engine Evaluation (PRD Section 17.5)</h3>
              </div>
              <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                {aiMetrics.status}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs mt-4">
              <div className="bg-white/10 p-4 rounded-2xl backdrop-blur-xs">
                <div className="text-slate-400">Algorithm Pipeline</div>
                <div className="font-bold text-white mt-1">{aiMetrics.model_type}</div>
              </div>

              <div className="bg-white/10 p-4 rounded-2xl backdrop-blur-xs">
                <div className="text-slate-400">Cold-Start Strategy</div>
                <div className="font-bold text-white mt-1">{aiMetrics.cold_start_strategy}</div>
              </div>

              <div className="bg-white/10 p-4 rounded-2xl backdrop-blur-xs">
                <div className="text-slate-400">Precision @ K Metric</div>
                <div className="text-xl font-extrabold text-emerald-400 mt-1">
                  {(aiMetrics.precision_at_k * 100).toFixed(0)}%
                </div>
              </div>

              <div className="bg-white/10 p-4 rounded-2xl backdrop-blur-xs">
                <div className="text-slate-400">Catalog Coverage</div>
                <div className="text-xl font-extrabold text-emerald-400 mt-1">
                  {aiMetrics.catalog_coverage_percent}%
                </div>
              </div>
            </div>
          </div>
        )}

        {/* User Directory & Role Management */}
        <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-6 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">User Directory & Role Access Controls</h2>
              <p className="text-xs text-slate-500">Manage account activation, permissions, and roles</p>
            </div>
            <span className="text-xs font-semibold text-slate-500">{usersList.length} total users</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] tracking-wider font-semibold">
                <tr>
                  <th className="px-6 py-3">Name</th>
                  <th className="px-6 py-3">Email</th>
                  <th className="px-6 py-3">Role</th>
                  <th className="px-6 py-3">Location</th>
                  <th className="px-6 py-3">Status</th>
                  <th className="px-6 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {usersList.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/50">
                    <td className="px-6 py-3.5 font-semibold text-slate-900">{u.full_name}</td>
                    <td className="px-6 py-3.5 font-mono text-slate-500">{u.email}</td>
                    <td className="px-6 py-3.5">
                      <select
                        value={u.role}
                        onChange={(e) => handleChangeRole(u.id, e.target.value)}
                        className="px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold"
                      >
                        <option value="buyer">buyer</option>
                        <option value="farmer">farmer</option>
                        <option value="delivery_agent">delivery_agent</option>
                        <option value="admin">admin</option>
                      </select>
                    </td>
                    <td className="px-6 py-3.5 text-slate-500">{u.location || 'Takoradi'}</td>
                    <td className="px-6 py-3.5">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          u.is_active
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-rose-50 text-rose-700'
                        }`}
                      >
                        {u.is_active ? 'Active' : 'Deactivated'}
                      </span>
                    </td>
                    <td className="px-6 py-3.5">
                      <button
                        onClick={() => handleToggleUserStatus(u.id, u.is_active)}
                        className={`text-[11px] font-semibold hover:underline ${
                          u.is_active ? 'text-rose-600' : 'text-emerald-600'
                        }`}
                      >
                        {u.is_active ? 'Deactivate' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Security Audit Logging Stream (PRD Section 19) */}
        <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-6 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Lock className="w-4 h-4 text-slate-600" />
                Security Audit Log Stream (PRD Section 19)
              </h2>
              <p className="text-xs text-slate-500">
                Immutable security event recording: USER_LOGIN, ORDER_CREATED, PAYMENT_UPDATED, DELIVERY_UPDATED
              </p>
            </div>
            <span className="text-xs font-semibold text-slate-500">{auditLogs.length} recent events</span>
          </div>

          <div className="overflow-x-auto max-h-96">
            <table className="w-full text-left text-xs font-mono">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] tracking-wider font-sans font-semibold sticky top-0">
                <tr>
                  <th className="px-6 py-3">Timestamp</th>
                  <th className="px-6 py-3">Action</th>
                  <th className="px-6 py-3">User</th>
                  <th className="px-6 py-3">Resource</th>
                  <th className="px-6 py-3">IP Address</th>
                  <th className="px-6 py-3">Details</th>
                  <th className="px-6 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/50">
                    <td className="px-6 py-2.5 text-slate-400 text-[11px]">
                      {new Date(log.timestamp).toLocaleTimeString()}
                    </td>
                    <td className="px-6 py-2.5 font-bold text-slate-800">{log.action}</td>
                    <td className="px-6 py-2.5 text-slate-600 truncate max-w-xs">{log.user_email}</td>
                    <td className="px-6 py-2.5 text-slate-500">{log.resource}</td>
                    <td className="px-6 py-2.5 text-slate-400">{log.ip_address}</td>
                    <td className="px-6 py-2.5 text-slate-600 max-w-sm truncate">{log.details}</td>
                    <td className="px-6 py-2.5">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          log.status === 'SUCCESS'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-rose-50 text-rose-700'
                        }`}
                      >
                        {log.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};


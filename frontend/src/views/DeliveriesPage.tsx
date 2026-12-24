'use client';

import React, { useState, useEffect } from 'react';
import {
  Truck,
  MapPin,
  CheckCircle2,
  Clock,
  Navigation,
  ChevronRight,
  ShieldCheck,
  AlertCircle,
  Globe2,
  Filter,
  Radio,
  Play,
  RotateCcw,
  Check,
  UserCheck,
  PackageCheck,
  Phone,
  Mail,
  Store,
  User as UserIcon,
  XCircle
} from 'lucide-react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../api';
import { Delivery } from '../types';
import { resolveGhanaLocation, GHANA_REGIONS } from '../utils/ghanaGeo';

const DeliveryMap = dynamic(
  () => import('../components/DeliveryMap').then((mod) => mod.DeliveryMap),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-64 sm:h-80 bg-slate-100 rounded-3xl flex items-center justify-center text-slate-400 text-xs sm:text-sm animate-pulse border border-slate-200">
        Loading OpenStreetMap GPS Tracker...
      </div>
    ),
  }
);

const STATUS_STEPS = ['ASSIGNED', 'ACCEPTED', 'PICKED_UP', 'IN_TRANSIT', 'DELIVERED'];

export const DeliveriesPage: React.FC = () => {
  const { user } = useAuth();
  const toast = useToast();
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [selectedDelivery, setSelectedDelivery] = useState<Delivery | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const [isSimulating, setIsSimulating] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [filterRegion, setFilterRegion] = useState<string>('All');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [respondingId, setRespondingId] = useState<number | null>(null);

  const isTransporterOrAdmin =
    user?.role === 'delivery_agent' || user?.role === 'transporter' || user?.role === 'admin';

  const getRequestedDeliveryId = (): number | null => {
    if (typeof window === 'undefined') return null;
    const param = new URLSearchParams(window.location.search).get('delivery_id');
    return param && !Number.isNaN(Number(param)) ? Number(param) : null;
  };

  const fetchDeliveries = async () => {
    setIsLoading(true);
    try {
      const data = await apiRequest<Delivery[]>('/deliveries');
      const safeDeliveries = Array.isArray(data) ? data : [];
      setDeliveries(safeDeliveries);
      const requestedId = getRequestedDeliveryId();
      if (requestedId) {
        const requestedMatch = safeDeliveries.find((d) => d.id === requestedId);
        if (requestedMatch) {
          setSelectedDelivery(requestedMatch);
          return;
        }
      }
      if (safeDeliveries.length > 0 && !selectedDelivery) {
        setSelectedDelivery(safeDeliveries[0]);
      }
    } catch (err: any) {
      if (!err?.message?.includes('authenticated')) {
        console.error('Failed to load transporter dispatches:', err);
      }
      setDeliveries([]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchDeliveries();

    // Auto-polling every 4 seconds for live updates
    const pollTimer = setInterval(() => {
      apiRequest<Delivery[]>('/deliveries')
        .then((data) => {
          setDeliveries(data);
          setSelectedDelivery((current) => {
            if (!current) return data[0] || null;
            return data.find((d) => d.id === current.id) || current;
          });
        })
        .catch(() => {});
    }, 4000);

    return () => clearInterval(pollTimer);
  }, []);

  const handleRespondDelivery = async (deliveryId: number, decision: 'ACCEPT' | 'DECLINE') => {
    setRespondingId(deliveryId);
    try {
      const updated = await apiRequest<Delivery>(`/deliveries/${deliveryId}/respond`, {
        method: 'POST',
        body: JSON.stringify({
          decision,
          reason: decision === 'DECLINE' ? 'Declined from Transporter Hub' : undefined
        })
      });
      setSelectedDelivery(updated);
      await fetchDeliveries();
      toast.success(
        decision === 'ACCEPT'
          ? 'Delivery accepted! Buyer and dispatch status updated.'
          : 'Delivery offer declined.',
        decision === 'ACCEPT' ? 'Dispatch Accepted' : 'Dispatch Declined'
      );
    } catch (err: any) {
      toast.error(err.message || `Failed to ${decision.toLowerCase()} delivery`);
    } finally {
      setRespondingId(null);
    }
  };

  const handleUpdateStatus = async (deliveryId: number, nextStatus: string) => {
    if (nextStatus === 'ACCEPTED') {
      await handleRespondDelivery(deliveryId, 'ACCEPT');
      return;
    }
    try {
      const updated = await apiRequest<Delivery>(`/deliveries/${deliveryId}/status`, {
        method: 'PUT',
        body: JSON.stringify({ status: nextStatus })
      });
      setSelectedDelivery(updated);
      fetchDeliveries();
      toast.success(`Transporter dispatch stage updated to ${nextStatus}`, 'Dispatch Progress');
    } catch (err: any) {
      toast.error(err.message || 'Status transition failed');
    }
  };

  // Live GPS Broadcast using physical device geolocation API
  const handleBroadcastDeviceGps = (deliveryId: number) => {
    if (!navigator.geolocation) {
      toast.error('Geolocation is not supported by your browser or mobile device');
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const lat = pos.coords.latitude;
          const lng = pos.coords.longitude;
          const updated = await apiRequest<Delivery>(`/deliveries/${deliveryId}/status`, {
            method: 'PUT',
            body: JSON.stringify({
              status: selectedDelivery?.status || 'IN_TRANSIT',
              current_lat: lat,
              current_lng: lng,
              location_name: 'Live Device GPS Fix (Transporter Device)',
              notes: `Transporter broadcasted physical device coordinates`
            })
          });
          setSelectedDelivery(updated);
          fetchDeliveries();
          toast.success(`Live GPS broadcasted: ${lat.toFixed(4)}, ${lng.toFixed(4)}`, 'Location Fix Acquired');
        } catch (err: any) {
          toast.error(err.message || 'Failed to record device coordinates');
        } finally {
          setIsLocating(false);
        }
      },
      (err) => {
        setIsLocating(false);
        toast.error(`Could not acquire device GPS: ${err.message}`, 'GPS Signal Lost');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  // Automated live simulation along road coordinates for test demonstrations
  const handleSimulateLiveDrive = async (deliveryId: number) => {
    if (isSimulating) return;
    setIsSimulating(true);

    const waypoints = [
      { lat: 4.8872, lng: -1.7745, status: 'ACCEPTED', name: 'Farm Gate Loading (Mpohor Farm)' },
      { lat: 4.8910, lng: -1.7680, status: 'PICKED_UP', name: 'Agona Nkwanta Checkpoint (Produce Picked Up)' },
      { lat: 4.8985, lng: -1.7630, status: 'IN_TRANSIT', name: 'Highway Expressway' },
      { lat: 4.8936, lng: -1.7583, status: 'IN_TRANSIT', name: 'Market Central Circle' },
      { lat: 4.9080, lng: -1.7690, status: 'IN_TRANSIT', name: 'Hospital Bypass Arterial' },
      { lat: 4.9125, lng: -1.7725, status: 'DELIVERED', name: 'Buyer Doorstep / Distribution Depot' }
    ];

    for (let i = 0; i < waypoints.length; i++) {
      const wp = waypoints[i];
      try {
        const updated = await apiRequest<Delivery>(`/deliveries/${deliveryId}/status`, {
          method: 'PUT',
          body: JSON.stringify({
            status: wp.status,
            current_lat: wp.lat,
            current_lng: wp.lng,
            location_name: wp.name,
            notes: `Waypoint: ${wp.name}`
          })
        });
        setSelectedDelivery(updated);
      } catch (err) {
        console.error('Simulation step error:', err);
      }
      if (i < waypoints.length - 1) {
        await new Promise((resolve) => setTimeout(resolve, 2000));
      }
    }
    fetchDeliveries();
    setIsSimulating(false);
    toast.success('Simulation run completed successfully!', 'Route Finished');
  };

  // Filter deliveries by region and status
  const filteredDeliveries = deliveries.filter((d) => {
    const regionMatch =
      filterRegion === 'All' ||
      d.pickup_location.toLowerCase().includes(filterRegion.toLowerCase()) ||
      d.delivery_location.toLowerCase().includes(filterRegion.toLowerCase());

    const statusMatch =
      statusFilter === 'ALL' ||
      (statusFilter === 'ACTIVE' && d.status !== 'DELIVERED' && d.status !== 'DECLINED') ||
      (statusFilter === 'DELIVERED' && d.status === 'DELIVERED') ||
      (statusFilter === 'DECLINED' && (d.status === 'DECLINED' || d.my_response === 'DECLINED'));

    return regionMatch && statusMatch;
  });

  const getNextAction = (status: string) => {
    switch (status) {
      case 'ASSIGNED':
        return { label: 'Accept Delivery Order', next: 'ACCEPTED', color: 'bg-emerald-600 hover:bg-emerald-700' };
      case 'ACCEPTED':
        return { label: 'Confirm Picked Up at Farm', next: 'PICKED_UP', color: 'bg-blue-600 hover:bg-blue-700' };
      case 'PICKED_UP':
        return { label: 'Start In-Transit Route', next: 'IN_TRANSIT', color: 'bg-amber-600 hover:bg-amber-700' };
      case 'IN_TRANSIT':
        return { label: 'Confirm Delivered to Buyer', next: 'DELIVERED', color: 'bg-purple-600 hover:bg-purple-700' };
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-slate-50/80 pb-28 md:pb-16 antialiased selection:bg-emerald-500 selection:text-white">

      {/* ── MOBILE APP HEADER ───────────────────────────────────── */}
      <div className="bg-gradient-to-b from-slate-900 via-blue-950 to-slate-900 text-white pt-4 pb-8 px-4 sm:px-6 lg:px-8 shadow-sm">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-blue-500/20 border border-blue-400/40 flex items-center justify-center text-blue-200 shrink-0 shadow-inner">
                <Truck className="w-6 h-6 text-blue-300" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-lg sm:text-2xl font-extrabold tracking-tight">
                    Transporter Hub
                  </h1>
                  <span className="bg-emerald-500/20 text-emerald-300 text-[10px] font-bold px-2 py-0.5 rounded-full border border-emerald-400/30 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    Online & Active
                  </span>
                </div>
                <p className="text-xs text-slate-300/80 mt-0.5">
                  Real-time OpenStreetMap GPS routing across all 16 Ghana regions
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {user ? (
                <div className="bg-white/10 px-3 py-1.5 rounded-2xl border border-white/20 text-xs font-semibold">
                  <span className="text-slate-300">Logged in: </span>
                  <span className="text-white font-bold">{user.full_name}</span>{' '}
                  <span className="text-blue-300">({user.role === 'delivery_agent' ? 'transporter' : user.role})</span>
                </div>
              ) : (
                <span className="text-xs text-amber-300 bg-amber-500/20 border border-amber-400/30 px-3 py-1.5 rounded-2xl font-semibold">
                  Guest Demo Mode
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-4 space-y-5 relative z-10">

        {/* ── GPS MAP CARD (Mobile-first responsive container) ────── */}
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden p-3 sm:p-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3 px-1">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping" />
              <h2 className="text-sm font-extrabold text-slate-900">Live GPS OpenStreetMap Tracking</h2>
            </div>
            {selectedDelivery && (
              <span className="text-xs font-mono font-bold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-xl">
                Dispatch #{selectedDelivery.id} · Order {selectedDelivery.order?.order_number || `#${selectedDelivery.order_id}`}
              </span>
            )}
          </div>

          <div className="rounded-2xl overflow-hidden border border-slate-200">
            <DeliveryMap
              currentLat={selectedDelivery?.current_lat}
              currentLng={selectedDelivery?.current_lng}
              locationName={selectedDelivery?.notes}
              status={selectedDelivery?.status || 'ASSIGNED'}
              pickupLocation={selectedDelivery?.pickup_location}
              deliveryLocation={selectedDelivery?.delivery_location}
              locationEvents={selectedDelivery?.location_events || []}
            />
          </div>

          {/* Quick GPS Action Controls */}
          {selectedDelivery && (
            <>
              {/* Active Dispatch Farmer & Buyer Contact Bar */}
              {(selectedDelivery.farmer_contacts?.length ||
                selectedDelivery.farmer_name ||
                selectedDelivery.farmer_phone ||
                selectedDelivery.buyer_name ||
                selectedDelivery.buyer_phone) && (
                <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-3 border-t border-slate-100">
                  <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200/70 p-3 space-y-1.5">
                    <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-emerald-800">
                      <Store className="w-3.5 h-3.5" />
                      <span>Farmer Contact{selectedDelivery.farmer_contacts && selectedDelivery.farmer_contacts.length > 1 ? 's' : ''} (Pickup)</span>
                    </div>
                    {selectedDelivery.farmer_contacts && selectedDelivery.farmer_contacts.length > 0 ? (
                      <div className="space-y-1.5">
                        {selectedDelivery.farmer_contacts.map((fc) => (
                          <div key={fc.farmer_id} className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <div className="min-w-0">
                              <div className="font-bold text-slate-900 truncate">
                                {fc.farm_name}
                                {fc.farmer_name && fc.farmer_name !== fc.farm_name ? ` (${fc.farmer_name})` : ''}
                              </div>
                              {fc.location && (
                                <div className="text-[11px] text-slate-600 truncate">{fc.location}</div>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {fc.phone && (
                                <a
                                  href={`tel:${fc.phone}`}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] shadow-xs"
                                >
                                  <Phone className="w-3 h-3" />
                                  <span>{fc.phone}</span>
                                </a>
                              )}
                              {fc.email && (
                                <a
                                  href={`mailto:${fc.email}`}
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white border border-emerald-200 text-emerald-800 font-semibold text-[11px]"
                                  title={fc.email}
                                >
                                  <Mail className="w-3 h-3" />
                                  <span className="hidden sm:inline">Email</span>
                                </a>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div>
                          <div className="font-bold text-slate-900">{selectedDelivery.farmer_name || 'Local Farm Seller'}</div>
                          <div className="text-[11px] text-slate-600">{selectedDelivery.farmer_location || selectedDelivery.pickup_location}</div>
                        </div>
                        {selectedDelivery.farmer_phone && (
                          <a
                            href={`tel:${selectedDelivery.farmer_phone}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px]"
                          >
                            <Phone className="w-3 h-3" />
                            <span>{selectedDelivery.farmer_phone}</span>
                          </a>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="rounded-2xl bg-blue-50/70 border border-blue-200/70 p-3 space-y-1.5">
                    <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-blue-800">
                      <UserIcon className="w-3.5 h-3.5" />
                      <span>Buyer Contact (Drop-off)</span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 truncate">{selectedDelivery.buyer_name || 'Buyer'}</div>
                        <div className="text-[11px] text-slate-600 truncate">{selectedDelivery.delivery_location}</div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {selectedDelivery.buyer_phone && (
                          <a
                            href={`tel:${selectedDelivery.buyer_phone}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold text-[11px] shadow-xs"
                          >
                            <Phone className="w-3 h-3" />
                            <span>{selectedDelivery.buyer_phone}</span>
                          </a>
                        )}
                        {selectedDelivery.buyer_email && (
                          <a
                            href={`mailto:${selectedDelivery.buyer_email}`}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white border border-blue-200 text-blue-800 font-semibold text-[11px]"
                            title={selectedDelivery.buyer_email}
                          >
                            <Mail className="w-3 h-3" />
                            <span className="hidden sm:inline">Email</span>
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Transporter Accept / Decline Offer Banner (After Buyer Payment) */}
              {isTransporterOrAdmin && selectedDelivery.status === 'ASSIGNED' && (
                <div className="mt-3 p-3.5 rounded-2xl bg-amber-50/90 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-extrabold text-amber-950">
                      {selectedDelivery.my_response === 'DECLINED'
                        ? 'You declined this offer (still open to other drivers)'
                        : 'New Paid Order — Will you accept to deliver these items to the buyer?'}
                    </div>
                    <p className="text-[11px] text-amber-800 mt-0.5">
                      Review the farmer pickup and buyer drop-off contacts above, then choose Accept or Decline.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={respondingId === selectedDelivery.id}
                      onClick={() => handleRespondDelivery(selectedDelivery.id, 'ACCEPT')}
                      className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-3.5 py-2 rounded-xl text-xs shadow-xs cursor-pointer disabled:opacity-50"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Accept Delivery</span>
                    </button>
                    {selectedDelivery.my_response !== 'DECLINED' && (
                      <button
                        type="button"
                        disabled={respondingId === selectedDelivery.id}
                        onClick={() => handleRespondDelivery(selectedDelivery.id, 'DECLINE')}
                        className="inline-flex items-center gap-1.5 bg-white hover:bg-rose-50 text-rose-700 border border-rose-300 font-bold px-3.5 py-2 rounded-xl text-xs cursor-pointer disabled:opacity-50"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Decline</span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleBroadcastDeviceGps(selectedDelivery.id)}
                    disabled={isLocating}
                    className="inline-flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold px-3.5 py-2 rounded-xl text-xs transition-transform active:scale-95 disabled:bg-slate-300 cursor-pointer shadow-xs"
                  >
                    <Radio className="w-3.5 h-3.5" />
                    <span>{isLocating ? 'Acquiring GPS...' : 'Broadcast Device GPS'}</span>
                  </button>

                  <button
                    onClick={() => handleSimulateLiveDrive(selectedDelivery.id)}
                    disabled={isSimulating}
                    className="inline-flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold px-3 py-2 rounded-xl text-xs transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 text-emerald-600" />
                    <span>{isSimulating ? 'Simulating Drive...' : 'Test Run Route'}</span>
                  </button>
                </div>

                {/* Status transition button (hidden on ASSIGNED when Accept/Decline banner handles it for drivers) */}
                {getNextAction(selectedDelivery.status) &&
                  !(isTransporterOrAdmin && selectedDelivery.status === 'ASSIGNED') && (
                  <button
                    onClick={() => handleUpdateStatus(selectedDelivery.id, getNextAction(selectedDelivery.status)!.next)}
                    className={`inline-flex items-center gap-1.5 text-white font-bold px-4 py-2 rounded-xl text-xs shadow-xs transition-transform active:scale-95 cursor-pointer ${getNextAction(selectedDelivery.status)!.color}`}
                  >
                    <span>{getNextAction(selectedDelivery.status)!.label}</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </>
          )}
        </div>

        {/* ── FILTER TABS: ALL / ACTIVE / DELIVERED & REGIONS ──────── */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 overflow-x-auto pb-1 scrollbar-none">
            <div className="flex items-center gap-1 bg-white p-1 rounded-2xl border border-slate-200 shadow-xs shrink-0">
              {['ALL', 'ACTIVE', 'DELIVERED', 'DECLINED'].map((st) => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    statusFilter === st
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {st === 'ALL'
                    ? 'All Dispatches'
                    : st === 'ACTIVE'
                    ? 'In Progress'
                    : st === 'DELIVERED'
                    ? 'Delivered'
                    : 'Declined'}
                </button>
              ))}
            </div>

            {/* Region Dropdown */}
            <select
              value={filterRegion}
              onChange={(e) => setFilterRegion(e.target.value)}
              className="px-3 py-2 bg-white border border-slate-200 rounded-2xl text-xs font-semibold text-slate-700 shadow-xs focus:outline-blue-500 shrink-0"
            >
              <option value="All">🇬🇭 All 16 Regions</option>
              {Object.keys(GHANA_REGIONS).map((r) => (
                <option key={r} value={r}>
                  {r} Region
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* ── DISPATCH ORDERS CARDS LIST ──────────────────────────── */}
        <div className="space-y-3">
          {isLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="bg-white rounded-2xl p-4 border border-slate-200 animate-pulse h-28" />
              ))}
            </div>
          ) : filteredDeliveries.length === 0 ? (
            <div className="bg-white rounded-3xl p-8 sm:p-12 text-center border border-slate-200/80 shadow-xs max-w-md mx-auto my-6">
              <div className="w-14 h-14 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-3">
                <Truck className="w-7 h-7" />
              </div>
              <h3 className="font-extrabold text-slate-900 text-base mb-1">No Active Transporter Dispatches</h3>
              <p className="text-xs text-slate-500 max-w-xs mx-auto leading-relaxed">
                When buyers place orders for farm produce, pickup assignments and route coordinates will show here in real-time.
              </p>
            </div>
          ) : (
            filteredDeliveries.map((del) => {
              const isSelected = selectedDelivery?.id === del.id;
              const nextAct = getNextAction(del.status);
              return (
                <div
                  key={del.id}
                  onClick={() => setSelectedDelivery(del)}
                  className={`bg-white rounded-2xl border p-4 shadow-xs transition-all cursor-pointer space-y-3 ${
                    isSelected
                      ? 'border-blue-500 ring-2 ring-blue-500/20'
                      : 'border-slate-200/80 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-extrabold text-slate-900 bg-slate-100 px-2.5 py-0.5 rounded-lg">
                        Dispatch #{del.id}
                      </span>
                      {(del.order_number || del.order?.order_number) && (
                        <span className="text-xs font-semibold text-slate-500">
                          (Order {del.order_number || del.order?.order_number})
                        </span>
                      )}
                    </div>
                    <span
                      className={`text-[10px] font-extrabold px-2.5 py-0.5 rounded-full ${
                        del.status === 'DELIVERED'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : del.status === 'DECLINED' || del.my_response === 'DECLINED'
                          ? 'bg-rose-50 text-rose-700 border border-rose-200'
                          : del.status === 'IN_TRANSIT'
                          ? 'bg-amber-50 text-amber-800 border border-amber-200'
                          : 'bg-blue-50 text-blue-700 border border-blue-200'
                      }`}
                    >
                      {del.my_response === 'DECLINED' && del.status === 'ASSIGNED'
                        ? 'DECLINED BY YOU'
                        : del.status}
                    </span>
                  </div>

                  {/* Pickup & Destination Addresses */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    <div className="flex items-start gap-2 bg-emerald-50/50 p-2.5 rounded-xl border border-emerald-100/60">
                      <MapPin className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      <div className="min-w-0 flex-1">
                        <div className="text-[10px] font-bold text-emerald-900 uppercase">Farm Gate Pickup</div>
                        <div className="text-slate-800 font-medium truncate">{del.pickup_location}</div>
                        {(del.farmer_name || del.farmer_phone) && (
                          <div className="mt-1.5 pt-1.5 border-t border-emerald-200/60 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px]">
                            <span className="font-bold text-emerald-900 truncate">
                              {del.farmer_name || 'Farmer'}
                            </span>
                            {del.farmer_phone && (
                              <a
                                href={`tel:${del.farmer_phone}`}
                                onClick={(e) => e.stopPropagation()}
                                className="inline-flex items-center gap-1 font-bold text-emerald-700 hover:underline"
                              >
                                <Phone className="w-3 h-3" />
                                {del.farmer_phone}
                              </a>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-start gap-2 bg-blue-50/50 p-2.5 rounded-xl border border-blue-100/60">
                      <Navigation className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                      <div className="min-w-0 flex-1">
                        <div className="text-[10px] font-bold text-blue-900 uppercase">Buyer Doorstep</div>
                        <div className="text-slate-800 font-medium truncate">{del.delivery_location}</div>
                        {(del.buyer_name || del.buyer_phone) && (
                          <div className="mt-1.5 pt-1.5 border-t border-blue-200/60 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px]">
                            <span className="font-bold text-blue-900 truncate">
                              {del.buyer_name || 'Buyer'}
                            </span>
                            {del.buyer_phone && (
                              <a
                                href={`tel:${del.buyer_phone}`}
                                onClick={(e) => e.stopPropagation()}
                                className="inline-flex items-center gap-1 font-bold text-blue-700 hover:underline"
                              >
                                <Phone className="w-3 h-3" />
                                {del.buyer_phone}
                              </a>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Status Stepper Progression */}
                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-400 font-bold overflow-x-auto scrollbar-none gap-2">
                    {STATUS_STEPS.map((st, i) => {
                      const currIdx = STATUS_STEPS.indexOf(del.status);
                      const isDone = i <= currIdx;
                      return (
                        <div key={st} className="flex items-center gap-1 shrink-0">
                          <span
                            className={`w-4 h-4 rounded-full flex items-center justify-center text-[9px] ${
                              isDone ? 'bg-blue-600 text-white font-bold' : 'bg-slate-200 text-slate-500'
                            }`}
                          >
                            {isDone ? '✓' : i + 1}
                          </span>
                          <span className={isDone ? 'text-blue-900 font-extrabold' : 'text-slate-400'}>
                            {st}
                          </span>
                          {i < STATUS_STEPS.length - 1 && <span className="text-slate-300">→</span>}
                        </div>
                      );
                    })}
                  </div>

                  {/* Transporter Quick Accept / Decline or Stage Transition */}
                  {isTransporterOrAdmin && del.status === 'ASSIGNED' ? (
                    <div className="pt-2 flex flex-wrap items-center justify-end gap-2">
                      {del.my_response !== 'DECLINED' && (
                        <button
                          type="button"
                          disabled={respondingId === del.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRespondDelivery(del.id, 'DECLINE');
                          }}
                          className="inline-flex items-center gap-1 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold px-3 py-1.5 rounded-xl text-xs cursor-pointer disabled:opacity-50"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Decline</span>
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={respondingId === del.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRespondDelivery(del.id, 'ACCEPT');
                        }}
                        className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-3.5 py-1.5 rounded-xl text-xs transition-transform active:scale-95 cursor-pointer shadow-xs disabled:opacity-50"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Accept Delivery</span>
                      </button>
                    </div>
                  ) : nextAct ? (
                    <div className="pt-2 flex justify-end">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleUpdateStatus(del.id, nextAct.next);
                        }}
                        className={`inline-flex items-center gap-1.5 text-white font-bold px-3.5 py-1.5 rounded-xl text-xs transition-transform active:scale-95 cursor-pointer shadow-xs ${nextAct.color}`}
                      >
                        <span>{nextAct.label}</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : null}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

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
  Filter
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
      <div className="w-full h-72 sm:h-80 bg-slate-100 rounded-3xl flex items-center justify-center text-slate-400 text-sm animate-pulse border border-slate-200">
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

  const fetchDeliveries = async () => {
    setIsLoading(true);
    try {
      const data = await apiRequest<Delivery[]>('/deliveries');
      setDeliveries(data);
      if (data.length > 0 && !selectedDelivery) {
        setSelectedDelivery(data[0]);
      }
    } catch (err: any) {
      if (!err?.message?.includes('authenticated')) {
        console.error('Failed to load deliveries:', err);
      }
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchDeliveries();

    // Auto-polling every 4 seconds so buyers and agents see live updates without page refresh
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

  const handleUpdateStatus = async (deliveryId: number, nextStatus: string) => {
    // Dynamic coordinate resolution anywhere across Ghana
    const pickupLoc = selectedDelivery?.pickup_location || 'Sekondi-Takoradi, Western Region';
    const destLoc = selectedDelivery?.delivery_location || 'Takoradi Technical University, Western Region';

    const pRes = resolveGhanaLocation(pickupLoc);
    const dRes = resolveGhanaLocation(destLoc);

    const pLat = pRes.coords[0];
    const pLng = pRes.coords[1];
    const dLat = dRes.coords[0];
    const dLng = dRes.coords[1];

    const coordsMap: Record<string, { lat: number; lng: number; name: string }> = {
      ACCEPTED: {
        lat: pLat,
        lng: pLng,
        name: `${pRes.regionName} Hub (Assigned & Accepted)`
      },
      PICKED_UP: {
        lat: pLat + (dLat - pLat) * 0.25,
        lng: pLng + (dLng - pLng) * 0.25,
        name: `Dispatched from ${pRes.regionName} Produce Hub`
      },
      IN_TRANSIT: {
        lat: pLat + (dLat - pLat) * 0.65,
        lng: pLng + (dLng - pLng) * 0.65,
        name: `En Route along National Transit Corridor towards ${dRes.regionName}`
      },
      DELIVERED: {
        lat: dLat,
        lng: dLng,
        name: `Delivered at ${dRes.regionName} Destination`
      }
    };

    const coord = coordsMap[nextStatus] || { lat: pLat, lng: pLng, name: nextStatus };

    try {
      const updated = await apiRequest<Delivery>(`/deliveries/${deliveryId}/status`, {
        method: 'PUT',
        body: JSON.stringify({
          status: nextStatus,
          current_lat: coord.lat,
          current_lng: coord.lng,
          location_name: coord.name,
          notes: `Agent updated milestone to ${nextStatus}`
        })
      });

      setSelectedDelivery(updated);
      fetchDeliveries();
      toast.success(`Milestone updated to ${nextStatus}`, 'Dispatch Telemetry');
    } catch (err: any) {
      toast.error(err.message || 'Status update failed');
    }
  };

  // Broadcast real physical device GPS from HTML5 Geolocation API
  const handleBroadcastDeviceGps = async (deliveryId: number) => {
    if (!navigator.geolocation) {
      toast.warning('Geolocation is not supported by your browser.', 'GPS Unavailable');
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
              location_name: 'Live Device GPS Fix (Agent Device)',
              notes: `Agent broadcasted physical device coordinates`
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

  // Automated live simulation along actual Takoradi road coordinates for academic defense presentation
  const handleSimulateLiveDrive = async (deliveryId: number) => {
    if (isSimulating) return;
    setIsSimulating(true);

    const takoradiWaypoints = [
      { lat: 4.8872, lng: -1.7745, status: 'ACCEPTED', name: 'Mpohor Farm Gate (Loading Fresh Produce)' },
      { lat: 4.8910, lng: -1.7680, status: 'PICKED_UP', name: 'Agona Nkwanta Checkpoint (Produce Picked Up)' },
      { lat: 4.8985, lng: -1.7630, status: 'IN_TRANSIT', name: 'Sekondi-Takoradi Highway Expressway' },
      { lat: 4.8936, lng: -1.7583, status: 'IN_TRANSIT', name: 'Takoradi Market Circle Roundabout' },
      { lat: 4.9080, lng: -1.7690, status: 'IN_TRANSIT', name: 'Effia Nkwanta Regional Hospital Bypass' },
      { lat: 4.9125, lng: -1.7725, status: 'DELIVERED', name: 'Takoradi Technical University Main Campus (Buyer Doorstep)' }
    ];

    for (let i = 0; i < takoradiWaypoints.length; i++) {
      const wp = takoradiWaypoints[i];
      try {
        const updated = await apiRequest<Delivery>(`/deliveries/${deliveryId}/status`, {
          method: 'PUT',
          body: JSON.stringify({
            status: wp.status,
            current_lat: wp.lat,
            current_lng: wp.lng,
            location_name: wp.name,
            notes: `Live waypoint: ${wp.name}`
          })
        });
        setSelectedDelivery(updated);
      } catch (err) {
        console.error('Simulation step error:', err);
      }
      if (i < takoradiWaypoints.length - 1) {
        await new Promise((resolve) => setTimeout(resolve, 2400));
      }
    }
    fetchDeliveries();
    setIsSimulating(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Header */}
        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row justify-between sm:items-center gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-800 text-xs font-semibold mb-2 border border-blue-200">
              <Truck className="w-3.5 h-3.5 text-blue-600" />
              Logistics & Tracking • PRD Section 12 & 13
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              Delivery Dispatch Console
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              End-to-end dispatch progression from farm gate pickup to buyer doorstep across all 16 regions of Ghana.
            </p>
          </div>

          <div className="text-right">
            <span className="text-xs text-slate-400 block font-medium">Logged in As</span>
            {user ? (
              <span className="text-sm font-bold text-slate-800">
                {user.full_name} <span className="text-xs text-blue-600 font-semibold">({user.role})</span>
              </span>
            ) : (
              <div className="flex items-center gap-2 mt-1">
                <span className="text-xs text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full font-medium">
                  Guest Demo Mode
                </span>
                <Link
                  href="/login"
                  className="text-xs font-bold text-blue-600 hover:text-blue-800 underline"
                >
                  Sign In
                </Link>
              </div>
            )}
          </div>
        </div>

        {/* Content Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Deliveries List */}
          <div className="lg:col-span-1 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider">
                Ghana Deliveries ({deliveries.length})
              </h3>

              <div className="relative">
                <select
                  value={filterRegion}
                  onChange={(e) => setFilterRegion(e.target.value)}
                  className="text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold px-2.5 py-1.5 rounded-xl border border-slate-300 focus:outline-emerald-600 cursor-pointer"
                >
                  <option value="All">All 16 Regions</option>
                  {Object.keys(GHANA_REGIONS).map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {isLoading ? (
              <div className="text-xs text-slate-400 py-6 text-center">Loading deliveries...</div>
            ) : deliveries.length === 0 ? (
              <div className="p-6 bg-white rounded-2xl border border-slate-200 text-center text-xs text-slate-400">
                No active delivery jobs currently.
              </div>
            ) : (
              (filterRegion === 'All'
                ? deliveries
                : deliveries.filter((d) => {
                    const p = (d.pickup_location || '').toLowerCase();
                    const dl = (d.delivery_location || '').toLowerCase();
                    const r = filterRegion.toLowerCase();
                    return p.includes(r) || dl.includes(r);
                  })
              ).map((del) => (
                <div
                  key={del.id}
                  onClick={() => setSelectedDelivery(del)}
                  className={`p-4 rounded-2xl border transition-all cursor-pointer ${
                    selectedDelivery?.id === del.id
                      ? 'bg-blue-50/50 border-blue-500 shadow-xs'
                      : 'bg-white border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex justify-between items-start mb-2">
                    <div>
                      <span className="text-xs font-bold text-slate-900">Delivery #{del.id}</span>
                      <div className="text-[11px] font-mono text-slate-500">Order #{del.order_id}</div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        del.status === 'DELIVERED'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {del.status}
                    </span>
                  </div>

                  <div className="text-xs text-slate-600 space-y-1">
                    <div className="flex items-center gap-1.5 truncate">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">To: {del.delivery_location}</span>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Active Delivery Detail & Milestone Stepper */}
          <div className="lg:col-span-2 space-y-6">
            {selectedDelivery ? (
              <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-xs space-y-6">
                <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-2 border-b border-slate-100 pb-4">
                  <div>
                    <h2 className="text-xl font-bold text-slate-900">
                      Tracking Order #{selectedDelivery.order_id}
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Delivery Agent: {selectedDelivery.delivery_agent_name || 'Assigned Agent'}
                    </p>
                  </div>
                  <span className="text-xs font-mono font-bold bg-slate-100 px-3 py-1.5 rounded-xl text-slate-700">
                    Status: {selectedDelivery.status}
                  </span>
                </div>

                {/* Milestone Stepper (PRD Section 12) */}
                <div>
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4">
                    Delivery Progression Pipeline
                  </h4>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    {STATUS_STEPS.map((step, idx) => {
                      const isCurrent = selectedDelivery.status === step;
                      const isCompleted = STATUS_STEPS.indexOf(selectedDelivery.status) >= idx;

                      return (
                        <div
                          key={step}
                          className={`p-3 rounded-xl border text-center transition-all ${
                            isCurrent
                              ? 'bg-blue-600 text-white border-blue-600 font-bold shadow-xs'
                              : isCompleted
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200 font-semibold'
                              : 'bg-slate-50 text-slate-400 border-slate-200'
                          }`}
                        >
                          <div className="text-[10px] uppercase tracking-wider mb-0.5">Step {idx + 1}</div>
                          <div className="text-xs">{step}</div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Action Trigger for Delivery Agent */}
                {user?.role === 'delivery_agent' || user?.role === 'admin' ? (
                  <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-800">
                        Dispatch Operations & Live Telemetry
                      </span>
                      <span className="text-[10px] text-slate-500 font-mono">
                        PRD Sections 12 & 13 • OpenStreetMap GPS
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {/* Step-by-step advance */}
                      {STATUS_STEPS.map((step, idx) => {
                        const currentIdx = STATUS_STEPS.indexOf(selectedDelivery.status);
                        if (idx !== currentIdx + 1) return null;

                        return (
                          <button
                            key={step}
                            onClick={() => handleUpdateStatus(selectedDelivery.id, step)}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4 py-2.5 rounded-xl text-xs flex items-center gap-1.5 shadow-xs transition-colors"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            Advance to {step}
                          </button>
                        );
                      })}

                      {/* Real Physical Device GPS Button */}
                      <button
                        type="button"
                        onClick={() => handleBroadcastDeviceGps(selectedDelivery.id)}
                        disabled={isLocating}
                        className="bg-blue-600 hover:bg-blue-700 text-white font-bold px-3.5 py-2.5 rounded-xl text-xs flex items-center gap-1.5 shadow-xs transition-colors disabled:bg-blue-300"
                        title="Acquire coordinates from your actual phone/laptop browser GPS"
                      >
                        <Navigation className={`w-3.5 h-3.5 ${isLocating ? 'animate-spin' : ''}`} />
                        {isLocating ? 'Acquiring GPS...' : 'Broadcast My Real Device GPS'}
                      </button>

                      {/* Simulated Live Drive Along Takoradi Waypoints */}
                      <button
                        type="button"
                        onClick={() => handleSimulateLiveDrive(selectedDelivery.id)}
                        disabled={isSimulating}
                        className="bg-slate-900 hover:bg-slate-800 text-amber-300 font-bold px-3.5 py-2.5 rounded-xl text-xs flex items-center gap-1.5 shadow-xs transition-colors disabled:bg-slate-600"
                        title="Demonstrate live GPS transit from Mpohor Farm Gate to TTU Campus"
                      >
                        <Truck className={`w-3.5 h-3.5 ${isSimulating ? 'animate-bounce' : ''}`} />
                        {isSimulating ? 'Driving Along Takoradi Roads...' : 'Simulate Live Drive (Takoradi)'}
                      </button>

                      {selectedDelivery.status === 'DELIVERED' && (
                        <span className="text-xs text-emerald-700 font-bold flex items-center gap-1 py-1">
                          <CheckCircle2 className="w-4 h-4" /> Package Delivered & Signed for.
                        </span>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="p-3.5 bg-blue-50/70 rounded-2xl border border-blue-200/80 text-blue-900 text-xs flex items-center gap-2">
                    <Navigation className="w-4 h-4 text-blue-600 shrink-0 animate-pulse" />
                    <span>
                      <strong>Live Tracking Active:</strong> Your dispatch courier's GPS location is streaming live on OpenStreetMap above.
                    </span>
                  </div>
                )}

                {/* Location Waypoints & Simulated GPS Map View (PRD Section 13) */}
                <div className="space-y-3">
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                    Location Events & GPS Breadcrumbs (OpenStreetMap Coordinates)
                  </h4>

                  {/* Interactive OpenStreetMap Component */}
                  <DeliveryMap
                    currentLat={selectedDelivery.current_lat}
                    currentLng={selectedDelivery.current_lng}
                    locationName={selectedDelivery.location_events?.[selectedDelivery.location_events.length - 1]?.location_name}
                    status={selectedDelivery.status}
                    pickupLocation={selectedDelivery.pickup_location}
                    deliveryLocation={selectedDelivery.delivery_location}
                    locationEvents={selectedDelivery.location_events}
                  />

                  {/* Breadcrumb events history */}
                  <div className="space-y-2 mt-3">
                    {selectedDelivery.location_events?.map((ev) => (
                      <div
                        key={ev.id}
                        className="p-3 bg-slate-50 rounded-xl border border-slate-100 text-xs flex items-center justify-between"
                      >
                        <div className="flex items-center gap-2">
                          <MapPin className="w-3.5 h-3.5 text-blue-500" />
                          <span className="font-semibold text-slate-800">{ev.location_name}</span>
                          <span className="text-[10px] font-mono text-slate-400">
                            ({ev.latitude.toFixed(4)}, {ev.longitude.toFixed(4)})
                          </span>
                        </div>
                        <span className="text-[10px] text-slate-400 font-mono">
                          {new Date(ev.timestamp).toLocaleTimeString()}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center text-xs text-slate-400">
                Select a delivery job to inspect tracking details.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};


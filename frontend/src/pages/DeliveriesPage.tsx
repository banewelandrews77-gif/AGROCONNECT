import React, { useState, useEffect } from 'react';
import {
  Truck,
  MapPin,
  CheckCircle2,
  Clock,
  Navigation,
  ChevronRight,
  ShieldCheck,
  AlertCircle
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../api';
import { Delivery } from '../types';

const STATUS_STEPS = ['ASSIGNED', 'ACCEPTED', 'PICKED_UP', 'IN_TRANSIT', 'DELIVERED'];

export const DeliveriesPage: React.FC = () => {
  const { user } = useAuth();
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [selectedDelivery, setSelectedDelivery] = useState<Delivery | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const fetchDeliveries = async () => {
    setIsLoading(true);
    try {
      const data = await apiRequest<Delivery[]>('/deliveries');
      setDeliveries(data);
      if (data.length > 0 && !selectedDelivery) {
        setSelectedDelivery(data[0]);
      }
    } catch (err) {
      console.error('Failed to load deliveries:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchDeliveries();
  }, []);

  const handleUpdateStatus = async (deliveryId: number, nextStatus: string) => {
    // Generate realistic simulated coordinates within Takoradi area
    const coordsMap: Record<string, { lat: number; lng: number; name: string }> = {
      ACCEPTED: { lat: 4.895, lng: -1.758, name: 'Farmer Warehouse Hub' },
      PICKED_UP: { lat: 4.901, lng: -1.765, name: 'Produce Picked Up & Inspected' },
      IN_TRANSIT: { lat: 4.908, lng: -1.775, name: 'En Route on Western Highway' },
      DELIVERED: { lat: 4.912, lng: -1.782, name: 'Delivered at Buyer Destination' }
    };

    const coord = coordsMap[nextStatus] || { lat: 4.9, lng: -1.77, name: nextStatus };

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
    } catch (err: any) {
      alert(err.message || 'Status update failed');
    }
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
              End-to-end dispatch progression from farm gate pickup to buyer doorstep in Takoradi.
            </p>
          </div>

          <div className="text-right">
            <span className="text-xs text-slate-400 block font-medium">Logged in Agent</span>
            <span className="text-sm font-bold text-slate-800">{user?.full_name}</span>
          </div>
        </div>

        {/* Content Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Deliveries List */}
          <div className="lg:col-span-1 space-y-4">
            <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider">
              Assigned Deliveries ({deliveries.length})
            </h3>

            {isLoading ? (
              <div className="text-xs text-slate-400 py-6 text-center">Loading deliveries...</div>
            ) : deliveries.length === 0 ? (
              <div className="p-6 bg-white rounded-2xl border border-slate-200 text-center text-xs text-slate-400">
                No active delivery jobs currently.
              </div>
            ) : (
              deliveries.map((del) => (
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

                {/* Next Action Trigger for Delivery Agent */}
                {user?.role === 'delivery_agent' || user?.role === 'admin' ? (
                  <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 space-y-2">
                    <span className="text-xs font-bold text-slate-700 block">Agent Action: Advance Milestone</span>
                    <div className="flex flex-wrap gap-2">
                      {STATUS_STEPS.map((step, idx) => {
                        const currentIdx = STATUS_STEPS.indexOf(selectedDelivery.status);
                        if (idx !== currentIdx + 1) return null;

                        return (
                          <button
                            key={step}
                            onClick={() => handleUpdateStatus(selectedDelivery.id, step)}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4 py-2 rounded-xl text-xs flex items-center gap-1.5 shadow-xs transition-colors"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            Advance to {step}
                          </button>
                        );
                      })}
                      {selectedDelivery.status === 'DELIVERED' && (
                        <span className="text-xs text-emerald-700 font-semibold flex items-center gap-1 py-1">
                          <CheckCircle2 className="w-4 h-4" /> Delivery complete and signed for.
                        </span>
                      )}
                    </div>
                  </div>
                ) : null}

                {/* Location Waypoints & Simulated GPS Map View (PRD Section 13) */}
                <div className="space-y-3">
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                    Location Events & GPS Breadcrumbs (OpenStreetMap Coordinates)
                  </h4>

                  {/* Simulated Map Display */}
                  <div className="relative h-64 rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 flex items-center justify-center">
                    {/* SVG Map Graphic */}
                    <div className="absolute inset-0 bg-[radial-gradient(#94a3b8_1px,transparent_1px)] [background-size:20px_20px] opacity-40"></div>
                    
                    <div className="relative z-10 text-center p-6 space-y-2 bg-white/90 backdrop-blur-xs rounded-2xl border border-slate-200 shadow-sm max-w-sm">
                      <Navigation className="w-8 h-8 text-blue-600 mx-auto animate-pulse" />
                      <div className="text-xs font-bold text-slate-800">
                        Takoradi Urban & Rural Logistics Route
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono">
                        Lat: {selectedDelivery.current_lat || '4.9016'}, Lng: {selectedDelivery.current_lng || '-1.7831'}
                      </div>
                      <div className="text-[10px] text-emerald-700 font-semibold bg-emerald-50 py-1 px-2.5 rounded-full inline-block">
                        Destination: {selectedDelivery.delivery_location}
                      </div>
                    </div>
                  </div>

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

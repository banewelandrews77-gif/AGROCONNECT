'use client';

import React, { useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';
import { Navigation, Clock, MapPin } from 'lucide-react';

interface DeliveryMapProps {
  currentLat?: number | null;
  currentLng?: number | null;
  locationName?: string;
  status: string;
  pickupLocation?: string;
  deliveryLocation?: string;
  locationEvents?: Array<{
    id: number;
    latitude: number;
    longitude: number;
    location_name?: string;
    status: string;
    timestamp: string;
  }>;
}

// Haversine formula to compute actual ground distance in kilometers
function calculateDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371; // Earth's mean radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

// Smooth Camera Recenter Hook for React-Leaflet
const MapRecenter: React.FC<{ center: [number, number] }> = ({ center }) => {
  const map = useMap();
  useEffect(() => {
    map.flyTo(center, map.getZoom(), { animate: true, duration: 1.2 });
  }, [center[0], center[1], map]);
  return null;
};

// Custom DivIcons with SVG & live radar animation
const createCustomIcon = (color: string, label: string, isPulsing = false) => {
  return L.divIcon({
    className: 'custom-map-marker',
    html: `
      <div style="position: relative; width: 36px; height: 36px; display: flex; align-items: center; justify-content: center;">
        ${
          isPulsing
            ? `<div style="
                position: absolute;
                inset: -6px;
                border-radius: 50%;
                background-color: ${color};
                opacity: 0.35;
                animation: ping 1.4s cubic-bezier(0, 0, 0.2, 1) infinite;
              "></div>`
            : ''
        }
        <div style="
          position: relative;
          background-color: ${color};
          color: white;
          width: 34px;
          height: 34px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          font-weight: bold;
          font-size: 14px;
          box-shadow: 0 4px 8px rgba(0, 0, 0, 0.25);
          border: 2.5px solid white;
        ">
          ${label}
        </div>
      </div>
    `,
    iconSize: [36, 36],
    iconAnchor: [18, 18],
    popupAnchor: [0, -22]
  });
};

const pickupIcon = createCustomIcon('#10b981', '🌾');
const agentIcon = createCustomIcon('#f59e0b', '🚚', true);
const destIcon = createCustomIcon('#2563eb', '📍');

export const DeliveryMap: React.FC<DeliveryMapProps> = ({
  currentLat,
  currentLng,
  locationName,
  status,
  pickupLocation,
  deliveryLocation,
  locationEvents = []
}) => {
  // Center coordinates defaulting to Takoradi Central
  const defaultCenter: [number, number] = [4.9016, -1.7831];
  const center: [number, number] =
    currentLat && currentLng ? [currentLat, currentLng] : defaultCenter;

  // Farm Pickup coordinate (Western Region Farm Hub: Mpohor / Agona Nkwanta area)
  const pickupCoord: [number, number] = [4.8872, -1.7745];

  // Buyer Destination coordinate (Takoradi Central / TTU Campus Area)
  const destCoord: [number, number] = [4.9125, -1.7725];

  // Route path
  const routePositions: [number, number][] = [
    pickupCoord,
    ...locationEvents.map((e) => [e.latitude, e.longitude] as [number, number]),
    ...(currentLat && currentLng ? [[currentLat, currentLng] as [number, number]] : []),
    destCoord
  ];

  // Real-time remaining distance calculation
  const remainingKm = currentLat && currentLng
    ? calculateDistanceKm(currentLat, currentLng, destCoord[0], destCoord[1])
    : null;

  // Estimated arrival time based on 30 km/h delivery dispatch speed
  const etaMinutes = remainingKm !== null ? Math.max(2, Math.round((remainingKm / 30) * 60)) : null;

  return (
    <div className="w-full h-96 rounded-3xl overflow-hidden border border-slate-200 shadow-md relative z-0 flex flex-col">
      {/* Live HUD Overlay */}
      <div className="absolute top-3 left-3 right-3 z-1000 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="bg-white/95 backdrop-blur-md px-3.5 py-2 rounded-2xl shadow-lg border border-slate-200/90 pointer-events-auto flex items-center gap-2">
          <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
          <span className="text-xs font-extrabold text-slate-800">
            Live OpenStreetMap Feed
          </span>
          <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded-md">
            {status}
          </span>
        </div>

        {remainingKm !== null && (
          <div className="bg-slate-900/90 backdrop-blur-md text-white px-3.5 py-2 rounded-2xl shadow-lg border border-slate-700 pointer-events-auto flex items-center gap-3 text-xs">
            <div className="flex items-center gap-1 text-amber-300 font-semibold">
              <Navigation className="w-3.5 h-3.5" />
              <span>{remainingKm} km left</span>
            </div>
            <div className="flex items-center gap-1 text-slate-300 font-medium border-l border-slate-700 pl-3">
              <Clock className="w-3.5 h-3.5" />
              <span>ETA: ~{etaMinutes} min</span>
            </div>
          </div>
        )}
      </div>

      <MapContainer
        center={center}
        zoom={13}
        scrollWheelZoom={true}
        className="w-full h-full"
      >
        <MapRecenter center={center} />

        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {/* Pickup Marker */}
        <Marker position={pickupCoord} icon={pickupIcon}>
          <Popup>
            <div className="text-xs">
              <strong className="text-emerald-700 block mb-0.5">🌾 Farm Pickup</strong>
              <span>{pickupLocation || 'Mpohor Farm Gate, Western Region'}</span>
            </div>
          </Popup>
        </Marker>

        {/* Live Delivery Agent Position */}
        {currentLat && currentLng && (
          <Marker position={[currentLat, currentLng]} icon={agentIcon}>
            <Popup>
              <div className="text-xs">
                <strong className="text-amber-600 block mb-0.5">🚚 Dispatch Agent Current Spot</strong>
                <span>Status: {status}</span>
                <br />
                <span className="text-slate-600 text-[11px] font-medium">{locationName || 'En Route'}</span>
                <br />
                <span className="text-slate-400 text-[10px] font-mono">
                  GPS: {currentLat.toFixed(4)}, {currentLng.toFixed(4)}
                </span>
              </div>
            </Popup>
          </Marker>
        )}

        {/* Destination Marker */}
        <Marker position={destCoord} icon={destIcon}>
          <Popup>
            <div className="text-xs">
              <strong className="text-blue-700 block mb-0.5">📍 Buyer Destination</strong>
              <span>{deliveryLocation || 'Takoradi Technical University Campus Area'}</span>
            </div>
          </Popup>
        </Marker>

        {/* Route Polyline */}
        <Polyline
          positions={routePositions}
          pathOptions={{ color: '#2563eb', weight: 4.5, opacity: 0.8, dashArray: '6, 8' }}
        />
      </MapContainer>
    </div>
  );
};


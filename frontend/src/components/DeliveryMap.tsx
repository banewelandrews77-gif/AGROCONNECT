'use client';

import React, { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';
import { Navigation, Clock, MapPin, Globe2, Layers } from 'lucide-react';
import {
  GHANA_CENTER,
  GHANA_DEFAULT_ZOOM,
  GHANA_REGIONS,
  resolveGhanaLocation,
  generateGhanaRouteWaypoints
} from '../utils/ghanaGeo';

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

// Haversine formula to compute ground distance in kilometers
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

// Dynamic Auto-fitter hook for Leaflet: fits route bounds across Ghana or centers whole country
const MapBoundsFitter: React.FC<{
  positions: [number, number][];
  activeRegionCoords?: [number, number] | null;
}> = ({ positions, activeRegionCoords }) => {
  const map = useMap();

  useEffect(() => {
    if (activeRegionCoords) {
      map.flyTo(activeRegionCoords, 10, { animate: true, duration: 1.2 });
      return;
    }

    if (positions.length > 1) {
      const bounds = L.latLngBounds(positions.map((p) => L.latLng(p[0], p[1])));
      map.fitBounds(bounds, { padding: [50, 50], maxZoom: 13, animate: true });
    } else if (positions.length === 1) {
      map.flyTo(positions[0], 11, { animate: true, duration: 1.2 });
    } else {
      map.flyTo(GHANA_CENTER, GHANA_DEFAULT_ZOOM, { animate: true, duration: 1.2 });
    }
  }, [positions, activeRegionCoords, map]);

  return null;
};

// Custom DivIcons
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

const createRegionHubIcon = (regionName: string) => {
  return L.divIcon({
    className: 'region-hub-marker',
    html: `
      <div style="
        background-color: rgba(6, 78, 59, 0.85);
        color: #a7f3d0;
        border: 1.5px solid #10b981;
        border-radius: 12px;
        padding: 2px 7px;
        font-size: 10px;
        font-weight: 700;
        white-space: nowrap;
        box-shadow: 0 2px 5px rgba(0,0,0,0.25);
        display: flex;
        align-items: center;
        gap: 3px;
      ">
        <span style="font-size: 8px;">🌱</span> ${regionName}
      </div>
    `,
    iconSize: [80, 20],
    iconAnchor: [40, 10]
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
  const [selectedRegion, setSelectedRegion] = useState<string>('All Ghana');
  const [regionFocusCoords, setRegionFocusCoords] = useState<[number, number] | null>(null);
  const [showAllHubs, setShowAllHubs] = useState<boolean>(true);

  // Dynamic Geocoding across all 16 regions of Ghana
  const pickupResolved = resolveGhanaLocation(pickupLocation || 'Sekondi-Takoradi, Western Region');
  const destResolved = resolveGhanaLocation(deliveryLocation || 'Takoradi Technical University, Western Region');

  const pickupCoord: [number, number] = pickupResolved.coords;
  const destCoord: [number, number] = destResolved.coords;

  // Real-time or agent coordinates
  const agentCoord: [number, number] | null =
    currentLat && currentLng ? [currentLat, currentLng] : null;

  // Build route positions
  const routePositions: [number, number][] = [
    pickupCoord,
    ...locationEvents.map((e) => [e.latitude, e.longitude] as [number, number]),
    ...(agentCoord ? [agentCoord] : []),
    destCoord
  ];

  // Real-time remaining distance calculation
  const remainingKm = agentCoord
    ? calculateDistanceKm(agentCoord[0], agentCoord[1], destCoord[0], destCoord[1])
    : calculateDistanceKm(pickupCoord[0], pickupCoord[1], destCoord[0], destCoord[1]);

  // Estimated arrival time based on 45 km/h Ghanaian highway speed
  const etaMinutes = remainingKm !== null ? Math.max(5, Math.round((remainingKm / 45) * 60)) : null;

  const handleRegionClick = (rName: string) => {
    setSelectedRegion(rName);
    if (rName === 'All Ghana') {
      setRegionFocusCoords(null);
    } else if (GHANA_REGIONS[rName]) {
      setRegionFocusCoords([GHANA_REGIONS[rName].lat, GHANA_REGIONS[rName].lng]);
    }
  };

  return (
    <div className="w-full rounded-3xl overflow-hidden border border-slate-200 shadow-md relative z-0 flex flex-col bg-white">
      {/* Top Controls & Regional Quick-Nav */}
      <div className="p-3 bg-slate-900 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 z-10 border-b border-slate-800">
        <div className="flex items-center gap-2">
          <Globe2 className="w-4 h-4 text-emerald-400" />
          <span className="text-xs font-bold text-white tracking-wide">
            AGROCONNECT Nationwide Ghana Telemetry
          </span>
          <span className="text-[10px] bg-emerald-500/20 text-emerald-300 font-semibold px-2 py-0.5 rounded-full border border-emerald-500/30">
            All 16 Regions
          </span>
        </div>

        {/* Toggle Region Hubs visibility */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAllHubs(!showAllHubs)}
            className={`text-[11px] px-2.5 py-1 rounded-lg border flex items-center gap-1.5 transition-all cursor-pointer ${
              showAllHubs
                ? 'bg-emerald-800/80 border-emerald-600 text-emerald-200 font-bold'
                : 'bg-slate-800 border-slate-700 text-slate-400'
            }`}
          >
            <Layers className="w-3 h-3" />
            <span>{showAllHubs ? 'Regional Hubs Visible' : 'Hide Hubs'}</span>
          </button>

          <button
            type="button"
            onClick={() => handleRegionClick('All Ghana')}
            className={`text-[11px] px-2.5 py-1 rounded-lg border font-bold transition-all cursor-pointer ${
              selectedRegion === 'All Ghana'
                ? 'bg-emerald-600 border-emerald-500 text-white shadow-xs'
                : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
            }`}
          >
            🇬🇭 Whole Ghana View
          </button>
        </div>
      </div>

      {/* Region Selector Pills */}
      <div className="bg-slate-800/90 px-3 py-1.5 overflow-x-auto scrollbar-none flex items-center gap-1.5 border-b border-slate-700">
        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider shrink-0 mr-1">
          Jump to Region:
        </span>
        {Object.keys(GHANA_REGIONS).map((rName) => (
          <button
            key={rName}
            type="button"
            onClick={() => handleRegionClick(rName)}
            className={`text-[10px] px-2 py-0.5 rounded-md font-medium whitespace-nowrap transition-all cursor-pointer ${
              selectedRegion === rName
                ? 'bg-emerald-500 text-slate-950 font-bold'
                : 'bg-slate-700/60 text-slate-300 hover:bg-slate-700'
            }`}
          >
            {rName}
          </button>
        ))}
      </div>

      {/* Map Viewport */}
      <div className="relative w-full h-[420px]">
        {/* Live HUD Floating Card */}
        <div className="absolute top-3 left-3 right-3 z-1000 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
          <div className="bg-white/95 backdrop-blur-md px-3.5 py-2 rounded-2xl shadow-lg border border-slate-200/90 pointer-events-auto flex items-center gap-2">
            <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-xs font-extrabold text-slate-800">
              Live Ghana Dispatch Grid
            </span>
            <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded-md">
              {status}
            </span>
          </div>

          {remainingKm !== null && (
            <div className="bg-slate-900/90 backdrop-blur-md text-white px-3.5 py-2 rounded-2xl shadow-lg border border-slate-700 pointer-events-auto flex items-center gap-3 text-xs">
              <div className="flex items-center gap-1 text-amber-300 font-semibold">
                <Navigation className="w-3.5 h-3.5" />
                <span>{remainingKm} km</span>
              </div>
              <div className="flex items-center gap-1 text-slate-300 font-medium border-l border-slate-700 pl-3">
                <Clock className="w-3.5 h-3.5" />
                <span>ETA: ~{etaMinutes} min</span>
              </div>
            </div>
          )}
        </div>

        <MapContainer
          center={GHANA_CENTER}
          zoom={GHANA_DEFAULT_ZOOM}
          scrollWheelZoom={true}
          className="w-full h-full"
        >
          <MapBoundsFitter
            positions={routePositions}
            activeRegionCoords={regionFocusCoords}
          />

          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          {/* Regional Production & Market Hubs across Ghana */}
          {showAllHubs &&
            Object.entries(GHANA_REGIONS).map(([regName, info]) => (
              <Marker
                key={`hub-${regName}`}
                position={[info.lat, info.lng]}
                icon={createRegionHubIcon(regName)}
              >
                <Popup>
                  <div className="text-xs">
                    <strong className="text-emerald-800 block text-sm mb-1">{regName} Region Hub</strong>
                    <p className="text-slate-600 mb-1">
                      Capital: <strong>{info.capital}</strong>
                    </p>
                    <p className="text-slate-500 text-[11px]">
                      Major Produce Centers: {info.majorHubs.join(', ')}
                    </p>
                  </div>
                </Popup>
              </Marker>
            ))}

          {/* Pickup Marker */}
          <Marker position={pickupCoord} icon={pickupIcon}>
            <Popup>
              <div className="text-xs">
                <strong className="text-emerald-700 block mb-0.5">🌾 Farm Pickup Hub</strong>
                <span>{pickupLocation || `${pickupResolved.regionName} Production Farm Gate`}</span>
                <p className="text-[10px] text-slate-400 mt-1 font-mono">
                  Coordinates: {pickupCoord[0].toFixed(4)}, {pickupCoord[1].toFixed(4)}
                </p>
              </div>
            </Popup>
          </Marker>

          {/* Live Delivery Agent Position */}
          {agentCoord && (
            <Marker position={agentCoord} icon={agentIcon}>
              <Popup>
                <div className="text-xs">
                  <strong className="text-amber-600 block mb-0.5">🚚 Delivery Agent En Route</strong>
                  <span>Status: <strong>{status}</strong></span>
                  <br />
                  <span className="text-slate-600 text-[11px] font-medium">{locationName || 'In Transit on Ghana Highway Corridor'}</span>
                  <br />
                  <span className="text-slate-400 text-[10px] font-mono">
                    GPS: {agentCoord[0].toFixed(4)}, {agentCoord[1].toFixed(4)}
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
                <span>{deliveryLocation || `${destResolved.regionName} Delivery Destination`}</span>
                <p className="text-[10px] text-slate-400 mt-1 font-mono">
                  Coordinates: {destCoord[0].toFixed(4)}, {destCoord[1].toFixed(4)}
                </p>
              </div>
            </Popup>
          </Marker>

          {/* Route Polyline connecting Farm Pickup -> Agent -> Buyer */}
          <Polyline
            positions={routePositions}
            pathOptions={{ color: '#059669', weight: 4.5, opacity: 0.85, dashArray: '6, 8' }}
          />
        </MapContainer>
      </div>
    </div>
  );
};

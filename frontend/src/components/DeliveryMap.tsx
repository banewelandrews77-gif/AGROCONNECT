import React from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline } from 'react-leaflet';
import L from 'leaflet';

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

// Custom DivIcons with SVG & Tailwind styling to prevent missing image asset issues
const createCustomIcon = (color: string, label: string) => {
  return L.divIcon({
    className: 'custom-map-marker',
    html: `
      <div style="
        background-color: ${color};
        color: white;
        width: 32px;
        height: 32px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        font-weight: bold;
        font-size: 13px;
        box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.3), 0 2px 4px -1px rgba(0, 0, 0, 0.06);
        border: 2px solid white;
      ">
        ${label}
      </div>
    `,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
    popupAnchor: [0, -20]
  });
};

const pickupIcon = createCustomIcon('#10b981', '🌾'); // Farm Green
const agentIcon = createCustomIcon('#f59e0b', '🚚');  // Delivery Amber
const destIcon = createCustomIcon('#2563eb', '📍');   // Destination Blue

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
  const pickupCoord: [number, number] = [4.8900, -1.7500];

  // Buyer Destination coordinate (Takoradi Central / Market Circle)
  const destCoord: [number, number] = [4.9080, -1.7850];

  // Route path
  const routePositions: [number, number][] = [
    pickupCoord,
    ...(locationEvents.map((e) => [e.latitude, e.longitude] as [number, number])),
    ...(currentLat && currentLng ? [[currentLat, currentLng] as [number, number]] : []),
    destCoord
  ];

  return (
    <div className="w-full h-80 rounded-2xl overflow-hidden border border-slate-200 shadow-inner relative z-0">
      <MapContainer
        center={center}
        zoom={13}
        scrollWheelZoom={false}
        className="w-full h-full"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {/* Pickup Marker */}
        <Marker position={pickupCoord} icon={pickupIcon}>
          <Popup>
            <div className="text-xs">
              <strong className="text-emerald-700 block mb-0.5">🌾 Farm Pickup</strong>
              <span>{pickupLocation || 'Farm Produce Gate'}</span>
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
                <span className="text-slate-400 text-[10px]">{locationName || 'En Route'}</span>
              </div>
            </Popup>
          </Marker>
        )}

        {/* Destination Marker */}
        <Marker position={destCoord} icon={destIcon}>
          <Popup>
            <div className="text-xs">
              <strong className="text-blue-700 block mb-0.5">📍 Buyer Destination</strong>
              <span>{deliveryLocation || 'Delivery Doorstep'}</span>
            </div>
          </Popup>
        </Marker>

        {/* Route Polyline */}
        <Polyline
          positions={routePositions}
          pathOptions={{ color: '#2563eb', weight: 4, opacity: 0.7, dashArray: '8, 8' }}
        />
      </MapContainer>
    </div>
  );
};

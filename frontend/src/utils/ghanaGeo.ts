// Ghana Nationwide Geographic Registry & Coordinate Utility
// Covers all 16 administrative regions, major agricultural markets, and transit hubs

export interface GhanaRegionInfo {
  name: string;
  capital: string;
  lat: number;
  lng: number;
  majorHubs: string[];
}

export const GHANA_CENTER: [number, number] = [7.9465, -1.0232]; // Geographic center of Ghana (near Kintampo / Techiman)
export const GHANA_DEFAULT_ZOOM = 7; // Shows entire Ghana border-to-border

// Geographic Bounding Box for the entire country of Ghana
export const GHANA_BOUNDS: [[number, number], [number, number]] = [
  [4.7, -3.3], // Southwest: Atlantic Coast / Ivory Coast border
  [11.2, 1.2]  // Northeast: Upper East / Togo / Burkina Faso border
];

export const GHANA_REGIONS: Record<string, GhanaRegionInfo> = {
  "Greater Accra": {
    name: "Greater Accra",
    capital: "Accra",
    lat: 5.6037,
    lng: -0.1870,
    majorHubs: ["Accra Central", "Tema Harbor", "Madina Market", "Agbogbloshie", "Dome Market"]
  },
  "Ashanti": {
    name: "Ashanti",
    capital: "Kumasi",
    lat: 6.6885,
    lng: -1.6244,
    majorHubs: ["Kejetia Market", "Asafo", "Ejisu", "Offinso", "Mampong"]
  },
  "Western": {
    name: "Western",
    capital: "Sekondi-Takoradi",
    lat: 4.9016,
    lng: -1.7831,
    majorHubs: ["Takoradi Market Circle", "Sekondi", "Tarkwa", "Agona Nkwanta", "Mpohor", "Axim"]
  },
  "Western North": {
    name: "Western North",
    capital: "Sefwi Wiawso",
    lat: 6.2081,
    lng: -2.4844,
    majorHubs: ["Sefwi Wiawso", "Bibiani", "Juaboso", "Enchi"]
  },
  "Central": {
    name: "Central",
    capital: "Cape Coast",
    lat: 5.1054,
    lng: -1.2466,
    majorHubs: ["Cape Coast Kotokuraba", "Kasoa New Market", "Winneba", "Mankessim", "Dunkwa-on-Offin"]
  },
  "Eastern": {
    name: "Eastern",
    capital: "Koforidua",
    lat: 6.0945,
    lng: -0.2591,
    majorHubs: ["Koforidua Central", "Nkawkaw", "Nsawam", "Asamankese", "Akosombo"]
  },
  "Volta": {
    name: "Volta",
    capital: "Ho",
    lat: 6.6111,
    lng: 0.4708,
    majorHubs: ["Ho Central", "Hohoe", "Kpando", "Aflao Border", "Sogakope"]
  },
  "Oti": {
    name: "Oti",
    capital: "Dambai",
    lat: 8.0694,
    lng: 0.1794,
    majorHubs: ["Dambai Yam Market", "Nkwanta", "Jasikan", "Kadjebi"]
  },
  "Northern": {
    name: "Northern",
    capital: "Tamale",
    lat: 9.4008,
    lng: -0.8393,
    majorHubs: ["Tamale Aboabo Market", "Savelugu", "Yendi", "Bimbilla"]
  },
  "Savannah": {
    name: "Savannah",
    capital: "Damongo",
    lat: 9.0833,
    lng: -1.8167,
    majorHubs: ["Damongo", "Bole", "Salaga Yam Hub", "Sawla"]
  },
  "North East": {
    name: "North East",
    capital: "Nalerigu",
    lat: 10.5333,
    lng: -0.3667,
    majorHubs: ["Nalerigu", "Walewale", "Gambaga", "Chereponi"]
  },
  "Upper East": {
    name: "Upper East",
    capital: "Bolgatanga",
    lat: 10.7856,
    lng: -0.8514,
    majorHubs: ["Bolgatanga Market", "Navrongo", "Bawku Onion Hub", "Paga"]
  },
  "Upper West": {
    name: "Upper West",
    capital: "Wa",
    lat: 10.0607,
    lng: -2.5099,
    majorHubs: ["Wa Central", "Lawra", "Tumu Grain Hub", "Jirapa"]
  },
  "Bono": {
    name: "Bono",
    capital: "Sunyani",
    lat: 7.3399,
    lng: -2.3268,
    majorHubs: ["Sunyani Central", "Berekum", "Dormaa Ahenkro Poultry Hub", "Wenchi"]
  },
  "Bono East": {
    name: "Bono East",
    capital: "Techiman",
    lat: 7.5833,
    lng: -1.9333,
    majorHubs: ["Techiman Major Food Hub", "Kintampo", "Atebubu Grain Market", "Nkoranza"]
  },
  "Ahafo": {
    name: "Ahafo",
    capital: "Goaso",
    lat: 6.8000,
    lng: -2.5167,
    majorHubs: ["Goaso Cocoa Hub", "Mim", "Hwidiem", "Kukuom"]
  }
};

export const GHANA_REGIONS_LIST: GhanaRegionInfo[] = Object.values(GHANA_REGIONS);

// Known towns, cities, and markets mapped to geographic coordinates
export const GHANA_KNOWN_LOCATIONS: Record<string, [number, number]> = {
  // Greater Accra
  "accra": [5.6037, -0.1870],
  "tema": [5.6698, -0.0166],
  "madina": [5.6685, -0.1656],
  "kasoa": [5.5345, -0.4244],
  "agbogbloshie": [5.5512, -0.2185],
  // Ashanti
  "kumasi": [6.6885, -1.6244],
  "kejetia": [6.6971, -1.6226],
  "obuas": [6.2023, -1.6740],
  "mampong": [7.0627, -1.4001],
  "ejisu": [6.7167, -1.4833],
  // Western
  "takoradi": [4.9016, -1.7831],
  "sekondi": [4.9416, -1.7081],
  "tarkwa": [5.3018, -1.9937],
  "agona nkwanta": [4.8910, -1.7680],
  "mpohor": [4.8872, -1.7745],
  "axim": [4.8699, -2.2405],
  // Central
  "cape coast": [5.1054, -1.2466],
  "winneba": [5.3511, -0.6231],
  "mankessim": [5.2685, -1.0189],
  // Eastern
  "koforidua": [6.0945, -0.2591],
  "nkawkaw": [6.5500, -0.7667],
  "nsawam": [5.8089, -0.3503],
  // Volta & Oti
  "ho": [6.6111, 0.4708],
  "hohoe": [7.1500, 0.4667],
  "dambai": [8.0694, 0.1794],
  // Bono, Bono East, Ahafo
  "techiman": [7.5833, -1.9333],
  "sunyani": [7.3399, -2.3268],
  "kintampo": [8.0563, -1.7306],
  "goaso": [6.8000, -2.5167],
  // Northern, Savannah, North East
  "tamale": [9.4008, -0.8393],
  "damongo": [9.0833, -1.8167],
  "nalerigu": [10.5333, -0.3667],
  "walewale": [10.3500, -0.8000],
  // Upper East & Upper West
  "bolgatanga": [10.7856, -0.8514],
  "navrongo": [10.8956, -1.0921],
  "bawku": [11.0606, -0.2417],
  "wa": [10.0607, -2.5099],
  "tumu": [10.8833, -1.9833]
};

/**
 * Resolves any location name in Ghana to real coordinates.
 * Matches specific towns, or matches region names, falling back to Ghana center.
 */
export function resolveGhanaLocation(locationText?: string | null): {
  coords: [number, number];
  regionName: string;
  isExactMatch: boolean;
} {
  if (!locationText || !locationText.trim()) {
    return { coords: GHANA_CENTER, regionName: "All Ghana", isExactMatch: false };
  }

  const normalized = locationText.toLowerCase().trim();

  // 1. Direct town/city match
  for (const [key, coords] of Object.entries(GHANA_KNOWN_LOCATIONS)) {
    if (normalized.includes(key)) {
      // Find matching region
      let matchedRegion = "Ghana";
      for (const [rName, rInfo] of Object.entries(GHANA_REGIONS)) {
        if (rInfo.majorHubs.some((h) => h.toLowerCase().includes(key)) || normalized.includes(rName.toLowerCase())) {
          matchedRegion = rName;
          break;
        }
      }
      return { coords, regionName: matchedRegion, isExactMatch: true };
    }
  }

  // 2. Region match
  for (const [regionName, info] of Object.entries(GHANA_REGIONS)) {
    if (normalized.includes(regionName.toLowerCase())) {
      return { coords: [info.lat, info.lng], regionName, isExactMatch: true };
    }
  }

  // Default to Ghana geographical center
  return { coords: GHANA_CENTER, regionName: "Ghana", isExactMatch: false };
}

/**
 * Calculates intermediate navigation waypoints across Ghana's road networks
 */
export function generateGhanaRouteWaypoints(
  start: [number, number],
  end: [number, number],
  steps: number = 3
): [number, number][] {
  const points: [number, number][] = [start];
  for (let i = 1; i <= steps; i++) {
    const fraction = i / (steps + 1);
    // Add small curve jitter to simulate actual Ghanaian highways (e.g. N1, N6, N10)
    const curveOffset = Math.sin(fraction * Math.PI) * 0.04;
    const lat = start[0] + (end[0] - start[0]) * fraction + curveOffset;
    const lng = start[1] + (end[1] - start[1]) * fraction - curveOffset * 0.5;
    points.push([Math.round(lat * 10000) / 10000, Math.round(lng * 10000) / 10000]);
  }
  points.push(end);
  return points;
}

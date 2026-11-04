# Ghana Nationwide Geographic Registry & Geocoding Service
# Covers all 16 administrative regions of Ghana

GHANA_CENTER = (7.9465, -1.0232)

GHANA_REGIONS = {
    "Greater Accra": {"capital": "Accra", "lat": 5.6037, "lng": -0.1870},
    "Ashanti": {"capital": "Kumasi", "lat": 6.6885, "lng": -1.6244},
    "Western": {"capital": "Sekondi-Takoradi", "lat": 4.9016, "lng": -1.7831},
    "Western North": {"capital": "Sefwi Wiawso", "lat": 6.2081, "lng": -2.4844},
    "Central": {"capital": "Cape Coast", "lat": 5.1054, "lng": -1.2466},
    "Eastern": {"capital": "Koforidua", "lat": 6.0945, "lng": -0.2591},
    "Volta": {"capital": "Ho", "lat": 6.6111, "lng": 0.4708},
    "Oti": {"capital": "Dambai", "lat": 8.0694, "lng": 0.1794},
    "Northern": {"capital": "Tamale", "lat": 9.4008, "lng": -0.8393},
    "Savannah": {"capital": "Damongo", "lat": 9.0833, "lng": -1.8167},
    "North East": {"capital": "Nalerigu", "lat": 10.5333, "lng": -0.3667},
    "Upper East": {"capital": "Bolgatanga", "lat": 10.7856, "lng": -0.8514},
    "Upper West": {"capital": "Wa", "lat": 10.0607, "lng": -2.5099},
    "Bono": {"capital": "Sunyani", "lat": 7.3399, "lng": -2.3268},
    "Bono East": {"capital": "Techiman", "lat": 7.5833, "lng": -1.9333},
    "Ahafo": {"capital": "Goaso", "lat": 6.8000, "lng": -2.5167},
}

KNOWN_GHANA_TOWNS = {
    "accra": (5.6037, -0.1870),
    "tema": (5.6698, -0.0166),
    "madina": (5.6685, -0.1656),
    "kasoa": (5.5345, -0.4244),
    "kumasi": (6.6885, -1.6244),
    "kejetia": (6.6971, -1.6226),
    "obuasi": (6.2023, -1.6740),
    "takoradi": (4.9016, -1.7831),
    "sekondi": (4.9416, -1.7081),
    "tarkwa": (5.3018, -1.9937),
    "mpohor": (4.8872, -1.7745),
    "cape coast": (5.1054, -1.2466),
    "winneba": (5.3511, -0.6231),
    "koforidua": (6.0945, -0.2591),
    "nsawam": (5.8089, -0.3503),
    "ho": (6.6111, 0.4708),
    "dambai": (8.0694, 0.1794),
    "techiman": (7.5833, -1.9333),
    "sunyani": (7.3399, -2.3268),
    "kintampo": (8.0563, -1.7306),
    "tamale": (9.4008, -0.8393),
    "damongo": (9.0833, -1.8167),
    "bolgatanga": (10.7856, -0.8514),
    "wa": (10.0607, -2.5099),
}

def resolve_ghana_coordinates(location_str: str | None) -> tuple[float, float]:
    """Resolves any location string in Ghana to (latitude, longitude)."""
    if not location_str:
        return GHANA_CENTER
    
    clean = location_str.lower().strip()
    for town, coords in KNOWN_GHANA_TOWNS.items():
        if town in clean:
            return coords
            
    for region, data in GHANA_REGIONS.items():
        if region.lower() in clean:
            return (data["lat"], data["lng"])
            
    return GHANA_CENTER

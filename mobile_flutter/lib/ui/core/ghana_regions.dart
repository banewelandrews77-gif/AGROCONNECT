class GhanaRegionInfo {
  const GhanaRegionInfo({
    required this.name,
    required this.capital,
    required this.lat,
    required this.lng,
    required this.hubs,
  });

  final String name;
  final String capital;
  final double lat;
  final double lng;
  final List<String> hubs;
}

const List<GhanaRegionInfo> kGhanaRegions = [
  GhanaRegionInfo(
    name: 'Greater Accra',
    capital: 'Accra',
    lat: 5.6037,
    lng: -0.1870,
    hubs: ['Accra Central', 'Tema Harbor', 'Madina Market'],
  ),
  GhanaRegionInfo(
    name: 'Ashanti',
    capital: 'Kumasi',
    lat: 6.6885,
    lng: -1.6244,
    hubs: ['Kejetia Market', 'Asafo', 'Ejisu'],
  ),
  GhanaRegionInfo(
    name: 'Western',
    capital: 'Sekondi-Takoradi',
    lat: 4.9016,
    lng: -1.7831,
    hubs: ['Takoradi Market Circle', 'Tarkwa', 'Axim'],
  ),
  GhanaRegionInfo(
    name: 'Western North',
    capital: 'Sefwi Wiawso',
    lat: 6.2081,
    lng: -2.4844,
    hubs: ['Sefwi Wiawso', 'Bibiani', 'Juaboso'],
  ),
  GhanaRegionInfo(
    name: 'Central',
    capital: 'Cape Coast',
    lat: 5.1054,
    lng: -1.2466,
    hubs: ['Kotokuraba', 'Kasoa New Market', 'Winneba'],
  ),
  GhanaRegionInfo(
    name: 'Eastern',
    capital: 'Koforidua',
    lat: 6.0945,
    lng: -0.2591,
    hubs: ['Koforidua Central', 'Nkawkaw', 'Nsawam'],
  ),
  GhanaRegionInfo(
    name: 'Volta',
    capital: 'Ho',
    lat: 6.6111,
    lng: 0.4708,
    hubs: ['Ho Central', 'Hohoe', 'Kpando'],
  ),
  GhanaRegionInfo(
    name: 'Oti',
    capital: 'Dambai',
    lat: 8.0694,
    lng: 0.1794,
    hubs: ['Dambai Yam Market', 'Nkwanta', 'Jasikan'],
  ),
  GhanaRegionInfo(
    name: 'Northern',
    capital: 'Tamale',
    lat: 9.4008,
    lng: -0.8393,
    hubs: ['Tamale Aboabo', 'Savelugu', 'Yendi'],
  ),
  GhanaRegionInfo(
    name: 'Savannah',
    capital: 'Damongo',
    lat: 9.0833,
    lng: -1.8167,
    hubs: ['Damongo', 'Bole', 'Salaga Yam Hub'],
  ),
  GhanaRegionInfo(
    name: 'North East',
    capital: 'Nalerigu',
    lat: 10.5333,
    lng: -0.3667,
    hubs: ['Nalerigu', 'Walewale', 'Gambaga'],
  ),
  GhanaRegionInfo(
    name: 'Upper East',
    capital: 'Bolgatanga',
    lat: 10.7856,
    lng: -0.8514,
    hubs: ['Bolgatanga Market', 'Navrongo', 'Bawku Onion Hub'],
  ),
  GhanaRegionInfo(
    name: 'Upper West',
    capital: 'Wa',
    lat: 10.0607,
    lng: -2.5099,
    hubs: ['Wa Central', 'Tumu Grain Hub', 'Lawra'],
  ),
  GhanaRegionInfo(
    name: 'Bono',
    capital: 'Sunyani',
    lat: 7.3399,
    lng: -2.3268,
    hubs: ['Sunyani Central', 'Berekum', 'Dormaa Ahenkro'],
  ),
  GhanaRegionInfo(
    name: 'Bono East',
    capital: 'Techiman',
    lat: 7.5833,
    lng: -1.9333,
    hubs: ['Techiman Major Food Hub', 'Kintampo', 'Atebubu'],
  ),
  GhanaRegionInfo(
    name: 'Ahafo',
    capital: 'Goaso',
    lat: 6.8000,
    lng: -2.5167,
    hubs: ['Goaso Cocoa Hub', 'Mim', 'Hwidiem'],
  ),
];

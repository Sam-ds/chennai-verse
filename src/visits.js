// Places that can be shared when the camera or walker is nearby.
// All virtual; no GPS permission is requested.
export const VISIT_SPOTS = [
  {
    id: 'marina', name: 'Marina Beach', icon: '🌊', color: '#f4a63b',
    x: 294, z: -62, radius: 115,
    line: 'I watched the sunrise at Marina Beach.',
  },
  {
    id: 'mylapore', name: 'Kapaleeshwarar Temple', icon: '🛕', color: '#b56576',
    x: 92, z: 172, radius: 95,
    line: 'I walked the temple lanes in Mylapore.',
  },
  {
    id: 'central', name: 'Chennai Central', icon: '🚉', color: '#e4572e',
    x: -92, z: -286, radius: 105,
    line: 'I arrived at Chennai Central.',
  },
  {
    id: 'chepauk', name: 'Chepauk Stadium', icon: '🏏', color: '#4c86a8',
    x: 200, z: -150, radius: 95,
    line: 'I soaked in the cricket at Chepauk.',
  },
  {
    id: 'football', name: 'Chennai Football Ground', icon: '⚽', color: '#6a8d3e',
    x: -240, z: 380, radius: 95,
    line: 'I played football under the Chennai lights.',
  },
  {
    id: 'guindy', name: 'Guindy National Park', icon: '🌿', color: '#6a8d3e',
    x: -320, z: 190, radius: 105,
    line: 'I spotted deer at Guindy National Park.',
  },
  {
    id: 'zoo', name: 'Vandalur Zoo', icon: '🐘', color: '#e4572e',
    x: 120, z: 600, radius: 125,
    line: 'I visited the animals at Vandalur Zoo.',
  },
  {
    id: 'wonderland', name: 'Wonderland', icon: '🎡', color: '#b56576',
    x: -430, z: 520, radius: 105,
    line: 'I punched the stress away at Wonderland.',
  },
  {
    id: 'circuit', name: 'Chennai Circuit', icon: '🏁', color: '#e4572e',
    x: -120, z: 720, radius: 135,
    line: 'I raced at Chennai Circuit.',
  },
  {
    id: 'besant', name: 'Elliot’s Beach', icon: '🌅', color: '#4c86a8',
    x: 238, z: 318, radius: 95,
    line: 'I caught the sunset at Elliot’s Beach.',
  },
  {
    id: 'omr', name: 'TIDEL Park', icon: '🏢', color: '#2a9d8f',
    x: 60, z: 320, radius: 95,
    line: 'I walked the tech corridor at TIDEL Park.',
  },
  {
    id: 'kathipara', name: 'Kathipara Cloverleaf', icon: '🛣️', color: '#6a8d3e',
    x: -230, z: 240, radius: 95,
    line: 'I crossed the Kathipara cloverleaf.',
  },
  {
    id: 'semmozhi', name: 'Semmozhi Poonga', icon: '🌺', color: '#b56576',
    x: -430, z: 330, radius: 95,
    line: 'I found the quiet at Semmozhi Poonga.',
  },
  {
    id: 'banyan', name: 'Adyar Banyan', icon: '🌳', color: '#6a8d3e',
    x: 250, z: 430, radius: 95,
    line: 'I stood under the Adyar banyan.',
  },
];

export function nearestVisit(x, z) {
  let best = null;
  let bestDist = Infinity;
  for (const spot of VISIT_SPOTS) {
    const dx = x - spot.x;
    const dz = z - spot.z;
    const d = Math.hypot(dx, dz);
    if (d <= spot.radius && d < bestDist) {
      best = spot;
      bestDist = d;
    }
  }
  return best;
}

export function visitCaption(spot, account) {
  const who = account && account.name ? `${account.name} · ` : '';
  return `${who}${spot.line} — Chennai Pixel City, a virtual Chennai world.`;
}

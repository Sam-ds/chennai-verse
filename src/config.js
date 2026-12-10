// ---------------------------------------------------------------------------
// Chennai Pixel City — world configuration
// X = east (+) / west (-)     Z = south (+) / north (-)
// The Bay of Bengal sits east of `shoreX(z)`.
// ---------------------------------------------------------------------------

export const PALETTE = {
  ground: '#f0e3ca',
  groundDark: '#e2d1b1',
  sand: '#e9cd94',
  sandWet: '#d8b57a',
  waterDeep: '#11607d',
  waterShallow: '#3fb0bd',
  waterFoam: '#e8fbf7',
  asphalt: '#5b6068',
  sidewalk: '#e6d7ba',
  line: '#f4e6c7',
  windowWarm: '#ffcf8f',
  windowCool: '#bfe8ff',
  trunk: '#7a5a3a',
  leafA: '#5f9a58',
  leafB: '#78ad63',
  leafC: '#3f7a4d',
  leafD: '#94b96f',
  metal: '#3a3f48',
  frame: '#22262e',
};

export const TIERS = {
  mega: { id: 'mega', label: 'Mega', color: '#f4a63b', price: 15999, founding: 7999, terms: { 1: 2999, 3: 7999, 6: 14999 } },
  premium: { id: 'premium', label: 'Premium', color: '#e4572e', price: 7999, founding: 3999, terms: { 1: 1499, 3: 3999, 6: 6999 } },
  standard: { id: 'standard', label: 'Standard', color: '#2a9d8f', price: 2999, founding: 1499, terms: { 1: 599, 3: 1499, 6: 2699 } },
  starter: { id: 'starter', label: 'Starter', color: '#6c8ebf', price: 1199, founding: 599, terms: { 1: 249, 3: 599, 6: 1099 } },
};

export const OVERVIEW_CAMERA = {
  pos: [470, 430, 660],
  target: [0, 0, 30],
};

export const ZONES = [
  {
    id: 'marina',
    name: 'Marina Beach',
    short: 'Marina',
    tier: 'mega',
    color: '#f4a63b',
    landmark: 'Lighthouse · Marina sands',
    blurb: 'The longest urban beach in India — sunrise crowds, sundal carts and the candy-striped lighthouse.',
    camera: { pos: [158, 106, 198], target: [280, 18, -32] },
  },
  {
    id: 'annasalai',
    name: 'Anna Salai',
    short: 'Mount Road',
    tier: 'premium',
    color: '#e4572e',
    landmark: 'Gemini Flyover · LIC',
    blurb: 'Mount Road: banks, boardrooms, flyovers and the city’s densest stream of traffic.',
    camera: { pos: [150, 150, 165], target: [-55, 18, -55] },
  },
  {
    id: 'tnagar',
    name: 'T. Nagar',
    short: 'T. Nagar',
    tier: 'premium',
    color: '#d4a017',
    landmark: 'Usman Road · Ranganathan St',
    blurb: 'Gold, silk and serious shopping. Usman Road footfall is the highest retail footfall in the city.',
    camera: { pos: [-10, 135, 235], target: [-185, 12, 55] },
  },
  {
    id: 'omr',
    name: 'OMR · IT Corridor',
    short: 'OMR',
    tier: 'premium',
    color: '#2a9d8f',
    landmark: 'TIDEL Park',
    blurb: 'The Rajiv Gandhi IT Expressway — glass campuses, metro pillars and 5 lakh tech commuters.',
    camera: { pos: [210, 150, 500], target: [-10, 25, 335] },
  },
  {
    id: 'central',
    name: 'Central & Ripon',
    short: 'Central',
    tier: 'mega',
    color: '#c0524a',
    landmark: 'Chennai Central · Ripon Building',
    blurb: 'The red-brick gateway to the south, the clock tower and the heritage heart of the city.',
    camera: { pos: [150, 150, -160], target: [-20, 22, -295] },
  },
  {
    id: 'kathipara',
    name: 'Kathipara',
    short: 'Kathipara',
    tier: 'premium',
    color: '#6a8d3e',
    landmark: 'Cloverleaf · Guindy',
    blurb: 'Asia’s largest cloverleaf interchange, where airport traffic meets the IT corridor.',
    camera: { pos: [-20, 155, 355], target: [-230, 18, 235] },
  },
  {
    id: 'mylapore',
    name: 'Mylapore',
    short: 'Mylapore',
    tier: 'standard',
    color: '#b56576',
    landmark: 'Kapaleeshwarar Temple',
    blurb: 'Temple tank, kolam-lined streets, brass shops and filter-coffee counters older than the web.',
    camera: { pos: [245, 125, 275], target: [90, 18, 158] },
  },
  {
    id: 'besant',
    name: 'Besant Nagar',
    short: 'Elliot’s',
    tier: 'standard',
    color: '#4c86a8',
    landmark: 'Elliot’s Beach · Schmidt Memorial',
    blurb: 'Sunset crowd, fried fish and filters, the Karl Schmidt Memorial and a promenade of cafes.',
    camera: { pos: [410, 125, 450], target: [250, 12, 325] },
  },
  {
    id: 'wonderland',
    name: 'Wonderland',
    short: 'Wonderland',
    tier: 'starter',
    color: '#b56576',
    landmark: 'Ferris wheel · Stress Buster',
    blurb: 'A little carnival just outside the city — ferris wheel, carousel and a stress-buster punch bag.',
    camera: { pos: [-300, 120, 680], target: [-430, 22, 520] },
  },
  {
    id: 'zoo',
    name: 'Vandalur Zoo',
    short: 'Zoo',
    tier: 'starter',
    color: '#e4572e',
    landmark: 'Arignar Anna Zoological Park',
    blurb: 'Elephants, giraffes, tigers and a safari bus at one of India’s largest zoological parks.',
    camera: { pos: [240, 100, 710], target: [120, 18, 600] },
  },
  {
    id: 'race',
    name: 'Chennai Circuit',
    short: 'Circuit',
    tier: 'starter',
    color: '#e4572e',
    landmark: 'Race track · pit lane',
    blurb: 'A little racing circuit outside the city — grandstand, pit garages and a playable lap race.',
    camera: { pos: [40, 280, 1040], target: [-120, 10, 720] },
  },
];

export const ZONE_BY_ID = Object.fromEntries(ZONES.map((z) => [z.id, z]));

// ---------------------------------------------------------------------------
// Coastline
// ---------------------------------------------------------------------------
export const shoreX = (z) =>
  318 + Math.sin(z * 0.006) * 14 + Math.sin(z * 0.013 + 1.7) * 6;

export const sandWidth = (z) =>
  34 + 26 * Math.exp(-Math.pow((z - 40) / 170, 2)) +
  4 * Math.exp(-Math.pow((z - 330) / 120, 2));

// ---------------------------------------------------------------------------
// Roads
// ---------------------------------------------------------------------------
const beachRoad = [];
for (let z = -320; z <= 380; z += 20) {
  beachRoad.push([shoreX(z) - sandWidth(z) - 15, z]);
}

export const ROADS = [
  {
    id: 'anna',
    name: 'Anna Salai',
    width: 21,
    major: true,
    points: [
      [-34, -340], [-38, -280], [-43, -215], [-49, -150], [-55, -85],
      [-60, -20], [-66, 45], [-72, 110], [-80, 175], [-92, 240], [-108, 305],
    ],
  },
  {
    id: 'beach',
    name: 'Kamarajar Salai',
    width: 15,
    major: true,
    points: beachRoad,
  },
  {
    id: 'omr',
    name: 'Rajiv Gandhi Salai (OMR)',
    width: 23,
    major: true,
    points: [
      [92, 200], [62, 238], [24, 272], [-30, 306], [-98, 340],
      [-168, 366], [-244, 385], [-320, 400],
    ],
  },
  {
    id: 'poonamallee',
    name: 'Poonamallee High Road',
    width: 16,
    major: true,
    points: [[-34, -292], [-120, -305], [-205, -316], [-290, -322]],
  },
  {
    id: 'usman',
    name: 'Usman Road',
    width: 13,
    major: true,
    points: [[-188, -40], [-186, 15], [-184, 70], [-180, 125], [-176, 175]],
  },
  {
    id: 'tcross',
    name: 'Ranganathan Street',
    width: 10,
    points: [[-250, 72], [-212, 70], [-176, 68], [-138, 66], [-100, 66]],
  },
  {
    id: 'gst',
    name: 'GST Road',
    width: 17,
    major: true,
    points: [[-240, 240], [-256, 295], [-274, 350], [-292, 405]],
  },
  {
    id: 'mrr',
    name: 'Inner Ring Road',
    width: 15,
    major: true,
    points: [[-300, -130], [-232, -108], [-162, -92], [-92, -78], [-20, -62], [58, -48], [140, -38]],
  },
  {
    id: 'radhakrishnan',
    name: 'Radhakrishnan Salai',
    width: 13,
    points: [[248, 120], [212, 126], [174, 132], [136, 140], [96, 148], [58, 152]],
  },
  {
    id: 'mylapore_st',
    name: 'North Mada Street',
    width: 9,
    points: [[56, 88], [58, 130], [60, 170], [62, 210], [64, 248]],
  },
  {
    id: 'besant_rd',
    name: 'Besant Nagar Beach Road',
    width: 12,
    points: [[210, 270], [226, 300], [236, 332], [240, 368]],
  },
  {
    id: 'sardar',
    name: 'Sardar Patel Road',
    width: 14,
    points: [[92, 200], [84, 240], [78, 280], [72, 320], [68, 358]],
  },
  {
    id: 'guindy_link',
    name: 'Guindy Link Road',
    width: 12,
    points: [[-176, 175], [-200, 205], [-220, 232], [-232, 262], [-238, 300]],
  },
];

export const METRO = {
  points: [
    [-25, -332], [-29, -280], [-34, -215], [-40, -150], [-46, -85],
    [-51, -20], [-57, 45], [-63, 110], [-71, 175], [-83, 240],
  ],
  height: 23,
};

// ---------------------------------------------------------------------------
// Cooum river (a stylised ribbon crossing the north of the city)
// ---------------------------------------------------------------------------
export const RIVER = [
  [-700, -190], [-560, -205], [-430, -230], [-330, -246], [-238, -238],
  [-168, -220], [-110, -208], [-64, -196], [-24, -186], [18, -178],
  [70, -172], [130, -176], [188, -188], [238, -192], [300, -196],
];

export const RIVER_WIDTH = 16;

// ---------------------------------------------------------------------------
// Landmark anchors — used for placement, camera and exclusion zones
// ---------------------------------------------------------------------------
export const LANDMARKS = [
  { id: 'central', name: 'Chennai Central', x: -98, z: -300, r: 78, labelY: 60 },
  { id: 'ripon', name: 'Ripon Building', x: 66, z: -302, r: 40, labelY: 52 },
  { id: 'lighthouse', name: 'Marina Lighthouse', x: 294, z: -62, r: 24, labelY: 42 },
  { id: 'gemini', name: 'Gemini Flyover', x: -74, z: -22, r: 46, labelY: 50 },
  { id: 'tnagar', name: 'T. Nagar', x: -182, z: 40, r: 52, labelY: 34 },
  { id: 'kapaleeshwarar', name: 'Kapaleeshwarar Temple', x: 92, z: 158, r: 52, labelY: 48 },
  { id: 'kathipara', name: 'Kathipara Junction', x: -228, z: 236, r: 62, labelY: 38 },
  { id: 'tidel', name: 'TIDEL Park', x: 16, z: 300, r: 44, labelY: 108 },
  { id: 'schmidt', name: 'Schmidt Memorial', x: 300, z: 330, r: 22, labelY: 32 },
  { id: 'guindy', name: 'Guindy Park', x: -292, z: 188, r: 60, labelY: 28 },
  { id: 'airport', name: 'Chennai Airport', x: -360, z: 318, r: 46, labelY: 24 },
];

// ---------------------------------------------------------------------------
// Districts for procedural buildings
// ---------------------------------------------------------------------------
export const DISTRICTS = [
  { x1: -185, z1: -348, x2: 38, z2: -224, step: 36, style: 'civic' },
  { x1: -195, z1: -215, x2: 52, z2: -68, step: 37, style: 'downtown' },
  { x1: 56, z1: -268, x2: 210, z2: -120, step: 38, style: 'downtown' },
  { x1: -252, z1: -62, x2: -112, z2: 152, step: 26, style: 'market' },
  { x1: -392, z1: -170, x2: -256, z2: 120, step: 42, style: 'residential' },
  { x1: -356, z1: -338, x2: -208, z2: -180, step: 48, style: 'industrial' },
  { x1: -132, z1: 172, x2: 6, z2: 292, step: 44, style: 'residential' },
  { x1: 16, z1: 104, x2: 166, z2: 236, step: 30, style: 'heritage' },
  { x1: 84, z1: 258, x2: 196, z2: 372, step: 36, style: 'cafe' },
  { x1: -152, z1: 292, x2: 18, z2: 416, step: 42, style: 'tech' },
  { x1: 152, z1: -178, x2: 240, z2: 104, step: 38, style: 'coastal' },
  { x1: -330, z1: 178, x2: -150, z2: 286, step: 52, style: 'park' },
  { x1: 66, z1: -104, x2: 228, z2: 92, step: 42, style: 'downtown' },
  { x1: -118, z1: 308, x2: 16, z2: 420, step: 38, style: 'tech' },
  { x1: -330, z1: -120, x2: -120, z2: 20, step: 44, style: 'residential' },
];

export const STYLE_CONFIG = {
  civic: {
    heights: [16, 34],
    palette: ['#e9dcc3', '#d9c3a2', '#cdb28c', '#efe5d0', '#c4a98a'],
    glass: 0.05,
    awnings: 0,
    tanks: 0.7,
    width: [0.5, 0.72],
  },
  downtown: {
    heights: [22, 58],
    palette: ['#e4d8c4', '#cfd6da', '#d8c4ad', '#b9c3c8', '#e8ddc8', '#c9b49b'],
    glass: 0.3,
    awnings: 0.2,
    tanks: 0.6,
    width: [0.52, 0.76],
  },
  market: {
    heights: [9, 22],
    palette: ['#e8b95f', '#d98e6a', '#e6a3a5', '#7fb0a9', '#e9d7a8', '#c97b57'],
    glass: 0.03,
    awnings: 0.85,
    tanks: 0.45,
    width: [0.55, 0.82],
  },
  residential: {
    heights: [7, 17],
    palette: ['#e6cbb0', '#d9b9a0', '#c9d6bb', '#e8dcc2', '#cbb7c9', '#f0e2c8'],
    glass: 0.05,
    awnings: 0.25,
    tanks: 0.85,
    width: [0.45, 0.68],
  },
  industrial: {
    heights: [8, 18],
    palette: ['#b8b5ad', '#a9a49b', '#c2bcb0', '#9aa3a5'],
    glass: 0.12,
    awnings: 0.1,
    tanks: 0.3,
    width: [0.55, 0.82],
  },
  heritage: {
    heights: [8, 16],
    palette: ['#efdfc0', '#e3c9a4', '#d8a878', '#c9a98a', '#f2e6cc'],
    glass: 0.02,
    awnings: 0.55,
    tanks: 0.35,
    width: [0.5, 0.75],
  },
  cafe: {
    heights: [7, 15],
    palette: ['#f2e3c9', '#e3b7a0', '#a9c9bf', '#e8cf9e', '#d6a9b0'],
    glass: 0.18,
    awnings: 0.7,
    tanks: 0.4,
    width: [0.5, 0.72],
  },
  tech: {
    heights: [42, 96],
    palette: ['#9fc4d4', '#b6d4de', '#8fb3c8', '#c8e0e6', '#7fa6bd'],
    glass: 0.92,
    awnings: 0,
    tanks: 0.05,
    width: [0.55, 0.78],
  },
  coastal: {
    heights: [9, 24],
    palette: ['#efe0c6', '#dcc4a5', '#bccec6', '#e6cfae', '#cfd9d2'],
    glass: 0.1,
    awnings: 0.45,
    tanks: 0.6,
    width: [0.5, 0.74],
  },
  park: {
    heights: [5, 11],
    palette: ['#dcd0b6', '#c9c1a8', '#b9c0a4'],
    glass: 0.05,
    awnings: 0.15,
    tanks: 0.2,
    width: [0.35, 0.55],
  },
};

// ---------------------------------------------------------------------------
// Theming
// ---------------------------------------------------------------------------
export const THEME = {
  day: {
    skyTop: '#3e86b0',
    skyMid: '#82bdd3',
    skyBottom: '#d9e5dc',
    fog: '#c5dadd',
    fogNear: 950,
    fogFar: 2500,
    sun: '#fff0cf',
    sunI: 2.8,
    sunPos: [430, 620, 260],
    hemiSky: '#cfe8ff',
    hemiGround: '#e7d5ae',
    hemiI: 0.78,
    fill: '#ffd9a8',
    fillI: 0.3,
    exposure: 1.0,
  },
  night: {
    skyTop: '#070c1c',
    skyMid: '#16234a',
    skyBottom: '#3c3a5c',
    fog: '#1a2340',
    fogNear: 700,
    fogFar: 2100,
    sun: '#b9ceff',
    sunI: 0.78,
    sunPos: [-320, 540, -180],
    hemiSky: '#5a74b0',
    hemiGround: '#2a2a3a',
    hemiI: 0.95,
    fill: '#5f8ade',
    fillI: 0.42,
    exposure: 1.2,
  },
};

export const WINDOW_LIMIT = 14000;

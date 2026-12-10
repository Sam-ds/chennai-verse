// Sponsor + billboard inventory for Chennai Pixel City.
// Prices are illustrative (INR per term). Payments are not wired yet.

import { TIERS } from './config.js?v=9';

export const SPONSORS = {
  marinaSurf: {
    name: 'Marina Surf',
    tagline: 'Ride the Bay.',
    color: '#0e7490',
    url: 'https://example.com/marina-surf',
    domain: 'marinasurf.in',
  },
  bayBreeze: {
    name: 'Bay Breeze',
    tagline: 'Sea-facing, always.',
    color: '#1d4e89',
    url: 'https://example.com/bay-breeze',
    domain: 'baybreeze.co.in',
  },
  spencer: {
    name: 'Spencer Living',
    tagline: 'The address on Mount Road.',
    color: '#6d28d9',
    url: 'https://example.com/spencer-living',
    domain: 'spencerliving.in',
  },
  nalaPay: {
    name: 'Nala Pay',
    tagline: 'Payments, sorted.',
    color: '#15803d',
    url: 'https://example.com/nala-pay',
    domain: 'nalapay.in',
  },
  kumaran: {
    name: 'Kumaran Silks',
    tagline: 'Since 1924 · pure Kanchipuram.',
    color: '#b45309',
    url: 'https://example.com/kumaran-silks',
    domain: 'kumaransilks.in',
  },
  sundari: {
    name: 'Sundari Jewellers',
    tagline: 'Gold for every generation.',
    color: '#c2410c',
    url: 'https://example.com/sundari',
    domain: 'sundarijewellers.in',
  },
  nalaTech: {
    name: 'Nala Tech',
    tagline: 'Ship faster from OMR.',
    color: '#0f766e',
    url: 'https://example.com/nala-tech',
    domain: 'nalatech.in',
  },
  tidelCloud: {
    name: 'Tidel Cloud',
    tagline: 'Scale without the ceiling.',
    color: '#2563eb',
    url: 'https://example.com/tidel-cloud',
    domain: 'tidelcloud.in',
  },
  metro: {
    name: 'Chennai Metro',
    tagline: 'Move smart, move Chennai.',
    color: '#1e40af',
    url: 'https://example.com/chennai-metro',
    domain: 'chennaimetrorail.org',
  },
  autoAnna: {
    name: 'Auto Anna',
    tagline: 'Your city, your ride.',
    color: '#f59e0b',
    url: 'https://example.com/auto-anna',
    domain: 'autoanna.in',
  },
  sabha: {
    name: 'Mylapore Sabha',
    tagline: 'December, all year.',
    color: '#9d174d',
    url: 'https://example.com/mylapore-sabha',
    domain: 'mylaporesabha.in',
  },
  filterCoffee: {
    name: 'Filter Coffee Co.',
    tagline: 'Degree coffee, served hot.',
    color: '#7b3f00',
    url: 'https://example.com/filter-coffee',
    domain: 'filtercoffee.co.in',
  },
  besantBakes: {
    name: 'Besant Bakes',
    tagline: 'Sourdough by the sea.',
    color: '#a16207',
    url: 'https://example.com/besant-bakes',
    domain: 'besantbakes.in',
  },
  kollywood: {
    name: 'Kollywood Kitchen',
    tagline: 'Thalaivar thali, all day.',
    color: '#b91c1c',
    url: 'https://example.com/kollywood-kitchen',
    domain: 'kollywoodkitchen.in',
  },
  guindyGreens: {
    name: 'Guindy Greens',
    tagline: 'Live beside the canopy.',
    color: '#15803d',
    url: 'https://example.com/guindy-greens',
    domain: 'guindygreens.in',
  },
  sundal: {
    name: 'Sundal & Co.',
    tagline: 'Beach-side since 1972.',
    color: '#ca8a04',
    url: 'https://example.com/sundal-co',
    domain: 'sundalco.in',
  },
};

const HOST_W = 26;
const HOST_D = 19;

function slot(cfg) {
  const tier = TIERS[cfg.tier];
  return {
    id: cfg.id,
    zoneId: cfg.zone,
    tier: cfg.tier,
    price: cfg.price ?? tier.price,
    size: cfg.size ?? [20, 10],
    x: cfg.x,
    z: cfg.z,
    rotY: cfg.rotY ?? 0.7,
    type: cfg.type ?? 'roof',
    hostH: cfg.hostH ?? 18,
    hostW: cfg.hostW ?? HOST_W,
    hostD: cfg.hostD ?? HOST_D,
    y: cfg.y ?? null,
    advertiser: cfg.advertiser ? { ...SPONSORS[cfg.advertiser], key: cfg.advertiser } : null,
    desc: cfg.desc ?? '',
    mount: cfg.mount ?? null,
  };
}

export const SLOTS = [
  // --- Marina Beach -------------------------------------------------------
  slot({
    id: 'marina-01', zone: 'marina', tier: 'mega', size: [26, 13],
    x: 205, z: 20, hostH: 26, rotY: 0.55, advertiser: null,
    desc: 'Rooftop mega-board facing the Marina approach road. Sunrise traffic, all day.',
  }),
  slot({
    id: 'marina-02', zone: 'marina', tier: 'premium', size: [16, 8],
    x: 236, z: 96, type: 'pole', y: 13, rotY: 0.5, advertiser: 'marinaSurf',
    desc: 'Beach-road hoarding beside the sand, directly on the evening walk route.',
  }),
  slot({
    id: 'marina-03', zone: 'marina', tier: 'standard', size: [11, 5.5],
    x: 271, z: -40, type: 'pole', y: 8.5, rotY: 0.85, advertiser: 'bayBreeze',
    desc: 'Sand-level board under the lighthouse, framed by every beach photo.',
  }),
  slot({
    id: 'marina-04', zone: 'marina', tier: 'premium', size: [14, 7],
    x: 196, z: -16, hostH: 18, rotY: 0.75, advertiser: 'sundal',
    desc: 'Low rooftop facing the beach promenade and the sundal carts.',
  }),

  // --- Anna Salai ---------------------------------------------------------
  slot({
    id: 'anna-01', zone: 'annasalai', tier: 'premium', size: [22, 11],
    x: -98, z: -50, hostH: 30, rotY: 0.85, advertiser: 'spencer',
    desc: 'Tall rooftop board overlooking the Gemini flyover merge.',
  }),
  slot({
    id: 'anna-02', zone: 'annasalai', tier: 'premium', size: [18, 9],
    x: -31, z: -150, type: 'pole', y: 14, rotY: 0.95, advertiser: null,
    desc: 'Highway hoarding on the Mount Road service lane. 1.2 lakh vehicles a day.',
  }),
  slot({
    id: 'anna-03', zone: 'annasalai', tier: 'premium', size: [16, 8],
    x: -82, z: 51, hostH: 23, rotY: 0.8, advertiser: 'nalaPay',
    desc: 'Mid-rise rooftop on the Anna Salai retail stretch.',
  }),
  slot({
    id: 'anna-04', zone: 'annasalai', tier: 'premium', size: [16, 8],
    x: -14, z: -222, hostH: 26, rotY: 0.7, advertiser: null,
    desc: 'Gateway board at the Central-end of Anna Salai.',
  }),

  // --- T. Nagar -----------------------------------------------------------
  slot({
    id: 'tnagar-01', zone: 'tnagar', tier: 'premium', size: [20, 10],
    x: -156, z: 16, hostH: 21, rotY: 0.9, advertiser: 'kumaran',
    desc: 'Rooftop board above the silk showrooms. Highest retail footfall in Chennai.',
  }),
  slot({
    id: 'tnagar-02', zone: 'tnagar', tier: 'premium', size: [14, 7],
    x: -162, z: 88, hostH: 15, rotY: 0.8, advertiser: 'sundari',
    desc: 'Facade-mounted board on Usman Road’s jewellery mile.',
  }),
  slot({
    id: 'tnagar-03', zone: 'tnagar', tier: 'premium', size: [18, 9],
    x: -204, z: -18, type: 'pole', y: 11, rotY: 1.1, advertiser: null,
    desc: 'Pedestrian-height hoarding at the entrance to the Usman Road mall strip.',
  }),
  slot({
    id: 'tnagar-04', zone: 'tnagar', tier: 'standard', size: [12, 6],
    x: -130, z: 118, hostH: 16, rotY: 1.0, advertiser: null,
    desc: 'Boutique board on the Ranganathan Street corner.',
  }),
  slot({
    id: 'tnagar-05', zone: 'tnagar', tier: 'starter', size: [9, 4.5],
    x: -248, z: 122, hostH: 12, rotY: 0.9, advertiser: null,
    desc: 'Starter spot for local labels and indie studios in T. Nagar.',
  }),

  // --- OMR ----------------------------------------------------------------
  slot({
    id: 'omr-01', zone: 'omr', tier: 'premium', size: [24, 12],
    x: 87, z: 300, hostH: 46, rotY: 0.6, advertiser: 'nalaTech',
    desc: 'Rooftop mega-format next to the TIDEL campus. Five lakh tech commuters.',
  }),
  slot({
    id: 'omr-02', zone: 'omr', tier: 'premium', size: [20, 10],
    x: 55, z: 267, type: 'pole', y: 14, rotY: 0.9, advertiser: null,
    desc: 'Expressway hoarding at the OMR / Adyar junction.',
  }),
  slot({
    id: 'omr-03', zone: 'omr', tier: 'premium', size: [18, 9],
    x: -62, z: 352, hostH: 30, rotY: 0.6, advertiser: 'tidelCloud',
    desc: 'Glass-tower board facing the inbound OMR tech shuttle lane.',
  }),
  slot({
    id: 'omr-04', zone: 'omr', tier: 'premium', size: [18, 9],
    x: -155, z: 344, type: 'pole', y: 14, rotY: 0.7, advertiser: null,
    desc: 'Long-dwell highway hoarding before the Perungudi toll.',
  }),

  // --- Central / Ripon ----------------------------------------------------
  slot({
    id: 'central-01', zone: 'central', tier: 'mega', size: [30, 10],
    x: -98, z: -270, type: 'landmark', y: 23, rotY: 0, advertiser: 'metro',
    desc: 'Facade takeover on Chennai Central. Every arriving train sees it.',
  }),
  slot({
    id: 'central-02', zone: 'central', tier: 'standard', size: [12, 6],
    x: 118, z: -294, hostH: 18, rotY: 0.4, advertiser: null,
    desc: 'Heritage-district board beside the Ripon clock tower.',
  }),
  slot({
    id: 'central-03', zone: 'central', tier: 'premium', size: [14, 7],
    x: -6, z: -234, type: 'pole', y: 12, rotY: 0.35, advertiser: 'autoAnna',
    desc: 'Gateway hoarding on the station approach, facing the prepaid auto stand.',
  }),

  // --- Kathipara ----------------------------------------------------------
  slot({
    id: 'kathipara-01', zone: 'kathipara', tier: 'mega', size: [30, 15],
    x: -212, z: 242, type: 'pole', y: 19, rotY: 0.5, advertiser: null,
    desc: 'The cloverleaf centrepiece — visible from all four approach arms.',
  }),
  slot({
    id: 'kathipara-02', zone: 'kathipara', tier: 'premium', size: [18, 9],
    x: -268, z: 288, hostH: 20, rotY: 0.8, advertiser: 'guindyGreens',
    desc: 'Rooftop board on the GST Road approach to the airport.',
  }),
  slot({
    id: 'kathipara-03', zone: 'kathipara', tier: 'standard', size: [16, 8],
    x: -310, z: 282, type: 'pole', y: 12, rotY: 0.6, advertiser: null,
    desc: 'Airport-corridor hoarding. Captive audience in the drop-off queue.',
  }),
  slot({
    id: 'kathipara-04', zone: 'kathipara', tier: 'starter', size: [9, 4.5],
    x: -352, z: 148, hostH: 11, rotY: 0.5, advertiser: null,
    desc: 'Starter rooftop on the Guindy park edge.',
  }),

  // --- Mylapore -----------------------------------------------------------
  slot({
    id: 'mylapore-01', zone: 'mylapore', tier: 'standard', size: [14, 7],
    x: 40, z: 196, hostH: 13, rotY: 0.75, advertiser: 'sabha',
    desc: 'Board at the temple-tank corner, on the Mada Street promenade.',
  }),
  slot({
    id: 'mylapore-02', zone: 'mylapore', tier: 'standard', size: [12, 6],
    x: 151, z: 149, hostH: 15, rotY: 0.9, advertiser: null,
    desc: 'Rooftop above the flower market. Colour, crowds and kolam.',
  }),
  slot({
    id: 'mylapore-03', zone: 'mylapore', tier: 'premium', size: [16, 8],
    x: 116, z: 214, hostH: 14, rotY: 0.8, advertiser: 'filterCoffee',
    desc: 'Filter-coffee corner board facing the temple east gate.',
  }),
  slot({
    id: 'mylapore-04', zone: 'mylapore', tier: 'starter', size: [9, 4.5],
    x: 18, z: 232, hostH: 12, rotY: 0.7, advertiser: null,
    desc: 'Starter spot for the Mylapore lane cafés and brass shops.',
  }),

  // --- Besant Nagar -------------------------------------------------------
  slot({
    id: 'besant-01', zone: 'besant', tier: 'standard', size: [18, 9],
    x: 214, z: 301, hostH: 13, rotY: 0.7, advertiser: 'besantBakes',
    desc: 'Rooftop board on the Elliot’s Beach cafe strip.',
  }),
  slot({
    id: 'besant-02', zone: 'besant', tier: 'standard', size: [12, 6],
    x: 289, z: 351, type: 'pole', y: 8, rotY: 0.9, advertiser: null,
    desc: 'Beachfront board near the Karl Schmidt Memorial.',
  }),
  slot({
    id: 'besant-03', zone: 'besant', tier: 'standard', size: [14, 7],
    x: 204, z: 330, hostH: 11, rotY: 0.85, advertiser: 'kollywood',
    desc: 'Low board facing the promenade — perfect for food and film.',
  }),
  slot({
    id: 'besant-04', zone: 'besant', tier: 'starter', size: [8, 4],
    x: 150, z: 262, type: 'pole', y: 10, rotY: 0.75, advertiser: null,
    desc: 'Starter board at the Adyar–Besant junction.',
  }),

  // --- Roadside walk inventory --------------------------------------------
  // Smaller, eye-level boards placed beside streets and crossings. These are
  // deliberately separate from the hero hoardings so walkers discover them.
  slot({
    id: 'road-anna-01', zone: 'annasalai', tier: 'standard', size: [9, 4.5],
    x: -37, z: -111, type: 'pole', y: 8, rotY: 0.9, advertiser: null,
    desc: 'Eye-level roadside board beside the Anna Salai footpath.',
  }),
  slot({
    id: 'road-anna-02', zone: 'annasalai', tier: 'starter', size: [8, 4],
    x: -57, z: 119, type: 'pole', y: 7, rotY: 0.78, advertiser: 'autoAnna',
    desc: 'Local starter board beside a Mount Road signal.',
  }),
  slot({
    id: 'road-tnagar-01', zone: 'tnagar', tier: 'starter', size: [8, 4],
    x: -167, z: 141, type: 'pole', y: 7, rotY: 0.9, advertiser: null,
    desc: 'Walk-by board on the North Mada / Usman Road corner.',
  }),
  slot({
    id: 'road-tnagar-02', zone: 'tnagar', tier: 'standard', size: [10, 5],
    x: -222, z: 61, type: 'pole', y: 8, rotY: 0.95, advertiser: 'kumaran',
    desc: 'Retail lane board facing Ranganathan Street foot traffic.',
  }),
  slot({
    id: 'road-omr-01', zone: 'omr', tier: 'standard', size: [10, 5],
    x: -18, z: 274, type: 'pole', y: 8, rotY: 0.62, advertiser: null,
    desc: 'Tech-corridor board beside the TIDEL bus stop.',
  }),
  slot({
    id: 'road-omr-02', zone: 'omr', tier: 'starter', size: [8, 4],
    x: -116, z: 374, type: 'pole', y: 7, rotY: 0.65, advertiser: 'nalaTech',
    desc: 'Compact board along the inbound OMR pedestrian edge.',
  }),
  slot({
    id: 'road-central-01', zone: 'central', tier: 'standard', size: [10, 5],
    x: -54, z: -315, type: 'pole', y: 8, rotY: 0.15, advertiser: null,
    desc: 'Station approach board near the Central Square crossing.',
  }),
  slot({
    id: 'road-central-02', zone: 'central', tier: 'starter', size: [8, 4],
    x: 28, z: -258, type: 'pole', y: 7, rotY: 0.35, advertiser: 'metro',
    desc: 'Compact board on the Ripon / Park Town walking route.',
  }),
  slot({
    id: 'road-mylapore-01', zone: 'mylapore', tier: 'starter', size: [8, 4],
    x: 67, z: 126, type: 'pole', y: 7, rotY: 0.75, advertiser: null,
    desc: 'Temple-lane board beside the kolam-lined street.',
  }),
  slot({
    id: 'road-mylapore-02', zone: 'mylapore', tier: 'standard', size: [9, 4.5],
    x: 132, z: 236, type: 'pole', y: 8, rotY: 0.8, advertiser: 'filterCoffee',
    desc: 'Walk-by board near the tank and flower market.',
  }),
  slot({
    id: 'road-kathipara-01', zone: 'kathipara', tier: 'standard', size: [10, 5],
    x: -270, z: 206, type: 'pole', y: 9, rotY: 0.55, advertiser: null,
    desc: 'Approach-road board visible from the cloverleaf footpath.',
  }),
  slot({
    id: 'road-kathipara-02', zone: 'kathipara', tier: 'starter', size: [8, 4],
    x: -198, z: 304, type: 'pole', y: 7, rotY: 0.5, advertiser: 'guindyGreens',
    desc: 'Starter board at the Guindy link-road turn.',
  }),
  slot({
    id: 'road-besant-01', zone: 'besant', tier: 'standard', size: [9, 4.5],
    x: 250, z: 270, type: 'pole', y: 8, rotY: 0.72, advertiser: null,
    desc: 'Promenade board beside the Elliot’s cafe walk.',
  }),
  slot({
    id: 'road-besant-02', zone: 'besant', tier: 'starter', size: [8, 4],
    x: 220, z: 366, type: 'pole', y: 7, rotY: 0.78, advertiser: 'besantBakes',
    desc: 'Small beach-road board near the memorial approach.',
  }),
  slot({
    id: 'road-marina-01', zone: 'marina', tier: 'starter', size: [8, 4],
    x: 236, z: 136, type: 'pole', y: 7, rotY: 0.55, advertiser: null,
    desc: 'Beach promenade starter board beside the evening crowd.',
  }),
  slot({
    id: 'road-central-04', zone: 'central', tier: 'starter', size: [8, 4],
    x: -146, z: -292, type: 'pole', y: 7, rotY: 0.2, advertiser: null,
    desc: 'Compact board on the Poonamallee High Road approach.',
  }),
  slot({
    id: 'road-mylapore-03', zone: 'mylapore', tier: 'starter', size: [8, 4],
    x: 94, z: 254, type: 'pole', y: 7, rotY: 0.78, advertiser: null,
    desc: 'Small local board at the temple-tank walking loop.',
  }),
  slot({
    id: 'road-kathipara-03', zone: 'kathipara', tier: 'starter', size: [8, 4],
    x: -324, z: 232, type: 'pole', y: 7, rotY: 0.5, advertiser: null,
    desc: 'Starter board on the airport-side approach road.',
  }),
];

export const SLOT_BY_ID = Object.fromEntries(SLOTS.map((s) => [s.id, s]));

// Public pricing model for the 1,000-board grid. The 3D city only uses the four
// hero tiers; Micro lives on the pixel wall (later phase).

export const FOUNDING_CAP = 100;
export const FOUNDING_SEED = 16; // demo boards already claimed in the city build

export const PRICING = [
  {
    id: 'mega',
    label: 'Mega',
    slots: 8,
    size: '4×',
    founding: 150000,
    public: 300000,
    color: '#f4a63b',
    blurb: 'The landmark takeover. Marina lighthouse, Chennai Central, Kathipara, OMR.',
    features: ['One per neighbourhood', 'planned 3-year term', 'Launch film + share kit'],
  },
  {
    id: 'premium',
    label: 'Premium',
    slots: 72,
    size: '2×',
    founding: 39999,
    public: 75000,
    color: '#e4572e',
    blurb: 'Prime boards on Anna Salai, T. Nagar, OMR and the airport corridor.',
    features: ['Premium placement', 'Sponsor page + link', 'Category exclusivity option'],
    popular: true,
  },
  {
    id: 'standard',
    label: 'Standard',
    slots: 220,
    size: '1×',
    founding: 9999,
    public: 18000,
    color: '#2a9d8f',
    blurb: 'Neighbourhood boards for clinics, gyms, cafés and growing D2C brands.',
    features: ['planned 3-year term', 'Sponsor page', 'Share card + launch reel'],
  },
  {
    id: 'small',
    label: 'Small',
    slots: 400,
    size: '0.5×',
    founding: 3999,
    public: 7500,
    color: '#6c8ebf',
    blurb: 'The local-hero spot. Shops, studios, tuition centres and creators.',
    features: ['planned 3-year term', 'Sponsor page', 'Founding badge'],
  },
  {
    id: 'micro',
    label: 'Micro',
    slots: 300,
    size: '0.25×',
    founding: 1999,
    public: 3500,
    color: '#8b7bb5',
    blurb: 'A pixel on the Chennai wall. For individuals, side projects and fan clubs.',
    features: ['Sponsor page', 'Share card', 'First access to new zones'],
  },
];

export const PRICING_BY_ID = Object.fromEntries(PRICING.map((t) => [t.id, t]));

export const totalFoundingValue = PRICING.reduce((sum, t) => sum + t.slots * t.founding, 0);

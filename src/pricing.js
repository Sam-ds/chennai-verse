// Public pricing model for the 50 boards inside the 3D city.

export const FOUNDING_CAP = 50;
export const FOUNDING_SEED = 16; // demo boards already claimed in the city build
export const TERM_MONTHS = 12;

export const PRICING = [
  {
    id: 'mega',
    label: 'Mega',
    slots: 3,
    size: '4×',
    founding: 19999,
    public: 39999,
    color: '#f4a63b',
    blurb: 'The landmark takeover. Marina lighthouse, Chennai Central, Kathipara, OMR.',
    features: ['One per neighbourhood', 'planned 12-month term', 'Launch film + share kit'],
  },
  {
    id: 'premium',
    label: 'Premium',
    slots: 16,
    size: '2×',
    founding: 7999,
    public: 14999,
    color: '#e4572e',
    blurb: 'Prime boards on Anna Salai, T. Nagar, OMR and the airport corridor.',
    features: ['Premium placement', 'Sponsor page + link', 'Category exclusivity option'],
    popular: true,
  },
  {
    id: 'standard',
    label: 'Standard',
    slots: 16,
    size: '1×',
    founding: 2999,
    public: 5999,
    color: '#2a9d8f',
    blurb: 'Neighbourhood boards for clinics, gyms, cafés and growing D2C brands.',
    features: ['planned 12-month term', 'Sponsor page', 'Share card + launch reel'],
  },
  {
    id: 'small',
    label: 'Small',
    slots: 15,
    size: '0.5×',
    founding: 999,
    public: 1999,
    color: '#6c8ebf',
    blurb: 'The local-hero spot. Shops, studios, tuition centres and creators.',
    features: ['planned 12-month term', 'Sponsor page', 'Founding badge'],
  },
];

export const PRICING_BY_ID = Object.fromEntries(PRICING.map((t) => [t.id, t]));

export const totalFoundingValue = PRICING.reduce((sum, t) => sum + t.slots * t.founding, 0);

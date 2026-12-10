// Public pricing model for the 50 boards inside the 3D city.

export const FOUNDING_CAP = 50;
export const FOUNDING_SEED = 16; // demo boards already claimed in the city build
export const TERM_MONTHS = 3;
export const TERM_OPTIONS = [
  { months: 1, label: '1-month trial' },
  { months: 3, label: '3 months' },
  { months: 6, label: '6 months' },
];

export const PRICING = [
  {
    id: 'mega',
    label: 'Mega',
    slots: 3,
    size: '4×',
    terms: { 1: 2999, 3: 7999, 6: 14999 },
    founding: 7999,
    public: 15999,
    color: '#f4a63b',
    blurb: 'The landmark takeover. Marina lighthouse, Chennai Central, Kathipara, OMR.',
    features: ['One per neighbourhood', '1, 3 or 6-month terms', 'Launch film + share kit'],
  },
  {
    id: 'premium',
    label: 'Premium',
    slots: 16,
    size: '2×',
    terms: { 1: 1499, 3: 3999, 6: 6999 },
    founding: 3999,
    public: 7999,
    color: '#e4572e',
    blurb: 'Prime boards on Anna Salai, T. Nagar, OMR and the airport corridor.',
    features: ['Premium placement', '1, 3 or 6-month terms', 'Sponsor page + link'],
    popular: true,
  },
  {
    id: 'standard',
    label: 'Standard',
    slots: 16,
    size: '1×',
    terms: { 1: 599, 3: 1499, 6: 2699 },
    founding: 1499,
    public: 2999,
    color: '#2a9d8f',
    blurb: 'Neighbourhood boards for clinics, gyms, cafés and growing D2C brands.',
    features: ['1, 3 or 6-month terms', 'Sponsor page', 'Share card + launch reel'],
  },
  {
    id: 'small',
    label: 'Small',
    slots: 15,
    size: '0.5×',
    terms: { 1: 249, 3: 599, 6: 1099 },
    founding: 599,
    public: 1199,
    color: '#6c8ebf',
    blurb: 'The local-hero spot. Shops, studios, tuition centres and creators.',
    features: ['1, 3 or 6-month terms', 'Sponsor page', 'Founding badge'],
  },
];

export function priceFor(tier, months = TERM_MONTHS) {
  return (tier && tier.terms && tier.terms[months]) || (tier && tier.founding) || 0;
}

export const PRICING_BY_ID = Object.fromEntries(PRICING.map((t) => [t.id, t]));

export const totalFoundingValue = PRICING.reduce((sum, t) => sum + t.slots * t.founding, 0);

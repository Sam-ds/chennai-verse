import { ZONES } from './config.js?v=11';
import { supabase, db, supabaseReady } from './supabase.js?v=8';

export const PIN_TEMPLATES = [
  {
    id: 'chilling',
    label: 'Chilling here',
    short: 'Chilling here',
    color: '#2f8c7f',
  },
  {
    id: 'looking',
    label: 'Looking for work',
    short: 'Looking for work',
    color: '#e8a33a',
  },
  {
    id: 'offering',
    label: 'Work to offer',
    short: 'Work to offer',
    color: '#e2603b',
  },
  {
    id: 'coffee',
    label: 'Open to coffee',
    short: 'Open to coffee',
    color: '#4c86a8',
  },
  {
    id: 'new',
    label: 'New in Chennai',
    short: 'New in Chennai',
    color: '#b56576',
  },
  {
    id: 'collab',
    label: 'Looking to collaborate',
    short: 'Collaborate',
    color: '#8b7bb5',
  },
  {
    id: 'help',
    label: 'Need a hand',
    short: 'Need a hand',
    color: '#6a8d3e',
  },
];

export const PIN_TEMPLATE_BY_ID = Object.fromEntries(PIN_TEMPLATES.map((t) => [t.id, t]));

export const PINS_KEY = 'chennai-pixel-city-pins-v1';
export const PIN_TIMES_KEY = 'chennai-pixel-city-pin-times-v1';
export const PINS_CACHE_KEY = 'chennai-pins-cache-v1';
const PINS_CACHE_TTL = 15 * 60 * 1000; // reuse the cached read for 15 minutes

const hoursAgo = (h) => Date.now() - h * 60 * 60 * 1000;

/**
 * Seed pins make the city feel alive before the first visitor posts.
 * These are demo data, clearly labelled in the footer.
 */
export const SEED_PINS = [
  {
    id: 'seed-marina-1',
    template: 'chilling',
    name: 'Arun',
    note: 'Sunset by the lighthouse.',
    x: 286,
    z: -40,
    zone: 'Marina Beach',
    createdAt: hoursAgo(2),
    seed: true,
  },
  {
    id: 'seed-marina-2',
    template: 'coffee',
    name: 'Divya',
    note: 'Filter coffee, anyone?',
    x: 302,
    z: 78,
    zone: 'Marina Beach',
    createdAt: hoursAgo(5),
    seed: true,
  },
  {
    id: 'seed-anna-1',
    template: 'offering',
    name: 'Karthik',
    note: 'Need a React dev for a two-week sprint.',
    x: -58,
    z: -118,
    zone: 'Anna Salai',
    createdAt: hoursAgo(7),
    seed: true,
  },
  {
    id: 'seed-anna-2',
    template: 'looking',
    name: 'Meera',
    note: 'Looking for brand design gigs.',
    x: -72,
    z: 44,
    zone: 'Anna Salai',
    createdAt: hoursAgo(12),
    seed: true,
  },
  {
    id: 'seed-tnagar-1',
    template: 'chilling',
    name: 'Sundar',
    note: 'People-watching on Usman Road.',
    x: -168,
    z: 18,
    zone: 'T. Nagar',
    createdAt: hoursAgo(3),
    seed: true,
  },
  {
    id: 'seed-tnagar-2',
    template: 'collab',
    name: 'Priya',
    note: 'Building a textile D2C brand.',
    x: -204,
    z: 108,
    zone: 'T. Nagar',
    createdAt: hoursAgo(21),
    seed: true,
  },
  {
    id: 'seed-omr-1',
    template: 'looking',
    name: 'Vikram',
    note: 'Backend engineer, open to roles.',
    x: 18,
    z: 300,
    zone: 'OMR · IT Corridor',
    createdAt: hoursAgo(8),
    seed: true,
  },
  {
    id: 'seed-omr-2',
    template: 'coffee',
    name: 'Ananya',
    note: 'Coffee after standup?',
    x: -82,
    z: 334,
    zone: 'OMR · IT Corridor',
    createdAt: hoursAgo(4),
    seed: true,
  },
  {
    id: 'seed-mylapore-1',
    template: 'new',
    name: 'Ravi',
    note: 'Just moved to Mylapore.',
    x: 102,
    z: 190,
    zone: 'Mylapore',
    createdAt: hoursAgo(30),
    seed: true,
  },
  {
    id: 'seed-mylapore-2',
    template: 'help',
    name: 'Lakshmi',
    note: 'Need a photographer for a temple shoot.',
    x: 142,
    z: 148,
    zone: 'Mylapore',
    createdAt: hoursAgo(6),
    seed: true,
  },
  {
    id: 'seed-besant-1',
    template: 'chilling',
    name: 'Nila',
    note: 'Elliot’s sunset crew.',
    x: 252,
    z: 318,
    zone: 'Besant Nagar',
    createdAt: hoursAgo(1),
    seed: true,
  },
  {
    id: 'seed-besant-2',
    template: 'looking',
    name: 'Arjun',
    note: 'Looking for a frontend role.',
    x: 222,
    z: 298,
    zone: 'Besant Nagar',
    createdAt: hoursAgo(11),
    seed: true,
  },
  {
    id: 'seed-central-1',
    template: 'new',
    name: 'Farhan',
    note: 'First week in Chennai.',
    x: -30,
    z: -240,
    zone: 'Central & Ripon',
    createdAt: hoursAgo(16),
    seed: true,
  },
  {
    id: 'seed-kathipara-1',
    template: 'collab',
    name: 'Deepa',
    note: 'Looking for a climate-tech co-founder.',
    x: -218,
    z: 258,
    zone: 'Kathipara',
    createdAt: hoursAgo(27),
    seed: true,
  },
];

function readJson(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key) || 'null') ?? fallback;
  } catch (e) {
    return fallback;
  }
}

export function loadPins() {
  const saved = readJson(PINS_KEY, []);
  return [...SEED_PINS, ...(Array.isArray(saved) ? saved : [])];
}

export function loadUserPins() {
  const saved = readJson(PINS_KEY, []);
  return Array.isArray(saved) ? saved : [];
}

// Read-through cache so a visitor's first load fetches the shared pins once and
// every later view (or page navigation) is served from localStorage.
export function loadCachedPins() {
  const raw = readJson(PINS_CACHE_KEY, null);
  if (!raw || !Array.isArray(raw.pins)) return [];
  return raw.pins;
}

function readPinCache() {
  const raw = readJson(PINS_CACHE_KEY, null);
  if (!raw || !Array.isArray(raw.pins) || !raw.at) return null;
  return raw;
}

function writePinCache(pins) {
  try {
    localStorage.setItem(PINS_CACHE_KEY, JSON.stringify({ at: Date.now(), pins }));
  } catch (e) { /* ignore quota errors */ }
}

export async function fetchPins({ force = false } = {}) {
  const cached = readPinCache();
  if (!force && cached && Date.now() - cached.at < PINS_CACHE_TTL) {
    return cached.pins;
  }
  if (!supabaseReady) return cached ? cached.pins : [];
  const cutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  try {
    const cols = 'id,author_id,template,name,note,avatar_url,x,z,zone,created_at,hidden';
    let { data, error } = await db
      .from('pins')
      .select(cols)
      .gte('created_at', cutoff)
      .order('created_at', { ascending: false })
      .limit(200);
    if (error && /hidden|column/i.test(error.message || '')) {
      // Pre-migration: fall back to the old column list so the map still loads.
      ({ data, error } = await db
        .from('pins')
        .select('id,author_id,template,name,note,avatar_url,x,z,zone,created_at')
        .gte('created_at', cutoff)
        .order('created_at', { ascending: false })
        .limit(200));
    }
    if (error) throw error;
    const pins = (data || []).map((r) => ({
      id: r.id,
      authorId: r.author_id,
      template: r.template,
      name: r.name || 'Anonymous',
      note: r.note || '',
      avatarUrl: r.avatar_url || '',
      x: r.x,
      z: r.z,
      zone: r.zone || '',
      createdAt: new Date(r.created_at).getTime(),
      hidden: !!r.hidden,
      shared: true,
    }));
    writePinCache(pins);
    return pins;
  } catch (e) {
    return cached ? cached.pins : [];
  }
}

export async function savePin(pin) {
  // Only signed-in pins ever touch the database. Anonymous (session) pins are
  // never inserted, so no `author_id = null` rows can be created.
  if (supabaseReady && pin.authorId) {
    try {
      // one pin per person: replace any existing pin owned by this user
      await db.from('pins').delete().eq('author_id', pin.authorId);
      const { error } = await db.from('pins').insert({
        id: pin.id,
        author_id: pin.authorId,
        template: pin.template,
        name: pin.name || '',
        note: pin.note || '',
        avatar_url: pin.avatarUrl || null,
        x: pin.x,
        z: pin.z,
        zone: pin.zone || '',
        created_at: new Date().toISOString(),
      });
      if (!error) {
        const cache = readPinCache();
        if (cache) {
          const next = [pin, ...cache.pins.filter((p) => p.id !== pin.id && p.authorId !== pin.authorId)];
          writePinCache(next);
        }
        return pin;
      }
    } catch (e) { /* fall back to local */ }
  }
  const list = loadUserPins().filter((p) => !pin.authorId || p.authorId !== pin.authorId);
  list.push(pin);
  try {
    localStorage.setItem(PINS_KEY, JSON.stringify(list.slice(-200)));
  } catch (e) { /* ignore */ }
  return pin;
}

export function templateFor(id) {
  return PIN_TEMPLATE_BY_ID[id] || PIN_TEMPLATES[0];
}

export function pinColor(id) {
  return templateFor(id).color;
}

export function zoneForPoint(x, z) {
  let best = ZONES[0];
  let bestDist = Infinity;
  for (const zone of ZONES) {
    const tx = zone.camera.target[0];
    const tz = zone.camera.target[2];
    const dist = (x - tx) * (x - tx) + (z - tz) * (z - tz);
    if (dist < bestDist) {
      bestDist = dist;
      best = zone;
    }
  }
  return best.name;
}

export function timeAgo(ts) {
  const diff = Math.max(0, Date.now() - ts);
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

// Hide or show a pin. The owner keeps reading their own hidden row, so the
// My pin card can flip it back on; everyone else stops seeing it.
export async function setPinHidden(pin, hidden) {
  if (!pin) return { ok: false };
  const next = !!hidden;
  pin.hidden = next;
  try {
    const cache = readPinCache();
    if (cache) {
      writePinCache(cache.pins.map((p) => (p.id === pin.id ? { ...p, hidden: next } : p)));
    }
    const list = loadUserPins().map((p) => (p.id === pin.id ? { ...p, hidden: next } : p));
    localStorage.setItem(PINS_KEY, JSON.stringify(list.slice(-200)));
  } catch (e) { /* private mode */ }
  if (supabaseReady && pin.authorId) {
    try {
      const { error } = await db
        .from('pins')
        .update({ hidden: next })
        .eq('id', pin.id)
        .eq('author_id', pin.authorId);
      if (error) return { ok: false, error };
    } catch (error) {
      return { ok: false, error };
    }
  }
  return { ok: true };
}

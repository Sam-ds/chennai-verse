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
    id: 'secret',
    label: '🔑 Hidden message',
    short: 'Locked drop',
    color: '#f4d06f',
    secret: true,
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
export const PINS_CACHE_KEY = 'chennai-pins-cache-v2';
const PINS_CACHE_TTL = 2 * 60 * 1000; // refetch often so hidden pins disappear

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
  return [...SEED_PINS, ...(Array.isArray(saved) ? saved : [])];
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
    const cols = 'id,author_id,template,name,note,avatar_url,x,z,zone,created_at,hidden,expires_at';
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
      expiresAt: r.expires_at ? new Date(r.expires_at).getTime() : null,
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
      // One pin per person: a new pin replaces the previous one, whether it
      // was a normal pin or a secret drop.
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
        expires_at: pin.expiresAt || null,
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
export async function deletePin(pin) {
  if (!pin) return { ok: false };
  let ok = true;
  if (supabaseReady && pin.authorId) {
    try {
      const { error } = await db
        .from('pins')
        .delete()
        .eq('id', pin.id)
        .eq('author_id', pin.authorId);
      if (error) ok = false;
    } catch (e) {
      ok = false;
    }
  }
  try {
    const list = loadUserPins().filter((p) => p.id !== pin.id);
    localStorage.setItem(PINS_KEY, JSON.stringify(list.slice(-200)));
  } catch (e) { /* ignore */ }
  try {
    const cache = readPinCache();
    if (cache) writePinCache(cache.pins.filter((p) => p.id !== pin.id));
  } catch (e) { /* ignore */ }
  return { ok };
}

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

// 50 extra demo pins so the city feels alive until real visitors arrive.
// Remove this block (and the SEED_PINS merge in loadPins) when the city is busy.
const SEED_NAMES = [
  'Arun', 'Divya', 'Karthik', 'Priya', 'Vignesh', 'Meera', 'Suresh', 'Nithya', 'Ravi', 'Anitha',
  'Gokul', 'Lakshmi', 'Sanjay', 'Deepa', 'Hari', 'Kavya', 'Manoj', 'Revathi', 'Ajith', 'Swetha',
  'Naveen', 'Janani', 'Prakash', 'Sowmya', 'Dinesh', 'Aishwarya', 'Balaji', 'Keerthi', 'Mohan', 'Ramya',
  'Sathish', 'Varsha', 'Vikram', 'Nandhini', 'Arun K', 'Preethi', 'Surya', 'Bhavana', 'Gautham', 'Shalini',
  'Muthu', 'Krithika', 'Anand', 'Divya R', 'Saravanan', 'Monisha', 'Karthik S', 'Yamini', 'Praveen', 'Anjali',
];
const SEED_NOTES = [
  'Sunset by the lighthouse.', 'Filter coffee, anyone?', 'Working from the beach today.', 'Looking for a gig buddy.', 'Up for a run?',
  'New in town, say hi.', 'Sketching the temple.', 'Best bajji stall nearby?', 'Coding by the sea.', "Kite flying at Elliot's.",
  'Anyone for a game of cricket?', 'Chai at the corner shop.', 'Here for the music.', 'Weekend wanderer.', 'Photographing the city.',
  'Coffee and a book.', 'Waiting for the sunset.', 'Anyone hiring designers?', 'Looking for a flatmate.', 'Just moved to Chennai.',
  'Exploring every street.', 'Bookshop crawl today.', 'Carnatic and coffee.', 'Longboard lessons?', 'Morning walk regular.',
  'Beach cleanup at 6?', 'Need a study buddy.', 'Here for the food.', 'Trying every filter coffee.', 'Downtown for the day.',
  'Drawing the skyline.', 'Looking for a running group.', 'New cafe, who is in?', 'Up for a jam session?', 'Birdwatching at Guindy.',
  'Cycling to Besant.', 'Here for the book fair.', 'Happy to help with code.', 'Designer, coffee, repeat.', 'Chasing the sea breeze.',
  'Weekend market haul.', 'Anyone into film photography?', 'Here for the temple fest.', 'Learning Tamil, help?', 'Looking for a chess partner.',
  'Yoga at the beach.', 'Just here for the sunsets.', 'Engineering student, hi.', 'Here on a work trip.', 'Say hi if you see me.',
];
const SEED_SPOTS = [
  [286, -40, 'Marina Beach'], [300, 20, 'Marina Beach'], [270, 90, 'Marina Beach'],
  [292, -110, 'Marina Beach'], [250, 140, 'Marina Beach'], [260, -180, 'Marina Beach'],
  [-60, -40, 'Anna Salai'], [-70, 80, 'Anna Salai'], [-52, -180, 'Anna Salai'],
  [-80, 200, 'Anna Salai'], [-64, 120, 'Anna Salai'],
  [-170, 20, 'T. Nagar'], [-190, 90, 'T. Nagar'], [-160, -30, 'T. Nagar'], [-200, 50, 'T. Nagar'],
  [40, 280, 'OMR - IT Corridor'], [-40, 320, 'OMR - IT Corridor'], [70, 250, 'OMR - IT Corridor'],
  [-100, 350, 'OMR - IT Corridor'], [10, 300, 'OMR - IT Corridor'],
  [-90, -270, 'Central & Ripon'], [40, -290, 'Central & Ripon'], [-150, -300, 'Central & Ripon'], [10, -260, 'Central & Ripon'],
  [-230, 240, 'Kathipara'], [-260, 210, 'Kathipara'], [-210, 270, 'Kathipara'], [-280, 250, 'Kathipara'],
  [100, 180, 'Mylapore'], [80, 210, 'Mylapore'], [120, 150, 'Mylapore'], [70, 170, 'Mylapore'],
  [230, 300, 'Besant Nagar'], [250, 330, 'Besant Nagar'], [200, 320, 'Besant Nagar'], [240, 280, 'Besant Nagar'],
  [-300, 200, 'Guindy'], [-280, 230, 'Guindy'], [-320, 170, 'Guindy'],
  [240, 430, 'Adyar'], [260, 450, 'Adyar'], [220, 420, 'Adyar'],
  [-410, 320, 'Semmozhi Poonga'], [-390, 350, 'Semmozhi Poonga'], [-420, 300, 'Semmozhi Poonga'],
  [0, 510, 'Virtual Bazaar'], [-30, 490, 'Virtual Bazaar'], [30, 520, 'Virtual Bazaar'],
  [-240, 380, 'Football Ground'], [-220, 390, 'Football Ground'],
];
const SEED_TEMPLATES = PIN_TEMPLATES.filter((t) => !t.secret);
SEED_SPOTS.forEach(([x, z, zone], i) => {
  SEED_PINS.push({
    id: `seed-extra-${i + 1}`,
    template: SEED_TEMPLATES[i % SEED_TEMPLATES.length].id,
    name: SEED_NAMES[i % SEED_NAMES.length],
    note: SEED_NOTES[i % SEED_NOTES.length],
    x,
    z,
    zone,
    avatarUrl: '',
    createdAt: Date.now() - (i + 3) * 41 * 60 * 1000,
    seed: true,
  });
});

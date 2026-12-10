const KEY = 'chennai-pixel-city-streak-v1';

const DEFAULT = {
  lastCheckin: null,
  streak: 0,
  best: 0,
  total: 0,
  name: '',
  unlocked: { bike: false, car: false, flat: false },
  previewed: false,
};

export const REWARDS = [
  {
    id: 'bike',
    days: 3,
    label: 'Virtual bike',
    blurb: 'Parked outside Marina Residency.',
  },
  {
    id: 'car',
    days: 7,
    label: 'Virtual car',
    blurb: 'The second parking spot.',
  },
  {
    id: 'flat',
    days: 14,
    label: 'Virtual flat',
    blurb: 'A room you can visit, look out of and share. Not a real address.',
  },
];

function dayKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function yesterdayKey() {
  const date = new Date();
  date.setDate(date.getDate() - 1);
  return dayKey(date);
}

function read() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!raw) return { ...DEFAULT, unlocked: { ...DEFAULT.unlocked } };
    return {
      ...DEFAULT,
      ...raw,
      unlocked: { ...DEFAULT.unlocked, ...(raw.unlocked || {}) },
    };
  } catch (e) {
    return { ...DEFAULT, unlocked: { ...DEFAULT.unlocked } };
  }
}

function write(state) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch (e) { /* ignore */ }
}

function normalize(state) {
  const today = dayKey();
  if (state.lastCheckin && state.lastCheckin !== today && state.lastCheckin !== yesterdayKey()) {
    state.streak = 0;
  }
  return state;
}

function applyUnlocks(state) {
  const newly = [];
  for (const reward of REWARDS) {
    if (state.streak >= reward.days && !state.unlocked[reward.id]) {
      state.unlocked[reward.id] = true;
      newly.push(reward);
    }
  }
  return newly;
}

export function getState() {
  return normalize(read());
}

export function todayKey() {
  return dayKey();
}

// Rebuild the streak from the server's check-in days (newest device wins over
// stale local state, while keeping the longest historical run for rewards).
export function adoptServerDays(days) {
  const set = new Set((days || []).filter(Boolean).map(String));
  if (!set.size) return getState();
  const sorted = [...set].sort();
  let bestRun = 1;
  let run = 1;
  for (let i = 1; i < sorted.length; i++) {
    const prev = new Date(`${sorted[i - 1]}T00:00:00`);
    const cur = new Date(`${sorted[i]}T00:00:00`);
    if (Math.round((cur - prev) / 86400000) === 1) run += 1;
    else run = 1;
    bestRun = Math.max(bestRun, run);
  }

  const today = dayKey();
  const cursor = new Date();
  if (!set.has(today)) cursor.setDate(cursor.getDate() - 1);
  let current = 0;
  while (set.has(dayKey(cursor))) {
    current += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  const state = { ...normalize(read()) };
  state.streak = current;
  state.best = Math.max(state.best || 0, bestRun, current);
  state.total = Math.max(state.total || 0, set.size);
  state.lastCheckin = set.has(today)
    ? today
    : (set.has(yesterdayKey()) ? yesterdayKey() : null);

  const currentStreak = state.streak;
  state.streak = state.best;
  applyUnlocks(state);
  state.streak = currentStreak;
  write(state);
  return state;
}

export function isCheckedInToday() {
  return getState().lastCheckin === dayKey();
}

export function nextReward(state = getState()) {
  return REWARDS.find((reward) => !state.unlocked[reward.id]) || null;
}

export function checkIn() {
  const state = normalize(read());
  const today = dayKey();
  if (state.lastCheckin === today) {
    return { state, already: true, newly: [] };
  }
  state.streak = state.lastCheckin === yesterdayKey() ? state.streak + 1 : 1;
  state.lastCheckin = today;
  state.total += 1;
  state.best = Math.max(state.best, state.streak);
  const newly = applyUnlocks(state);
  write(state);
  return { state, already: false, newly };
}

// Demo controls for the preview. They deliberately do not touch real dates.
export function previewDay() {
  const state = normalize(read());
  state.streak += 1;
  state.total += 1;
  state.best = Math.max(state.best, state.streak);
  state.lastCheckin = dayKey();
  const newly = applyUnlocks(state);
  write(state);
  return { state, newly };
}

export function previewFlat() {
  const state = normalize(read());
  state.streak = Math.max(state.streak, 14);
  state.best = Math.max(state.best, state.streak);
  state.lastCheckin = dayKey();
  state.previewed = true;
  const newly = applyUnlocks(state);
  write(state);
  return { state, newly };
}

export function reset() {
  const state = { ...DEFAULT, unlocked: { ...DEFAULT.unlocked } };
  write(state);
  return state;
}

export function setName(name) {
  const state = normalize(read());
  state.name = String(name || '').slice(0, 20);
  write(state);
  return state;
}

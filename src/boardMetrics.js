import { db, supabaseReady } from './supabase.js?v=8';

// Board impressions and clicks are buffered in the browser and sent in one
// batched call per visit. A visitor walking the whole city produces at most one
// impression and one click per board (per browser session), then the queue is
// flushed on a timer or when the tab is hidden — so the database sees roughly
// one write per visitor, never one per frame.

const QUEUE_KEY = 'chennai-board-metrics-queue-v1';
const SEEN_KEY = 'chennai-board-metrics-seen-v1';
const FLUSH_MS = 60 * 1000;
const MAX_SLOTS_PER_BATCH = 60;

function readJson(store, key, fallback) {
  try {
    const raw = store.getItem(key);
    if (!raw) return fallback;
    const value = JSON.parse(raw);
    return value == null ? fallback : value;
  } catch (e) {
    return fallback;
  }
}

function loadQueue() {
  const q = readJson(localStorage, QUEUE_KEY, {});
  return q && typeof q === 'object' && !Array.isArray(q) ? q : {};
}

let queue = loadQueue();
let saveTimer = 0;
let flushTimer = 0;
let flushing = false;

function saveQueueSoon() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = 0;
    persistQueue();
  }, 800);
}

function persistQueue() {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = 0;
  }
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
  } catch (e) { /* storage disabled or full */ }
}

const seen = (() => {
  const arr = readJson(sessionStorage, SEEN_KEY, []);
  return new Set(Array.isArray(arr) ? arr : []);
})();

function markSeen(key) {
  seen.add(key);
  try {
    sessionStorage.setItem(SEEN_KEY, JSON.stringify([...seen].slice(-400)));
  } catch (e) { /* ignore */ }
}

function scheduleFlush() {
  if (flushTimer) return;
  flushTimer = setTimeout(() => {
    flushTimer = 0;
    flush();
  }, FLUSH_MS);
}

function bump(slotId, field) {
  const entry = queue[slotId] || { i: 0, c: 0 };
  entry[field] = (entry[field] || 0) + 1;
  queue[slotId] = entry;
  saveQueueSoon();
  if (Object.keys(queue).length >= MAX_SLOTS_PER_BATCH) flush();
  else scheduleFlush();
}

export function hasImpression(slotId) {
  return seen.has(`i:${slotId}`);
}

export function recordImpression(slotId) {
  if (!slotId) return false;
  const key = `i:${slotId}`;
  if (seen.has(key)) return false;
  markSeen(key);
  bump(slotId, 'i');
  return true;
}

export function recordClick(slotId) {
  if (!slotId) return false;
  const key = `c:${slotId}`;
  if (seen.has(key)) return false;
  markSeen(key);
  bump(slotId, 'c');
  return true;
}

// Send everything buffered so far in a single request. Counts keep accumulating
// while the request is in flight and are only subtracted once the write lands.
export async function flush() {
  if (flushing || !supabaseReady) return;
  const entries = Object.entries(queue).filter(([, v]) => (v.i || 0) + (v.c || 0) > 0);
  if (!entries.length) return;

  flushing = true;
  const batch = entries.map(([slot_id, v]) => ({
    slot_id,
    impressions: Math.min(Math.max(v.i || 0, 0), 200),
    clicks: Math.min(Math.max(v.c || 0, 0), 50),
  }));

  try {
    const { error } = await db.rpc('record_board_events', { p_events: batch });
    if (error) throw error;
    for (const sent of batch) {
      const cur = queue[sent.slot_id];
      if (!cur) continue;
      cur.i = Math.max(0, (cur.i || 0) - sent.impressions);
      cur.c = Math.max(0, (cur.c || 0) - sent.clicks);
      if (cur.i + cur.c <= 0) delete queue[sent.slot_id];
    }
    persistQueue();
  } catch (e) {
    // Keep the queue for the next flush / next visit.
    persistQueue();
  } finally {
    flushing = false;
  }
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      persistQueue();
      flush();
    }
  });
  window.addEventListener('pagehide', () => {
    persistQueue();
    flush();
  });
  // Retry anything left over from a previous visit once the page is settled.
  setTimeout(() => flush(), 8000);
}

import { supabase, db, supabaseReady } from './supabase.js?v=5';

// A synchronous cache of the signed-in profile, so existing UI code can keep
// calling getAccount()/isSignedIn() without awaiting. Supabase is the source of
// truth; this cache is hydrated on load and after every auth change.

const KEY = 'chennai-pixel-city-account-v1';

function readCache() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!raw || !raw.name) return null;
    return raw;
  } catch (e) {
    return null;
  }
}

function writeCache(account) {
  try {
    if (account) localStorage.setItem(KEY, JSON.stringify(account));
    else localStorage.removeItem(KEY);
  } catch (e) { /* ignore */ }
}

let current = readCache();
const listeners = new Set();

function emit() {
  for (const cb of listeners) {
    try { cb(current); } catch (e) { /* ignore */ }
  }
}

export function getAccount() {
  return current;
}

export function isSignedIn() {
  return !!current;
}

export function onAccount(cb) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function fallbackName(user) {
  const meta = user?.user_metadata || {};
  return String(
    meta.full_name || meta.name || (user?.email || '').split('@')[0] || 'Chennai local',
  ).slice(0, 24);
}

async function hydrate(user) {
  if (!user) return null;
  const meta = user.user_metadata || {};
  const profile = {
    id: user.id,
    name: fallbackName(user),
    email: user.email || '',
    avatar: meta.avatar_url || '',
    homeId: 'marina',
  };
  if (!supabaseReady) return profile;

  try {
    const { data } = await db
      .from('profiles')
      .select('name,email,avatar_url,home_id')
      .eq('id', user.id)
      .maybeSingle();
    if (data) {
      profile.name = data.name || profile.name;
      profile.email = data.email || profile.email;
      profile.avatar = data.avatar_url || profile.avatar;
      profile.homeId = data.home_id || profile.homeId;
    } else {
      await db.from('profiles').upsert({
        id: user.id,
        name: profile.name,
        email: profile.email,
        avatar_url: profile.avatar,
        home_id: profile.homeId,
      });
    }
  } catch (e) { /* offline or RLS — keep the local profile */ }
  return profile;
}

export async function initAuth() {
  if (!supabaseReady) {
    emit();
    return current;
  }
  try {
    const { data } = await supabase.auth.getSession();
    current = await hydrate(data?.session?.user || null);
    writeCache(current);
    emit();

    supabase.auth.onAuthStateChange(async (_event, session) => {
      current = await hydrate(session?.user || null);
      writeCache(current);
      emit();
    });
  } catch (e) { /* ignore */ }
  return current;
}

export async function signInWithGoogle() {
  if (!supabaseReady) throw new Error('Supabase is not configured yet. Add the anon key.');
  const redirectTo = `${window.location.origin}${window.location.pathname}`;
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo },
  });
  if (error) throw error;
}

export async function signOut() {
  if (supabaseReady) {
    try { await supabase.auth.signOut(); } catch (e) { /* ignore */ }
  }
  current = null;
  writeCache(null);
  emit();
}

export async function saveHome(homeId) {
  if (!current) return;
  current = { ...current, homeId };
  writeCache(current);
  emit();
  if (supabaseReady) {
    try {
      await db.from('profiles').update({ home_id: homeId }).eq('id', current.id);
    } catch (e) { /* ignore */ }
  }
}

export async function saveName(name) {
  if (!current) return;
  const clean = String(name || '').trim().slice(0, 24);
  current = { ...current, name: clean || current.name };
  writeCache(current);
  emit();
  if (supabaseReady) {
    try {
      await db.from('profiles').update({ name: current.name }).eq('id', current.id);
    } catch (e) { /* ignore */ }
  }
}

// Supabase access for hidden-message drops. The ciphertext is useless without
// the code; RLS lets anyone read a drop (needed for a shared link) but only the
// author can write it.
import { db, supabaseReady } from './supabase.js?v=8';

export async function saveHuntDrop(drop) {
  if (!supabaseReady) return false;
  try {
    const { error } = await db.from('hunt_drops').insert({
      pin_id: drop.pinId,
      author_id: drop.authorId,
      ciphertext: drop.ciphertext,
      iv: drop.iv,
      salt: drop.salt,
      kdf: drop.kdf || 'PBKDF2-SHA256',
      iterations: drop.iterations || 210000,
      hint: drop.hint || null,
      expires_at: drop.expiresAt || new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString(),
    });
    return !error;
  } catch (e) {
    return false;
  }
}

export async function huntDropsAvailable() {
  if (!supabaseReady) return false;
  try {
    const { error } = await db.from('hunt_drops').select('pin_id').limit(1);
    return !error;
  } catch (e) {
    return false;
  }
}

export async function fetchHuntDrop(pinId) {
  if (!supabaseReady) return null;
  try {
    let { data, error } = await db
      .from('hunt_drops')
      .select('pin_id,ciphertext,iv,salt,kdf,iterations,hint,expires_at')
      .eq('pin_id', pinId)
      .maybeSingle();
    if (error && /expires_at|column/i.test(error.message || '')) {
      ({ data, error } = await db
        .from('hunt_drops')
        .select('pin_id,ciphertext,iv,salt,kdf,iterations,hint')
        .eq('pin_id', pinId)
        .maybeSingle());
    }
    if (error || !data) return null;
    if (data.expires_at && new Date(data.expires_at).getTime() <= Date.now()) return null;
    return data;
  } catch (e) {
    return null;
  }
}

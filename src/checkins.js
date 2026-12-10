import { db, supabaseReady } from './supabase.js?v=6';

// Durable "days logged" history for signed-in visitors. One row per user per
// day, so the streak can be rebuilt on any device. Guests keep the local-only
// streak from streak.js; signing in adopts the server history.

export async function fetchCheckinDays(userId, limit = 200) {
  if (!userId || !supabaseReady) return [];
  try {
    const { data, error } = await db
      .from('checkins')
      .select('day')
      .eq('user_id', userId)
      .order('day', { ascending: false })
      .limit(limit);
    if (error) throw error;
    return (data || []).map((row) => String(row.day)).filter(Boolean);
  } catch (e) {
    return [];
  }
}

export async function saveCheckinDay(userId, day) {
  if (!userId || !day || !supabaseReady) return false;
  try {
    const { error } = await db.from('checkins').insert({ user_id: userId, day });
    if (error) {
      // 23505 = duplicate: already logged today, which is fine.
      if (error.code === '23505' || /duplicate/i.test(error.message || '')) return true;
      throw error;
    }
    return true;
  } catch (e) {
    return false;
  }
}

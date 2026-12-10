import { db, supabaseReady } from './supabase.js?v=6';

export async function saveShopRequest(data) {
  if (!supabaseReady) return { ok: false, reason: 'offline' };
  const startsAt = new Date();
  const endsAt = new Date(startsAt);
  endsAt.setMonth(endsAt.getMonth() + 1);
  const row = {
    user_id: data.userId || null,
    shop_no: Number(data.shopNo),
    name: String(data.name || '').slice(0, 40) || 'Unnamed shop',
    tagline: String(data.tagline || '').slice(0, 120) || null,
    website: String(data.website || '').slice(0, 300) || null,
    email: String(data.email || '').slice(0, 200),
    price_monthly: data.shopNo <= 5 ? 0 : 500,
    term_months: 1,
    starts_at: startsAt.toISOString(),
    ends_at: endsAt.toISOString(),
    status: 'pending_email',
  };
  try {
    const { error } = await db.from('virtual_shops').insert(row);
    if (error) throw error;
    return { ok: true, row };
  } catch (error) {
    return { ok: false, error };
  }
}

export function shopEmailLink(data) {
  const price = data.shopNo <= 5 ? 'free for the first month' : '₹500/month';
  const subject = `Virtual Bazaar shop ${String(data.shopNo).padStart(2, '0')} — Chennai Pixel City`;
  const body = [
    'Hi Chennai Pixel City team,',
    '',
    `I’d like to open a virtual shop in the Virtual Bazaar.`,
    `Shop number: ${String(data.shopNo).padStart(2, '0')}`,
    `Plan: ${price} · 1 month`,
    '',
    `Shop name: ${data.name || ''}`,
    `One line: ${data.tagline || ''}`,
    `Website: ${data.website || ''}`,
    `Email: ${data.email || ''}`,
    '',
    'Please send the next steps.',
    '',
    'Thanks!',
  ].join('\n');
  return `mailto:support@ikibikilabs.space?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

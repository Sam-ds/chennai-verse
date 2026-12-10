import { db, supabaseReady } from './supabase.js?v=6';
import { TERM_MONTHS } from './pricing.js?v=6';

// Billboard enquiries are stored in chennai.billboard_reservations.
// Payments are not wired yet, so the status starts as "pending_email".
export async function saveBillboardReservation(data) {
  if (!supabaseReady) return { ok: false, reason: 'offline' };
  const startsAt = data.startsAt ? new Date(data.startsAt) : new Date();
  const endsAt = data.endsAt
    ? new Date(data.endsAt)
    : new Date(new Date(startsAt).setMonth(startsAt.getMonth() + (data.termMonths || TERM_MONTHS)));
  const row = {
    user_id: data.userId || null,
    slot_id: data.slotId || null,
    tier: data.tier || 'standard',
    zone_id: data.zoneId || null,
    brand_name: String(data.brandName || '').slice(0, 40) || 'Unnamed brand',
    tagline: String(data.tagline || '').slice(0, 120) || null,
    website: String(data.website || '').slice(0, 300) || null,
    email: String(data.email || '').slice(0, 200),
    phone: String(data.phone || '').slice(0, 40) || null,
    color: data.color || null,
    amount_inr: data.amount == null ? null : Math.round(data.amount),
    gst_inr: data.gst == null ? null : Math.round(data.gst),
    total_inr: data.total == null ? null : Math.round(data.total),
    term_months: data.termMonths || TERM_MONTHS,
    starts_at: startsAt.toISOString(),
    ends_at: endsAt.toISOString(),
    status: 'pending_email',
    source: data.source || 'web',
    notes: String(data.notes || '').slice(0, 500) || null,
    is_founding: data.founding !== false,
  };
  try {
    let { error } = await db.from('billboard_reservations').insert(row);
    if (error && /is_founding|column/i.test(error.message || '')) {
      // Pre-migration schema: save the request without the founding flag.
      const { is_founding, ...legacy } = row;
      ({ error } = await db.from('billboard_reservations').insert(legacy));
    }
    if (error) throw error;
    return { ok: true, row };
  } catch (error) {
    return { ok: false, error };
  }
}

const money = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;

export function emailReserveLink(data) {
  const tier = data.tierLabel || data.tier || 'board';
  const zone = data.zoneName || data.zoneId || 'Chennai';
  const term = data.termMonths || TERM_MONTHS;
  const subject = `Request a ${tier} board — ${zone} · Chennai Pixel City`;
  const lines = [
    'Hi Chennai Pixel City team,',
    '',
    `I’d like to request the ${tier} board in ${zone}.`,
    data.placement ? `Placement: ${data.placement}` : '',
    '',
    `Brand: ${data.brandName || data.name || ''}`,
    `One line: ${data.tagline || ''}`,
    `Website: ${data.website || data.url || ''}`,
    `Email ID: ${data.email || ''}`,
    `Phone: ${data.phone || ''}`,
    '',
    `Plan: ${term} months`,
    data.total != null ? `Quoted: ${money(data.amount)} + GST ${money(data.gst)} = ${money(data.total)}` : '',
    '',
    'Please confirm availability and send the next steps.',
    '',
    'Thanks!',
  ].join('\n');
  return `mailto:support@ikibikilabs.space?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines)}`;
}

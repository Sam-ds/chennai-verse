import { TERM_MONTHS } from './pricing.js?v=8';

const money = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;

export function emailReserveLink(data) {
  const tier = data.tierLabel || data.tier || 'board';
  const zone = data.zoneName || data.zoneId || 'Chennai';
  const term = data.termMonths || TERM_MONTHS;
  const subject = `Request a ${tier} board — ${zone} · Chennai Verse`;
  const lines = [
    'Hi Chennai Verse team,',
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

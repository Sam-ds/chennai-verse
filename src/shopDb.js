export function shopEmailLink(data) {
  const price = data.shopNo <= 5 ? 'free for the first month' : '₹500/month';
  const subject = `Virtual Bazaar shop ${String(data.shopNo).padStart(2, '0')} — Chennai Verse`;
  const body = [
    'Hi Chennai Verse team,',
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

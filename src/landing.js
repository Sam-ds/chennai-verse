import { ZONES, ZONE_BY_ID, TIERS } from './config.js?v=11';
import { SLOTS } from './ads.js?v=13';
import { SEED_PINS, loadPins, templateFor, timeAgo } from './pins.js?v=18';
import { getAccount } from './account.js?v=10';
import { PRICING, PRICING_BY_ID, FOUNDING_CAP, FOUNDING_SEED, TERM_MONTHS, TERM_OPTIONS, priceFor } from './pricing.js?v=8';
import { drawSponsorAd } from './adArt.js?v=5';
import { buildShareCard, downloadCanvas, slugify } from './shareCard.js?v=12';
import { track, getUtm } from './analytics.js';
import { formatINR } from './utils.js';
import { emailReserveLink } from './billboardDb.js?v=6';

const CLAIMS_KEY = 'chennai-pixel-city-claims-v1';
const RESERVATIONS_KEY = 'chennai-pixel-city-founding-v1';
// Clear preview claims/reservations once for the production launch.
try {
  if (!localStorage.getItem('chennai-prod-clean-v1')) {
    localStorage.removeItem(CLAIMS_KEY);
    localStorage.removeItem(RESERVATIONS_KEY);
    localStorage.setItem('chennai-prod-clean-v1', '1');
  }
} catch (e) { /* private mode */ }
const $ = (id) => document.getElementById(id);
const coTerm = $('co-term');

const state = {
  name: '',
  tagline: '',
  color: '#0e7490',
  tier: 'mega',
  zone: 'marina',
  term: TERM_MONTHS,
  slotId: null,
  lastReservation: null,
};

// ---------------------------------------------------------------------------
// placement helpers — the 3D city has 50 real, clickable boards. The preview
// shows those exact positions, not just a size tier.
// ---------------------------------------------------------------------------
const SLOT_TIER = {
  mega: 'mega',
  premium: 'premium',
  standard: 'standard',
  starter: 'starter',
  small: 'starter',
};

const zoneName = (id) => (ZONE_BY_ID[id] ? ZONE_BY_ID[id].name : 'Marina Beach');

function slotTierFor(tierId) {
  return Object.prototype.hasOwnProperty.call(SLOT_TIER, tierId) ? SLOT_TIER[tierId] : null;
}

function availableSlots(zoneId, tierId) {
  const slotTier = slotTierFor(tierId);
  if (!slotTier) return [];
  return SLOTS.filter((s) => s.zoneId === zoneId && !s.advertiser && s.tier === slotTier);
}

function firstAvailableSlot(tierId) {
  const slotTier = slotTierFor(tierId);
  if (!slotTier) return null;
  return SLOTS.find((s) => !s.advertiser && s.tier === slotTier) || null;
}

function slotKind(slot) {
  if (slot.type === 'pole') return 'Highway hoarding';
  if (slot.type === 'roof') return 'Rooftop board';
  return 'Landmark facade';
}

function slotLine(slot) {
  return `${slotKind(slot)} · ${slot.size[0]} × ${slot.size[1]} ft`;
}

function slotOption(slot) {
  const n = slot.id.split('-').pop();
  return `${slotLine(slot)} · ${n}`;
}

// ---------------------------------------------------------------------------
// stored state / counter
// ---------------------------------------------------------------------------
function readJson(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key) || 'null') ?? fallback;
  } catch (e) {
    return fallback;
  }
}

function getCityClaims() {
  const claims = readJson(CLAIMS_KEY, {});
  return Object.keys(claims).length;
}

function getReservations() {
  const list = readJson(RESERVATIONS_KEY, []);
  return Array.isArray(list) ? list : [];
}

function saveReservations(list) {
  try {
    localStorage.setItem(RESERVATIONS_KEY, JSON.stringify(list.slice(-200)));
  } catch (e) { /* ignore */ }
}

function claimedCount() {
  return Math.min(
    FOUNDING_CAP,
    FOUNDING_SEED + getCityClaims() + getReservations().length,
  );
}

function updateCounter() {
  const claimed = claimedCount();
  const left = Math.max(0, FOUNDING_CAP - claimed);
  const finalLeft = $('final-left');
  if (finalLeft) finalLeft.textContent = left;
}

// ---------------------------------------------------------------------------
// render zone cards + pricing
// ---------------------------------------------------------------------------
const ZONE_ICONS = {
  marina: '<svg viewBox="0 0 48 48" class="zone-icon" aria-hidden="true"><path d="M20 41h8l-2-23h-4z"/><path d="M21 24h6M21.6 30h4.8M21.6 35h4.8"/><path d="M17 17h14"/><path d="M24 17V9"/><path d="M20 9h8l-4-4z"/><path d="M13 13l4 4M35 13l-4 4M8 20l5 1M40 20l-5 1"/></svg>',
  annasalai: '<svg viewBox="0 0 48 48" class="zone-icon" aria-hidden="true"><path d="M4 36h40"/><path d="M4 28h40"/><path d="M10 43l9-27M38 43L30 16"/><path d="M19 36v-4M29 36v-4"/><circle cx="14" cy="33" r="2"/><circle cx="33" cy="23" r="2"/></svg>',
  tnagar: '<svg viewBox="0 0 48 48" class="zone-icon" aria-hidden="true"><path d="M14 19h20l-2 22H16z"/><path d="M19 19v-4a5 5 0 0 1 10 0v4"/><path d="M8 12l6 3M40 12l-6 3M12 7l4 4M36 7l-4 4"/><path d="M20 27h8M20 32h8"/></svg>',
  omr: '<svg viewBox="0 0 48 48" class="zone-icon" aria-hidden="true"><path d="M12 41V24h8v17M26 41V14h8v27"/><path d="M7 41h34"/><path d="M16 29h0M30 20h0M30 27h0M30 34h0"/><circle cx="30" cy="8" r="2"/><path d="M30 10v3"/></svg>',
  central: '<svg viewBox="0 0 48 48" class="zone-icon" aria-hidden="true"><path d="M7 41V25h34v16"/><path d="M7 25L24 14l17 11"/><path d="M18 41V31a6 6 0 0 1 12 0v10"/><path d="M24 14V7M20 7h8"/><circle cx="24" cy="18" r="2"/><path d="M11 41h26"/></svg>',
  kathipara: '<svg viewBox="0 0 48 48" class="zone-icon" aria-hidden="true"><path d="M24 4v11a9 9 0 1 0 9 9h11"/><path d="M24 44V33a9 9 0 1 0-9-9H4"/><path d="M4 24h11M33 24h11"/><circle cx="24" cy="24" r="3"/></svg>',
  mylapore: '<svg viewBox="0 0 48 48" class="zone-icon" aria-hidden="true"><path d="M14 41h20l-3-8H17z"/><path d="M17 33h14l-2-6H19z"/><path d="M19 27h10l-2-5h-6z"/><path d="M24 22v-5"/><path d="M22 17c0-3 4-3 4 0"/><path d="M9 41h30"/><path d="M12 37h24"/></svg>',
  besant: '<svg viewBox="0 0 48 48" class="zone-icon" aria-hidden="true"><path d="M12 41V29a12 12 0 0 1 24 0v12"/><path d="M18 41V31a6 6 0 0 1 12 0v10"/><path d="M8 41h32"/><path d="M4 45c2-2 4-2 6 0M20 45c2-2 4-2 6 0M36 45c2-2 4-2 6 0"/></svg>',
};

const zoneGrid = $('zone-grid');
ZONES.forEach((zone, i) => {
  const zoneSlots = SLOTS.filter((s) => s.zoneId === zone.id && !s.advertiser);
  const minTierKey = zoneSlots
    .map((s) => s.tier)
    .sort((a, b) => TIERS[a].founding - TIERS[b].founding)[0];
  const actualTier = minTierKey ? TIERS[minTierKey] : null;
  const tierCount = new Set(zoneSlots.map((s) => s.tier)).size;
  const card = document.createElement('a');
  card.className = 'zone-card';
  card.href = `./city.html?zone=${zone.id}&utm_source=landing&utm_medium=zone`;
  card.style.setProperty('--z', zone.color);
  card.innerHTML = `
    <div class="zone-stamp">
      <span class="zone-index">${String(i + 1).padStart(2, '0')}</span>
      <span class="zone-tier">${actualTier ? `${tierCount} tier${tierCount === 1 ? '' : 's'}` : 'Attraction'}</span>
      ${ZONE_ICONS[zone.id] || ''}
    </div>
    <div class="zone-body">
      <h3>${zone.name}</h3>
      <p>${zone.landmark}</p>
      <div class="zone-foot">
        <span class="zone-from"><small>${actualTier ? 'From' : 'Attraction'}</small>${actualTier ? `${formatINR(actualTier.founding)} <em>3 mo</em>` : ' No boards'}</span>
        <span class="zone-go">${actualTier ? 'Open in 3D' : 'Explore in 3D'} <span>↗</span></span>
      </div>
    </div>
  `;
  card.addEventListener('click', () => track('open_zone', { zone: zone.id }));
  zoneGrid.appendChild(card);
});

const priceGrid = $('price-grid');
PRICING.forEach((tier) => {
  const card = document.createElement('article');
  card.className = `price-card${tier.popular ? ' popular' : ''}`;
  card.style.setProperty('--tier', tier.color);
  const base = priceFor(tier, TERM_MONTHS);
  const trial = priceFor(tier, 1);
  const half = priceFor(tier, 6);
  const previewSlot = firstAvailableSlot(tier.id)
    || SLOTS.find((s) => s.tier === slotTierFor(tier.id));
  const previewHref = previewSlot
    ? `./city.html?board=${encodeURIComponent(previewSlot.id)}&utm_source=landing&utm_medium=preview`
    : './city.html';
  card.innerHTML = `
    ${tier.popular ? '<span class="sticker">Popular</span>' : ''}
    <div class="price-top">
      <span class="price-name">${tier.label}</span>
      <span class="price-size">${tier.size} size</span>
    </div>
    <div class="price-amount">${formatINR(base)}<small> / 3 months</small></div>
    <div class="price-public">1-month trial ${formatINR(trial)} · 6 months ${formatINR(half)}</div>
    <div class="price-slots">${tier.slots} of 50 boards</div>
    <p class="price-blurb">${tier.blurb}</p>
    <ul class="price-features">
      ${tier.features.map((f) => `<li>${f}</li>`).join('')}
    </ul>
    <a class="btn btn-ink price-btn" href="${previewHref}" data-tier="${tier.id}">Preview in 3D</a>
  `;
  card.querySelector('a.price-btn').addEventListener('click', () => {
    track('preview_tier', { tier: tier.id, slot: previewSlot ? previewSlot.id : '' });
  });
  priceGrid.appendChild(card);
});

// community pin teaser — names only after sign-up
const pinTeaser = $('pin-teaser');
if (pinTeaser) {
  if (!getAccount()) {
    const count = loadPins().length;
    const gate = document.createElement('div');
    gate.className = 'pin-gate-card';
    gate.innerHTML = `
      <span class="pin-gate-lock">✦</span>
      <div class="pin-gate-text">
        <b>${count} people are pinned around Chennai.</b>
        <span>Sign up in the city to see who's chilling, hiring or up for coffee.</span>
      </div>
      <a class="btn btn-ink" href="./city.html?join=1">Join the city</a>
    `;
    pinTeaser.appendChild(gate);
  } else {
    const picks = [...loadPins()].sort((a, b) => b.createdAt - a.createdAt).slice(0, 3);
    for (const pin of picks) {
      const template = templateFor(pin.template);
      const item = document.createElement('a');
      item.className = 'pin-mini';
      item.href = `./city.html?pin=${pin.id}`;
      item.style.setProperty('--pc', template.color);
      item.innerHTML = `
        <div class="pin-mini-top"><span class="dot"></span>${template.short}</div>
        <h3></h3>
        <p></p>
        <div class="pin-mini-meta"><span></span><span></span></div>
        <span class="pin-arrow">See it on the map ↗</span>
      `;
      // user-supplied fields via textContent (never innerHTML) to prevent XSS
      item.querySelector('h3').textContent = pin.name || '';
      item.querySelector('p').textContent = pin.note || '';
      const metaSpans = item.querySelectorAll('.pin-mini-meta span');
      metaSpans[0].textContent = pin.zone || '';
      metaSpans[1].textContent = timeAgo(pin.createdAt);
      pinTeaser.appendChild(item);
    }
  }
}

// select options
const pvZone = $('pv-zone');
if (pvZone) {
  pvZone.innerHTML = ZONES.map((z) => `<option value="${z.id}">${z.name}</option>`).join('');
  pvZone.value = state.zone;
}
const coZoneEl = $('co-zone');
if (coZoneEl) coZoneEl.innerHTML = ZONES.map((z) => `<option value="${z.id}">${z.name}</option>`).join('');

const HERO_TIERS = PRICING;
for (const select of [$('pv-tier'), $('co-tier')].filter(Boolean)) {
  select.innerHTML = HERO_TIERS.map((t) => (
    `<option value="${t.id}"${t.id === state.tier ? ' selected' : ''}>${t.label} — ${formatINR(priceFor(t, TERM_MONTHS))} / 3 months</option>`
  )).join('');
}
if (coTerm) {
  coTerm.innerHTML = TERM_OPTIONS.map((t) => (
    `<option value="${t.months}"${t.months === TERM_MONTHS ? ' selected' : ''}>${t.label}</option>`
  )).join('');
}

// ---------------------------------------------------------------------------
// live preview (optional — the home page omits the "Type it" proof block)
// ---------------------------------------------------------------------------
const previewCanvas = $('preview-canvas');
const previewCtx = previewCanvas ? previewCanvas.getContext('2d') : null;

function activeAd() {
  return {
    name: state.name.trim() || 'Your Brand',
    tagline: state.tagline.trim() || 'Your tagline here.',
    color: state.color,
  };
}

function drawPreview() {
  if (!previewCtx) return;
  const tier = PRICING_BY_ID[state.tier] || PRICING_BY_ID.mega;
  const zone = ZONE_BY_ID[state.zone] || ZONE_BY_ID.marina;
  const meta = {
    zoneName: zone.name,
    tierLabel: tier.label,
    tierColor: tier.color,
    price: tier.founding,
  };
  previewCtx.clearRect(0, 0, previewCanvas.width, previewCanvas.height);
  drawSponsorAd(previewCtx, previewCanvas.width, previewCanvas.height, activeAd(), meta);
  const badge = $('pv-badge');
  const caption = $('pv-caption');
  if (badge) badge.textContent = `${tier.label} spot`;
  if (caption) caption.textContent = `${zone.name} · from ${formatINR(tier.founding)}`;
}

function onPreview(id, ev, fn) {
  const el = $(id);
  if (el) el.addEventListener(ev, fn);
}

onPreview('pv-name', 'input', (e) => {
  state.name = e.target.value;
  drawPreview();
});
onPreview('pv-tagline', 'input', (e) => {
  state.tagline = e.target.value;
  drawPreview();
});
onPreview('pv-color', 'input', (e) => {
  state.color = e.target.value;
  drawPreview();
});
onPreview('pv-zone', 'change', (e) => {
  state.zone = e.target.value;
  drawPreview();
  track('preview_zone', { zone: state.zone });
});
onPreview('pv-tier', 'change', (e) => {
  state.tier = e.target.value;
  drawPreview();
  track('preview_tier', { tier: state.tier });
});

onPreview('pv-reserve', 'click', () => {
  openCheckout({
    tier: state.tier,
    zone: state.zone,
    name: state.name.trim(),
    tagline: state.tagline.trim(),
    color: state.color,
  });
});

onPreview('pv-share', 'click', () => {
  if (!previewCanvas) return;
  const tier = PRICING_BY_ID[state.tier] || PRICING_BY_ID.mega;
  const ad = activeAd();
  const card = buildShareCard(previewCanvas, ad, {
    zoneName: zoneName(state.zone),
    tierLabel: tier.label,
    tierColor: tier.color,
    index: Math.min(100, claimedCount() + 1),
  });
  downloadCanvas(card, `${slugify(ad.name)}-chennai-board.png`);
  track('share_card_preview', { tier: tier.id, zone: state.zone });
});

drawPreview();

// ---------------------------------------------------------------------------
// checkout drawer
// ---------------------------------------------------------------------------
const drawer = $('checkout');
const backdrop = $('checkout-backdrop');
const checkoutMain = $('checkout-main');
const checkoutSuccess = $('checkout-success');
const checkoutForm = $('checkout-form');
const checkoutCanvas = $('checkout-canvas');
const checkoutCtx = checkoutCanvas.getContext('2d');
const successCanvas = $('success-canvas');
const successCtx = successCanvas.getContext('2d');
const coTier = $('co-tier');
const coZone = $('co-zone');
const coSlot = $('co-slot');
const coSlotNote = $('co-slot-note');
const coName = $('co-name');
const coTagline = $('co-tagline');
const coColor = $('co-color');
const coUrl = $('co-url');
const coEmail = $('co-email');
const coPhone = $('co-phone');

let lastFocus = null;

function selectedCheckoutSlot() {
  if (!coSlot.value || coSlot.value === 'auto') return null;
  return SLOTS.find((s) => s.id === coSlot.value) || null;
}

function updatePlacement() {
  const slot = selectedCheckoutSlot();
  const tier = PRICING_BY_ID[coTier.value] || PRICING_BY_ID.mega;
  const label = slot
    ? `${zoneName(coZone.value)} · ${slotLine(slot)}`
    : `${zoneName(coZone.value)} · ${tier.label} · first available`;
  const el = $('co-placement');
  if (el) el.textContent = label;
}

function refreshCheckoutSlots() {
  const zoneId = coZone.value || 'marina';
  const tierId = coTier.value || 'mega';
  const tier = PRICING_BY_ID[tierId] || PRICING_BY_ID.mega;
  const slots = availableSlots(zoneId, tierId);
  const previous = coSlot.value;
  coSlot.innerHTML = '';

  if (slots.length) {
    for (const slot of slots) {
      const option = document.createElement('option');
      option.value = slot.id;
      option.textContent = slotOption(slot);
      coSlot.appendChild(option);
    }
    coSlot.value = slots.some((s) => s.id === previous) ? previous : slots[0].id;
    const selected = slots.find((s) => s.id === coSlot.value);
    coSlotNote.textContent = selected ? selected.desc : '';
  } else {
    const option = document.createElement('option');
    option.value = 'auto';
    option.textContent = `First available ${tier.label} board in ${zoneName(zoneId)}`;
    coSlot.appendChild(option);
    coSlotNote.textContent = 'No exact board is open in this zone and size right now. We allocate the first available one after checkout.';
  }
  updatePlacement();
}

function openCheckout(prefill = {}) {
  lastFocus = document.activeElement;
  const nextTier = prefill.tier || state.tier || 'mega';
  const fallback = firstAvailableSlot(nextTier);
  const nextZone = prefill.zone || (fallback ? fallback.zoneId : state.zone) || 'marina';
  state.tier = nextTier;
  state.zone = nextZone;
  state.term = prefill.term || state.term || TERM_MONTHS;
  coTier.value = nextTier;
  coZone.value = nextZone;
  if (coTerm) coTerm.value = String(state.term);
  coName.value = prefill.name || state.name || '';
  coTagline.value = prefill.tagline || state.tagline || '';
  coColor.value = prefill.color || state.color || '#0e7490';
  coUrl.value = prefill.url || '';
  coEmail.value = prefill.email || '';
  coPhone.value = prefill.phone || '';
  checkoutMain.hidden = false;
  checkoutSuccess.hidden = true;
  drawer.hidden = false;
  backdrop.hidden = false;
  document.body.style.overflow = 'hidden';
  refreshCheckoutSlots();
  drawCheckout();
  track('begin_checkout', { tier: state.tier, zone: state.zone, source: prefill.source || 'landing' });
  setTimeout(() => coName.focus(), 120);
}

function closeCheckout() {
  drawer.hidden = true;
  backdrop.hidden = true;
  document.body.style.overflow = '';
  if (lastFocus && lastFocus.focus) lastFocus.focus();
}

function checkoutAd() {
  return {
    name: coName.value.trim() || 'Your Brand',
    tagline: coTagline.value.trim() || 'Your tagline here.',
    color: coColor.value || '#0e7490',
  };
}

function checkoutTotals() {
  const tier = PRICING_BY_ID[coTier.value] || PRICING_BY_ID.mega;
  const term = Number(state.term || TERM_MONTHS);
  const price = priceFor(tier, term);
  const gst = Math.round(price * 0.18);
  return { tier, term, price, gst, total: price + gst };
}

function drawCheckout() {
  const { tier, price } = checkoutTotals();
  const termLabel = (TERM_OPTIONS.find((t) => t.months === state.term) || {}).label || `${state.term} months`;
  const meta = {
    zoneName: zoneName(coZone.value),
    tierLabel: `${tier.label} · ${termLabel}`,
    tierColor: tier.color,
    price,
  };
  checkoutCtx.clearRect(0, 0, checkoutCanvas.width, checkoutCanvas.height);
  drawSponsorAd(checkoutCtx, checkoutCanvas.width, checkoutCanvas.height, checkoutAd(), meta);
  $('co-price').textContent = formatINR(price);
  $('co-gst').textContent = formatINR(checkoutTotals().gst);
  $('co-total').textContent = formatINR(checkoutTotals().total);
  $('co-submit').textContent = `Reserve · ${formatINR(checkoutTotals().total)}`;
  updatePlacement();
}

[coName, coTagline, coColor].forEach((el) => {
  el.addEventListener('input', drawCheckout);
  el.addEventListener('change', drawCheckout);
});
coZone.addEventListener('change', () => {
  state.zone = coZone.value;
  refreshCheckoutSlots();
  drawCheckout();
});
coTier.addEventListener('change', () => {
  state.tier = coTier.value;
  refreshCheckoutSlots();
  drawCheckout();
});
if (coTerm) {
  coTerm.addEventListener('change', () => {
    state.term = Number(coTerm.value) || TERM_MONTHS;
    drawCheckout();
    track('select_term', { term: state.term });
  });
}
coSlot.addEventListener('change', updatePlacement);

$('checkout-close').addEventListener('click', closeCheckout);
backdrop.addEventListener('click', closeCheckout);
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !drawer.hidden) closeCheckout();
});

checkoutForm.addEventListener('submit', (e) => {
  e.preventDefault();
  if (!coName.value.trim()) {
    coName.focus();
    return;
  }
  if (!coEmail.value.trim() || !coEmail.checkValidity()) {
    coEmail.focus();
    return;
  }
  const { tier, price, gst, total, term } = checkoutTotals();
  const slot = selectedCheckoutSlot();
  const zone = ZONE_BY_ID[coZone.value] || ZONE_BY_ID.marina;
  const placement = {
    zoneId: zone.id,
    zoneName: zone.name,
    slotId: slot ? slot.id : null,
    slotLabel: slot ? slotOption(slot) : `First available ${tier.label}`,
    slotDesc: slot ? slot.desc : '',
    boardLine: slot ? slotLine(slot) : `${tier.label} · first available`,
  };
  const list = getReservations();
  const index = Math.min(FOUNDING_CAP, FOUNDING_SEED + getCityClaims() + list.length + 1);
  const startsAt = new Date();
  const endsAt = new Date(startsAt);
  endsAt.setMonth(endsAt.getMonth() + term);
  const reservation = {
    id: `founding-${Date.now()}`,
    index,
    tier: tier.id,
    tierLabel: `${tier.label} · ${term} months`,
    placement,
    name: coName.value.trim(),
    tagline: coTagline.value.trim(),
    color: coColor.value,
    url: coUrl.value.trim(),
    email: coEmail.value.trim(),
    phone: coPhone.value.trim(),
    price,
    gst,
    total,
    termMonths: term,
    startsAt: startsAt.toISOString(),
    endsAt: endsAt.toISOString(),
    createdAt: new Date().toISOString(),
    utm: getUtm(),
    status: 'reserved',
  };
  list.push(reservation);
  saveReservations(list);
  const emailPayload = {
    userId: (getAccount()?.id) || null,
    slotId: placement.slotId,
    tier: tier.id,
    tierLabel: tier.label,
    zoneId: zone.id,
    zoneName: zone.name,
    placement: placement.boardLine,
    brandName: reservation.name,
    tagline: reservation.tagline,
    website: reservation.url,
    email: reservation.email,
    phone: reservation.phone,
    color: reservation.color,
    amount: reservation.price,
    gst: reservation.gst,
    total: reservation.total,
    termMonths: reservation.termMonths,
    startsAt: reservation.startsAt,
    endsAt: reservation.endsAt,
    source: 'landing',
  };
  // The home page is preview-only: it never writes reservation rows.
  // Prices and availability are local constants; the email request is the action.
  const emailHref = emailReserveLink(emailPayload);
  const successEmail = $('success-email-link');
  if (successEmail) successEmail.href = emailHref;
  const checkoutEmail = $('co-email-link');
  if (checkoutEmail) checkoutEmail.href = emailHref;
  state.lastReservation = reservation;
  state.name = reservation.name;
  state.tagline = reservation.tagline;
  state.color = reservation.color;
  state.zone = zone.id;
  updateCounter();

  // success view
  const ad = { name: reservation.name, tagline: reservation.tagline, color: reservation.color };
  const meta = {
    zoneName: zone.name,
    tierLabel: tier.label,
    tierColor: tier.color,
    index,
  };
  successCtx.clearRect(0, 0, successCanvas.width, successCanvas.height);
  drawSponsorAd(successCtx, successCanvas.width, successCanvas.height, ad, meta);
  $('success-number').textContent = `#${String(index).padStart(3, '0')}`;
  $('success-email').textContent = reservation.email;
  $('success-placement').textContent = `${zone.name} · ${placement.boardLine}`;
  const termEl = $('success-term');
  if (termEl) {
    const start = startsAt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
    const end = endsAt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
    termEl.textContent = `${reservation.termMonths}-month term · ${start} to ${end}`;
  }
  const cityLink = $('success-city');
  if (cityLink) cityLink.href = `./city.html?zone=${zone.id}&utm_source=landing&utm_medium=success`;
  checkoutMain.hidden = true;
  checkoutSuccess.hidden = false;
  drawer.scrollTop = 0;

  track('reservation', {
    tier: tier.id,
    zone: zone.id,
    slot: placement.slotId,
    value: tier.founding,
    total,
    index,
    brand: reservation.name,
  });
});

$('download-share').addEventListener('click', () => {
  const r = state.lastReservation;
  if (!r) return;
  const tier = PRICING_BY_ID[r.tier] || PRICING_BY_ID.premium;
  const card = buildShareCard(successCanvas, { name: r.name, tagline: r.tagline, color: r.color }, {
    zoneName: r.placement?.zoneName || 'Marina Beach',
    tierLabel: tier.label,
    tierColor: tier.color,
    index: r.index,
  });
  downloadCanvas(card, `${slugify(r.name)}-board.png`);
  track('share_card_success', { tier: r.tier });
});

// ---------------------------------------------------------------------------
// nav + events
// ---------------------------------------------------------------------------
const nav = $('nav');
window.addEventListener('scroll', () => {
  nav.classList.toggle('solid', window.scrollY > 18);
}, { passive: true });

for (const link of document.querySelectorAll('a[href*="city.html"]')) {
  link.addEventListener('click', () => {
    track('explore_city', { from: link.textContent.trim().slice(0, 40) });
  });
}

updateCounter();
track('view_landing', { claimed: claimedCount() });

// Canvas typography follows the webfonts.
if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(() => {
    drawPreview();
    drawCheckout();
  });
}

// expose for QA / the console
window.__landing = {
  openCheckout,
  closeCheckout,
  claimedCount,
  getReservations,
  state,
};

// Ledger numbers count up once when the strip scrolls into view.
function initLedgerCounts() {
  const els = [...document.querySelectorAll('.ledger .ledger-item b')];
  if (!els.length || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const animate = (el) => {
    const node = el.firstChild;
    if (!node || node.nodeType !== 3) return;
    const target = parseInt(node.nodeValue.replace(/[^\d]/g, ''), 10);
    if (!Number.isFinite(target)) return;
    const start = performance.now();
    const tick = (now) => {
      const p = Math.min(1, (now - start) / 900);
      const eased = 1 - Math.pow(1 - p, 3);
      node.nodeValue = String(Math.round(target * eased));
      if (p < 1) requestAnimationFrame(tick);
      else node.nodeValue = String(target);
    };
    node.nodeValue = '0';
    requestAnimationFrame(tick);
  };
  if (!('IntersectionObserver' in window)) {
    els.forEach(animate);
    return;
  }
  const io = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      animate(entry.target);
      io.unobserve(entry.target);
    }
  }, { threshold: 0.4 });
  els.forEach((el) => io.observe(el));
}
initLedgerCounts();

// Type the two accent lines once; the full text stays in the DOM for crawlers.
async function typeHeroLines() {
  const nodes = [...document.querySelectorAll('.hero-copy h1 [data-type]')];
  if (!nodes.length || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  await wait(520);
  for (const el of nodes) {
    const text = el.getAttribute('data-type') || el.textContent;
    el.textContent = '';
    el.classList.add('typing');
    for (const char of text) {
      el.textContent += char;
      await wait(28);
    }
    el.classList.remove('typing');
    await wait(130);
  }
}
typeHeroLines();

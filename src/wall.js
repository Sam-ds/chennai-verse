import { ZONES, ZONE_BY_ID } from './config.js?v=7';
import { SLOTS } from './ads.js?v=7';
import { PRICING_BY_ID } from './pricing.js';
import { drawSponsorAd } from './adArt.js?v=2';
import { buildShareCard, downloadCanvas, slugify } from './shareCard.js?v=8';
import { track } from './analytics.js';
import {
  formatINR, formatCompactINR, mulberry32,
} from './utils.js';

const WALL_KEY = 'chennai-pixel-city-wall-v1';
const WALL_TIMES_KEY = 'chennai-pixel-city-wall-times-v1';
const CITY_CLAIMS_KEY = 'chennai-pixel-city-claims-v1';
const $ = (id) => document.getElementById(id);

function safeUrl(value) {
  try {
    const url = new URL(String(value || ''), window.location.origin);
    return (url.protocol === 'http:' || url.protocol === 'https:') ? url.href : '#';
  } catch (e) {
    return '#';
  }
}

const TIER_FOR_SLOT = {
  mega: 'mega',
  premium: 'premium',
  standard: 'standard',
  starter: 'small',
};

const QUOTA = {
  mega: 8,
  premium: 72,
  standard: 220,
  small: 400,
  micro: 300,
};

function readJson(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key) || 'null') ?? fallback;
  } catch (e) {
    return fallback;
  }
}

function saveJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) { /* ignore */ }
}

function pad(n) {
  return String(n).padStart(3, '0');
}

function initial(name) {
  return (name || '?').trim().charAt(0).toUpperCase() || '?';
}

function safeColor(value, fallback = '#0e7490') {
  return /^#[0-9a-f]{6}$/i.test(String(value || '')) ? value : fallback;
}

function contrast(hex) {
  const c = String(hex || '#0e7490').replace('#', '');
  const r = parseInt(c.slice(0, 2), 16) / 255;
  const g = parseInt(c.slice(2, 4), 16) / 255;
  const b = parseInt(c.slice(4, 6), 16) / 255;
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return lum > 0.62 ? '#0b0e0c' : '#f3ead8';
}

function loadWallClaims() {
  const list = readJson(WALL_KEY, []);
  return Array.isArray(list) ? list : [];
}

function recentWallTimes() {
  const list = readJson(WALL_TIMES_KEY, []);
  return (Array.isArray(list) ? list : []).filter((t) => Date.now() - t < 10 * 60 * 1000);
}

function rememberWallTime() {
  const list = recentWallTimes();
  list.push(Date.now());
  saveJson(WALL_TIMES_KEY, list.slice(-20));
}

// ---------------------------------------------------------------------------
// data
// ---------------------------------------------------------------------------
function buildTiles() {
  const cityClaims = readJson(CITY_CLAIMS_KEY, {});
  const heroTiles = SLOTS.map((slot) => {
    const tier = TIER_FOR_SLOT[slot.tier] || 'standard';
    const zone = ZONE_BY_ID[slot.zoneId] || ZONES[0];
    const brand = slot.advertiser || cityClaims[slot.id] || null;
    return {
      id: `wall-${slot.id}`,
      hero: true,
      slotId: slot.id,
      tier,
      zoneId: zone.id,
      status: brand ? 'sold' : 'available',
      brand,
      size: slot.size,
    };
  });

  const used = {};
  for (const tile of heroTiles) used[tile.tier] = (used[tile.tier] || 0) + 1;

  const rnd = mulberry32(20261210);
  const wallOnly = [];
  let n = 0;
  for (const tier of Object.keys(QUOTA)) {
    const count = QUOTA[tier] - (used[tier] || 0);
    for (let i = 0; i < count; i++) {
      const zone = ZONES[Math.floor(rnd() * ZONES.length)];
      wallOnly.push({
        id: `wall-slot-${++n}`,
        hero: false,
        slotId: null,
        tier,
        zoneId: zone.id,
        status: 'available',
        brand: null,
        size: null,
      });
    }
  }

  const all = [...heroTiles, ...wallOnly];
  const shuffle = mulberry32(0x5eed);
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(shuffle() * (i + 1));
    [all[i], all[j]] = [all[j], all[i]];
  }
  all.forEach((tile, i) => { tile.number = i + 1; });

  const claims = loadWallClaims();
  for (const claim of claims) {
    const tile = all.find((t) => t.id === claim.tileId);
    if (!tile || tile.status === 'sold') continue;
    if (claim.brand) {
      tile.status = 'sold';
      tile.brand = claim.brand;
      tile.claim = claim;
      tile.claimId = claim.id;
    }
  }

  return all;
}

const tiles = buildTiles();
const tileById = new Map(tiles.map((t) => [t.id, t]));

const grid = $('wall-grid');
const tooltip = $('wall-tooltip');
const panel = $('wall-panel');

function zoneOf(tile) {
  return ZONE_BY_ID[tile.zoneId] || ZONES[0];
}

function tierOf(tile) {
  return PRICING_BY_ID[tile.tier] || PRICING_BY_ID.standard;
}

function tileLabel(tile) {
  const tier = tierOf(tile);
  const zone = zoneOf(tile);
  return tile.status === 'sold'
    ? `${tile.brand?.name || 'Reserved'} — ${tier.label}, ${zone.name}${tile.hero ? ', 3D board' : ''}`
    : `Wall square ${tile.number} — ${tier.label}, ${zone.name}, ${formatINR(tier.founding)}${tile.hero ? ', 3D board' : ''}`;
}

// ---------------------------------------------------------------------------
// grid
// ---------------------------------------------------------------------------
const fragment = document.createDocumentFragment();
for (const tile of tiles) {
  const tier = tierOf(tile);
  const zone = zoneOf(tile);
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = `wall-tile${tile.status === 'sold' ? ' sold' : ''}`;
  btn.dataset.id = tile.id;
  btn.dataset.tier = tile.tier;
  btn.dataset.status = tile.status;
  btn.dataset.hero = tile.hero ? '1' : '0';
  btn.dataset.zone = tile.zoneId;
  btn.style.setProperty('--z', zone.color);
  btn.style.setProperty('--tier', tier.color);
  btn.setAttribute('aria-label', tileLabel(tile));

  if (tile.status === 'sold' && tile.brand) {
    const brandColor = safeColor(tile.brand.color, tier.color);
    btn.style.setProperty('--brand', brandColor);
    btn.style.setProperty('--ink-on', contrast(brandColor));
    const mark = document.createElement('span');
    mark.className = 'tile-mark';
    mark.textContent = initial(tile.brand.name);
    btn.appendChild(mark);
  }
  fragment.appendChild(btn);
}
grid.appendChild(fragment);

function updateTileElement(tile) {
  const btn = grid.querySelector(`[data-id="${tile.id}"]`);
  if (!btn) return;
  const tier = tierOf(tile);
  btn.dataset.status = tile.status;
  btn.classList.toggle('sold', tile.status === 'sold');
  btn.setAttribute('aria-label', tileLabel(tile));
  if (tile.status === 'sold' && tile.brand) {
    const brandColor = safeColor(tile.brand.color, tier.color);
    btn.style.setProperty('--brand', brandColor);
    btn.style.setProperty('--ink-on', contrast(brandColor));
    const mark = document.createElement('span');
    mark.className = 'tile-mark';
    mark.textContent = initial(tile.brand.name);
    btn.replaceChildren(mark);
  }
}

function updateStats() {
  const sold = tiles.filter((t) => t.status === 'sold');
  const value = sold.reduce((sum, t) => sum + tierOf(t).founding, 0);
  $('wall-claimed').textContent = sold.length;
  $('wall-open').textContent = tiles.length - sold.length;
  $('wall-3d').textContent = tiles.filter((t) => t.hero).length;
  $('wall-value').textContent = formatCompactINR(value);
}

const filters = { status: 'all', tier: 'all' };

function applyFilters() {
  let shown = 0;
  for (const btn of grid.children) {
    const tile = tileById.get(btn.dataset.id);
    if (!tile) continue;
    const statusOk = filters.status === 'all'
      ? true
      : filters.status === 'claimed'
        ? tile.status === 'sold'
        : filters.status === '3d'
          ? tile.hero
          : tile.status === filters.status;
    const tierOk = filters.tier === 'all' || tile.tier === filters.tier;
    const dim = !(statusOk && tierOk);
    btn.classList.toggle('dim', dim);
    if (!dim) shown++;
  }
  $('wall-count').textContent = shown === tiles.length
    ? '1,000 squares'
    : `${shown.toLocaleString('en-IN')} of 1,000 squares`;
}

function bindFilter(selector, key) {
  for (const btn of document.querySelectorAll(`${selector} button`)) {
    btn.addEventListener('click', () => {
      filters[key] = btn.dataset[key];
      for (const sibling of btn.parentElement.children) sibling.classList.toggle('active', sibling === btn);
      applyFilters();
      track('filter_wall', { type: key, value: filters[key] });
    });
  }
}

bindFilter('#status-filter', 'status');
bindFilter('#tier-filter', 'tier');

// ---------------------------------------------------------------------------
// tooltip
// ---------------------------------------------------------------------------
function showTooltip(tile, x, y) {
  const tier = tierOf(tile);
  const zone = zoneOf(tile);
  tooltip.replaceChildren();
  const title = document.createElement('b');
  title.textContent = tile.status === 'sold' ? (tile.brand?.name || 'Reserved') : `Wall #${pad(tile.number)}`;
  const meta = document.createElement('span');
  meta.textContent = `${tier.label} · ${zone.name}${tile.hero ? ' · 3D board' : ''}${tile.status === 'sold' ? '' : ` · ${formatINR(tier.founding)}`}`;
  tooltip.append(title, meta);
  tooltip.hidden = false;
  tooltip.style.left = `${Math.max(150, Math.min(window.innerWidth - 150, x))}px`;
  tooltip.style.top = `${y - 12}px`;
}

function hideTooltip() {
  tooltip.hidden = true;
}

grid.addEventListener('pointerover', (e) => {
  const btn = e.target.closest('.wall-tile');
  if (!btn) return;
  const tile = tileById.get(btn.dataset.id);
  if (!tile) return;
  const rect = btn.getBoundingClientRect();
  showTooltip(tile, rect.left + rect.width / 2, rect.top);
});

grid.addEventListener('pointerout', (e) => {
  if (!e.relatedTarget || !e.relatedTarget.closest || !e.relatedTarget.closest('.wall-tile')) {
    hideTooltip();
  }
});

grid.addEventListener('click', (e) => {
  const btn = e.target.closest('.wall-tile');
  if (!btn) return;
  openTile(btn.dataset.id);
});

// ---------------------------------------------------------------------------
// panel
// ---------------------------------------------------------------------------
const form = $('wp-form');
const success = $('wp-success');
const soldBlock = $('wp-sold');
const mathInput = $('wp-math');
const honeypot = $('wp-hp');
const nameInput = $('wp-name');
const taglineInput = $('wp-tagline-input');
const colorInput = $('wp-color');
const urlInput = $('wp-url');
const emailInput = $('wp-email');
const statusEl = $('wp-status');

let activeTile = null;
let openedAt = 0;
let mathAnswer = 0;
let lastClaim = null;

function newMath() {
  const a = 2 + Math.floor(Math.random() * 8);
  const b = 2 + Math.floor(Math.random() * 8);
  mathAnswer = a + b;
  $('wp-math-q').textContent = `${a} + ${b}`;
  mathInput.value = '';
}

function setPreview() {
  if (!activeTile) return;
  const tier = tierOf(activeTile);
  const color = activeTile.status === 'sold'
    ? safeColor(activeTile.brand?.color, tier.color)
    : safeColor(colorInput.value, '#0e7490');
  $('wp-preview').style.setProperty('--preview', color);
  $('wp-initial').textContent = activeTile.status === 'sold'
    ? initial(activeTile.brand?.name)
    : initial(nameInput.value || 'A');
}

function openTile(id) {
  const tile = tileById.get(id);
  if (!tile) return;
  activeTile = tile;
  openedAt = Date.now();
  lastClaim = null;
  panel.hidden = false;
  panel.scrollTop = 0;
  hideTooltip();

  const tier = tierOf(tile);
  const zone = zoneOf(tile);
  $('wp-eyebrow').textContent = `Wall #${pad(tile.number)} / 1,000`;
  $('wp-title').textContent = tile.status === 'sold' ? (tile.brand?.name || 'Reserved') : 'Available';
  $('wp-meta').textContent = `${tier.label} · ${zone.name}${tile.hero ? ' · 3D board' : ''}`;
  $('wp-price').innerHTML = tile.status === 'sold'
    ? 'Reserved'
    : `${formatINR(tier.founding)} <small>/ founding</small>`;

  form.hidden = tile.status === 'sold';
  success.hidden = true;
  soldBlock.hidden = tile.status !== 'sold';

  if (tile.status === 'sold') {
    const brand = tile.brand || {};
    $('wp-brand-name').textContent = brand.name || 'Reserved';
    $('wp-brand-tagline').textContent = brand.tagline || '';
    const visit = $('wp-visit');
    visit.hidden = !brand.url;
    visit.href = safeUrl(brand.url);
    visit.textContent = `Visit ${brand.domain || 'sponsor'} ↗`;
    const city = $('wp-city');
    city.hidden = !tile.hero;
    city.href = `./city.html?zone=${tile.zoneId}`;
  } else {
    form.reset();
    nameInput.value = '';
    taglineInput.value = '';
    colorInput.value = '#0e7490';
    urlInput.value = '';
    emailInput.value = '';
    honeypot.value = '';
    newMath();
    statusEl.textContent = 'On-device check for this preview. No card details are collected.';
    setPreview();
  }
  setPreview();
  track('open_wall_tile', {
    number: tile.number,
    tier: tile.tier,
    zone: tile.zoneId,
    status: tile.status,
    hero: tile.hero,
  });
}

function closePanel() {
  panel.hidden = true;
  activeTile = null;
  hideTooltip();
}

$('wall-close').addEventListener('click', closePanel);
$('wp-back').addEventListener('click', closePanel);
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !panel.hidden) closePanel();
});

[nameInput, taglineInput, colorInput].forEach((el) => {
  el.addEventListener('input', setPreview);
});

form.addEventListener('submit', (e) => {
  e.preventDefault();
  if (!activeTile || activeTile.status === 'sold') return;
  const name = nameInput.value.trim().slice(0, 24);
  const tagline = taglineInput.value.trim().slice(0, 42);
  if (!name) {
    statusEl.textContent = 'Add a brand name first.';
    nameInput.focus();
    return;
  }
  if (!emailInput.value.trim() || !emailInput.checkValidity()) {
    statusEl.textContent = 'Add a valid email so we can send the payment link.';
    emailInput.focus();
    return;
  }
  if (honeypot.value.trim()) {
    statusEl.textContent = 'That did not look human. Try again.';
    return;
  }
  if (Date.now() - openedAt < 1500) {
    statusEl.textContent = 'One more second — then reserve.';
    return;
  }
  if (Number(mathInput.value) !== mathAnswer) {
    statusEl.textContent = 'The human check answer is not right.';
    return;
  }
  if (recentWallTimes().length >= 3) {
    statusEl.textContent = 'You have reserved a few squares already. Try again a little later.';
    return;
  }

  const tier = tierOf(activeTile);
  const zone = zoneOf(activeTile);
  const rawUrl = urlInput.value.trim();
  const url = rawUrl
    ? (/^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`)
    : '';
  const domain = rawUrl.replace(/^https?:\/\//i, '').replace(/\/.*$/, '');
  const brand = {
    name,
    tagline: tagline || 'A new square on the Chennai wall.',
    color: safeColor(colorInput.value, '#0e7490'),
    url,
    domain,
  };
  const claim = {
    id: `wall-claim-${Date.now()}`,
    tileId: activeTile.id,
    number: activeTile.number,
    tier: activeTile.tier,
    zoneId: activeTile.zoneId,
    zoneName: zone.name,
    slotId: activeTile.slotId,
    brand,
    email: emailInput.value.trim(),
    createdAt: new Date().toISOString(),
    status: 'reserved',
  };
  const claims = loadWallClaims();
  claims.push(claim);
  saveJson(WALL_KEY, claims.slice(-300));
  rememberWallTime();

  activeTile.status = 'sold';
  activeTile.brand = brand;
  activeTile.claim = claim;
  activeTile.claimId = claim.id;

  if (activeTile.slotId) {
    const cityClaims = readJson(CITY_CLAIMS_KEY, {});
    cityClaims[activeTile.slotId] = {
      name: brand.name,
      tagline: brand.tagline,
      color: brand.color,
      url: brand.url,
      domain: brand.domain,
    };
    saveJson(CITY_CLAIMS_KEY, cityClaims);
  }

  updateTileElement(activeTile);
  updateStats();
  applyFilters();
  lastClaim = claim;

  form.hidden = true;
  success.hidden = false;
  $('wp-success-text').textContent = `Square #${pad(claim.number)} · ${zone.name}`;
  track('claim_wall_tile', {
    number: claim.number,
    tier: claim.tier,
    zone: claim.zoneId,
    hero: !!claim.slotId,
  });
});

$('wp-share').addEventListener('click', () => {
  if (!lastClaim) return;
  const tier = PRICING_BY_ID[lastClaim.tier] || PRICING_BY_ID.standard;
  const brand = lastClaim.brand;
  const adCanvas = document.createElement('canvas');
  adCanvas.width = 1024;
  adCanvas.height = 512;
  drawSponsorAd(adCanvas.getContext('2d'), 1024, 512, brand, {
    zoneName: lastClaim.zoneName,
    tierLabel: tier.label,
    tierColor: tier.color,
    price: tier.founding,
  });
  const card = buildShareCard(adCanvas, brand, {
    zoneName: lastClaim.zoneName,
    tierLabel: tier.label,
    tierColor: tier.color,
    index: lastClaim.number,
    total: 1000,
  });
  downloadCanvas(card, `${slugify(brand.name)}-chennai-wall.png`);
  track('share_wall_tile', { number: lastClaim.number, tier: lastClaim.tier });
});

// ---------------------------------------------------------------------------
// filters / deep links / random
// ---------------------------------------------------------------------------
const params = new URLSearchParams(window.location.search);
const tierParam = params.get('tier');
if (tierParam && PRICING_BY_ID[tierParam]) {
  filters.tier = tierParam;
  for (const btn of document.querySelectorAll('#tier-filter button')) {
    btn.classList.toggle('active', btn.dataset.tier === tierParam);
  }
}
applyFilters();
updateStats();

const tileParam = params.get('tile');
if (tileParam) {
  const byNumber = tiles.find((t) => String(t.number) === tileParam);
  const tile = byNumber || tileById.get(tileParam);
  if (tile) {
    setTimeout(() => {
      openTile(tile.id);
      const el = grid.querySelector(`[data-id="${tile.id}"]`);
      if (el) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }, 500);
  }
}

$('wall-random').addEventListener('click', () => {
  const open = tiles.filter((t) => {
    if (t.status !== 'available') return false;
    if (filters.tier !== 'all' && t.tier !== filters.tier) return false;
    if (filters.status === '3d' && !t.hero) return false;
    return true;
  });
  if (!open.length) {
    toast('No open squares match that filter.');
    return;
  }
  const tile = open[Math.floor(Math.random() * open.length)];
  const el = grid.querySelector(`[data-id="${tile.id}"]`);
  if (el) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  openTile(tile.id);
});

// simple toast for the wall page
let toastTimer = 0;
function toast(message) {
  let el = document.getElementById('wall-toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'wall-toast';
    el.className = 'wall-toast';
    document.body.appendChild(el);
  }
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
}

const nav = $('nav');
window.addEventListener('scroll', () => {
  nav.classList.toggle('solid', window.scrollY > 18);
}, { passive: true });

track('view_wall', { claimed: tiles.filter((t) => t.status === 'sold').length });

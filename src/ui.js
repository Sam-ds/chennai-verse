import { TIERS } from './config.js?v=11';
import { formatCompactINR, formatINR } from './utils.js';

const $ = (id) => document.getElementById(id);

function safeUrl(value) {
  try {
    const url = new URL(String(value || ''), window.location.origin);
    return (url.protocol === 'http:' || url.protocol === 'https:') ? url.href : '#';
  } catch (e) {
    return '#';
  }
}

export function createUI({ zones, slots, handlers }) {
  const zoneList = $('zone-list');
  const detail = $('detail');
  const thumb = $('detail-thumb');
  const form = $('claim');
  const visit = $('detail-visit');
  const tooltip = $('tooltip');
  const modal = $('how');
  const toastEl = $('toast');

  let activeSlot = null;
  let toastTimer = 0;
  let nightOn = false;
  let rotateOn = false;
  let labelsOn = true;
  let tourOn = false;

  const slotCount = (zoneId) => {
    const list = slots.filter((s) => s.zoneId === zoneId);
    const open = list.filter((s) => !s.advertiser).length;
    return { total: list.length, open };
  };

  // ---------- neighbourhood rail ----------
  zoneList.innerHTML = '';
  const zoneCountEls = new Map();
  for (const zone of zones) {
    const count = slotCount(zone.id);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'zone';
    btn.dataset.zone = zone.id;
    btn.innerHTML = `
      <span class="zone-dot" style="--c:${zone.color}"></span>
      <span class="zone-name">${zone.name}<small>${zone.landmark}</small></span>
      <span class="zone-count">${count.open} open</span>
    `;
    zoneCountEls.set(zone.id, btn.querySelector('.zone-count'));
    btn.addEventListener('click', () => {
      setActiveZone(zone.id);
      handlers.onZone(zone.id);
    });
    zoneList.appendChild(btn);
  }

  function setActiveZone(id) {
    for (const el of zoneList.querySelectorAll('.zone')) {
      el.classList.toggle('active', el.dataset.zone === id);
    }
    $('overview-btn').classList.toggle('active', id === 'overview');
  }

  $('overview-btn').addEventListener('click', () => {
    setActiveZone('overview');
    handlers.onOverview();
  });

  // ---------- stats ----------
  function updateStats() {
    const sold = slots.filter((s) => s.advertiser);
    const value = sold.reduce((sum, s) => sum + s.price, 0);
    $('stat-slots').textContent = `${sold.length} / ${slots.length}`;
    $('stat-value').textContent = formatCompactINR(value);
    for (const zone of zones) {
      const count = slotCount(zone.id);
      const el = zoneCountEls.get(zone.id);
      if (el) el.textContent = count.open > 0 ? `${count.open} open` : 'Sold out';
    }
  }

  // ---------- detail panel ----------
  function thumbUrlFor(slot) {
    const item = handlers.getBillboardItem(slot.id);
    if (!item) return '';
    return item.texObj.canvas.toDataURL('image/jpeg', 0.85);
  }

  function setThumb(url) {
    if (url) thumb.src = url;
  }

  function showSlot(slot) {
    activeSlot = slot;
    detail.hidden = false;
    document.body.classList.add('detail-open');
    const tier = TIERS[slot.tier];
    const zone = zones.find((z) => z.id === slot.zoneId);
    const founding = tier.founding ?? slot.price;
    const selectedTerm = form.elements.term ? Number(form.elements.term.value || 3) : 3;
    const termPrice = (tier.terms && tier.terms[selectedTerm]) || founding;
    const termLabel = `for ${selectedTerm} ${selectedTerm === 1 ? 'month' : 'months'}`;
    $('detail-zone').textContent = zone ? zone.name : '';
    $('detail-tier').textContent = `${tier.label} tier`;
    $('detail-dot').style.setProperty('--c', tier.color);
    $('detail-size').textContent = `${slot.size[0]} × ${slot.size[1]} ft`;
    setThumb(thumbUrlFor(slot));

    if (slot.advertiser) {
      $('detail-price').textContent = formatINR(slot.price);
      $('detail-term').textContent = 'list price';
      $('detail-permonth').textContent = '';
      const pending = !!slot.advertiser.pending;
      $('detail-badge').textContent = pending ? 'Pending payment' : 'Reserved';
      $('detail-badge').classList.toggle('claimed', !pending);
      $('detail-badge').classList.toggle('pending', pending);
      $('detail-title').textContent = slot.advertiser.name;
      $('detail-desc').textContent = slot.advertiser.tagline || slot.desc;
      visit.hidden = false;
      visit.href = safeUrl(slot.advertiser.url);
      visit.textContent = `Visit ${slot.advertiser.domain || 'sponsor'} ↗`;
      $('detail-share').hidden = false;
      form.hidden = true;
    } else {
      $('detail-price').textContent = formatINR(termPrice);
      $('detail-term').textContent = termLabel;
      $('detail-permonth').textContent = `${formatINR(Math.round(termPrice / selectedTerm))}/mo`;
      $('detail-badge').textContent = 'Available';
      $('detail-badge').classList.remove('claimed');
      $('detail-badge').classList.remove('pending');
      $('detail-title').textContent = 'Your brand, here';
      $('detail-desc').textContent = slot.desc || 'A prime board on the Chennai grid.';
      visit.hidden = true;
      $('detail-share').hidden = true;
      form.hidden = false;
      form.reset();
      form.elements.color.value = '#0e7490';
      form.elements.name.value = '';
      form.elements.tagline.value = '';
      form.elements.url.value = '';
      $('claim-submit').textContent = `Request this slot · ${formatINR(termPrice)} · ${selectedTerm} mo`;
      handlers.onPreview({ name: '', tagline: '', color: '#0e7490', url: '' });
    }
    $('detail-price-note').textContent = 'Concept rate · 50% off the public rate · GST extra.';
    detail.scrollTop = 0;
    detail.classList.remove('pop');
    // restart the entry animation
    void detail.offsetWidth;
    detail.classList.add('pop');
  }

  function hideSlot() {
    if (!activeSlot) return;
    const slot = activeSlot;
    activeSlot = null;
    detail.hidden = true;
    document.body.classList.remove('detail-open');
    handlers.onClose(slot);
  }

  $('detail-close').addEventListener('click', hideSlot);
  $('detail-share').addEventListener('click', () => {
    if (activeSlot && handlers.onShareCard) handlers.onShareCard(activeSlot);
  });

  function updateClaimPrice() {
    if (!activeSlot || activeSlot.advertiser) return;
    const tier = TIERS[activeSlot.tier];
    const term = form.elements.term ? Number(form.elements.term.value || 3) : 3;
    const price = (tier.terms && tier.terms[term]) || tier.founding || activeSlot.price;
    $('detail-price').textContent = formatINR(price);
    $('detail-term').textContent = `for ${term} ${term === 1 ? 'month' : 'months'}`;
    $('detail-permonth').textContent = `${formatINR(Math.round(price / term))}/mo`;
    $('claim-submit').textContent = `Request this slot · ${formatINR(price)} · ${term} mo`;
  }

  if (form.elements.term) form.elements.term.addEventListener('change', updateClaimPrice);

  form.addEventListener('input', () => {
    if (!activeSlot || activeSlot.advertiser) return;
    const data = {
      name: form.elements.name.value.trim(),
      tagline: form.elements.tagline.value.trim(),
      color: form.elements.color.value,
      url: form.elements.url.value.trim(),
      email: form.elements.email ? form.elements.email.value.trim() : '',
      term: form.elements.term ? Number(form.elements.term.value) : 3,
    };
    handlers.onPreview(data);
    setThumb(thumbUrlFor(activeSlot));
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!activeSlot) return;
    const data = {
      name: form.elements.name.value.trim(),
      tagline: form.elements.tagline.value.trim(),
      color: form.elements.color.value,
      url: form.elements.url.value.trim(),
      email: form.elements.email ? form.elements.email.value.trim() : '',
      phone: form.elements.phone ? form.elements.phone.value.trim() : '',
      term: form.elements.term ? Number(form.elements.term.value) : 3,
    };
    if (!data.name) {
      form.elements.name.focus();
      return;
    }
    handlers.onClaim(activeSlot, data);
    toast('Request ready — copy or email the details.');
  });

  // ---------- hover tooltip ----------
  function showTooltip(slot, x, y) {
    if (!slot) {
      tooltip.hidden = true;
      return;
    }
    const tier = TIERS[slot.tier];
    const zone = zones.find((z) => z.id === slot.zoneId);
    tooltip.hidden = false;
    const strong = document.createElement('strong');
    const span = document.createElement('span');
    if (slot.advertiser) {
      strong.textContent = slot.advertiser.name || '';
      span.textContent = `${zone ? zone.name : ''} · ${tier.label}`;
    } else {
      strong.textContent = 'Your brand, here';
      span.textContent = `${zone ? zone.name : ''} · ${formatINR(tier.founding ?? slot.price)} · 3-month rate`;
    }
    tooltip.replaceChildren(strong, span);
    const half = 125;
    const left = Math.max(half + 10, Math.min(window.innerWidth - half - 10, x));
    tooltip.style.left = `${left}px`;
    tooltip.style.top = `${y}px`;
  }

  function hideTooltip() {
    tooltip.hidden = true;
  }

  // ---------- toggles ----------
  const btnNight = $('btn-night');
  btnNight.addEventListener('click', () => {
    nightOn = !nightOn;
    btnNight.classList.toggle('active', nightOn);
    btnNight.innerHTML = nightOn ? '☀ <span>Day</span>' : '🌙 <span>Night</span>';
    handlers.onNight(nightOn);
  });

  const btnTour = $('btn-tour');
  btnTour.addEventListener('click', () => {
    tourOn = !tourOn;
    btnTour.classList.toggle('active', tourOn);
    btnTour.innerHTML = tourOn ? '■ <span>Stop tour</span>' : '▶ <span>Tour</span>';
    handlers.onTour(tourOn);
  });

  const btnRotate = $('btn-rotate');
  btnRotate.addEventListener('click', () => {
    rotateOn = !rotateOn;
    btnRotate.classList.toggle('active', rotateOn);
    handlers.onRotate(rotateOn);
  });

  const btnLabels = $('btn-labels');
  btnLabels.classList.add('active');
  btnLabels.addEventListener('click', () => {
    labelsOn = !labelsOn;
    btnLabels.classList.toggle('active', labelsOn);
    handlers.onLabels(labelsOn);
  });

  $('btn-reset').addEventListener('click', () => {
    if (tourOn) {
      tourOn = false;
      btnTour.classList.remove('active');
      btnTour.innerHTML = '▶ <span>Tour</span>';
      handlers.onTour(false);
    }
    handlers.onReset();
  });

  // stop a running tour when the user starts exploring
  window.addEventListener('pointerdown', (e) => {
    if (!tourOn) return;
    if (e.target.closest && e.target.closest('#dock')) return;
    tourOn = false;
    btnTour.classList.remove('active');
    btnTour.innerHTML = '▶ <span>Tour</span>';
    handlers.onTour(false);
  });

  // ---------- how it works ----------
  const tierList = $('tier-list');
  for (const key of ['mega', 'premium', 'standard', 'starter']) {
    const tier = TIERS[key];
    const row = document.createElement('div');
    row.className = 'tier-row';
    row.innerHTML = `
      <span class="tier-swatch" style="--c:${tier.color}"></span>
      <span class="tier-name">${tier.label}</span>
      <span class="tier-price">${formatINR(tier.founding ?? tier.price)} <em>3-month rate</em></span>
    `;
    tierList.appendChild(row);
  }

  function openModal() {
    modal.hidden = false;
  }
  function closeModal() {
    modal.hidden = true;
  }
  $('how-btn').addEventListener('click', openModal);
  $('how-close').addEventListener('click', closeModal);
  $('how-done').addEventListener('click', closeModal);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });
  $('clear-claims').addEventListener('click', async () => {
    const ask = handlers.onConfirm;
    const ok = ask
      ? await ask({
        eyebrow: 'Demo data',
        title: 'Clear every demo reservation?',
        body: 'This restores the original sponsors on this device.',
        ok: 'Clear reservations',
        cancel: 'Keep them',
      })
      : window.confirm('Clear every demo reservation and restore the original sponsors?');
    if (!ok) return;
    handlers.onClearClaims();
    closeModal();
  });

  // ---------- misc ----------
  function toast(msg, ms = 4200, variant = '') {
    toastEl.textContent = msg;
    toastEl.classList.toggle('hint', variant === 'hint');
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), ms);
  }

  function setNightUI(on) {
    nightOn = on;
    btnNight.classList.toggle('active', on);
    btnNight.innerHTML = on ? '☀ <span>Day</span>' : '🌙 <span>Night</span>';
  }

  function hideLoader() {
    $('loader').classList.add('done');
  }

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!modal.hidden) closeModal();
      else if (!detail.hidden) hideSlot();
    }
  });

  updateStats();

  return {
    showSlot,
    hideSlot,
    setThumb,
    updateStats,
    setActiveZone,
    showTooltip,
    hideTooltip,
    toast,
    setNightUI,
    hideLoader,
    get nightOn() { return nightOn; },
    get tourOn() { return tourOn; },
  };
}

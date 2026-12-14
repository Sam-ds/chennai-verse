import {
  PIN_TEMPLATES, PIN_TIMES_KEY, templateFor, timeAgo,
} from './pins.js?v=29';
import { getAccount } from './account.js?v=10';

const $ = (id) => document.getElementById(id);

export function codeHash(code) {
  const s = `cv|${String(code || '').trim().toLowerCase()}`;
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

export function parseHunt(note) {
  if (typeof note !== 'string' || note.charAt(0) !== '{') return null;
  try {
    const data = JSON.parse(note);
    if (data && data.h === 1 && typeof data.m === 'string') {
      return {
        message: data.m,
        hash: typeof data.ch === 'string' ? data.ch : '',
        hint: typeof data.hint === 'string' ? data.hint : '',
      };
    }
  } catch (e) { /* not a hunt */ }
  return null;
}

export function createPinUI({ onPost, onShare, onRequestPlacement, onCancelPlacement, onToast, onToggleHide, onStartHunt, onShareWhatsApp, onDownloadHuntCard, onDeleteSecret }) {
  const modal = $('pin-composer');
  const sheet = modal.querySelector('.pin-sheet');
  const templatesEl = $('pin-templates');
  const locationEl = $('pin-location');
  const nameInput = $('pin-name');
  const noteInput = $('pin-note');
  const noteCount = $('pin-note-count');
  const NOTE_MAX = 140;

  function updateNoteCount() {
    if (noteCount) noteCount.textContent = `${noteInput.value.length}/${NOTE_MAX}`;
  }
  noteInput.addEventListener('input', updateNoteCount);
  const postBtn = $('pin-post');
  const statusEl = $('pin-status');
  const mathQ = $('pin-math-q');
  const mathInput = $('pin-math');
  const honeypot = $('pin-hp');
  const track = $('slide-track');
  const knob = $('slide-knob');
  const fill = $('slide-fill');
  const slideLabel = $('slide-label');
  const hint = $('pin-hint');
  const card = $('pin-card');
  const tooltip = $('pin-tooltip');

  let selectedTemplate = 'chilling';
  let location = null;
  let mathAnswer = 0;
  let openedAt = 0;
  let slideVerified = false;
  let dragging = false;
  let activePin = null;
  const cardHunt = $('pc-hunt');
  const cardHuntStatus = $('pc-hunt-status');
  const cardHuntHint = $('pc-hunt-hint');
  const cardHuntExpiry = $('pc-hunt-expiry');
  const cardHuntMessage = $('pc-hunt-message');
  const cardHuntStart = $('pc-hunt-start');
  const cardHuntLock = cardHunt ? cardHunt.querySelector('.pin-hunt-lock') : null;
  const cardActions = $('pc-actions');
  const cardHuntShare = $('pc-hunt-share');

  // template chips
  templatesEl.innerHTML = '';
  for (const template of PIN_TEMPLATES) {
    if (template.secret) continue;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pin-template';
    btn.dataset.template = template.id;
    btn.style.setProperty('--pc', template.color);
    btn.textContent = template.label;
    btn.addEventListener('click', () => {
      selectedTemplate = template.id;
      for (const el of templatesEl.children) {
        el.classList.toggle('active', el.dataset.template === selectedTemplate);
      }
    });
    templatesEl.appendChild(btn);
  }

  function selectTemplate(id) {
    selectedTemplate = id;
    for (const el of templatesEl.children) {
      el.classList.toggle('active', el.dataset.template === selectedTemplate);
    }
  }

  // ---------------------------------------------------------------- human check
  function newMath() {
    const a = 2 + Math.floor(Math.random() * 8);
    const b = 2 + Math.floor(Math.random() * 8);
    mathAnswer = a + b;
    mathQ.textContent = `${a} + ${b}`;
    mathInput.value = '';
  }

  function recentPostTimes() {
    try {
      const raw = JSON.parse(localStorage.getItem(PIN_TIMES_KEY) || '[]');
      const list = Array.isArray(raw) ? raw : [];
      return list.filter((t) => Date.now() - t < 10 * 60 * 1000);
    } catch (e) {
      return [];
    }
  }

  function isRateLimited() {
    return recentPostTimes().length >= 3;
  }

  function rememberPost() {
    try {
      const list = recentPostTimes();
      list.push(Date.now());
      localStorage.setItem(PIN_TIMES_KEY, JSON.stringify(list.slice(-20)));
    } catch (e) { /* ignore */ }
  }

  function resetSlide() {
    slideVerified = false;
    dragging = false;
    knob.style.transform = 'translateX(0)';
    fill.style.width = '0';
    slideLabel.textContent = 'Slide to verify';
    track.classList.remove('verified');
    updateReady();
  }

  function setSlide(x) {
    const rect = track.getBoundingClientRect();
    const knobWidth = 36;
    const max = Math.max(1, rect.width - knobWidth - 8);
    const px = Math.max(0, Math.min(max, x - rect.left - knobWidth / 2 - 4));
    knob.style.transform = `translateX(${px}px)`;
    fill.style.width = `${px + knobWidth + 4}px`;
    if (px >= max * 0.92) {
      slideVerified = true;
      slideLabel.textContent = 'Verified ✓';
      track.classList.add('verified');
    } else {
      slideVerified = false;
      slideLabel.textContent = 'Slide to verify';
      track.classList.remove('verified');
    }
    updateReady();
  }

  track.addEventListener('pointerdown', (e) => {
    dragging = true;
    try { track.setPointerCapture(e.pointerId); } catch (err) { /* synthetic pointer */ }
    setSlide(e.clientX);
  });
  track.addEventListener('pointermove', (e) => {
    if (dragging) setSlide(e.clientX);
  });
  track.addEventListener('pointerup', () => {
    dragging = false;
    if (!slideVerified) resetSlide();
  });
  track.addEventListener('pointercancel', () => {
    dragging = false;
    if (!slideVerified) resetSlide();
  });

  mathInput.addEventListener('input', updateReady);

  function updateReady() {
    const mathOk = Number(mathInput.value) === mathAnswer && mathInput.value !== '';
    const limited = isRateLimited();
    postBtn.disabled = !(slideVerified && mathOk && !limited);
    postBtn.textContent = limited ? 'Post limit reached' : 'Post pin';
  }

  // ---------------------------------------------------------------- composer
  function openComposer(place) {
    location = place;
    openedAt = Date.now();
    selectTemplate('chilling');
    nameInput.value = '';
    noteInput.value = '';
    noteInput.placeholder = 'What are you up to?';
    updateNoteCount();
    honeypot.value = '';
    newMath();
    resetSlide();
    statusEl.textContent = 'On-device check. No card or payment details are collected.';
    locationEl.textContent = `📍 Pinning at ${place.zone}`;
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    hideHint();
    if (isRateLimited()) {
      statusEl.textContent = 'You have posted a few pins in the last 10 minutes. Try again a little later.';
      updateReady();
    }
    setTimeout(() => nameInput.focus(), 120);
  }

  function closeComposer() {
    modal.hidden = true;
    document.body.style.overflow = '';
  }

  $('pin-close').addEventListener('click', closeComposer);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeComposer();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !modal.hidden) closeComposer();
  });

  postBtn.addEventListener('click', () => {
    if (!location) {
      statusEl.textContent = 'Pick a spot on the map first.';
      return;
    }
    if (honeypot.value.trim()) {
      statusEl.textContent = 'That did not look human. Try again.';
      return;
    }
    if (Date.now() - openedAt < 1800) {
      statusEl.textContent = 'One more second — then post.';
      return;
    }
    if (!slideVerified || Number(mathInput.value) !== mathAnswer) {
      statusEl.textContent = 'Complete the human check first.';
      return;
    }
    if (isRateLimited()) {
      statusEl.textContent = 'You have posted a few pins already. Try again later.';
      return;
    }
    const name = nameInput.value.trim().slice(0, 24);
    const note = noteInput.value.trim().slice(0, NOTE_MAX);
    rememberPost();
    const pin = {
      id: `pin-${Date.now()}`,
      template: selectedTemplate,
      name: name || 'Anonymous',
      note,
      x: location.x,
      z: location.z,
      zone: location.zone,
      createdAt: Date.now(),
    };
    onPost(pin);
    closeComposer();
  });

  // ---------------------------------------------------------------- hint
  function showHint() {
    hint.hidden = false;
  }
  function hideHint() {
    hint.hidden = true;
  }
  $('pin-cancel').addEventListener('click', () => {
    hideHint();
    if (onCancelPlacement) onCancelPlacement();
  });
  $('btn-pin').addEventListener('click', () => {
    if (onRequestPlacement) onRequestPlacement();
  });

  // ---------------------------------------------------------------- pin card
  function renderHuntCard(hunt, pin) {
    // The pin card never shows the unlocked message. That keeps the card safe
    // to show, screenshot or share - the message only appears in the unlock
    // modal after the code is entered again.
    const unlocked = false;
    const expiry = hunt.expiresAt || pin.expiresAt || null;
    const expired = !!(expiry && expiry <= Date.now());
    if (cardHuntExpiry) {
      if (expiry) {
        cardHuntExpiry.hidden = false;
        cardHuntExpiry.textContent = expired
          ? '⏳ This drop has expired.'
          : `⏳ Expires ${new Date(expiry).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}`;
      } else {
        cardHuntExpiry.hidden = true;
      }
    }
    if (expired) {
      if (cardHuntLock) {
        cardHuntLock.hidden = false;
        cardHuntLock.textContent = '⏳ This secret drop has expired.';
      }
      if (cardHuntStatus) cardHuntStatus.hidden = true;
      if (cardHuntHint) cardHuntHint.hidden = true;
      if (cardHuntMessage) cardHuntMessage.hidden = true;
      if (cardHuntStart) cardHuntStart.hidden = true;
      return;
    }
    if (cardHuntLock) {
      cardHuntLock.hidden = unlocked;
      cardHuntLock.textContent = '🔒 Secret message. Enter the code to unlock it.';
    }
    if (cardHuntStatus) {
      cardHuntStatus.hidden = unlocked;
      cardHuntStatus.textContent = 'The gold key marks the spot.';
    }
    if (cardHuntHint) {
      cardHuntHint.hidden = unlocked || !hunt.hint;
      cardHuntHint.textContent = unlocked || !hunt.hint ? '' : `📍 Location hint: ${hunt.hint}`;
    }
    if (cardHuntMessage) {
      cardHuntMessage.hidden = true;
      cardHuntMessage.textContent = '';
    }
    if (cardHuntStart) {
      cardHuntStart.hidden = unlocked;
      cardHuntStart.textContent = (hunt.hash || hunt.crypto) ? 'Enter code' : 'Open message';
    }
  }

  function openCard(pin) {
    activePin = pin;
    const template = templateFor(pin.template);
    $('pc-template').textContent = template.label;
    card.style.setProperty('--pc', template.color);
    $('pc-name').textContent = pin.name || 'Anonymous';
    const hunt = pin.hunt || parseHunt(pin.note);
    const secret = !!hunt || pin.template === 'secret';
    const noteEl = $('pc-note');
    if (hunt) {
      // The hunt block below already says "Secret message. Enter the code…",
      // so keep the line under the name empty for secret pins.
      noteEl.hidden = true;
      noteEl.textContent = '';
      if (cardHunt) cardHunt.hidden = false;
      renderHuntCard(hunt, pin);
    } else if (pin.template === 'secret') {
      noteEl.hidden = false;
      noteEl.textContent = '🔒 Hidden message. Open the shared invite to load it.';
      if (cardHunt) cardHunt.hidden = true;
    } else {
      noteEl.hidden = false;
      noteEl.textContent = pin.note || 'Dropped a pin on the Chennai map.';
      if (cardHunt) cardHunt.hidden = true;
    }
    if (cardActions) cardActions.hidden = secret;
    if (cardHuntShare) cardHuntShare.hidden = !secret;
    const avatar = $('pc-avatar');
    const fallback = $('pc-avatar-fallback');
    if (avatar) {
      if (pin.avatarUrl) {
        avatar.src = pin.avatarUrl;
        avatar.hidden = false;
      } else {
        avatar.removeAttribute('src');
        avatar.hidden = true;
      }
    }
    if (fallback) {
      if (pin.avatarUrl) {
        fallback.hidden = true;
      } else {
        fallback.hidden = false;
        fallback.textContent = (pin.name || '?').trim().charAt(0).toUpperCase() || '?';
      }
    }
    $('pc-zone').textContent = secret ? 'Chennai Verse' : (pin.zone || 'Chennai');
    const placeLabel = $('pc-place-label');
    if (placeLabel) placeLabel.textContent = secret ? 'Hidden in' : 'Pinned at';
    $('pc-time').textContent = timeAgo(pin.createdAt);
    const account = getAccount();
    const mine = !!pin.mine || !!(account && pin.authorId === account.id);
    if (cardHuntShare) cardHuntShare.hidden = !secret || !mine;
    const pinBtn = $('pc-pin');
    const shareBtn = $('pc-share');
    const hideBtn = $('pc-hide');
    if (hideBtn) {
      hideBtn.hidden = !mine;
      if (secret) {
        hideBtn.textContent = 'Delete my secret message';
        hideBtn.classList.add('danger');
      } else {
        hideBtn.textContent = pin.hidden ? 'Show my pin' : 'Hide my pin';
        hideBtn.classList.remove('danger');
      }
    }
    if (mine) {
      pinBtn.textContent = 'Move pin';
      pinBtn.classList.remove('primary');
      pinBtn.classList.add('ghost');
      shareBtn.classList.remove('ghost');
      shareBtn.classList.add('primary');
    } else {
      pinBtn.textContent = 'Pin yourself';
      pinBtn.classList.remove('ghost');
      pinBtn.classList.add('primary');
      shareBtn.classList.remove('primary');
      shareBtn.classList.add('ghost');
    }
    if (shareBtn) {
      shareBtn.hidden = !mine || !!(mine && pin.hidden);
    }
    card.hidden = false;
    card.classList.remove('pop');
    void card.offsetWidth;
    card.classList.add('pop');
  }

  function hideCard() {
    card.hidden = true;
    activePin = null;
  }

  $('pin-card-close').addEventListener('click', hideCard);
  $('pc-share').addEventListener('click', () => {
    if (activePin && onShare) onShare(activePin);
  });
  if (cardHuntStart) {
    cardHuntStart.addEventListener('click', () => {
      if (!activePin) return;
      const hunt = activePin.hunt || parseHunt(activePin.note);
      if (!hunt) return;
      const payload = {
        ...hunt,
        x: activePin.x,
        z: activePin.z,
        pinId: activePin.id,
        name: activePin.name,
        zone: activePin.zone,
        expiresAt: hunt.expiresAt || activePin.expiresAt || null,
      };
      hideCard();
      if (onStartHunt) onStartHunt(payload);
    });
  }
  $('pc-pin').addEventListener('click', () => {
    hideCard();
    if (onRequestPlacement) onRequestPlacement();
  });
  const huntCopy = $('pc-hunt-copy');
  if (huntCopy) huntCopy.addEventListener('click', () => { if (activePin && onShare) onShare(activePin); });
  const huntShareBtn = $('pc-hunt-share-btn');
  if (huntShareBtn) huntShareBtn.addEventListener('click', () => { if (activePin && onShareWhatsApp) onShareWhatsApp(activePin); });
  const huntWa = $('pc-hunt-wa');
  if (huntWa) huntWa.addEventListener('click', () => { if (activePin && onShareWhatsApp) onShareWhatsApp(activePin); });
  const huntCardBtn = $('pc-hunt-card');
  if (huntCardBtn) huntCardBtn.addEventListener('click', () => { if (activePin && onDownloadHuntCard) onDownloadHuntCard(activePin); });
  const hidePinBtn = $('pc-hide');
  if (hidePinBtn) {
    hidePinBtn.addEventListener('click', () => {
      if (!activePin) return;
      if (activePin.template === 'secret' && onDeleteSecret) {
        onDeleteSecret(activePin);
        return;
      }
      if (onToggleHide) onToggleHide(activePin);
    });
  }

  // ---------------------------------------------------------------- tooltip
  function showTooltip(pin, x, y) {
    if (!pin) {
      tooltip.hidden = true;
      return;
    }
    const template = templateFor(pin.template);
    tooltip.textContent = `${template.short} · ${pin.name || 'Anonymous'}`;
    tooltip.hidden = false;
    tooltip.style.left = `${Math.max(110, Math.min(window.innerWidth - 110, x))}px`;
    tooltip.style.top = `${y - 14}px`;
  }

  function hideTooltip() {
    tooltip.hidden = true;
  }

  // ---------------------------------------------------------------- hunt key
  // expose a toast from main for "link copied"
  function toast(message) {
    if (onToast) onToast(message);
  }

  return {
    openComposer,
    closeComposer,
    showHint,
    hideHint,
    openCard,
    hideCard,
    showTooltip,
    hideTooltip,
    isComposerOpen: () => !modal.hidden,
    isCardOpen: () => !card.hidden,
    activePin: () => activePin,
    toast,
  };
}

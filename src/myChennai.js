import {
  REWARDS, getState, checkIn, previewDay, reset, setName,
  nextReward, isCheckedInToday,
} from './streak.js?v=4';
import { getAccount } from './account.js?v=10';
import { track } from './analytics.js';

const $ = (id) => document.getElementById(id);

const ICONS = {
  bike: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="6" cy="17" r="3"/><circle cx="18" cy="17" r="3"/><path d="M6 17l4-7h5l3 7M10 10l2 7M9 7h4"/></svg>',
  car: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 16l1.8-5h12.4L20 16M4 16v3M20 16v3M7 19v1M17 19v1"/><circle cx="7" cy="16" r="1.3"/><circle cx="17" cy="16" r="1.3"/></svg>',
  flat: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="17" rx="1"/><path d="M8 8h2M14 8h2M8 12h2M14 12h2M10 21v-4h4v4"/></svg>',
};

export function createMyChennai({ onLookOutside, onToast, onNameChange, onRewardsChange, onShareHome, getHomes, getActiveHome, onChooseHome, onGoToPin, onSignIn, onCheckIn } = {}) {
  const panel = $('my-chennai');
  const room = $('flat-room');
  const checkinBtn = $('mc-checkin');
  const checkinNote = $('mc-checkin-note');
  const dots = $('mc-dots');
  const rewardsEl = $('mc-rewards');
  const nextEl = $('mc-next');
  const nameInput = $('mc-name');
  const visitBtn = $('mc-visit');
  const previewBtn = $('mc-preview');
  const roomName = $('flat-name');
  const roomStreak = $('flat-streak');
  const roomNote = $('flat-note');
  const roomGarage = $('flat-garage');
  const homesEl = $('mc-homes');
  const homeLabelEl = $('mc-home-label');

  let homeInfo = { label: 'Marina Residency', flat: '3B' };
  function setHomeInfo(info) {
    if (info) {
      homeInfo = {
        label: info.label || homeInfo.label,
        flat: info.flat || homeInfo.flat,
      };
    }
    const eyebrow = $('flat-eyebrow');
    if (eyebrow) eyebrow.textContent = `${homeInfo.label} · Flat ${homeInfo.flat}`;
  }

  function effectiveName(state = getState()) {
    return (state.name && state.name.trim()) || (getAccount()?.name || '');
  }

  function renderHomes() {
    if (!homesEl || !getHomes) return;
    const account = getAccount();
    const list = getHomes() || [];
    const activeId = getActiveHome ? getActiveHome() : '';
    const active = list.find((h) => h.id === activeId) || list[0];

    if (!account) {
      homesEl.innerHTML = '';
      if (homeLabelEl) homeLabelEl.textContent = 'Your home: sign in to choose';
      const note = document.createElement('p');
      note.className = 'mc-home-note';
      note.textContent = 'Sign in to choose your one virtual home.';
      homesEl.appendChild(note);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn ghost wide';
      btn.textContent = 'Sign in to choose';
      btn.addEventListener('click', () => { if (onSignIn) onSignIn(); });
      homesEl.appendChild(btn);
      return;
    }

    const locked = !!account.homeLocked;
    if (homeLabelEl && active) {
      homeLabelEl.textContent = `Your home: ${active.name} · ${active.flat}${locked ? ' · locked' : ''}`;
    }
    homesEl.innerHTML = '';
    for (const h of list) {
      const own = h.id === activeId;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `mc-home${own ? ' active' : ''}${locked && !own ? ' locked' : ''}`;
      btn.disabled = locked && !own;
      const zone = document.createElement('b');
      zone.textContent = h.zoneName;
      const detail = document.createElement('span');
      detail.textContent = `${h.name} · ${h.flat}${own ? ' · your home' : ''}`;
      btn.append(zone, detail);
      btn.addEventListener('click', () => {
        if (onChooseHome) onChooseHome(h.id);
      });
      homesEl.appendChild(btn);
    }
  }

  function render() {
    const state = getState();
    const checked = isCheckedInToday();
    $('mc-streak').textContent = state.streak;
    $('mc-best').textContent = state.best;
    const daysEl = $('mc-days');
    if (daysEl) daysEl.textContent = state.total || 0;
    checkinBtn.disabled = checked;
    checkinBtn.textContent = checked ? 'Checked in today' : 'Check in today';
    checkinNote.textContent = checked
      ? 'Come back tomorrow to keep the streak.'
      : 'One check-in a day. Missing a day resets the streak.';
    nameInput.value = state.name || (getAccount()?.name || '');
    renderHomes();

    dots.innerHTML = '';
    for (let i = 1; i <= 14; i++) {
      const dot = document.createElement('i');
      dot.className = `mc-dot${i <= state.streak ? ' on' : ''}${[3, 7, 14].includes(i) ? ' milestone' : ''}`;
      dot.title = [3, 7, 14].includes(i) ? `Reward at day ${i}` : `Day ${i}`;
      dots.appendChild(dot);
    }

    rewardsEl.innerHTML = '';
    for (const reward of REWARDS) {
      const unlocked = state.unlocked[reward.id];
      const card = document.createElement('article');
      card.className = `mc-reward${unlocked ? ' unlocked' : ''}`;
      card.innerHTML = `
        <span class="mc-icon">${ICONS[reward.id] || ''}</span>
        <div class="mc-reward-copy">
          <b>${reward.label}</b>
          <span>Day ${reward.days} · ${reward.blurb}</span>
        </div>
        <em>${unlocked ? 'Unlocked' : 'Locked'}</em>
      `;
      rewardsEl.appendChild(card);
    }

    const next = nextReward(state);
    nextEl.textContent = next
      ? `Next: ${next.label.toLowerCase()} at day ${next.days}.`
      : 'All three rewards are unlocked.';

    if (state.unlocked.flat) {
      visitBtn.disabled = false;
      visitBtn.textContent = 'Visit your flat';
    } else {
      visitBtn.disabled = true;
      visitBtn.textContent = 'Flat unlocks at day 14';
    }
    if (onRewardsChange) onRewardsChange(state.unlocked);
    if (onNameChange) onNameChange(effectiveName(state));
    return state;
  }

  function openPanel() {
    render();
    panel.hidden = false;
    track('mychennai_open', { streak: getState().streak });
  }

  function closePanel() {
    panel.hidden = true;
  }

  function openRoom(preview = false) {
    const state = getState();
    const isPreview = preview || !state.unlocked.flat;
    setHomeInfo();
    roomName.textContent = effectiveName(state) || 'Your name';
    roomStreak.textContent = isPreview
      ? 'Preview · unlocks at day 14'
      : `Day ${state.streak} streak · unlocked`;
    roomNote.textContent = isPreview
      ? 'This is a preview of the virtual flat. Check in daily to unlock it for real.'
      : 'A virtual flat. Not a real address.';
    if (roomGarage) {
      const parked = [
        state.unlocked.bike ? 'your bike' : null,
        state.unlocked.car ? 'your car' : null,
      ].filter(Boolean);
      roomGarage.hidden = parked.length === 0;
      roomGarage.textContent = parked.length ? `Parked outside: ${parked.join(' and ')}.` : '';
    }
    room.hidden = false;
    panel.hidden = true;
    track('flat_room_open', { preview: isPreview, streak: state.streak });
  }

  function closeRoom() {
    room.hidden = true;
  }

  function getHomeShare() {
    const state = getState();
    return {
      name: effectiveName(state),
      bike: !!state.unlocked.bike,
      car: !!state.unlocked.car,
    };
  }

  function openSharedHome(name) {
    const safe = String(name || '').trim().slice(0, 24);
    setHomeInfo();
    roomName.textContent = safe || 'A Chennai local';
    roomStreak.textContent = `Shared home · ${homeInfo.label} ${homeInfo.flat}`;
    roomNote.textContent = safe
      ? `You’re visiting ${safe}’s virtual flat. It’s a preview, not a real address.`
      : 'You’re visiting a virtual flat. It’s a preview, not a real address.';
    if (roomGarage) {
      roomGarage.hidden = true;
      roomGarage.textContent = '';
    }
    room.hidden = false;
    panel.hidden = true;
    track('flat_shared_open', { hasName: !!safe });
  }

  function openFlat() {
    const state = getState();
    if (state.unlocked.flat) {
      openRoom(false);
    } else {
      openPanel();
      if (onToast) onToast('Your flat unlocks at day 14. Preview it from My Chennai.');
    }
  }

  // ---------------------------------------------------------------- events
  $('btn-mychennai').addEventListener('click', openPanel);
  $('mc-close').addEventListener('click', closePanel);
  panel.addEventListener('click', (e) => {
    if (e.target === panel) closePanel();
  });

  checkinBtn.addEventListener('click', () => {
    const result = checkIn();
    render();
    if (result.already) {
      if (onToast) onToast('Already checked in today.');
      return;
    }
    if (onCheckIn) onCheckIn(result.state);
    track('check_in', { streak: result.state.streak });
    if (result.newly.length) {
      if (onToast) onToast(`${result.newly[0].label} unlocked.`);
      track('streak_unlock', { reward: result.newly[0].id, streak: result.state.streak });
    } else if (onToast) {
      onToast(`Day ${result.state.streak} streak.`);
    }
  });

  nameInput.addEventListener('input', () => {
    setName(nameInput.value);
    const shown = nameInput.value.trim() || (getAccount()?.name || '');
    roomName.textContent = shown || 'Your name';
    if (onNameChange) onNameChange(shown);
  });

  visitBtn.addEventListener('click', () => {
    const state = getState();
    if (state.unlocked.flat) openRoom(false);
  });

  previewBtn.addEventListener('click', () => {
    openRoom(true);
  });

  $('mc-goto-pin').addEventListener('click', () => {
    if (onGoToPin) onGoToPin();
  });

  $('mc-demo-day').addEventListener('click', () => {
    const result = previewDay();
    render();
    if (result.newly.length) {
      if (onToast) onToast(`Demo: ${result.newly[0].label} unlocked.`);
    }
    track('demo_streak_day', { streak: result.state.streak });
  });

  $('mc-reset').addEventListener('click', () => {
    reset();
    render();
    if (onToast) onToast('Demo streak reset.');
  });

  $('flat-close').addEventListener('click', closeRoom);
  $('flat-close2').addEventListener('click', closeRoom);
  $('flat-share').addEventListener('click', () => {
    if (onShareHome) onShareHome(getHomeShare());
  });
  room.addEventListener('click', (e) => {
    if (e.target === room) closeRoom();
  });

  $('flat-look').addEventListener('click', () => {
    closeRoom();
    if (onLookOutside) onLookOutside();
    track('flat_look_outside');
  });

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (!room.hidden) closeRoom();
    else if (!panel.hidden) closePanel();
  });

  // The flat starts locked; the window in the city calls openFlat().
  return {
    openPanel,
    closePanel,
    openRoom,
    closeRoom,
    openFlat,
    openSharedHome,
    getHomeShare,
    setHomeInfo,
    isFlatUnlocked: () => getState().unlocked.flat,
    refresh: render,
  };
}

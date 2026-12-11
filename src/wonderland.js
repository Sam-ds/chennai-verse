// Wonderland — small, self-contained carnival games. Everything is virtual.
const $ = (id) => document.getElementById(id);
const STAMP_KEY = 'chennai-wonderland-stamps-v1';
const STAMPS = ['stress', 'memory', 'whack', 'spin'];
let latestAchievement = { title: 'Wonderland visitor', detail: 'A little fun outside the city', score: 'First steps' };

let stamps = [];
try {
  const raw = JSON.parse(localStorage.getItem(STAMP_KEY) || '[]');
  stamps = Array.isArray(raw) ? raw.filter((s) => STAMPS.includes(s)) : [];
} catch (e) { stamps = []; }

// Tiny interaction sounds are synthesized locally with Web Audio. Nothing is
// downloaded: no audio files, fetches, CDN assets, or additional network I/O.
let soundContext = null;
function playTone(frequency, duration = 0.07, type = 'sine') {
  try {
    soundContext ||= new (window.AudioContext || window.webkitAudioContext)();
    if (soundContext.state === 'suspended') soundContext.resume();
    const oscillator = soundContext.createOscillator();
    const gain = soundContext.createGain();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.028, soundContext.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, soundContext.currentTime + duration);
    oscillator.connect(gain).connect(soundContext.destination);
    oscillator.start();
    oscillator.stop(soundContext.currentTime + duration);
  } catch (e) { /* sound is optional */ }
}

let toastTimer = null;
function toast(msg) {
  const el = $('wl-toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
}

function renderStamps() {
  for (const el of document.querySelectorAll('.stamp')) {
    el.classList.toggle('on', stamps.includes(el.dataset.stamp));
  }
  const all = STAMPS.every((s) => stamps.includes(s));
  if (all) toast('All four stamps collected. Wonderland regular!');
}

function markStamp(id) {
  const label = { stress: 'Stress Buster', memory: 'Memory Match', whack: 'Whack-a-Mole', spin: 'Lucky Spin' }[id] || 'Wonderland';
  latestAchievement = { title: label, detail: 'Virtual stamp collected', score: 'Namma fun' };
  if (stamps.includes(id)) {
    makeShareCard();
    return;
  }
  stamps.push(id);
  try { localStorage.setItem(STAMP_KEY, JSON.stringify(stamps)); } catch (e) { /* ignore */ }
  renderStamps();
  toast(`${label} stamp collected.`);
  playTone(660, 0.1, 'triangle');
  setTimeout(() => playTone(880, 0.13, 'triangle'), 90);
  makeShareCard();
}

const shareLounge = $('share-lounge');
const sharePreview = $('share-preview');
const sharePlaceholder = $('share-placeholder');
const shareCopy = $('share-copy');
const shareDownload = $('share-download');
const shareNative = $('share-native');
let shareBlob = null;

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 2) {
  const words = String(text).split(/\s+/);
  let line = '';
  let lines = [];
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
      if (lines.length === maxLines - 1) break;
    } else {
      line = test;
    }
  }
  if (line && lines.length < maxLines) lines.push(line);
  lines.forEach((l, i) => ctx.fillText(l, x, y + i * lineHeight));
}

function makeShareCard() {
  if (!shareLounge) return;
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 750;
  const ctx = canvas.getContext('2d');

  // deep night sky
  const bg = ctx.createLinearGradient(0, 0, 1200, 750);
  bg.addColorStop(0, '#0a1220');
  bg.addColorStop(0.55, '#15243a');
  bg.addColorStop(1, '#1b2b33');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1200, 750);

  // warm glow and stars
  const glow = ctx.createRadialGradient(900, 300, 20, 900, 300, 520);
  glow.addColorStop(0, 'rgba(244,176,74,0.2)');
  glow.addColorStop(1, 'rgba(244,176,74,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 1200, 750);
  for (let i = 0; i < 46; i++) {
    const x = 40 + ((i * 197) % 1120);
    const y = 40 + ((i * 113) % 660);
    ctx.fillStyle = i % 3 === 0 ? 'rgba(244,176,74,.7)' : 'rgba(246,239,224,.28)';
    ctx.beginPath();
    ctx.arc(x, y, i % 3 === 0 ? 2.2 : 1.3, 0, Math.PI * 2);
    ctx.fill();
  }

  // card border
  ctx.strokeStyle = 'rgba(246,239,224,.2)';
  ctx.lineWidth = 2;
  roundRect(ctx, 28, 28, 1144, 694, 28);
  ctx.stroke();

  // brand
  ctx.fillStyle = '#f4b04a';
  ctx.font = '800 20px Arial';
  ctx.fillText('CHENNAI VERSE  ·  VIRTUAL WONDERLAND', 72, 100);
  ctx.fillStyle = 'rgba(246,239,224,.5)';
  ctx.font = '600 16px Arial';
  ctx.fillText(new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }), 72, 128);

  // achievement title
  ctx.fillStyle = '#f6efe0';
  ctx.font = '900 70px Georgia, serif';
  wrapText(ctx, latestAchievement.title, 72, 248, 570, 76, 2);

  // detail
  ctx.fillStyle = 'rgba(246,239,224,.72)';
  ctx.font = '500 26px Arial';
  ctx.fillText(latestAchievement.detail, 76, 380);

  // score pill
  ctx.fillStyle = 'rgba(244,176,74,.14)';
  roundRect(ctx, 72, 420, 250, 58, 29);
  ctx.fill();
  ctx.strokeStyle = 'rgba(244,176,74,.5)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, 72, 420, 250, 58, 29);
  ctx.stroke();
  ctx.fillStyle = '#f4b04a';
  ctx.font = '800 22px Arial';
  ctx.fillText(latestAchievement.score, 100, 456);

  // stamp count
  ctx.fillStyle = 'rgba(246,239,224,.55)';
  ctx.font = '700 17px Arial';
  ctx.fillText(`${stamps.length} OF ${STAMPS.length} WONDERLAND STAMPS`, 76, 530);
  ctx.strokeStyle = 'rgba(246,239,224,.18)';
  ctx.setLineDash([6, 8]);
  ctx.beginPath();
  ctx.moveTo(72, 560);
  ctx.lineTo(632, 560);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(246,239,224,.5)';
  ctx.font = '600 18px Arial';
  ctx.fillText('A virtual carnival in Chennai Verse', 76, 600);
  ctx.fillStyle = 'rgba(246,239,224,.32)';
  ctx.font = '600 15px Arial';
  ctx.fillText('chennai-verse  ·  wonderland', 76, 630);

  // illustration panel
  const panel = ctx.createLinearGradient(700, 90, 1140, 660);
  panel.addColorStop(0, '#203a4d');
  panel.addColorStop(1, '#0c1824');
  ctx.fillStyle = panel;
  roundRect(ctx, 700, 90, 440, 570, 26);
  ctx.fill();
  ctx.strokeStyle = 'rgba(246,239,224,.16)';
  ctx.lineWidth = 2;
  roundRect(ctx, 700, 90, 440, 570, 26);
  ctx.stroke();

  // sun
  ctx.fillStyle = '#f4b04a';
  ctx.beginPath();
  ctx.arc(1040, 180, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(244,176,74,.22)';
  ctx.beginPath();
  ctx.arc(1040, 180, 70, 0, Math.PI * 2);
  ctx.fill();

  // clouds
  ctx.fillStyle = 'rgba(246,239,224,.14)';
  for (const [cx, cy, s] of [[780, 190, 1], [860, 150, 0.7], [990, 250, 0.55]]) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, 44 * s, 15 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // skyline
  const buildings = [
    [724, 450, 42, 110, '#f6efe0'], [774, 420, 52, 140, '#e4572e'],
    [834, 465, 38, 95, '#f4d06f'], [880, 435, 46, 125, '#2a9d8f'],
    [934, 470, 40, 90, '#f6efe0'], [982, 445, 50, 115, '#b56576'],
    [1040, 460, 34, 100, '#f4d06f'], [1082, 430, 42, 130, '#e4572e'],
  ];
  for (const [x, y, w, h, c] of buildings) {
    ctx.fillStyle = c;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = 'rgba(16,26,43,.55)';
    for (let wy = y + 14; wy < y + h - 10; wy += 22) {
      for (let wx = x + 8; wx < x + w - 8; wx += 16) ctx.fillRect(wx, wy, 7, 10);
    }
  }

  // sea
  ctx.fillStyle = '#2a9d8f';
  ctx.beginPath();
  ctx.moveTo(700, 555);
  ctx.quadraticCurveTo(810, 535, 920, 555);
  ctx.quadraticCurveTo(1030, 575, 1140, 550);
  ctx.lineTo(1140, 660);
  ctx.lineTo(700, 660);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(189,231,216,.6)';
  ctx.lineWidth = 2;
  for (const y of [575, 592, 610]) {
    ctx.beginPath();
    ctx.moveTo(720, y);
    ctx.quadraticCurveTo(820, y - 10, 920, y);
    ctx.quadraticCurveTo(1020, y + 10, 1120, y);
    ctx.stroke();
  }

  // ferris wheel
  const fx = 920, fy = 340, fr = 92;
  ctx.strokeStyle = '#f4d06f';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(fx, fy, fr, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(246,239,224,.75)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.lineTo(fx + Math.cos(a) * fr, fy + Math.sin(a) * fr);
    ctx.stroke();
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const gx = fx + Math.cos(a) * fr;
    const gy = fy + Math.sin(a) * fr;
    ctx.fillStyle = ['#e4572e', '#2a9d8f', '#f4b04a', '#4c86a8'][i % 4];
    roundRect(ctx, gx - 10, gy - 8, 20, 16, 4);
    ctx.fill();
  }
  ctx.strokeStyle = '#8a9099';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(fx - 52, 552);
  ctx.lineTo(fx, fy);
  ctx.lineTo(fx + 52, 552);
  ctx.stroke();
  ctx.fillStyle = '#f4d06f';
  ctx.beginPath();
  ctx.arc(fx, fy, 9, 0, Math.PI * 2);
  ctx.fill();

  // postage stamp
  ctx.save();
  ctx.translate(1082, 128);
  ctx.rotate(0.12);
  ctx.fillStyle = '#f6efe0';
  roundRect(ctx, -44, -44, 88, 88, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(16,26,43,.3)';
  ctx.setLineDash([4, 4]);
  ctx.lineWidth = 2;
  roundRect(ctx, -36, -36, 72, 72, 7);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#e4572e';
  ctx.font = '900 30px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('W', 0, 2);
  ctx.fillStyle = '#101a2b';
  ctx.font = '800 9px Arial';
  ctx.fillText('WONDERLAND', 0, 24);
  ctx.restore();
  ctx.textAlign = 'left';

  const data = canvas.toDataURL('image/png');
  sharePreview.src = data;
  sharePreview.hidden = false;
  sharePlaceholder.hidden = true;
  shareLounge.hidden = false;
  shareCopy.textContent = `${latestAchievement.title} · ready to share.`;
  shareDownload.disabled = false;
  shareNative.disabled = false;
  canvas.toBlob((blob) => { shareBlob = blob; }, 'image/png');
}

function downloadShareCard() {
  if (!sharePreview?.src) return;
  const a = document.createElement('a');
  a.href = sharePreview.src;
  a.download = 'wonderland-chennai-card.png';
  a.click();
}

async function shareCard() {
  if (!shareBlob) return downloadShareCard();
  const file = new File([shareBlob], 'wonderland-chennai-card.png', { type: 'image/png' });
  if (navigator.share && (!navigator.canShare || navigator.canShare({ files: [file] }))) {
    try { await navigator.share({ title: 'My Wonderland card', text: 'I visited Wonderland in Chennai Verse — a virtual world.', files: [file] }); } catch (e) { /* cancelled */ }
  } else {
    downloadShareCard();
    toast('Card downloaded — share it anywhere.');
  }
}

shareDownload?.addEventListener('click', downloadShareCard);
shareNative?.addEventListener('click', shareCard);

// ---------------------------------------------------------------------------
// Stress Buster
// ---------------------------------------------------------------------------
const punchBag = $('punch-bag');
const punchHealth = $('punch-health');
const punchScore = $('punch-score');
const punchCombo = $('punch-combo');
const punchBest = $('punch-best');
const punchMsg = $('punch-msg');
const punchStage = $('punch-stage');
const punchReset = $('punch-reset');

let health = 100;
let hits = 0;
let combo = 0;
let bestCombo = 0;
let lastHit = 0;
let ko = false;

const PUNCH_LINES = [
  'Take that, Monday.',
  'Auto fare hike? POW.',
  'That one was for the traffic.',
  'Filter coffee break earned.',
  'The bag is listening.',
  'Very Chennai. Very calm.',
];
const KO_LINES = [
  'Bag KO. You win the Stress stamp.',
  'Down goes the bag. Deep breath.',
  'Stress: flattened. Stamp: collected.',
];

function renderPunch() {
  if (punchHealth) punchHealth.style.width = `${Math.max(0, health)}%`;
  if (punchScore) punchScore.textContent = String(hits);
  if (punchCombo) punchCombo.textContent = `x${Math.max(1, combo)}`;
  if (punchBest) punchBest.textContent = String(bestCombo);
}

function popText(text) {
  if (!punchStage) return;
  const el = document.createElement('span');
  el.className = 'pop';
  el.textContent = text;
  el.style.left = `${36 + Math.random() * 28}%`;
  el.style.top = `${38 + Math.random() * 18}%`;
  punchStage.appendChild(el);
  setTimeout(() => el.remove(), 720);
}

function punch() {
  if (!punchBag || ko) return;
  const now = performance.now();
  combo = now - lastHit < 1100 ? combo + 1 : 1;
  lastHit = now;
  bestCombo = Math.max(bestCombo, combo);
  hits += 1;
  health -= 9 + Math.random() * 5;
  punchBag.classList.remove('hit', 'right');
  // force a reflow so the hit animation restarts on rapid taps
  void punchBag.offsetWidth;
  punchBag.classList.add('hit');
  if (combo % 2 === 0) punchBag.classList.add('right');
  setTimeout(() => punchBag.classList.remove('hit', 'right'), 150);
  punchStage?.classList.remove('shake');
  void punchStage?.offsetWidth;
  punchStage?.classList.add('shake');
  playTone(120 + Math.random() * 45, 0.05, 'square');
  popText(combo >= 5 ? `POW x${combo}` : 'POW');
  if (health <= 0) {
    health = 0;
    ko = true;
    punchBag.classList.add('ko');
    if (punchMsg) punchMsg.textContent = KO_LINES[Math.floor(Math.random() * KO_LINES.length)];
    markStamp('stress');
    popText('KO!');
  } else if (punchMsg) {
    punchMsg.textContent = PUNCH_LINES[Math.floor(Math.random() * PUNCH_LINES.length)];
  }
  renderPunch();
}

function resetPunch() {
  health = 100;
  hits = 0;
  combo = 0;
  bestCombo = 0;
  lastHit = 0;
  ko = false;
  if (punchBag) punchBag.classList.remove('hit', 'right', 'ko');
  if (punchMsg) punchMsg.textContent = 'Take a breath. Then take a swing.';
  renderPunch();
}

if (punchBag) punchBag.addEventListener('click', punch);
if (punchReset) punchReset.addEventListener('click', resetPunch);
renderPunch();

// ---------------------------------------------------------------------------
// Memory Match
// ---------------------------------------------------------------------------
const MEMORY_ICONS = [
  { id: 'auto', label: 'Auto rickshaw', svg: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 21V15l3-5h12l3 5v6"/><path d="M7 15h18"/><circle cx="11" cy="23" r="2.2"/><circle cx="21" cy="23" r="2.2"/><path d="M9 21h14"/></svg>' },
  { id: 'temple', label: 'Temple', svg: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 26h22"/><path d="M8 26V15h16v11"/><path d="M4 15l12-8 12 8"/><path d="M14 26v-6h4v6"/></svg>' },
  { id: 'lamp', label: 'Lamp', svg: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M16 4v4"/><path d="M11 8h10l-2 7H13z"/><path d="M16 15v9"/><path d="M8 28h16"/></svg>' },
  { id: 'coffee', label: 'Filter coffee', svg: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 12h14v8a5 5 0 0 1-5 5h-4a5 5 0 0 1-5-5z"/><path d="M22 14h2a3 3 0 0 1 0 6h-2"/><path d="M11 4v4M16 4v4"/></svg>' },
  { id: 'wheel', label: 'Ferris wheel', svg: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="16" cy="15" r="9"/><path d="M16 6v18M7 15h18M9.6 8.6l12.8 12.8M22.4 8.6L9.6 21.4"/><path d="M10 28h12"/><path d="M16 24v4"/></svg>' },
  { id: 'wave', label: 'Sea', svg: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12c4-5 8-5 12 0s8 5 12 0"/><path d="M3 20c4-5 8-5 12 0s8 5 12 0"/></svg>' },
  { id: 'bus', label: 'Bus', svg: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="7" width="22" height="15" rx="3"/><path d="M5 14h22"/><path d="M9 7v7M23 7v7"/><circle cx="10" cy="25" r="2"/><circle cx="22" cy="25" r="2"/></svg>' },
  { id: 'kite', label: 'Kite', svg: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M16 4l8 8-8 8-8-8z"/><path d="M16 20v8"/><path d="M13 24l3 4 3-4"/></svg>' },
];
const memoryGrid = $('memory-grid');
const memMoves = $('mem-moves');
const memReset = $('mem-reset');

let memFirst = null;
let memLock = false;
let memMatched = 0;
let memMoveCount = 0;

function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function buildMemory() {
  if (!memoryGrid) return;
  memFirst = null;
  memLock = false;
  memMatched = 0;
  memMoveCount = 0;
  if (memMoves) memMoves.textContent = '0';
  memoryGrid.innerHTML = '';
  const cards = shuffle([...MEMORY_ICONS, ...MEMORY_ICONS]);
  for (const item of cards) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'mem-card';
    b.dataset.icon = item.id;
    b.setAttribute('aria-label', `Memory card: ${item.label}`);
    b.innerHTML = `<span>${item.svg}</span>`;
    b.addEventListener('click', () => flipMemory(b));
    memoryGrid.appendChild(b);
  }
}

function flipMemory(card) {
  if (memLock || card.classList.contains('flip') || card.classList.contains('matched')) return;
  card.classList.add('flip');
  if (!memFirst) {
    memFirst = card;
    return;
  }
  memMoveCount += 1;
  if (memMoves) memMoves.textContent = String(memMoveCount);
  if (memFirst.dataset.icon === card.dataset.icon) {
    memFirst.classList.add('matched');
    card.classList.add('matched');
    memFirst = null;
    memMatched += 1;
    if (memMatched === MEMORY_ICONS.length) {
      markStamp('memory');
      toast(`Memory cleared in ${memMoveCount} moves.`);
    }
  } else {
    memLock = true;
    const first = memFirst;
    memFirst = null;
    setTimeout(() => {
      first.classList.remove('flip');
      card.classList.remove('flip');
      memLock = false;
    }, 720);
  }
}

if (memReset) memReset.addEventListener('click', buildMemory);
buildMemory();

// ---------------------------------------------------------------------------
// Whack-a-Mole
// ---------------------------------------------------------------------------
const whackGrid = $('whack-grid');
const whackScore = $('whack-score');
const whackTime = $('whack-time');
const whackStart = $('whack-start');

let whackScoreValue = 0;
let whackSeconds = 30;
let whackRunning = false;
let whackSpawnTimer = null;
let whackClockTimer = null;
let whackStampEarned = false;

function buildWhack() {
  if (!whackGrid) return;
  whackGrid.innerHTML = '';
  for (let i = 0; i < 9; i++) {
    const hole = document.createElement('button');
    hole.type = 'button';
    hole.className = 'hole';
    hole.setAttribute('aria-label', 'Mole hole');
    hole.innerHTML = '<span class="mole">🐹</span>';
    hole.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      if (!whackRunning || !hole.classList.contains('up')) return;
      hole.classList.remove('up');
      hole.classList.add('hit');
      setTimeout(() => hole.classList.remove('hit'), 120);
      whackScoreValue += 1;
      playTone(540 + whackScoreValue * 8, 0.055, 'square');
      if (whackScore) whackScore.textContent = String(whackScoreValue);
      if (whackScoreValue >= 15 && !whackStampEarned) {
        whackStampEarned = true;
        markStamp('whack');
      }
    });
    whackGrid.appendChild(hole);
  }
}

function stopWhack() {
  whackRunning = false;
  if (whackSpawnTimer) clearInterval(whackSpawnTimer);
  if (whackClockTimer) clearInterval(whackClockTimer);
  whackSpawnTimer = null;
  whackClockTimer = null;
  for (const hole of whackGrid ? whackGrid.children : []) hole.classList.remove('up');
  if (whackStart) whackStart.textContent = 'Again';
}

function startWhack() {
  if (!whackGrid) return;
  stopWhack();
  buildWhack();
  whackScoreValue = 0;
  whackSeconds = 30;
  whackStampEarned = false;
  whackRunning = true;
  if (whackScore) whackScore.textContent = '0';
  if (whackTime) whackTime.textContent = '30';
  if (whackStart) whackStart.textContent = 'Playing…';

  const spawn = () => {
    if (!whackRunning) return;
    const holes = [...whackGrid.children].filter((h) => !h.classList.contains('up'));
    if (!holes.length) return;
    const hole = holes[Math.floor(Math.random() * holes.length)];
    hole.classList.add('up');
    playTone(280 + Math.random() * 100, 0.035, 'triangle');
    setTimeout(() => hole.classList.remove('up'), 1250);
  };
  whackSpawnTimer = setInterval(spawn, 680);
  spawn();

  whackClockTimer = setInterval(() => {
    whackSeconds -= 1;
    if (whackTime) whackTime.textContent = String(Math.max(0, whackSeconds));
    if (whackSeconds <= 0) {
      stopWhack();
      if (whackStart) whackStart.textContent = 'Again';
      toast(`Time. ${whackScoreValue} moles whacked.`);
    }
  }, 1000);
}

if (whackStart) whackStart.addEventListener('click', startWhack);
buildWhack();

// ---------------------------------------------------------------------------
// Lucky Spin
// ---------------------------------------------------------------------------
const wheel = $('wheel');
const spinBtn = $('spin-btn');
const spinResult = $('spin-result');
const SPIN_NOTES = [
  'You make Chennai brighter.',
  'A little luck looks good on you.',
  'Good things are on their way.',
  'Take a breath. You’re doing fine.',
  'Today is a good day to start something.',
  'Someone is quietly rooting for you.',
  'Keep going — you’re closer than you think.',
  'Chennai is proud of you.',
];
let spinCount = 0;
let spinning = false;

function spin() {
  if (!wheel || spinning) return;
  spinning = true;
  if (spinBtn) spinBtn.disabled = true;
  const index = Math.floor(Math.random() * SPIN_NOTES.length);
  spinCount += 1;
  const turns = spinCount * 5;
  const target = turns * 360 + (360 - (index * 45 + 22.5));
  wheel.style.transform = `rotate(${target}deg)`;
  if (spinResult) spinResult.textContent = 'Spinning…';
  setTimeout(() => {
    spinning = false;
    if (spinBtn) spinBtn.disabled = false;
    if (spinResult) {
      spinResult.textContent = SPIN_NOTES[index];
      spinResult.classList.remove('win');
      void spinResult.offsetWidth;
      spinResult.classList.add('win');
    }
    playTone(520, 0.09, 'triangle');
    markStamp('spin');
    toast('A little note for you.');
  }, 3300);
}

if (spinBtn) spinBtn.addEventListener('click', spin);

// ---------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------
renderStamps();
if (stamps.length) makeShareCard();

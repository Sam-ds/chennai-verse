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

function makeShareCard() {
  if (!shareLounge) return;
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 630;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
  gradient.addColorStop(0, '#25151b');
  gradient.addColorStop(0.55, '#171d2f');
  gradient.addColorStop(1, '#123a4a');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#f4b04a';
  for (let i = 0; i < 38; i++) {
    ctx.beginPath();
    ctx.arc(70 + (i * 181) % 1080, 70 + (i * 97) % 500, i % 3 + 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#f6efe0';
  ctx.font = '700 32px Arial';
  ctx.fillText('CHENNAI PIXEL CITY · WONDERLAND', 72, 86);
  ctx.font = '900 76px Georgia';
  ctx.fillText(latestAchievement.title, 72, 265);
  ctx.font = '500 32px Arial';
  ctx.fillStyle = 'rgba(246,239,224,.82)';
  ctx.fillText(latestAchievement.detail, 76, 325);
  ctx.fillStyle = '#f4b04a';
  ctx.font = '900 42px Arial';
  ctx.fillText(latestAchievement.score, 76, 430);
  ctx.fillStyle = '#f6efe0';
  ctx.font = '600 23px Arial';
  ctx.fillText('A virtual carnival outside the city · no cash prizes', 76, 555);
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
    try { await navigator.share({ title: 'My Wonderland card', text: 'I visited Wonderland in Chennai Pixel City.', files: [file] }); } catch (e) { /* cancelled */ }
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
const MEMORY_ICONS = ['🛺', '🏛️', '🕯️', '☕', '🎡', '🌊', '🚌', '🪁'];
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
  for (const icon of cards) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'mem-card';
    b.dataset.icon = icon;
    b.setAttribute('aria-label', 'Memory card');
    b.innerHTML = `<span>${icon}</span>`;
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
const SPIN_PRIZES = [
  'Filter coffee, on the house',
  'Marina sunset seat',
  'One free auto ride',
  'Temple bell blessing',
  'Kite over Elliot’s',
  'Mount Road playlist',
  'Wonderland badge',
  'Extra spoon of podi',
];
let spinCount = 0;
let spinning = false;

function spin() {
  if (!wheel || spinning) return;
  spinning = true;
  if (spinBtn) spinBtn.disabled = true;
  const index = Math.floor(Math.random() * SPIN_PRIZES.length);
  spinCount += 1;
  const turns = spinCount * 5;
  const target = turns * 360 + (360 - (index * 45 + 22.5));
  wheel.style.transform = `rotate(${target}deg)`;
  if (spinResult) spinResult.textContent = 'Spinning…';
  setTimeout(() => {
    spinning = false;
    if (spinBtn) spinBtn.disabled = false;
    if (spinResult) {
      spinResult.textContent = `You got: ${SPIN_PRIZES[index]}`;
      spinResult.classList.remove('win');
      void spinResult.offsetWidth;
      spinResult.classList.add('win');
    }
    playTone(520, 0.09, 'triangle');
    markStamp('spin');
    toast('Virtual badge collected. Nothing of cash value.');
  }, 3300);
}

if (spinBtn) spinBtn.addEventListener('click', spin);

// ---------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------
renderStamps();
if (stamps.length) makeShareCard();

// Chennai Circuit - a small top-down lap race. All local, no network.
import { buildRaceCard } from './raceCard.js?v=2';

const canvas = document.getElementById('race-canvas');
const ctx = canvas.getContext('2d');
const overlay = document.getElementById('race-overlay');
const startBtn = document.getElementById('race-start');
const raceCopy = document.getElementById('race-copy');
const hudLap = document.getElementById('hud-lap');
const hudTime = document.getElementById('hud-time');
const hudBest = document.getElementById('hud-best');
const hudSpeed = document.getElementById('hud-speed');
const bestEl = document.getElementById('race-best');
const raceResult = document.getElementById('race-result');
const racePreview = document.getElementById('race-card-preview');
const raceShare = document.getElementById('race-share');
const raceDownload = document.getElementById('race-download');
const raceShareStatus = document.getElementById('race-share-status');
let lastResult = null;
let raceCardCanvas = null;

const WORLD = {
  w: 1000, h: 700,
  cx: 500, cy: 350,
  outerX: 410, outerY: 280,
  innerX: 260, innerY: 140,
  midX: 335, midY: 210,
};
const LAPS = 1;
const BEST_KEY = 'chennai-circuit-best-v1';

const car = { x: 0, y: 0, angle: 0, speed: 0 };
let state = 'ready';
let keys = new Set();
let countdown = 0;
let raceStart = 0;
let lapStart = 0;
let lap = 1;
let progress = 0;
let prevAngle = 0;
let bestLap = 0;
let last = performance.now();
let shake = 0;
let dust = [];

try {
  const saved = Number(localStorage.getItem(BEST_KEY) || 0);
  if (saved > 0) bestLap = saved;
} catch (e) { /* ignore */ }

function resetCar() {
  car.x = WORLD.cx + WORLD.midX;
  car.y = WORLD.cy;
  car.angle = -Math.PI / 2;
  car.speed = 0;
  lap = 1;
  progress = 0;
  prevAngle = angleAt();
  dust = [];
  shake = 0;
}

function fmt(ms) {
  const total = Math.max(0, ms) / 1000;
  const m = Math.floor(total / 60);
  const s = total - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

function normAngle(a) {
  const t = Math.PI * 2;
  return ((a % t) + t) % t;
}

function angleAt() {
  return Math.atan2(
    (car.y - WORLD.cy) / WORLD.midY,
    (car.x - WORLD.cx) / WORLD.midX,
  );
}

function angularDist(a, b) {
  return Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
}

function onTrack() {
  const dx = (car.x - WORLD.cx) / WORLD.midX;
  const dy = (car.y - WORLD.cy) / WORLD.midY;
  const r = Math.hypot(dx, dy);
  return r > 0.76 && r < 1.24;
}

function startRace() {
  resetCar();
  state = 'countdown';
  countdown = 3.2;
  raceStart = 0;
  lapStart = 0;
  lastResult = null;
  raceCardCanvas = null;
  overlay.classList.add('hidden');
  hudLap.textContent = `1 / ${LAPS}`;
  hudTime.textContent = '0:00.0';
  hudSpeed.textContent = '0';
  hudBest.textContent = bestLap ? fmt(bestLap) : '-';
  if (raceResult) raceResult.hidden = true;
  if (racePreview) {
    racePreview.removeAttribute('src');
    racePreview.hidden = false;
  }
  if (raceShare) raceShare.disabled = true;
  if (raceDownload) raceDownload.disabled = true;
  if (raceShareStatus) raceShareStatus.textContent = '';
}

function finishRace() {
  state = 'finished';
  const total = performance.now() - raceStart;
  lastResult = { total, best: bestLap || total, laps: LAPS, date: new Date() };
  raceCopy.textContent = `Finished in ${fmt(total)}. Best lap ${bestLap ? fmt(bestLap) : '-'}.`;
  startBtn.textContent = 'Race again';
  overlay.classList.remove('hidden');
  renderRaceResult(lastResult);
}

async function renderRaceResult(result) {
  if (!result) return;
  raceCardCanvas = null;
  if (raceShare) raceShare.disabled = true;
  if (raceDownload) raceDownload.disabled = true;
  if (raceResult) raceResult.hidden = false;
  if (raceShareStatus) raceShareStatus.textContent = 'Building your result card…';
  try {
    const card = await buildRaceCard(result);
    raceCardCanvas = card;
    if (racePreview) {
      racePreview.src = card.toDataURL('image/jpeg', 0.9);
      racePreview.alt = `Chennai Circuit result: ${fmt(result.total)}, best lap ${fmt(result.best)}`;
      racePreview.hidden = false;
    }
    if (raceShare) raceShare.disabled = false;
    if (raceDownload) raceDownload.disabled = false;
    if (raceShareStatus) raceShareStatus.textContent = 'Your result card is ready.';
  } catch (e) {
    if (raceShareStatus) raceShareStatus.textContent = 'Could not build the result card. Try again.';
  }
}

function raceShareText(result) {
  return `I finished the Chennai Circuit in ${fmt(result.total)} (best lap ${fmt(result.best)}). Think you can beat it? Race me in Chennai Verse: https://www.chennaiverse.in/race.html`;
}

function downloadRaceCard() {
  if (!raceCardCanvas) return;
  const link = document.createElement('a');
  link.download = 'chennai-circuit-result.png';
  link.href = raceCardCanvas.toDataURL('image/png');
  document.body.appendChild(link);
  link.click();
  link.remove();
  if (raceShareStatus) raceShareStatus.textContent = 'Card downloaded. Attach it to your post.';
}

function cardBlob(card) {
  return new Promise((resolve) => card.toBlob(resolve, 'image/png'));
}

async function shareRaceResult() {
  if (!lastResult || !raceCardCanvas) return;
  const text = raceShareText(lastResult);
  try {
    const blob = await cardBlob(raceCardCanvas);
    if (blob && navigator.canShare) {
      const file = new File([blob], 'chennai-circuit-result.png', { type: 'image/png' });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: 'Chennai Circuit result', text });
        if (raceShareStatus) raceShareStatus.textContent = 'Shared.';
        return;
      }
    }
  } catch (e) {
    if (e && e.name === 'AbortError') return;
  }
  downloadRaceCard();
  try {
    await navigator.clipboard.writeText(text);
    if (raceShareStatus) raceShareStatus.textContent = 'Card downloaded and text copied. Attach the card in your chat.';
  } catch (e) {
    window.prompt('Copy this result', text);
    if (raceShareStatus) raceShareStatus.textContent = 'Card downloaded. Copy the text to share.';
  }
}

startBtn.addEventListener('click', startRace);
const resetBtn = document.getElementById('race-reset');
if (resetBtn) resetBtn.addEventListener('click', startRace);
if (raceShare) raceShare.addEventListener('click', shareRaceResult);
if (raceDownload) raceDownload.addEventListener('click', downloadRaceCard);

function setKey(key, down) {
  if (down) keys.add(key);
  else keys.delete(key);
}

window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  if (k === 'r') { startRace(); return; }
  if (k === 'escape') { window.location.href = './city.html?zone=race'; return; }
  setKey(k === ' ' ? 'brake' : k, true);
});
window.addEventListener('keyup', (e) => {
  const k = e.key.toLowerCase();
  setKey(k === ' ' ? 'brake' : k, false);
});

for (const btn of document.querySelectorAll('.touch-pad button')) {
  const key = btn.dataset.key;
  btn.addEventListener('contextmenu', (e) => e.preventDefault());
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    btn.setPointerCapture?.(e.pointerId);
    setKey(key, true);
  });
  const up = () => setKey(key, false);
  btn.addEventListener('pointerup', up);
  btn.addEventListener('pointercancel', up);
  btn.addEventListener('pointerleave', up);
}

function update(dt) {
  if (state === 'countdown') {
    countdown -= dt;
    if (countdown <= 0) {
      state = 'racing';
      raceStart = performance.now();
      lapStart = raceStart;
    }
    return;
  }
  if (state !== 'racing') return;

  const throttle = keys.has('gas') || keys.has('arrowup') || keys.has('w');
  const brake = keys.has('brake') || keys.has('arrowdown') || keys.has('s');
  const left = keys.has('left') || keys.has('arrowleft') || keys.has('a');
  const right = keys.has('right') || keys.has('arrowright') || keys.has('d');

  const maxSpeed = onTrack() ? 260 : 165;
  if (throttle) car.speed += 230 * dt;
  if (brake) car.speed -= 380 * dt;
  car.speed -= car.speed * 0.55 * dt;
  // The car rolls forward gently on its own; hold GAS only to go faster.
  if (!throttle && !brake && car.speed >= 0) {
    car.speed = Math.max(car.speed, Math.min(58, car.speed + 150 * dt));
  }
  car.speed = Math.max(-80, Math.min(maxSpeed, car.speed));

  const steer = (left ? -1 : 0) + (right ? 1 : 0);
  if (steer) {
    const grip = 0.45 + Math.min(1, Math.abs(car.speed) / 260) * 0.55;
    car.angle += steer * 3.3 * dt * grip * (car.speed >= 0 ? 1 : -1);
  } else if (onTrack() && Math.abs(car.speed) > 40) {
    // gentle steering assist: nudge the nose along the oval tangent
    const a = angleAt();
    const desired = a - Math.PI / 2;
    const diff = Math.atan2(Math.sin(desired - car.angle), Math.cos(desired - car.angle));
    car.angle += diff * 0.9 * dt;
  }

  car.x += Math.cos(car.angle) * car.speed * dt;
  car.y += Math.sin(car.angle) * car.speed * dt;

  if (car.x < 30 || car.x > WORLD.w - 30 || car.y < 30 || car.y > WORLD.h - 30) {
    car.x = Math.max(30, Math.min(WORLD.w - 30, car.x));
    car.y = Math.max(30, Math.min(WORLD.h - 30, car.y));
    car.speed *= 0.3;
  }

  if (!onTrack()) {
    car.speed *= Math.pow(0.55, dt);
    shake = Math.min(7, shake + dt * 30);
    if (Math.abs(car.speed) > 40 && Math.random() < 0.4) {
      dust.push({
        x: car.x - Math.cos(car.angle) * 16,
        y: car.y - Math.sin(car.angle) * 16,
        life: 0.5,
        r: 3 + Math.random() * 4,
      });
    }
  } else {
    shake = Math.max(0, shake - dt * 18);
  }

  // one lap = going around the oval. A little steering assist keeps it simple.
  const a = angleAt();
  let da = a - prevAngle;
  da = Math.atan2(Math.sin(da), Math.cos(da));
  progress += da;
  prevAngle = a;
  if (Math.abs(progress) >= Math.PI * 1.85) {
    const now = performance.now();
    const lapTime = now - lapStart;
    if (!bestLap || lapTime < bestLap) {
      bestLap = lapTime;
      try { localStorage.setItem(BEST_KEY, String(Math.round(bestLap))); } catch (e) { /* ignore */ }
    }
    finishRace();
  }

  for (const d of dust) d.life -= dt;
  dust = dust.filter((d) => d.life > 0);
}

function drawTrack() {
  // grass
  ctx.fillStyle = '#7fae62';
  ctx.fillRect(0, 0, WORLD.w, WORLD.h);
  ctx.fillStyle = 'rgba(255,255,255,.035)';
  for (let i = -WORLD.h; i < WORLD.w; i += 46) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + WORLD.h, WORLD.h);
    ctx.lineTo(i + WORLD.h + 23, WORLD.h);
    ctx.lineTo(i + 23, 0);
    ctx.closePath();
    ctx.fill();
  }

  // track asphalt ring
  ctx.beginPath();
  ctx.ellipse(WORLD.cx, WORLD.cy, WORLD.outerX, WORLD.outerY, 0, 0, Math.PI * 2);
  ctx.ellipse(WORLD.cx, WORLD.cy, WORLD.innerX, WORLD.innerY, 0, 0, Math.PI * 2, true);
  ctx.fillStyle = '#4a4f57';
  ctx.fill('evenodd');

  // white edges
  ctx.strokeStyle = 'rgba(246,239,224,.8)';
  ctx.lineWidth = 3;
  for (const [rx, ry] of [[WORLD.outerX, WORLD.outerY], [WORLD.innerX, WORLD.innerY]]) {
    ctx.beginPath();
    ctx.ellipse(WORLD.cx, WORLD.cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // dashed centre line
  ctx.save();
  ctx.strokeStyle = 'rgba(246,239,224,.28)';
  ctx.lineWidth = 2;
  ctx.setLineDash([18, 16]);
  ctx.beginPath();
  ctx.ellipse(WORLD.cx, WORLD.cy, WORLD.midX, WORLD.midY, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // start / finish checker
  const x0 = WORLD.cx + WORLD.innerX + 2;
  const x1 = WORLD.cx + WORLD.outerX - 2;
  const cols = 8;
  const cw = (x1 - x0) / cols;
  for (let i = 0; i < cols; i++) {
    ctx.fillStyle = i % 2 ? '#20242a' : '#f6efe0';
    ctx.fillRect(x0 + i * cw, WORLD.cy - 11, cw, 11);
    ctx.fillStyle = i % 2 ? '#f6efe0' : '#20242a';
    ctx.fillRect(x0 + i * cw, WORLD.cy, cw, 11);
  }

  // grandstand
  ctx.fillStyle = '#8a9099';
  ctx.fillRect(WORLD.cx - 190, 26, 380, 54);
  for (let i = 0; i < 14; i++) {
    ctx.fillStyle = ['#e4572e', '#f2a33c', '#2a9d8f', '#4c86a8'][i % 4];
    ctx.fillRect(WORLD.cx - 180 + i * 26, 38, 22, 14);
    ctx.fillRect(WORLD.cx - 180 + i * 26, 56, 22, 14);
  }
  ctx.fillStyle = '#f4f1e6';
  ctx.fillRect(WORLD.cx - 194, 20, 388, 7);

  // pit garages
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = '#d9d3c4';
    ctx.fillRect(WORLD.cx + 305, WORLD.cy - 70 + i * 44, 74, 34);
    ctx.fillStyle = '#e4572e';
    ctx.fillRect(WORLD.cx + 305, WORLD.cy - 70 + i * 44, 74, 5);
  }

  // trees / tyre stacks
  for (const [x, y, r] of [[70, 70, 18], [930, 90, 16], [70, 620, 17], [930, 610, 18], [220, 660, 14], [780, 650, 15]]) {
    ctx.fillStyle = '#6b4a2a';
    ctx.fillRect(x - 2, y, 4, 18);
    ctx.fillStyle = '#4f8a4a';
    ctx.beginPath();
    ctx.arc(x, y - 4, r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    ctx.fillStyle = '#20242a';
    ctx.beginPath();
    ctx.arc(WORLD.cx + Math.cos(a) * (WORLD.outerX + 22), WORLD.cy + Math.sin(a) * (WORLD.outerY + 22), 7, 0, Math.PI * 2);
    ctx.fill();
  }

  // dust
  for (const d of dust) {
    ctx.fillStyle = `rgba(217,203,181,${Math.max(0, d.life) * 0.55})`;
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r * (1.4 - d.life), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCar() {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,.28)';
  ctx.beginPath();
  ctx.ellipse(2, 5, 22, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  // wheels
  ctx.fillStyle = '#1b1c1f';
  for (const [x, y] of [[-12, -9], [12, -9], [-12, 9], [12, 9]]) {
    ctx.fillRect(x - 4, y - 3, 8, 6);
  }
  // body
  ctx.fillStyle = '#e4572e';
  ctx.beginPath();
  ctx.moveTo(22, 0);
  ctx.lineTo(8, -9);
  ctx.lineTo(-16, -9);
  ctx.lineTo(-20, 0);
  ctx.lineTo(-16, 9);
  ctx.lineTo(8, 9);
  ctx.closePath();
  ctx.fill();
  // cockpit
  ctx.fillStyle = '#20242a';
  ctx.beginPath();
  ctx.ellipse(-2, 0, 8, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // helmet
  ctx.fillStyle = '#f4d06f';
  ctx.beginPath();
  ctx.arc(1, 0, 3.2, 0, Math.PI * 2);
  ctx.fill();
  // rear wing
  ctx.fillStyle = '#20242a';
  ctx.fillRect(-22, -10, 4, 20);
  ctx.restore();
}

function drawCountdown() {
  if (state !== 'countdown') return;
  const n = Math.ceil(countdown);
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  ctx.fillRect(0, 0, WORLD.w, WORLD.h);
  ctx.fillStyle = '#f4b04a';
  ctx.font = '900 150px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(n > 0 ? String(n) : 'GO', WORLD.cx, WORLD.cy);
  ctx.restore();
}

function draw() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const scale = Math.min(vw / WORLD.w, vh / WORLD.h);
  const ox = (vw - WORLD.w * scale) / 2;
  const oy = (vh - WORLD.h * scale) / 2;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#08101d';
  ctx.fillRect(0, 0, vw, vh);

  ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy);
  const sx = shake ? (Math.random() - 0.5) * shake : 0;
  const sy = shake ? (Math.random() - 0.5) * shake : 0;
  ctx.translate(sx, sy);

  drawTrack();
  drawCar();
  drawCountdown();

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (state === 'racing') {
    const now = performance.now();
    hudTime.textContent = fmt(now - raceStart);
    hudSpeed.textContent = String(Math.round(Math.abs(car.speed) * 0.42));
    hudBest.textContent = bestLap ? fmt(bestLap) : '—';
    bestEl.textContent = bestLap ? `Best lap ${fmt(bestLap)}` : 'Best lap —';
  }
}

function loop(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  canvas.style.width = `${window.innerWidth}px`;
  canvas.style.height = `${window.innerHeight}px`;
}
window.addEventListener('resize', resize);
resize();
resetCar();
hudBest.textContent = bestLap ? fmt(bestLap) : '—';
bestEl.textContent = bestLap ? `Best lap ${fmt(bestLap)}` : 'Best lap —';
requestAnimationFrame(loop);
window.__race = {
  car,
  startRace,
  finishRace,
  update,
  get progress() { return progress; },
  get state() { return state; },
  get lap() { return lap; },
};

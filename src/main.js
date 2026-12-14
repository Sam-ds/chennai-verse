import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  THEME, ZONES, ZONE_BY_ID, OVERVIEW_CAMERA, TIERS, ROADS, shoreX,
} from './config.js?v=11';
import { SLOTS, SLOT_BY_ID } from './ads.js?v=13';
import { buildCity } from './city.js?v=27';
import { buildLandmarks } from './landmarks.js?v=42';
import { buildBillboards } from './billboards.js?v=15';
import { buildTraffic } from './traffic.js?v=11';
import { buildOuter } from './outer.js?v=13';
import { createUI } from './ui.js?v=18';
import { loadPins, loadCachedPins, savePin, fetchPins, zoneForPoint, templateFor, setPinHidden, deletePin } from './pins.js?v=29';
import { buildPinLayer } from './pinLayer.js?v=26';
import { createPinUI, parseHunt, codeHash } from './pinUI.js?v=33';
import { createMyChennai } from './myChennai.js?v=10';
import { createAuthUI } from './authUI.js?v=12';
import { getAccount, isSignedIn, initAuth, saveHome } from './account.js?v=10';
import { db, supabaseReady } from './supabase.js?v=8';
import { fetchCheckinDays, saveCheckinDay } from './checkins.js?v=3';
import { adoptServerDays, todayKey } from './streak.js?v=4';
import { nearestVisit, visitCaption, VISIT_SPOTS } from './visits.js?v=5';
import { makeVisitCard } from './visitCard.js?v=4';
import { buildShareCard, downloadCanvas, slugify } from './shareCard.js?v=12';
import { buildViewCard, canvasToBlob } from './viewCard.js?v=2';
import { buildHuntCard } from './huntCard.js?v=12';
import { encodeStageToken, decodeStageToken } from './stageLink.js?v=2';
import { buildStageCard } from './stageCard.js?v=3';
import { encryptHuntMessage, decryptHuntMessage } from './huntCrypto.js?v=1';
import { saveHuntDrop, fetchHuntDrop, huntDropsAvailable } from './huntDb.js?v=4';
import { TERM_MONTHS } from './pricing.js?v=8';
import { emailReserveLink } from './billboardDb.js?v=6';
import { recordImpression, recordClick, hasImpression } from './boardMetrics.js?v=3';
import { track } from './analytics.js';
import { initRoam } from './roam.js?v=12';
import { mulberry32, clamp, lerp, easeInOutCubic, polylineDist } from './utils.js';

const STORE_KEY = 'chennai-pixel-city-claims-v1';
// Share links always point at the public site, even when the app is opened on
// localhost during testing.
const SHARE_ORIGIN = 'https://www.chennaiverse.in';
const SHARE_CITY_URL = `${SHARE_ORIGIN}/city.html`;
const BASE_ADVERTISERS = new Map(SLOTS.map((s) => [s.id, s.advertiser]));

// Production reset: preview claims and demo reservations are cleared once, so
// every board starts available. Real reservations live in Supabase.
try {
  if (!localStorage.getItem('chennai-prod-clean-v1')) {
    localStorage.removeItem('chennai-pixel-city-claims-v1');
    localStorage.removeItem('chennai-pixel-city-founding-v1');
    localStorage.setItem('chennai-prod-clean-v1', '1');
  }
} catch (e) { /* private mode */ }

// ---------------------------------------------------------------------------
// renderer / scene / camera
// ---------------------------------------------------------------------------
const canvas = document.getElementById('scene');
const coarsePointer = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
const DPR_CAP = coarsePointer ? 1.5 : 1.75;
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, DPR_CAP));
renderer.setSize(window.innerWidth, window.innerHeight);
let shadowFrozen = false;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = THEME.day.exposure;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color(THEME.day.skyBottom);
scene.fog = new THREE.Fog(THEME.day.fog, THEME.day.fogNear, THEME.day.fogFar);

const camera = new THREE.PerspectiveCamera(
  42,
  window.innerWidth / window.innerHeight,
  1,
  7000,
);
camera.position.set(900, 820, 1180);

const controls = new OrbitControls(camera, canvas);
controls.target.set(0, 0, 0);
controls.enableDamping = true;
controls.dampingFactor = 0.065;
controls.rotateSpeed = 0.62;
controls.zoomSpeed = 0.9;
controls.panSpeed = 0.8;
controls.mouseButtons.LEFT = THREE.MOUSE.ROTATE;
controls.mouseButtons.RIGHT = THREE.MOUSE.PAN;
// Touch: one-finger drag looks around (like walk mode); pinch or a two-finger
// drag zooms and moves the map.
controls.touches.ONE = THREE.TOUCH.ROTATE;
controls.touches.TWO = THREE.TOUCH.DOLLY_PAN;
controls.minDistance = 55;
controls.maxDistance = 920;
controls.maxPolarAngle = Math.PI * 0.465;
controls.minPolarAngle = 0.1;
controls.autoRotateSpeed = 0.32;
controls.screenSpacePanning = false;
controls.update();
canvas.title = 'Drag to look · WASD to move · Shift-drag or right-drag to pan · Scroll to zoom';

// ---------------------------------------------------------------------------
// lights
// ---------------------------------------------------------------------------
const hemi = new THREE.HemisphereLight(
  new THREE.Color(THEME.day.hemiSky),
  new THREE.Color(THEME.day.hemiGround),
  THEME.day.hemiI,
);
scene.add(hemi);

const sun = new THREE.DirectionalLight(new THREE.Color(THEME.day.sun), THEME.day.sunI);
sun.position.set(...THEME.day.sunPos);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -680;
sun.shadow.camera.right = 680;
sun.shadow.camera.top = 680;
sun.shadow.camera.bottom = -680;
sun.shadow.camera.near = 40;
sun.shadow.camera.far = 2400;
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.9;
scene.add(sun);
scene.add(sun.target);

const fill = new THREE.DirectionalLight(new THREE.Color(THEME.day.fill), THEME.day.fillI);
fill.position.set(-420, 320, -260);
scene.add(fill);

// ---------------------------------------------------------------------------
// sky + stars
// ---------------------------------------------------------------------------
const skyUniforms = {
  uTop: { value: new THREE.Color(THEME.day.skyTop) },
  uMid: { value: new THREE.Color(THEME.day.skyMid) },
  uBottom: { value: new THREE.Color(THEME.day.skyBottom) },
};
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(3200, 32, 20),
  new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */`
      uniform vec3 uTop;
      uniform vec3 uMid;
      uniform vec3 uBottom;
      varying vec3 vDir;
      void main() {
        float h = vDir.y;
        vec3 col = mix(uBottom, uMid, smoothstep(-0.06, 0.3, h));
        col = mix(col, uTop, smoothstep(0.22, 0.92, h));
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  }),
);
sky.renderOrder = -10;
scene.add(sky);

const starRnd = mulberry32(12345);
const starPos = [];
for (let i = 0; i < 700; i++) {
  const a = starRnd() * Math.PI * 2;
  const y = 0.1 + starRnd() * 0.88;
  const r = Math.sqrt(1 - y * y);
  starPos.push(Math.cos(a) * r * 2700, y * 2700, Math.sin(a) * r * 2700);
}
const starsGeo = new THREE.BufferGeometry();
starsGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
const starsMat = new THREE.PointsMaterial({
  color: new THREE.Color('#d9e7ff'),
  size: 2.1,
  sizeAttenuation: false,
  transparent: true,
  opacity: 0,
  depthWrite: false,
  fog: false,
  toneMapped: false,
});
const stars = new THREE.Points(starsGeo, starsMat);
scene.add(stars);

// ---------------------------------------------------------------------------
// world
// ---------------------------------------------------------------------------
const city = buildCity(scene);
const landmarks = buildLandmarks(scene);
const billboards = buildBillboards(scene, SLOTS);
const traffic = buildTraffic(scene);
const outer = buildOuter(scene);
const pinSeed = [...loadPins(), ...loadCachedPins()]
  .filter((p) => p.template !== 'secret' || !p.expiresAt || p.expiresAt > Date.now())
  .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
const pinLayer = buildPinLayer(scene, pinSeed);
// Everyone can see the community pins — signing in is only needed to drop one.
let pinsVisible = true;
pinLayer.group.visible = true;
pinLayer.setOthersVisible(true);
const sessionPins = [];

const myPinBtn = document.getElementById('btn-my-pin');
function updateMyPinBtn() {
  if (!myPinBtn) return;
  const account = getAccount();
  const has = pinLayer.all().some((p) => p.mine || (account && p.authorId === account.id));
  myPinBtn.hidden = !has;
}
if (myPinBtn) myPinBtn.addEventListener('click', () => goToMyPin());

async function refreshPins(force = false) {
  const list = (await fetchPins({ force }))
    .slice()
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  // Drop shared pins that vanished (hidden or deleted) so a hide shows up
  // without waiting for a full reload. Session/own local pins are kept.
  const keep = new Set(list.map((p) => p.id));
  for (const existing of pinLayer.all()) {
    if (existing.template === 'secret' && existing.expiresAt && existing.expiresAt <= Date.now()) {
      pinLayer.remove(existing.id);
    } else if (existing.shared && !keep.has(existing.id) && !parseHunt(existing.note) && existing.template !== 'secret') {
      pinLayer.remove(existing.id);
    }
  }
  for (const p of list) pinLayer.add(p);
  const count = pinLayer.all().filter((p) => !p.hidden).length;
  const gc = document.getElementById('gate-count');
  if (gc) gc.textContent = `${count} ${count === 1 ? 'person' : 'people'} pinned`;
  updateMyPinBtn();
}
// Fetch once for every visitor, then refresh when the tab comes back.
refreshPins();

let lastPinRefresh = 0;
function refreshPinsIfStale() {
  if (Date.now() - lastPinRefresh < 30000) return;
  lastPinRefresh = Date.now();
  refreshPins(true);
}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) refreshPinsIfStale();
});
window.addEventListener('focus', refreshPinsIfStale);

function persistSessionPins() {
  if (!sessionPins.length) return;
  const account = getAccount();
  if (!account) return;
  for (const pin of sessionPins) {
    pin.authorId = account.id;
    pin.authorName = account.name;
    savePin(pin).catch(() => {});
  }
  sessionPins.length = 0;
  ui.toast('Your session pins are saved and now visible to others.');
}

// Canvas artwork uses Archivo; re-render once the webfont is ready.
if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(() => {
    if (!selectedId) {
      for (const item of billboards.itemsList()) billboards.drawSlot(item.slot);
    }
  });
}

// ---------------------------------------------------------------------------
// ui
// ---------------------------------------------------------------------------
let ui;
const handlers = {
  getBillboardItem: (id) => billboards.items.get(id),
  onZone: (id) => viewZone(id),
  onOverview: () => viewZone('overview'),
  onNight: (on) => { nightTarget = on ? 1 : 0; },
  onTour: (on) => setTour(on),
  onRotate: (on) => { rotateOn = on; },
  onLabels: (on) => { landmarks.labels.visible = on; },
  onReset: () => viewZone('overview', 1.6),
  onPreview: (data) => previewAd(data),
  onClaim: (slot, data) => claimSlot(slot, data),
  onShareCard: (slot) => shareBoard(slot),
  onClose: (slot) => closeSlot(slot),
  onClearClaims: () => clearClaims(),
  onConfirm: (opts) => askConfirm(opts),
};

ui = createUI({ zones: ZONES, slots: SLOTS, tiers: TIERS, handlers });

const pinUI = createPinUI({
  onPost: (pin) => postPin(pin),
  onShare: (pin) => sharePin(pin),
  onRequestPlacement: () => requestPinPlacement(),
  onCancelPlacement: () => {
    const wasKey = pinTarget === 'key';
    stopPinPlacement();
    pinTarget = 'message';
    if (wasKey && huntDraft) reopenHuntComposer();
  },
  onToast: (msg) => ui.toast(msg),
  onToggleHide: (pin) => togglePinHidden(pin),
  onDeleteSecret: (pin) => deleteSecret(pin),
  onStartHunt: (hunt) => startHunt(hunt),
  onShareWhatsApp: (pin) => shareHuntWhatsApp(pin),
  onDownloadHuntCard: (pin) => downloadHuntCard(pin),
});

const HOME_KEY = 'chennai-pixel-city-home-v1';
function loadHomeChoice() {
  try { return localStorage.getItem(HOME_KEY) || ''; } catch (e) { return ''; }
}
function saveHomeChoice(id) {
  try { localStorage.setItem(HOME_KEY, id); } catch (e) { /* ignore */ }
}
let pendingHomeId = null;
function chooseHome(id) {
  const account = getAccount();
  if (!account) {
    pendingHomeId = id;
    if (authUI) authUI.openSignup({ reason: 'home' });
    ui.toast('Sign in to choose your one virtual home.');
    return;
  }
  if (account.homeLocked && account.homeId && account.homeId !== id) {
    ui.toast('Your home is already set — one home per account.');
    return;
  }
  const previousId = landmarks.getActiveHome().id;
  if (!landmarks.setActiveHome(id)) return;
  saveHomeChoice(id);
  const h = landmarks.getActiveHome();
  myChennai.setHomeInfo({ label: h.name, flat: h.flat });
  myChennai.refresh();
  lookOutsideFlat();
  saveHome(id).then((res) => {
    if (res && res.ok) {
      ui.toast(`Home set: ${h.name} · ${h.flat}. One home per account.`);
      return;
    }
    if (res && res.reason === 'locked') {
      ui.toast('Your home is already set — one home per account.');
    } else if (res && res.ok === false) {
      ui.toast('Could not save your home. Try again.');
      landmarks.setActiveHome(previousId);
      myChennai.refresh();
    }
  });
  track('home_choose', { id });
}

const myChennai = createMyChennai({
  onLookOutside: () => lookOutsideFlat(),
  onToast: (msg) => ui.toast(msg),
  onNameChange: (name) => landmarks.setFlatName(name),
  onRewardsChange: (unlocked) => landmarks.setRewards(unlocked),
  onShareHome: (share) => shareHome(share),
  onGoToPin: () => goToMyPin(),
  getHomes: () => landmarks.getHomes(),
  getActiveHome: () => landmarks.getActiveHome().id,
  onChooseHome: (id) => chooseHome(id),
  onSignIn: () => { if (authUI) authUI.openSignup({ reason: 'home' }); },
  onCheckIn: () => {
    const account = getAccount();
    if (account) saveCheckinDay(account.id, todayKey());
  },
});
const savedHome = loadHomeChoice();
if (savedHome) landmarks.setActiveHome(savedHome);
{
  const h = landmarks.getActiveHome();
  myChennai.setHomeInfo({ label: h.name, flat: h.flat });
}
myChennai.refresh();
updateMyPinBtn();

// The board dashboard link in the profile only appears for accounts that have
// at least one reservation. The check uses the owner-only RPC, so non-owners
// never get the entry point (and the page itself is gated server-side anyway).
let dashboardCheckedFor = '';
function setBoardDashboardVisible(show) {
  for (const el of document.querySelectorAll('[data-board-dashboard]')) {
    el.hidden = !show;
  }
}

async function refreshBoardDashboardLink(force = false) {
  const account = getAccount();
  if (!account || !supabaseReady) {
    setBoardDashboardVisible(false);
    return;
  }
  if (!force && dashboardCheckedFor === account.id) return;
  dashboardCheckedFor = account.id;
  try {
    const { data, error } = await db.rpc('my_board_stats');
    if (error) throw error;
    setBoardDashboardVisible(Array.isArray(data) && data.some((row) => row && row.slot_id));
  } catch (e) {
    setBoardDashboardVisible(false);
    dashboardCheckedFor = '';
  }
}
refreshBoardDashboardLink();

let pendingPinId = null;
const authUI = createAuthUI({
  getPinCount: () => pinLayer.all().filter((p) => !p.hidden).length,
  onAuthChange: (signedIn) => {
    // Pins stay visible whether or not someone is signed in.
    pinsVisible = true;
    pinLayer.group.visible = true;
    pinLayer.setOthersVisible(true);
    if (signedIn) {
      persistSessionPins();
      refreshPins(true);
      syncAccountProgress(getAccount());
    }
    updateMyPinBtn();
    if (signedIn) refreshBoardDashboardLink();
    else setBoardDashboardVisible(false);
    myChennai.refresh();
    if (!signedIn) {
      stopPinPlacement();
      pinUI.closeComposer();
      pinUI.hideCard();
      pinUI.hideTooltip();
    }
  },
  onAfterSignup: (reason) => {
    if (reason === 'pin') startPinPlacement();
    if (reason === 'pin-link' && pendingPinId) {
      const id = pendingPinId;
      pendingPinId = null;
      openPin(id);
    }
    if (reason === 'home' && pendingHomeId) {
      const id = pendingHomeId;
      pendingHomeId = null;
      setTimeout(() => chooseHome(id), 300);
    }
  },
  onToast: (msg) => ui.toast(msg),
});

async function syncAccountProgress(account) {
  if (!account) return;
  const days = await fetchCheckinDays(account.id);
  if (days && days.length) adoptServerDays(days);
  myChennai.refresh();
}

initAuth().then((account) => {
  if (account) {
    if (account.homeId) {
      landmarks.setActiveHome(account.homeId);
      saveHomeChoice(account.homeId);
      const h = landmarks.getActiveHome();
      myChennai.setHomeInfo({ label: h.name, flat: h.flat });
    }
    syncAccountProgress(account);
  }
  myChennai.refresh();
});

// ---------------------------------------------------------------------------
// theme blending
// ---------------------------------------------------------------------------
let nightFactor = 0;
let nightTarget = 0;
let rotateOn = false;
let tourOn = false;
let tourTimer = 0;
let tourIndex = 0;
let tourPhase = 'travel';
const TOUR_TRAVEL = 1.6;
const TOUR_DWELL = 6;
let activeView = 'marina';

const dayC = {
  skyTop: new THREE.Color(THEME.day.skyTop),
  skyMid: new THREE.Color(THEME.day.skyMid),
  skyBottom: new THREE.Color(THEME.day.skyBottom),
  fog: new THREE.Color(THEME.day.fog),
  sun: new THREE.Color(THEME.day.sun),
  hemiSky: new THREE.Color(THEME.day.hemiSky),
  hemiGround: new THREE.Color(THEME.day.hemiGround),
  fill: new THREE.Color(THEME.day.fill),
};
const nightC = {
  skyTop: new THREE.Color(THEME.night.skyTop),
  skyMid: new THREE.Color(THEME.night.skyMid),
  skyBottom: new THREE.Color(THEME.night.skyBottom),
  fog: new THREE.Color(THEME.night.fog),
  sun: new THREE.Color(THEME.night.sun),
  hemiSky: new THREE.Color(THEME.night.hemiSky),
  hemiGround: new THREE.Color(THEME.night.hemiGround),
  fill: new THREE.Color(THEME.night.fill),
};
const daySunPos = new THREE.Vector3(...THEME.day.sunPos);
const nightSunPos = new THREE.Vector3(...THEME.night.sunPos);

function applyTheme(f) {
  skyUniforms.uTop.value.copy(dayC.skyTop).lerp(nightC.skyTop, f);
  skyUniforms.uMid.value.copy(dayC.skyMid).lerp(nightC.skyMid, f);
  skyUniforms.uBottom.value.copy(dayC.skyBottom).lerp(nightC.skyBottom, f);

  scene.fog.color.copy(dayC.fog).lerp(nightC.fog, f);
  scene.fog.near = lerp(THEME.day.fogNear, THEME.night.fogNear, f);
  scene.fog.far = lerp(THEME.day.fogFar, THEME.night.fogFar, f);
  scene.background.copy(scene.fog.color);

  sun.color.copy(dayC.sun).lerp(nightC.sun, f);
  sun.intensity = lerp(THEME.day.sunI, THEME.night.sunI, f);
  sun.position.lerpVectors(daySunPos, nightSunPos, f);
  if (shadowFrozen) renderer.shadowMap.needsUpdate = true;

  hemi.color.copy(dayC.hemiSky).lerp(nightC.hemiSky, f);
  hemi.groundColor.copy(dayC.hemiGround).lerp(nightC.hemiGround, f);
  hemi.intensity = lerp(THEME.day.hemiI, THEME.night.hemiI, f);

  fill.color.copy(dayC.fill).lerp(nightC.fill, f);
  fill.intensity = lerp(THEME.day.fillI, THEME.night.fillI, f);

  renderer.toneMappingExposure = lerp(THEME.day.exposure, THEME.night.exposure, f);
  starsMat.opacity = f * 0.9;

  city.setNight(f);
  landmarks.setNight(f);
  billboards.setNight(f);
  traffic.setNight(f);
  outer.setNight(f);
  document.body.classList.toggle('night', f > 0.55);
}

applyTheme(0);

// ---------------------------------------------------------------------------
// camera flights
// ---------------------------------------------------------------------------
const flight = {
  active: false,
  t: 0,
  dur: 1,
  fromPos: new THREE.Vector3(),
  toPos: new THREE.Vector3(),
  fromTarget: new THREE.Vector3(),
  toTarget: new THREE.Vector3(),
};

function flyTo(pos, target, dur = 1.0) {
  flight.fromPos.copy(camera.position);
  flight.fromTarget.copy(controls.target);
  flight.toPos.set(pos[0], pos[1], pos[2]);
  flight.toTarget.set(target[0], target[1], target[2]);
  flight.t = 0;
  flight.dur = dur;
  flight.active = true;
  controls.enabled = false;
}

// ---------------------------------------------------------------------------
// +/- zoom buttons (and + / - keys)
// ---------------------------------------------------------------------------
let zoomTarget = null;

const BASE_FOV = camera.fov;

function setFov(value) {
  camera.fov = value;
  camera.updateProjectionMatrix();
}

function resetFov() {
  setFov(BASE_FOV);
}

function zoomFov(factor, min, max) {
  setFov(clamp(camera.fov * factor, min, max));
}

function zoomBy(factor) {
  // First-person modes zoom the lens; the map zooms the orbit distance.
  if (walk.active) {
    zoomFov(factor, 28, 80);
    return;
  }
  if (roam.state.active) {
    zoomFov(factor, 26, 64);
    return;
  }
  if (concertActive) {
    zoomFov(factor, 26, 64);
    return;
  }
  const offset = camera.position.clone().sub(controls.target);
  const distance = offset.length();
  const base = zoomTarget != null ? zoomTarget : distance;
  zoomTarget = clamp(base * factor, controls.minDistance, controls.maxDistance);
}

const zoomInBtn = document.getElementById('btn-zoom-in');
const zoomOutBtn = document.getElementById('btn-zoom-out');
if (zoomInBtn) zoomInBtn.addEventListener('click', () => zoomBy(0.78));
if (zoomOutBtn) zoomOutBtn.addEventListener('click', () => zoomBy(1.28));
const zoomInFloat = document.getElementById('btn-zoom-in-float');
const zoomOutFloat = document.getElementById('btn-zoom-out-float');
if (zoomInFloat) zoomInFloat.addEventListener('click', () => zoomBy(0.78));
if (zoomOutFloat) zoomOutFloat.addEventListener('click', () => zoomBy(1.28));
const pinFloat = document.getElementById('btn-pin-float');
if (pinFloat) {
  pinFloat.addEventListener('click', () => {
    const dockPin = document.getElementById('btn-pin');
    if (dockPin) dockPin.click();
  });
}

controls.addEventListener('start', () => { zoomTarget = null; });

window.addEventListener('keydown', (e) => {
  if (e.key === 'Shift' && !walk.active) controls.mouseButtons.LEFT = THREE.MOUSE.PAN;
});
window.addEventListener('keyup', (e) => {
  if (e.key === 'Shift' && !walk.active) controls.mouseButtons.LEFT = THREE.MOUSE.ROTATE;
});

window.addEventListener('keydown', (e) => {
  const tag = e.target && e.target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  if (e.key === '+' || e.key === '=') {
    e.preventDefault();
    zoomBy(0.8);
  } else if (e.key === '-' || e.key === '_') {
    e.preventDefault();
    zoomBy(1.25);
  }
});

// Orbit-mode keyboard panning, mirroring walk mode: WASD / arrow keys move the
// city view left, right, up (forward) and down (back). Shift moves faster.
const panKeys = new Set();
const PAN_KEYS = ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift'];
window.addEventListener('keydown', (e) => {
  if (walk.active) return;
  const tag = e.target && e.target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  const k = e.key.toLowerCase();
  if (!PAN_KEYS.includes(k)) return;
  panKeys.add(k);
  if (k.startsWith('arrow')) e.preventDefault();
});
window.addEventListener('keyup', (e) => {
  panKeys.delete(e.key.toLowerCase());
});
window.addEventListener('blur', () => panKeys.clear());
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') panKeys.clear();
});

const panDir = new THREE.Vector3();
const panRight = new THREE.Vector3();
const panUp = new THREE.Vector3(0, 1, 0);
function updateOrbitPan(dt) {
  if (walk.active || tourOn || flight.active || !panKeys.size) return;
  const forward = (panKeys.has('w') ? 1 : 0) - (panKeys.has('s') ? 1 : 0);
  const side = (panKeys.has('d') ? 1 : 0) - (panKeys.has('a') ? 1 : 0);
  if (!forward && !side) return;

  camera.getWorldDirection(panDir);
  panDir.y = 0;
  if (panDir.lengthSq() < 0.0001) return;
  panDir.normalize();
  panRight.crossVectors(panDir, panUp).normalize();

  const distance = camera.position.distanceTo(controls.target);
  const speed = clamp(distance * 0.45, 20, 160) * (panKeys.has('shift') ? 1.8 : 1);
  const dx = (panRight.x * side + panDir.x * forward) * speed * dt;
  const dz = (panRight.z * side + panDir.z * forward) * speed * dt;
  const nextX = clamp(controls.target.x + dx, -540, 430);
  const nextZ = clamp(controls.target.z + dz, -460, 780);
  camera.position.x += nextX - controls.target.x;
  camera.position.z += nextZ - controls.target.z;
  controls.target.x = nextX;
  controls.target.z = nextZ;
}

// Arrow keys rotate the view around the target (look left/right/up/down),
// while WASD keeps moving the city beneath you.
const orbitLookSpherical = new THREE.Spherical();
const orbitLookOffset = new THREE.Vector3();
function updateOrbitLook(dt) {
  if (walk.active || tourOn || flight.active || !panKeys.size) return;
  const yawInput = (panKeys.has('arrowleft') ? 1 : 0) - (panKeys.has('arrowright') ? 1 : 0);
  const pitchInput = (panKeys.has('arrowup') ? 1 : 0) - (panKeys.has('arrowdown') ? 1 : 0);
  if (!yawInput && !pitchInput) return;

  orbitLookOffset.copy(camera.position).sub(controls.target);
  orbitLookSpherical.setFromVector3(orbitLookOffset);
  const speed = (panKeys.has('shift') ? 1.7 : 1) * 0.85 * dt;
  orbitLookSpherical.theta += yawInput * speed;
  orbitLookSpherical.phi += pitchInput * speed;
  orbitLookSpherical.phi = clamp(
    orbitLookSpherical.phi,
    controls.minPolarAngle,
    controls.maxPolarAngle,
  );
  orbitLookOffset.setFromSpherical(orbitLookSpherical);
  camera.position.copy(controls.target).add(orbitLookOffset);
}

// ---------------------------------------------------------------------------
// cinematic tour — every place in the city, one smooth camera move each
// ---------------------------------------------------------------------------
function viewZone(id, dur = 1.0) {
  if (walk.active) {
    ui.toast('Exit walk first to switch.', 3200, 'hint');
    return;
  }
  const preset = id === 'overview' ? OVERVIEW_CAMERA : ZONE_BY_ID[id] && ZONE_BY_ID[id].camera;
  if (!preset) return;
  (window.__log = window.__log || []).push({ fn: 'view', id, t: performance.now() });
  activeView = id;
  ui.setActiveZone(id);
  flyTo(preset.pos, preset.target, dur);
  if (window.__chennai) track('view_zone', { zone: id });
}

const TOUR_EXTRA_STOPS = {
  chepauk: { name: 'Chepauk Stadium', pos: [232, 118, -40], target: [115, 16, -150] },
  banyan: { name: 'Adyar Banyan', pos: [348, 74, 528], target: [250, 16, 430] },
  guindy: { name: 'Guindy Park', pos: [-172, 96, 258], target: [-292, 14, 188] },
  airport: { name: 'Chennai Airport', pos: [-430, 76, 876], target: [-520, 12, 796] },
};
const TOUR_ORDER = [
  'overview', 'central', 'chepauk', 'marina', 'mylapore', 'besant', 'omr',
  'banyan', 'zoo', 'race', 'wonderland', 'airport', 'kathipara', 'guindy',
  'tnagar', 'annasalai',
];

function tourStops() {
  const stops = [];
  for (const id of TOUR_ORDER) {
    if (id === 'overview') {
      stops.push({ id, name: 'Chennai', pos: OVERVIEW_CAMERA.pos, target: OVERVIEW_CAMERA.target });
    } else if (ZONE_BY_ID[id] && ZONE_BY_ID[id].camera) {
      const z = ZONE_BY_ID[id];
      stops.push({ id, name: z.name, pos: z.camera.pos, target: z.camera.target });
    } else if (TOUR_EXTRA_STOPS[id]) {
      stops.push({ id, ...TOUR_EXTRA_STOPS[id] });
    }
  }
  return stops;
}
const TOUR_STOPS = tourStops();

const tourCaption = document.getElementById('tour-caption');
const tourNameEl = document.getElementById('tour-name');
const tourCountEl = document.getElementById('tour-count');

function showTourCaption(i) {
  const stop = TOUR_STOPS[i];
  if (!stop) return;
  if (tourNameEl) tourNameEl.textContent = stop.name;
  if (tourCountEl) tourCountEl.textContent = `${i + 1} / ${TOUR_STOPS.length}`;
  if (tourCaption) {
    tourCaption.hidden = false;
    tourCaption.classList.remove('show');
    void tourCaption.offsetWidth;
    tourCaption.classList.add('show');
  }
}

function applyTourStop(i) {
  const stop = TOUR_STOPS[i];
  if (!stop) return;
  activeView = stop.id;
  if (ui) ui.setActiveZone(stop.id);
  showTourCaption(i);
  flyTo(stop.pos, stop.target, TOUR_TRAVEL);
}

function orbitTour(dt) {
  const target = controls.target;
  const off = camera.position.clone().sub(target);
  const ang = Math.min(dt, 0.1) * 0.22;
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  const ox = off.x * c - off.z * s;
  const oz = off.x * s + off.z * c;
  off.x = ox;
  off.z = oz;
  camera.position.copy(target).add(off);
  camera.lookAt(target);
}

function setTour(on) {
  if (on === tourOn) {
    if (!on && tourCaption) tourCaption.hidden = true;
    return;
  }
  tourOn = on;
  if (on) {
    if (walk.active) exitWalk();
    if (myChennai) myChennai.closePanel();
    if (pinUI) {
      pinUI.closeComposer();
      pinUI.hideCard();
      pinUI.hideTooltip();
    }
    if (ui) ui.hideTooltip();
    tourIndex = 0;
    tourPhase = 'travel';
    tourTimer = 0;
    applyTourStop(0);
  } else {
    tourPhase = 'travel';
    if (tourCaption) {
      tourCaption.hidden = true;
      tourCaption.classList.remove('show');
    }
    if (!walk.active) {
      controls.enabled = true;
      controls.update();
    }
  }
}

// ---------------------------------------------------------------------------
// walk mode — first-person stroll through the streets
// ---------------------------------------------------------------------------
const WALK_EYE = 2.6;
const WALK_KEY = 'chennai-last-walk-v1';
const walkHud = document.getElementById('walk-hud');
const walkCompass = document.getElementById('walk-compass');
const compassNeedle = document.getElementById('compass-needle');
const compassRoadNeedle = document.getElementById('compass-road-needle');
const compassStatus = document.getElementById('compass-status');
const compassRoad = document.getElementById('compass-road');
const compassAlign = document.getElementById('compass-align');
const walkStick = document.getElementById('walk-stick');
const walkStickKnob = document.getElementById('walk-stick-knob');
const walkCrosshair = document.getElementById('walk-crosshair');
const walkBtn = document.getElementById('btn-walk');
const walkExitBtn = document.getElementById('walk-exit');
const walkFab = document.getElementById('walk-fab');

const walk = {
  active: false,
  pos: new THREE.Vector3(),
  yaw: 0,
  pitch: 0,
  yawTarget: 0,
  pitchTarget: 0,
  keys: new Set(),
  joy: { x: 0, y: 0 },
  dragging: false,
  lastX: 0,
  lastY: 0,
  moved: 0,
  bob: 0,
  saved: null,
  labelsWereVisible: true,
  dir: new THREE.Vector3(),
};

function clampWalkSpot(x, z) {
  const nz = clamp(z, -428, 760);
  const nx = clamp(x, -560, shoreX(nz) - 4);
  return { x: nx, z: nz };
}

function safeWalkSpot(x, z) {
  let spot = clampWalkSpot(x, z);
  for (let pass = 0; pass < 3; pass++) {
    let moved = false;
    for (const road of ROADS) {
      const clear = road.width / 2 + 3.5;
      if (polylineDist(spot.x, spot.z, road.points) >= clear) continue;
      let best = Infinity;
      let bp = null;
      let bdx = 0;
      let bdz = 0;
      const pts = road.points;
      for (let i = 0; i < pts.length - 1; i++) {
        const ax = pts[i][0];
        const az = pts[i][1];
        const bx = pts[i + 1][0];
        const bz = pts[i + 1][1];
        const dx = bx - ax;
        const dz = bz - az;
        const len = Math.hypot(dx, dz) || 1;
        let t = ((spot.x - ax) * dx + (spot.z - az) * dz) / (len * len);
        t = Math.max(0, Math.min(1, t));
        const px = ax + dx * t;
        const pz = az + dz * t;
        const d = Math.hypot(spot.x - px, spot.z - pz);
        if (d < best) {
          best = d;
          bp = { x: px, z: pz };
          bdx = dx / len;
          bdz = dz / len;
        }
      }
      if (!bp) continue;
      const side = ((spot.x - bp.x) * bdz - (spot.z - bp.z) * bdx) >= 0 ? 1 : -1;
      const next = clampWalkSpot(
        bp.x + bdz * side * clear,
        bp.z - bdx * side * clear,
      );
      spot = next;
      moved = true;
    }
    if (!moved) break;
  }
  return spot;
}

function nearestRoadInfo(x, z) {
  let best = Infinity;
  let road = null;
  let bdx = 0;
  let bdz = 0;
  for (const r of ROADS) {
    const pts = r.points;
    for (let i = 0; i < pts.length - 1; i++) {
      const ax = pts[i][0];
      const az = pts[i][1];
      const bx = pts[i + 1][0];
      const bz = pts[i + 1][1];
      const dx = bx - ax;
      const dz = bz - az;
      const len = Math.hypot(dx, dz) || 1;
      let t = ((x - ax) * dx + (z - az) * dz) / (len * len);
      t = Math.max(0, Math.min(1, t));
      const px = ax + dx * t;
      const pz = az + dz * t;
      const d = Math.hypot(x - px, z - pz);
      if (d < best) {
        best = d;
        road = r;
        bdx = dx / len;
        bdz = dz / len;
      }
    }
  }
  if (!road || best > 42) return null;
  const norm = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const a = Math.atan2(-bdx, -bdz);
  const b = norm(a + Math.PI);
  const yaw = Math.abs(norm(a - walk.yaw)) <= Math.abs(norm(b - walk.yaw)) ? a : b;
  return { yaw, name: road.name, dist: best };
}

function updateWalkCompass() {
  if (!walkCompass || !compassNeedle) return;
  const road = nearestRoadInfo(walk.pos.x, walk.pos.z);
  const deg = (rad) => (rad * 180) / Math.PI;
  compassNeedle.style.transform = `rotate(${-deg(walk.yaw)}deg)`;
  if (!road) {
    if (compassRoadNeedle) compassRoadNeedle.style.display = 'none';
    if (compassStatus) compassStatus.textContent = 'Off-road';
    if (compassRoad) compassRoad.textContent = 'No road nearby';
    if (compassAlign) compassAlign.disabled = true;
    return;
  }
  const delta = Math.atan2(Math.sin(road.yaw - walk.yaw), Math.cos(road.yaw - walk.yaw));
  const degrees = Math.round(Math.abs(deg(delta)));
  if (compassRoadNeedle) {
    compassRoadNeedle.style.display = '';
    compassRoadNeedle.style.transform = `rotate(${-deg(road.yaw)}deg)`;
  }
  if (compassStatus) {
    compassStatus.textContent = Math.abs(delta) < 0.12
      ? 'In line'
      : `${delta > 0 ? 'Turn left' : 'Turn right'} ${degrees}°`;
  }
  if (compassRoad) compassRoad.textContent = road.name;
  if (compassAlign) compassAlign.disabled = false;
}

if (compassAlign) {
  compassAlign.addEventListener('click', () => {
    const road = nearestRoadInfo(walk.pos.x, walk.pos.z);
    if (!road) return;
    walk.yawTarget = road.yaw;
    if (ui) ui.toast(`Straightened to ${road.name}.`);
  });
}

function saveWalkState(x, z, yaw, pitch) {
  try {
    localStorage.setItem(WALK_KEY, JSON.stringify({ x, z, yaw, pitch, savedAt: Date.now() }));
  } catch (e) { /* ignore */ }
}

function setWalkButton(on) {
  if (!walkBtn) return;
  walkBtn.classList.toggle('active', on);
  const label = walkBtn.querySelector('span');
  if (label) label.textContent = on ? 'Exit walk' : 'Walk';
}

function enterWalk() {
  if (walk.active) return;
  if (concertActive) exitConcert();
  else closeStageUi();
  // Leaving the car? Step out exactly where the vehicle stopped.
  let fromCar = null;
  if (roam.state.active) {
    fromCar = { x: roam.state.x, z: roam.state.z };
    roam.exit();
  }
  stopPinPlacement();
  pinUI.closeComposer();
  pinUI.hideCard();
  pinUI.hideTooltip();
  if (ui) {
    ui.hideSlot();
    ui.hideTooltip();
  }
  if (myChennai) myChennai.closePanel();
  if (flatTooltip) flatTooltip.hidden = true;
  setTour(false);
  rotateOn = false;
  flight.active = false;

  walk.saved = {
    pos: camera.position.clone(),
    target: controls.target.clone(),
    fov: camera.fov,
    rotateOn,
  };
  zoomTarget = null;
  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);
  // Always start where the viewer currently is — never resume an old walk.
  walk.yaw = Math.atan2(-dir.x, -dir.z);
  walk.pitch = 0;
  let startSpot = fromCar
    ? safeWalkSpot(fromCar.x, fromCar.z)
    : safeWalkSpot(controls.target.x, controls.target.z);
  if (!fromCar) {
    const approach = huntApproachSpot(startSpot.x, startSpot.z);
    if (approach) startSpot = approach;
  }
  walk.pos.set(startSpot.x, 0, startSpot.z);
  walk.yawTarget = walk.yaw;
  walk.pitchTarget = walk.pitch;
  const spot = { x: walk.pos.x, z: walk.pos.z };
  walk.keys.clear();
  walk.joy.x = 0;
  walk.joy.y = 0;
  walk.bob = 0;
  walk.dragging = false;

  walk.labelsWereVisible = landmarks.labels.visible;
  landmarks.labels.visible = false;

  walk.active = true;
  controls.enabled = false;
  controls.autoRotate = false;
  camera.fov = 62;
  camera.updateProjectionMatrix();
  camera.rotation.order = 'YXZ';

  document.body.classList.add('walking');
  if (walkHud) walkHud.hidden = false;
  if (walkFab) {
    walkFab.hidden = false;
    walkFab.setAttribute('aria-expanded', 'false');
  }
  if (walkHud) walkHud.classList.remove('open');
  if (walkCompass) walkCompass.hidden = false;
  if (walkCrosshair) walkCrosshair.hidden = false;
  if (walkStick) {
    walkStick.hidden = !isCoarsePointer();
    walkStick.classList.remove('active');
  }
  if (walkStickKnob) walkStickKnob.style.transform = '';
  setWalkButton(true);
  updateWalkCamera();
  updateWalkCompass();
  track('walk_start', { x: Math.round(spot.x), z: Math.round(spot.z), resumed: false });
}

function exitWalk() {
  if (!walk.active) return;
  walk.active = false;
  walk.keys.clear();
  walk.joy.x = 0;
  walk.joy.y = 0;
  walk.dragging = false;
  walkStickPointer = null;
  // Hand the camera back at its normal field of view.
  resetFov();
  document.body.classList.remove('walking');
  if (walkHud) walkHud.hidden = true;
  if (walkHud) walkHud.classList.remove('open');
  if (walkFab) {
    walkFab.hidden = true;
    walkFab.setAttribute('aria-expanded', 'false');
  }
  if (walkCompass) walkCompass.hidden = true;
  if (walkCrosshair) walkCrosshair.hidden = true;
  if (walkStick) {
    walkStick.hidden = true;
    walkStick.classList.remove('active');
  }
  if (walkStickKnob) walkStickKnob.style.transform = '';
  setWalkButton(false);

  billboards.setWalkFocus(null);
  landmarks.labels.visible = walk.labelsWereVisible;
  const endX = walk.pos.x;
  const endZ = walk.pos.z;
  saveWalkState(endX, endZ, walk.yaw, walk.pitch);
  const backX = endX + Math.sin(walk.yaw) * 95;
  const backZ = endZ + Math.cos(walk.yaw) * 95;
  const camSpot = clampWalkSpot(backX, backZ);
  camera.fov = (walk.saved && walk.saved.fov) || 42;
  camera.updateProjectionMatrix();
  camera.rotation.order = 'XYZ';
  controls.target.set(endX, 0, endZ);
  rotateOn = !!(walk.saved && walk.saved.rotateOn);
  walk.saved = null;
  zoomTarget = null;
  flyTo([camSpot.x, 55, camSpot.z], [endX, 0, endZ], 0.6);
  track('walk_end', { x: Math.round(endX), z: Math.round(endZ) });
  if (ui) ui.toast('Back to the skyline.');
}

function updateWalkCamera() {
  camera.position.set(walk.pos.x, WALK_EYE, walk.pos.z);
  camera.rotation.order = 'YXZ';
  camera.rotation.set(walk.pitch, walk.yaw, 0);
  walk.dir.set(
    -Math.sin(walk.yaw) * Math.cos(walk.pitch),
    Math.sin(walk.pitch),
    -Math.cos(walk.yaw) * Math.cos(walk.pitch),
  );
  billboards.setWalkFocus(camera.position, walk.dir);
}

function updateWalk(dt) {
  const turnInput = (walk.keys.has('e') || walk.keys.has('arrowright') ? 1 : 0)
    - (walk.keys.has('q') || walk.keys.has('arrowleft') ? 1 : 0);
  if (turnInput) walk.yawTarget += turnInput * dt * 1.9;
  const lookEase = 1 - Math.exp(-dt * 14);
  const yawDelta = Math.atan2(
    Math.sin(walk.yawTarget - walk.yaw),
    Math.cos(walk.yawTarget - walk.yaw),
  );
  walk.yaw += yawDelta * lookEase;
  walk.pitch += (walk.pitchTarget - walk.pitch) * lookEase;
  let fwd = 0;
  let strafe = 0;
  if (walk.keys.has('w') || walk.keys.has('arrowup')) fwd += 1;
  if (walk.keys.has('s') || walk.keys.has('arrowdown')) fwd -= 1;
  if (walk.keys.has('d')) strafe += 1;
  if (walk.keys.has('a')) strafe -= 1;
  fwd += walk.joy.y;
  strafe += walk.joy.x;
  const mag = Math.hypot(fwd, strafe);
  if (mag > 1) {
    fwd /= mag;
    strafe /= mag;
  }
  const moving = mag > 0.02;
  const speed = walk.keys.has('shift') ? 34 : 18;
  if (moving) {
    const fx = -Math.sin(walk.yaw);
    const fz = -Math.cos(walk.yaw);
    const rx = Math.cos(walk.yaw);
    const rz = -Math.sin(walk.yaw);
    const spot = clampWalkSpot(
      walk.pos.x + (fx * fwd + rx * strafe) * speed * dt,
      walk.pos.z + (fz * fwd + rz * strafe) * speed * dt,
    );
    walk.pos.x = spot.x;
    walk.pos.z = spot.z;
    walk.bob += dt * 9;
  } else {
    walk.bob += dt * 2.5;
  }
  const bob = moving ? Math.sin(walk.bob) * 0.055 : 0;
  camera.position.set(walk.pos.x, WALK_EYE + bob, walk.pos.z);
  camera.rotation.order = 'YXZ';
  camera.rotation.set(walk.pitch, walk.yaw, 0);
  walk.dir.set(
    -Math.sin(walk.yaw) * Math.cos(walk.pitch),
    Math.sin(walk.pitch),
    -Math.cos(walk.yaw) * Math.cos(walk.pitch),
  );
  billboards.setWalkFocus(camera.position, walk.dir);
  updateWalkCompass();
}

if (walkBtn) walkBtn.addEventListener('click', () => (walk.active ? exitWalk() : enterWalk()));
if (walkExitBtn) walkExitBtn.addEventListener('click', () => exitWalk());

window.addEventListener('keydown', (e) => {
  if (!walk.active) return;
  const tag = e.target && e.target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  const k = e.key.toLowerCase();
  if (k === 'escape') {
    e.preventDefault();
    exitWalk();
    return;
  }
  if (['w', 'a', 's', 'd', 'q', 'e', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift'].includes(k)) {
    walk.keys.add(k);
    if (k.startsWith('arrow')) e.preventDefault();
  }
});

window.addEventListener('keyup', (e) => {
  if (!walk.active) return;
  walk.keys.delete(e.key.toLowerCase());
});

let walkStickPointer = null;
function setWalkStick(e) {
  if (!walkStick || !walkStickKnob) return;
  const r = walkStick.getBoundingClientRect();
  const cx = r.left + r.width / 2;
  const cy = r.top + r.height / 2;
  let dx = (e.clientX - cx) / (r.width / 2);
  let dy = (e.clientY - cy) / (r.height / 2);
  const len = Math.hypot(dx, dy);
  if (len > 1) {
    dx /= len;
    dy /= len;
  }
  walk.joy.x = dx;
  walk.joy.y = -dy;
  walkStickKnob.style.transform = `translate(${dx * 32}px, ${dy * 32}px)`;
}

if (walkStick) {
  walkStick.addEventListener('pointerdown', (e) => {
    if (!walk.active) return;
    walkStickPointer = e.pointerId;
    walkStick.setPointerCapture(e.pointerId);
    walkStick.classList.add('active');
    setWalkStick(e);
    e.preventDefault();
  });
  walkStick.addEventListener('pointermove', (e) => {
    if (walkStickPointer !== e.pointerId) return;
    setWalkStick(e);
  });
  const endStick = (e) => {
    if (walkStickPointer !== e.pointerId) return;
    walkStickPointer = null;
    walk.joy.x = 0;
    walk.joy.y = 0;
    walkStick.classList.remove('active');
    if (walkStickKnob) walkStickKnob.style.transform = '';
  };
  walkStick.addEventListener('pointerup', endStick);
  walkStick.addEventListener('pointercancel', endStick);
}

// ---------------------------------------------------------------------------
// proximity visit check-ins
// ---------------------------------------------------------------------------
const visitPrompt = document.getElementById('visit-prompt');
const visitIcon = document.getElementById('visit-icon');
const visitName = document.getElementById('visit-name');
const visitShareBtn = document.getElementById('visit-share');
const visitCloseBtn = document.getElementById('visit-close');
const visitModal = document.getElementById('visit-modal');
const visitModalClose = document.getElementById('visit-modal-close');
const visitPreview = document.getElementById('visit-preview');
const visitTitle = document.getElementById('visit-title');
const visitLine = document.getElementById('visit-line');
const visitDownload = document.getElementById('visit-download');
const visitNative = document.getElementById('visit-native');
const VISITED_KEY = 'chennai-visited-places-v1';
const VISIT_SEEN_KEY = 'chennai-visit-seen-v1';

let seenVisits;
try {
  seenVisits = new Set(JSON.parse(sessionStorage.getItem(VISIT_SEEN_KEY) || '[]'));
} catch (e) {
  seenVisits = new Set();
}
let promptSpot = null;
let dismissedVisit = null;
let currentVisitSpot = null;

function markVisitSeen(id) {
  seenVisits.add(id);
  try {
    sessionStorage.setItem(VISIT_SEEN_KEY, JSON.stringify([...seenVisits]));
  } catch (e) { /* ignore */ }
}

function visitBlocked() {
  return !!document.querySelector(
    '.pin-modal:not([hidden]), .pin-card:not([hidden]), .auth-modal:not([hidden]), '
    + '.mc-modal:not([hidden]), .flat-modal:not([hidden]), .visit-modal:not([hidden]), .modal:not([hidden])',
  ) || document.body.classList.contains('pin-placing');
}

function hideVisitPrompt() {
  if (visitPrompt) visitPrompt.hidden = true;
  promptSpot = null;
}

function updateVisitPrompt() {
  if (!visitPrompt) return;
  if (nearestExperience()) {
    hideVisitPrompt();
    return;
  }
  const focus = walk.active ? camera.position : controls.target;
  const spot = nearestVisit(focus.x, focus.z);
  if (!spot) {
    dismissedVisit = null;
    hideVisitPrompt();
    return;
  }
  if (seenVisits.has(spot.id) || dismissedVisit === spot.id || visitBlocked()) {
    hideVisitPrompt();
    return;
  }
  if (!promptSpot || promptSpot.id !== spot.id) {
    promptSpot = spot;
    markVisitSeen(spot.id);
    if (visitIcon) visitIcon.textContent = spot.icon;
    if (visitName) visitName.textContent = spot.name;
    visitPrompt.hidden = false;
  }
}

function markVisited(id) {
  try {
    const raw = JSON.parse(localStorage.getItem(VISITED_KEY) || '[]');
    const list = Array.isArray(raw) ? raw : [];
    if (!list.includes(id)) {
      list.push(id);
      localStorage.setItem(VISITED_KEY, JSON.stringify(list));
    }
  } catch (e) { /* ignore */ }
}

function openVisitModal(spot, opts = {}) {
  if (!spot || !visitModal) return;
  currentVisitSpot = spot;
  markVisited(spot.id);
  const canvas = makeVisitCard(spot, getAccount());
  if (visitPreview) visitPreview.src = canvas.toDataURL('image/png');
  if (visitTitle) visitTitle.textContent = spot.name;
  if (visitLine) visitLine.textContent = spot.line;
  visitModal.hidden = false;
  if (visitPrompt) visitPrompt.hidden = true;
}

function closeVisitModal() {
  if (!visitModal) return;
  visitModal.hidden = true;
  if (currentVisitSpot) dismissedVisit = currentVisitSpot.id;
  currentVisitSpot = null;
}

function downloadVisitCard() {
  if (!visitPreview?.src) return;
  const a = document.createElement('a');
  a.href = visitPreview.src;
  a.download = `${currentVisitSpot?.id || 'chennai'}-visit.png`;
  a.click();
}

function visitLink(spot) {
  const url = new URL(SHARE_CITY_URL);
  url.searchParams.set('visit', spot.id);
  return url.toString();
}

async function copyVisitLink() {
  if (!currentVisitSpot) return;
  const link = visitLink(currentVisitSpot);
  const text = `${visitCaption(currentVisitSpot, getAccount())}\n${link}`;
  try {
    await navigator.clipboard.writeText(text);
    if (ui) ui.toast('Visit link copied — it opens this virtual place.');
  } catch (e) {
    window.prompt('Copy this virtual visit link', text);
  }
}

if (visitShareBtn) {
  visitShareBtn.addEventListener('click', () => {
    if (promptSpot) openVisitModal(promptSpot);
  });
}
if (visitCloseBtn) {
  visitCloseBtn.addEventListener('click', () => {
    if (promptSpot) dismissedVisit = promptSpot.id;
    hideVisitPrompt();
  });
}
if (visitModalClose) visitModalClose.addEventListener('click', closeVisitModal);
if (visitModal) {
  visitModal.addEventListener('click', (e) => {
    if (e.target === visitModal) closeVisitModal();
  });
}
if (visitDownload) visitDownload.addEventListener('click', downloadVisitCard);
if (visitNative) visitNative.addEventListener('click', copyVisitLink);
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && visitModal && !visitModal.hidden) closeVisitModal();
});

// ---------------------------------------------------------------------------
// nearby experiences — Wonderland and the circuit only open when you arrive
// ---------------------------------------------------------------------------
const EXPERIENCES = {
  wonderland: {
    id: 'wonderland', name: 'Wonderland', icon: '🎡', page: './wonderland.html',
    x: -430, z: 520, radius: 95, copy: 'You’re here. Play games?', action: 'Enter',
  },
  circuit: {
    id: 'circuit', name: 'Chennai Circuit', icon: '🏁', page: './race.html',
    x: -120, z: 720, radius: 135, copy: 'You’re here. Get in to race?', action: 'Get in',
  },
};
const experiencePrompt = document.getElementById('experience-prompt');
const experienceIcon = document.getElementById('experience-icon');
const experienceName = document.getElementById('experience-name');
const experienceCopy = document.getElementById('experience-copy');
const experienceEnter = document.getElementById('experience-enter');
const experienceClose = document.getElementById('experience-close');
let experienceSpot = null;
let dismissedExperience = null;

function focusPoint() {
  return walk.active ? camera.position : controls.target;
}

function nearestExperience() {
  const p = focusPoint();
  let best = null;
  let bestD = Infinity;
  for (const spot of Object.values(EXPERIENCES)) {
    const d = Math.hypot(p.x - spot.x, p.z - spot.z);
    if (d <= spot.radius && d < bestD) {
      best = spot;
      bestD = d;
    }
  }
  return best;
}

function nearExperience(id) {
  const spot = EXPERIENCES[id];
  if (!spot) return false;
  const p = focusPoint();
  return Math.hypot(p.x - spot.x, p.z - spot.z) <= spot.radius;
}

function hideExperiencePrompt() {
  if (experiencePrompt) experiencePrompt.hidden = true;
  experienceSpot = null;
}

function updateExperiencePrompt() {
  if (!experiencePrompt) return;
  if (concertActive) {
    hideExperiencePrompt();
    hideVisitPrompt();
    return;
  }
  const spot = nearestExperience();
  if (!spot) {
    dismissedExperience = null;
    hideExperiencePrompt();
    return;
  }
  if (dismissedExperience === spot.id || visitBlocked()) {
    hideExperiencePrompt();
    return;
  }
  if (!experienceSpot || experienceSpot.id !== spot.id) {
    experienceSpot = spot;
    if (experienceIcon) experienceIcon.textContent = spot.icon;
    if (experienceName) experienceName.textContent = spot.name;
    if (experienceCopy) experienceCopy.textContent = spot.copy;
    if (experienceEnter) experienceEnter.textContent = spot.action;
    experiencePrompt.hidden = false;
    hideVisitPrompt();
  }
}

if (experienceEnter) {
  experienceEnter.addEventListener('click', () => {
    if (experienceSpot) window.location.href = experienceSpot.page;
  });
}
if (experienceClose) {
  experienceClose.addEventListener('click', () => {
    if (experienceSpot) dismissedExperience = experienceSpot.id;
    hideExperiencePrompt();
  });
}

const wonderlandDock = document.getElementById('btn-wonderland');
if (wonderlandDock) wonderlandDock.addEventListener('click', () => viewZone('wonderland'));
const raceDock = document.getElementById('btn-race');
if (raceDock) raceDock.addEventListener('click', () => viewZone('race'));
const concertDock = document.getElementById('btn-concert');
if (concertDock) concertDock.addEventListener('click', () => viewConcert());
const shopsDock = document.getElementById('btn-shops');
if (shopsDock) {
  shopsDock.addEventListener('click', () => {
    activeView = 'overview';
    ui.setActiveZone('overview');
    flyTo([0, 92, 632], [0, 6, 500], 1.3);
    ui.toast('Virtual Bazaar - tap the market to open a shop.', 6000);
    track('view_bazaar');
  });
}

// While walking, scene-switch buttons look broken because the camera is
// locked first-person. Tell people to exit instead of failing silently.
const dockEl = document.getElementById('dock');
if (dockEl) {
  dockEl.addEventListener('click', (e) => {
    if (!walk.active) return;
    const btn = e.target.closest('.dock-btn');
    if (!btn || btn.id === 'btn-walk') return;
    e.preventDefault();
    e.stopPropagation();
    ui.toast('Exit walk first to switch.', 3200, 'hint');
  }, true);
}

const concertLiveEl = document.getElementById('concert-live');
const concertScreenEl = document.getElementById('concert-screen');
const concertSoundEl = document.getElementById('concert-sound');
// When a visitor asks us to post a video, put its URL here. It then becomes the
// public default on the stage; visitors with their own preview link keep theirs.
const STAGE_DEFAULT = '';
const STAGE_STORE = 'chennai-stage-preview';
const STAGE_CAMERA = [[-300, 13, 590], [-300, 9, 638]];
// Shared invites land a little further back so the hall and the screen are both
// visible, instead of dropping the visitor right on top of the stage.
const STAGE_INVITE_CAMERA = [[-300, 34, 512], [-300, 11, 640]];
let concertActive = false;
let concertPrevControls = true;
let concertPlayer = null;
let concertMuted = true;
let ytApiPromise = null;
// A shared "watch with me" link loads straight into the stage. It wins over the
// visitor's own saved preview for this visit, and never gets written to storage.
let sharedStage = '';
let inviteEntry = false;

function activeStageSource() {
  return sharedStage || stagePreview || STAGE_DEFAULT;
}

function readStoredPreview() {
  try {
    const raw = localStorage.getItem(STAGE_STORE) || '';
    return raw.slice(0, 500);
  } catch (e) {
    return '';
  }
}

let stagePreview = readStoredPreview();

// The stage never streams media from our own origin: that would spend GitHub
// Pages / Cloudflare bandwidth on someone else's video. YouTube is served by
// YouTube, and direct files must come from the visitor's own host.
const STAGE_SELF_HOSTS = [
  'chennaiverse.in',
  'www.chennaiverse.in',
  'sam-ds.github.io',
];

function isStageSelfHost(url) {
  const host = String(url.hostname || '').toLowerCase();
  if (!host) return false;
  if (STAGE_SELF_HOSTS.includes(host)) return true;
  return host.endsWith('.chennaiverse.in');
}

function looksLikeSelfHostedFile(raw) {
  let url;
  try {
    url = new URL(String(raw || '').trim());
  } catch (e) {
    return false;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return false;
  if (!/\.(mp4|webm|m4v)$/i.test(url.pathname)) return false;
  return isStageSelfHost(url);
}

function parseStageUrl(raw) {
  const text = String(raw || '').trim();
  if (!text) return null;
  let url;
  try {
    url = new URL(text);
  } catch (e) {
    return null;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
  const yt = text.match(
    /(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/i,
  );
  if (yt) return { kind: 'yt', id: yt[1] };
  // Direct files are "bring your own": mp4/webm/m4v only. Ogg containers are
  // rejected because iOS cannot play them and they are a common piracy carrier.
  if (/\.(mp4|webm|m4v)$/i.test(url.pathname)) {
    if (isStageSelfHost(url)) return null;
    return { kind: 'video', url: url.href };
  }
  return null;
}

function loadYouTubeApi() {
  if (window.YT && window.YT.Player) return Promise.resolve();
  if (ytApiPromise) return ytApiPromise;
  ytApiPromise = new Promise((resolve, reject) => {
    window.onYouTubeIframeAPIReady = () => resolve();
    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    script.onerror = () => reject(new Error('YouTube API failed'));
    document.head.appendChild(script);
    setTimeout(() => reject(new Error('YouTube API timeout')), 9000);
  });
  return ytApiPromise;
}

function setConcertMuted(muted) {
  concertMuted = muted;
  if (concertPlayer) {
    try {
      if (muted) concertPlayer.mute();
      else concertPlayer.unMute();
    } catch (e) { /* player not ready */ }
  }
  const video = concertScreenEl && concertScreenEl.querySelector('video');
  if (video) video.muted = muted;
  if (concertSoundEl) {
    concertSoundEl.textContent = muted ? 'Sound on' : 'Sound off';
    concertSoundEl.setAttribute('aria-label', muted ? 'Turn sound on' : 'Turn sound off');
  }
}

function clearStageMedia() {
  if (concertPlayer) {
    try { concertPlayer.destroy(); } catch (e) { /* already gone */ }
    concertPlayer = null;
  }
  if (concertScreenEl) concertScreenEl.innerHTML = '';
}

function mountStageMedia() {
  if (!concertScreenEl) return;
  hideStageError();
  clearStageMedia();
  const source = activeStageSource();
  const parsed = parseStageUrl(source);
  updateStageYoutubeLink(parsed);
  if (!parsed || !concertActive) {
    if (concertSoundEl) concertSoundEl.hidden = true;
    return;
  }
  if (concertSoundEl) concertSoundEl.hidden = parsed.kind === 'embed';
  if (parsed.kind === 'yt') {
    const host = document.createElement('div');
    host.id = 'concert-player';
    concertScreenEl.append(host);
    const wanted = activeStageSource();
    loadYouTubeApi()
      .then(() => {
        if (!concertActive || activeStageSource() !== wanted) return;
        concertPlayer = new window.YT.Player('concert-player', {
          videoId: parsed.id,
          playerVars: {
            autoplay: 1, mute: 1, playsinline: 1, rel: 0,
            modestbranding: 1, iv_load_policy: 3,
            origin: window.location.origin,
            enablejsapi: 1,
          },
          events: {
            onReady: (e) => {
              e.target.mute();
              e.target.playVideo();
              setConcertMuted(true);
              if (inviteEntry) return;
              setTimeout(() => { if (concertActive) setConcertMuted(false); }, 1400);
            },
            onStateChange: (e) => {
              if (e.data === 1 && concertMuted && !inviteEntry) setConcertMuted(false);
            },
            onError: (e) => showStageError(e.data, parsed),
          },
        });
      })
      .catch(() => {
        if (!concertScreenEl) return;
        const frame = document.createElement('iframe');
        frame.src = `https://www.youtube-nocookie.com/embed/${parsed.id}?autoplay=1&mute=1&playsinline=1&rel=0&modestbranding=1&iv_load_policy=3`;
        frame.title = 'Stage preview';
        frame.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
        frame.referrerPolicy = 'strict-origin-when-cross-origin';
        frame.allowFullscreen = true;
        concertScreenEl.append(frame);
      });
    return;
  }
  if (parsed.kind === 'video') {
    const video = document.createElement('video');
    video.src = parsed.url;
    video.controls = true;
    video.autoplay = true;
    video.muted = true;
    video.playsInline = true;
    video.preload = 'metadata';
    concertScreenEl.append(video);
    setConcertMuted(true);
    video.addEventListener('error', () => {
      showStageError('file', parsed);
    });
    video.addEventListener('canplay', () => {
      if (inviteEntry) return;
      video.muted = false;
      video.play().catch(() => {});
      setConcertMuted(false);
    }, { once: true });
    return;
  }
  const frame = document.createElement('iframe');
  frame.src = parsed.url;
  frame.title = 'Stage preview';
  frame.allow = 'autoplay; encrypted-media; picture-in-picture';
  frame.referrerPolicy = 'strict-origin-when-cross-origin';
  frame.allowFullscreen = true;
  concertScreenEl.append(frame);
}

function viewConcert() {
  if (walk.active) {
    ui.toast('Exit walk first to switch.', 3200, 'hint');
    return;
  }
  if (!concertActive) {
    enterConcert();
    return;
  }
  // Already at the stage: re-frame it and bring the preview panel back.
  flyTo(STAGE_CAMERA[0], STAGE_CAMERA[1], 0.8);
  openStagePanel();
  track('concert_refocus');
}

function enterConcert() {
  if (concertActive) return;
  concertActive = true;
  // A zoom left over from walking or driving would distort the stage view.
  resetFov();
  document.body.classList.add('concert-open');
  hideExperiencePrompt();
  hideVisitPrompt();
  concertPrevControls = controls.enabled;
  activeView = 'overview';
  ui.setActiveZone('overview');
  controls.enabled = false;
  controls.autoRotate = false;
  const cam = inviteEntry ? STAGE_INVITE_CAMERA : STAGE_CAMERA;
  flyTo(cam[0], cam[1], 1.1);
  if (concertLiveEl) concertLiveEl.hidden = false;
  setConcertMuted(true);
  mountStageMedia();
  updateConcertOverlay();
  if (!activeStageSource()) setTimeout(openStagePanel, 900);  if (inviteEntry) nudgeForSound();
  track('concert_open');
}

function exitConcert() {
  if (!concertActive) return;
  concertActive = false;
  document.body.classList.remove('concert-open');
  controls.enabled = concertPrevControls;
  if (concertLiveEl) concertLiveEl.hidden = true;
  clearStageMedia();
  closeStageUi();
  resetFov();
  track('concert_close');
}

// Close every stage card. Used when the visitor walks, drives or leaves the hall.
function closeStageUi() {
  hideStageError();
  closeStagePanel();
  closeStageShare();
  closeStageRequest();
}

function updateConcertOverlay() {
  if (!concertActive || !concertScreenEl) return;
  const box = stageScreenBox();
  if (!box) {
    concertScreenEl.style.display = 'none';
    return;
  }
  concertScreenEl.style.display = 'block';
  concertScreenEl.style.left = `${box.x}px`;
  concertScreenEl.style.top = `${box.y}px`;
  concertScreenEl.style.width = `${box.w}px`;
  concertScreenEl.style.height = `${box.h}px`;
}

// Where the 3D stage screen sits on the page right now, in CSS pixels.
function stageScreenBox() {
  const aud = outer.auditorium;
  if (!aud || !aud.screen) return null;
  const screen = aud.screen;
  const w = aud.screenW;
  const h = aud.screenH;
  camera.updateMatrixWorld();
  screen.updateWorldMatrix(true, false);
  const corners = [
    [-w / 2, -h / 2], [w / 2, -h / 2],
    [-w / 2, h / 2], [w / 2, h / 2],
  ];
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [lx, ly] of corners) {
    const v = new THREE.Vector3(lx, ly, 0);
    screen.localToWorld(v);
    v.project(camera);
    if (v.z < -1 || v.z > 1) return null;
    const x = (v.x * 0.5 + 0.5) * window.innerWidth;
    const y = (-v.y * 0.5 + 0.5) * window.innerHeight;
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  const width = maxX - minX;
  const height = maxY - minY;
  if (width < 40 || height < 24) return null;
  return { x: minX, y: minY, w: width, h: height };
}

const concertExit = document.getElementById('concert-exit');
if (concertExit) concertExit.addEventListener('click', exitConcert);
if (concertSoundEl) concertSoundEl.addEventListener('click', () => setConcertMuted(!concertMuted));

const stageModal = document.getElementById('stage-modal');
const stageUrlEl = document.getElementById('stage-url');
const stageStatusEl = document.getElementById('stage-status');

function openStagePanel() {
  // Never pull the visitor back into the hall: if they walked or drove away,
  // the delayed "nothing is playing" prompt must stay closed.
  if (!concertActive) return;
  if (!stageModal) return;
  if (stageUrlEl) stageUrlEl.value = activeStageSource() || '';
  if (stageStatusEl) {
    stageStatusEl.textContent = activeStageSource()
      ? 'Your preview is saved in this browser only.'
      : 'Nothing is playing yet. Paste a link to try it on the stage.';
  }
  updateStageYoutubeLink(parseStageUrl(activeStageSource()));
  stageModal.hidden = false;
  setTimeout(() => { if (stageUrlEl) stageUrlEl.focus(); }, 60);
  track('stage_panel');
}

function closeStagePanel() {
  if (stageModal) stageModal.hidden = true;
}

async function applyStagePreview() {
  const raw = stageUrlEl ? stageUrlEl.value.trim() : '';
  if (!raw) {
    if (stageStatusEl) stageStatusEl.textContent = 'Paste a link first.';
    return;
  }
  const parsed = parseStageUrl(raw);
  if (!parsed) {
    if (stageStatusEl) {
      stageStatusEl.textContent = looksLikeSelfHostedFile(raw)
        ? 'That file is hosted on Chennai Verse. Put the clip on your own host — the stage never streams from our bandwidth.'
        : 'That link did not work. Use a YouTube link, or your own .mp4 / .webm file.';
    }
    return;
  }
  if (parsed.kind === 'video') {
    // Direct files are allowed, but only your own: no pirated downloads or
    // someone else's CDN link.
    const mine = await askConfirm({
      eyebrow: 'Your own file only',
      title: 'Is this your own video file?',
      body: 'The stage is for clips you made or have permission to show. Do not play pirated files, downloads or unauthorised streams.',
      ok: 'Yes, it is mine',
      cancel: 'Cancel',
    });
    if (!mine) {
      if (stageStatusEl) stageStatusEl.textContent = 'Only play files you own or have permission to use.';
      track('stage_file_declined');
      return;
    }
  }
  stagePreview = parsed.kind === 'yt' ? `https://www.youtube.com/watch?v=${parsed.id}` : parsed.url;
  sharedStage = '';
  inviteEntry = false;
  try { localStorage.setItem(STAGE_STORE, stagePreview); } catch (e) { /* private mode */ }
  if (!concertActive) enterConcert();
  mountStageMedia();
  if (stageStatusEl) {
    stageStatusEl.textContent = 'Playing on the stage screen. Preview only — email us to have it posted.';
  }
  setTimeout(closeStagePanel, 900);
  track('stage_preview');
}

function clearStagePreview() {
  stagePreview = '';
  sharedStage = '';
  inviteEntry = false;
  try { localStorage.removeItem(STAGE_STORE); } catch (e) { /* private mode */ }
  if (concertActive) {
    clearStageMedia();
    if (concertSoundEl) concertSoundEl.hidden = true;
  }
  if (stageUrlEl) stageUrlEl.value = '';
  if (stageStatusEl) stageStatusEl.textContent = 'Preview cleared.';
  track('stage_preview_clear');
}

const stagePlayBtn = document.getElementById('stage-play');
if (stagePlayBtn) stagePlayBtn.addEventListener('click', applyStagePreview);
const stageClearBtn = document.getElementById('stage-clear');
if (stageClearBtn) stageClearBtn.addEventListener('click', clearStagePreview);
const stageCloseBtn = document.getElementById('stage-close');
if (stageCloseBtn) stageCloseBtn.addEventListener('click', closeStagePanel);
const concertPickBtn = document.getElementById('concert-pick');
if (concertPickBtn) concertPickBtn.addEventListener('click', openStagePanel);
if (stageModal) {
  stageModal.addEventListener('click', (e) => {
    if (e.target === stageModal) closeStagePanel();
  });
}
if (stageUrlEl) {
  stageUrlEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      applyStagePreview();
    }
  });
}

document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (stageRequestModal && !stageRequestModal.hidden) {
    closeStageRequest();
    return;
  }
  if (stageShareModal && !stageShareModal.hidden) {
    closeStageShare();
    return;
  }
  if (stageModal && !stageModal.hidden) {
    closeStagePanel();
    return;
  }
  if (concertActive) exitConcert();
});

// ---------------------------------------------------------------------------
// Open Auditorium: watch with a friend + request to post
// ---------------------------------------------------------------------------
const concertErrorEl = document.getElementById('concert-error');
const concertErrorTitle = document.getElementById('concert-error-title');
const concertErrorBody = document.getElementById('concert-error-body');
const concertErrorOpen = document.getElementById('concert-error-open');

const STAGE_ERROR_COPY = {
  2: ['That link did not work', 'Double-check the video ID and paste the link again.'],
  5: ['The player could not start', 'This device blocked the HTML5 player. Try another browser.'],
  100: ['Video not found', 'It was removed, made private, or the link is wrong.'],
  101: ['Embedding is blocked', 'The owner does not allow this video to play on other sites. Open it on YouTube instead.'],
  150: ['Embedding is blocked', 'The owner does not allow this video to play on other sites. Open it on YouTube instead.'],
  file: ['That file did not play', 'The link may be dead, or the format is not supported here. Use an .mp4 you own.'],
};

function hideStageError() {
  if (concertErrorEl) concertErrorEl.hidden = true;
}

let stageErrorState = null;

function showStageError(code, parsed) {
  const copy = STAGE_ERROR_COPY[code] || STAGE_ERROR_COPY[150];
  stageErrorState = {
    code: String(code),
    source: parsed ? (parsed.kind === 'yt' ? `https://www.youtube.com/watch?v=${parsed.id}` : parsed.url) : '',
  };
  track('stage_player_error', { code: String(code), kind: parsed ? parsed.kind : 'none' });
  if (concertErrorTitle) concertErrorTitle.textContent = copy[0];
  if (concertErrorBody) concertErrorBody.textContent = copy[1];
  if (concertErrorOpen) {
    if (parsed && parsed.kind === 'yt') {
      concertErrorOpen.href = `https://www.youtube.com/watch?v=${parsed.id}`;
      concertErrorOpen.hidden = false;
    } else {
      concertErrorOpen.removeAttribute('href');
      concertErrorOpen.hidden = true;
    }
  }
  if (concertErrorEl) concertErrorEl.hidden = false;
  if (ui) ui.toast(`${copy[0]} — ${copy[1]}`, 6200);
}

const concertErrorPick = document.getElementById('concert-error-pick');
if (concertErrorPick) {
  concertErrorPick.addEventListener('click', () => {
    hideStageError();
    openStagePanel();
  });
}

const stageYoutubeWrap = document.getElementById('stage-youtube-wrap');
const stageYoutubeLink = document.getElementById('stage-youtube');

function updateStageYoutubeLink(parsed) {
  if (!stageYoutubeWrap || !stageYoutubeLink) return;
  if (parsed && parsed.kind === 'yt') {
    stageYoutubeLink.href = `https://www.youtube.com/watch?v=${parsed.id}`;
    stageYoutubeWrap.hidden = false;
  } else {
    stageYoutubeWrap.hidden = true;
    stageYoutubeLink.removeAttribute('href');
  }
}

function nudgeForSound() {
  setTimeout(() => {
    if (!concertActive || !concertMuted) return;
    ui.toast('Tap "Sound on" to hear the video.', 6400);
    if (concertSoundEl) {
      concertSoundEl.classList.add('pulse');
      setTimeout(() => concertSoundEl.classList.remove('pulse'), 6400);
    }
  }, 2600);
}

async function copyTextSafe(text, okMessage) {
  if (!text) return false;
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      if (okMessage) ui.toast(okMessage, 4600);
      return true;
    }
  } catch (e) { /* clipboard can be blocked */ }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.position = 'fixed';
  ta.style.top = '-1000px';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
  ta.remove();
  if (ok && okMessage) ui.toast(okMessage, 4600);
  else ui.toast('Could not copy automatically. Use Share invite instead.', 5200);
  return ok;
}

function stageSourceUrl(source) {
  const parsed = parseStageUrl(source);
  if (!parsed) return '';
  return parsed.kind === 'yt' ? `https://www.youtube.com/watch?v=${parsed.id}` : parsed.url;
}

function stageInviteLink(source) {
  const token = encodeStageToken(source);
  return token ? `${SHARE_CITY_URL}?stage=${token}` : '';
}

function currentStageInvite() {
  const parsed = parseStageUrl(activeStageSource());
  if (!parsed) return '';
  return stageInviteLink(activeStageSource());
}

function stageInviteText(link) {
  const title = stageShareMeta && stageShareMeta.title ? `“${stageShareMeta.title}”\n\n` : '';
  return `🎬 CHENNAI VERSE · OPEN AUDITORIUM

${title}Join me in the Open Auditorium in Chennai Verse. I've put a video on the big stage — watch it with me.

This link opens straight into the auditorium and plays it:
${link}

If the screen stays quiet, tap "Sound on". See you on the stage.`;
}

const stageShareModal = document.getElementById('stage-share-modal');
const stageShareImage = document.getElementById('stage-share-image');
const stageShareNote = document.getElementById('stage-share-note');
const stageShareLoading = document.getElementById('stage-share-loading');
const stageShareLoadingText = document.getElementById('stage-share-loading-text');
let stageShareCanvas = null;
let stageShareLink = '';
let stageShareMeta = null;
let stageShareGen = 0;

function stageCardLoading(message) {
  if (stageShareImage) stageShareImage.hidden = true;
  if (stageShareLoading) {
    stageShareLoading.hidden = false;
    stageShareLoading.classList.remove('is-error');
  }
  if (stageShareLoadingText && message) stageShareLoadingText.textContent = message;
}

function stageCardError(message) {
  if (stageShareImage) stageShareImage.hidden = true;
  if (stageShareLoading) {
    stageShareLoading.hidden = false;
    stageShareLoading.classList.add('is-error');
  }
  if (stageShareLoadingText) stageShareLoadingText.textContent = message;
}

function stageCardReady(canvas) {
  if (!stageShareImage) return;
  stageShareImage.onload = () => {
    stageShareImage.hidden = false;
    if (stageShareLoading) stageShareLoading.hidden = true;
  };
  stageShareImage.src = canvas.toDataURL('image/jpeg', 0.9);
}

function closeStageShare() {
  stageShareGen += 1;
  if (stageShareModal) stageShareModal.hidden = true;
  if (stageShareImage) {
    stageShareImage.hidden = true;
    stageShareImage.removeAttribute('src');
  }
  stageShareCanvas = null;
  stageShareMeta = null;
}

async function buildStageShareCard(link) {
  const parsed = parseStageUrl(activeStageSource());
  const poster = await stagePosterFor(parsed);
  let shot = '';
  try {
    shot = await requestViewCapture();
  } catch (e) {
    shot = '';
  }
  stageShareMeta = poster && poster.title
    ? { title: poster.title, author: poster.author }
    : null;
  stageShareCanvas = await buildStageCard({
    shot,
    poster: poster ? poster.image : null,
    title: poster ? poster.title : '',
    author: poster ? poster.author : '',
    link,
  });
  return stageShareCanvas;
}

// A readable frame of what is playing, so the card shows the video on the
// Chennai Verse stage instead of an empty screen.
function loadStageImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
    setTimeout(() => resolve(null), 4500);
  });
}

// YouTube's own oEmbed endpoint: the sanctioned way to pull a video's title,
// author and thumbnail. A failure also tells us the video is private, removed
// or not embeddable, so we skip the poster instead of drawing a dead frame.
async function stageOembed(id) {
  const watch = `https://www.youtube.com/watch?v=${id}`;
  const url = `https://www.youtube.com/oembed?url=${encodeURIComponent(watch)}&format=json`;
  const controller = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = setTimeout(() => { if (controller) controller.abort(); }, 4500);
  try {
    const res = await fetch(url, controller ? { signal: controller.signal } : undefined);
    if (!res.ok) return null;
    const data = await res.json();
    return {
      title: String(data.title || '').slice(0, 140),
      author: String(data.author_name || '').slice(0, 80),
      thumb: String(data.thumbnail_url || ''),
    };
  } catch (e) {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function stagePosterFor(parsed) {
  if (!parsed) return null;
  if (parsed.kind === 'yt') {
    const meta = await stageOembed(parsed.id);
    if (!meta) return null;
    // maxres first for a crisp 900px panel, then whatever oEmbed handed us.
    let image = await loadStageImage(`https://i.ytimg.com/vi/${parsed.id}/maxresdefault.jpg`);
    if (!image && meta.thumb) image = await loadStageImage(meta.thumb);
    if (!image) return null;
    return { image, title: meta.title, author: meta.author };
  }
  if (parsed.kind === 'video') {
    const video = concertScreenEl && concertScreenEl.querySelector('video');
    if (!video || !video.videoWidth) return null;
    try {
      // A cross-origin file without CORS still plays but taints the canvas, so
      // probe on a throwaway canvas before touching the real card.
      const probe = document.createElement('canvas');
      probe.width = 32;
      probe.height = 18;
      probe.getContext('2d').drawImage(video, 0, 0, 32, 18);
      probe.toDataURL('image/jpeg', 0.5);
      const frame = document.createElement('canvas');
      frame.width = 640;
      frame.height = 360;
      frame.getContext('2d').drawImage(video, 0, 0, 640, 360);
      return { image: frame, title: '', author: '' };
    } catch (e) {
      return null;
    }
  }
  return null;
}

async function openStageShare() {
  const source = activeStageSource();
  const parsed = parseStageUrl(source);
  if (!parsed) {
    ui.toast('Add a video to the stage first, then share it.', 5200);
    openStagePanel();
    return;
  }
  const link = stageInviteLink(source);
  if (!link) {
    ui.toast('That video link cannot be shared.', 5200);
    return;
  }
  stageShareLink = link;
  stageShareCanvas = null;
  stageShareMeta = null;
  const gen = ++stageShareGen;
  track('stage_share_open');
  if (walk.active) exitWalk();
  if (!concertActive) enterConcert();
  if (stageShareModal) stageShareModal.hidden = false;
  if (stageShareImage) {
    stageShareImage.hidden = true;
    stageShareImage.removeAttribute('src');
  }
  stageCardLoading('Framing the stage…');
  if (stageShareNote) stageShareNote.textContent = 'This can take a moment.';
  // let the camera settle on the stage before capturing the picture
  await new Promise((resolve) => setTimeout(resolve, 1200));
  if (gen !== stageShareGen) return;
  stageCardLoading('Building your card…');
  try {
    const card = await buildStageShareCard(link);
    if (gen !== stageShareGen) return;
    stageCardReady(card);
    const blocked = stageErrorState
      && stageErrorState.source === stageSourceUrl(source)
      && ['100', '101', '150'].includes(stageErrorState.code);
    if (stageShareNote) {
      stageShareNote.textContent = blocked
        ? 'Heads up: this video blocks embedding, so friends may see “Video unavailable”. Try another link.'
        : 'The link opens the stage with this video playing.';
    }
  } catch (e) {
    stageShareCanvas = null;
    if (gen !== stageShareGen) return;
    stageCardError('Card unavailable — the invite link still works.');
    if (stageShareNote) stageShareNote.textContent = 'Share or copy the link instead.';
  }
}

async function getStageCardForShare() {
  if (stageShareCanvas) return stageShareCanvas;
  if (!stageShareLink) return null;
  try {
    return await buildStageShareCard(stageShareLink);
  } catch (e) {
    return null;
  }
}

async function sendStageShare() {
  if (!stageShareLink) {
    stageShareLink = currentStageInvite();
    if (!stageShareLink) {
      ui.toast('Add a video to the stage first.', 4600);
      return;
    }
  }
  track('stage_share_send');
  const text = stageInviteText(stageShareLink);
  const title = 'Watch with me in Chennai Verse';
  let shared = false;
  const card = await getStageCardForShare();
  if (card) {
    const blob = await canvasToBlob(card);
    if (blob) {
      const file = new File([blob], 'chennai-verse-auditorium.jpg', { type: blob.type || 'image/jpeg' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title, text });
          shared = true;
          track('stage_share_native');
        } catch (e) {
          if (e && e.name === 'AbortError') return;
        }
      }
    }
  }
  if (!shared && navigator.share) {
    try {
      await navigator.share({ title, text, url: stageShareLink });
      shared = true;
      track('stage_share_native_text');
    } catch (e) {
      if (e && e.name === 'AbortError') return;
    }
  }
  if (!shared) {
    const copied = await copyTextSafe(text, 'Invite copied. Paste it in your chat.');
    if (card) downloadCanvas(card, 'chennai-verse-auditorium.jpg');
    if (!copied && !card) ui.toast('Could not copy the invite. Use Copy link and paste it manually.', 6200);
    track('stage_share_fallback');
  }
}

async function copyStageShareLink() {
  if (!stageShareLink) stageShareLink = currentStageInvite();
  if (!stageShareLink) {
    ui.toast('Add a video to the stage first.', 4600);
    return;
  }
  track('stage_share_copy');
  await copyTextSafe(stageInviteText(stageShareLink), 'Invite with link copied.');
}

async function downloadStageCard() {
  const card = await getStageCardForShare();
  if (!card) {
    ui.toast('Card is still being prepared. Try again in a moment.', 4200);
    return;
  }
  track('stage_share_download');
  downloadCanvas(card, 'chennai-verse-auditorium.png');
}

// --- request to post -------------------------------------------------------
const stageRequestModal = document.getElementById('stage-request-modal');
const stageRequestLinkEl = document.getElementById('stage-request-link');
const stageRequestMail = document.getElementById('stage-request-mail');
const stageRequestStatusEl = document.getElementById('stage-request-status');

function stageRequestVideoUrl() {
  return stageSourceUrl(activeStageSource());
}

function openStageRequest() {
  if (!stageRequestModal) return;
  const video = stageRequestVideoUrl();
  if (stageRequestLinkEl) {
    stageRequestLinkEl.textContent = video || 'No video on the stage yet. Paste a link in "Preview" first, then request it here.';
  }
  if (stageRequestStatusEl) {
    stageRequestStatusEl.textContent = video
      ? 'Copy this link, or email support@ikibikilabs.space with it attached.'
      : 'Or email support@ikibikilabs.space with the video link.';
  }
  if (stageRequestMail) {
    const body = video
      ? `Hi Chennai Verse,\n\nPlease consider this video for the Open Auditorium stage:\n${video}\n\nThanks!`
      : 'Hi Chennai Verse,\n\nI would like to post a video on the Open Auditorium stage.\n\nVideo link: ';
    stageRequestMail.href = `mailto:support@ikibikilabs.space?subject=${encodeURIComponent('Open Auditorium video request')}&body=${encodeURIComponent(body)}`;
  }
  stageRequestModal.hidden = false;
  track('stage_request_open');
}

function closeStageRequest() {
  if (stageRequestModal) stageRequestModal.hidden = true;
}

async function copyStageRequestLink() {
  const video = stageRequestVideoUrl();
  if (!video) {
    ui.toast('Paste a video link on the stage first.', 4200);
    return;
  }
  track('stage_request_copy');
  await copyTextSafe(video, 'Video link copied. Email it to support@ikibikilabs.space.');
}

// --- in-app browser nudge --------------------------------------------------
function inAppBrowser() {
  const ua = navigator.userAgent || '';
  return /(FBAN|FBAV|FB_IAB|Instagram|Line\/|Twitter|MicroMessenger|Snapchat|Pinterest|musical_ly|Bytedance|; wv\)|WebView)/i.test(ua);
}

const webviewHint = document.getElementById('webview-hint');

function showWebviewHint() {
  if (!webviewHint || !inviteEntry) return;
  webviewHint.hidden = false;
  track('stage_webview_hint');
}

// Shared "watch with me" link: decode, remember for this visit, then open the stage.
function startStageInvite(token) {
  const url = decodeStageToken(token);
  if (!url) {
    track('stage_invite_bad');
    ui.toast('That watch invite link is not valid. Ask your friend to send it again.', 7000);
    return;
  }
  sharedStage = url;
  inviteEntry = true;
  track('stage_invite_open');
  const go = () => {
    if (!concertActive) {
      enterConcert();
    } else {
      mountStageMedia();
      nudgeForSound();
    }
    if (inAppBrowser()) showWebviewHint();
  };
  const later = () => setTimeout(go, 1200);
  if (document.readyState === 'complete') later();
  else window.addEventListener('load', later, { once: true });
}

// --- wiring ----------------------------------------------------------------
const concertShareBtn = document.getElementById('concert-share');
if (concertShareBtn) concertShareBtn.addEventListener('click', openStageShare);
const concertRequestBtn = document.getElementById('concert-request');
if (concertRequestBtn) concertRequestBtn.addEventListener('click', openStageRequest);
const stageShareBtn = document.getElementById('stage-share');
if (stageShareBtn) stageShareBtn.addEventListener('click', openStageShare);
const stageNoteRequest = document.getElementById('stage-note-request');
if (stageNoteRequest) stageNoteRequest.addEventListener('click', openStageRequest);

if (stageShareModal) {
  const closeBtn = document.getElementById('stage-share-close');
  if (closeBtn) closeBtn.addEventListener('click', closeStageShare);
  const sendBtn = document.getElementById('stage-share-send');
  if (sendBtn) sendBtn.addEventListener('click', sendStageShare);
  const copyBtn = document.getElementById('stage-share-copy');
  if (copyBtn) copyBtn.addEventListener('click', copyStageShareLink);
  const dlBtn = document.getElementById('stage-share-download');
  if (dlBtn) dlBtn.addEventListener('click', downloadStageCard);
  stageShareModal.addEventListener('click', (e) => {
    if (e.target === stageShareModal) closeStageShare();
  });
}

if (stageRequestModal) {
  const closeBtn = document.getElementById('stage-request-close');
  if (closeBtn) closeBtn.addEventListener('click', closeStageRequest);
  const copyBtn = document.getElementById('stage-request-copy');
  if (copyBtn) copyBtn.addEventListener('click', copyStageRequestLink);
  stageRequestModal.addEventListener('click', (e) => {
    if (e.target === stageRequestModal) closeStageRequest();
  });
}

if (webviewHint) {
  const copyBtn = document.getElementById('webview-copy');
  if (copyBtn) {
    copyBtn.addEventListener('click', () => {
      const link = currentStageInvite() || SHARE_CITY_URL;
      copyTextSafe(link, 'Link copied. Open it in Chrome or Safari.');
    });
  }
  const closeBtn = document.getElementById('webview-close');
  if (closeBtn) closeBtn.addEventListener('click', () => { webviewHint.hidden = true; });
}

// ---------------------------------------------------------------------------
// selection / hover
// ---------------------------------------------------------------------------
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2(0, 0);
const mouse = { x: 0, y: 0, inside: false };
const flatTooltip = document.getElementById('flat-tooltip');
if (flatTooltip) flatTooltip.textContent = 'Your home · Marina Residency 3B';
let hoverId = null;
let hoverPinId = null;
let hoverFlat = false;
let selectedId = null;
let lastPreviewName = '';
let pinMode = false;
let pinTarget = 'message';
let huntDraft = null;
let downPos = { x: 0, y: 0 };
let lastMapTap = { t: 0, x: 0, y: 0 };
let longPress = null;
let pinPlaceTimer = null;
const pinCursor = document.getElementById('pin-cursor');
const pinHintText = document.getElementById('pin-hint-text');

function isCoarsePointer() {
  return !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
}
function showPinCursor(x, y) {
  if (!pinCursor) return;
  pinCursor.hidden = false;
  pinCursor.style.left = `${x}px`;
  pinCursor.style.top = `${y}px`;
}
function cancelLongPress() {
  longPress = null;
  if (pinCursor) pinCursor.hidden = true;
}

// ---------------------------------------------------------------------------
// in-app confirm dialog (so we never fall back to a browser alert box)
// ---------------------------------------------------------------------------
const confirmModal = document.getElementById('confirm-modal');
const confirmTitleEl = document.getElementById('confirm-title');
const confirmBodyEl = document.getElementById('confirm-body');
const confirmEyebrowEl = document.getElementById('confirm-eyebrow');
const confirmOkBtn = document.getElementById('confirm-ok');
const confirmCancelBtn = document.getElementById('confirm-cancel');
let confirmResolve = null;
let confirmReturnFocus = null;

function settleConfirm(answer) {
  if (!confirmResolve) return;
  const resolve = confirmResolve;
  confirmResolve = null;
  if (confirmModal) confirmModal.hidden = true;
  const back = confirmReturnFocus;
  confirmReturnFocus = null;
  if (back && typeof back.focus === 'function') {
    try { back.focus({ preventScroll: true }); } catch (e) { /* element gone */ }
  }
  resolve(answer);
}

function askConfirm({ title, body, ok = 'Confirm', cancel = 'Cancel', eyebrow = '' } = {}) {
  if (!confirmModal) return Promise.resolve(window.confirm(title || 'Are you sure?'));
  if (confirmResolve) settleConfirm(false);
  if (confirmTitleEl) confirmTitleEl.textContent = title || 'Are you sure?';
  if (confirmBodyEl) {
    confirmBodyEl.textContent = body || '';
    confirmBodyEl.hidden = !body;
  }
  if (confirmEyebrowEl) confirmEyebrowEl.textContent = eyebrow || 'Heads up';
  if (confirmOkBtn) confirmOkBtn.textContent = ok;
  if (confirmCancelBtn) confirmCancelBtn.textContent = cancel;
  confirmReturnFocus = document.activeElement;
  confirmModal.hidden = false;
  if (confirmCancelBtn) confirmCancelBtn.focus({ preventScroll: true });
  return new Promise((resolve) => { confirmResolve = resolve; });
}

if (confirmOkBtn) confirmOkBtn.addEventListener('click', () => settleConfirm(true));
if (confirmCancelBtn) confirmCancelBtn.addEventListener('click', () => settleConfirm(false));
if (confirmModal) {
  confirmModal.addEventListener('click', (e) => {
    if (e.target === confirmModal) settleConfirm(false);
  });
}
window.addEventListener('keydown', (e) => {
  if (!confirmResolve) return;
  if (e.key === 'Escape') {
    e.preventDefault();
    e.stopPropagation();
    settleConfirm(false);
    return;
  }
  if (e.key === 'Enter') {
    e.preventDefault();
    e.stopPropagation();
    settleConfirm(true);
    return;
  }
  // keep walking/car keys from moving the city behind the dialog
  if (e.key !== 'Tab') e.stopPropagation();
}, true);

// The bazaar is a full page, so a stray tap should not yank you out of the city.
let bazaarPromptOpen = false;
async function openBazaarPage() {
  if (bazaarPromptOpen) return;
  bazaarPromptOpen = true;
  const go = await askConfirm({
    eyebrow: 'Virtual Bazaar',
    title: 'Open the Virtual Bazaar?',
    body: 'This leaves the 3D city and opens the shops page.',
    ok: 'Open bazaar',
    cancel: 'Stay in the city',
  });
  bazaarPromptOpen = false;
  if (!go) {
    ui.toast('Bazaar cancelled. You are still in the city.');
    track('bazaar_cancel');
    return;
  }
  track('bazaar_open');
  window.location.href = './shops.html';
}

function pickAt(clientX, clientY) {
  pointer.x = (clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(clientY / window.innerHeight) * 2 + 1;
  camera.updateMatrixWorld();
  raycaster.setFromCamera(pointer, camera);
  const pinHits = pinLayer.visibleHits();
  const pin = pinHits.length ? raycaster.intersectObjects(pinHits, false)[0] : null;
  const board = raycaster
    .intersectObjects(billboards.hits, false)
    .find((h) => h.object.parent && h.object.parent.visible);
  const flatTargets = landmarks.flatTargets || (landmarks.flatWindow ? [landmarks.flatWindow] : []);
  const flat = flatTargets.length ? raycaster.intersectObjects(flatTargets, false)[0] : null;
  const wonderlandTarget = landmarks.wonderlandHit;
  const wonderland = wonderlandTarget
    ? raycaster.intersectObject(wonderlandTarget, false)[0]
    : null;
  const raceTarget = landmarks.raceHit;
  const race = raceTarget ? raycaster.intersectObject(raceTarget, false)[0] : null;
  const bazaarTarget = outer.bazaar.hit;
  const bazaar = raycaster.intersectObject(bazaarTarget, false)[0];
  const auditoriumTarget = outer.auditorium ? outer.auditorium.hit : null;
  const auditorium = auditoriumTarget ? raycaster.intersectObject(auditoriumTarget, false)[0] : null;
  const items = [];
  if (pin) items.push({ d: pin.distance, type: 'pin', id: pin.object.userData.pinId });
  if (board) items.push({ d: board.distance, type: 'board', id: board.object.userData.billboardId });
  if (flat) items.push({ d: flat.distance, type: 'flat' });
  if (wonderland) items.push({ d: wonderland.distance, type: 'wonderland' });
  if (race) items.push({ d: race.distance, type: 'race' });
  if (bazaar) items.push({ d: bazaar.distance, type: 'bazaar' });
  if (auditorium) items.push({ d: auditorium.distance, type: 'auditorium' });
  items.sort((a, b) => a.d - b.d);
  const first = items[0];
  return {
    pinId: first && first.type === 'pin' ? first.id : null,
    boardId: first && first.type === 'board' ? first.id : null,
    flat: !!(first && first.type === 'flat'),
    wonderland: !!(first && first.type === 'wonderland'),
    race: !!(first && first.type === 'race'),
    bazaar: !!(first && first.type === 'bazaar'),
    auditorium: !!(first && first.type === 'auditorium'),
  };
}

canvas.addEventListener('pointermove', (e) => {
  if (walk.active) {
    if (walk.dragging) {
      const dx = e.clientX - walk.lastX;
      const dy = e.clientY - walk.lastY;
      walk.lastX = e.clientX;
      walk.lastY = e.clientY;
      walk.yawTarget -= dx * 0.0032;
      walk.pitchTarget = clamp(walk.pitchTarget - dy * 0.0032, -1.15, 1.15);
      walk.moved += Math.abs(dx) + Math.abs(dy);
    }
    return;
  }
  mouse.x = e.clientX;
  mouse.y = e.clientY;
  mouse.inside = true;
  pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
  if (hoverFlat && flatTooltip) {
    flatTooltip.style.left = `${e.clientX}px`;
    flatTooltip.style.top = `${e.clientY - 14}px`;
  } else if (hoverPinId) {
    const pin = pinLayer.find(hoverPinId);
    if (pin) pinUI.showTooltip(pin, e.clientX, e.clientY - 14);
  } else if (hoverId) {
    ui.showTooltip(SLOT_BY_ID[hoverId], e.clientX, e.clientY - 18);
  }
  if (longPress) {
    if (Math.hypot(e.clientX - longPress.x, e.clientY - longPress.y) > 12) cancelLongPress();
    else showPinCursor(e.clientX, e.clientY);
  }
});

canvas.addEventListener('pointerleave', () => {
  walk.dragging = false;
  mouse.inside = false;
  hoverId = null;
  hoverPinId = null;
  hoverFlat = false;
  billboards.setHover(null);
  pinLayer.setHover(null);
  ui.hideTooltip();
  pinUI.hideTooltip();
  if (flatTooltip) flatTooltip.hidden = true;
});

canvas.addEventListener('pointerdown', (e) => {
  downPos = { x: e.clientX, y: e.clientY };
  if (walk.active) {
    walk.dragging = true;
    walk.lastX = e.clientX;
    walk.lastY = e.clientY;
    walk.moved = 0;
    if (canvas.setPointerCapture) {
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    }
    return;
  }
  if (pinMode && pinTarget === 'message' && e.pointerType !== 'mouse') {
    longPress = { x: e.clientX, y: e.clientY, t: performance.now() };
    showPinCursor(e.clientX, e.clientY);
  }
});

canvas.addEventListener('pointerup', (e) => {
  if (walk.active) {
    walk.dragging = false;
    if (walk.moved > 10) return;
    const hit = pickAt(e.clientX, e.clientY);
    if (hit.wonderland) {
      if (nearExperience('wonderland')) window.location.href = './wonderland.html';
      else ui.toast('Get closer to the Wonderland gate to play the games.');
      return;
    }
    if (hit.race) {
      if (nearExperience('circuit')) window.location.href = './race.html';
      else ui.toast('Get closer to the circuit entrance to race.');
      return;
    }
    if (hit.bazaar) {
      openBazaarPage();
      return;
    }
    if (hit.auditorium) {
      enterConcert();
      return;
    }
    if (hit.flat) {
      myChennai.openFlat();
      return;
    }
    if (hit.pinId) {
      openPin(hit.pinId);
      return;
    }
    if (hit.boardId) selectSlot(SLOT_BY_ID[hit.boardId]);
    return;
  }
  const moved = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);

  // touch: long-press to place a pin (so you can see where you're pinning)
  if (pinMode && pinTarget === 'message' && e.pointerType !== 'mouse') {
    const held = longPress ? performance.now() - longPress.t : 0;
    const wasActive = !!longPress;
    if (wasActive && held >= 350 && moved <= 18) {
      const spot = landSpotAt(e.clientX, e.clientY);
      if (validateSpot(spot)) {
        // keep the ring on the chosen spot, then open the composer at that exact spot
        showPinCursor(e.clientX, e.clientY);
        longPress = null;
        if (pinPlaceTimer) clearTimeout(pinPlaceTimer);
        pinPlaceTimer = setTimeout(() => {
          pinPlaceTimer = null;
          if (pinCursor) pinCursor.hidden = true;
          openComposerAt(spot);
        }, 2000);
      } else {
        cancelLongPress();
      }
    } else {
      cancelLongPress();
      if (wasActive) ui.toast('Press and hold on the map to place your pin.');
    }
    return;
  }

  const threshold = e.pointerType === 'mouse' ? 7 : 16;
  if (moved > threshold) return;
  if (pinMode) {
    placePinAt(e.clientX, e.clientY);
    return;
  }

  // tap: raycast directly (touch doesn't set hover state)
  const hit = pickAt(e.clientX, e.clientY);
  if (hit.wonderland) {
    if (nearExperience('wonderland')) window.location.href = './wonderland.html';
    else ui.toast('Get closer to the Wonderland gate to play the games.');
    return;
  }
  if (hit.race) {
    if (nearExperience('circuit')) window.location.href = './race.html';
    else ui.toast('Get closer to the circuit entrance to race.');
    return;
  }
  if (hit.bazaar) {
    openBazaarPage();
    return;
  }
  if (hit.auditorium) {
    enterConcert();
    return;
  }
  if (hit.flat) {
    myChennai.openFlat();
    return;
  }
  if (hit.pinId) {
    openPin(hit.pinId);
    return;
  }
  if (hit.boardId) {
    selectSlot(SLOT_BY_ID[hit.boardId]);
    return;
  }

  // Touch parity for desktop double-click: double-tap empty ground to fly
  // there, then Walk starts from that view.
  if (e.pointerType !== 'mouse') {
    const now = performance.now();
    const close = Math.hypot(e.clientX - lastMapTap.x, e.clientY - lastMapTap.y) < 34;
    if (now - lastMapTap.t < 340 && close && zoomToGround(e.clientX, e.clientY)) {
      lastMapTap.t = 0;
      return;
    }
    lastMapTap = { t: now, x: e.clientX, y: e.clientY };
  }
});

canvas.addEventListener('pointercancel', () => {
  walk.dragging = false;
  cancelLongPress();
});

// Shared by desktop double-click and mobile double-tap: fly to the tapped
// ground. Walk mode always starts from whatever the camera sees.
function zoomToGround(clientX, clientY) {
  pointer.x = (clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(clientY / window.innerHeight) * 2 + 1;
  camera.updateMatrixWorld();
  raycaster.setFromCamera(pointer, camera);
  const landHit = raycaster.intersectObject(city.land, false)[0];
  if (!landHit) return false;
  const p = landHit.point;
  const spot = safeWalkSpot(p.x, p.z);
  flyTo([spot.x + 60, 58, spot.z + 70], [spot.x, 0, spot.z], 0.8);
  ui.toast('Walking from here. Drag to look around.', 4200);
  setTimeout(() => {
    if (!walk.active && !concertActive) enterWalk();
  }, 900);
  return true;
}

canvas.addEventListener('dblclick', (e) => {
  if (walk.active || pinMode) return;
  const hit = pickAt(e.clientX, e.clientY);
  if (hit.flat) {
    myChennai.openFlat();
    return;
  }
  if (hit.pinId) {
    openPin(hit.pinId);
    return;
  }
  if (hit.boardId) {
    selectSlot(SLOT_BY_ID[hit.boardId]);
    return;
  }
  zoomToGround(e.clientX, e.clientY);
});

// ---------------------------------------------------------------------------
// community pins
// ---------------------------------------------------------------------------
function goToMyPin() {
  const account = getAccount();
  const mine = pinLayer.all().filter((p) => p.mine || (account && p.authorId === account.id));
  if (myChennai) myChennai.closePanel();
  if (!mine.length) {
    ui.toast('You haven’t dropped a pin yet — tap “Drop a pin” to add one.');
    return;
  }
  // Prefer the normal community pin when the person also has a secret drop.
  const target = mine.find((p) => p.template !== 'secret') || mine[0];
  openPin(target.id);
  track('goto_my_pin');
}

function findMyPin() {
  const account = getAccount();
  if (!account) return null;
  return pinLayer.all().find((p) => p.mine || p.authorId === account.id) || null;
}

function findMySecretPin() {
  const account = getAccount();
  if (!account) return null;
  return pinLayer.all().find((p) => {
    if (p.template !== 'secret') return false;
    if (!p.mine && p.authorId !== account.id) return false;
    if (!p.expiresAt) return true;
    const expires = new Date(p.expiresAt).getTime();
    return !Number.isFinite(expires) || expires > Date.now();
  }) || null;
}

function pinLimitNotice(creatingSecret) {
  const existing = findMyPin();
  if (!existing) return '';
  const existingSecret = existing.template === 'secret';
  if (creatingSecret) {
    if (existingSecret) return 'You already have a secret drop. Delete it first to create a new one.';
    return 'Limit: one pin per person. Creating this secret will remove your normal pin.';
  }
  if (existingSecret) return 'Limit: one pin per person. Posting this pin will remove your secret drop.';
  return 'Limit: one pin per person. Posting this will replace your current pin.';
}

function updatePinLimitNotice() {
  const el = document.getElementById('pin-limit');
  if (!el) return;
  const text = pinLimitNotice(false);
  el.textContent = text;
  el.hidden = !text;
}

function updateHuntLimitNotice() {
  const el = document.getElementById('hunt-limit');
  if (!el) return;
  const text = pinLimitNotice(true);
  el.textContent = text;
  el.hidden = !text;
}

async function togglePinHidden(pin) {
  if (!pin) return;
  const next = !pin.hidden;
  pin.hidden = next;
  pinLayer.setHidden(pin.id, next);
  if (pinUI) pinUI.openCard(pin);
  const res = await setPinHidden(pin, next);
  updateMyPinBtn();
  let msg = next ? 'Pin hidden. Open My pin to show it again.' : 'Pin visible again.';
  if (res && !res.ok) msg = next ? 'Hidden on this device for now.' : 'Shown on this device for now.';
  ui.toast(msg, 5200);
  track(next ? 'pin_hide' : 'pin_show');
}

async function deleteSecret(pin) {
  if (!pin) return;
  const ok = await askConfirm({
    eyebrow: 'Secret message',
    title: 'Delete this secret message?',
    body: 'This cannot be undone. Anyone you shared the code with will see it is gone.',
    ok: 'Delete',
    cancel: 'Keep it',
  });
  if (!ok) return;
  const res = await deletePin(pin);
  pinLayer.remove(pin.id);
  const idx = sessionPins.findIndex((p) => p.id === pin.id);
  if (idx >= 0) sessionPins.splice(idx, 1);
  if (pinUI) pinUI.hideCard();
  updateMyPinBtn();
  ui.toast(res.ok ? 'Secret message deleted.' : 'Deleted on this device. Try again when online.', 4200);
  track('hunt_delete');
}

function requestPinPlacement() {
  // Viewing pins is open to everyone; dropping one needs an account.
  if (!isSignedIn()) {
    if (authUI) authUI.openSignup({ reason: 'pin' });
    if (ui) ui.toast('Sign in to drop your pin — browsing is open to everyone.');
    return;
  }
  startPinPlacement();
}

function startPinPlacement() {
  pinMode = true;
  pinTarget = 'message';
  pinUI.hideCard();
  if (ui) ui.hideSlot();
  pinUI.showHint();
  if (pinHintText) {
    pinHintText.innerHTML = isCoarsePointer()
      ? '<b>Pin mode</b> · press and hold a spot to place your pin'
      : '<b>Pin mode</b> · click a spot on the map to place your pin';
  }
  document.body.classList.add('pin-placing');
  track('pin_mode_start');
}

function stopPinPlacement() {
  pinMode = false;
  if (pinPlaceTimer) {
    clearTimeout(pinPlaceTimer);
    pinPlaceTimer = null;
  }
  if (pinCursor) pinCursor.hidden = true;
  pinUI.hideHint();
  document.body.classList.remove('pin-placing');
}

function landSpotAt(clientX, clientY) {
  pointer.x = (clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(clientY / window.innerHeight) * 2 + 1;
  camera.updateMatrixWorld();
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObject(city.land, false);
  if (!hits.length) return null;
  return { x: hits[0].point.x, z: hits[0].point.z };
}

function validateSpot(spot) {
  if (!spot) {
    ui.toast('Pick a spot on land inside the city.');
    return false;
  }
  const { x, z } = spot;
  const inCity = x >= -540 && z >= -430 && z <= 440 && x <= shoreX(z) - 3;
  const inWonderland = Math.hypot(x + 430, z - 520) <= 90;
  const inZoo = Math.hypot(x - 120, z - 600) <= 115;
  const inCircuit = Math.hypot(x + 120, z - 720) <= 130;
  if (!inCity && !inWonderland && !inZoo && !inCircuit) {
    ui.toast('Pick a spot on land inside the city or at Wonderland, the zoo or the circuit.');
    return false;
  }
  // no more than 50 pins clustered on the same spot
  const SPOT_RADIUS = 15;
  const SPOT_LIMIT = 50;
  const nearby = pinLayer.all().filter((pin) => {
    const dx = pin.x - x;
    const dz = pin.z - z;
    return dx * dx + dz * dz < SPOT_RADIUS * SPOT_RADIUS;
  }).length;
  if (nearby >= SPOT_LIMIT) {
    ui.toast('Too crowded here — pin somewhere nearby.');
    return false;
  }
  return true;
}

function openComposerAt(spot) {
  stopPinPlacement();
  pinUI.openComposer({ x: spot.x, z: spot.z, zone: zoneForPoint(spot.x, spot.z) });
  updatePinLimitNotice();
  track('pin_place', { x: Math.round(spot.x), z: Math.round(spot.z) });
}

function placePinAt(clientX, clientY) {
  const spot = landSpotAt(clientX, clientY);
  if (pinTarget === 'hunt') {
    if (!validateSpot(spot)) return;
    openHuntComposer(spot);
    return;
  }
  if (validateSpot(spot)) openComposerAt(spot);
}

// ---------------------------------------------------------------------------
// Hidden message form: lock a note + code, hide a key, share the card.
// ---------------------------------------------------------------------------
const huntComposer = document.getElementById('hunt-composer');
const huntLocationEl = document.getElementById('hunt-location');
const huntNoteEl = document.getElementById('hunt-note');
const huntCodeEl = document.getElementById('hunt-secret-code');
const huntHintEl = document.getElementById('hunt-secret-hint');
const huntPostBtn = document.getElementById('hunt-post');
const huntFormStatusEl = document.getElementById('hunt-form-status');
const huntCodeMeterEl = document.getElementById('hunt-code-meter');

function requestHuntPlacement() {
  if (!isSignedIn()) {
    if (authUI) authUI.openSignup({ reason: 'hunt' });
    ui.toast('Sign in to hide a secret message.');
    return;
  }
  const existingSecret = findMySecretPin();
  if (existingSecret) {
    ui.toast('You already have a secret drop. Delete it first to create a new one.', 5600);
    openPin(existingSecret.id);
    return;
  }
  pinTarget = 'hunt';
  pinMode = true;
  pinUI.hideCard();
  pinUI.showHint();
  if (pinHintText) {
    pinHintText.innerHTML = isCoarsePointer()
      ? '<b>Secret drop</b> · tap where you want your secret placed'
      : '<b>Secret drop</b> · click where you want your secret placed';
  }
  document.body.classList.add('pin-placing');
  track('hunt_place_start');
}

function openHuntComposer(spot) {
  stopPinPlacement();
  huntDraft = { x: spot.x, z: spot.z, zone: zoneForPoint(spot.x, spot.z) };
  if (huntLocationEl) huntLocationEl.textContent = `📍 ${huntDraft.zone}`;
  updateHuntLimitNotice();
  if (huntNoteEl) huntNoteEl.value = '';
  if (huntCodeEl) huntCodeEl.value = '';
  if (huntHintEl) huntHintEl.value = '';
  if (huntFormStatusEl) huntFormStatusEl.textContent = 'The card and link are created on your device.';
  if (huntComposer) huntComposer.hidden = false;
  document.body.style.overflow = 'hidden';
  updateHuntPost();
  setTimeout(() => {
    if (huntNoteEl) huntNoteEl.focus();
  }, 120);
  track('hunt_form_open');
}

function closeHuntComposer() {
  if (huntComposer) huntComposer.hidden = true;
  document.body.style.overflow = '';
}

function updateHuntPost() {
  const message = huntNoteEl ? huntNoteEl.value.trim() : '';
  const code = huntCodeEl ? huntCodeEl.value.trim() : '';
  const ready = !!(huntDraft && message && code.length >= 8);
  if (huntPostBtn) {
    // Keep it clickable so a short code always gets an explanation instead of
    // a dead button that looks frozen.
    huntPostBtn.disabled = false;
    huntPostBtn.classList.toggle('is-waiting', !ready);
    huntPostBtn.setAttribute('aria-disabled', String(!ready));
  }
  if (huntCodeMeterEl) {
    const left = Math.max(0, 8 - code.length);
    if (!code) {
      huntCodeMeterEl.textContent = 'Use 8+ characters — a 10-digit PIN or a short phrase is stronger.';
    } else if (left > 0) {
      huntCodeMeterEl.textContent = `${left} more character${left === 1 ? '' : 's'} needed (8 minimum).`;
    } else {
      huntCodeMeterEl.textContent = 'Code length looks good.';
    }
    huntCodeMeterEl.classList.toggle('is-short', code.length > 0 && left > 0);
    huntCodeMeterEl.classList.toggle('is-ok', left === 0 && code.length > 0);
  }
}

function flagHuntField(el) {
  if (!el) return;
  el.classList.remove('hunt-field-bad');
  void el.offsetWidth;
  el.classList.add('hunt-field-bad');
  setTimeout(() => el.classList.remove('hunt-field-bad'), 720);
  try {
    el.focus({ preventScroll: true });
    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  } catch (e) { /* older browsers */ }
}

function submitHuntForm() {
  if (!huntDraft) return;
  const message = huntNoteEl ? huntNoteEl.value.trim() : '';
  const code = huntCodeEl ? huntCodeEl.value.trim() : '';
  if (!message) {
    if (huntFormStatusEl) huntFormStatusEl.textContent = 'Write the secret note first.';
    ui.toast('Add the secret message first.', 4200);
    flagHuntField(huntNoteEl);
    return;
  }
  if (!code) {
    if (huntFormStatusEl) huntFormStatusEl.textContent = 'Set a secret code (PIN or word) with at least 8 characters.';
    ui.toast('Add a code with at least 8 characters.', 4400);
    flagHuntField(huntCodeEl);
    return;
  }
  if (code.length < 8) {
    const left = 8 - code.length;
    const msg = `Code is ${left} character${left === 1 ? '' : 's'} short — use at least 8.`;
    if (huntFormStatusEl) huntFormStatusEl.textContent = msg;
    ui.toast(msg, 4600);
    flagHuntField(huntCodeEl);
    return;
  }
  postHuntDraft();
}

async function postHuntPin(pin, hunt) {
  const account = getAccount();
  if (!account) throw new Error('sign in required');
  pin.mine = true;
  pin.authorId = account.id;
  pin.authorName = account.name;
  pin.avatarUrl = account.avatar || '';
  const active = pinUI.activePin ? pinUI.activePin() : null;
  for (const old of pinLayer.all().filter((p) => p.mine || p.authorId === account.id)) {
    pinLayer.remove(old.id);
    if (active && active.id === old.id) pinUI.hideCard();
  }
  await savePin(pin);
  const saved = await saveHuntDrop({
    pinId: pin.id,
    authorId: account.id,
    ciphertext: hunt.crypto.ciphertext,
    iv: hunt.crypto.iv,
    salt: hunt.crypto.salt,
    kdf: hunt.crypto.kdf,
    iterations: hunt.crypto.iterations,
    hint: hunt.hint,
    expiresAt: hunt.expiresAt,
  });
  if (!saved) {
    try {
      await db.from('pins').delete().eq('id', pin.id);
    } catch (e) { /* ignore */ }
    throw new Error('hunt drop insert failed');
  }
  pin.hunt = hunt;
  pinLayer.add(pin);
  pinLayer.markMine(pin.id);
  updateMyPinBtn();
  track('pin_post', { template: 'secret', zone: pin.zone, encrypted: true });
  openPin(pin.id);
  ui.toast('Locked. Share the invite, then send the code separately.', 5200);
  return true;
}

async function postHuntDraft() {
  if (!huntDraft) return;
  const existingSecret = findMySecretPin();
  if (existingSecret) {
    if (huntFormStatusEl) huntFormStatusEl.textContent = 'You already have a secret drop. Delete it first to create a new one.';
    ui.toast('You already have a secret drop. Delete it first to create a new one.', 5600);
    closeHuntComposer();
    openPin(existingSecret.id);
    return;
  }
  const message = huntNoteEl ? huntNoteEl.value.trim() : '';
  const code = huntCodeEl ? huntCodeEl.value.trim() : '';
  const hint = huntHintEl ? huntHintEl.value.trim() : '';
  if (!message) {
    if (huntFormStatusEl) huntFormStatusEl.textContent = 'Write the secret note.';
    return;
  }
  if (!code) {
    if (huntFormStatusEl) huntFormStatusEl.textContent = 'Set a secret code (PIN or word).';
    return;
  }
  if (code.length < 8) {
    if (huntFormStatusEl) huntFormStatusEl.textContent = 'Use at least 8 characters for the code — a short PIN can be guessed.';
    return;
  }
  const zone = huntDraft.zone;
  const expiresAt = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString();
  const account = getAccount();
  const pin = {
    id: `pin-${Date.now()}`,
    template: 'secret',
    name: (account && account.name) || 'Anonymous',
    note: '',
    x: huntDraft.x,
    z: huntDraft.z,
    zone,
    expiresAt,
    createdAt: Date.now(),
  };
  if (huntPostBtn) huntPostBtn.disabled = true;
  if (huntFormStatusEl) huntFormStatusEl.textContent = 'Locking the message…';
  const secure = !!(window.crypto && crypto.subtle);
  if (!secure) {
    if (huntFormStatusEl) huntFormStatusEl.textContent = 'Secret drops need HTTPS. Open chennaiverse.in over HTTPS (or localhost) to create one — local HTTP cannot encrypt the message.';
    if (huntPostBtn) huntPostBtn.disabled = false;
    return;
  }
  try {
    if (!isSignedIn() || !supabaseReady) {
      if (huntFormStatusEl) huntFormStatusEl.textContent = 'Sign in on HTTPS to create a secret drop.';
      if (huntPostBtn) huntPostBtn.disabled = false;
      return;
    }
    const encrypted = await encryptHuntMessage(message, code);
    if (!encrypted) {
      if (huntFormStatusEl) huntFormStatusEl.textContent = 'Could not encrypt the message. Try again.';
      if (huntPostBtn) huntPostBtn.disabled = false;
      return;
    }
    if (!(await huntDropsAvailable())) {
      if (huntFormStatusEl) huntFormStatusEl.textContent = 'The encrypted drops table is missing. Apply the hunt_drops migration in Supabase, then try again.';
      if (huntPostBtn) huntPostBtn.disabled = false;
      return;
    }
    const hunt = { hint: hint.slice(0, 120), crypto: encrypted, expiresAt };
    await postHuntPin(pin, hunt);
    closeHuntComposer();
    huntDraft = null;
    track('hunt_post', { zone, encrypted: true });
  } catch (e) {
    if (huntFormStatusEl) {
      huntFormStatusEl.textContent = supabaseReady
        ? 'Could not store the encrypted drop. Apply the hunt_drops migration in Supabase.'
        : 'Could not lock the message. Try again.';
    }
    if (huntPostBtn) huntPostBtn.disabled = false;
  }
}

const huntBtn = document.getElementById('btn-hunt');
if (huntBtn) huntBtn.addEventListener('click', requestHuntPlacement);
const huntFloatBtn = document.getElementById('btn-hunt-float');
if (huntFloatBtn) huntFloatBtn.addEventListener('click', requestHuntPlacement);
if (huntComposer) {
  const closeBtn = document.getElementById('hunt-close');
  const cancelForm = () => {
    huntDraft = null;
    closeHuntComposer();
  };
  if (closeBtn) closeBtn.addEventListener('click', cancelForm);
  huntComposer.addEventListener('click', (e) => {
    if (e.target === huntComposer) cancelForm();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !huntComposer.hidden) cancelForm();
  });
  if (huntNoteEl) huntNoteEl.addEventListener('input', updateHuntPost);
  if (huntCodeEl) huntCodeEl.addEventListener('input', updateHuntPost);
  if (huntPostBtn) huntPostBtn.addEventListener('click', submitHuntForm);

  // Enter on the code or hint submits; the note is a textarea, so use Ctrl/Cmd+Enter.
  if (huntCodeEl) {
    huntCodeEl.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      submitHuntForm();
    });
  }
  if (huntHintEl) {
    huntHintEl.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      submitHuntForm();
    });
  }
  if (huntNoteEl) {
    huntNoteEl.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' || !(e.ctrlKey || e.metaKey)) return;
      e.preventDefault();
      submitHuntForm();
    });
  }
}

// ---------------------------------------------------------------------------
// Secret drop: the gold key pin marks the spot; the code decrypts the message.
// ---------------------------------------------------------------------------
const huntReveal = document.getElementById('hunt-reveal');
const huntMessageEl = document.getElementById('hunt-message');
const huntRevealFrom = document.getElementById('hunt-reveal-from');
const huntRevealSign = document.getElementById('hunt-reveal-sign');
const huntCodeModal = document.getElementById('hunt-code-modal');
const huntCodeInput = document.getElementById('hunt-code-input');
const huntCodeSub = document.getElementById('hunt-code-sub');
const huntCodeHint = document.getElementById('hunt-code-hint');
const huntCodeError = document.getElementById('hunt-code-error');
let activeCodeHunt = null;

function startHunt(hunt) {
  if (!hunt) return;
  if (hunt.expiresAt && hunt.expiresAt <= Date.now()) {
    ui.toast('This secret drop has expired.', 3600);
    return;
  }
  // Always ask for the code again. We never keep the unlocked message on the
  // device, so a shared card or reopened pin cannot reveal it.
  if (hunt.hash || hunt.crypto) {
    openHuntCode(hunt);
    return;
  }
  revealHuntMessage(hunt);
}

function openHuntCode(hunt) {
  if (!hunt) return;
  activeCodeHunt = hunt;
  if (huntCodeSub) {
    const who = hunt.name ? ` by ${hunt.name}` : '';
    const where = hunt.zone ? ` at ${hunt.zone}` : '';
    huntCodeSub.textContent = `A secret message was left${who}${where}. Enter the secret code (not the hint) to unlock it.`;
  }
  if (huntCodeHint) {
    if (hunt.hint) {
      huntCodeHint.textContent = `Location hint: ${hunt.hint}`;
      huntCodeHint.hidden = false;
    } else {
      huntCodeHint.hidden = true;
    }
  }
  if (huntCodeError) huntCodeError.hidden = true;
  if (huntCodeInput) huntCodeInput.value = '';
  if (huntCodeModal) huntCodeModal.hidden = false;
  setTimeout(() => {
    if (huntCodeInput && !isCoarsePointer()) huntCodeInput.focus();
  }, 80);
  track('hunt_code_open');
}

function closeHuntCode() {
  if (huntCodeModal) huntCodeModal.hidden = true;
  activeCodeHunt = null;
}

function prefersReducedMotion() {
  return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}

function huntCodeFail() {
  if (!huntCodeInput) return;
  huntCodeInput.classList.remove('hunt-code-bad');
  void huntCodeInput.offsetWidth;
  huntCodeInput.classList.add('hunt-code-bad');
  setTimeout(() => huntCodeInput.classList.remove('hunt-code-bad'), 640);
}

function huntConfetti() {
  if (prefersReducedMotion()) return;
  const old = document.getElementById('hunt-confetti');
  if (old) old.remove();
  const canvas = document.createElement('canvas');
  canvas.id = 'hunt-confetti';
  canvas.setAttribute('aria-hidden', 'true');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  const colors = ['#f4d06f', '#ffe2a3', '#f6efe0', '#2f9d9a', '#e8735a'];
  const cx = w / 2;
  const cy = h * 0.42;
  const count = w < 620 ? 90 : 150;
  const parts = [];
  for (let i = 0; i < count; i += 1) {
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.45;
    const speed = 3.6 + Math.random() * 9.2;
    parts.push({
      x: cx + (Math.random() - 0.5) * 90,
      y: cy + (Math.random() - 0.5) * 50,
      vx: Math.cos(angle) * speed * (0.55 + Math.random() * 0.85),
      vy: Math.sin(angle) * speed,
      g: 0.14 + Math.random() * 0.1,
      drag: 0.985,
      w: 4 + Math.random() * 6,
      h: 3 + Math.random() * 7,
      rot: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 0.42,
      color: colors[i % colors.length],
      life: 1,
      decay: 0.008 + Math.random() * 0.008,
      round: Math.random() < 0.28,
    });
  }
  const started = performance.now();
  let last = started;
  const frame = (now) => {
    const step = Math.min(32, now - last) / 16.67;
    last = now;
    ctx.clearRect(0, 0, w, h);
    let alive = false;
    for (const p of parts) {
      if (p.life <= 0) continue;
      alive = true;
      p.vx *= Math.pow(p.drag, step);
      p.vy = p.vy * Math.pow(p.drag, step) + p.g * step;
      p.x += p.vx * step;
      p.y += p.vy * step;
      p.rot += p.vr * step;
      p.life -= p.decay * step;
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      if (p.round) {
        ctx.beginPath();
        ctx.arc(0, 0, p.w / 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      }
      ctx.restore();
    }
    const t = (now - started) / 1000;
    if (t < 0.85) {
      alive = true;
      const fade = 1 - t / 0.85;
      ctx.save();
      ctx.globalAlpha = fade * 0.8;
      ctx.strokeStyle = '#f4d06f';
      ctx.lineWidth = 2.5 + fade * 4;
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(1, 18 + t * 430), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    if (alive) {
      requestAnimationFrame(frame);
    } else {
      canvas.remove();
    }
  };
  requestAnimationFrame(frame);
}

function celebrateHuntUnlock() {
  const card = huntReveal ? huntReveal.querySelector('.hunt-card') : null;
  if (card && !prefersReducedMotion()) {
    card.classList.remove('hunt-card-celebrate');
    void card.offsetWidth;
    card.classList.add('hunt-card-celebrate');
  }
  huntConfetti();
}

function revealHuntMessage(hunt) {
  if (!hunt) return;
  if (huntCodeModal) huntCodeModal.hidden = true;
  activeCodeHunt = null;
  if (huntMessageEl) huntMessageEl.textContent = hunt.message || '';
  if (huntRevealFrom) {
    const who = hunt.name ? `From ${hunt.name}` : 'From a friend';
    const where = hunt.zone ? ` · ${hunt.zone}` : '';
    huntRevealFrom.textContent = `${who}${where}`;
    huntRevealFrom.hidden = false;
  }
  if (huntRevealSign) {
    huntRevealSign.textContent = hunt.name ? `— ${hunt.name}` : '— a friend';
  }
  if (huntReveal) huntReveal.hidden = false;
  if (hunt.pinId) finishHuntGuide(hunt.pinId);
  celebrateHuntUnlock();
  ui.toast('Unlocked — message found!', 3800);
  track('hunt_unlock');
}

// ---------------------------------------------------------------------------
// Guided secret drop: a shared link carries the drop reference, so the finder
// sees a live distance + arrow while walking or driving. It never reveals the
// drop coordinates in the URL itself.
const huntGuideEl = document.getElementById('hunt-guide');
const huntGuideArrow = document.getElementById('hunt-guide-arrow');
const huntGuideDistance = document.getElementById('hunt-guide-distance');
const huntGuideWalk = document.getElementById('hunt-guide-walk');
const huntGuideCar = document.getElementById('hunt-guide-car');
const huntGuideClose = document.getElementById('hunt-guide-close');
const HUNT_START_MIN = 100;
let huntGuideTarget = null;
const huntGuideDir = new THREE.Vector3();

function huntApproachSpot(x, z) {
  if (!huntGuideTarget) return null;
  const target = huntGuideTarget;
  const dx = x - target.x;
  const dz = z - target.z;
  const dist = Math.hypot(dx, dz);
  if (dist >= HUNT_START_MIN) return null;
  const base = dist > 0.001 ? Math.atan2(dz, dx) : Math.PI / 2;
  const offsets = [0, 0.5, -0.5, 1, -1, 1.5, -1.5, Math.PI];
  let best = null;
  let bestDist = -1;
  for (const offset of offsets) {
    const angle = base + offset;
    const spot = safeWalkSpot(
      target.x + Math.cos(angle) * HUNT_START_MIN,
      target.z + Math.sin(angle) * HUNT_START_MIN,
    );
    const d = Math.hypot(spot.x - target.x, spot.z - target.z);
    if (d > bestDist) {
      best = spot;
      bestDist = d;
    }
    if (d >= HUNT_START_MIN * 0.9) return spot;
  }
  return bestDist > 40 ? best : null;
}

function hideHuntGuide() {
  huntGuideTarget = null;
  if (huntGuideEl) huntGuideEl.hidden = true;
  if (huntGuideEl) huntGuideEl.classList.remove('near');
}

function formatHuntDistance(distance) {
  if (distance >= 1000) return `${(distance / 1000).toFixed(1)} km`;
  return `${Math.max(1, Math.round(distance))} m`;
}

function attachHuntGuide(pin) {
  if (!pin) return false;
  const hunt = pin.hunt || parseHunt(pin.note);
  if (pin.template !== 'secret' && !hunt) return false;
  if (pin.expiresAt && pin.expiresAt <= Date.now()) return false;
  huntGuideTarget = { pinId: pin.id, x: pin.x, z: pin.z, expiresAt: pin.expiresAt || null };
  if (huntGuideEl) huntGuideEl.hidden = false;
  updateHuntGuide();
  return true;
}

function startHuntGuide(pinId) {
  if (!pinId) return;
  let tries = 0;
  const tick = () => {
    const pin = pinLayer.find(pinId);
    return pin && attachHuntGuide(pin);
  };
  if (tick()) return;
  const timer = setInterval(() => {
    tries += 1;
    if (tick() || tries >= 40) clearInterval(timer);
  }, 500);
}

function finishHuntGuide(pinId) {
  if (!huntGuideTarget) return;
  if (pinId && huntGuideTarget.pinId !== pinId) return;
  hideHuntGuide();
}

function updateHuntGuide() {
  if (!huntGuideTarget || !huntGuideEl || huntGuideEl.hidden) return;
  if (huntGuideTarget.expiresAt && huntGuideTarget.expiresAt <= Date.now()) {
    hideHuntGuide();
    return;
  }
  const moving = walk.active || roam.state.active;
  let px;
  let pz;
  let hx;
  let hz;
  if (walk.active) {
    px = walk.pos.x;
    pz = walk.pos.z;
    hx = -Math.sin(walk.yaw);
    hz = -Math.cos(walk.yaw);
  } else if (roam.state.active) {
    px = roam.state.x;
    pz = roam.state.z;
    hx = Math.cos(roam.state.angle);
    hz = Math.sin(roam.state.angle);
  } else {
    px = controls.target.x;
    pz = controls.target.z;
    camera.getWorldDirection(huntGuideDir);
    hx = huntGuideDir.x;
    hz = huntGuideDir.z;
  }
  const dx = huntGuideTarget.x - px;
  const dz = huntGuideTarget.z - pz;
  const distance = Math.hypot(dx, dz);
  if (huntGuideDistance) {
    if (!moving) {
      huntGuideDistance.textContent = 'Walk or take the car to find the secret.';
    } else if (distance <= 6) {
      huntGuideDistance.textContent = "You're here - look for the gold key.";
    } else {
      huntGuideDistance.textContent = `${formatHuntDistance(distance)} away - follow the arrow.`;
    }
  }
  if (huntGuideWalk) huntGuideWalk.hidden = moving;
  if (huntGuideCar) huntGuideCar.hidden = moving;
  const hlen = Math.hypot(hx, hz) || 1;
  const tlen = distance || 1;
  const dot = (hx / hlen) * (dx / tlen) + (hz / hlen) * (dz / tlen);
  const cross = (hx / hlen) * (dz / tlen) - (hz / hlen) * (dx / tlen);
  const angle = Math.atan2(cross, dot);
  if (huntGuideArrow) huntGuideArrow.style.transform = `rotate(${angle}rad)`;
  huntGuideEl.classList.toggle('near', moving && distance <= 10);
}

if (huntGuideClose) huntGuideClose.addEventListener('click', hideHuntGuide);
if (huntGuideWalk) {
  huntGuideWalk.addEventListener('click', () => {
    if (!walk.active && !roam.state.active) enterWalk();
    updateHuntGuide();
  });
}
if (huntGuideCar) {
  huntGuideCar.addEventListener('click', () => {
    if (!walk.active && !roam.state.active) roam.start('car');
    updateHuntGuide();
  });
}

if (huntReveal) {
  const hideReveal = () => {
    huntReveal.hidden = true;
    const card = huntReveal.querySelector('.hunt-card');
    if (card) card.classList.remove('hunt-card-celebrate');
  };
  const close = document.getElementById('hunt-reveal-close');
  if (close) close.addEventListener('click', hideReveal);
  const done = document.getElementById('hunt-done');
  if (done) done.addEventListener('click', hideReveal);
  huntReveal.addEventListener('click', (e) => {
    if (e.target === huntReveal) hideReveal();
  });
}

if (huntCodeModal) {
  const closeBtn = document.getElementById('hunt-code-close');
  const cancel = document.getElementById('hunt-code-cancel');
  const unlock = document.getElementById('hunt-code-unlock');
  const submit = async () => {
    if (!activeCodeHunt) return;
    const value = huntCodeInput ? huntCodeInput.value : '';
    if (!value.trim()) {
      if (huntCodeError) {
        huntCodeError.textContent = 'Enter the secret code.';
        huntCodeError.hidden = false;
      }
      huntCodeFail();
      return;
    }
    if (activeCodeHunt.crypto) {
      if (!(window.crypto && crypto.subtle)) {
        if (huntCodeError) {
          huntCodeError.textContent = 'Encrypted drops need HTTPS. Open chennaiverse.in over HTTPS (or localhost) to unlock this message.';
          huntCodeError.hidden = false;
        }
        return;
      }
      if (unlock) {
        unlock.disabled = true;
        unlock.textContent = 'Checking…';
      }
      try {
        const message = await decryptHuntMessage(activeCodeHunt.crypto, value);
        revealHuntMessage({ ...activeCodeHunt, message });
      } catch (e) {
        if (huntCodeError) {
          huntCodeError.textContent = 'That code does not match. Try again.';
          huntCodeError.hidden = false;
        }
        huntCodeFail();
        if (huntCodeInput) huntCodeInput.select();
        track('hunt_code_fail');
      } finally {
        if (unlock) {
          unlock.disabled = false;
          unlock.textContent = 'Unlock message';
        }
      }
      return;
    }
    if (codeHash(value) === activeCodeHunt.hash) {
      revealHuntMessage(activeCodeHunt);
      return;
    }
    if (huntCodeError) {
      huntCodeError.textContent = 'That code does not match. Try again.';
      huntCodeError.hidden = false;
    }
    huntCodeFail();
    if (huntCodeInput) huntCodeInput.select();
    track('hunt_code_fail');
  };
  if (unlock) unlock.addEventListener('click', submit);
  if (closeBtn) closeBtn.addEventListener('click', closeHuntCode);
  if (cancel) cancel.addEventListener('click', closeHuntCode);
  if (huntCodeInput) {
    huntCodeInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        submit();
      }
    });
  }
  huntCodeModal.addEventListener('click', (e) => {
    if (e.target === huntCodeModal) closeHuntCode();
  });
}

function huntFromRow(row) {
  return {
    hint: row.hint || '',
    expiresAt: row.expires_at ? new Date(row.expires_at).getTime() : null,
    crypto: {
      ciphertext: row.ciphertext,
      iv: row.iv,
      salt: row.salt,
      kdf: row.kdf,
      iterations: row.iterations,
    },
  };
}

function openPin(id) {
  const pin = pinLayer.find(id);
  if (!pin) return;
  if (ui) ui.hideSlot();
  const show = () => {
    pinUI.openCard(pin);
    const account = getAccount();
    const mine = !!pin.mine || !!(account && pin.authorId === account.id);
    if (pin.template === 'secret' && mine) previewHuntCard(pin);
    const p = pinLayer.getPosition(id);
    if (p) {
      const narrow = window.innerWidth < 1020;
      const camPos = new THREE.Vector3(
        pin.x + (narrow ? 40 : 46),
        narrow ? 52 : 58,
        pin.z + (narrow ? 48 : 56),
      );
      flyTo([camPos.x, camPos.y, camPos.z], [pin.x, 10, pin.z], 0.9);
    }
    track('pin_open', { template: pin.template, zone: pin.zone });
  };
  if (pin.template === 'secret' && !pin.hunt && !parseHunt(pin.note)) {
    fetchHuntDrop(pin.id).then((row) => {
      if (row) pin.hunt = huntFromRow(row);
      show();
    }).catch(show);
  } else {
    show();
  }
}

function postPin(pin) {
  const account = getAccount();
  const active = pinUI.activePin ? pinUI.activePin() : null;
  pin.mine = true;

  // One pin per person. Posting a new pin replaces the previous one - normal
  // or secret - and the composer warns about the replacement first.
  if (account) {
    pin.authorId = account.id;
    pin.authorName = account.name;
    pin.avatarUrl = account.avatar || '';
    for (const old of pinLayer.all().filter((p) => p.mine || p.authorId === account.id)) {
      pinLayer.remove(old.id);
      if (active && active.id === old.id) pinUI.hideCard();
    }
    savePin(pin).catch(() => {});
  } else {
    for (const old of sessionPins.slice()) {
      pinLayer.remove(old.id);
      if (active && active.id === old.id) pinUI.hideCard();
    }
    sessionPins.length = 0;
    sessionPins.push(pin);
  }

  pinLayer.add(pin);
  pinLayer.markMine(pin.id);
  updateMyPinBtn();
  track('pin_post', { template: pin.template, zone: pin.zone, signedIn: !!account });
  if (account) ui.toast('Pin moved. Copy its link and send it to a friend.');
  else ui.toast('Pin added for this session. Sign in to save it for others.');
  openPin(pin.id);
}

function lookOutsideFlat() {
  const p = landmarks.flatWindowPos;
  if (!p) return;
  const camPos = new THREE.Vector3(p.x + 34, p.y + 14, p.z + 58);
  flyTo([camPos.x, camPos.y, camPos.z], [p.x, p.y - 2, p.z], 1.0);
  track('flat_look_outside_view');
}

function pinShareUrl(pin) {
  const query = new URLSearchParams({
    pin: pin.id,
    t: pin.template,
    n: pin.name || '',
    note: pin.note || '',
    px: String(pin.x),
    pz: String(pin.z),
    pzone: pin.zone || '',
    av: pin.avatarUrl || '',
    ts: String(pin.createdAt || Date.now()),
  });
  return `${SHARE_CITY_URL}?${query.toString()}`;
}

function huntSiteUrl(pin) {
  const base = SHARE_CITY_URL;
  if (!pin || !pin.id) return base;
  return `${base}?drop=${encodeURIComponent(pin.id)}`;
}

function huntShareText(pin, url) {
  const expiry = pin.expiresAt
    ? new Date(pin.expiresAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
    : '';
  const huntData = pin.hunt || parseHunt(pin.note);
  const hint = huntData && huntData.hint ? huntData.hint : '';
  return `📍 CHENNAI VERSE · LOCKED DROP

🔐 Hey! I have a secret hidden in Chennai Verse for you.

Walk or take the car to find the gold key, then unlock the message using the code I send separately. The link shows how far you are from the key as you walk or drive. It could be a surprise or something I couldn't say straight.

${hint ? `📍 Location hint: ${hint}\n` : ''}🔒 Code required to unlock
Only friends with the code can open this.
⏳ ${expiry ? `Expires ${expiry}.` : 'Expires in 2 days.'}
Find & Unlock: ${url}

The code is coming separately.`;
}

async function shareHuntWhatsApp(pin) {
  const url = huntSiteUrl(pin);
  const text = huntShareText(pin, url);
  const title = 'Chennai Verse · Locked drop';
  let card = null;
  let shared = false;
  try {
    card = await buildHuntCard({ zone: pin.zone || 'Chennai', name: pin.name || '', expiresAt: pin.expiresAt || null });
    if (card && navigator.canShare) {
      const blob = await canvasToBlob(card);
      if (blob) {
        const file = new File([blob], 'chennai-verse-locked-drop.jpg', { type: blob.type || 'image/jpeg' });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file], title, text });
          shared = true;
          track('hunt_share_native');
        }
      }
    }
    if (!shared && navigator.share) {
      await navigator.share({ title, text, url });
      shared = true;
      track('hunt_share_native_text');
    }
  } catch (e) {
    if (e && e.name === 'AbortError') return;
  }
  if (!shared) {
    let copied = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        copied = true;
      }
    } catch (e) { /* clipboard can be blocked */ }
    if (card) downloadCanvas(card, 'chennai-verse-locked-drop.png');
    if (!copied && !card) {
      window.prompt('Copy this invite', text);
    } else {
      ui.toast(copied
        ? 'Invite text copied and card downloaded. Attach the card in your chat.'
        : 'Card downloaded. Copy the invite text and send it with the card.', 6200);
    }
    track('hunt_share_fallback');
  }
}

async function downloadHuntCard(pin) {
  const canvas = await buildHuntCard({ zone: pin.zone || 'Chennai', name: pin.name || '', expiresAt: pin.expiresAt || null });
  downloadCanvas(canvas, 'chennai-verse-locked-drop.png');
  ui.toast('Invite card downloaded. Attach it in the chat.');
  track('hunt_card_download');
}

async function previewHuntCard(pin) {
  const img = document.getElementById('pc-hunt-preview');
  if (!img) return;
  img.hidden = true;
  try {
    const canvas = await buildHuntCard({ zone: pin.zone || 'Chennai', name: pin.name || '', expiresAt: pin.expiresAt || null });
    img.src = canvas.toDataURL('image/jpeg', 0.82);
    img.hidden = false;
  } catch (e) { /* keep the card without a preview */ }
}

function sharePin(pin) {
  const hunt = pin.template === 'secret' || !!parseHunt(pin.note);
  const url = hunt ? huntSiteUrl(pin) : pinShareUrl(pin);
  const text = hunt
    ? url
    : `${pin.name || 'Someone'} pinned ${pin.zone || 'Chennai'} in Chennai Verse - a virtual Chennai world.\n${url}`;
  const done = () => {
    ui.toast(hunt
      ? 'Guide link copied. Send the code separately.'
      : 'Virtual pin link copied - this is a virtual Chennai world.');
    track('pin_share', { template: pin.template, zone: pin.zone, hunt: !!hunt });
  };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(done).catch(() => {
      window.prompt('Copy this virtual pin link', text);
    });
  } else {
    window.prompt('Copy this virtual pin link', text);
  }
}

function shareHome(share) {
  const info = share || (myChennai.getHomeShare && myChennai.getHomeShare()) || {};
  const active = landmarks.getActiveHome ? landmarks.getActiveHome() : null;
  const query = new URLSearchParams({ home: '1' });
  if (info.name) query.set('n', info.name);
  if (active && active.id) query.set('h', active.id);
  if (info.bike) query.set('bike', '1');
  if (info.car) query.set('car', '1');
  const url = `${SHARE_CITY_URL}?${query.toString()}`;
  const text = `${info.name || 'A visitor'}'s virtual home in Chennai Verse — a virtual Chennai world.\n${url}`;
  const done = () => {
    ui.toast('Virtual home link copied — this is a virtual Chennai world.');
    track('home_share', { named: !!info.name, bike: !!info.bike, car: !!info.car });
  };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(done).catch(() => {
      window.prompt('Copy this virtual home link', text);
    });
  } else {
    window.prompt('Copy this virtual home link', text);
  }
}

function selectSlot(slot) {
  if (!slot) return;
  if (pinUI) {
    pinUI.hideCard();
    pinUI.hideTooltip();
  }
  (window.__log = window.__log || []).push({ fn: 'select', id: slot.id, t: performance.now() });
  track('open_board', { slot: slot.id, tier: slot.tier, zone: slot.zoneId, claimed: !!slot.advertiser });
  recordClick(slot.id);
  if (selectedId && selectedId !== slot.id) {
    const prev = SLOT_BY_ID[selectedId];
    if (prev) billboards.drawSlot(prev);
  }
  selectedId = slot.id;
  ui.showSlot(slot);

  const p = billboards.getScreenPosition(slot.id);
  const n = billboards.getNormal(slot.id);
  if (p && n) {
    const narrow = window.innerWidth < 1020;
    const dist = narrow ? 118 : 84;
    const camPos = p.clone()
      .add(n.multiplyScalar(dist))
      .add(new THREE.Vector3(0, narrow ? 36 : 26, 0));
    flyTo([camPos.x, camPos.y, camPos.z], [p.x, p.y - (narrow ? 16 : 0), p.z], 0.9);
  }
}

function closeSlot(slot) {
  selectedId = null;
  if (slot) billboards.drawSlot(slot);
}

// ---------------------------------------------------------------------------
// claims + live preview
// ---------------------------------------------------------------------------
function previewAd(data) {
  if (!selectedId) return;
  const slot = SLOT_BY_ID[selectedId];
  if (!slot || slot.advertiser) return;
  const ad = data.name
    ? {
        name: data.name,
        tagline: data.tagline || 'Your tagline here.',
        color: data.color || '#0e7490',
        url: data.url,
        domain: data.url,
        key: 'preview',
      }
    : null;
  billboards.drawSlot(slot, ad);
  if (ad && ad.name !== lastPreviewName) {
    lastPreviewName = ad.name;
    track('preview_brand', { slot: slot.id, tier: slot.tier, zone: slot.zoneId });
  }
  if (ui) ui.setThumb(billboards.items.get(slot.id).texObj.canvas.toDataURL('image/jpeg', 0.85));
}

function saveClaims() {
  const custom = {};
  for (const s of SLOTS) {
    if (s.advertiser && s.advertiser.key === 'custom') {
      const { name, tagline, color, url, domain, termMonths, startsAt, endsAt } = s.advertiser;
      custom[s.id] = { name, tagline, color, url, domain, termMonths, startsAt, endsAt };
    }
  }
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(custom));
  } catch (e) { /* ignore */ }
}

function claimEmailPayload(slot, data) {
  const tier = TIERS[slot.tier];
  const zone = ZONE_BY_ID[slot.zoneId];
  const term = Number(data.term || TERM_MONTHS);
  const amount = (tier.terms && tier.terms[term]) || tier.founding;
  const gst = Math.round(amount * 0.18);
  const total = amount + gst;
  const startsAt = new Date();
  const endsAt = new Date(startsAt);
  endsAt.setMonth(endsAt.getMonth() + term);
  const rawUrl = (data.url || '').trim();
  const website = rawUrl
    ? (/^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`)
    : '';
  return {
    userId: (getAccount()?.id) || null,
    slotId: slot.id,
    tier: slot.tier,
    tierLabel: tier.label,
    zoneId: slot.zoneId,
    zoneName: zone ? zone.name : 'Chennai',
    placement: slot.desc || slot.id,
    brandName: data.name || '',
    tagline: data.tagline || '',
    website,
    email: data.email || '',
    phone: data.phone || '',
    color: data.color || '',
    amount,
    gst,
    total,
    termMonths: term,
    startsAt: startsAt.toISOString(),
    endsAt: endsAt.toISOString(),
    source: 'city',
  };
}

function requestText(payload) {
  const money = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;
  return [
    'Hi Chennai Verse team,',
    '',
    'I would like to request a virtual board.',
    `Board: ${payload.placement} (${payload.tierLabel})`,
    `Zone: ${payload.zoneName}`,
    `Term: ${payload.termMonths} month${payload.termMonths === 1 ? '' : 's'}`,
    `Price: ${money(payload.amount)} + GST ${money(payload.gst)} = ${money(payload.total)}`,
    `Brand: ${payload.brandName}`,
    payload.tagline ? `Tagline: ${payload.tagline}` : '',
    payload.website ? `Website: ${payload.website}` : '',
    `Email ID: ${payload.email}`,
    payload.phone ? `Phone: ${payload.phone}` : '',
    '',
    'Please confirm availability and send the next steps.',
    '',
    'Send to: support@ikibikilabs.space',
  ].filter((line) => line != null).join('\n');
}

function setRequestStatus(text) {
  const el = document.getElementById('request-status');
  if (el) el.textContent = text;
}

function openRequestSheet(payload) {
  const modal = document.getElementById('request-modal');
  if (!modal) return;
  const textEl = document.getElementById('request-text');
  const copyBtn = document.getElementById('request-copy');
  const mailLink = document.getElementById('request-mail');
  const text = requestText(payload);
  if (textEl) textEl.textContent = text;
  const eyebrow = document.getElementById('request-eyebrow');
  if (eyebrow) eyebrow.textContent = `${payload.tierLabel} · ${payload.zoneName}`;
  if (mailLink) mailLink.href = emailReserveLink(payload);
  setRequestStatus('Sending us the copied details confirms your request. No payment is taken here.');
  modal.hidden = false;
  if (copyBtn) {
    copyBtn.onclick = () => {
      const done = () => {
        ui.toast('Request details copied. Email them to support@ikibikilabs.space.');
        track('request_copy', { tier: payload.tier, zone: payload.zoneId });
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done).catch(() => window.prompt('Copy these request details', text));
      } else {
        window.prompt('Copy these request details', text);
      }
    };
  }
  track('request_sheet', { tier: payload.tier, zone: payload.zoneId });
}

function closeRequestSheet() {
  const modal = document.getElementById('request-modal');
  if (modal) modal.hidden = true;
}

const requestModalEl = document.getElementById('request-modal');
if (requestModalEl) {
  requestModalEl.addEventListener('click', (e) => {
    if (e.target === requestModalEl) closeRequestSheet();
  });
  const closeBtn = document.getElementById('request-close');
  if (closeBtn) closeBtn.addEventListener('click', closeRequestSheet);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !requestModalEl.hidden) closeRequestSheet();
  });
}

// A city claim is an email-first request, not a completed reservation: the
// board stays available to everyone until payment is confirmed outside the app.
function claimSlot(slot, data) {
  const payload = claimEmailPayload(slot, data);
  const emailBtn = document.getElementById('claim-email');
  if (emailBtn) emailBtn.href = emailReserveLink(payload);
  openRequestSheet(payload);
  setRequestStatus('Request ready. Send the copied details to support@ikibikilabs.space to confirm.');
  track('reserve_request', {
    slot: slot.id,
    tier: slot.tier,
    zone: slot.zoneId,
    value: payload.amount,
    brand: payload.brandName,
    termMonths: payload.termMonths,
  });
}

const claimEmailBtn = document.getElementById('claim-email');
if (claimEmailBtn) {
  claimEmailBtn.addEventListener('click', (e) => {
    const slot = SLOT_BY_ID[selectedId];
    if (!slot) return;
    const form = document.getElementById('claim');
    const data = form ? {
      name: form.elements.name.value.trim(),
      tagline: form.elements.tagline.value.trim(),
      color: form.elements.color.value,
      url: form.elements.url.value.trim(),
      email: form.elements.email ? form.elements.email.value.trim() : '',
      phone: form.elements.phone ? form.elements.phone.value.trim() : '',
      term: form.elements.term ? Number(form.elements.term.value) : 3,
    } : {};
    e.preventDefault();
    const payload = claimEmailPayload(slot, data);
    openRequestSheet(payload);
    setRequestStatus('Request ready. Send the copied details to support@ikibikilabs.space to confirm.');
  });
}

function shareBoard(slot) {
  if (!slot || !slot.advertiser) return;
  const item = billboards.items.get(slot.id);
  if (!item) return;
  const zone = ZONE_BY_ID[slot.zoneId];
  const tier = TIERS[slot.tier];
  const canvas = buildShareCard(item.texObj.canvas, slot.advertiser, {
    zoneName: zone ? zone.name : 'Chennai',
    tierLabel: tier.label,
    tierColor: tier.color,
  });
  downloadCanvas(canvas, `${slugify(slot.advertiser.name)}-chennai-board.png`);
  track('share_card', { slot: slot.id, tier: slot.tier });
  ui.toast('Share card downloaded — post it and tag us.');
}

function clearClaims() {
  for (const s of SLOTS) {
    s.advertiser = BASE_ADVERTISERS.get(s.id);
    billboards.drawSlot(s);
  }
  try { localStorage.removeItem(STORE_KEY); } catch (e) { /* ignore */ }
  selectedId = null;
  ui.updateStats();
  ui.toast('Demo reservations cleared. Original sponsors restored.');
}

// ---------------------------------------------------------------------------
// render loop
// ---------------------------------------------------------------------------
const clock = new THREE.Clock();
let elapsed = 0;
let firstFrame = true;

// Board impressions: sampled at 2 Hz, counted once the board stays on screen
// (and faces the camera) for about a second. boardMetrics dedupes per session,
// so wandering the city can't inflate a single board's numbers.
const impressionPos = new THREE.Vector3();
const impressionNdc = new THREE.Vector3();
const impressionNormal = new THREE.Vector3();
const impressionToCam = new THREE.Vector3();
const impressionQuat = new THREE.Quaternion();
const impressionHeld = new Map();
let impressionClock = 0;
const IMPRESSION_STEP = 0.5;
const IMPRESSION_HOLD = 1;
const IMPRESSION_MAX_DIST = 330;

function sampleBoardImpressions(dt) {
  if (document.visibilityState !== 'visible') return;
  impressionClock += dt;
  if (impressionClock < IMPRESSION_STEP) return;
  const step = impressionClock;
  impressionClock = 0;
  camera.updateMatrixWorld();
  const focal = window.innerHeight / (2 * Math.tan((camera.fov * Math.PI) / 360));
  for (const item of billboards.itemsList()) {
    const id = item.slot.id;
    if (hasImpression(id)) continue;
    if (!item.group.visible) {
      impressionHeld.delete(id);
      continue;
    }
    item.screen.getWorldPosition(impressionPos);
    const dist = camera.position.distanceTo(impressionPos);
    if (dist < 2 || dist > IMPRESSION_MAX_DIST) {
      impressionHeld.delete(id);
      continue;
    }
    item.group.getWorldQuaternion(impressionQuat);
    impressionNormal.set(0, 0, 1).applyQuaternion(impressionQuat);
    impressionToCam.copy(camera.position).sub(impressionPos).normalize();
    if (impressionNormal.dot(impressionToCam) < 0.12) {
      impressionHeld.delete(id);
      continue;
    }
    impressionNdc.copy(impressionPos).project(camera);
    if (impressionNdc.z < -1 || impressionNdc.z > 1
      || Math.abs(impressionNdc.x) > 0.98 || Math.abs(impressionNdc.y) > 0.98) {
      impressionHeld.delete(id);
      continue;
    }
    const widthPx = (item.slot.size[0] / dist) * focal;
    const heightPx = (item.slot.size[1] / dist) * focal;
    if (widthPx < 44 || heightPx < 18) {
      impressionHeld.delete(id);
      continue;
    }
    const held = (impressionHeld.get(id) || 0) + step;
    if (held >= IMPRESSION_HOLD) {
      impressionHeld.delete(id);
      recordImpression(id);
    } else {
      impressionHeld.set(id, held);
    }
  }
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') impressionHeld.clear();
});

function animate() {
  requestAnimationFrame(animate);
  if (document.hidden) return;
  const dt = Math.min(clock.getDelta(), 0.05);
  elapsed += dt;

  // theme blend
  if (Math.abs(nightFactor - nightTarget) > 0.0005) {
    nightFactor += (nightTarget - nightFactor) * Math.min(1, dt * 3.6);
    if (Math.abs(nightFactor - nightTarget) < 0.003) nightFactor = nightTarget;
    applyTheme(nightFactor);
  }

  city.update(elapsed);
  landmarks.update(elapsed);
  outer.update(elapsed);
  billboards.update(elapsed);
  traffic.update(elapsed);
  pinLayer.update(elapsed);
  const viewDistance = camera.position.length();
  landmarks.setViewDistance(viewDistance);
  billboards.setViewDistance(viewDistance);
  traffic.group.visible = viewDistance < 820;
  stars.rotation.y = elapsed * 0.0035;

  // camera flight / walk / roam
  if (roam.state.active) {
    roam.update(dt);
  } else if (walk.active) {
    updateWalk(dt);
  } else if (flight.active) {
    flight.t += dt / flight.dur;
    const t = clamp(flight.t, 0, 1);
    const e = easeInOutCubic(t);
    camera.position.lerpVectors(flight.fromPos, flight.toPos, e);
    controls.target.lerpVectors(flight.fromTarget, flight.toTarget, e);
    camera.lookAt(controls.target);
    if (t >= 1) {
      flight.active = false;
      if (tourOn) {
        tourPhase = 'dwell';
        tourTimer = 0;
      } else {
        controls.enabled = true;
        controls.update();
      }
    }
  } else if (!tourOn) {
    controls.autoRotate = rotateOn;
    if (zoomTarget != null) {
      const offset = camera.position.clone().sub(controls.target);
      const distance = offset.length();
      const next = lerp(distance, zoomTarget, Math.min(1, dt * 9));
      if (Math.abs(next - zoomTarget) < 0.6) {
        offset.setLength(zoomTarget);
        zoomTarget = null;
      } else {
        offset.setLength(next);
      }
      camera.position.copy(controls.target).add(offset);
    }
    updateOrbitPan(dt);
    updateOrbitLook(dt);
    controls.update();
  }

  updateVisitPrompt();
  updateExperiencePrompt();
  updateHuntGuide();

  // cinematic tour — slow orbit at each stop, then glide to the next
  if (tourOn && !flight.active && !walk.active) {
    if (tourPhase === 'travel') {
      tourPhase = 'dwell';
      tourTimer = 0;
    }
    tourTimer += dt;
    orbitTour(dt);
    if (tourTimer >= TOUR_DWELL) {
      tourTimer = 0;
      tourIndex = (tourIndex + 1) % TOUR_STOPS.length;
      tourPhase = 'travel';
      applyTourStop(tourIndex);
    }
  }

  // hover raycast
  if (mouse.inside && !walk.active) {
    camera.updateMatrixWorld();
    raycaster.setFromCamera(pointer, camera);
    const boardHits = raycaster.intersectObjects(billboards.hits, false);
    const pinHits = raycaster.intersectObjects(pinLayer.visibleHits(), false);
    const flatHits = landmarks.flatTargets
      ? raycaster.intersectObjects(landmarks.flatTargets, false)
      : [];
    const board = boardHits[0];
    const pin = pinHits[0];
    const flat = flatHits[0];
    let boardId = null;
    let pinId = null;
    let flatHovered = false;

    if (flat && (!board || flat.distance < board.distance) && (!pin || flat.distance < pin.distance)) {
      flatHovered = true;
    } else if (board && (!pin || board.distance <= pin.distance)) {
      boardId = board.object.userData.billboardId;
    } else if (pin) {
      pinId = pin.object.userData.pinId;
    }

    if (flatHovered !== hoverFlat) {
      hoverFlat = flatHovered;
      if (flatTooltip) flatTooltip.hidden = !flatHovered;
    }
    if (hoverFlat && flatTooltip) {
      flatTooltip.style.left = `${mouse.x}px`;
      flatTooltip.style.top = `${mouse.y - 14}px`;
    }

    if (pinId !== hoverPinId) {
      hoverPinId = pinId;
      pinLayer.setHover(pinId);
      if (pinId) {
        const found = pinLayer.find(pinId);
        if (found) pinUI.showTooltip(found, mouse.x, mouse.y - 14);
      } else {
        pinUI.hideTooltip();
      }
    }
    if (boardId !== hoverId) {
      hoverId = boardId;
      billboards.setHover(boardId);
      if (boardId) ui.showTooltip(SLOT_BY_ID[boardId], mouse.x, mouse.y - 18);
      else ui.hideTooltip();
    }
    if (pinId) ui.hideTooltip();
  }

  sampleBoardImpressions(dt);
  if (concertActive) updateConcertOverlay();
  renderer.render(scene, camera);

  if (viewCapture) {
    const pending = viewCapture;
    viewCapture = null;
    clearTimeout(pending.timer);
    try {
      pending.resolve(renderer.domElement.toDataURL('image/jpeg', 0.92));
    } catch (error) {
      pending.reject(error);
    }
  }

  if (!shadowFrozen) {
    // The sun is static except during a day/night blend; freeze the map after
    // the first frame and refresh it only when the theme moves the sun.
    shadowFrozen = true;
    renderer.shadowMap.autoUpdate = false;
  }

  if (firstFrame) {
    firstFrame = false;
    setTimeout(() => ui.hideLoader(), 650);
  }
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, DPR_CAP));
});

// ---------------------------------------------------------------------------
// boot
// ---------------------------------------------------------------------------
const params = new URLSearchParams(window.location.search);
const requested = params.get('zone');
const debugMode = params.get('debug') === '1';

// Demo controls and internal notes are for the preview team, not visitors.
if (debugMode) {
  for (const el of document.querySelectorAll('[data-debug-only]')) el.hidden = false;
} else {
  for (const el of document.querySelectorAll('[data-debug-only]')) el.remove();
  const demoControls = document.querySelector('.mc-demo');
  if (demoControls) demoControls.remove();
}

// Collapsible neighbourhood panel (desktop) so the map stays visible.
const zonesPanel = document.getElementById('zones');
const zonesToggle = document.getElementById('zones-toggle');
if (zonesPanel && zonesToggle) {
  zonesToggle.addEventListener('click', () => {
    const collapsed = zonesPanel.classList.toggle('collapsed');
    zonesToggle.textContent = collapsed ? '☰' : '–';
    zonesToggle.title = collapsed ? 'Show neighbourhoods' : 'Collapse neighbourhoods';
    zonesToggle.setAttribute('aria-expanded', String(!collapsed));
  });
}

// Share this view: capture the current frame and compose a postcard locally.
let viewCapture = null;
function requestViewCapture() {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      viewCapture = null;
      reject(new Error('capture timeout'));
    }, 900);
    viewCapture = { resolve, reject, timer };
  });
}

const shareFab = document.getElementById('share-fab');
const shareModal = document.getElementById('share-modal');
const shareImage = document.getElementById('share-image');
const shareNote = document.getElementById('share-note');
let shareCanvas = null;

function currentZoneName() {
  const zone = activeView && ZONE_BY_ID[activeView];
  return zone ? zone.name : 'Chennai';
}

async function shareView() {
  if (!shareModal) return;
  track('share_view');
  shareModal.hidden = false;
  shareCanvas = null;
  if (shareImage) shareImage.removeAttribute('src');
  if (shareNote) shareNote.textContent = 'Preparing your image…';
  let shot = null;
  try {
    shot = await requestViewCapture();
  } catch (e) {
    shot = null;
  }
  const time = new Date().toLocaleTimeString('en-IN', {
    timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit',
  });
  try {
    shareCanvas = await buildViewCard(shot, { zone: currentZoneName(), time });
    if (shareImage) shareImage.src = shareCanvas.toDataURL('image/jpeg', 0.9);
    if (shareNote) shareNote.textContent = 'Captured on this device. Join to explore the city and do a lot more fun.';
  } catch (e) {
    shareCanvas = null;
    if (shareNote) shareNote.textContent = 'Could not build the image. Try again.';
  }
}

async function sendShare() {
  if (!shareCanvas) return;
  track('share_send');
  const blob = await canvasToBlob(shareCanvas);
  if (!blob) return;
  const file = new File([blob], 'chennai-verse.jpg', { type: 'image/jpeg' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({
        files: [file],
        title: 'Chennai Verse',
        text: 'A 3D Chennai you can roam - chennaiverse.in',
      });
      return;
    } catch (e) {
      if (e && e.name === 'AbortError') return;
    }
  }
  downloadCanvas(shareCanvas, 'chennai-verse.jpg');
}

function downloadShare() {
  if (!shareCanvas) return;
  track('share_download');
  downloadCanvas(shareCanvas, 'chennai-verse.jpg');
}

function closeShareModal() {
  if (shareModal) shareModal.hidden = true;
  // Release the generated postcard: no reason to keep a multi-megabyte canvas
  // or its base64 preview alive after the sheet is closed.
  if (shareImage) shareImage.removeAttribute('src');
  shareCanvas = null;
}

if (shareFab) shareFab.addEventListener('click', shareView);
if (shareModal) {
  const shareClose = document.getElementById('share-close');
  if (shareClose) shareClose.addEventListener('click', closeShareModal);
  const shareSend = document.getElementById('share-send');
  if (shareSend) shareSend.addEventListener('click', sendShare);
  const shareDownload = document.getElementById('share-download');
  if (shareDownload) shareDownload.addEventListener('click', downloadShare);
  shareModal.addEventListener('click', (e) => {
    if (e.target === shareModal) closeShareModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !shareModal.hidden) closeShareModal();
  });
}

// How-to-move help card, available after the first-visit nudge is dismissed.
const helpFab = document.getElementById('help-fab');
const moveHelp = document.getElementById('move-help');
function openMoveHelp() {
  if (moveHelp) moveHelp.hidden = false;
}
function closeMoveHelp() {
  if (moveHelp) moveHelp.hidden = true;
}
if (helpFab) helpFab.addEventListener('click', openMoveHelp);
if (moveHelp) {
  const moveClose = document.getElementById('move-close');
  if (moveClose) moveClose.addEventListener('click', closeMoveHelp);
  const moveDone = document.getElementById('move-done');
  if (moveDone) moveDone.addEventListener('click', closeMoveHelp);
  moveHelp.addEventListener('click', (e) => {
    if (e.target === moveHelp) closeMoveHelp();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !moveHelp.hidden) closeMoveHelp();
  });
}

// Mobile: a small circle opens the neighbourhood list; the walk bar collapses too.
const zonesFab = document.getElementById('zones-fab');
if (zonesPanel && zonesFab) {
  const setZonesOpen = (open) => {
    zonesPanel.classList.toggle('open', open);
    zonesFab.setAttribute('aria-expanded', String(open));
  };
  zonesFab.addEventListener('click', (e) => {
    e.stopPropagation();
    setZonesOpen(!zonesPanel.classList.contains('open'));
    if (walkHud) {
      walkHud.classList.remove('open');
      if (walkFab) walkFab.setAttribute('aria-expanded', 'false');
    }
  });
  zonesPanel.addEventListener('click', (e) => {
    if (e.target.closest('.zone, #overview-btn')) setZonesOpen(false);
  });
  document.addEventListener('pointerdown', (e) => {
    if (!zonesPanel.classList.contains('open')) return;
    if (zonesPanel.contains(e.target) || zonesFab.contains(e.target)) return;
    setZonesOpen(false);
  });
}
if (walkFab && walkHud) {
  walkFab.addEventListener('click', (e) => {
    e.stopPropagation();
    const open = !walkHud.classList.contains('open');
    walkHud.classList.toggle('open', open);
    walkFab.setAttribute('aria-expanded', String(open));
    if (zonesPanel) {
      zonesPanel.classList.remove('open');
      if (zonesFab) zonesFab.setAttribute('aria-expanded', 'false');
    }
  });
  document.addEventListener('pointerdown', (e) => {
    if (!walkHud.classList.contains('open')) return;
    if (walkHud.contains(e.target) || walkFab.contains(e.target)) return;
    walkHud.classList.remove('open');
    walkFab.setAttribute('aria-expanded', 'false');
  });
}

const initialView = (requested === 'overview' || (requested && ZONE_BY_ID[requested]))
  ? requested
  : 'overview';

ui.setActiveZone(initialView);
applyTheme(0);
renderer.compile(scene, camera);
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (initialView === 'overview' && !isCoarsePointer() && !reducedMotion) {
  // Desktop intro: ease in from higher up, then stop at the overview.
  camera.position.set(1040, 940, 1360);
  controls.target.set(20, 0, 50);
  controls.update();
  viewZone('overview', 2.6);
} else {
  viewZone(initialView, 1.0);
}
const roam = initRoam({
  scene,
  camera,
  controls,
  city,
  ROADS,
  shoreX,
  safeWalkSpot,
  huntApproachSpot,
  isCoarsePointer,
  exitWalk,
  walkPos: () => ({ x: walk.pos.x, z: walk.pos.z }),
  resetFov: () => resetFov(),
  onLeaveStage: () => {
    if (concertActive) exitConcert();
    else closeStageUi();
  },
  track,
  toast: (msg) => ui.toast(msg),
  stopMotion: () => {
    flight.active = false;
    setTour(false);
  },
});

animate();

// First-visit card: how to move around the city.
const START_CARD_KEY = 'chennai-start-card-v1';
const startCard = document.getElementById('start-card');
if (startCard) {
  const coarse = isCoarsePointer();
  const startTitle = document.getElementById('start-title');
  const startText = document.getElementById('start-text');
  const startAlt = document.getElementById('start-alt');
  if (startTitle) startTitle.textContent = coarse ? 'Double-tap to walk.' : 'Double-click to walk.';
  if (startText) {
    startText.textContent = coarse
      ? 'Double-tap an empty spot on the map. You will be teleported there and can walk from there.'
      : 'Double-click an empty spot on the map. You will be teleported there and can walk from there.';
  }
  if (startAlt) {
    startAlt.textContent = coarse
      ? 'Drag to look around. Joystick to move. The camera button shares this view.'
      : 'WASD / arrows to move. Drag to look. The camera button shares this view.';
  }
  const closeStartCard = () => {
    startCard.hidden = true;
    try { localStorage.setItem(START_CARD_KEY, '1'); } catch (e) { /* private mode */ }
  };
  const startDone = document.getElementById('start-done');
  if (startDone) startDone.addEventListener('click', closeStartCard);
  const startClose = document.getElementById('start-close');
  if (startClose) startClose.addEventListener('click', closeStartCard);
  startCard.addEventListener('click', (e) => {
    if (e.target === startCard) closeStartCard();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !startCard.hidden) closeStartCard();
  });
  try {
    if (!localStorage.getItem(START_CARD_KEY)) {
      setTimeout(() => {
        if (!walk.active && !concertActive) startCard.hidden = false;
      }, 1400);
    }
  } catch (e) { /* private mode */ }
}

// ?board=<slot-id> deep-links a board preview from the rate card.
const boardParam = params.get('board');
if (boardParam && SLOT_BY_ID[boardParam]) {
  const slot = SLOT_BY_ID[boardParam];
  activeView = slot.zoneId;
  ui.setActiveZone(slot.zoneId);
  setTimeout(() => selectSlot(slot), 500);
  track('preview_board', { slot: slot.id, tier: slot.tier, zone: slot.zoneId });
}

const bazaarParam = params.get('bazaar') === '1' || params.get('place') === 'bazaar';
if (bazaarParam) {
  setTimeout(() => {
    activeView = 'overview';
    ui.setActiveZone('overview');
    flyTo([0, 92, 632], [0, 6, 500], 1.3);
    ui.toast('Virtual Bazaar — tap the bazaar to open a shop.');
    track('view_bazaar');
  }, 400);
}

if (params.get('concert') === '1') {
  setTimeout(() => viewConcert(), 500);
}

const visitId = params.get('visit');
if (visitId) {
  const spot = VISIT_SPOTS.find((s) => s.id === visitId);
  if (spot) {
    setTimeout(() => {
      flyTo([spot.x + 80, 95, spot.z + 95], [spot.x, 12, spot.z], 1.4);
      setTimeout(() => openVisitModal(spot, { fromLink: true }), 2300);
    }, 900);
  }
}

track('view_city', {
  view: initialView,
  width: window.innerWidth,
  height: window.innerHeight,
});

// expose a tiny bit for debugging / screenshots
window.__chennai = {
  scene,
  camera,
  renderer,
  controls,
  billboards,
  traffic,
  city,
  landmarks,
  pins: pinLayer,
  pinUI,
  myChennai,
  roam,
  walk,
  huntStart: (hunt) => startHunt(hunt),
  huntForm: (spot) => openHuntComposer(spot),
  huntPost: () => postHuntDraft(),
  updateMyPinBtn,
  updateVisitPrompt,
  updateExperiencePrompt,
  authUI,
  openPin: (id) => openPin(id),
  openBazaar: () => openBazaarPage(),
  confirmAction: (opts) => askConfirm(opts),
  stage: {
    open: () => enterConcert(),
    close: () => exitConcert(),
    share: () => openStageShare(),
    request: () => openStageRequest(),
    source: () => activeStageSource(),
    box: () => stageScreenBox(),
    invite: (url) => stageInviteLink(url),
    error: (code) => showStageError(code, parseStageUrl(activeStageSource())),
  },
  openFlat: () => myChennai.openFlat(),
  raycastAt: (x, y) => {
    const ndc = new THREE.Vector2((x / window.innerWidth) * 2 - 1, -(y / window.innerHeight) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const flat = raycaster.intersectObjects(landmarks.flatTargets || [landmarks.flatWindow], false)[0];
    const board = raycaster.intersectObjects(billboards.hits, false)[0];
    const pin = raycaster.intersectObjects(pinLayer.visibleHits(), false)[0];
    return {
      flat: flat ? +flat.distance.toFixed(2) : null,
      board: board ? +board.distance.toFixed(2) : null,
      pin: pin ? +pin.distance.toFixed(2) : null,
    };
  },
  startPinMode: () => requestPinPlacement(),
  getPins: () => pinLayer.all(),
  stats: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, geometries: renderer.info.memory.geometries }),
  getFlight: () => ({
    active: flight.active,
    t: flight.t,
    toPos: flight.toPos.toArray(),
    toTarget: flight.toTarget.toArray(),
  }),
  getState: () => ({ selectedId, hoverId, activeView, tourOn, rotateOn, nightFactor, pinMode }),
  openSlot: (id) => selectSlot(SLOT_BY_ID[id]),
  zoom: (factor) => zoomBy(factor),
  setView: (id) => viewZone(id, 0.01),
  setNight: (on) => {
    nightTarget = on ? 1 : 0;
    nightFactor = nightTarget;
    applyTheme(nightFactor);
    ui.setNightUI(on);
  },
};

// deep links: ?stage=<token> opens the auditorium and plays; ?pin=<id> focuses a
// pin; ?mode=pin opens placement mode.
const stageParam = params.get('stage');
if (stageParam) startStageInvite(stageParam);
const dropParam = params.get('drop');
if (dropParam) startHuntGuide(dropParam);
const pinParam = params.get('pin');
const modeParam = params.get('mode');
if (pinParam) {
  let pin = pinLayer.find(pinParam);
  if (!pin) {
    const template = templateFor(params.get('t') || 'chilling');
    const rawX = Number(params.get('px'));
    const rawZ = Number(params.get('pz'));
    const x = Number.isFinite(rawX) && rawX > -600 && rawX < 460 ? rawX : 250;
    const z = Number.isFinite(rawZ) && rawZ > -500 && rawZ < 500 ? rawZ : 100;
    pin = {
      id: pinParam,
      template: template.id,
      name: (params.get('n') || 'Anonymous').slice(0, 24),
      note: (params.get('note') || '').slice(0, 400),
      avatarUrl: (params.get('av') || '').slice(0, 500),
      x,
      z,
      zone: (params.get('pzone') || zoneForPoint(x, z)).slice(0, 40),
      createdAt: Number(params.get('ts')) || Date.now(),
      shared: true,
    };
    pinLayer.add(pin);
    track('pin_shared_open', { template: pin.template, zone: pin.zone });
  }
  const linkedHunt = parseHunt(pin.note);
  const isSecretPin = !!linkedHunt || pin.template === 'secret';
  if (isSecretPin) {
    // Never auto-open a secret drop. Opening a shared card must not show the
    // pin card, its location or its message - the finder has to spot the gold
    // key in the city and open it themselves.
    track('hunt_link_open', { zone: pin.zone });
  } else if (isSignedIn()) {
    setTimeout(() => openPin(pin.id), 2000);
  } else {
    pendingPinId = pin.id;
    setTimeout(() => authUI.openSignup({ reason: 'pin-link' }), 1600);
  }
} else if (modeParam === 'pin') {
  setTimeout(() => startPinPlacement(), 1600);
} else if (modeParam === 'secret') {
  setTimeout(() => requestHuntPlacement(), 1600);
} else if (params.get('join')) {
  setTimeout(() => authUI.openSignup({ reason: 'join' }), 1600);
} else if (params.get('home')) {
  const homeName = (params.get('n') || '').slice(0, 24);
  const homeId = params.get('h') || '';
  const homeBike = params.get('bike') === '1';
  const homeCar = params.get('car') === '1';
  setTimeout(() => {
    if (homeId) landmarks.setActiveHome(homeId);
    const ah = landmarks.getActiveHome();
    myChennai.setHomeInfo({ label: ah.name, flat: ah.flat });
    if (homeName) landmarks.setFlatName(homeName);
    landmarks.setRewards({ bike: homeBike, car: homeCar });
    lookOutsideFlat();
    setTimeout(() => myChennai.openSharedHome(homeName), 1100);
  }, 1600);
}

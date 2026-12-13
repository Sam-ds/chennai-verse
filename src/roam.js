// Free roam: drive the city in the car. No orders, no routes, no
// destinations — just the arcade controls, the real flyovers and collision
// with buildings and the sea.
import * as THREE from 'three';
import { preloadVehicle } from './models.js?v=7';

const VEHICLES = {
  car: {
    url: './assets/models/car.glb',
    node: 'root',
    length: 4.5,
    yaw: Math.PI,
    wheels: ['fl_0', 'fr_1', 'rl_6', 'rr_7'],
    lean: 0,
    label: 'Car',
  },
};

const DECK_H = 12.2;
const RAMP_ANGLES = [Math.PI / 4, (3 * Math.PI) / 4, (-3 * Math.PI) / 4, -Math.PI / 4];
const KATHI = { x: -230, z: 240, ring: 26, base: 52 };
const LIMITS = { x0: -510, x1: 310, z0: -330, z1: 850 };

function smooth01(t) {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

// Kathipara ring + diagonal ramps; Gemini deck with a heading gate so a road
// passing underneath stays on the ground.
function bridgeHeight(x, z, along = 1) {
  let h = 0;
  const dxk = x - KATHI.x;
  const dzk = z - KATHI.z;
  const dk = Math.hypot(dxk, dzk);
  if (dk >= 20 && dk <= 31.5) {
    h = DECK_H;
  } else if (dk > 26 && dk < KATHI.base) {
    for (const a of RAMP_ANGLES) {
      const ux = Math.cos(a);
      const uz = Math.sin(a);
      const t = dxk * ux + dzk * uz;
      if (t < 26 || t > KATHI.base) continue;
      const s = -dxk * uz + dzk * ux;
      if (Math.abs(s) > 6) continue;
      const rise = (DECK_H * (KATHI.base - t)) / (KATHI.base - 26);
      h = Math.max(h, rise * smooth01((6 - Math.abs(s)) / 1.6));
    }
  }

  const gx = -70;
  const z0 = -88;
  const z1 = 8;
  const halfW = 7;
  const gxa = Math.abs(x - gx);
  if (gxa < halfW + 2.5) {
    let gh = 0;
    if (z >= z0 && z <= z1) gh = DECK_H;
    else if (z > z1 && z < z1 + 24) gh = DECK_H * (1 - (z - z1) / 24);
    else if (z < z0 && z > z0 - 24) gh = DECK_H * (1 - (z0 - z) / 24);
    if (gh > 0) {
      gh *= smooth01((halfW + 2.5 - gxa) / 1.5) * smooth01((along - 0.35) / 0.3);
      h = Math.max(h, gh);
    }
  }
  return h;
}

function buildFallback() {
  const g = new THREE.Group();
  const body = new THREE.MeshStandardMaterial({ color: '#2f4a5a', roughness: 0.6 });
  const glass = new THREE.MeshStandardMaterial({ color: '#18232b', roughness: 0.3 });
  const dark = new THREE.MeshStandardMaterial({ color: '#1e2329', roughness: 0.8 });
  const shell = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.7, 4), body);
  shell.position.y = 0.75;
  g.add(shell);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.55, 1.9), glass);
  cabin.position.set(0, 1.32, -0.1);
  g.add(cabin);
  for (const x of [-0.82, 0.82]) {
    for (const z of [-1.25, 1.25]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.28, 12), dark);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(x, 0.34, z);
      g.add(wheel);
    }
  }
  g.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = false;
      o.receiveShadow = false;
    }
  });
  return g;
}

export function initRoam(ctx) {
  const { scene, camera, controls, city, ROADS, shoreX, safeWalkSpot, isCoarsePointer, exitWalk, track } = ctx;

  const hud = document.getElementById('roam-hud');
  const speedEl = document.getElementById('roam-speed');
  const vehicleEl = document.getElementById('roam-vehicle');
  const touch = document.getElementById('roam-touch');
  const gasBtn = document.getElementById('roam-gas');
  const exitBtn = document.getElementById('roam-exit');
  const carBtn = document.getElementById('btn-roam-car');
  const viewBtn = document.getElementById('roam-view');
  const musicPick = document.getElementById('roam-music-pick');
  const musicBar = document.getElementById('roam-music');
  const musicTitle = document.getElementById('roam-music-title');
  const musicPlay = document.getElementById('roam-music-play');
  const musicNext = document.getElementById('roam-music-next');
  const musicClose = document.getElementById('roam-music-close');
  const musicInput = document.getElementById('roam-music-input');
  const cabin = document.getElementById('roam-cabin');
  const cabinGear = document.getElementById('roam-cabin-gear');
  const cabinSpeed = document.getElementById('roam-cabin-speed');
  const cabinTitle = document.getElementById('roam-cabin-title');
  const cabinPlay = document.getElementById('roam-cabin-play');
  const cabinNext = document.getElementById('roam-cabin-next');
  const cabinPick = document.getElementById('roam-cabin-pick');
  const cabinView = document.getElementById('roam-cabin-view');
  const cabinExit = document.getElementById('roam-cabin-exit');
  const cabinNeedle = document.getElementById('roam-cabin-needle');
  const driftEl = document.getElementById('roam-drift');
  const cabinDriftEl = document.getElementById('roam-cabin-drift');
  const gearEl = document.getElementById('roam-gear');
  const reverseBtn = document.getElementById('roam-reverse');
  const hornBtn = document.getElementById('roam-horn');
  const hornHud = document.getElementById('roam-horn-hud');

  const MAX_SPEED = 24;
  const MAX_REVERSE = 11;
  const SPEED_DISPLAY = 1.35;
  // Hold GO (or reverse) plus a turn for this many seconds and the car breaks
  // into a drift. One number to tune how long it takes.
  const DRIFT_HOLD = 3;

  const state = {
    active: false,
    kind: 'car',
    view: 'chase',
    x: 0,
    z: 0,
    angle: 0,
    speed: 0,
    steer: 0,
    gas: false,
    reverse: false,
    lean: 0,
    drift: 0,
    driftHold: 0,
    prev: null,
  };
  const models = { car: null };
  const loading = { car: false };
  const glassMats = new Set();
  let fallback = null;

  function hitsBuilding(x, z, pad = 1.2) {
    const list = city.footprints || [];
    for (const f of list) {
      if (Math.hypot(x - f.x, z - f.z) > (f.r || 0) + pad + 2) continue;
      const c = Math.cos(f.rot || 0);
      const s = Math.sin(f.rot || 0);
      const dx = x - f.x;
      const dz = z - f.z;
      const lx = dx * c + dz * s;
      const lz = -dx * s + dz * c;
      if (Math.abs(lx) < (f.w || 4) / 2 + pad && Math.abs(lz) < (f.d || 4) / 2 + pad) return true;
    }
    return false;
  }

  function canDriveTo(x, z) {
    if (x < LIMITS.x0 || x > LIMITS.x1 || z < LIMITS.z0 || z > LIMITS.z1) return false;
    if (x > shoreX(z) - 8) return false;
    return !hitsBuilding(x, z, 1.2);
  }

  function nearestRoad(x, z) {
    let best = null;
    let bestD = Infinity;
    for (const road of ROADS) {
      const pts = road.points;
      for (let i = 0; i < pts.length - 1; i++) {
        const [ax, az] = pts[i];
        const [bx, bz] = pts[i + 1];
        const dx = bx - ax;
        const dz = bz - az;
        const len2 = dx * dx + dz * dz || 1;
        let t = ((x - ax) * dx + (z - az) * dz) / len2;
        t = Math.max(0, Math.min(1, t));
        const px = ax + dx * t;
        const pz = az + dz * t;
        const d = Math.hypot(x - px, z - pz);
        if (d < bestD) {
          bestD = d;
          best = { x: px, z: pz };
        }
      }
    }
    return best;
  }

  function ensureModel(kind) {
    const cfg = VEHICLES[kind];
    if (!cfg || models[kind] || loading[kind]) return;
    loading[kind] = true;
    preloadVehicle(cfg.url, {
      node: cfg.node,
      length: cfg.length,
      yaw: cfg.yaw,
      exclude: cfg.exclude,
      wheels: cfg.wheels,
      name: `roam-${kind}`,
    }).then((model) => {
      loading[kind] = false;
      if (!model) return;
      model.userData.leanFactor = cfg.lean;
      model.visible = false;
      model.traverse((o) => {
        if (!o.isMesh) return;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) {
          if (m && m.name === 'window') {
            m.userData.baseOpacity = m.opacity;
            glassMats.add(m);
          }
        }
      });
      models[kind] = model;
      scene.add(model);
      if (state.active && state.kind === kind) {
        applyModel();
        applyView();
      }
    });
  }

  function applyModel() {
    const model = models[state.kind];
    const inside = state.active && state.view === 'inside';
    for (const key of Object.keys(models)) {
      // The 3D car body is hidden from the driver's seat, so the hood and roof
      // do not block the view. The cabin dashboard overlay replaces it.
      if (models[key]) models[key].visible = state.active && !inside && key === state.kind;
    }
    if (!fallback) {
      fallback = buildFallback();
      fallback.visible = false;
      scene.add(fallback);
    }
    fallback.visible = state.active && !inside && !model;
    if (model && state.active) {
      model.position.set(state.x, bridgeHeight(state.x, state.z), state.z);
      // While drifting the body yaws out of the turn instead of tracking it.
      model.rotation.y = Math.PI / 2 - state.angle - state.drift * state.steer * 0.42;
    }
    if (vehicleEl) vehicleEl.textContent = VEHICLES[state.kind].label;
    if (hud) hud.dataset.kind = state.kind;
  }

  function placeVehicle(y, dt = 1 / 60) {
    const model = models[state.kind];
    if (model) {
      model.position.set(state.x, y, state.z);
      model.rotation.y = Math.PI / 2 - state.angle - state.drift * state.steer * 0.42;
      const lean = model.userData.lean;
      if (lean) {
        const factor = model.userData.leanFactor || 0;
        const target = -state.steer * factor * Math.min(1, state.speed / 24)
          - state.drift * state.steer * 0.14;
        state.lean += (target - state.lean) * Math.min(1, dt * 5);
        lean.rotation.z = state.lean;
      }
      const wheels = model.userData.wheels;
      if (wheels) {
        const dist = state.speed * dt;
        for (const wheel of wheels) {
          wheel.rotation.x += dist / (wheel.userData.radius || 0.33);
        }
      }
    }
    if (fallback && fallback.visible) {
      fallback.position.set(state.x, y + 0.17, state.z);
      fallback.rotation.y = Math.PI / 2 - state.angle;
    }
  }

  function positionCamera(y) {
    const fx = Math.cos(state.angle);
    const fz = Math.sin(state.angle);
    if (state.view === 'inside') {
      const rx = -Math.sin(state.angle);
      const rz = Math.cos(state.angle);
      const px = state.x + rx * 0.3 + fx * 0.12;
      const pz = state.z + rz * 0.3 + fz * 0.12;
      const py = y + 1.24;
      camera.position.set(px, py, pz);
      const look = new THREE.Vector3(px + fx * 20, py - 0.55, pz + fz * 20);
      controls.target.copy(look);
      camera.lookAt(look);
      return;
    }
    const cx = state.x - fx * (19 + state.drift * 3.5);
    const cz = state.z - fz * (19 + state.drift * 3.5);
    camera.position.set(cx, y + 9.5 + state.drift * 1.4, cz);
    const look = new THREE.Vector3(
      state.x + fx * 12,
      y + 1.7,
      state.z + fz * 12,
    );
    controls.target.copy(look);
    camera.lookAt(look);
  }

  function applyView() {
    const inside = state.view === 'inside';
    document.body.classList.toggle('roaming-inside', state.active && inside);
    if (viewBtn) viewBtn.textContent = inside ? 'Outside' : 'Inside';
    if (cabinView) cabinView.textContent = inside ? 'Outside' : 'Inside';
    if (hud) hud.hidden = !state.active || inside;
    if (cabin) cabin.hidden = !state.active || !inside;
    if (musicBar) musicBar.hidden = !state.active;
    if (cabinTitle) cabinTitle.textContent = tracks.length && musicTitle ? musicTitle.textContent : 'No music yet';
    if (cabinPlay) cabinPlay.textContent = audio.paused ? '▶' : '❚❚';
    for (const m of glassMats) {
      m.opacity = inside ? 0.1 : (m.userData.baseOpacity ?? 0.95);
    }
    if (state.active) positionCamera(bridgeHeight(state.x, state.z, Math.abs(Math.sin(state.angle))));
  }

  function start(kind = 'car') {
    if (!VEHICLES[kind]) kind = 'car';
    let fromWalk = null;
    if (walkActive()) {
      fromWalk = ctx.walkPos ? ctx.walkPos() : null;
      try {
        exitWalk();
      } catch {
        return;
      }
    }
    if (state.active) {
      state.kind = kind;
      state.lean = 0;
      applyModel();
      return;
    }
    if (ctx.onLeaveStage) ctx.onLeaveStage();
    if (ctx.stopMotion) ctx.stopMotion();
    state.active = true;
    state.kind = kind;
    const spot = fromWalk
      ? safeWalkSpot(fromWalk.x, fromWalk.z)
      : safeWalkSpot(controls.target.x, controls.target.z);
    if (ctx.huntApproachSpot) {
      const approach = ctx.huntApproachSpot(spot.x, spot.z);
      if (approach) {
        spot.x = approach.x;
        spot.z = approach.z;
      }
    }
    state.x = spot.x;
    state.z = spot.z;
    if (!canDriveTo(state.x, state.z)) {
      const road = nearestRoad(state.x, state.z);
      if (road) {
        state.x = road.x;
        state.z = road.z;
      }
    }
    state.angle = Math.atan2(controls.target.z - camera.position.z, controls.target.x - camera.position.x);
    state.speed = 0;
    state.steer = 0;
    state.gas = false;
    state.reverse = false;
    state.lean = 0;
    state.drift = 0;
    state.driftHold = 0;
    document.body.classList.remove('drifting');
    if (driftEl) driftEl.hidden = true;
    if (cabinDriftEl) cabinDriftEl.hidden = true;
    state.prev = {
      pos: camera.position.clone(),
      target: controls.target.clone(),
      enabled: controls.enabled,
    };
    controls.enabled = false;
    document.body.classList.add('roaming');
    if (hud) hud.hidden = false;
    if (touch) {
      const showTouch = isCoarsePointer() || (navigator.maxTouchPoints || 0) > 0;
      touch.hidden = false;
      touch.style.display = showTouch ? 'flex' : 'none';
    }
    ensureModel(kind);
    applyModel();
    placeVehicle(bridgeHeight(state.x, state.z), 0);
    applyView();
    if (musicBar) musicBar.hidden = false;
    if (track) track('roam_start', { kind });
  }

  function exit() {
    if (!state.active) return;
    state.active = false;
    document.body.classList.remove('roaming');
    document.body.classList.remove('roaming-inside');
    if (hud) hud.hidden = true;
    if (cabin) cabin.hidden = true;
    if (touch) {
      touch.style.display = 'none';
      touch.hidden = true;
    }
    if (musicBar) musicBar.hidden = true;
    if (audio) audio.pause();
    for (const m of glassMats) m.opacity = m.userData.baseOpacity ?? 0.95;
    state.gas = false;
    state.reverse = false;
    state.steer = 0;
    state.drift = 0;
    state.driftHold = 0;
    document.body.classList.remove('drifting');
    if (driftEl) driftEl.hidden = true;
    if (cabinDriftEl) cabinDriftEl.hidden = true;
    for (const key of Object.keys(models)) {
      if (models[key]) models[key].visible = false;
    }
    if (fallback) fallback.visible = false;
    // Stay where the car stopped: park the orbit camera just behind the vehicle
    // instead of snapping back to the pre-drive view. The map's 55-unit minimum
    // zoom would otherwise fling the camera away on the next update.
    if (ctx.stopMotion) ctx.stopMotion();
    const groundY = bridgeHeight(state.x, state.z);
    const fx = Math.cos(state.angle);
    const fz = Math.sin(state.angle);
    controls.minDistance = Math.min(controls.minDistance, 16);
    controls.enabled = true;
    state.prev = null;
    camera.position.set(state.x - fx * 14, groundY + 7.5, state.z - fz * 14);
    controls.target.set(state.x, groundY + 1.4, state.z);
    camera.lookAt(controls.target);
    controls.update();
    if (ctx.resetFov) ctx.resetFov();
    if (track) track('roam_exit');
  }

  function update(dt) {
    if (!state.active) return;
    const targetSpeed = state.gas ? MAX_SPEED : (state.reverse ? -MAX_REVERSE : 0);
    const accel = state.gas ? 1.0 : (state.reverse ? 1.5 : 2.2);
    state.speed += (targetSpeed - state.speed) * Math.min(1, dt * accel);

    // Drift build-up: throttle (either direction) plus a held turn.
    const turning = state.steer !== 0 && (state.gas || state.reverse) && Math.abs(state.speed) > 5;
    state.driftHold = turning ? state.driftHold + dt : Math.max(0, state.driftHold - dt * 3);
    const wantDrift = state.driftHold >= DRIFT_HOLD ? 1 : 0;
    state.drift += (wantDrift - state.drift) * Math.min(1, dt * 3);
    if (state.drift > 0.02) {
      // Drifting scrubs a little speed, like real tyres.
      state.speed -= state.speed * state.drift * 0.3 * dt;
    }

    const steerRate = 2.4 * Math.min(1, Math.abs(state.speed) / 20) * (1 + state.drift * 0.75);
    const steerDir = state.speed < -0.4 ? -1 : 1;
    state.angle += state.steer * steerRate * steerDir * dt;

    const travel = state.speed * dt;
    const steps = Math.max(1, Math.ceil(Math.abs(travel) / 1.5));
    const sdt = dt / steps;
    for (let i = 0; i < steps; i++) {
      const nx = state.x + Math.cos(state.angle) * state.speed * sdt;
      if (canDriveTo(nx, state.z)) state.x = nx;
      else state.speed *= 0.55;
      const nz = state.z + Math.sin(state.angle) * state.speed * sdt;
      if (canDriveTo(state.x, nz)) state.z = nz;
      else state.speed *= 0.55;
    }

    const y = bridgeHeight(state.x, state.z, Math.abs(Math.sin(state.angle)));
    placeVehicle(y, dt);
    positionCamera(y);
    const kmh = Math.round(Math.abs(state.speed) * SPEED_DISPLAY);
    const gear = state.speed < -0.3 ? 'R' : 'D';
    if (speedEl) speedEl.textContent = String(kmh);
    if (cabinSpeed) cabinSpeed.textContent = String(kmh);
    if (gearEl) gearEl.textContent = gear;
    if (cabinGear) cabinGear.textContent = gear;
    if (cabinNeedle) {
      const pct = Math.min(1, Math.abs(state.speed) / MAX_SPEED);
      cabinNeedle.style.transform = `rotate(${-120 + pct * 240}deg)`;
    }
    const drifting = state.drift > 0.35;
    if (driftEl) driftEl.hidden = !drifting;
    if (cabinDriftEl) cabinDriftEl.hidden = !drifting;
    document.body.classList.toggle('drifting', drifting);
  }

  function walkActive() {
    return !!document.body.classList.contains('walking');
  }

  document.querySelectorAll('.roam-btn[data-steer]').forEach((btn) => {
    const dir = Number(btn.dataset.steer);
    const on = (e) => {
      e.preventDefault();
      state.steer = dir;
    };
    const off = () => {
      if (state.steer === dir) state.steer = 0;
    };
    btn.addEventListener('pointerdown', on);
    btn.addEventListener('pointerup', off);
    btn.addEventListener('pointercancel', off);
    btn.addEventListener('pointerleave', off);
  });
  if (gasBtn) {
    gasBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      state.reverse = false;
      state.gas = true;
    });
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) {
      gasBtn.addEventListener(ev, () => {
        state.gas = false;
      });
    }
  }
  if (reverseBtn) {
    reverseBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      state.gas = false;
      state.reverse = true;
    });
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) {
      reverseBtn.addEventListener(ev, () => {
        state.reverse = false;
      });
    }
  }
  if (exitBtn) exitBtn.addEventListener('click', exit);
  if (carBtn) carBtn.addEventListener('click', () => start('car'));
  const toggleView = () => {
    state.view = state.view === 'inside' ? 'chase' : 'inside';
    applyModel();
    applyView();
  };
  if (viewBtn) viewBtn.addEventListener('click', toggleView);
  if (cabinView) cabinView.addEventListener('click', toggleView);
  if (cabinExit) cabinExit.addEventListener('click', exit);
  if (hornBtn) hornBtn.addEventListener('click', honk);
  if (hornHud) hornHud.addEventListener('click', honk);

  // Local music: files stay on the device, played through object URLs.
  const audio = new Audio();
  audio.preload = 'metadata';
  let hornCtx = null;
  let tracks = [];
  let trackIndex = 0;
  let trackUrl = null;

  function honk() {
    try {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (AudioCtor && !hornCtx) hornCtx = new AudioCtor();
      if (hornCtx) {
        if (hornCtx.state === 'suspended') hornCtx.resume();
        const now = hornCtx.currentTime;
        const gain = hornCtx.createGain();
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(0.12, now + 0.015);
        gain.gain.setValueAtTime(0.12, now + 0.16);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
        gain.connect(hornCtx.destination);
        for (const freq of [392, 494]) {
          const osc = hornCtx.createOscillator();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(freq, now);
          osc.connect(gain);
          osc.start(now);
          osc.stop(now + 0.32);
        }
      }
    } catch (e) { /* audio may be unavailable */ }
    if (ctx.toast) ctx.toast('Honk!', 1200);
  }

  function updateMusicUI() {
    const label = audio.paused ? '▶' : '❚❚';
    if (musicPlay) musicPlay.textContent = label;
    if (cabinPlay) cabinPlay.textContent = label;
  }

  function playMusic() {
    const result = audio.play();
    if (result && result.catch) result.catch(() => updateMusicUI());
  }

  function setTrack(index, autoplay = true) {
    if (!tracks.length) return;
    trackIndex = ((index % tracks.length) + tracks.length) % tracks.length;
    if (trackUrl) URL.revokeObjectURL(trackUrl);
    trackUrl = URL.createObjectURL(tracks[trackIndex]);
    audio.src = trackUrl;
    const name = (tracks[trackIndex].name || 'Song').replace(/\.[^.]+$/, '') || 'Song';
    if (musicTitle) musicTitle.textContent = name;
    if (cabinTitle) cabinTitle.textContent = name;
    if (musicBar) musicBar.hidden = false;
    if (autoplay) playMusic();
    updateMusicUI();
  }

  function stopMusic(clear) {
    audio.pause();
    if (clear) {
      tracks = [];
      trackIndex = 0;
      if (trackUrl) {
        URL.revokeObjectURL(trackUrl);
        trackUrl = null;
      }
      audio.removeAttribute('src');
      audio.load();
      if (musicBar) musicBar.hidden = !state.active;
      if (musicTitle) musicTitle.textContent = 'No music yet';
      if (cabinTitle) cabinTitle.textContent = 'No music yet';
    }
    updateMusicUI();
  }

  audio.addEventListener('play', updateMusicUI);
  audio.addEventListener('pause', updateMusicUI);
  audio.addEventListener('ended', () => {
    if (tracks.length > 1) setTrack(trackIndex + 1, true);
    else updateMusicUI();
  });

  if (musicPick && musicInput) {
    musicPick.addEventListener('click', () => musicInput.click());
  }
  if (cabinPick && musicInput) {
    cabinPick.addEventListener('click', () => musicInput.click());
  }
  if (musicInput) {
    musicInput.addEventListener('change', () => {
      const files = Array.from(musicInput.files || []);
      if (!files.length) return;
      tracks = files;
      setTrack(0, true);
      musicInput.value = '';
    });
  }
  const togglePlay = () => {
    if (!tracks.length) return;
    if (audio.paused) playMusic();
    else audio.pause();
  };
  const nextTrack = () => {
    if (!tracks.length) return;
    setTrack(trackIndex + 1, true);
  };
  if (musicPlay) musicPlay.addEventListener('click', togglePlay);
  if (cabinPlay) cabinPlay.addEventListener('click', togglePlay);
  if (musicNext) musicNext.addEventListener('click', nextTrack);
  if (cabinNext) cabinNext.addEventListener('click', nextTrack);
  if (musicClose) {
    musicClose.addEventListener('click', () => stopMusic(true));
  }
  window.addEventListener('beforeunload', () => stopMusic(true));

  document.addEventListener('keydown', (e) => {
    if (!state.active) return;
    const key = e.key.toLowerCase();
    if (key === 'a' || key === 'arrowleft') {
      state.steer = -1;
      e.preventDefault();
    } else if (key === 'd' || key === 'arrowright') {
      state.steer = 1;
      e.preventDefault();
    } else if (key === 'w' || key === 'arrowup') {
      state.reverse = false;
      state.gas = true;
      e.preventDefault();
    } else if (key === 's' || key === 'arrowdown') {
      state.gas = false;
      state.reverse = true;
      e.preventDefault();
    } else if (key === 'c') {
      toggleView();
    } else if (key === 'h') {
      honk();
      e.preventDefault();
    } else if (key === 'escape') {
      if (state.view === 'inside') {
        state.view = 'chase';
        applyModel();
        applyView();
        if (ctx.toast) ctx.toast('Outside view. Press Esc again to exit the car.', 2600);
      } else {
        exit();
      }
    }
  });
  document.addEventListener('keyup', (e) => {
    if (!state.active) return;
    const key = e.key.toLowerCase();
    if (key === 'a' || key === 'arrowleft' || key === 'd' || key === 'arrowright') state.steer = 0;
    if (key === 'w' || key === 'arrowup') state.gas = false;
    if (key === 's' || key === 'arrowdown') state.reverse = false;
  });

  return {
    get active() {
      return state.active;
    },
    start,
    exit,
    update,
    state,
    models,
    hitsBuilding,
    canDriveTo,
    bridgeHeight,
  };
}

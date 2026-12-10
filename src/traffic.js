import * as THREE from 'three';
import { ROADS, METRO } from './config.js?v=10';

// ---------------------------------------------------------------------------
// Chennai street traffic — autos, call-taxi cabs, cars and MTC buses.
// Vehicles ping-pong along the existing road polylines, keeping to the left,
// so they read as everyday city movement without needing a traffic sim.
// ---------------------------------------------------------------------------

const matCache = new Map();
function mat(color, opts = {}) {
  const key = `${color}|${opts.emissive ?? ''}|${opts.emissiveI ?? ''}|${opts.rough ?? ''}|${opts.metal ?? ''}`;
  if (matCache.has(key)) return matCache.get(key);
  const m = new THREE.MeshStandardMaterial({
    color,
    roughness: opts.rough ?? 0.72,
    metalness: opts.metal ?? 0.08,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveI ?? 0,
  });
  matCache.set(key, m);
  return m;
}

const headMat = new THREE.MeshStandardMaterial({
  color: '#fff6d8',
  emissive: '#ffefb0',
  emissiveIntensity: 0.35,
  roughness: 0.35,
});
const tailMat = new THREE.MeshStandardMaterial({
  color: '#d6453b',
  emissive: '#ff3b2f',
  emissiveIntensity: 0.28,
  roughness: 0.4,
});

function addBox(g, w, h, d, x, y, z, color, opts = {}) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), opts.material || mat(color, opts));
  m.position.set(x, y, z);
  if (opts.rotY) m.rotation.y = opts.rotY;
  if (opts.rotZ) m.rotation.z = opts.rotZ;
  if (opts.rotX) m.rotation.x = opts.rotX;
  m.castShadow = false;
  m.receiveShadow = false;
  g.add(m);
  return m;
}

function addCyl(g, rt, rb, h, x, y, z, color, seg = 10, opts = {}) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), opts.material || mat(color, opts));
  m.position.set(x, y, z);
  if (opts.rotZ) m.rotation.z = opts.rotZ;
  if (opts.rotX) m.rotation.x = opts.rotX;
  m.castShadow = false;
  m.receiveShadow = false;
  g.add(m);
  return m;
}

function addWheel(g, x, y, z, r = 0.34, w = 0.26) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 10), mat('#1b1c1f', { rough: 0.95 }));
  m.rotation.z = Math.PI / 2;
  m.position.set(x, y, z);
  m.castShadow = false;
  g.add(m);
}

function addLights(g, zFront, zBack, y = 0.8, spread = 0.55) {
  for (const x of [-spread, spread]) {
    addBox(g, 0.26, 0.18, 0.1, x, y, zFront, '#fff6d8', { material: headMat });
    addBox(g, 0.24, 0.16, 0.1, x, y, zBack, '#d6453b', { material: tailMat });
  }
}

function buildAuto() {
  const g = new THREE.Group();
  // Chennai auto-rickshaw: yellow body, black hood, open passenger bay,
  // rounded roof, windscreen, mudguards and a single rear wheel.
  addBox(g, 1.55, 0.72, 2.5, 0, 0.76, 0, '#f2c230');
  addBox(g, 1.5, 0.82, 1.45, 0, 1.5, -0.2, '#23272d');
  addBox(g, 1.7, 0.15, 1.7, 0, 2.02, -0.22, '#f2c230');
  addBox(g, 1.38, 0.5, 0.1, 0, 1.56, 0.55, '#8fb6c9', { rotX: -0.12 });
  addBox(g, 1.38, 0.18, 0.12, 0, 1.22, 0.62, '#14181d');
  addBox(g, 1.3, 0.24, 0.2, 0, 0.68, 1.26, '#2b2b2b');
  addBox(g, 0.42, 0.12, 0.1, 0, 1.9, 0.55, '#f4d06f', { emissive: '#f4d06f', emissiveI: 0.5 });
  addBox(g, 1.48, 0.12, 0.22, 0, 1.08, -0.84, '#11151a');
  addBox(g, 0.18, 0.8, 0.18, -0.72, 1.03, -0.72, '#11151a');
  addBox(g, 0.18, 0.8, 0.18, 0.72, 1.03, -0.72, '#11151a');
  addWheel(g, -0.78, 0.34, 0.9);
  addWheel(g, 0.78, 0.34, 0.9);
  addWheel(g, 0, 0.34, -0.95);
  addLights(g, 1.26, -1.26, 0.82, 0.48);
  return g;
}

function buildCab() {
  const g = new THREE.Group();
  addBox(g, 1.72, 0.6, 3.15, 0, 0.7, 0, '#f6f1e6');
  addBox(g, 1.52, 0.66, 1.5, 0, 1.3, -0.1, '#f6f1e6');
  addBox(g, 1.42, 0.44, 0.1, 0, 1.3, 0.68, '#8fb6c9', { rotX: -0.12 });
  addBox(g, 1.44, 0.4, 0.1, 0, 1.28, -0.88, '#8fb6c9');
  addBox(g, 0.72, 0.22, 0.4, 0, 1.72, -0.1, '#f2c230', { emissive: '#f2c230', emissiveI: 0.2 });
  addBox(g, 0.5, 0.1, 0.12, 0, 1.72, 0.14, '#20242a');
  addBox(g, 0.22, 0.12, 0.32, 0, 1.7, 0.36, '#f2c230');
  addBox(g, 0.12, 0.42, 0.12, -0.82, 1.05, 0.72, '#20242a');
  addBox(g, 0.12, 0.42, 0.12, 0.82, 1.05, 0.72, '#20242a');
  addWheel(g, -0.86, 0.34, 1.0);
  addWheel(g, 0.86, 0.34, 1.0);
  addWheel(g, -0.86, 0.34, -1.0);
  addWheel(g, 0.86, 0.34, -1.0);
  addLights(g, 1.58, -1.58, 0.74, 0.56);
  return g;
}

function buildCar() {
  const g = new THREE.Group();
  const colors = ['#2a9d8f', '#e4572e', '#4c86a8', '#b56576', '#d9cbb5'];
  const body = colors[Math.floor(Math.random() * colors.length)];
  addBox(g, 1.7, 0.62, 3.0, 0, 0.7, 0, body);
  addBox(g, 1.48, 0.58, 1.4, 0, 1.26, -0.1, body);
  addBox(g, 1.38, 0.4, 0.1, 0, 1.25, 0.62, '#8fb6c9', { rotX: -0.12 });
  addBox(g, 1.4, 0.38, 0.1, 0, 1.24, -0.82, '#8fb6c9');
  addWheel(g, -0.84, 0.33, 0.95);
  addWheel(g, 0.84, 0.33, 0.95);
  addWheel(g, -0.84, 0.33, -0.95);
  addWheel(g, 0.84, 0.33, -0.95);
  addLights(g, 1.52, -1.52, 0.72, 0.55);
  return g;
}

function buildBus() {
  const g = new THREE.Group();
  addBox(g, 2.35, 1.6, 5.9, 0, 1.42, 0, '#f2c230');
  addBox(g, 2.4, 0.74, 5.5, 0, 2.1, 0, '#283039');
  addBox(g, 2.48, 0.18, 6.02, 0, 2.56, 0, '#f2c230');
  addBox(g, 2.2, 0.85, 0.1, 0, 1.9, 2.98, '#8fb6c9');
  addBox(g, 2.2, 0.45, 0.12, 0, 1.0, 3.0, '#d6453b');
  addBox(g, 0.8, 0.34, 0.12, 0, 2.32, 3.02, '#f6f1e6');
  addBox(g, 0.55, 0.22, 0.14, 0, 2.32, 3.08, '#20242a');
  addWheel(g, -1.12, 0.4, 2.0, 0.4, 0.3);
  addWheel(g, 1.12, 0.4, 2.0, 0.4, 0.3);
  addWheel(g, -1.12, 0.4, -2.0, 0.4, 0.3);
  addWheel(g, 1.12, 0.4, -2.0, 0.4, 0.3);
  addLights(g, 3.0, -3.0, 0.95, 0.82);
  return g;
}

function buildVehicle(type) {
  if (type === 'cab') return buildCab();
  if (type === 'car') return buildCar();
  if (type === 'bus') return buildBus();
  return buildAuto();
}

// ---------------------------------------------------------------------------
// Road paths
// ---------------------------------------------------------------------------
function makePath(points) {
  const pts = points.map(([x, z]) => ({ x, z }));
  const segs = [];
  let total = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dz) || 0.001;
    segs.push({ a, b, dx, dz, len, start: total });
    total += len;
  }
  return { pts, segs, total };
}

function samplePath(path, distance) {
  let d = ((distance % path.total) + path.total) % path.total;
  let seg = path.segs[path.segs.length - 1];
  for (const s of path.segs) {
    if (d <= s.start + s.len) { seg = s; break; }
  }
  const t = Math.min(1, Math.max(0, (d - seg.start) / seg.len));
  return {
    x: seg.a.x + seg.dx * t,
    z: seg.a.z + seg.dz * t,
    dx: seg.dx / seg.len,
    dz: seg.dz / seg.len,
  };
}

const ROUTE_SPECS = [
  { id: 'beach', count: 3, types: ['auto', 'cab', 'car'], speed: 10.5, lane: 0.22 },
  { id: 'anna', count: 4, types: ['auto', 'cab', 'car', 'bus'], speed: 13.5, lane: 0.2 },
  { id: 'omr', count: 3, types: ['cab', 'bus', 'cab'], speed: 17, lane: 0.2 },
  { id: 'usman', count: 2, types: ['auto', 'cab'], speed: 9, lane: 0.24 },
  { id: 'radhakrishnan', count: 1, types: ['auto'], speed: 10, lane: 0.22 },
  { id: 'poonamallee', count: 2, types: ['cab', 'auto'], speed: 12, lane: 0.2 },
  { id: 'besant_rd', count: 1, types: ['car'], speed: 8, lane: 0.24 },
  { id: 'gst', count: 1, types: ['auto'], speed: 12.5, lane: 0.2 },
];

export function buildTraffic(scene) {
  const group = new THREE.Group();
  group.name = 'traffic';
  scene.add(group);

  const vehicles = [];
  for (const spec of ROUTE_SPECS) {
    const road = ROADS.find((r) => r.id === spec.id);
    if (!road) continue;
    const path = makePath(road.points);
    if (!path.total) continue;
    for (let i = 0; i < spec.count; i++) {
      const type = spec.types[i % spec.types.length];
      const mesh = buildVehicle(type);
      mesh.position.y = 0.04;
      group.add(mesh);
      vehicles.push({
        group: mesh,
        path,
        speed: spec.speed * (0.9 + (i % 3) * 0.08),
        offset: (i / spec.count) * path.total * 2 + vehicles.length * 17.3,
        lane: road.width * spec.lane,
      });
    }
  }

  // moving metro train on the existing elevated viaduct
  const metroGroup = new THREE.Group();
  metroGroup.name = 'metro-train';
  scene.add(metroGroup);
  const metroPath = makePath(METRO.points);
  const metroBodyMat = new THREE.MeshStandardMaterial({ color: '#e8eef0', roughness: 0.45, metalness: 0.25 });
  const metroWindowMat = new THREE.MeshStandardMaterial({
    color: '#8fb6c9', emissive: '#8fb6c9', emissiveIntensity: 0.18, roughness: 0.3,
  });
  for (let car = 0; car < 3; car++) {
    const c = new THREE.Group();
    c.position.z = -car * 11;
    metroGroup.add(c);
    addBox(c, 3.2, 2.6, 9.6, 0, 1.4, 0, '#e8eef0', { material: metroBodyMat });
    addBox(c, 3.3, 0.55, 9.2, 0, 1.55, 0, '#8fb6c9', { material: metroWindowMat });
    addBox(c, 3.35, 0.25, 9.7, 0, 2.75, 0, '#2f7f8a');
    addBox(c, 3.3, 0.2, 9.6, 0, 0.2, 0, '#2b3038');
    for (const [dx, dz] of [[-1.3, 3], [1.3, 3], [-1.3, -3], [1.3, -3]]) {
      addCyl(c, 0.4, 0.4, 0.26, dx, 0.35, dz, '#1b1c1f', 10, { rotZ: Math.PI / 2 });
    }
    addBox(c, 0.25, 0.18, 0.1, -0.85, 0.9, 4.82, '#fff6d8', { material: headMat });
    addBox(c, 0.25, 0.18, 0.1, 0.85, 0.9, 4.82, '#fff6d8', { material: headMat });
    addBox(c, 0.25, 0.16, 0.1, -0.85, 0.9, -4.82, '#d6453b', { material: tailMat });
    addBox(c, 0.25, 0.16, 0.1, 0.85, 0.9, -4.82, '#d6453b', { material: tailMat });
  }
  metroGroup.position.y = METRO.height + 1.1;

  function update(t) {
    for (const v of vehicles) {
      const cycle = v.path.total * 2;
      let d = (v.offset + t * v.speed) % cycle;
      let dir = 1;
      if (d > v.path.total) {
        d = cycle - d;
        dir = -1;
      }
      const p = samplePath(v.path, d);
      // left-hand traffic: offset to the left of the current direction
      const lane = v.lane * dir;
      const x = p.x - p.dz * lane;
      const z = p.z + p.dx * lane;
      v.group.position.set(x, 0.04, z);
      v.group.rotation.y = Math.atan2(p.dx * dir, p.dz * dir);
    }

    if (metroPath.total) {
      const cycle = metroPath.total * 2;
      let d = (22 + t * 19) % cycle;
      let dir = 1;
      if (d > metroPath.total) {
        d = cycle - d;
        dir = -1;
      }
      const p = samplePath(metroPath, d);
      metroGroup.position.set(p.x, METRO.height + 1.1, p.z);
      metroGroup.rotation.y = Math.atan2(p.dx * dir, p.dz * dir);
    }
  }

  function setNight(f) {
    headMat.emissiveIntensity = 0.28 + f * 2.4;
    tailMat.emissiveIntensity = 0.22 + f * 1.8;
    metroWindowMat.emissiveIntensity = 0.18 + f * 1.8;
  }

  update(0);
  return { group, update, setNight, count: vehicles.length, metro: metroGroup };
}

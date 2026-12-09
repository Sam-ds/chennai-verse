import * as THREE from 'three';
import { makeLabelTexture, makeSignTexture, makeGlowTexture, makeClockTexture } from './textures.js?v=3';
import { shoreX, sandWidth } from './config.js?v=2';
import { mulberry32, pick } from './utils.js';

// ---------------------------------------------------------------------------
// Landmark builders. Phase 1 ships Marina Beach; the rest are added one
// neighbourhood at a time (see PLAN.md).
// ---------------------------------------------------------------------------

const matCache = new Map();

function mat(color, opts = {}) {
  const key = `${color}|${opts.rough ?? ''}|${opts.metal ?? ''}|${opts.emissive ?? ''}|${opts.emissiveI ?? ''}|${opts.transparent ? 1 : 0}|${opts.opacity ?? 1}|${opts.side ?? ''}`;
  if (matCache.has(key)) return matCache.get(key);
  const m = new THREE.MeshStandardMaterial({
    color,
    flatShading: opts.flat !== false,
    roughness: opts.rough ?? 0.85,
    metalness: opts.metal ?? 0,
    transparent: !!opts.transparent,
    opacity: opts.opacity ?? 1,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveI ?? 0,
    side: opts.side ?? THREE.FrontSide,
  });
  matCache.set(key, m);
  return m;
}

function finish(mesh) {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function addBox(g, w, h, d, x, y, z, color, opts = {}) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), opts.material || mat(color, opts));
  m.position.set(x, y, z);
  if (opts.rotY) m.rotation.y = opts.rotY;
  if (opts.rotZ) m.rotation.z = opts.rotZ;
  g.add(finish(m));
  return m;
}

function addCyl(g, rt, rb, h, x, y, z, color, seg = 12, opts = {}) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), opts.material || mat(color, opts));
  m.position.set(x, y, z);
  if (opts.rotZ) m.rotation.z = opts.rotZ;
  g.add(finish(m));
  return m;
}

function addCone(g, r, h, x, y, z, color, seg = 12, opts = {}) {
  const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), opts.material || mat(color, opts));
  m.position.set(x, y, z);
  if (opts.rotY) m.rotation.y = opts.rotY;
  g.add(finish(m));
  return m;
}

function addSphere(g, r, x, y, z, color, opts = {}) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, opts.seg ?? 12, opts.seg ?? 8), opts.material || mat(color, opts));
  m.position.set(x, y, z);
  if (opts.scaleY) m.scale.y = opts.scaleY;
  g.add(finish(m));
  return m;
}

function addTorus(g, r, tube, x, y, z, color, opts = {}) {
  const m = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 6, 24), opts.material || mat(color, opts));
  m.position.set(x, y, z);
  m.rotation.x = Math.PI / 2;
  g.add(finish(m));
  return m;
}

function addSign(g, text, w, h, x, y, z, opts = {}) {
  const tex = makeSignTexture(text, opts);
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }),
  );
  m.position.set(x, y, z);
  if (opts.rotY) m.rotation.y = opts.rotY;
  g.add(m);
  return m;
}

function addLabel(scene, text, x, y, z, color) {
  const tex = makeLabelTexture(text, color);
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: true, toneMapped: false }),
  );
  sprite.position.set(x, y, z);
  sprite.scale.set(21, 5.25, 1);
  sprite.renderOrder = 20;
  scene.add(sprite);
  return sprite;
}

// ---------------------------------------------------------------------------
// Marina Beach
// ---------------------------------------------------------------------------
function buildLighthouse(g) {
  // stone plinth
  addCyl(g, 9.2, 10, 1.6, 0, 0.8, 0, '#d8c3a2', 20, { rough: 0.95 });

  const bands = [
    ['#f7f2e6', 4.7],
    ['#d6453b', 4.45],
    ['#f7f2e6', 4.2],
    ['#d6453b', 3.95],
    ['#f7f2e6', 3.7],
    ['#d6453b', 3.45],
    ['#f7f2e6', 3.2],
  ];
  const bh = 3.9;
  let y = 1.6;
  bands.forEach(([color, r], i) => {
    addCyl(g, r - 0.12, r, bh, 0, y + bh / 2, 0, color, 16, { rough: 0.75 });
    y += bh;
  });
  const topY = y;

  // gallery deck
  addCyl(g, 3.5, 3.8, 0.7, 0, topY + 0.35, 0, '#3a3f48', 16, { metal: 0.3, rough: 0.5 });
  addTorus(g, 3.7, 0.14, 0, topY + 1.55, 0, '#3a3f48', { metal: 0.4, rough: 0.4 });
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    addCyl(g, 0.06, 0.06, 1.1, Math.cos(a) * 3.55, topY + 1.1, Math.sin(a) * 3.55, '#3a3f48', 5);
  }

  // lantern room
  const lanternY = topY + 2.6;
  const lanternMat = mat('#bfe8ff', {
    transparent: true, opacity: 0.55, rough: 0.15, metal: 0.1,
    emissive: '#ffe7a8', emissiveI: 0.15,
  });
  addCyl(g, 2.25, 2.35, 3.2, 0, lanternY, 0, '#ffffff', 12, { material: lanternMat });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    addBox(g, 0.12, 3.2, 0.12, Math.cos(a) * 2.28, lanternY, Math.sin(a) * 2.28, '#3a3f48');
  }
  const glowMat = mat('#fff3c4', { emissive: '#ffe7a0', emissiveI: 1.4, rough: 0.4 });
  addSphere(g, 0.85, 0, lanternY, 0, '#fff3c4', { material: glowMat, seg: 10 });

  // roof + finial
  addCone(g, 2.8, 2.5, 0, lanternY + 2.85, 0, '#c93f36', 14, { rough: 0.7 });
  addCyl(g, 0.09, 0.09, 1.6, 0, lanternY + 4.8, 0, '#3a3f48', 5);
  addSphere(g, 0.28, 0, lanternY + 5.55, 0, '#f4d06f', { emissive: '#f4d06f', emissiveI: 0.3, seg: 8 });

  // keeper's cottage
  addBox(g, 10, 4.4, 7.5, 14, 2.2, 5.5, '#f2e6cc');
  addCone(g, 7.4, 3.2, 14, 6.1, 5.5, '#b5533f', 4, { rotY: Math.PI / 4 });
  addBox(g, 1.4, 2.2, 0.24, 14, 1.3, 9.3, '#6d4c33');
  addBox(g, 1.5, 1.3, 0.2, 11, 2.9, 9.3, '#7fa6bd');
  addBox(g, 1.5, 1.3, 0.2, 17, 2.9, 9.3, '#7fa6bd');
  addCyl(g, 1.2, 1.4, 2.2, 18.4, 1.1, 2.2, '#9aa3a5', 8);

  return {
    lanternMat,
    glowMat,
    lightPos: new THREE.Vector3(0, lanternY, 0),
  };
}

function buildLifeguard(g, x, z, rot = 0.2) {
  for (const [sx, sz] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) {
    addCyl(g, 0.16, 0.2, 6.4, sx, 3.2, sz, '#e8dcc4', 6);
  }
  addBox(g, 4.4, 0.4, 4.4, 0, 6.4, 0, '#f2a33c');
  addBox(g, 0.2, 1, 4.4, -2.1, 7, 0, '#f4f1e6');
  addBox(g, 0.2, 1, 4.4, 2.1, 7, 0, '#f4f1e6');
  addBox(g, 4.4, 1, 0.2, 0, 7, -2.1, '#f4f1e6');
  for (const [sx, sz] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) {
    addCyl(g, 0.08, 0.08, 3.2, sx, 8, sz, '#b5533f', 5);
  }
  addCone(g, 3.9, 1.8, 0, 10, 0, '#e4572e', 4, { rotY: Math.PI / 4 });
  // flag
  addCyl(g, 0.06, 0.06, 4, 1.4, 11.4, 0, '#3a3f48', 5);
  addBox(g, 2.4, 1.5, 0.05, 2.6, 12.7, 0, '#f2a33c');
  g.position.set(x, 0, z);
  g.rotation.y = rot;
}

function buildBoat(g, x, z, rot, color) {
  addBox(g, 8.5, 1.2, 2.9, 0, 0.75, 0, color);
  addBox(g, 8.9, 0.5, 2.3, 0, 1.4, 0, '#f2e6cc');
  addCone(g, 1.25, 2.6, 4.9, 0.8, 0, color, 6, { rotZ: -Math.PI / 2 });
  addCyl(g, 0.08, 0.08, 4.6, -0.6, 3.4, 0, '#8a6a4a', 5);
  addBox(g, 3.6, 0.06, 0.06, 1.2, 5.2, 0, '#8a6a4a');
  g.position.set(x, 0, z);
  g.rotation.y = rot;
}

function buildWelcomeArch(g, x, z, rot) {
  addCyl(g, 0.34, 0.42, 9.5, -6, 4.75, 0, '#e4572e', 8);
  addCyl(g, 0.34, 0.42, 9.5, 6, 4.75, 0, '#e4572e', 8);
  addBox(g, 14, 3.4, 0.7, 0, 8.6, 0, '#173a4a');
  addSign(g, 'MARINA BEACH', 12.4, 2.4, 0, 8.6, 0.4, {
    bg: '#123543', fg: '#f4d06f', width: 1024, height: 200,
  });
  addBox(g, 1.2, 1.2, 0.9, 0, 10.6, 0, '#f2a33c');
  g.position.set(x, 0, z);
  g.rotation.y = rot;
}

function addPalm(g, x, z, h, lean, seed) {
  const rnd = mulberry32(seed);
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.46, h, 7),
    mat('#8d6b49', { rough: 0.95 }),
  );
  trunk.position.set(x, h / 2, z);
  trunk.rotation.z = lean;
  g.add(finish(trunk));
  const topX = x - Math.sin(lean) * (h / 2);
  const topY = Math.cos(lean) * h;
  const crown = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.7, 0),
    mat('#4d7f3f', { rough: 1 }),
  );
  crown.position.set(topX, topY, z);
  g.add(finish(crown));
  const frondGeo = new THREE.ConeGeometry(0.62, 4.6, 4);
  frondGeo.scale(1, 1, 0.28);
  const frondMat = mat(pick(rnd, ['#4f8a4a', '#5f9a56', '#3f7a45', '#6aa05a']), { rough: 1 });
  const count = 8;
  for (let i = 0; i < count; i++) {
    const pivot = new THREE.Group();
    pivot.position.set(topX, topY, z);
    pivot.rotation.y = (i / count) * Math.PI * 2 + rnd() * 0.25;
    const frond = new THREE.Mesh(frondGeo, frondMat);
    frond.rotation.z = 1.42 + rnd() * 0.35;
    frond.position.set(0, 0, 0);
    pivot.add(frond);
    g.add(pivot);
    // give the frond mass by offsetting the pivot origin along its length
    frond.position.x = 0;
  }
}

function addTree(g, x, z, s = 1, seed = 1) {
  const rnd = mulberry32(seed);
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2 * s, 0.34 * s, 2.6 * s, 6),
    mat('#7a5a3a', { rough: 1 }),
  );
  trunk.position.set(x, 1.3 * s, z);
  g.add(finish(trunk));
  const colors = ['#4f8a4a', '#5f9a56', '#3f7a45', '#6aa05a'];
  for (let i = 0; i < 3; i++) {
    const r = (1.05 + rnd() * 0.55) * s;
    const crown = new THREE.Mesh(
      new THREE.IcosahedronGeometry(r, 0),
      mat(colors[Math.floor(rnd() * colors.length)], { rough: 1 }),
    );
    crown.position.set(
      x + (rnd() - 0.5) * 1.4 * s,
      (2.7 + rnd() * 1.1) * s,
      z + (rnd() - 0.5) * 1.4 * s,
    );
    g.add(finish(crown));
  }
}

function buildShack(g, x, z, rot, title, bg) {
  addBox(g, 5.4, 2.8, 3.8, 0, 1.4, 0, '#f2e6cc');
  addBox(g, 5.8, 0.3, 4.2, 0, 2.9, 0, bg);
  addBox(g, 5.8, 0.9, 0.25, 0, 3.5, 1.95, '#2c2a25');
  addSign(g, title, 5, 0.8, 0, 3.5, 2.1, {
    bg: '#1c2a2f', fg: '#f6e8c9', width: 640, height: 110, border: false,
  });
  addBox(g, 4.4, 0.7, 0.7, 0, 1.1, 2.05, '#f6f1e6');
  g.position.set(x, 0, z);
  g.rotation.y = rot;
}

function addCrowd(g, seed) {
  const rnd = mulberry32(seed);
  const count = 90;
  const geo = new THREE.CapsuleGeometry(0.23, 0.78, 3, 6);
  geo.translate(0, 0.88, 0);
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0 });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.castShadow = true;
  mesh.receiveShadow = false;
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const palette = ['#e4572e', '#f2a33c', '#f4f1e6', '#2a9d8f', '#b56576', '#4c86a8', '#f4d06f', '#c96f3f'];
  for (let i = 0; i < count; i++) {
    const z = randBetween(rnd, -150, 260);
    const sw = sandWidth(z);
    const sx = shoreX(z);
    const x = sx - sw + 8 + rnd() * Math.max(6, sw - 26);
    dummy.position.set(x, 0.16, z);
    dummy.rotation.y = rnd() * Math.PI * 2;
    dummy.scale.setScalar(0.85 + rnd() * 0.35);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    color.set(palette[Math.floor(rnd() * palette.length)]);
    mesh.setColorAt(i, color);
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  g.add(mesh);
  return mesh;
}

const randBetween = (rnd, a, b) => a + rnd() * (b - a);

// ---------------------------------------------------------------------------
// Virtual rewards — a bike and a car parked outside Marina Residency
// ---------------------------------------------------------------------------
function buildBike(x, z, rotY, color = '#e4572e') {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  const wheelMat = new THREE.MeshStandardMaterial({ color: '#181818', roughness: 0.85, flatShading: true });
  const wheelGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.14, 14);
  for (const dz of [-0.62, 0.62]) {
    const w = new THREE.Mesh(wheelGeo, wheelMat);
    w.rotation.z = Math.PI / 2;
    w.position.set(0, 0.34, dz);
    w.castShadow = true;
    g.add(w);
  }
  const bodyMat = new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.35, flatShading: true });
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.3, 1.0), bodyMat);
  frame.position.set(0, 0.62, 0);
  frame.castShadow = true;
  g.add(frame);
  const tank = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.44), bodyMat);
  tank.position.set(0, 0.84, 0.26);
  g.add(tank);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.14, 0.5), new THREE.MeshStandardMaterial({ color: '#1d1d1d', roughness: 0.9 }));
  seat.position.set(0, 0.84, -0.3);
  g.add(seat);
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.08, 0.08), new THREE.MeshStandardMaterial({ color: '#2a2a2a', metalness: 0.6, roughness: 0.4 }));
  bar.position.set(0, 1.02, 0.55);
  g.add(bar);
  return g;
}

function buildCar(x, z, rotY, color = '#2a9d8f') {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  const bodyMat = new THREE.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0.35, flatShading: true });
  const glassMat = new THREE.MeshStandardMaterial({ color: '#bfe8ff', roughness: 0.2, metalness: 0.2, emissive: new THREE.Color('#22333a'), emissiveIntensity: 0.2 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.55, 3.1), bodyMat);
  body.position.y = 0.62;
  body.castShadow = true;
  g.add(body);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.5, 1.5), glassMat);
  cabin.position.set(0, 1.02, -0.1);
  cabin.castShadow = true;
  g.add(cabin);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.12, 1.5), bodyMat);
  roof.position.set(0, 1.3, -0.1);
  g.add(roof);
  const wheelMat = new THREE.MeshStandardMaterial({ color: '#141414', roughness: 0.85 });
  const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.18, 14);
  for (const dx of [-0.72, 0.72]) {
    for (const dz of [-1.02, 1.02]) {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.rotation.z = Math.PI / 2;
      w.position.set(dx, 0.32, dz);
      w.castShadow = true;
      g.add(w);
    }
  }
  const lightMat = new THREE.MeshStandardMaterial({ color: '#fff2c8', emissive: new THREE.Color('#ffe9a8'), emissiveIntensity: 0.6 });
  for (const dx of [-0.42, 0.42]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.06), lightMat);
    hl.position.set(dx, 0.66, 1.57);
    g.add(hl);
  }
  return g;
}

// ---------------------------------------------------------------------------
// Virtual homes — pick a building/window as "your home"
// ---------------------------------------------------------------------------
export const HOMES = [
  { id: 'marina',    zoneName: 'Marina Beach', name: 'Marina Residency',     flat: '3B',  x: 205,  z: 20,   h: 26, bg: '#173a4a' },
  { id: 'anna',      zoneName: 'Anna Salai',   name: 'Anna Salai Residency', flat: '5A',  x: -98,  z: -50,  h: 30, bg: '#3a2a4a' },
  { id: 'tnagar',    zoneName: 'T. Nagar',     name: 'T. Nagar Residency',   flat: '2C',  x: -156, z: 16,   h: 21, bg: '#4a2a2a' },
  { id: 'omr',       zoneName: 'OMR',          name: 'OMR Residency',        flat: '12A', x: 84,   z: 300,  h: 46, bg: '#1d3a4a' },
  { id: 'central',   zoneName: 'Central',      name: 'Central Residency',    flat: '4B',  x: 118,  z: -294, h: 18, bg: '#2a3a2a' },
  { id: 'kathipara', zoneName: 'Kathipara',    name: 'Kathipara Residency',  flat: '6B',  x: -262, z: 290,  h: 20, bg: '#3a3520' },
  { id: 'mylapore',  zoneName: 'Mylapore',     name: 'Mylapore Residency',   flat: '1A',  x: 150,  z: 142,  h: 15, bg: '#4a2f1a' },
  { id: 'besant',    zoneName: 'Besant Nagar', name: 'Besant Residency',     flat: '7C',  x: 232,  z: 292,  h: 13, bg: '#2a4a3a' },
];

const HOST_W = 26;
const HOST_D = 19;

function buildFlatHome(parent, cfg) {
  const g = new THREE.Group();
  g.name = `home-${cfg.id}`;
  parent.add(g);
  const x = cfg.x;
  const z = cfg.z;
  const front = z + HOST_D / 2 + 0.12;

  addSign(g, cfg.name.toUpperCase(), 11, 1.3, x, 3.5, front + 0.1, {
    bg: cfg.bg, fg: '#f3ead8', width: 1024, height: 140,
  });
  addBox(g, 2.8, 3.2, 0.3, x, 1.6, front + 0.08, '#2a1d15');
  addBox(g, 3.8, 0.3, 1.3, x, 3.35, front + 0.55, '#e4572e');

  const wx = x + 4.5;
  const wy = Math.max(7, Math.min(cfg.h - 5, cfg.h * 0.7 + 0.2));
  const wz = front + 0.35;

  // fallback building mass (hidden inside the city host building when present)
  addBox(g, HOST_W - 2, cfg.h - 0.2, HOST_D - 2, x, (cfg.h - 0.2) / 2, z, '#e6d8bd');

  // --- facade window band: the flat reads as one window in a real building
  const neighbourMat = new THREE.MeshStandardMaterial({
    color: '#42555f',
    emissive: new THREE.Color('#2b3c46'),
    emissiveIntensity: 0.25,
    roughness: 0.35,
    metalness: 0.15,
  });
  const neighbourLitMat = new THREE.MeshStandardMaterial({
    color: '#ffcf8f',
    emissive: new THREE.Color('#ffcf8f'),
    emissiveIntensity: 0.65,
    roughness: 0.4,
  });
  const neighbours = [
    [-14.0, false], [-10.6, true], [-7.2, false],
    [4.6, true], [7.2, false],
  ];
  for (const [dx, lit] of neighbours) {
    addBox(g, 1.5, 1.9, 0.14, wx + dx, wy, front + 0.06, lit ? '#ffcf8f' : '#42555f', {
      material: lit ? neighbourLitMat : neighbourMat,
    });
  }

  // floor ledge above the flat's floor
  addBox(g, 24, 0.3, 1.3, x, wy + 2.15, front + 0.5, '#c9b99b');

  // bay window (the flat)
  addBox(g, 4.8, 3.9, 0.8, wx, wy, wz - 0.2, '#6f4326');
  const flatMat = new THREE.MeshStandardMaterial({
    color: '#bfe8ff',
    emissive: new THREE.Color('#ffcf8f'),
    emissiveIntensity: 0.22,
    roughness: 0.2,
    metalness: 0.1,
  });
  addBox(g, 4.1, 3.1, 0.15, wx, wy, wz + 0.18, '#ffffff', { material: flatMat });
  addBox(g, 0.12, 3.1, 0.2, wx, wy, wz + 0.3, '#3a2a1d');
  addBox(g, 4.1, 0.12, 0.2, wx, wy + 0.35, wz + 0.3, '#3a2a1d');

  // warm halo so the flat window stands out among the building windows
  const glowTex = makeGlowTexture();
  const glowMat = new THREE.MeshBasicMaterial({
    map: glowTex,
    transparent: true,
    opacity: 0.28,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    color: 0xffcf8f,
  });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), glowMat);
  glow.position.set(wx, wy, wz + 0.62);
  g.add(glow);

  // balcony
  addBox(g, 5.2, 0.3, 1.5, wx, wy - 2.05, wz + 0.6, '#c9b99b');
  for (const dx of [-2.4, -1.2, 0, 1.2, 2.4]) {
    addBox(g, 0.1, 0.9, 0.1, wx + dx, wy - 1.5, wz + 1.3, '#4a3a2a');
  }
  addBox(g, 5.2, 0.12, 0.12, wx, wy - 1.05, wz + 1.3, '#4a3a2a');

  // plant on the balcony
  addCyl(g, 0.38, 0.45, 0.8, wx + 1.9, wy - 1.5, wz + 0.8, '#b56576', 8);
  addSphere(g, 0.55, wx + 1.9, wy - 0.6, wz + 0.8, '#3f7a4d', { seg: 8 });
  addSphere(g, 0.4, wx + 2.2, wy - 0.9, wz + 1.0, '#4f8a4a', { seg: 8 });

  // tag: label + leader pointing at the flat window (name updates live)
  const tagMesh = addSign(g, `YOUR FLAT · ${cfg.flat}`, 3.6, 0.9, wx, wy + 3.5, wz + 0.42, {
    bg: '#e8a33a', fg: '#16130f', width: 640, height: 160, border: false,
  });
  addBox(g, 0.08, 1.1, 0.08, wx, wy + 2.5, wz + 0.42, '#e8a33a');

  function setFlatName(name) {
    const clean = String(name || '').trim().toUpperCase().slice(0, 18);
    const label = clean ? `${clean} · ${cfg.flat}` : `YOUR FLAT · ${cfg.flat}`;
    const tex = makeSignTexture(label, { bg: '#e8a33a', fg: '#16130f', width: 640, height: 160, border: false });
    const old = tagMesh.material.map;
    tagMesh.material.map = tex;
    tagMesh.material.needsUpdate = true;
    if (old && old.dispose) old.dispose();
  }

  // click targets: the window and the "your home" pointer
  const hitMat = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const hit = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 4.6), hitMat);
  hit.position.set(wx, wy, wz + 0.55);
  hit.userData.flat = true;
  g.add(hit);

  // clickable pointer that marks your home
  const homePin = new THREE.Group();
  homePin.position.set(wx, wy + 6.2, wz + 0.55);
  const pinMat = new THREE.MeshStandardMaterial({
    color: '#2a9d8f',
    emissive: new THREE.Color('#2a9d8f'),
    emissiveIntensity: 0.55,
    roughness: 0.4,
    metalness: 0.2,
  });
  const pinBall = new THREE.Mesh(new THREE.SphereGeometry(0.72, 16, 12), pinMat);
  pinBall.position.y = 1.3;
  pinBall.castShadow = true;
  homePin.add(pinBall);
  const pinTip = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.5, 16), pinMat);
  pinTip.position.y = 0.35;
  pinTip.rotation.x = Math.PI;
  homePin.add(pinTip);
  const homeLabel = new THREE.Sprite(new THREE.SpriteMaterial({
    map: makeSignTexture('YOUR HOME', { bg: '#2a9d8f', fg: '#0b0e0c', width: 512, height: 144, border: false }),
    transparent: true,
    depthTest: true,
    toneMapped: false,
  }));
  homeLabel.position.set(0, 2.7, 0);
  homeLabel.scale.set(3.6, 1.0, 1);
  homePin.add(homeLabel);
  g.add(homePin);

  const pinHit = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 5), hitMat);
  pinHit.position.set(wx, wy + 7.2, wz + 0.6);
  pinHit.userData.flat = true;
  g.add(pinHit);

  const bike = buildBike(wx + 2, z + 12.5, -0.5, '#e4572e');
  const car = buildCar(x - 6, z + 13, 0.5, '#2a9d8f');
  bike.visible = false;
  car.visible = false;
  g.add(bike, car);

  return {
    id: cfg.id,
    name: cfg.name,
    flat: cfg.flat,
    zoneName: cfg.zoneName,
    group: g,
    hit,
    hits: [hit, pinHit],
    homePin,
    pinBaseY: wy + 6.2,
    glassMat: flatMat,
    pos: new THREE.Vector3(wx, wy, wz + 0.55),
    bike,
    car,
    setFlatName,
  };
}

// ---------------------------------------------------------------------------
// Neighbourhood hero landmarks (procedural, low-poly)
// ---------------------------------------------------------------------------
function buildCentral(g) {
  // Chennai Central — Indo-Saracenic station
  const cx = -92, cz = -286;
  addBox(g, 58, 2.4, 36, cx, 1.2, cz, '#7d3222');
  addBox(g, 52, 15, 26, cx, 9.9, cz, '#a8432f');
  addBox(g, 53, 1.2, 27, cx, 17.9, cz, '#8f3a28');
  addBox(g, 13, 12, 13, cx, 24, cz, '#b34e36');
  addBox(g, 13.8, 1, 13.8, cx, 30.5, cz, '#8f3a28');
  addCyl(g, 6.5, 8, 4.5, cx, 32.7, cz, '#c9a24a', 20);
  addSphere(g, 7, cx, 37, cz, '#c9a24a', { seg: 18, scaleY: 0.8 });
  addCyl(g, 0.35, 0.35, 3.4, cx, 42, cz, '#e8c56a', 6);
  addSphere(g, 0.7, cx, 43.8, cz, '#e8c56a', { seg: 8 });
  for (const dx of [-21, 21]) {
    addBox(g, 7, 13, 7, cx + dx, 23.5, cz, '#a8432f');
    addBox(g, 7.6, 0.8, 7.6, cx + dx, 30.4, cz, '#8f3a28');
    addCone(g, 4.2, 5, cx + dx, 33.3, cz, '#c9a24a', 4);
    addCyl(g, 0.25, 0.25, 2.2, cx + dx, 36.5, cz, '#e8c56a', 6);
  }
  for (let i = -4; i <= 4; i++) {
    addBox(g, 1.6, 10, 1.6, cx + i * 5.6, 7, cz + 13.1, '#8f3a28');
    addBox(g, 4, 6, 0.6, cx + i * 5.6, 5.5, cz + 13.2, '#5e241a');
  }
  addBox(g, 50, 1.4, 2.4, cx, 12.4, cz + 13.1, '#8f3a28');
  addSign(g, 'CHENNAI CENTRAL', 26, 2.6, cx, 15.6, cz + 13.6, { bg: '#16232b', fg: '#f4d06f', width: 1024, height: 100, border: false });
  const clock = new THREE.Mesh(
    new THREE.PlaneGeometry(4.2, 4.2),
    new THREE.MeshBasicMaterial({ map: makeClockTexture(), transparent: true, toneMapped: false }),
  );
  clock.position.set(cx, 26, cz + 6.6);
  g.add(clock);

  // Ripon Building — colonnade + clock tower
  const rx = 62, rz = -296;
  addBox(g, 44, 1.8, 20, rx, 0.9, rz, '#d9cbb5');
  addBox(g, 42, 11, 16, rx, 6.4, rz, '#efe6d2');
  addBox(g, 43, 1, 17, rx, 12.4, rz, '#d9cbb5');
  for (let i = -6; i <= 6; i++) addCyl(g, 0.7, 0.7, 8.5, rx + i * 3.1, 5.9, rz + 8.2, '#f6efe0', 8);
  addBox(g, 8, 22, 8, rx, 17, rz, '#efe6d2');
  addBox(g, 6, 5, 6, rx, 29.5, rz, '#f6efe0');
  addCone(g, 4.6, 5.5, rx, 34.7, rz, '#c24c2b', 4);
  addCyl(g, 0.25, 0.25, 2.4, rx, 37.6, rz, '#e8c56a', 6);
  const clock2 = new THREE.Mesh(
    new THREE.PlaneGeometry(4.2, 4.2),
    new THREE.MeshBasicMaterial({ map: makeClockTexture(), transparent: true, toneMapped: false }),
  );
  clock2.position.set(rx, 27, rz + 4.2);
  g.add(clock2);
}

function buildAnnaSalai(g) {
  // Gemini flyover
  const fx = -70, fz = -40;
  addBox(g, 14, 1.6, 96, fx, 11, fz, '#6b7078');
  addBox(g, 14.6, 1.4, 96, fx, 12.2, fz, '#8a9099');
  for (let z = -88; z <= 8; z += 16) {
    addCyl(g, 1.1, 1.1, 10, fx - 4, 5, fz + z, '#9aa0a6', 8);
    addCyl(g, 1.1, 1.1, 10, fx + 4, 5, fz + z, '#9aa0a6', 8);
  }
  // LIC slab tower
  const lx = -104, lz = -76;
  addBox(g, 16, 34, 12, lx, 17, lz, '#c9c2b2');
  addBox(g, 16.5, 1.2, 12.5, lx, 34.5, lz, '#a9a290');
  addBox(g, 18, 0.8, 14, lx, 0.4, lz, '#b7b0a0');
  for (let y = 6; y < 32; y += 6) addBox(g, 16.2, 1.6, 0.2, lx, y, lz + 6.1, '#8fb6c9');
}

function buildTNagar(g) {
  const bx = -160, bz = 52;
  const names = ['SILKS', 'JEWELLERS', 'SAREES', 'GOLD'];
  const awn = ['#e4572e', '#2a9d8f', '#f2a33c', '#b56576'];
  for (let i = -3; i <= 3; i++) {
    const x = bx + i * 12;
    addBox(g, 10, 12, 14, x, 6, bz - 10, '#e9dcc3');
    addBox(g, 10.4, 0.5, 3.2, x, 4.6, bz - 2.2, awn[Math.abs(i) % awn.length]);
    addSign(g, names[Math.abs(i) % names.length], 8, 1.4, x, 9.6, bz - 2.9, { bg: '#8a1f1f', fg: '#f4d06f', width: 512, height: 96, border: false });
  }
}

function buildMylapore(g) {
  // Kapaleeshwarar temple complex — gopuram, mandapam, tank, flower market
  const gx = 92, gz = 172;

  // raised temple ground
  addBox(g, 66, 0.3, 76, gx + 4, 0.15, gz + 12, '#cbb48e');

  // --- gopuram base + gateway
  addBox(g, 20, 2.2, 20, gx, 1.1, gz, '#c9a97a');
  addBox(g, 18, 1.2, 18, gx, 2.8, gz, '#e9dcc3');
  addBox(g, 7, 8, 1.2, gx, 6, gz + 9.4, '#3a2418');
  addBox(g, 2, 8.4, 1.6, gx - 5, 6, gz + 9.6, '#b5653a');
  addBox(g, 2, 8.4, 1.6, gx + 5, 6, gz + 9.6, '#b5653a');

  // --- eight tapering tiers with cornices, pilasters and niches
  let w = 18, y = 3.4;
  for (let i = 0; i < 8; i++) {
    const h = 2.9;
    addBox(g, w, h, w, gx, y + h / 2, gz, i % 2 ? '#e9dcc3' : '#d9a24a');
    addBox(g, w + 1.6, 0.45, w + 1.6, gx, y + h, gz, '#a84e2f');
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      addBox(
        g, 1.1, h * 0.9, 1.1,
        gx + sx * (w / 2 - 0.2), y + h * 0.45, gz + sz * (w / 2 - 0.2),
        '#b5653a',
      );
    }
    addBox(g, w * 0.24, h * 0.5, 0.5, gx, y + h * 0.5, gz + w / 2 + 0.2, '#6b3a2a');
    y += h;
    w *= 0.87;
  }

  // --- barrel-vault crown + three kalasams
  const vault = new THREE.Mesh(
    new THREE.CylinderGeometry(2.4, 2.4, 5.6, 12, 1, false, 0, Math.PI),
    mat('#c9a24a', { rough: 0.7, metal: 0.2 }),
  );
  vault.rotation.z = Math.PI / 2;
  vault.position.set(gx, y + 1.4, gz);
  g.add(finish(vault));
  addCyl(g, 0.18, 0.18, 5.6, gx, y + 3.7, gz, '#e8c56a', 6, { rotZ: Math.PI / 2 });
  for (const dx of [-1.9, 0, 1.9]) {
    addCyl(g, 0.22, 0.3, 1.6, gx + dx, y + 4.1, gz, '#e8c56a', 6);
    addSphere(g, 0.55, gx + dx, y + 5, gz, '#f4d06f', { seg: 10 });
    addCone(g, 0.35, 0.9, gx + dx, y + 5.6, gz, '#e8c56a', 6);
  }

  // --- main shrine behind the gateway
  addBox(g, 26, 7, 22, gx, 3.5, gz - 18, '#efe2c8');
  addBox(g, 27, 0.8, 23, gx, 7.4, gz - 18, '#c9a24a');
  addBox(g, 20, 1.2, 16, gx, 8.2, gz - 18, '#d9a24a');
  addBox(g, 5, 3, 5, gx, 9.8, gz - 18, '#e9dcc3');
  addCone(g, 3.2, 3.6, gx, 12.8, gz - 18, '#c9a24a', 4);

  // --- pillared mandapam east of the shrine
  const mx = gx + 23, mz = gz - 8;
  addBox(g, 15, 0.8, 12, mx, 0.4, mz, '#d9cbb5');
  for (const [dx, dz] of [[-5.4, -4.4], [5.4, -4.4], [-5.4, 4.4], [5.4, 4.4], [0, 0]]) {
    addCyl(g, 0.55, 0.55, 4.2, mx + dx, 2.5, mz + dz, '#efe6d2', 8);
  }
  addBox(g, 16, 0.8, 13, mx, 4.9, mz, '#e9dcc3');
  addBox(g, 9, 0.6, 7, mx, 5.6, mz, '#d9a24a');

  // --- compound wall, open at the south gateway
  const wallColor = '#e9dcc3';
  const x0 = gx - 30, x1 = gx + 32, z0 = gz - 32, z1 = gz + 32;
  addBox(g, 62, 2.4, 0.8, (x0 + x1) / 2, 1.2, z0, wallColor);
  addBox(g, 0.8, 2.4, 64, x0, 1.2, (z0 + z1) / 2, wallColor);
  addBox(g, 0.8, 2.4, 64, x1, 1.2, (z0 + z1) / 2, wallColor);
  addBox(g, 20, 2.4, 0.8, gx - 20, 1.2, z1, wallColor);
  addBox(g, 20, 2.4, 0.8, gx + 20, 1.2, z1, wallColor);
  addBox(g, 2.2, 4.5, 2.2, gx - 6.5, 2.25, z1, '#c9a97a');
  addBox(g, 2.2, 4.5, 2.2, gx + 6.5, 2.25, z1, '#c9a97a');

  // --- dhwaja stambham (flagpole)
  addCyl(g, 0.25, 0.35, 16, gx - 12, 8, gz + 20, '#e8c56a', 8);
  addSphere(g, 0.7, gx - 12, 16.4, gz + 20, '#f4d06f', { seg: 10 });
  addBox(g, 2.2, 1.2, 0.1, gx - 10.9, 14.5, gz + 20, '#e4572e');

  // --- stepped temple tank east of the complex
  const tx = gx + 34, tz = gz + 18;
  addBox(g, 24, 1.4, 18, tx, 0.7, tz, '#d9cbb5');
  addBox(g, 20, 1.2, 14, tx, 1.3, tz, '#b9a98a');
  addBox(g, 17, 0.8, 11, tx, 1.7, tz, '#4c86a8');
  for (let i = -4; i <= 4; i++) {
    addBox(g, 0.7, 1.4, 18, tx + i * 2.3, 1.4, tz, '#efe6d2');
    addBox(g, 24, 1.4, 0.7, tx, 1.4, tz + i * 2, '#efe6d2');
  }
  addBox(g, 8, 0.6, 6, tx - 14, 0.3, tz + 8, '#e9dcc3');
  for (const [dx, dz] of [[-3, -2], [3, -2], [-3, 2], [3, 2]]) {
    addCyl(g, 0.4, 0.4, 3, tx - 14 + dx, 2, tz + 8 + dz, '#f6efe0', 6);
  }
  addBox(g, 9, 0.6, 7, tx - 14, 3.6, tz + 8, '#d9a24a');

  // --- flower market outside the gateway
  const flowerColors = ['#e4572e', '#f2a33c', '#b56576', '#f4d06f'];
  for (let i = 0; i < 4; i++) {
    const fx = gx - 22 + i * 8, fz = gz + 30;
    addBox(g, 6, 0.5, 4, fx, 0.25, fz, '#8a6a4a');
    addBox(g, 6.4, 0.4, 4.4, fx, 2.4, fz, flowerColors[i % 4]);
    addCyl(g, 0.15, 0.15, 2.4, fx - 2.2, 1.2, fz + 1.5, '#6b4a2a', 6);
    addCyl(g, 0.15, 0.15, 2.4, fx + 2.2, 1.2, fz + 1.5, '#6b4a2a', 6);
    for (let j = 0; j < 3; j++) {
      addSphere(g, 0.55, fx - 1.6 + j * 1.6, 1.2, fz + 1.2, flowerColors[(i + j) % 4], { seg: 8 });
    }
  }

  // --- greenery softens the compound
  for (const [x, z, s, seed] of [
    [gx - 27, gz - 27, 1.2, 11],
    [gx + 29, gz - 25, 1.1, 12],
    [gx - 28, gz + 8, 1, 13],
    [gx + 30, gz + 4, 1.15, 14],
    [tx + 17, tz - 11, 1, 15],
    [tx + 17, tz + 13, 0.9, 16],
  ]) addTree(g, x, z, s, seed);
}

function buildSchool(g, x, z, rot = 0) {
  const b = new THREE.Group();
  b.position.set(x, 0, z);
  b.rotation.y = rot;
  g.add(b);

  // lawn + assembly ground
  addBox(b, 48, 0.2, 40, 0, 0.1, 0, '#8fb96a');
  addBox(b, 22, 0.18, 14, 11, 0.2, 12, '#c98a5e');

  // main block
  addBox(b, 30, 10, 12, 0, 5, -8, '#efe2c8');
  addBox(b, 30.8, 0.9, 12.8, 0, 10.4, -8, '#c9583f');
  addBox(b, 31.2, 0.5, 13.2, 0, 11, -8, '#8f3a28');
  for (let i = -5; i <= 5; i++) {
    for (const y of [3, 6, 9]) addBox(b, 1.4, 1.8, 0.3, i * 2.4, y, -1.9, '#7fa9c4');
  }
  addBox(b, 5, 5, 0.9, 0, 2.5, -1.5, '#5e3a24');
  addBox(b, 6, 0.5, 1.6, 0, 5.2, -1.2, '#d9cbb5');
  addSign(b, 'CITY SCHOOL', 10, 1.8, 0, 7.6, -1.3, {
    bg: '#16232b', fg: '#f4d06f', width: 512, height: 96, border: false,
  });

  // flagpole
  addCyl(b, 0.12, 0.12, 12, -19, 6, 3, '#e8e8e8', 6);
  addBox(b, 2.4, 1.4, 0.08, -17.8, 10.5, 3, '#e4572e');
  addBox(b, 2.4, 0.45, 0.09, -17.8, 11.25, 3, '#f4f1e6');
  addBox(b, 2.4, 0.45, 0.1, -17.8, 10.8, 3, '#2a9d8f');

  // trees + hedge
  addTree(b, -21, 15, 1.25, 31);
  addTree(b, 21, 15, 1.1, 32);
  addTree(b, -22, -16, 1, 33);
  addTree(b, 23, -15, 1.15, 34);
  addBox(b, 46, 0.9, 1.1, 0, 0.55, 19.2, '#5f9a58');
  addBox(b, 1.1, 0.9, 38, -23.2, 0.55, 0, '#5f9a58');
}

function buildHospital(g, x, z, rot = 0) {
  const b = new THREE.Group();
  b.position.set(x, 0, z);
  b.rotation.y = rot;
  g.add(b);

  // campus
  addBox(b, 44, 0.2, 38, 0, 0.1, 0, '#d9d3c4');
  addBox(b, 12, 0.18, 12, -13, 0.2, 11, '#7d8a7a');

  // main block
  addBox(b, 26, 16, 14, 0, 8, -4, '#f6f1e6');
  addBox(b, 27, 1.1, 15, 0, 16.6, -4, '#d6453b');
  for (let y = 3; y < 16; y += 4) addBox(b, 26.4, 1.6, 0.3, 0, y, 3.2, '#8fb6c9');
  addBox(b, 5, 4, 0.9, 0, 2, 3.4, '#5e6a72');

  // emergency canopy
  addBox(b, 13, 0.8, 7, 0, 4.2, 6, '#f4f1e6');
  addCyl(b, 0.35, 0.35, 4.2, -5.4, 2.1, 9, '#d9d3c4', 6);
  addCyl(b, 0.35, 0.35, 4.2, 5.4, 2.1, 9, '#d9d3c4', 6);

  // red cross + sign
  addBox(b, 4, 1.2, 0.5, 0, 13.2, 3.4, '#d6453b');
  addBox(b, 1.2, 4, 0.5, 0, 13.2, 3.4, '#d6453b');
  addSign(b, 'CITY HOSPITAL', 10, 1.6, 0, 18.2, 3.5, {
    bg: '#16232b', fg: '#f4f1e6', width: 512, height: 88, border: false,
  });

  // ambulance bay
  addBox(b, 3.4, 1.9, 6, 13, 1.1, 8, '#f4f1e6');
  addBox(b, 1.6, 1, 2.6, 13, 2.7, 8, '#d6453b');
  addBox(b, 0.5, 0.35, 0.2, 13, 2.2, 11.1, '#f4d06f');

  // helipad
  addCyl(b, 5, 5, 0.2, -13, 0.2, 11, '#6b7568', 16);
  addCyl(b, 3, 3, 0.22, -13, 0.25, 11, '#f4f1e6', 16);
  addBox(b, 1.4, 0.1, 0.4, -13, 0.4, 11, '#d6453b');

  // trees
  addTree(b, -19, -16, 1.15, 41);
  addTree(b, 20, -16, 1.05, 42);
  addTree(b, -20, 2, 1, 43);
  addTree(b, 21, 2, 1.2, 44);
  addBox(b, 42, 0.8, 1, 0, 0.5, 18.5, '#5f9a58');
}

function buildPetrolBunk(parent, x, z, rot = 0, name = 'CITY FUEL') {
  const b = new THREE.Group();
  b.position.set(x, 0, z);
  b.rotation.y = rot;
  parent.add(b);

  // forecourt, island pumps and a broad branded canopy
  addBox(b, 34, 0.18, 28, 0, 0.09, 0, '#9b9d92');
  addBox(b, 27, 0.28, 20, 0, 0.3, 0, '#d9d3c4');
  addBox(b, 30, 0.55, 17, 0, 8.6, -1, '#f4f1e6');
  addBox(b, 30.5, 0.7, 17.5, 0, 8.25, -1, '#e4572e');
  addBox(b, 29, 0.25, 16, 0, 7.72, -1, '#f4d06f');
  for (const dx of [-13, 13]) {
    addCyl(b, 0.22, 0.28, 8, dx, 4, -7, '#8a9099', 8);
    addCyl(b, 0.22, 0.28, 8, dx, 4, 5, '#8a9099', 8);
  }
  for (const x0 of [-8, 0, 8]) {
    addBox(b, 3.2, 1.8, 1.5, x0, 1.25, 0, '#f4f1e6');
    addBox(b, 2.5, 0.45, 0.14, x0, 1.8, 0.78, '#123a4a');
    addBox(b, 0.18, 0.7, 0.18, x0 - 0.8, 0.55, 0.35, '#d6453b');
    addBox(b, 0.18, 0.7, 0.18, x0 + 0.8, 0.55, 0.35, '#2a9d8f');
  }
  addBox(b, 6, 0.8, 2, 0, 1.2, 11, '#123a4a');
  addSign(b, name, 5.3, 0.75, 0, 1.25, 12.05, {
    bg: '#123a4a', fg: '#f4d06f', width: 640, height: 100, border: false,
  });
  addBox(b, 5, 0.12, 1.5, -12, 0.7, 10, '#e4572e');
  addBox(b, 5, 0.12, 1.5, 12, 0.7, 10, '#2a9d8f');
  addBox(b, 4, 0.16, 2, 0, 0.5, -12, '#5f9a58');
  addTree(b, -14, -11, 0.8, 201);
  addTree(b, 14, -11, 0.8, 202);
}

function buildOMR(g) {
  const ox = 60, oz = 320;
  const glassMat = new THREE.MeshStandardMaterial({ color: '#6ea6be', roughness: 0.15, metalness: 0.5, emissive: new THREE.Color('#123244'), emissiveIntensity: 0.2 });
  for (const [dx, dz, w, h, d] of [[0, 0, 18, 46, 16], [-22, 12, 14, 34, 12], [22, -8, 12, 30, 12]]) {
    addBox(g, w, h, d, ox + dx, h / 2, oz + dz, '#9fc3d2', { material: glassMat });
    addBox(g, w + 1, 1.2, d + 1, ox + dx, h, oz + dz, '#e9dcc3');
  }
  addBox(g, 54, 4, 30, ox, 2, oz, '#d9cbb5');
  addSign(g, 'TIDEL PARK', 18, 2.4, ox, 40, oz + 8.2, { bg: '#123a4a', fg: '#f4d06f', width: 1024, height: 110, border: false });
}

function buildKathipara(g) {
  const kx = -230, kz = 240;
  addTorus(g, 26, 2.4, kx, 11, kz, '#8a9099');
  for (let a = 0; a < Math.PI * 2; a += Math.PI / 6) {
    const px = kx + Math.cos(a) * 26, pz = kz + Math.sin(a) * 26;
    addCyl(g, 1.2, 1.2, 11, px, 5.5, pz, '#9aa0a6', 8);
  }
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    addBox(g, 8, 1.4, 34, kx + dx * 40, 11, kz + dz * 40, '#6b7078', { rotY: dz !== 0 ? Math.PI / 2 : 0 });
  }
  addCyl(g, 10, 10, 1, kx, 0.5, kz, '#4f8a4a', 16);
  addSphere(g, 3, kx, 2, kz, '#3f7a4d', { seg: 8 });
}

function buildBesant(g) {
  // Karl Schmidt Memorial pavilion
  const bx = 238, bz = 318;
  addBox(g, 12, 1.4, 12, bx, 0.7, bz, '#e9dcc3');
  for (const [dx, dz] of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) addCyl(g, 0.6, 0.6, 8, bx + dx, 5, bz + dz, '#f6efe0', 8);
  addBox(g, 10, 1.2, 10, bx, 9.4, bz, '#f6efe0');
  addSphere(g, 4.2, bx, 12, bz, '#d9a24a', { seg: 14, scaleY: 0.7 });
  // cafe strip
  const cafe = ['#e4572e', '#2a9d8f', '#f2a33c', '#b56576', '#4c86a8'];
  for (let i = -2; i <= 2; i++) {
    const x = bx - 24 + i * 9;
    addBox(g, 7, 5, 7, x, 2.5, bz + 16, cafe[Math.abs(i) % cafe.length]);
    addBox(g, 7.4, 0.4, 2.4, x, 3.6, bz + 12.6, '#f4f1e6');
  }
}

// ---------------------------------------------------------------------------
// Street life — small props that make the neighbourhoods feel inhabited
// ---------------------------------------------------------------------------
function addPerson(g, x, z, rot = 0, color = '#e4572e') {
  const b = new THREE.Group();
  b.position.set(x, 0, z);
  b.rotation.y = rot;
  g.add(b);
  addCyl(b, 0.2, 0.26, 0.9, 0, 0.55, 0, color, 6);
  addSphere(b, 0.24, 0, 1.16, 0, '#d9a77a', { seg: 8 });
  addBox(b, 0.12, 0.5, 0.12, -0.15, 0.25, 0, '#3a3a3a');
  addBox(b, 0.12, 0.5, 0.12, 0.15, 0.25, 0, '#3a3a3a');
}

function addUmbrella(g, x, z, color = '#e4572e', s = 1) {
  addCyl(g, 0.08, 0.08, 2.2 * s, x, 1.1 * s, z, '#e8e0cf', 6);
  addCone(g, 2.1 * s, 0.9 * s, x, 2.35 * s, z, color, 8);
  addSphere(g, 0.12, x, 2.85 * s, z, '#f4d06f', { seg: 6 });
}

function addCart(g, x, z, rot, color, label) {
  const b = new THREE.Group();
  b.position.set(x, 0, z);
  b.rotation.y = rot;
  g.add(b);
  addBox(b, 3.2, 0.9, 1.8, 0, 0.9, 0, color);
  addBox(b, 3.3, 0.18, 1.9, 0, 1.4, 0, '#f4f1e6');
  addCyl(b, 0.35, 0.35, 0.18, -1.1, 0.4, 0.9, '#2b2b2b', 10, { rotZ: Math.PI / 2 });
  addCyl(b, 0.35, 0.35, 0.18, 1.1, 0.4, 0.9, '#2b2b2b', 10, { rotZ: Math.PI / 2 });
  addCyl(b, 0.08, 0.08, 3, 0, 2.2, 0, '#e8e0cf', 6);
  addCone(b, 2.2, 0.9, 0, 3.5, 0, color, 8);
  addSign(b, label, 2.8, 0.6, 0, 1.9, 0.95, {
    bg: '#1c2a2f', fg: '#f6e8c9', width: 512, height: 110, border: false,
  });
}

function addShelter(g, x, z, rot, label) {
  const b = new THREE.Group();
  b.position.set(x, 0, z);
  b.rotation.y = rot;
  g.add(b);
  addBox(b, 5.2, 0.18, 2.2, 0, 2.7, 0, '#e4572e');
  addBox(b, 5.4, 0.3, 2.4, 0, 2.85, 0, '#f4f1e6');
  for (const dx of [-2.2, 2.2]) {
    addCyl(b, 0.1, 0.1, 2.6, dx, 1.3, -0.7, '#8a9099', 6);
    addCyl(b, 0.1, 0.1, 2.6, dx, 1.3, 0.7, '#8a9099', 6);
  }
  addBox(b, 4.4, 0.18, 0.5, 0, 0.65, -0.5, '#c9a97a');
  addBox(b, 0.2, 0.6, 0.5, -2.1, 0.35, -0.5, '#8a6a4a');
  addBox(b, 0.2, 0.6, 0.5, 2.1, 0.35, -0.5, '#8a6a4a');
  addSign(b, label, 3.2, 0.55, 0, 2.2, 0.9, {
    bg: '#123a4a', fg: '#f4d06f', width: 512, height: 96, border: false,
  });
}

function addSignal(g, x, z, rot = 0) {
  const b = new THREE.Group();
  b.position.set(x, 0, z);
  b.rotation.y = rot;
  g.add(b);
  addCyl(b, 0.12, 0.16, 5.6, 0, 2.8, 0, '#3a3f48', 8);
  addBox(b, 0.7, 1.5, 0.4, 0, 5.4, 0, '#20242a');
  for (const [dy, c] of [[0.45, '#d6453b'], [0, '#f2c230'], [-0.45, '#2a9d8f']]) {
    addSphere(b, 0.16, 0, 5.4 + dy, 0.22, c, { seg: 8, emissive: c, emissiveI: 0.7 });
  }
}

function addKolam(g, x, z, r = 3) {
  const white = new THREE.Mesh(
    new THREE.TorusGeometry(r, 0.08, 4, 32),
    mat('#f6f1e6', { rough: 0.9 }),
  );
  white.rotation.x = Math.PI / 2;
  white.position.set(x, 0.07, z);
  g.add(white);
  const red = new THREE.Mesh(
    new THREE.TorusGeometry(r * 0.62, 0.07, 4, 28),
    mat('#b56576', { rough: 0.9 }),
  );
  red.rotation.x = Math.PI / 2;
  red.position.set(x, 0.08, z);
  g.add(red);
  addSphere(g, 0.18, x, 0.12, z, '#f4d06f', { seg: 8 });
}

function addSolar(g, x, z, rot = 0) {
  const b = new THREE.Group();
  b.position.set(x, 0, z);
  b.rotation.y = rot;
  g.add(b);
  addBox(b, 6, 0.12, 3, 0, 1.8, 0, '#1e3a5a', { rotX: -0.42, metal: 0.4, rough: 0.35 });
  addCyl(b, 0.08, 0.08, 1.8, -2, 0.9, 0, '#8a9099', 6);
  addCyl(b, 0.08, 0.08, 1.8, 2, 0.9, 0, '#8a9099', 6);
}

function addRailing(g, x1, z1, x2, z2) {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const len = Math.hypot(dx, dz);
  const count = Math.max(2, Math.round(len / 6));
  const rot = Math.atan2(dx, dz);
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    addCyl(g, 0.08, 0.1, 1.1, x1 + dx * t, 0.55, z1 + dz * t, '#e8e0cf', 6);
  }
  addBox(g, 0.08, 0.08, len, (x1 + x2) / 2, 1.05, (z1 + z2) / 2, '#e8e0cf', { rotY: rot });
  addBox(g, 0.06, 0.06, len, (x1 + x2) / 2, 0.55, (z1 + z2) / 2, '#e8e0cf', { rotY: rot });
}

function addBunting(g, x1, x2, z, y, count = 12) {
  addBox(g, x2 - x1, 0.05, 0.05, (x1 + x2) / 2, y, z, '#3a3f48');
  const colors = ['#e4572e', '#f2a33c', '#2a9d8f', '#f4d06f', '#b56576'];
  for (let i = 0; i <= count; i++) {
    const x = x1 + ((x2 - x1) * i) / count;
    addCone(g, 0.32, 0.7, x, y - 0.38, z, colors[i % colors.length], 3, { rotY: Math.PI / 4 });
  }
}

function addFlagMast(g, x, z) {
  addCyl(g, 0.18, 0.28, 26, x, 13, z, '#e8e0cf', 8);
  addSphere(g, 0.3, x, 26.2, z, '#f4d06f', { seg: 8 });
  addBox(g, 3.2, 0.65, 0.1, x + 1.7, 23.4, z, '#f2a33c');
  addBox(g, 3.2, 0.65, 0.1, x + 1.7, 22.75, z, '#f6f1e6');
  addBox(g, 3.2, 0.65, 0.1, x + 1.7, 22.1, z, '#2a9d8f');
}

function buildStreetLife(parent) {
  const g = new THREE.Group();
  parent.add(g);
  // Marina — sundal carts, juice stalls, beach umbrellas
  addCart(g, 246, 26, 0.4, '#e4572e', 'SUNDAL');
  addCart(g, 256, 168, -0.5, '#2a9d8f', 'FRESH JUICE');
  for (const [x, z, c] of [[298, 50, '#e4572e'], [304, 110, '#f2a33c'], [292, 180, '#2a9d8f']]) {
    addUmbrella(g, x, z, c, 1.1);
  }

  // Central — flag mast, bus stop, platform canopy, luggage carts
  addFlagMast(g, -92, -258);
  addShelter(g, -26, -258, 0.12, 'MTC BUS');
  addBox(g, 58, 0.6, 9, -92, 13.5, -306, '#8f3a28');
  for (let i = -4; i <= 4; i++) addCyl(g, 0.18, 0.18, 13.5, -92 + i * 7, 6.75, -306, '#5e241a', 6);
  addBox(g, 3.4, 1.3, 1.6, -70, 0.65, -264, '#8a6a4a');
  addBox(g, 3.4, 1.3, 1.6, -112, 0.65, -264, '#8a6a4a');

  // Anna Salai — bus shelter, signal, crossing, roadside trees
  addShelter(g, -84, 22, 0.2, 'MOUNT ROAD');
  addSignal(g, -84, -76, 0.1);
  for (let i = 0; i < 6; i++) addBox(g, 1.4, 0.08, 2.6, -72 + i * 4.2, 0.1, -16, '#f4f1e6');
  for (const [x, z] of [[-86, -110], [-86, -40], [-86, 55], [-86, 110]]) addTree(g, x, z, 1.1, 51 + z);

  // T. Nagar — buntings, shoppers, hand carts
  addBunting(g, -208, -112, 40, 10, 16);
  addBunting(g, -208, -112, 52, 10, 16);
  for (const [x, z, c] of [
    [-198, 34, '#e4572e'], [-184, 48, '#2a9d8f'], [-168, 36, '#f2a33c'],
    [-150, 50, '#b56576'], [-132, 40, '#4c86a8'], [-210, 56, '#d4a017'],
  ]) addPerson(g, x, z, (x * 0.1) % 3, c);
  addCart(g, -196, 28, 0.3, '#e4572e', 'FLOWERS');
  addCart(g, -128, 58, -0.4, '#f2a33c', 'SNACKS');

  // Mylapore — kolams, filter coffee, brass shop, tank mandapam
  addKolam(g, 76, 208, 3.2);
  addKolam(g, 96, 210, 2.6);
  addKolam(g, 110, 208, 3);
  addCart(g, 68, 204, -0.4, '#8a4b2a', 'FILTER COFFEE');
  addBox(g, 5, 4, 4, 54, 2, 184, '#b56576');
  addBox(g, 5.4, 0.4, 4.4, 54, 4.2, 184, '#f4d06f');
  addSign(g, 'BRASS', 4, 0.7, 54, 3, 186.2, {
    bg: '#2b1a12', fg: '#f4d06f', width: 384, height: 90, border: false,
  });
  {
    const tx = 126, tz = 190;
    addBox(g, 10, 0.3, 8, tx, 1.8, tz, '#e9dcc3');
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 4; j++) {
        if (i !== 0 && i !== 3 && j !== 0 && j !== 3) continue;
        addCyl(g, 0.22, 0.22, 2.6, tx - 4.5 + i * 3, 3.25, tz - 3.3 + j * 2.2, '#f6efe0', 6);
      }
    }
    addBox(g, 11, 0.5, 9, tx, 4.8, tz, '#d9a24a');
    addCone(g, 1.6, 1.4, tx, 5.7, tz, '#c9a24a', 4);
  }

  // OMR — bus shelter, solar panels, cafeteria umbrellas
  addShelter(g, 22, 282, 0.3, 'TIDEL BUS');
  for (const x of [42, 54, 66]) addSolar(g, x, 332, 0.15);
  for (const [x, z, c] of [[28, 302, '#2a9d8f'], [38, 304, '#f2a33c'], [48, 306, '#e4572e']]) {
    addUmbrella(g, x, z, c, 0.9);
  }

  // Kathipara — direction signs and landscaped edges
  for (const [x, z, rot, label] of [
    [-228, 186, 0, 'AIRPORT'],
    [-174, 236, -Math.PI / 2, 'GUINDY'],
    [-282, 236, Math.PI / 2, 'CITY'],
    [-228, 292, Math.PI, 'OMR'],
  ]) {
    addCyl(g, 0.14, 0.18, 7, x, 3.5, z, '#8a9099', 6);
    addSign(g, label, 6, 1.2, x, 7.2, z, {
      bg: '#1e5b3a', fg: '#f4f1e6', width: 512, height: 110, border: true, rotY: rot,
    });
  }
  for (const [x, z] of [[-286, 214], [-170, 214], [-286, 268], [-170, 268]]) {
    addTree(g, x, z, 1.25, 71 + x + z);
  }

  // Besant Nagar — promenade railing, cafe umbrellas, boats, beach sign
  addRailing(g, 286, 292, 286, 372);
  for (const [x, z, c] of [[236, 302, '#e4572e'], [246, 312, '#2a9d8f'], [226, 320, '#f2a33c']]) {
    addUmbrella(g, x, z, c, 1);
  }
  addSign(g, "ELLIOT'S BEACH", 14, 2.2, 250, 8, 290, {
    bg: '#123a4a', fg: '#f4d06f', width: 1024, height: 120, border: false,
  });
  const boatA = new THREE.Group();
  buildBoat(boatA, 312, 342, 0.4, '#c96f3f');
  g.add(boatA);
  const boatB = new THREE.Group();
  buildBoat(boatB, 320, 360, -0.2, '#3f7a8a');
  g.add(boatB);
  for (const [x, z, c] of [[244, 330, '#e4572e'], [232, 338, '#2a9d8f'], [256, 320, '#b56576']]) {
    addPerson(g, x, z, (x * 0.1) % 3, c);
  }

  // small props do not need to cast shadows — keeps the shadow pass light
  g.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = false;
      o.receiveShadow = false;
    }
  });
  return g;
}

// ---------------------------------------------------------------------------
// Wonderland — a small carnival just outside the city
// ---------------------------------------------------------------------------
function buildWonderland(parent) {
  const g = new THREE.Group();
  parent.add(g);
  const wx = -430, wz = 520;
  addCyl(g, 64, 64, 0.25, wx, 0.12, wz, '#e9dcc3', 40);
  addCyl(g, 60, 60, 0.12, wx, 0.24, wz, '#d9cbb5', 40);

  // entrance arch
  for (const dx of [-16, 16]) {
    addBox(g, 2.6, 15, 2.6, wx + dx, 7.5, wz + 44, '#b56576');
    addSphere(g, 1.2, wx + dx, 15.2, wz + 44, '#f4d06f', { seg: 10 });
  }
  addBox(g, 36, 2.2, 2.2, wx, 14, wz + 44, '#e4572e');
  addSign(g, 'WONDERLAND', 24, 3.2, wx, 14, wz + 45.2, {
    bg: '#2b1a12', fg: '#f4d06f', width: 1024, height: 130, border: false,
  });
  const gateHit = new THREE.Mesh(
    new THREE.BoxGeometry(40, 20, 5),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
  );
  gateHit.position.set(wx, 10, wz + 44);
  gateHit.userData.wonderland = true;
  g.add(gateHit);
  addBox(g, 8, 4, 6, wx - 26, 2, wz + 40, '#f2a33c');
  addBox(g, 8.4, 0.5, 6.4, wx - 26, 4.2, wz + 40, '#f4f1e6');
  addSign(g, 'TICKETS', 5, 0.8, wx - 26, 3.1, wz + 43.2, {
    bg: '#123a4a', fg: '#f4d06f', width: 512, height: 96, border: false,
  });

  // ferris wheel
  const wheel = new THREE.Group();
  wheel.position.set(wx - 20, 22, wz - 8);
  g.add(wheel);
  const ringMat = mat('#e4572e', { rough: 0.5, metal: 0.25 });
  for (const dz of [-1.4, 1.4]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(17, 0.45, 6, 40), ringMat);
    ring.position.z = dz;
    wheel.add(finish(ring));
  }
  for (let i = 0; i < 8; i++) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.28, 33, 0.28), mat('#f4d06f', { metal: 0.2 }));
    spoke.rotation.z = (i / 8) * Math.PI;
    wheel.add(finish(spoke));
    const a = (i / 8) * Math.PI * 2;
    const gondola = new THREE.Group();
    gondola.position.set(Math.cos(a) * 17, Math.sin(a) * 17, 0);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.6, 3), mat(['#2a9d8f', '#f2a33c', '#4c86a8', '#b56576'][i % 4]));
    cab.position.y = -1.5;
    gondola.add(finish(cab));
    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.2, 1.2, 4), mat('#f4d06f'));
    roof.position.y = 0.2;
    gondola.add(finish(roof));
    wheel.add(gondola);
  }
  addCyl(g, 1.2, 1.2, 4, wx - 20, 22, wz - 8, '#f4d06f', 10, { rotZ: Math.PI / 2 });
  for (const dx of [-12, 12]) {
    addBox(g, 1.3, 22, 1.3, wx - 20 + dx, 11, wz - 8, '#8a9099');
  }
  addBox(g, 26, 1, 1, wx - 20, 12, wz - 8, '#8a9099');
  addBox(g, 24, 0.8, 0.8, wx - 20, 12, wz - 8, '#8a9099', { rotZ: 0.5 });

  // carousel
  const carousel = new THREE.Group();
  carousel.position.set(wx + 22, 0, wz + 4);
  g.add(carousel);
  addCyl(carousel, 10, 10, 1.2, 0, 0.6, 0, '#d9cbb5', 20);
  addCyl(carousel, 0.5, 0.5, 9, 0, 5, 0, '#f4d06f', 8);
  addCone(carousel, 11, 5, 0, 10, 0, '#e4572e', 12);
  addCone(carousel, 11.3, 0.6, 0, 12.6, 0, '#f4d06f', 12);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const horse = new THREE.Group();
    horse.position.set(Math.cos(a) * 7, 2.2, Math.sin(a) * 7);
    horse.rotation.y = -a;
    addBox(horse, 2.2, 0.9, 0.8, 0, 0, 0, ['#f6f1e6', '#f2a33c', '#2a9d8f', '#b56576'][i % 4]);
    addBox(horse, 0.8, 1.1, 0.5, 1, 0.6, 0, '#d9a77a');
    addCyl(horse, 0.1, 0.1, 2.2, -0.7, 0, 0, '#f4d06f', 6, { rotZ: Math.PI / 2 });
    carousel.add(horse);
  }

  // big top tent
  const tentX = wx + 36, tentZ = wz - 26;
  addCyl(g, 13, 13, 7, tentX, 3.5, tentZ, '#f4f1e6', 16);
  addCone(g, 15, 12, tentX, 13, tentZ, '#e4572e', 12);
  addCone(g, 15.5, 0.8, tentX, 19.4, tentZ, '#f4d06f', 12);
  addCyl(g, 0.2, 0.2, 3, tentX, 20.8, tentZ, '#8a9099', 6);
  addBox(g, 4, 5, 0.5, tentX, 2.5, tentZ + 12.8, '#2b1a12');

  // stress-buster boxing ring + swinging bag
  const ringX = wx + 46, ringZ = wz + 24;
  addBox(g, 14, 0.6, 14, ringX, 0.3, ringZ, '#d9cbb5');
  addBox(g, 12.5, 0.2, 12.5, ringX, 0.7, ringZ, '#8fb6c9');
  for (const [dx, dz] of [[-6, -6], [6, -6], [-6, 6], [6, 6]]) {
    addCyl(g, 0.18, 0.18, 5, ringX + dx, 3.2, ringZ + dz, '#f4d06f', 8);
  }
  for (const y of [1.8, 3.2, 4.5]) {
    addBox(g, 12.4, 0.12, 0.12, ringX, y, ringZ - 6, '#e4572e');
    addBox(g, 12.4, 0.12, 0.12, ringX, y, ringZ + 6, '#e4572e');
    addBox(g, 0.12, 0.12, 12.4, ringX - 6, y, ringZ, '#e4572e');
    addBox(g, 0.12, 0.12, 12.4, ringX + 6, y, ringZ, '#e4572e');
  }
  const bag = new THREE.Group();
  bag.position.set(ringX, 0, ringZ);
  g.add(bag);
  addCyl(bag, 0.12, 0.12, 4.2, 0, 6.9, 0, '#8a9099', 6);
  addCyl(bag, 0.9, 1.1, 3.2, 0, 3.4, 0, '#b56576', 12);
  addSphere(bag, 0.9, 0, 1.8, 0, '#b56576', { seg: 12, scaleY: 0.7 });
  addSign(g, 'STRESS BUSTER', 10, 1.5, ringX, 7.8, ringZ + 7.2, {
    bg: '#2b1a12', fg: '#f4d06f', width: 640, height: 96, border: false,
  });

  // balloons + trees
  const balloonColors = ['#e4572e', '#f2a33c', '#2a9d8f', '#4c86a8', '#b56576'];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    addSphere(g, 0.9, wx + Math.cos(a) * 28, 7 + (i % 3) * 1.4, wz + 30 + Math.sin(a) * 18, balloonColors[i % 5], { seg: 8 });
    addCyl(g, 0.03, 0.03, 6, wx + Math.cos(a) * 28, 4, wz + 30 + Math.sin(a) * 18, '#e8e0cf', 4);
  }
  for (const [x, z] of [[wx - 42, wz + 18], [wx + 48, wz - 4], [wx - 38, wz - 34], [wx + 12, wz + 40]]) {
    addTree(g, x, z, 1.2, 81 + x + z);
  }

  g.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = false;
      o.receiveShadow = false;
    }
  });

  return { wheel, carousel, bag, x: wx, z: wz, group: g, hit: gateHit };
}

// ---------------------------------------------------------------------------
export function buildLandmarks(scene) {
  const group = new THREE.Group();
  group.name = 'landmarks';
  scene.add(group);

  // ---- Marina Beach ----
  const marina = new THREE.Group();
  marina.position.set(294, 0, -62);
  const light = buildLighthouse(marina);
  group.add(marina);

  const lifeguard = new THREE.Group();
  buildLifeguard(lifeguard, 279, 44, 0.15);
  group.add(lifeguard);

  for (const [x, z, rot, col] of [
    [307, 124, 0.5, '#c96f3f'],
    [302, 146, -0.2, '#3f7a8a'],
  ]) {
    const boat = new THREE.Group();
    buildBoat(boat, x, z, rot, col);
    group.add(boat);
  }

  const arch = new THREE.Group();
  buildWelcomeArch(arch, 236, 158, 0.55);
  group.add(arch);

  // palm-lined promenade
  const palms = new THREE.Group();
  let palmSeed = 7;
  for (let z = -150; z <= 250; z += 38) {
    const sx = shoreX(z);
    const sw = sandWidth(z);
    addPalm(
      palms,
      sx - sw - 2.5 + (Math.sin(z * 0.07) * 1.2),
      z,
      10.5 + ((z + 150) % 5) * 0.7,
      -0.08 + Math.sin(z * 0.05) * 0.05,
      palmSeed++,
    );
  }
  group.add(palms);

  // beach shacks
  const shackA = new THREE.Group();
  buildShack(shackA, shoreX(-128) - sandWidth(-128) + 5, -128, 0.5, 'SUNDAL & CO.', '#e4572e');
  group.add(shackA);
  const shackB = new THREE.Group();
  buildShack(shackB, shoreX(214) - sandWidth(214) + 5, 214, 0.4, 'FRESH JUICE', '#2a9d8f');
  group.add(shackB);

  // beach crowd
  const crowd = new THREE.Group();
  addCrowd(crowd, 4242);
  group.add(crowd);

  // other neighbourhoods
  buildCentral(group);
  buildAnnaSalai(group);
  buildTNagar(group);
  buildMylapore(group);
  buildOMR(group);
  buildKathipara(group);
  buildBesant(group);

  // schools + hospitals (civic anchors in the residential districts)
  const schoolA = new THREE.Group();
  buildSchool(schoolA, -300, 34, 0.18);
  group.add(schoolA);
  const schoolB = new THREE.Group();
  buildSchool(schoolB, 168, 244, -0.55);
  group.add(schoolB);
  const hospitalA = new THREE.Group();
  buildHospital(hospitalA, -96, 232, 0.12);
  group.add(hospitalA);
  const hospitalB = new THREE.Group();
  buildHospital(hospitalB, 18, 372, 0.1);
  group.add(hospitalB);

  const streetGroup = buildStreetLife(group);
  const wonderland = buildWonderland(group);
  buildPetrolBunk(group, -292, -246, 0.1, 'MARINA FUEL');
  buildPetrolBunk(group, -176, 350, -0.25, 'OMR FUEL');

  const homes = HOMES.map((cfg) => buildFlatHome(group, cfg));
  let activeId = HOMES[0].id;
  let currentName = '';
  let currentRewards = { bike: false, car: false };

  function activeHome() {
    return homes.find((h) => h.id === activeId) || homes[0];
  }

  function applyActive() {
    for (const home of homes) {
      const on = home.id === activeId;
      home.group.visible = on;
      home.bike.visible = on && currentRewards.bike;
      home.car.visible = on && currentRewards.car;
    }
  }

  function setActiveHome(id) {
    if (!HOMES.some((c) => c.id === id)) return false;
    activeId = id;
    applyActive();
    activeHome().setFlatName(currentName);
    return true;
  }

  function setFlatName(name) {
    currentName = name;
    activeHome().setFlatName(name);
  }

  function setRewards(u = {}) {
    currentRewards = { bike: !!u.bike, car: !!u.car };
    applyActive();
  }

  applyActive();

  // marina beacon
  const lightSource = new THREE.PointLight(0xffe7a8, 0, 240, 2);
  lightSource.position.copy(light.lightPos).add(marina.position);
  scene.add(lightSource);

  // slow halo around the lantern (night only)
  const haloMat = new THREE.SpriteMaterial({
    map: makeGlowTexture(),
    color: new THREE.Color('#ffe7a8'),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const halo = new THREE.Sprite(haloMat);
  halo.position.copy(lightSource.position);
  halo.scale.set(34, 34, 1);
  scene.add(halo);

  // soft halo at the base of the tower
  const haloMat2 = haloMat.clone();
  haloMat2.color = new THREE.Color('#ffd98a');
  const halo2 = new THREE.Sprite(haloMat2);
  halo2.position.set(294, 2.2, -62);
  halo2.scale.set(18, 18, 1);
  scene.add(halo2);

  // labels
  const labels = new THREE.Group();
  labels.name = 'labels';
  scene.add(labels);
  addLabel(labels, 'Marina Lighthouse', 294, 40, -62, '#f4a63b');
  addLabel(labels, 'Marina Beach', 262, 22, 130, '#f4a63b');
  addLabel(labels, 'Chennai Central', -92, 42, -286, '#e4572e');
  addLabel(labels, 'Ripon Building', 62, 40, -296, '#f4a63b');
  addLabel(labels, 'Gemini Flyover', -70, 22, -40, '#f4a63b');
  addLabel(labels, 'T. Nagar', -160, 22, 52, '#d4a017');
  addLabel(labels, 'Kapaleeshwarar Temple', 92, 40, 172, '#b56576');
  addLabel(labels, 'City School', -300, 22, 34, '#6a8d3e');
  addLabel(labels, 'City Hospital', -96, 26, 232, '#d6453b');
  addLabel(labels, 'TIDEL Park · OMR', 60, 54, 320, '#2a9d8f');
  addLabel(labels, 'Kathipara Cloverleaf', -230, 26, 240, '#6a8d3e');
  addLabel(labels, "Elliot's Beach", 238, 24, 318, '#4c86a8');
  addLabel(labels, 'Wonderland', -430, 34, 520, '#b56576');
  addLabel(labels, 'Marina Fuel', -292, 16, -246, '#f2a33c');
  addLabel(labels, 'OMR Fuel', -176, 16, 350, '#2a9d8f');

  const nightMats = [light.lanternMat];

  function setNight(f) {
    lightSource.intensity = f * 520;
    haloMat.opacity = f * 0.75;
    haloMat2.opacity = f * 0.5;
    light.glowMat.emissiveIntensity = 1.4 + f * 2.6;
    for (const home of homes) home.glassMat.emissiveIntensity = 0.22 + f * 2.1;
    for (const m of nightMats) m.emissiveIntensity = 0.15 + f * 1.8;
  }

  function update(t) {
    halo.scale.setScalar(32 + Math.sin(t * 1.4) * 2.5);
    const home = activeHome();
    home.homePin.position.y = home.pinBaseY + Math.sin(t * 2) * 0.28;
    wonderland.wheel.rotation.z = t * 0.18;
    wonderland.carousel.rotation.y = t * 0.42;
    wonderland.bag.rotation.z = Math.sin(t * 2.1) * 0.16;
  }

  function setViewDistance(d) {
    if (streetGroup) streetGroup.visible = d < 700;
  }

  return {
    group,
    labels,
    wonderland,
    setNight,
    setViewDistance,
    update,
    get wonderlandHit() { return wonderland.hit; },
    get flatWindow() { return activeHome().hit; },
    get flatWindowPos() { return activeHome().pos; },
    get flatTargets() { return activeHome().hits; },
    setFlatName,
    setRewards,
    setActiveHome,
    getActiveHome: () => {
      const h = activeHome();
      return { id: h.id, name: h.name, flat: h.flat, zoneName: h.zoneName };
    },
    getHomes: () => homes.map((h) => ({ id: h.id, name: h.name, flat: h.flat, zoneName: h.zoneName })),
  };
}

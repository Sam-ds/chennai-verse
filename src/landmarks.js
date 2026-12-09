import * as THREE from 'three';
import { makeLabelTexture, makeSignTexture, makeGlowTexture, makeClockTexture } from './textures.js';
import { shoreX, sandWidth } from './config.js';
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
  // Chennai Central
  const cx = -92, cz = -286;
  addBox(g, 50, 2.6, 30, cx, 1.3, cz, '#8f3a28');
  addBox(g, 46, 16, 24, cx, 10.3, cz, '#a8432f');
  addBox(g, 30, 7, 20, cx, 21.5, cz, '#b34e36');
  addCyl(g, 7, 9, 5, cx, 27, cz, '#c9a24a', 20);
  addSphere(g, 7.2, cx, 31.5, cz, '#c9a24a', { seg: 16, scaleY: 0.75 });
  addBox(g, 6, 14, 6, cx - 19, 25, cz, '#a8432f');
  addBox(g, 6, 14, 6, cx + 19, 25, cz, '#a8432f');
  addCone(g, 4.2, 4, cx - 19, 34, cz, '#c9a24a', 4);
  addCone(g, 4.2, 4, cx + 19, 34, cz, '#c9a24a', 4);
  for (let i = -3; i <= 3; i++) addBox(g, 2.4, 9, 1, cx + i * 6.4, 9.5, cz + 12.2, '#5e241a');
  addSign(g, 'CHENNAI CENTRAL', 28, 2.8, cx, 17.5, cz + 12.6, { bg: '#16232b', fg: '#f4d06f', width: 1024, height: 100, border: false });

  // Ripon Building
  const rx = 62, rz = -296;
  addBox(g, 42, 1.6, 18, rx, 0.8, rz, '#d9cbb5');
  addBox(g, 40, 10, 16, rx, 6, rz, '#efe6d2');
  for (let i = -5; i <= 5; i++) addCyl(g, 0.7, 0.7, 8, rx + i * 3.4, 5.5, rz + 8.1, '#f6efe0', 8);
  addBox(g, 7.5, 20, 7.5, rx, 16, rz, '#efe6d2');
  addBox(g, 5.5, 5, 5.5, rx, 27.5, rz, '#f6efe0');
  addCone(g, 4.2, 5, rx, 32.5, rz, '#c24c2b', 4);
  const clock = new THREE.Mesh(
    new THREE.PlaneGeometry(4.4, 4.4),
    new THREE.MeshBasicMaterial({ map: makeClockTexture(), transparent: true, toneMapped: false }),
  );
  clock.position.set(rx, 25.5, rz + 3.9);
  g.add(clock);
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
  // Kapaleeshwarar gopuram
  const gx = 92, gz = 172;
  let w = 16, y = 0;
  for (let i = 0; i < 7; i++) {
    const h = 3.2;
    addBox(g, w, h, w, gx, y + h / 2, gz, i % 2 ? '#e9dcc3' : '#d9a24a');
    addBox(g, w + 1.2, 0.5, w + 1.2, gx, y + h, gz, '#b5653a');
    y += h;
    w *= 0.86;
  }
  addCyl(g, 2.6, 2.6, 6, gx, y + 3, gz, '#c9a24a', 8, { rotZ: Math.PI / 2 });
  // temple tank
  const tx = 112, tz = 150;
  addBox(g, 20, 1, 14, tx, 0.5, tz, '#d9cbb5');
  addBox(g, 17, 0.6, 11, tx, 0.9, tz, '#4c86a8');
  for (let i = -4; i <= 4; i++) addBox(g, 0.8, 1.2, 14, tx + i * 2.2, 1.2, tz, '#e9dcc3');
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
  addLabel(labels, 'Kapaleeshwarar Temple', 92, 36, 172, '#b56576');
  addLabel(labels, 'TIDEL Park · OMR', 60, 54, 320, '#2a9d8f');
  addLabel(labels, 'Kathipara Cloverleaf', -230, 26, 240, '#6a8d3e');
  addLabel(labels, "Elliot's Beach", 238, 24, 318, '#4c86a8');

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
  }

  return {
    group,
    labels,
    setNight,
    update,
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

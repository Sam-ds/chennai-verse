import * as THREE from 'three';
import { shoreX } from './config.js?v=9';
import { makeSignTexture } from './textures.js?v=8';

// ---------------------------------------------------------------------------
// Outer Chennai — forest ring, airport, parking, supermarket, virtual bazaar.
// Instanced meshes keep the forest and 50 shop kiosks cheap to draw.
// ---------------------------------------------------------------------------
const matCache = new Map();
function mat(color, opts = {}) {
  const key = `${color}|${opts.emissive ?? ''}|${opts.emissiveI ?? ''}|${opts.rough ?? ''}`;
  if (matCache.has(key)) return matCache.get(key);
  const m = new THREE.MeshStandardMaterial({
    color,
    roughness: opts.rough ?? 0.85,
    metalness: 0.03,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveI ?? 0,
  });
  matCache.set(key, m);
  return m;
}

function addBox(g, w, h, d, x, y, z, color, opts = {}) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), opts.material || mat(color, opts));
  m.position.set(x, y, z);
  if (opts.rotY) m.rotation.y = opts.rotY;
  if (opts.rotZ) m.rotation.z = opts.rotZ;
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
  g.add(m);
  return m;
}

function addSign(g, text, w, h, x, y, z, opts = {}) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map: makeSignTexture(text, opts), toneMapped: false }),
  );
  m.position.set(x, y, z);
  if (opts.rotY) m.rotation.y = opts.rotY;
  g.add(m);
  return m;
}

// ---------------------------------------------------------------------------
// Forest ring
// ---------------------------------------------------------------------------
function buildForest(scene) {
  const count = 420;
  const trunkGeo = new THREE.CylinderGeometry(0.45, 0.75, 4.2, 5);
  const crownGeo = new THREE.IcosahedronGeometry(3.2, 0);
  const trunkMat = mat('#6b4a2a', { rough: 1 });
  const crownMat = new THREE.MeshStandardMaterial({ color: '#4f8a4a', roughness: 1, flatShading: true });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, count);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const palette = ['#3f7a45', '#4f8a4a', '#5f9a56', '#6aa05a', '#467f48'];
  const exclusions = [
    [-360, 520, 150], [0, 500, 95], [-200, 480, 55], [-500, 200, 55],
    [-430, 520, 110], [120, 600, 150], [-120, 720, 170], [-430, 330, 90],
    [250, 430, 90], [-240, 380, 90],
  ];
  let n = 0;
  let guard = 0;
  while (n < count && guard++ < count * 40) {
    const z = -950 + Math.random() * 1900;
    const maxX = shoreX(z) - 35;
    const x = -980 + Math.random() * (maxX + 980);
    if (x > -540 && z > -430 && z < 440) continue; // keep the playable city clear
    if (x > maxX) continue;
    let blocked = false;
    for (const [ex, ez, er] of exclusions) {
      if (Math.hypot(x - ex, z - ez) < er) { blocked = true; break; }
    }
    if (blocked) continue;
    const s = 0.7 + Math.random() * 1.3;
    dummy.position.set(x, 2.1 * s, z);
    dummy.rotation.y = Math.random() * Math.PI * 2;
    dummy.scale.setScalar(s);
    dummy.updateMatrix();
    trunks.setMatrixAt(n, dummy.matrix);
    dummy.position.y = 4.4 * s;
    dummy.scale.setScalar(s * (0.85 + Math.random() * 0.4));
    dummy.updateMatrix();
    crowns.setMatrixAt(n, dummy.matrix);
    color.set(palette[n % palette.length]);
    crowns.setColorAt(n, color);
    n++;
  }
  trunks.count = n;
  crowns.count = n;
  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
  scene.add(trunks, crowns);
  return { trunks, crowns };
}

// ---------------------------------------------------------------------------
// Airport + occasional flights
// ---------------------------------------------------------------------------
function buildPlane() {
  const g = new THREE.Group();
  addCyl(g, 1.5, 1.5, 13, 0, 0, 0, '#f6f1e6', 10, { rotZ: Math.PI / 2 });
  addCyl(g, 0.6, 1.2, 2.2, 6.2, 0, 0, '#f6f1e6', 8, { rotZ: -Math.PI / 2 });
  addBox(g, 3.2, 0.35, 14, 0, 0.2, 0, '#e8e0cf');
  addBox(g, 4.6, 0.3, 3.2, -5.6, 0.5, 0, '#e4572e');
  addBox(g, 1.2, 1.4, 0.3, -5.9, 1, 0, '#e4572e');
  addBox(g, 1.4, 0.4, 4, -3.8, -0.4, 0, '#d9d3c4');
  for (const dz of [-4.8, 4.8]) addCyl(g, 0.75, 0.75, 2.2, 1.4, -0.4, dz, '#9aa0a6', 8, { rotZ: Math.PI / 2 });
  return g;
}

function buildAirport(parent) {
  const g = new THREE.Group();
  parent.add(g);
  const ax = -360, az = 520;
  addBox(g, 260, 0.2, 80, ax, 0.1, az, '#7fae62');
  addBox(g, 220, 0.12, 18, ax, 0.2, az, '#343a42');
  addBox(g, 220, 0.04, 0.5, ax, 0.28, az, '#f4f1e6');
  for (let i = -100; i <= 100; i += 20) addBox(g, 10, 0.04, 0.3, ax + i, 0.3, az, '#f4f1e6');
  // terminal + tower + hangar
  addBox(g, 64, 9, 18, ax, 4.5, az + 32, '#e9dcc3');
  addBox(g, 66, 1.2, 20, ax, 9.5, az + 32, '#d6453b');
  addBox(g, 40, 4.5, 0.5, ax, 4.8, az + 22.8, '#8fb6c9', { material: mat('#8fb6c9', { rough: 0.2 }) });
  addSign(g, 'CHENNAI AIRPORT', 30, 2.6, ax, 13, az + 40.5, { bg: '#123a4a', fg: '#f4d06f', width: 1024, height: 120, border: false });
  addCyl(g, 3, 3.8, 18, ax + 42, 9, az + 34, '#e9dcc3', 10);
  addBox(g, 7, 5, 7, ax + 42, 20, az + 34, '#8fb6c9');
  addBox(g, 32, 10, 20, ax - 52, 5, az + 34, '#d9d3c4');
  addBox(g, 33, 1, 21, ax - 52, 10.5, az + 34, '#8a9099');
  // parked plane
  const parked = buildPlane();
  parked.position.set(ax + 50, 1.4, az + 18);
  parked.rotation.y = 0.2;
  parked.scale.setScalar(0.8);
  g.add(parked);

  // runway lights
  for (let i = -100; i <= 100; i += 20) {
    addBox(g, 0.6, 0.2, 0.6, ax + i, 0.4, az - 9, '#f4d06f', { emissive: '#f4d06f', emissiveI: 0.5 });
    addBox(g, 0.6, 0.2, 0.6, ax + i, 0.4, az + 9, '#f4d06f', { emissive: '#f4d06f', emissiveI: 0.5 });
  }

  const takeoff = buildPlane();
  const landing = buildPlane();
  takeoff.scale.setScalar(0.85);
  landing.scale.setScalar(0.85);
  g.add(takeoff, landing);
  takeoff.visible = false;
  landing.visible = false;

  return { group: g, takeoff, landing, ax, az };
}

function updateAirport(airport, t) {
  if (!airport) return;
  const { takeoff, landing, ax, az } = airport;
  const cycle = 26;
  const a = (t + 2) % cycle;
  if (a < 2) {
    takeoff.visible = false;
  } else if (a < 9) {
    takeoff.visible = true;
    const p = (a - 2) / 7;
    takeoff.position.set(ax - 105 + p * 155, 1.4, az);
    takeoff.rotation.y = 0;
  } else if (a < 16) {
    takeoff.visible = true;
    const p = (a - 9) / 7;
    takeoff.position.set(ax + 50 + p * 150, 1.4 + p * 80, az + p * 18);
    takeoff.rotation.y = -0.12;
    takeoff.rotation.z = p * 0.18;
  } else {
    takeoff.visible = false;
  }

  const b = (t + 14) % cycle;
  if (b < 2) {
    landing.visible = false;
  } else if (b < 9) {
    landing.visible = true;
    const p = (b - 2) / 7;
    landing.position.set(ax + 170 - p * 150, 1.4 + 80 * (1 - p), az + 18 * (1 - p));
    landing.rotation.y = Math.PI;
    landing.rotation.z = -0.18 * (1 - p);
  } else if (b < 16) {
    landing.visible = true;
    const p = (b - 9) / 7;
    landing.position.set(ax + 20 - p * 125, 1.4, az);
    landing.rotation.y = Math.PI;
  } else {
    landing.visible = false;
  }
}

// ---------------------------------------------------------------------------
// Parking, supermarket and the virtual bazaar
// ---------------------------------------------------------------------------
function buildParking(parent) {
  const g = new THREE.Group();
  parent.add(g);
  const px = -500, pz = 200;
  addBox(g, 46, 0.15, 34, px, 0.08, pz, '#8f9389');
  for (let i = -4; i <= 4; i++) addBox(g, 0.18, 0.05, 26, px + i * 5, 0.18, pz, '#f4f1e6');
  const colors = ['#e4572e', '#2a9d8f', '#4c86a8', '#f2a33c', '#b56576', '#d9cbb5'];
  for (let i = -2; i <= 2; i++) {
    addBox(g, 3.2, 1.2, 5, px + i * 5, 0.75, pz - 7, colors[(i + 2) % colors.length]);
    addBox(g, 2.6, 0.6, 2.2, px + i * 5, 1.5, pz - 7, '#20242a');
  }
  addSign(g, 'PARKING', 10, 1.8, px, 7, pz + 19, { bg: '#123a4a', fg: '#f4d06f', width: 512, height: 100, border: false });
  for (const dx of [-4, 4]) addCyl(g, 0.12, 0.16, 6, px + dx, 3, pz + 17, '#8a9099', 6);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
}

function buildSupermarket(parent) {
  const g = new THREE.Group();
  parent.add(g);
  const sx = -200, sz = 480;
  addBox(g, 54, 0.2, 40, sx, 0.1, sz, '#b9b3a6');
  addBox(g, 40, 9, 20, sx, 4.5, sz - 4, '#f6f1e6');
  addBox(g, 41, 1.2, 21, sx, 9.4, sz - 4, '#e4572e');
  addBox(g, 30, 5, 0.4, sx, 4.2, sz + 6.1, '#8fb6c9');
  addSign(g, 'SUPERMARKET', 26, 2.4, sx, 12, sz + 10, { bg: '#123a4a', fg: '#f4d06f', width: 1024, height: 120, border: false });
  for (let i = -2; i <= 2; i++) {
    addBox(g, 6, 0.5, 3, sx + i * 9, 3.5, sz + 8, ['#e4572e', '#f2a33c', '#2a9d8f'][Math.abs(i) % 3]);
  }
  for (const [x, z] of [[sx - 18, sz + 15], [sx + 18, sz + 15]]) {
    addBox(g, 3, 1.2, 4, x, 0.75, z, '#d9d3c4');
    addBox(g, 2.5, 0.6, 2, x, 1.5, z, '#20242a');
  }
  addSign(g, 'OPEN 24 HOURS', 12, 1.4, sx, 8, sz + 10.5, { bg: '#1e5b3a', fg: '#f4f1e6', width: 512, height: 90, border: false });
  g.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
}

function buildBazaar(parent) {
  const g = new THREE.Group();
  parent.add(g);
  const bx = 0, bz = 500;
  addBox(g, 110, 0.18, 60, bx, 0.09, bz, '#d9cbb5');
  const baseGeo = new THREE.BoxGeometry(3.2, 2.3, 3.2);
  const roofGeo = new THREE.BoxGeometry(3.8, 0.35, 3.8);
  const baseMat = new THREE.MeshStandardMaterial({ color: '#f6f1e6', roughness: 0.9 });
  const roofMat = new THREE.MeshStandardMaterial({ color: '#e4572e', roughness: 0.8 });
  const bases = new THREE.InstancedMesh(baseGeo, baseMat, 50);
  const roofs = new THREE.InstancedMesh(roofGeo, roofMat, 50);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const palette = ['#e4572e', '#f2a33c', '#2a9d8f', '#4c86a8', '#b56576', '#f4d06f'];
  for (let i = 0; i < 50; i++) {
    const col = i % 10;
    const row = Math.floor(i / 10);
    const x = bx - 40.5 + col * 9;
    const z = bz - 20 + row * 8;
    dummy.position.set(x, 1.15, z);
    dummy.rotation.y = row % 2 ? 0.03 : -0.03;
    dummy.updateMatrix();
    bases.setMatrixAt(i, dummy.matrix);
    dummy.position.y = 2.45;
    dummy.updateMatrix();
    roofs.setMatrixAt(i, dummy.matrix);
    color.set(palette[i % palette.length]);
    roofs.setColorAt(i, color);
  }
  bases.instanceMatrix.needsUpdate = true;
  roofs.instanceMatrix.needsUpdate = true;
  if (roofs.instanceColor) roofs.instanceColor.needsUpdate = true;
  g.add(bases, roofs);
  // entrance and sign
  for (const dx of [-52, 52]) addBox(g, 2.4, 12, 2.4, bx + dx, 6, bz + 28, '#e4572e');
  addBox(g, 110, 2.2, 2.2, bx, 12, bz + 28, '#f4f1e6');
  addSign(g, 'VIRTUAL BAZAAR · 50 SHOPS', 52, 3.2, bx, 12, bz + 29.3, { bg: '#1e5b3a', fg: '#f4d06f', width: 1024, height: 120, border: false });
  const hit = new THREE.Mesh(
    new THREE.BoxGeometry(112, 18, 60),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
  );
  hit.position.set(bx, 9, bz);
  hit.userData.bazaar = true;
  g.add(hit);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  return { group: g, hit, x: bx, z: bz };
}

export function buildOuter(scene) {
  const group = new THREE.Group();
  group.name = 'outer-chennai';
  scene.add(group);
  const forest = buildForest(scene);
  const airport = buildAirport(group);
  buildParking(group);
  buildSupermarket(group);
  const bazaar = buildBazaar(group);
  function update(t) {
    updateAirport(airport, t);
  }
  update(0);
  return { group, forest, airport, bazaar, update };
}

import * as THREE from 'three';
import { shoreX } from './config.js?v=11';
import { makeSignTexture } from './textures.js?v=12';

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

function addSphere(g, r, x, y, z, color, opts = {}) {
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(r, opts.seg ?? 10, opts.seg ?? 8),
    opts.material || mat(color, opts),
  );
  m.position.set(x, y, z);
  if (opts.scaleY) m.scale.y = opts.scaleY;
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
    [-520, 760, 230], [0, 500, 95], [-200, 480, 55], [-500, 200, 55],
    [-430, 520, 110], [120, 600, 150], [-120, 720, 170], [-430, 330, 90],
    [250, 430, 90], [-240, 380, 90], [-300, 610, 130], [-430, 120, 42], [195, -300, 40],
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
  const ax = -520, az = 760;
  addBox(g, 320, 0.2, 110, ax, 0.1, az, '#7fae62');
  addBox(g, 300, 0.14, 24, ax, 0.2, az, '#343a42');
  addBox(g, 300, 0.05, 0.7, ax, 0.29, az, '#f4f1e6');
  for (let i = -140; i <= 140; i += 20) addBox(g, 14, 0.05, 0.4, ax + i, 0.3, az, '#f4f1e6');
  // terminal + control tower + hangar
  addBox(g, 104, 15, 32, ax, 7.5, az + 44, '#e9dcc3');
  addBox(g, 107, 1.6, 34, ax, 15.8, az + 44, '#d6453b');
  addBox(g, 66, 8, 0.6, ax, 7.5, az + 60.2, '#8fb6c9', { material: mat('#8fb6c9', { rough: 0.2 }) });
  for (let i = -3; i <= 3; i++) {
    addBox(g, 0.7, 9, 0.9, ax + i * 9.2, 4.5, az + 60.8, '#d9d3c4');
  }
  addSign(g, 'CHENNAI AIRPORT', 46, 3.6, ax, 19, az + 61.2, { bg: '#123a4a', fg: '#f4d06f', width: 1024, height: 120, border: false });
  addCyl(g, 4.6, 5.4, 26, ax + 68, 13, az + 46, '#e9dcc3', 12);
  addBox(g, 10, 7, 10, ax + 68, 28.5, az + 46, '#8fb6c9');
  addBox(g, 11, 1, 11, ax + 68, 32.5, az + 46, '#d6453b');
  addCyl(g, 0.22, 0.22, 3.4, ax + 68, 34.2, az + 46, '#f4d06f', 6);
  addSphere(g, 0.7, ax + 68, 36, az + 46, '#f4d06f', { seg: 8 });
  addBox(g, 52, 17, 34, ax - 78, 8.5, az + 46, '#d9d3c4');
  addBox(g, 55, 1.4, 37, ax - 78, 17.5, az + 46, '#8a9099');
  addBox(g, 12, 8, 4, ax - 78, 4, az + 63.2, '#5e6a74');
  // parked plane
  const parked = buildPlane();
  parked.position.set(ax + 84, 1.6, az + 24);
  parked.rotation.y = 0.2;
  parked.scale.setScalar(1.15);
  g.add(parked);

  // runway lights
  for (let i = -140; i <= 140; i += 20) {
    addBox(g, 0.7, 0.24, 0.7, ax + i, 0.42, az - 12, '#f4d06f', { emissive: '#f4d06f', emissiveI: 0.6 });
    addBox(g, 0.7, 0.24, 0.7, ax + i, 0.42, az + 12, '#f4d06f', { emissive: '#f4d06f', emissiveI: 0.6 });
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
    takeoff.position.set(ax - 140 + p * 280, 1.4, az);
    takeoff.rotation.y = 0;
  } else if (a < 16) {
    takeoff.visible = true;
    const p = (a - 9) / 7;
    takeoff.position.set(ax + 140 + p * 150, 1.4 + p * 80, az + p * 18);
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
    landing.position.set(ax + 290 - p * 150, 1.4 + 80 * (1 - p), az + 18 * (1 - p));
    landing.rotation.y = Math.PI;
    landing.rotation.z = -0.18 * (1 - p);
  } else if (b < 16) {
    landing.visible = true;
    const p = (b - 9) / 7;
    landing.position.set(ax + 140 - p * 280, 1.4, az);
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

  // paved market floor + centre aisle
  addBox(g, 152, 0.22, 84, bx, 0.11, bz, '#ded2bc');
  addBox(g, 148, 0.08, 80, bx, 0.24, bz, '#cec0a6');
  addBox(g, 16, 0.05, 78, bx, 0.3, bz, '#efe7d6');
  for (let r = 0; r < 5; r++) {
    addBox(g, 142, 0.04, 2.4, bx, 0.31, bz - 23 + r * 11.5, '#e8ddc9');
  }

  const cats = [
    { label: 'CAFÉ', roof: '#e4572e', awning: '#f4d06f' },
    { label: 'BOOKS', roof: '#2a9d8f', awning: '#f6efe0' },
    { label: 'FLOWERS', roof: '#b56576', awning: '#f2a33c' },
    { label: 'TEXTILES', roof: '#4c86a8', awning: '#e4572e' },
    { label: 'SPICES', roof: '#d4a017', awning: '#2a9d8f' },
    { label: 'TOYS', roof: '#8b7bb5', awning: '#f4d06f' },
    { label: 'SNACKS', roof: '#c96f3f', awning: '#f6efe0' },
    { label: 'CRAFTS', roof: '#1f6b62', awning: '#e8a33a' },
  ];
  const signMats = cats.map((c) => new THREE.MeshBasicMaterial({
    map: makeSignTexture(c.label, {
      bg: '#15332b', fg: c.awning, width: 512, height: 110, border: false,
    }),
    toneMapped: false,
  }));

  const n = 50;
  const bodyGeo = new THREE.BoxGeometry(5, 3.2, 4.4);
  const roofGeo = new THREE.BoxGeometry(6.4, 0.45, 5.6);
  const awningGeo = new THREE.BoxGeometry(5.8, 0.18, 2.1);
  const counterGeo = new THREE.BoxGeometry(4.4, 1, 0.7);
  const crateGeo = new THREE.BoxGeometry(1.2, 0.75, 0.8);
  const bodyMesh = new THREE.InstancedMesh(bodyGeo, mat('#f6efe0'), n);
  const roofMesh = new THREE.InstancedMesh(roofGeo, mat('#ffffff'), n);
  const awningMesh = new THREE.InstancedMesh(awningGeo, mat('#ffffff'), n);
  const counterMesh = new THREE.InstancedMesh(counterGeo, mat('#8b5e3c'), n);
  const crateMesh = new THREE.InstancedMesh(crateGeo, mat('#ffffff'), n);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const bodyTones = ['#f6efe0', '#f1e5cf', '#fbf5e9', '#e9dcc3'];

  for (let i = 0; i < n; i++) {
    const col = i % 10;
    const row = Math.floor(i / 10);
    const x = col < 5 ? -58 + col * 11 : 14 + (col - 5) * 11;
    const z = bz - 23 + row * 11.5;
    const cat = cats[i % cats.length];

    dummy.position.set(x, 1.8, z);
    dummy.rotation.set(0, row % 2 ? 0.025 : -0.025, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    bodyMesh.setMatrixAt(i, dummy.matrix);
    bodyMesh.setColorAt(i, color.set(bodyTones[i % bodyTones.length]));

    dummy.position.set(x, 3.62, z);
    dummy.updateMatrix();
    roofMesh.setMatrixAt(i, dummy.matrix);
    roofMesh.setColorAt(i, color.set(cat.roof));

    dummy.position.set(x, 3.1, z + 2.55);
    dummy.rotation.set(-0.08, 0, 0);
    dummy.updateMatrix();
    awningMesh.setMatrixAt(i, dummy.matrix);
    awningMesh.setColorAt(i, color.set(cat.awning));

    dummy.position.set(x, 0.5, z + 2.7);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    counterMesh.setMatrixAt(i, dummy.matrix);

    dummy.position.set(x + 1.9, 0.38, z + 3.3);
    dummy.updateMatrix();
    crateMesh.setMatrixAt(i, dummy.matrix);
    crateMesh.setColorAt(i, color.set(cat.roof));

    const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 0.95), signMats[i % signMats.length]);
    sign.position.set(x, 4.15, z + 2.62);
    g.add(sign);
  }
  for (const mesh of [bodyMesh, roofMesh, awningMesh, crateMesh]) {
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    g.add(mesh);
  }
  counterMesh.instanceMatrix.needsUpdate = true;
  g.add(counterMesh);

  // centre fountain + bazaar totem
  addCyl(g, 6.4, 7, 0.9, bx, 0.55, bz, '#d9cbb5', 22);
  addCyl(g, 5.2, 5.2, 0.32, bx, 1.02, bz, '#4c86a8', 22);
  addCyl(g, 1.2, 1.7, 3.2, bx, 2.6, bz, '#d9cbb5', 12);
  addSphere(g, 1.25, bx, 4.5, bz, '#f4d06f', { seg: 12 });
  addSign(g, 'VIRTUAL BAZAAR · 50 SHOPS', 26, 2.2, bx, 9.2, bz + 1, {
    bg: '#173a32', fg: '#f4d06f', width: 1024, height: 110, border: false,
  });

  // entrance arch
  for (const dx of [-68, 68]) {
    addBox(g, 3.2, 15, 3.2, bx + dx, 7.5, bz + 38, '#e4572e');
    addBox(g, 4.2, 0.8, 4.2, bx + dx, 15.2, bz + 38, '#f4d06f');
  }
  addBox(g, 150, 2.4, 3.2, bx, 15.2, bz + 38, '#f4f1e6');
  addSign(g, 'VIRTUAL BAZAAR', 54, 3.6, bx, 15.2, bz + 39.8, {
    bg: '#173a32', fg: '#f4d06f', width: 1024, height: 130, border: false,
  });

  // festoon bulbs down the centre aisle and across the entrance
  const bulbGeo = new THREE.SphereGeometry(0.19, 6, 5);
  const bulbs = new THREE.InstancedMesh(
    bulbGeo,
    mat('#ffe6a3', { emissive: '#f4d06f', emissiveI: 1.4 }),
    30,
  );
  let bi = 0;
  for (let z = 470; z <= 530; z += 6) {
    dummy.position.set(0, 5.4, z);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    bulbs.setMatrixAt(bi++, dummy.matrix);
  }
  for (let x = -60; x <= 60; x += 12) {
    dummy.position.set(x, 14.2, bz + 38);
    dummy.updateMatrix();
    bulbs.setMatrixAt(bi++, dummy.matrix);
  }
  bulbs.instanceMatrix.needsUpdate = true;
  g.add(bulbs);

  const hit = new THREE.Mesh(
    new THREE.BoxGeometry(156, 20, 88),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
  );
  hit.position.set(bx, 10, bz);
  hit.userData.bazaar = true;
  g.add(hit);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  return { group: g, hit, x: bx, z: bz };
}

function buildAuditorium(parent) {
  const g = new THREE.Group();
  parent.add(g);
  const ax = -300, az = 610;

  // plaza + stage deck
  addBox(g, 92, 0.2, 84, ax, 0.1, az, '#cabfa9');
  addBox(g, 74, 0.08, 66, ax, 0.22, az, '#b8ad96');
  addBox(g, 46, 1.2, 16, ax, 0.6, az + 20, '#5b3f2a');
  addBox(g, 46, 0.2, 16, ax, 1.3, az + 20, '#7a5233');

  // back wall + stage screen (the screen faces the seats)
  addBox(g, 47, 20, 1.2, ax, 10, az + 28, '#171b20');
  addBox(g, 38, 16, 0.7, ax, 9.5, az + 27.05, '#0b0f14');
  const screenW = 34;
  const screenH = 13.5;
  const stageScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(screenW, screenH),
    new THREE.MeshBasicMaterial({ color: '#05070a', toneMapped: false }),
  );
  stageScreen.position.set(ax, 9.5, az + 26.6);
  stageScreen.rotation.y = Math.PI;
  g.add(stageScreen);
  const stageSign = addSign(g, 'OPEN AUDITORIUM', 28, 2.6, ax, 18.3, az + 26.55, {
    bg: '#111a20', fg: '#f4d06f', width: 1024, height: 120, border: false, rotY: Math.PI,
  });
  for (const dx of [-21, 21]) {
    addBox(g, 3.2, 16, 1, ax + dx, 8, az + 27.4, '#5a1d2a');
  }
  addBox(g, 40, 0.2, 0.8, ax, 1.45, az + 12.3, '#f4d06f', {
    emissive: '#f4d06f', emissiveI: 0.8,
  });
  addBox(g, 4.2, 0.5, 1.4, ax - 8, 1.65, az + 12.6, '#20242a');
  addBox(g, 4.2, 0.5, 1.4, ax + 8, 1.65, az + 12.6, '#20242a');

  // open truss roof
  for (const dx of [-23, 23]) addBox(g, 1.1, 14, 1.1, ax + dx, 7, az + 24, '#2f353d');
  addBox(g, 47, 1, 1.1, ax, 14, az + 24, '#2f353d');
  addBox(g, 50, 0.35, 18, ax, 14.25, az + 24, '#1b1f26');
  for (let i = 0; i < 6; i++) {
    addSphere(g, 0.38, ax - 20 + i * 8, 13.7, az + 24, '#f4d06f', {
      seg: 8, emissive: '#f4d06f', emissiveI: 1.2,
    });
  }

  // speakers + stage edge lights
  for (const dx of [-27, 27]) {
    addBox(g, 3.2, 7.5, 3.2, ax + dx, 3.75, az + 17, '#20242a');
    addBox(g, 1, 2.4, 1, ax + dx, 5.8, az + 15.4, '#8fb6c9', { emissive: '#8fb6c9', emissiveI: 0.2 });
  }
  for (let i = 0; i < 8; i++) {
    addBox(g, 0.7, 0.25, 0.7, ax - 19 + i * 5.4, 1.45, az + 12.2, '#f4d06f', {
      emissive: '#f4d06f', emissiveI: 0.7,
    });
  }

  // amphitheatre tiers
  for (let r = 0; r < 5; r++) {
    const h = 0.4 + r * 0.36;
    addBox(g, 62, h, 4.6, ax, h / 2 + 0.2, az + 8 - r * 5, '#d3c5ab');
  }

  // tiered seating: base + backrest + armrests read as real seats
  const baseGeo = new THREE.BoxGeometry(1.5, 0.28, 1.3);
  const backGeo = new THREE.BoxGeometry(1.5, 1.05, 0.22);
  const armGeo = new THREE.BoxGeometry(0.16, 0.5, 1.05);
  const seatBase = new THREE.InstancedMesh(baseGeo, mat('#ffffff'), 40);
  const seatBack = new THREE.InstancedMesh(backGeo, mat('#ffffff'), 40);
  const seatArms = new THREE.InstancedMesh(armGeo, mat('#242830'), 80);
  const seatColors = ['#f4d06f', '#2a9d8f', '#e4572e', '#4c86a8', '#b56576'];
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  let si = 0;
  let ai = 0;
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 8; c++) {
      const x = ax - 24.5 + c * 7;
      const z = az + 8 - r * 5;
      const baseY = 0.75 + r * 0.36;
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);

      dummy.position.set(x, baseY, z);
      dummy.updateMatrix();
      seatBase.setMatrixAt(si, dummy.matrix);

      dummy.position.set(x, baseY + 0.58, z - 0.52);
      dummy.rotation.set(-0.16, 0, 0);
      dummy.updateMatrix();
      seatBack.setMatrixAt(si, dummy.matrix);

      const seatColor = seatColors[(r + c) % seatColors.length];
      color.set(seatColor);
      seatBase.setColorAt(si, color);
      seatBack.setColorAt(si, color);

      dummy.rotation.set(0, 0, 0);
      for (const dx of [-0.72, 0.72]) {
        dummy.position.set(x + dx, baseY + 0.35, z);
        dummy.updateMatrix();
        seatArms.setMatrixAt(ai++, dummy.matrix);
      }
      si++;
    }
  }
  for (const mesh of [seatBase, seatBack]) {
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    g.add(mesh);
  }
  seatArms.instanceMatrix.needsUpdate = true;
  g.add(seatArms);

  // side planters
  for (const [px, pz] of [[-40, 4], [40, 4], [-40, -18], [40, -18]]) {
    addCyl(g, 2.4, 2.8, 1.3, ax + px, 0.85, az + pz, '#9a7b55', 10);
    addSphere(g, 2.7, ax + px, 3.4, az + pz, '#3f7a45', { seg: 8, scaleY: 1.1 });
  }

  // colourful night rig: truss lamps, side LED strips and a screen wash
  const stageColors = ['#ff4f9a', '#2ad4c4', '#ffd166', '#7b6cff', '#ff7a3c', '#55e6a5'];
  const stageLights = [];
  for (let i = 0; i < 6; i++) {
    const c = stageColors[i];
    const m = new THREE.MeshStandardMaterial({
      color: c, emissive: new THREE.Color(c), emissiveIntensity: 0.2, roughness: 0.3,
    });
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), m);
    lamp.position.set(ax - 20 + i * 8, 13.65, az + 24);
    g.add(lamp);
    stageLights.push(m);
  }
  const ledStrips = [];
  for (const [dx, colorHex] of [[-24, '#2ad4c4'], [24, '#ff4f9a']]) {
    const m = new THREE.MeshStandardMaterial({
      color: colorHex, emissive: new THREE.Color(colorHex), emissiveIntensity: 0.2, roughness: 0.35,
    });
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.4, 11, 0.4), m);
    strip.position.set(ax + dx, 6.5, az + 26.3);
    g.add(strip);
    ledStrips.push(m);
  }
  const screenGlowMat = new THREE.MeshBasicMaterial({
    color: '#7b6cff', transparent: true, opacity: 0, depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const screenGlow = new THREE.Mesh(new THREE.PlaneGeometry(screenW + 8, screenH + 6), screenGlowMat);
  screenGlow.position.set(ax, 9.5, az + 26.45);
  g.add(screenGlow);

  let night = 0;
  function setNight(f) {
    night = f;
    for (const m of stageLights) m.emissiveIntensity = 0.15 + f * 2.8;
    for (const m of ledStrips) m.emissiveIntensity = 0.1 + f * 2.2;
    screenGlowMat.opacity = f * 0.28;
  }
  function update(t) {
    if (night < 0.05) return;
    const temp = new THREE.Color();
    for (let i = 0; i < stageLights.length; i++) {
      temp.setHSL((t * 0.05 + i * 0.16) % 1, 0.78, 0.58);
      stageLights[i].color.copy(temp);
      stageLights[i].emissive.copy(temp);
    }
    for (let i = 0; i < ledStrips.length; i++) {
      temp.setHSL((t * 0.04 + 0.45 + i * 0.5) % 1, 0.8, 0.6);
      ledStrips[i].color.copy(temp);
      ledStrips[i].emissive.copy(temp);
    }
  }

  const hit = new THREE.Mesh(
    new THREE.BoxGeometry(96, 24, 88),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
  );
  hit.position.set(ax, 12, az);
  hit.userData.auditorium = true;
  g.add(hit);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  return { group: g, hit, x: ax, z: az, screen: stageScreen, screenW, screenH, setNight, update };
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
  const auditorium = buildAuditorium(group);
  function update(t) {
    updateAirport(airport, t);
    auditorium.update(t);
  }
  function setNight(f) {
    auditorium.setNight(f);
  }
  update(0);
  return { group, forest, airport, bazaar, auditorium, update, setNight };
}

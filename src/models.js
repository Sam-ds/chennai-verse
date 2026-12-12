// Local vehicle models (.glb). A GLB is data, not code, but it is still
// untrusted input: only same-origin files under ./assets/models/ are accepted,
// external texture/buffer URIs are refused, unsupported required extensions are
// refused, and the file size is capped. Any failure resolves to null so the
// caller can fall back to the procedural models.
import * as THREE from 'three';

const MAX_BYTES = 6 * 1024 * 1024;
const cache = new Map();
let loader = null;
let GLTFLoaderClass = null;

function parseGlbJson(buffer) {
  if (!buffer || buffer.byteLength < 20) return null;
  const view = new DataView(buffer);
  if (view.getUint32(0, true) !== 0x46546c67) return null; // 'glTF'
  const version = view.getUint32(4, true);
  if (version !== 2) return null;
  const jsonLen = view.getUint32(12, true);
  if (jsonLen <= 0 || 20 + jsonLen > buffer.byteLength) return null;
  const chunkType = view.getUint32(16, true);
  if (chunkType !== 0x4e4f534a) return null; // 'JSON'
  try {
    return JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, jsonLen)));
  } catch {
    return null;
  }
}

function inspect(buffer) {
  const json = parseGlbJson(buffer);
  if (!json) return null;
  for (const list of [json.buffers, json.images]) {
    for (const item of list || []) {
      if (item && item.uri && !item.uri.startsWith('data:')) return null;
    }
  }
  if ((json.extensionsRequired || []).length) return null;
  return json;
}

// Turn a wheel node into a pivot at its axle so it can spin in code.
function setupWheels(wrap, lean, names) {
  const wheels = [];
  wrap.updateMatrixWorld(true);
  for (const name of names) {
    const node = lean.getObjectByName(name);
    if (!node) continue;
    const box = new THREE.Box3().setFromObject(node);
    const center = box.getCenter(new THREE.Vector3());
    const local = lean.worldToLocal(center.clone());
    const pivot = new THREE.Group();
    pivot.name = `wheel-${name}`;
    pivot.position.copy(local);
    lean.add(pivot);
    pivot.updateMatrixWorld(true);
    pivot.attach(node);
    pivot.userData.radius = Math.max(0.18, (box.max.y - box.min.y) / 2);
    wheels.push(pivot);
  }
  wrap.userData.wheels = wheels;
}

function normalize(model, opts = {}) {
  const wrap = new THREE.Group();
  wrap.name = opts.name || 'vehicle-model';

  // Heading goes on the wrap, lean on an inner group sharing the ground origin.
  // The axis group carries yaw/axis corrections in the city's frame, so a
  // baked Sketchfab rotation can't turn a local rotateY() into a sideways roll.
  const lean = new THREE.Group();
  lean.name = 'lean';
  const axis = new THREE.Group();
  axis.name = 'axis';
  wrap.add(lean);
  lean.add(axis);
  axis.add(model);

  for (const name of opts.exclude || []) {
    const node = model.getObjectByName(name);
    if (node) node.removeFromParent();
  }

  model.traverse((o) => {
    if (!o.isMesh) return;
    // The city freezes shadows for performance, so vehicles only receive the
    // ambient light and stay cheap.
    o.castShadow = false;
    o.receiveShadow = false;
  });

  wrap.updateMatrixWorld(true);
  let box = new THREE.Box3().setFromObject(wrap);
  let size = box.getSize(new THREE.Vector3());
  // Make the longest horizontal dimension run along Z (the city's forward).
  if (size.x > size.z * 1.05) axis.rotation.y += Math.PI / 2;
  if (opts.yaw) axis.rotation.y += opts.yaw;

  wrap.updateMatrixWorld(true);
  box = new THREE.Box3().setFromObject(wrap);
  size = box.getSize(new THREE.Vector3());

  const target = opts.length || 4.3;
  const span = Math.max(size.x, size.z, 0.001);
  model.scale.multiplyScalar(target / span);

  wrap.updateMatrixWorld(true);
  box = new THREE.Box3().setFromObject(wrap);
  const center = box.getCenter(new THREE.Vector3());
  // Bottom of the wheels on y = 0, centred on the wheelbase.
  axis.position.x -= center.x;
  axis.position.z -= center.z;
  axis.position.y -= box.min.y;
  wrap.updateMatrixWorld(true);

  if (opts.wheels && opts.wheels.length) setupWheels(wrap, lean, opts.wheels);
  wrap.userData.lean = lean;
  wrap.updateMatrixWorld(true);
  return wrap;
}

async function loadOne(url, opts) {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const buffer = await res.arrayBuffer();
    if (buffer.byteLength > MAX_BYTES) return null;
    if (!inspect(buffer)) return null;
    if (!GLTFLoaderClass) {
      const mod = await import('three/addons/loaders/GLTFLoader.js');
      GLTFLoaderClass = mod.GLTFLoader;
    }
    if (!loader) loader = new GLTFLoaderClass();
    const gltf = await new Promise((resolve, reject) => {
      loader.parse(buffer, './assets/models/', resolve, reject);
    });
    const root = gltf.scene;
    const src = opts.node ? root.getObjectByName(opts.node) : root;
    if (!src) return null;
    // Bake the node's place in the pack so a single vehicle can be lifted out.
    root.updateMatrixWorld(true);
    const model = src.clone(true);
    model.applyMatrix4(src.matrixWorld);
    return normalize(model, opts);
  } catch {
    return null;
  }
}

export function preloadVehicle(url, opts = {}) {
  if (!url || !url.startsWith('./assets/models/')) return Promise.resolve(null);
  const key = [
    url,
    opts.node || '',
    opts.length || 4.3,
    opts.yaw || 0,
    (opts.exclude || []).join(','),
    (opts.wheels || []).join(','),
    opts.name || '',
  ].join('|');
  if (!cache.has(key)) cache.set(key, loadOne(url, opts));
  return cache.get(key);
}

export function cloneVehicle(group) {
  return group ? group.clone(true) : null;
}

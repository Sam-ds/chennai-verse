import * as THREE from 'three';
import { makeGlowTexture } from './textures.js?v=12';
import { pinColor } from './pins.js?v=29';

/**
 * Vertical "community pin" beacons: a ground ring, a thin stem and a glowing orb.
 * Clicking the orb opens the pin card; hovering lifts it.
 */
export function buildPinLayer(scene, pins) {
  const group = new THREE.Group();
  group.name = 'community-pins';
  scene.add(group);

  const glowTex = makeGlowTexture();
  const items = new Map();
  const hits = [];
  const mine = new Set();
  let othersVisible = true;

  const ringGeo = new THREE.RingGeometry(1.1, 1.85, 28);
  ringGeo.rotateX(-Math.PI / 2);

  const stemGeo = new THREE.CylinderGeometry(0.045, 0.045, 15, 4);
  stemGeo.translate(0, 7.5, 0);

  const orbGeo = new THREE.SphereGeometry(0.95, 12, 10);
  const orbitGeo = new THREE.TorusGeometry(1.75, 0.055, 5, 24);
  const hitGeo = new THREE.SphereGeometry(4.5, 8, 6);
  const hitMat = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });

  // Hidden-message pins combine a gold key with a little envelope.
  function buildSecretMarker(color) {
    const gold = new THREE.MeshBasicMaterial({ color, toneMapped: false });
    const paper = new THREE.MeshBasicMaterial({ color: '#f6efe0', toneMapped: false });
    const g = new THREE.Group();

    const key = new THREE.Group();
    const head = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.55, 8, 20), gold);
    head.position.x = -3;
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(6.6, 1.1, 1.1), gold);
    shaft.position.x = 0.9;
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.4, 1.1), gold);
    tooth.position.set(3.2, -1.5, 0);
    const tooth2 = new THREE.Mesh(new THREE.BoxGeometry(1, 1.6, 1), gold);
    tooth2.position.set(4.4, -1.1, 0);
    key.add(head, shaft, tooth, tooth2);
    key.rotation.z = -0.5;
    key.position.y = 2.6;
    g.add(key);

    const body = new THREE.Mesh(new THREE.BoxGeometry(4.6, 3.1, 0.28), paper);
    body.position.y = -1.9;
    g.add(body);
    const flapL = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.2, 0.3), gold);
    flapL.position.set(-1.1, -1.3, 0.16);
    flapL.rotation.z = -0.55;
    g.add(flapL);
    const flapR = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.2, 0.3), gold);
    flapR.position.set(1.1, -1.3, 0.16);
    flapR.rotation.z = 0.55;
    g.add(flapR);
    const seal = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.32, 10), gold);
    seal.rotation.x = Math.PI / 2;
    seal.position.set(0, -1.9, 0.24);
    g.add(seal);

    return g;
  }

  function add(pin) {
    if (items.has(pin.id)) return;
    const color = pinColor(pin.template);
    const g = new THREE.Group();
    g.position.set(pin.x, 0.22, pin.z);

    const ringMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = 0.2;
    g.add(ring);

    const stemMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      toneMapped: false,
    });
    g.add(new THREE.Mesh(stemGeo, stemMat));

    const orbMat = new THREE.MeshBasicMaterial({ color, toneMapped: false });
    const orb = new THREE.Mesh(orbGeo, orbMat);
    orb.position.y = 15.2;
    g.add(orb);

    const haloMat = new THREE.SpriteMaterial({
      map: glowTex,
      color,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    const halo = new THREE.Sprite(haloMat);
    halo.position.y = 15.2;
    halo.scale.set(9, 9, 1);
    g.add(halo);

    const orbit = new THREE.Mesh(orbitGeo, orbMat);
    orbit.position.y = 15.2;
    orbit.rotation.x = Math.PI / 2;
    g.add(orbit);

    let secretKey = null;
    if (pin.template === 'secret') {
      orb.visible = false;
      orbit.visible = true;
      orbit.scale.setScalar(2.1);
      secretKey = buildSecretMarker(color);
      secretKey.position.y = 15.2;
      secretKey.scale.setScalar(0.55);
      g.add(secretKey);
    }

    const hit = new THREE.Mesh(hitGeo, hitMat);
    hit.position.y = 15.2;
    hit.userData.pinId = pin.id;
    g.add(hit);
    hits.push(hit);

    group.add(g);
    items.set(pin.id, {
      pin,
      group: g,
      orb,
      halo,
      ring,
      orbit,
      secret: secretKey,
      haloMat,
      ringMat,
      hidden: !!pin.hidden,
      phase: Math.random() * Math.PI * 2,
    });
    g.visible = !pin.hidden && (othersVisible || mine.has(pin.id));
  }

  function applyVisibility() {
    for (const [id, item] of items) {
      item.group.visible = !item.hidden && (othersVisible || mine.has(id));
    }
  }

  function markMine(id) {
    mine.add(id);
    const item = items.get(id);
    if (item) item.group.visible = !item.hidden;
  }

  function setHidden(id, hidden) {
    const item = items.get(id);
    if (!item) return;
    item.hidden = !!hidden;
    item.pin.hidden = !!hidden;
    item.group.visible = !item.hidden && (othersVisible || mine.has(id));
  }

  function setOthersVisible(v) {
    othersVisible = !!v;
    applyVisibility();
  }

  function remove(id) {
    const item = items.get(id);
    if (!item) return;
    group.remove(item.group);
    items.delete(id);
    const idx = hits.findIndex((h) => h.userData.pinId === id);
    if (idx >= 0) hits.splice(idx, 1);
  }

  function visibleHits() {
    return hits.filter((h) => {
      const item = items.get(h.userData.pinId);
      return item && item.group.visible;
    });
  }

  pins.forEach(add);

  function setHover(id) {
    for (const [pid, item] of items) {
      const active = pid === id;
      item.orb.scale.setScalar(active ? 1.55 : 1);
      item.haloMat.opacity = active ? 0.9 : 0.55;
      item.ringMat.opacity = active ? 1 : 0.72;
    }
  }

  function update(t) {
    for (const item of items.values()) {
      const y = 15.2 + Math.sin(t * 1.35 + item.phase) * 0.45;
      item.orb.position.y = y;
      item.halo.position.y = y;
      item.orbit.position.y = y;
      item.orbit.rotation.z = t * 0.7 + item.phase;
      if (item.secret) {
        item.secret.position.y = y;
        item.secret.rotation.y = t * 0.6;
      }
    }
  }

  function getPosition(id) {
    const item = items.get(id);
    if (!item) return null;
    return item.group.position.clone().setY(15.2);
  }

  function find(id) {
    return items.get(id)?.pin || null;
  }

  function all() {
    return [...items.values()].map((i) => i.pin);
  }

  return {
    group, add, items, hits, setHover, update, getPosition, find, all,
    markMine, setOthersVisible, visibleHits, remove, setHidden,
  };
}

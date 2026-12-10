import * as THREE from 'three';
import { TIERS, ZONE_BY_ID } from './config.js?v=11';
import { makeAdTexture, makeGlowTexture } from './textures.js?v=12';

const frameMat = new THREE.MeshStandardMaterial({
  color: '#1b1f26',
  roughness: 0.55,
  metalness: 0.45,
});

export function buildBillboards(scene, slots) {
  const group = new THREE.Group();
  group.name = 'billboards';
  scene.add(group);

  const glowTex = makeGlowTexture();
  const hitMat = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const items = new Map();
  const hits = [];
  let hovered = null;
  let night = 0;
  let walkFocus = null;

  const tierOf = (slot) => TIERS[slot.tier];

  for (const slot of slots) {
    const [w, h] = slot.size;
    const tier = tierOf(slot);
    const zone = ZONE_BY_ID[slot.zoneId];
    const meta = {
      zoneName: zone ? zone.name : '',
      tierLabel: tier.label,
      tierColor: tier.color,
      price: tier.founding ?? slot.price,
    };
    const screenY = slot.type === 'roof'
      ? slot.hostH + 3.2 + h / 2
      : slot.y;

    const g = new THREE.Group();
    g.position.set(slot.x, 0, slot.z);
    g.rotation.y = slot.rotY;
    g.userData.slot = slot;
    group.add(g);

    // --- support structure
    if (slot.type === 'roof') {
      for (const sx of [-w * 0.32, w * 0.32]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.6, 3.5, 0.6), frameMat);
        post.position.set(sx, slot.hostH + 1.75, -0.35);
        post.castShadow = true;
        g.add(post);
      }
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(w * 0.9, 0.5, 1.4), frameMat);
      plinth.position.set(0, slot.hostH + 0.25, -0.3);
      g.add(plinth);
    } else if (slot.type === 'pole') {
      const totalH = screenY + h / 2;
      for (const sx of [-w * 0.34, w * 0.34]) {
        const pole = new THREE.Mesh(new THREE.BoxGeometry(0.7, totalH, 0.7), frameMat);
        pole.position.set(sx, totalH / 2, -0.5);
        pole.castShadow = true;
        g.add(pole);
      }
    } else {
      // landmark-mounted: short struts against the facade
      for (const sx of [-w * 0.32, w * 0.32]) {
        const strut = new THREE.Mesh(new THREE.BoxGeometry(0.5, 2.6, 0.5), frameMat);
        strut.position.set(sx, screenY - h / 2 - 1.2, -0.5);
        g.add(strut);
      }
    }

    // --- frame
    const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 1.5, h + 1.5, 0.8), frameMat);
    frame.position.set(0, screenY, -0.5);
    frame.castShadow = true;
    g.add(frame);

    // --- tier border
    const borderMat = new THREE.MeshStandardMaterial({
      color: tier.color,
      emissive: new THREE.Color(tier.color),
      emissiveIntensity: 0.55,
      roughness: 0.4,
      metalness: 0.2,
    });
    const bt = 0.5;
    const borders = [
      [w + 1.9, bt, 0.5, 0, screenY + h / 2 + 0.45],
      [w + 1.9, bt, 0.5, 0, screenY - h / 2 - 0.45],
      [bt, h + 1.4, 0.5, -(w / 2 + 0.7), screenY],
      [bt, h + 1.4, 0.5, w / 2 + 0.7, screenY],
    ];
    for (const [bw, bh, bd, bx, by] of borders) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), borderMat);
      b.position.set(bx, by, 0.02);
      g.add(b);
    }

    // --- ad artwork
    const texObj = makeAdTexture(slot.advertiser, meta);
    const screenMat = new THREE.MeshBasicMaterial({
      map: texObj.texture,
      toneMapped: false,
    });
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(w, h), screenMat);
    screen.position.set(0, screenY, 0.06);
    g.add(screen);

    // --- glow
    const glowMat = new THREE.MeshBasicMaterial({
      map: glowTex,
      color: new THREE.Color(tier.color),
      transparent: true,
      opacity: 0.06,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.9, h * 2.6), glowMat);
    glow.position.set(0, screenY, -1.6);
    glow.raycast = () => {};
    g.add(glow);

    // --- available marker
    const markerMat = new THREE.MeshStandardMaterial({
      color: tier.color,
      emissive: new THREE.Color(tier.color),
      emissiveIntensity: 1.2,
      roughness: 0.35,
      metalness: 0.1,
    });
    const marker = new THREE.Group();
    const diamond = new THREE.Mesh(new THREE.OctahedronGeometry(1.3, 0), markerMat);
    marker.add(diamond);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.14, 6, 24), markerMat);
    ring.rotation.x = Math.PI / 2;
    marker.add(ring);
    marker.position.set(0, screenY + h / 2 + 3.2, 0);
    marker.visible = !slot.advertiser;
    marker.traverse((o) => { if (o.isMesh) o.castShadow = false; });
    g.add(marker);

    // --- raycaster target
    const hit = new THREE.Mesh(new THREE.PlaneGeometry(w + 3.5, h + 3.5), hitMat);
    hit.position.set(0, screenY, 0.7);
    hit.userData.slot = slot;
    hit.userData.billboardId = slot.id;
    g.add(hit);
    hits.push(hit);

    const item = {
      slot,
      group: g,
      screen,
      screenMat,
      texObj,
      borderMat,
      glowMat,
      marker,
      markerMat,
      screenY,
      hover: 0,
      baseScale: 1,
    };
    items.set(slot.id, item);
  }

  function drawSlot(slot, ad = slot.advertiser) {
    const item = items.get(slot.id);
    if (!item) return;
    const tier = TIERS[slot.tier];
    const zone = ZONE_BY_ID[slot.zoneId];
    const meta = {
      zoneName: zone ? zone.name : '',
      tierLabel: tier.label,
      tierColor: tier.color,
      price: tier.founding ?? slot.price,
    };
    item.texObj.draw(ad, meta);
    item.marker.visible = !ad;
  }

  function setHover(id) {
    hovered = id || null;
    for (const [sid, item] of items) {
      const isHover = sid === hovered;
      item.group.scale.setScalar(isHover ? 1.035 : 1);
      item.glowMat.opacity = (night ? 0.36 : 0.06) + (isHover ? 0.22 : 0);
      item.borderMat.emissiveIntensity = (0.55 + night * 1.3) + (isHover ? 0.9 : 0);
    }
  }

  // Walk mode: only boards near the walker (and roughly ahead) are drawn, so
  // each one appears as you cross it rather than filling the street from afar.
  function setWalkFocus(pos, dir) {
    walkFocus = pos ? { pos, dir } : null;
    for (const item of items.values()) {
      if (!pos) {
        item.group.visible = true;
        continue;
      }
      const dx = item.group.position.x - pos.x;
      const dz = item.group.position.z - pos.z;
      const d2 = dx * dx + dz * dz;
      let ahead = true;
      if (dir) {
        const inv = 1 / (Math.sqrt(d2) || 1);
        ahead = (dx * dir.x + dz * dir.z) * inv > -0.35;
      }
      item.group.visible = d2 < 195 * 195 && ahead;
    }
  }

  function setNight(f) {
    night = f;
    for (const item of items.values()) {
      const isHover = item.slot.id === hovered;
      item.borderMat.emissiveIntensity = 0.55 + f * 1.3 + (isHover ? 0.9 : 0);
      item.glowMat.opacity = f * 0.36 + (isHover ? 0.22 : 0) + 0.04;
      const boost = 1 + f * 0.15;
      item.screenMat.color.setRGB(boost, boost, boost);
      item.markerMat.emissiveIntensity = 1.2 + f * 1.8;
    }
  }

  function setViewDistance(d) {
    const far = d > 520;
    for (const item of items.values()) {
      item.marker.visible = !item.slot.advertiser && !far;
    }
  }

  function update(t) {
    for (const item of items.values()) {
      if (!item.marker.visible) continue;
      item.marker.position.y = item.screenY + item.slot.size[1] / 2 + 3.2
        + Math.sin(t * 1.6 + item.slot.x * 0.05) * 0.45;
      item.marker.rotation.y = t * 0.9;
    }
  }

  function getScreenPosition(id) {
    const item = items.get(id);
    if (!item) return null;
    return item.screen.getWorldPosition(new THREE.Vector3());
  }

  function getNormal(id) {
    const item = items.get(id);
    if (!item) return null;
    const n = new THREE.Vector3(0, 0, 1).applyQuaternion(item.group.quaternion);
    return n;
  }

  function itemsList() {
    return [...items.values()];
  }

  return {
    group,
    hits,
    items,
    itemsList,
    setHover,
    setNight,
    setWalkFocus,
    setViewDistance,
    update,
    drawSlot,
    getScreenPosition,
    getNormal,
    get hovered() { return hovered; },
  };
}

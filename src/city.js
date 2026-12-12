import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  PALETTE, shoreX, sandWidth, ROADS, RIVER, RIVER_WIDTH,
  DISTRICTS, STYLE_CONFIG, LANDMARKS, METRO, WINDOW_LIMIT,
} from './config.js?v=11';
import { SLOTS } from './ads.js?v=12';
import {
  mulberry32, rand, randInt, pick, clamp, shade, polylineDist, sampleAlong,
} from './utils.js';
import { makeGroundTexture, makeGlassTexture } from './textures.js?v=12';

// ---------------------------------------------------------------------------
// geometry helpers
// ---------------------------------------------------------------------------
function colorize(geo, color, keepUV = false) {
  let g = geo;
  if (g.index) g = g.toNonIndexed();
  for (const key of Object.keys(g.attributes)) {
    if (key === 'position' || key === 'normal') continue;
    if (keepUV && key === 'uv') continue;
    g.deleteAttribute(key);
  }
  if (!g.attributes.normal) g.computeVertexNormals();
  const c = new THREE.Color(color);
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    arr[i * 3] = c.r;
    arr[i * 3 + 1] = c.g;
    arr[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}

class Batch {
  constructor() {
    this.geos = [];
  }
  add(geo, color, keepUV = false) {
    this.geos.push(colorize(geo, color, keepUV));
  }
  build(material, cast = true, receive = true) {
    if (!this.geos.length) return null;
    const merged = mergeGeometries(this.geos, false);
    this.geos.length = 0;
    const mesh = new THREE.Mesh(merged, material);
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    return mesh;
  }
}

class QuadBatch {
  constructor() {
    this.pos = [];
    this.col = [];
  }
  addQuad(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz, color) {
    const c = new THREE.Color(color);
    // two triangles: a,b,c and a,c,d
    this.pos.push(ax, ay, az, bx, by, bz, cx, cy, cz, ax, ay, az, cx, cy, cz, dx, dy, dz);
    for (let i = 0; i < 6; i++) this.col.push(c.r, c.g, c.b);
  }
  build(material) {
    if (!this.pos.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, material);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    return mesh;
  }
}

function ribbonGeometry(pts, width, y) {
  const positions = [];
  const normals = [];
  const left = [];
  const right = [];
  const half = width / 2;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(pts.length - 1, i + 1)];
    let dx = b[0] - a[0];
    let dz = b[1] - a[1];
    const l = Math.hypot(dx, dz) || 1;
    dx /= l;
    dz /= l;
    const nx = -dz * half;
    const nz = dx * half;
    left.push([pts[i][0] + nx, pts[i][1] + nz]);
    right.push([pts[i][0] - nx, pts[i][1] - nz]);
  }
  const push = (p) => {
    positions.push(p[0], y, p[1]);
    normals.push(0, 1, 0);
  };
  for (let i = 0; i < pts.length - 1; i++) {
    const l0 = left[i];
    const r0 = right[i];
    const l1 = left[i + 1];
    const r1 = right[i + 1];
    push(l0); push(l1); push(r0);
    push(r0); push(l1); push(r1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  return g;
}

function variableStrip(leftPts, rightPts, y) {
  const positions = [];
  const normals = [];
  for (let i = 0; i < leftPts.length - 1; i++) {
    const l0 = leftPts[i];
    const r0 = rightPts[i];
    const l1 = leftPts[i + 1];
    const r1 = rightPts[i + 1];
    const tri = (a, b, c) => {
      positions.push(a[0], y, a[1], b[0], y, b[1], c[0], y, c[1]);
      normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
    };
    tri(l0, l1, r0);
    tri(r0, l1, r1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  return g;
}

// ---------------------------------------------------------------------------
// main builder
// ---------------------------------------------------------------------------
export function buildCity(scene) {
  const rnd = mulberry32(0x5eed2024);
  const solids = new Batch();
  const glassBatch = new Batch();
  const windows = new QuadBatch();
  const dayWindows = new QuadBatch();
  const roadsBatch = new Batch();

  const windowSet = new Set();
  const footprints = [];
  let windowCount = 0;

  const anchors = SLOTS.map((s) => ({ x: s.x, z: s.z, id: s.id, host: s.type === 'roof' }));

  // Large landmarks added after the original LANDMARKS table. Keeping their
  // footprints clear stops procedural buildings growing through stadiums,
  // parks, the zoo and the race circuit.
  const EXTRA_EXCLUSIONS = [
    { x: -240, z: 380, r: 76 },   // football ground
    { x: 120, z: 600, r: 132 },   // Vandalur Zoo
    { x: -120, z: 720, r: 150 },  // Chennai Circuit
    { x: -430, z: 520, r: 102 },  // Wonderland
    { x: -430, z: 330, r: 72 },   // Semmozhi Poonga
    { x: 250, z: 430, r: 72 },    // Adyar banyan
    { x: -430, z: 120, r: 38 },   // Wallajah Mosque
    { x: 195, z: -300, r: 36 },   // St. Mary's Church
  ];

  // The railway yard behind Chennai Central is a long east-west strip, so it
  // needs a rectangular exclusion — trees, lamps and buildings must stay off
  // the tracks.
  const RAIL_YARD = { x0: -178, x1: -38, z0: -330, z1: -304 };
  function inRailYard(x, z, pad = 0) {
    return x > RAIL_YARD.x0 - pad && x < RAIL_YARD.x1 + pad
      && z > RAIL_YARD.z0 - pad && z < RAIL_YARD.z1 + pad;
  }

  // The airport runway is a wide east-west strip near the city edge. Keep
  // buildings, trees and lamps off it so it never grows through the city.
  const AIRPORT_CLEAR = { x0: -704, x1: -336, z0: 722, z1: 826 };
  function inAirportClear(x, z, pad = 0) {
    return x > AIRPORT_CLEAR.x0 - pad && x < AIRPORT_CLEAR.x1 + pad
      && z > AIRPORT_CLEAR.z0 - pad && z < AIRPORT_CLEAR.z1 + pad;
  }

  // Chepauk is a large oval, so it needs an ellipse rather than a circle.
  const STADIUM = { x: 115, z: -150, rx: 136, rz: 104 };
  function inStadium(x, z, pad = 0) {
    const dx = (x - STADIUM.x) / (STADIUM.rx + pad);
    const dz = (z - STADIUM.z) / (STADIUM.rz + pad);
    return dx * dx + dz * dz < 1;
  }

  const AUDITORIUM_CLEAR = { x0: -360, x1: -240, z0: 555, z1: 665 };
  function inAuditoriumClear(x, z, pad = 0) {
    return x > AUDITORIUM_CLEAR.x0 - pad && x < AUDITORIUM_CLEAR.x1 + pad
      && z > AUDITORIUM_CLEAR.z0 - pad && z < AUDITORIUM_CLEAR.z1 + pad;
  }

  // ---------- land ---------------------------------------------------------
  const landShape = new THREE.Shape();
  landShape.moveTo(-1400, 1300);
  for (let z = -1300; z <= 1300; z += 20) {
    landShape.lineTo(shoreX(z), -z);
  }
  landShape.lineTo(-1400, -1300);
  landShape.closePath();
  const landGeo = new THREE.ShapeGeometry(landShape);
  landGeo.rotateX(-Math.PI / 2);
  landGeo.computeBoundingBox();
  {
    const pos = landGeo.attributes.position;
    const uv = landGeo.attributes.uv;
    const bb = landGeo.boundingBox;
    const w = Math.max(1, bb.max.x - bb.min.x);
    const d = Math.max(1, bb.max.z - bb.min.z);
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, (pos.getX(i) - bb.min.x) / w, (pos.getZ(i) - bb.min.z) / d);
    }
    uv.needsUpdate = true;
  }
  const groundTex = makeGroundTexture();
  groundTex.repeat.set(1, 1);
  groundTex.wrapS = groundTex.wrapT = THREE.ClampToEdgeWrapping;
  const landMat = new THREE.MeshStandardMaterial({
    color: '#eff1e6',
    map: groundTex,
    roughness: 0.98,
    metalness: 0,
  });
  const land = new THREE.Mesh(landGeo, landMat);
  land.position.y = 0;
  land.receiveShadow = true;
  scene.add(land);

  // ---------- ocean --------------------------------------------------------
  const waterGeo = new THREE.PlaneGeometry(3000, 4600, 100, 140);
  waterGeo.rotateX(-Math.PI / 2);
  waterGeo.translate(1800, -1.05, 0);
  const waterUniforms = {
    uTime: { value: 0 },
    uDeep: { value: new THREE.Color(PALETTE.waterDeep) },
    uShallow: { value: new THREE.Color(PALETTE.waterShallow) },
    uSky: { value: new THREE.Color('#dfe9e4') },
    uNight: { value: 0 },
  };
  const waterMat = new THREE.ShaderMaterial({
    uniforms: waterUniforms,
    vertexShader: /* glsl */`
      uniform float uTime;
      uniform float uNight;
      varying vec3 vWorld;
      varying float vWave;
      void main() {
        vec3 p = position;
        float amp = 1.0 - uNight;
        float w1 = sin(p.x * 0.055 + uTime * 0.8) * 0.55;
        float w2 = sin(p.z * 0.08 - uTime * 1.1) * 0.4;
        float w3 = sin((p.x + p.z) * 0.028 + uTime * 0.5) * 0.35;
        p.y += (w1 + w2 + w3) * amp;
        vWave = (w1 + w2) * amp;
        vec4 world = modelMatrix * vec4(p, 1.0);
        vWorld = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: /* glsl */`
      uniform float uTime;
      uniform vec3 uDeep;
      uniform vec3 uShallow;
      uniform vec3 uSky;
      uniform float uNight;
      varying vec3 vWorld;
      varying float vWave;
      void main() {
        float coast = 318.0 + sin(vWorld.z * 0.006) * 14.0 + sin(vWorld.z * 0.013 + 1.7) * 6.0;
        float dshore = vWorld.x - coast;
        float t = clamp(dshore / 460.0, 0.0, 1.0);
        vec3 col = mix(uShallow, uDeep, smoothstep(0.0, 1.0, t));
        col *= 1.0 + sin(vWorld.x * 0.018 + vWorld.z * 0.012 + uTime * 0.22) * 0.035;
        col *= 1.0 + sin(vWorld.x * 0.007 - vWorld.z * 0.005 + uTime * 0.12) * 0.03;
        float foam = sin(dshore * 0.5 - uTime * 1.5 + sin(vWorld.z * 0.045) * 2.2) * 0.5 + 0.5;
        float band = 1.0 - smoothstep(0.0, 26.0, dshore);
        col = mix(col, vec3(0.94, 0.99, 0.98), smoothstep(0.6, 1.0, foam) * band * 0.8);
        float dist = length(vWorld.xz - cameraPosition.xz);
        col = mix(col, uSky, smoothstep(900.0, 2400.0, dist));
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const water = new THREE.Mesh(waterGeo, waterMat);
  water.receiveShadow = false;
  water.castShadow = false;
  scene.add(water);

  // ---------- sand ---------------------------------------------------------
  const sandLeft = [];
  const sandRight = [];
  const wetLeft = [];
  const wetRight = [];
  for (let z = -1250; z <= 1250; z += 24) {
    const sx = shoreX(z);
    const sw = sandWidth(z);
    sandLeft.push([sx - sw - 6, z]);
    sandRight.push([sx + 2, z]);
    wetLeft.push([sx - 7, z]);
    wetRight.push([sx + 7, z]);
  }
  const sandMat = new THREE.MeshStandardMaterial({
    color: PALETTE.sand, roughness: 1, flatShading: true,
  });
  const sandMesh = new THREE.Mesh(variableStrip(sandLeft, sandRight, 0.16), sandMat);
  sandMesh.receiveShadow = true;
  scene.add(sandMesh);
  const wetMat = new THREE.MeshStandardMaterial({
    color: PALETTE.sandWet, roughness: 1,
  });
  const wetMesh = new THREE.Mesh(variableStrip(wetLeft, wetRight, 0.1), wetMat);
  wetMesh.receiveShadow = true;
  scene.add(wetMesh);

  // ---------- cooum river --------------------------------------------------
  const riverMat = new THREE.MeshStandardMaterial({
    color: '#2f7c84', roughness: 0.35, metalness: 0.1,
  });
  const riverGeo = ribbonGeometry(RIVER, RIVER_WIDTH, 0.07);
  const river = new THREE.Mesh(riverGeo, riverMat);
  river.receiveShadow = true;
  scene.add(river);
  // banks
  const bankMat = new THREE.MeshStandardMaterial({ color: '#d9c49a', roughness: 1 });
  scene.add(new THREE.Mesh(ribbonGeometry(RIVER, RIVER_WIDTH + 7, 0.045), bankMat));

  // ---------- roads --------------------------------------------------------
  for (const road of ROADS) {
    roadsBatch.add(ribbonGeometry(road.points, road.width + 11, 0.035), PALETTE.sidewalk, true);
    roadsBatch.add(ribbonGeometry(road.points, road.width, 0.085), PALETTE.asphalt, true);
    if (road.major) {
      const dashes = sampleAlong(road.points, 9.5);
      for (const d of dashes) {
        const g = new THREE.BoxGeometry(0.55, 0.05, 4.6);
        g.rotateY(d.angle);
        g.translate(d.x, 0.12, d.z);
        roadsBatch.add(g, PALETTE.line);
      }
    }
  }
  // Anna Salai passes over the Cooum on a low causeway
  const causeway = new THREE.BoxGeometry(30, 0.5, 48);
  causeway.translate(-41, 0.32, -197);
  solids.add(causeway, '#cfc2a8');

  // ---------- metro viaduct ------------------------------------------------
  const metroPts = METRO.points;
  for (let i = 0; i < metroPts.length - 1; i++) {
    const a = metroPts[i];
    const b = metroPts[i + 1];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const angle = Math.atan2(b[0] - a[0], b[1] - a[1]);
    const beam = new THREE.BoxGeometry(4.2, 2, len + 2);
    beam.rotateY(angle);
    beam.translate((a[0] + b[0]) / 2, METRO.height, (a[1] + b[1]) / 2);
    solids.add(beam, '#b9b3a6');
  }
  const metroSamples = sampleAlong(metroPts, 26);
  for (const p of metroSamples) {
    const pillar = new THREE.CylinderGeometry(0.9, 1.15, METRO.height, 8);
    pillar.translate(p.x, METRO.height / 2, p.z);
    solids.add(pillar, '#c7c0b2');
  }
  // two simple metro stations
  for (const [sx, sz] of [[-51, -22], [-70, 120]]) {
    const platform = new THREE.BoxGeometry(9, 1, 34);
    platform.translate(sx + 7, METRO.height - 1, sz);
    solids.add(platform, '#e4dccb');
    const roof = new THREE.BoxGeometry(12, 0.5, 34);
    roof.translate(sx + 8, METRO.height + 6, sz);
    solids.add(roof, '#2f7f8a');
    for (const dz of [-14, 0, 14]) {
      const col = new THREE.BoxGeometry(0.6, 6, 0.6);
      col.translate(sx + 12, METRO.height + 3, sz + dz);
      solids.add(col, '#b0aa9c');
    }
  }

  // ---------- buildings ----------------------------------------------------
  const roadList = ROADS;

  function valid(x, z, w, d, pad = 0) {
    const diag = Math.hypot(w, d) / 2;
    const sx = shoreX(z);
    const sw = sandWidth(z);
    if (x + diag > sx - sw - 12) return false;
    for (const road of roadList) {
      if (polylineDist(x, z, road.points) < road.width / 2 + diag + 3) return false;
    }
    if (polylineDist(x, z, RIVER) < RIVER_WIDTH / 2 + diag + 8) return false;
    if (inRailYard(x, z, diag)) return false;
    if (inAirportClear(x, z, diag)) return false;
    if (inStadium(x, z, diag)) return false;
    if (inAuditoriumClear(x, z, diag)) return false;
    for (const lm of LANDMARKS) {
      if (Math.hypot(x - lm.x, z - lm.z) < lm.r + diag * 0.5) return false;
    }
    for (const lm of EXTRA_EXCLUSIONS) {
      if (Math.hypot(x - lm.x, z - lm.z) < lm.r + diag * 0.5) return false;
    }
    for (const a of anchors) {
      if (Math.hypot(x - a.x, z - a.z) < diag + 14) return false;
    }
    for (const f of footprints) {
      if (Math.hypot(x - f.x, z - f.z) < diag + f.r + 2.5) return false;
    }
    return true;
  }

  function localPoint(x, z, rot, lx, lz) {
    return {
      x: x + lx * Math.cos(rot) + lz * Math.sin(rot),
      z: z - lx * Math.sin(rot) + lz * Math.cos(rot),
    };
  }

  function addWindows(x, z, rot, w, d, h, opts = {}) {
    if (windowCount >= WINDOW_LIMIT) return;
    const sides = [
      { cx: 0, cz: d / 2, nx: 0, nz: 1, tx: 1, tz: 0, len: w },
      { cx: 0, cz: -d / 2, nx: 0, nz: -1, tx: -1, tz: 0, len: w },
      { cx: w / 2, cz: 0, nx: 1, nz: 0, tx: 0, tz: -1, len: d },
      { cx: -w / 2, cz: 0, nx: -1, nz: 0, tx: 0, tz: 1, len: d },
    ];
    const rows = clamp(Math.floor((h - 4) / 4), 1, 11);
    const cos = Math.cos(rot);
    const sin = Math.sin(rot);
    const rotV = (vx, vz) => ({ x: vx * cos + vz * sin, z: -vx * sin + vz * cos });
    const warm = ['#ffcf8f', '#ffdca6', '#ffe9c4'];
    const cool = ['#bfe8ff', '#d6f1ff'];
    for (const side of sides) {
      const cols = clamp(Math.floor(side.len / 3.1), 1, 7);
      const step = side.len / (cols + 1);
      const n = rotV(side.nx, side.nz);
      const t = rotV(side.tx, side.tz);
      const base = {
        x: x + side.cx * cos + side.cz * sin + n.x * 0.09,
        z: z - side.cx * sin + side.cz * cos + n.z * 0.09,
      };
      const litBase = {
        x: x + side.cx * cos + side.cz * sin + n.x * 0.15,
        z: z - side.cx * sin + side.cz * cos + n.z * 0.15,
      };
      for (let r = 0; r < rows; r++) {
        const y = 3.4 + r * ((h - 4.6) / Math.max(1, rows));
        if (y > h - 1.6) continue;
        for (let c = 0; c < cols; c++) {
          if (windowCount >= WINDOW_LIMIT) return;
          const off = -side.len / 2 + step * (c + 1);
          const wx = base.x + t.x * off;
          const wz = base.z + t.z * off;
          const hw = 0.44;
          const hh = 0.62;
          const glassColor = pick(rnd, ['#5d7182', '#667c8e', '#546a7a', '#728895']);
          dayWindows.addQuad(
            wx - t.x * hw, y - hh, wz - t.z * hw,
            wx + t.x * hw, y - hh, wz + t.z * hw,
            wx + t.x * hw, y + hh, wz + t.z * hw,
            wx - t.x * hw, y + hh, wz - t.z * hw,
            glassColor,
          );
          windowCount++;
          if (rnd() > 0.56) continue;
          const lx = litBase.x + t.x * off;
          const lz = litBase.z + t.z * off;
          const color = rnd() < (opts.cool ? 0.8 : 0.3)
            ? pick(rnd, cool)
            : pick(rnd, warm);
          windows.addQuad(
            lx - t.x * hw, y - hh, lz - t.z * hw,
            lx + t.x * hw, y - hh, lz + t.z * hw,
            lx + t.x * hw, y + hh, lz + t.z * hw,
            lx - t.x * hw, y + hh, lz - t.z * hw,
            color,
          );
        }
      }
    }
  }

  function addBuilding(cfg) {
    const { x, z, w, d, h, rot, color, glass, style } = cfg;
    if (glass) {
      const g = new THREE.BoxGeometry(w, h, d);
      // scale UVs per face so the glass grid stays square-ish
      const uv = g.attributes.uv;
      const dims = [d, d, w, w, w, w];
      const vdims = [h, h, d, d, h, h];
      for (let f = 0; f < 6; f++) {
        for (let i = 0; i < 4; i++) {
          const k = f * 4 + i;
          uv.setXY(k, uv.getX(k) * (dims[f] / 30), uv.getY(k) * (vdims[f] / 30));
        }
      }
      g.rotateY(rot);
      g.translate(x, h / 2, z);
      glassBatch.add(g, '#ffffff', true);
    } else {
      const body = new THREE.BoxGeometry(w, h, d);
      body.rotateY(rot);
      body.translate(x, h / 2, z);
      solids.add(body, color);

      const band = new THREE.BoxGeometry(w + 0.4, 2.2, d + 0.4);
      band.rotateY(rot);
      band.translate(x, 1.1, z);
      solids.add(band, shade(color, -0.14));

      // shopfront / awning for street-level colour
      const sc = STYLE_CONFIG[style] || STYLE_CONFIG.downtown;
      if (rnd() < (sc.awnings || 0)) {
        const p = localPoint(x, z, rot, 0, d / 2 + 1.1);
        const aw = new THREE.BoxGeometry(w * 0.72, 0.3, 2.4);
        aw.rotateY(rot);
        aw.translate(p.x, 3.3, p.z);
        const awColor = pick(rnd, ['#e4572e', '#f2a33c', '#2a9d8f', '#b56576', '#e9c46a', '#3d5a80']);
        solids.add(aw, awColor);
        const booth = new THREE.BoxGeometry(w * 0.5, 1.1, 0.3);
        booth.rotateY(rot);
        const p2 = localPoint(x, z, rot, 0, d / 2 + 0.1);
        booth.translate(p2.x, 4.6, p2.z);
        solids.add(booth, '#2d2a26');
      }
    }

    // roof slab
    const slab = new THREE.BoxGeometry(w + 0.6, 0.5, d + 0.6);
    slab.rotateY(rot);
    slab.translate(x, h + 0.25, z);
    solids.add(slab, shade(color, -0.22));

    // parapet corners
    if (!glass && rnd() < 0.5) {
      for (const [lx, lz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const p = localPoint(x, z, rot, (lx * w) / 2, (lz * d) / 2);
        const post = new THREE.BoxGeometry(0.35, 1.2, 0.35);
        post.translate(p.x, h + 1, p.z);
        solids.add(post, shade(color, -0.3));
      }
    }

    // rooftop tanks — very Chennai
    const tankChance = (STYLE_CONFIG[style] || STYLE_CONFIG.downtown).tanks || 0.5;
    if (rnd() < tankChance) {
      const count = randInt(rnd, 1, 2);
      for (let i = 0; i < count && h > 8; i++) {
        const lx = rand(rnd, -w * 0.3, w * 0.3);
        const lz = rand(rnd, -d * 0.3, d * 0.3);
        const p = localPoint(x, z, rot, lx, lz);
        const tank = new THREE.CylinderGeometry(1.05, 1.05, 2.1, 8);
        tank.translate(p.x, h + 1.5, p.z);
        solids.add(tank, pick(rnd, ['#2b3a4a', '#3a4550', '#8a8f98', '#1f2a33']));
        const legs = new THREE.BoxGeometry(1.7, 0.35, 1.7);
        legs.translate(p.x, h + 0.55, p.z);
        solids.add(legs, '#5c626b');
      }
    }
    if (!glass && h > 24 && rnd() < 0.5) {
      const p = localPoint(x, z, rot, rand(rnd, -w * 0.25, w * 0.25), rand(rnd, -d * 0.25, d * 0.25));
      const shed = new THREE.BoxGeometry(4, 2.6, 3.4);
      shed.rotateY(rot + 0.1);
      shed.translate(p.x, h + 1.6, p.z);
      solids.add(shed, shade(color, -0.34));
    }

    if (!glass) addWindows(x, z, rot, w, d, h, { cool: style === 'tech' || style === 'downtown' });
    footprints.push({ x, z, r: Math.hypot(w, d) / 2, w, d, rot });
  }

  // host buildings under rooftop billboards
  for (const s of SLOTS) {
    if (s.type !== 'roof') continue;
    const w = s.hostW;
    const d = s.hostD;
    const h = s.hostH;
    const diag = Math.hypot(w, d) / 2;
    let ok = true;
    for (const road of roadList) {
      if (polylineDist(s.x, s.z, road.points) < road.width / 2 + diag * 0.8) ok = false;
    }
    if (ok) {
      addBuilding({
        x: s.x, z: s.z, w, d, h,
        rot: 0,
        color: pick(rnd, ['#e9dcc3', '#dfd1b8', '#e6d8bd', '#d9cbb5', '#efe3cd']),
        glass: false,
        style: 'downtown',
      });
    } else {
      // Always give the board a host so it never floats in the sky.
      // Plain box + fixed colour (no RNG) so the rest of the city layout stays identical.
      const body = new THREE.BoxGeometry(w, h, d);
      body.translate(s.x, h / 2, s.z);
      solids.add(body, '#e3d5bb');
    }
  }

  for (const district of DISTRICTS) {
    const cfg = STYLE_CONFIG[district.style];
    for (let gx = district.x1; gx <= district.x2; gx += district.step) {
      for (let gz = district.z1; gz <= district.z2; gz += district.step) {
        if (rnd() < 0.1) continue;
        const x = gx + rand(rnd, -0.16, 0.16) * district.step;
        const z = gz + rand(rnd, -0.16, 0.16) * district.step;
        const w = district.step * rand(rnd, cfg.width[0], cfg.width[1]);
        const d = district.step * rand(rnd, cfg.width[0], cfg.width[1]);
        if (!valid(x, z, w, d)) continue;
        const h = rand(rnd, cfg.heights[0], cfg.heights[1]) * rand(rnd, 0.9, 1.1);
        const glass = rnd() < cfg.glass;
        addBuilding({
          x,
          z,
          w,
          d,
          h: Math.round(h * 2) / 2,
          rot: rand(rnd, -0.045, 0.045),
          color: glass ? '#ffffff' : pick(rnd, cfg.palette),
          glass,
          style: district.style,
        });
      }
    }
  }

  // ---------- trees --------------------------------------------------------
  function addTree(x, z, scale = 1) {
    const trunk = new THREE.CylinderGeometry(0.22 * scale, 0.32 * scale, 2.8 * scale, 6);
    trunk.translate(x, 1.4 * scale, z);
    solids.add(trunk, PALETTE.trunk);
    const leaf = new THREE.IcosahedronGeometry(2.1 * scale, 0);
    leaf.scale(1, 0.92, 1);
    leaf.translate(x, 3.6 * scale, z);
    solids.add(leaf, pick(rnd, [PALETTE.leafA, PALETTE.leafB, PALETTE.leafC, PALETTE.leafD]));
    if (rnd() < 0.45) {
      const leaf2 = new THREE.IcosahedronGeometry(1.5 * scale, 0);
      leaf2.translate(x + rand(rnd, -1, 1) * scale, 4.7 * scale, z + rand(rnd, -1, 1) * scale);
      solids.add(leaf2, pick(rnd, [PALETTE.leafA, PALETTE.leafB, PALETTE.leafC]));
    }
  }

  function treeAllowed(x, z) {
    if (x > shoreX(z) - sandWidth(z) - 4) return false;
    for (const road of ROADS) {
      if (polylineDist(x, z, road.points) < road.width / 2 + 3) return false;
    }
    if (polylineDist(x, z, RIVER) < RIVER_WIDTH / 2 + 4) return false;
    if (inRailYard(x, z, 2)) return false;
    if (inAirportClear(x, z, 2)) return false;
    if (inStadium(x, z, 2)) return false;
    if (inAuditoriumClear(x, z, 2)) return false;
    for (const lm of LANDMARKS) {
      if (Math.hypot(x - lm.x, z - lm.z) < lm.r * 0.45) return false;
    }
    for (const lm of EXTRA_EXCLUSIONS) {
      if (Math.hypot(x - lm.x, z - lm.z) < lm.r * 0.98) return false;
    }
    for (const f of footprints) {
      if (Math.hypot(x - f.x, z - f.z) < f.r + 2) return false;
    }
    return true;
  }

  // street trees
  for (const road of ROADS) {
    if (!road.major) continue;
    const off = road.width / 2 + 6;
    for (const side of [-1, 1]) {
      const samples = sampleAlong(road.points, 26);
      for (const s of samples) {
        if (rnd() < 0.42) continue;
        const nx = Math.cos(s.angle) * off * side;
        const nz = -Math.sin(s.angle) * off * side;
        const x = s.x + nx;
        const z = s.z + nz;
        if (treeAllowed(x, z)) addTree(x, z, rand(rnd, 0.75, 1.25));
      }
    }
  }
  // parks and neighbourhood greenery
  for (let i = 0; i < 150; i++) {
    const x = rand(rnd, -520, 260);
    const z = rand(rnd, -420, 460);
    if (!treeAllowed(x, z)) continue;
    const nearPark = Math.hypot(x + 292, z - 188) < 90;
    const nearHome = Math.hypot(x + 320, z - 30) < 150;
    if (!nearPark && !nearHome && rnd() < 0.55) continue;
    addTree(x, z, rand(rnd, 0.7, 1.4));
  }
  // Guindy park grove
  for (let i = 0; i < 70; i++) {
    const a = rnd() * Math.PI * 2;
    const r = Math.sqrt(rnd()) * 58;
    const x = -292 + Math.cos(a) * r;
    const z = 188 + Math.sin(a) * r;
    if (Math.hypot(x + 292, z - 188) < 20) continue;
    addTree(x, z, rand(rnd, 0.9, 1.5));
  }
  // beach margin
  for (let z = -220; z <= 320; z += 30) {
    const x = shoreX(z) - sandWidth(z) - 8;
    if (rnd() < 0.55) addTree(x, z, rand(rnd, 0.7, 1.1));
  }

  // ---------- street lamps -------------------------------------------------
  const lampBatch = new Batch();
  for (const road of ROADS) {
    if (!road.major) continue;
    const samples = sampleAlong(road.points, 44);
    let side = 1;
    for (const s of samples) {
      side = -side;
      const off = road.width / 2 + 2.4;
      const nx = Math.cos(s.angle) * off * side;
      const nz = -Math.sin(s.angle) * off * side;
      const x = s.x + nx;
      const z = s.z + nz;
      if (x > shoreX(z) - sandWidth(z) - 6) continue;
      if (polylineDist(x, z, RIVER) < RIVER_WIDTH / 2 + 2) continue;
      if (inRailYard(x, z, 1.5)) continue;
      if (inAirportClear(x, z, 1.5)) continue;
      if (inStadium(x, z, 1.5)) continue;
      if (inAuditoriumClear(x, z, 1.5)) continue;
      const pole = new THREE.CylinderGeometry(0.11, 0.16, 5.4, 6);
      pole.translate(x, 2.7, z);
      solids.add(pole, '#4b5158');
      const dirX = -nx / off;
      const dirZ = -nz / off;
      const arm = new THREE.BoxGeometry(0.14, 0.14, 1.7);
      arm.rotateY(Math.atan2(dirX, dirZ));
      arm.translate(x + dirX * 0.85, 5.35, z + dirZ * 0.85);
      solids.add(arm, '#4b5158');
      const head = new THREE.BoxGeometry(0.72, 0.3, 0.72);
      head.rotateY(Math.atan2(dirX, dirZ));
      head.translate(x + dirX * 1.8, 5.22, z + dirZ * 1.8);
      lampBatch.add(head, '#fff4d6');
    }
  }

  // ---------- beach props --------------------------------------------------
  for (let z = -60; z <= 170; z += 26) {
    const x = shoreX(z) - sandWidth(z) * 0.55;
    const pole = new THREE.CylinderGeometry(0.12, 0.12, 5.2, 6);
    pole.translate(x, 2.6, z);
    solids.add(pole, '#efe6d4');
    const canopy = new THREE.ConeGeometry(3.1, 1.6, 8);
    canopy.translate(x, 5.1, z);
    solids.add(canopy, pick(rnd, ['#e4572e', '#f2a33c', '#2a9d8f', '#f4f1e6', '#4c86a8']));
    // sun lounger
    const mat = new THREE.BoxGeometry(1.4, 0.18, 3.2);
    mat.translate(x + 3.4, 0.35, z + 1.2);
    solids.add(mat, pick(rnd, ['#f4f1e6', '#e4572e', '#2a9d8f']));
  }
  // sundal / bhajji stalls along the beach road
  for (const z of [-30, 8, 46, 84, 122]) {
    const x = shoreX(z) - sandWidth(z) - 6;
    const stall = new THREE.BoxGeometry(4.4, 2.6, 3.4);
    stall.translate(x, 1.3, z);
    solids.add(stall, pick(rnd, ['#f2e3c9', '#e8b95f', '#d98e6a']));
    const awning = new THREE.BoxGeometry(5.4, 0.22, 4.2);
    awning.translate(x, 2.9, z);
    solids.add(awning, pick(rnd, ['#e4572e', '#2a9d8f', '#f4a63b']));
    const counter = new THREE.BoxGeometry(4.6, 0.6, 0.8);
    counter.translate(x, 1.1, z + 2.1);
    solids.add(counter, '#f6f1e6');
  }
  // (beach statues removed)

  // ---------- T. Nagar bunting --------------------------------------------
  for (const z of [6, 42, 78, 114]) {
    for (let i = 0; i < 9; i++) {
      const t = i / 8;
      const x = -160 - t * 38;
      const flag = new THREE.BoxGeometry(1.4, 1.5, 0.08);
      flag.rotateZ(0.2);
      flag.translate(x, 8.2 - Math.sin(t * Math.PI) * 1.2, z);
      solids.add(flag, pick(rnd, ['#e4572e', '#f2a33c', '#2a9d8f', '#f4f1e6', '#b56576']));
    }
  }
  // temple flower market
  for (const [x, z] of [[56, 178], [64, 186], [50, 190]]) {
    const table = new THREE.BoxGeometry(3.2, 1.6, 2.4);
    table.translate(x, 0.9, z);
    solids.add(table, '#b08a5a');
    for (let i = 0; i < 5; i++) {
      const heap = new THREE.SphereGeometry(0.45, 6, 5);
      heap.translate(x + rand(rnd, -1.2, 1.2), 2, z + rand(rnd, -0.8, 0.8));
      solids.add(heap, pick(rnd, ['#f2a33c', '#e4572e', '#f4d35e', '#f6f1e6']));
    }
  }

  // ---------- Guindy pond + airport ---------------------------------------
  const pond = new THREE.CircleGeometry(19, 28);
  pond.rotateX(-Math.PI / 2);
  pond.scale(1.3, 1, 0.8);
  pond.translate(-292, 0.09, 188);
  const pondMat = new THREE.MeshStandardMaterial({ color: '#3b8b90', roughness: 0.3, metalness: 0.15 });
  const pondMesh = new THREE.Mesh(pond, pondMat);
  pondMesh.receiveShadow = true;
  scene.add(pondMesh);

  const runway = new THREE.BoxGeometry(150, 0.3, 20);
  runway.rotateY(-0.12);
  runway.translate(-365, 0.18, 326);
  solids.add(runway, '#8b8b86');
  for (let i = 0; i < 6; i++) {
    const mark = new THREE.BoxGeometry(8, 0.06, 0.9);
    mark.rotateY(-0.12);
    mark.translate(-425 + i * 24, 0.35, 324);
    solids.add(mark, '#f2efe4');
  }
  // parked aircraft
  const planeMat = '#f2f2ee';
  const fuselage = new THREE.CylinderGeometry(2.1, 2.1, 22, 10);
  fuselage.rotateZ(Math.PI / 2);
  fuselage.translate(-386, 3.2, 314);
  solids.add(fuselage, planeMat);
  const nose = new THREE.ConeGeometry(2.1, 5, 10);
  nose.rotateZ(-Math.PI / 2);
  nose.translate(-373, 3.2, 314);
  solids.add(nose, planeMat);
  const wing = new THREE.BoxGeometry(4.2, 0.5, 20);
  wing.translate(-388, 3.2, 314);
  solids.add(wing, '#dcdcd4');
  const tail = new THREE.BoxGeometry(1, 6.5, 3.6);
  tail.rotateZ(0.25);
  tail.translate(-397, 6, 314);
  solids.add(tail, '#1e40af');

  // ---------- build batches ------------------------------------------------
  const solidsMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.93,
    metalness: 0.02,
    flatShading: true,
  });
  const solidsMesh = solids.build(solidsMat);
  if (solidsMesh) scene.add(solidsMesh);

  const glassTex = makeGlassTexture();
  const glassMat = new THREE.MeshStandardMaterial({
    map: glassTex,
    vertexColors: true,
    roughness: 0.28,
    metalness: 0.18,
    emissive: new THREE.Color('#153246'),
    emissiveIntensity: 0.22,
  });
  const glassMesh = glassBatch.build(glassMat, true, true);
  if (glassMesh) scene.add(glassMesh);

  const windowsMat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0,
    depthWrite: true,
    side: THREE.DoubleSide,
    toneMapped: true,
  });
  const windowsMesh = windows.build(windowsMat);
  if (windowsMesh) {
    windowsMesh.renderOrder = 2;
    scene.add(windowsMesh);
  }

  const dayWinMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.42,
    metalness: 0.15,
  });
  const dayWinMesh = dayWindows.build(dayWinMat);
  if (dayWinMesh) scene.add(dayWinMesh);

  const roadsMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.96,
    metalness: 0,
  });
  const roadsMesh = roadsBatch.build(roadsMat, false, true);
  if (roadsMesh) scene.add(roadsMesh);

  const lampMat = new THREE.MeshStandardMaterial({
    color: '#fff4d6',
    emissive: new THREE.Color('#ffcf80'),
    emissiveIntensity: 0.15,
    roughness: 0.55,
    metalness: 0.05,
  });
  const lampsMesh = lampBatch.build(lampMat, false, false);
  if (lampsMesh) scene.add(lampsMesh);

  const dayDeep = new THREE.Color(PALETTE.waterDeep);
  const nightDeep = new THREE.Color('#061a2b');
  const dayShallow = new THREE.Color(PALETTE.waterShallow);
  const nightShallow = new THREE.Color('#0d3a50');
  const daySky = new THREE.Color('#dfe9e4');
  const nightSky = new THREE.Color('#1a2340');

  function setNight(f) {
    waterUniforms.uNight.value = f;
    waterUniforms.uDeep.value.copy(dayDeep).lerp(nightDeep, f);
    waterUniforms.uShallow.value.copy(dayShallow).lerp(nightShallow, f);
    waterUniforms.uSky.value.copy(daySky).lerp(nightSky, f);
    windowsMat.opacity = f * 0.95;
    dayWinMat.color.setScalar(1 - f * 0.62);
    glassMat.emissiveIntensity = 0.22 + f * 1.1;
    lampMat.emissiveIntensity = 0.15 + f * 3.4;
    lampMat.color.set('#fff4d6').lerp(new THREE.Color('#ffe0a0'), f);
    riverMat.color.set('#2f7c84').lerp(new THREE.Color('#123244'), f);
    pondMat.color.set('#3b8b90').lerp(new THREE.Color('#123244'), f);
    sandMat.color.set(PALETTE.sand).lerp(new THREE.Color('#8f7f63'), f);
  }

  function update(t) {
    waterUniforms.uTime.value = t;
  }

  return { update, setNight, water, land, footprints };
}

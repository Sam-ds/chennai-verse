import { readFileSync, writeFileSync } from 'node:fs';
import { SLOTS } from '../src/ads.js';
import { ROADS } from '../src/config.js';

// Paid boards must never move or disappear silently after a design change.
// This script fails the build if the inventory differs from the checked-in
// layout snapshot. Run with --write only after deliberately moving a board.
const snapshotUrl = new URL('./board-layout.json', import.meta.url);

function signature() {
  return SLOTS.map((s) => ({
    id: s.id,
    x: s.x,
    z: s.z,
    rotY: s.rotY,
    size: s.size,
    zone: s.zoneId,
    tier: s.tier,
    type: s.type || 'roof',
  })).sort((a, b) => a.id.localeCompare(b.id));
}

function polylineDist(x, z, points) {
  let best = Infinity;
  for (let i = 0; i < points.length - 1; i++) {
    const ax = points[i][0];
    const az = points[i][1];
    const bx = points[i + 1][0];
    const bz = points[i + 1][1];
    const dx = bx - ax;
    const dz = bz - az;
    const len = Math.hypot(dx, dz) || 1;
    let t = ((x - ax) * dx + (z - az) * dz) / (len * len);
    t = Math.max(0, Math.min(1, t));
    const px = ax + dx * t;
    const pz = az + dz * t;
    best = Math.min(best, Math.hypot(x - px, z - pz));
  }
  return best;
}

function inEllipse(x, z, e, pad = 0) {
  const dx = (x - e.x) / (e.rx + pad);
  const dz = (z - e.z) / (e.rz + pad);
  return dx * dx + dz * dz < 1;
}

const hardZones = [
  { name: 'Chepauk Stadium', x: 115, z: -150, rx: 140, rz: 108 },
  { name: 'Vandalur Zoo', x: 120, z: 600, rx: 136, rz: 136 },
  { name: 'Chennai Circuit', x: -120, z: 720, rx: 154, rz: 154 },
  { name: 'Wonderland', x: -430, z: 520, rx: 106, rz: 106 },
  { name: 'Virtual Bazaar', x: 0, z: 500, rx: 82, rz: 48 },
  { name: 'Open Auditorium', x: -300, z: 610, rx: 50, rz: 46 },
  { name: 'Chennai Airport', x: -520, z: 760, rx: 164, rz: 60 },
];

const current = signature();
const ids = new Set();
const errors = [];

for (const slot of current) {
  if (ids.has(slot.id)) errors.push(`${slot.id}: duplicate board id`);
  ids.add(slot.id);

  for (const zone of hardZones) {
    if (inEllipse(slot.x, slot.z, zone, 2)) {
      errors.push(`${slot.id}: inside ${zone.name} — the board would float or be hidden`);
    }
  }

  for (const road of ROADS) {
    const clear = road.width / 2 + 1.5;
    if (polylineDist(slot.x, slot.z, road.points) < clear) {
      errors.push(`${slot.id}: on ${road.name} carriageway (needs ${clear.toFixed(1)}m clear)`);
    }
  }

  for (const other of current) {
    if (other.id <= slot.id) continue;
    const d = Math.hypot(slot.x - other.x, slot.z - other.z);
    if (d < 6) errors.push(`${slot.id}/${other.id}: boards only ${d.toFixed(1)}m apart`);
  }
}

if (process.argv.includes('--write')) {
  writeFileSync(snapshotUrl, `${JSON.stringify(current, null, 2)}\n`);
  console.log(`board-layout.json written with ${current.length} boards`);
  process.exit(errors.length ? 1 : 0);
}

let expected = null;
try {
  expected = JSON.parse(readFileSync(snapshotUrl, 'utf8'));
} catch (e) {
  errors.push('scripts/board-layout.json is missing — run with --write');
}

if (expected && JSON.stringify(expected) !== JSON.stringify(current)) {
  errors.push('board layout changed. If this is intentional, run `node --experimental-loader ./scripts/query-loader.mjs scripts/check-board-layout.mjs --write` and commit the new snapshot.');
}

if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}

console.log(`Board layout OK: ${current.length} boards, snapshot matches, no road/attraction overlaps.`);

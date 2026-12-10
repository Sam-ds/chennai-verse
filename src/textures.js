import * as THREE from 'three';
import {
  FONT_STACK, fitFont, roundedRect, hexA,
} from './utils.js';
import { drawSponsorAd, drawAvailableAd } from './adArt.js?v=3';

// ---------------------------------------------------------------------------
// Billboard artwork
// ---------------------------------------------------------------------------
export function makeAdTexture(initialAd, initialMeta) {
  const W = 1024;
  const H = 512;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.generateMipmaps = true;

  const draw = (ad, meta) => {
    ctx.clearRect(0, 0, W, H);
    if (ad) drawSponsorAd(ctx, W, H, ad, meta);
    else drawAvailableAd(ctx, W, H, meta);
    texture.needsUpdate = true;
  };

  draw(initialAd, initialMeta);

  return { canvas, texture, draw };
}

// ---------------------------------------------------------------------------
// Landmark sign boards
// ---------------------------------------------------------------------------
export function makeSignTexture(text, opts = {}) {
  const W = opts.width || 1024;
  const H = opts.height || 192;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  const bg = opts.bg || '#6d2a1f';
  const fg = opts.fg || '#f6e6c4';
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  if (opts.border !== false) {
    ctx.strokeStyle = hexA(fg, 0.55);
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, W - 20, H - 20);
  }
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const size = fitFont(ctx, text, W - 80, H * 0.5, 22, '700');
  ctx.font = `${size}px ${FONT_STACK}`;
  if (opts.mirror) {
    // Signs rotated to face the other way read correctly from that side.
    ctx.save();
    ctx.translate(W, 0);
    ctx.scale(-1, 1);
    ctx.fillText(text, W / 2, H / 2 + 2);
    ctx.restore();
  } else {
    ctx.fillText(text, W / 2, H / 2 + 2);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

export function makeClockTexture() {
  const S = 256;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f4ecd8';
  ctx.beginPath();
  ctx.arc(S / 2, S / 2, S / 2 - 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#2f2a25';
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.strokeStyle = '#2f2a25';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const r1 = S * 0.36;
    const r2 = S * 0.44;
    ctx.lineWidth = i % 3 === 0 ? 8 : 4;
    ctx.beginPath();
    ctx.moveTo(S / 2 + Math.sin(a) * r1, S / 2 - Math.cos(a) * r1);
    ctx.lineTo(S / 2 + Math.sin(a) * r2, S / 2 - Math.cos(a) * r2);
    ctx.stroke();
  }
  const hand = (angle, len, w) => {
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(S / 2, S / 2);
    ctx.lineTo(S / 2 + Math.sin(angle) * len, S / 2 - Math.cos(angle) * len);
    ctx.stroke();
  };
  ctx.lineCap = 'round';
  hand(((10 + 10 / 60) / 12) * Math.PI * 2, S * 0.26, 9);
  hand((10 / 60) * Math.PI * 2, S * 0.36, 6);
  ctx.fillStyle = '#2f2a25';
  ctx.beginPath();
  ctx.arc(S / 2, S / 2, 7, 0, Math.PI * 2);
  ctx.fill();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function makeLabelTexture(text, color = '#f4a63b') {
  const W = 640;
  const H = 160;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'rgba(9,14,24,0.82)';
  roundedRect(ctx, 8, 8, W - 16, H - 16, 70);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(58, H / 2, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f6f1e6';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const size = fitFont(ctx, text, W - 140, 50, 24, '700');
  ctx.font = `${size}px ${FONT_STACK}`;
  ctx.fillText(text, 92, H / 2 + 2);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export function makeGlowTexture() {
  const S = 256;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(255,255,255,0.9)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.32)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function makeGroundTexture() {
  const S = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#c2c9ad';
  ctx.fillRect(0, 0, S, S);
  // broad, soft patches of grass and dry earth so the city floor reads as
  // ground rather than a flat white sheet. Patches near an edge are repeated
  // on the opposite edge so the texture tiles without visible square seams.
  function wrapped(x, y, r) {
    const xs = [x];
    if (x < r) xs.push(x + S);
    if (x > S - r) xs.push(x - S);
    const ys = [y];
    if (y < r) ys.push(y + S);
    if (y > S - r) ys.push(y - S);
    const out = [];
    for (const xx of xs) for (const yy of ys) out.push([xx, yy]);
    return out;
  }
  for (let i = 0; i < 40; i++) {
    const x = Math.random() * S;
    const y = Math.random() * S;
    const r = 80 + Math.random() * 300;
    const green = Math.random() > 0.4;
    for (const [xx, yy] of wrapped(x, y, r)) {
      const g = ctx.createRadialGradient(xx, yy, 0, xx, yy, r);
      g.addColorStop(0, green ? 'rgba(92,120,72,0.2)' : 'rgba(150,136,108,0.15)');
      g.addColorStop(0.6, green ? 'rgba(108,134,86,0.08)' : 'rgba(166,150,120,0.06)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(xx - r, yy - r, r * 2, r * 2);
    }
  }
  // irregular dry-earth patches
  for (let i = 0; i < 44; i++) {
    const x = Math.random() * S;
    const y = Math.random() * S;
    const rx = 24 + Math.random() * 76;
    const sx = 1.4 + Math.random() * 2.4;
    const sy = 0.55 + Math.random() * 1.1;
    const alpha = 0.03 + Math.random() * 0.05;
    for (const [xx, yy] of wrapped(x, y, rx * 2.4)) {
      ctx.save();
      ctx.translate(xx, yy);
      ctx.scale(sx, sy);
      ctx.fillStyle = `rgba(150,136,108,${alpha})`;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
  // fine speckle
  for (let i = 0; i < 5200; i++) {
    const x = Math.random() * S;
    const y = Math.random() * S;
    const a = Math.random() * 0.09;
    const color = Math.random() > 0.4 ? `rgba(76,100,60,${a})` : `rgba(232,226,205,${a})`;
    const rad = 0.8 + Math.random() * 1.2;
    for (const [xx, yy] of wrapped(x, y, rad)) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(xx, yy, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // tiny grass strokes keep the surface organic instead of tiled
  for (let i = 0; i < 2200; i++) {
    const x = Math.random() * S;
    const y = Math.random() * S;
    const a = Math.random() * Math.PI * 2;
    const len = 4 + Math.random() * 9;
    const stroke = `rgba(72,98,58,${0.04 + Math.random() * 0.08})`;
    for (const [xx, yy] of wrapped(x, y, len)) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(xx, yy);
      ctx.lineTo(xx + Math.cos(a) * len, yy + Math.sin(a) * len);
      ctx.stroke();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.repeat.set(1, 1);
  texture.anisotropy = 8;
  return texture;
}

export function makeGlassTexture() {
  const W = 256;
  const H = 512;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#a9d2df');
  g.addColorStop(0.5, '#6ea6be');
  g.addColorStop(1, '#9cc8d8');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // mullions
  ctx.strokeStyle = 'rgba(30,60,80,0.45)';
  ctx.lineWidth = 3;
  for (let x = 0; x <= W; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  for (let y = 0; y <= H; y += 26) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
  // random lit panes
  for (let y = 0; y < H; y += 26) {
    for (let x = 0; x < W; x += 32) {
      if (Math.random() < 0.18) {
        ctx.fillStyle = `rgba(255,236,190,${0.18 + Math.random() * 0.3})`;
        ctx.fillRect(x + 2, y + 2, 28, 22);
      }
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

export function makeFlagTexture() {
  const W = 128;
  const H = 96;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f2a33c';
  ctx.fillRect(0, 0, W, H / 3);
  ctx.fillStyle = '#f6f1e6';
  ctx.fillRect(0, H / 3, W, H / 3);
  ctx.fillStyle = '#2f7a45';
  ctx.fillRect(0, (2 * H) / 3, W, H / 3);
  ctx.strokeStyle = 'rgba(30,50,80,0.7)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(W / 2, H / 2, 11, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(W / 2, H / 2);
    ctx.lineTo(W / 2 + Math.cos(a) * 10, H / 2 + Math.sin(a) * 10);
    ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

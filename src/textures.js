import * as THREE from 'three';
import {
  FONT_STACK, fitFont, roundedRect, hexA,
} from './utils.js';
import { drawSponsorAd, drawAvailableAd } from './adArt.js?v=2';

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
  ctx.fillText(text, W / 2, H / 2 + 2);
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
  const S = 512;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#c2c9ad';
  ctx.fillRect(0, 0, S, S);
  // broad, soft patches of grass and dry earth so the city floor reads as
  // ground rather than a flat white sheet.
  for (let i = 0; i < 16; i++) {
    const x = Math.random() * S;
    const y = Math.random() * S;
    const r = 46 + Math.random() * 120;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const green = Math.random() > 0.42;
    g.addColorStop(0, green ? 'rgba(104,128,82,0.2)' : 'rgba(150,136,108,0.16)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // fine speckle
  for (let i = 0; i < 3200; i++) {
    const x = Math.random() * S;
    const y = Math.random() * S;
    const a = Math.random() * 0.1;
    ctx.fillStyle = Math.random() > 0.4 ? `rgba(76,100,60,${a})` : `rgba(232,226,205,${a})`;
    ctx.fillRect(x, y, 1.6, 1.6);
  }
  // faint paving grid
  ctx.strokeStyle = 'rgba(84,100,72,0.07)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= S; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, S);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(S, i);
    ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(26, 26);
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

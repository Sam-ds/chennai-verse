// Pure canvas billboard artwork — no Three.js imports, so the landing page can
// reuse exactly the same artwork as the 3D city.
import {
  FONT_STACK, fitFont, roundedRect, shade, hexA, formatINR,
} from './utils.js';

const font = (size, weight = '700') => `${weight} ${size}px ${FONT_STACK}`;

function letterSpaced(ctx, text, x, y, spacing, align = 'left') {
  const chars = [...text];
  const widths = chars.map((c) => ctx.measureText(c).width + spacing);
  const total = widths.reduce((a, b) => a + b, 0) - spacing;
  let cx = align === 'right' ? x - total : x;
  const oldAlign = ctx.textAlign;
  ctx.textAlign = 'left';
  chars.forEach((c, i) => {
    ctx.fillText(c, cx, y);
    cx += widths[i];
  });
  ctx.textAlign = oldAlign;
}

function drawStripes(ctx, W, H, color, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = 22;
  for (let x = -H; x < W + H; x += 70) {
    ctx.beginPath();
    ctx.moveTo(x, H);
    ctx.lineTo(x + H, 0);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawSponsorAd(ctx, W, H, ad, meta) {
  const base = ad.color || '#0e7490';
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, shade(base, 0.18));
  grad.addColorStop(0.55, base);
  grad.addColorStop(1, shade(base, -0.38));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(W * 0.86, H * 0.2, H * 0.56, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 0.1;
  ctx.beginPath();
  ctx.arc(W * 0.86, H * 0.2, H * 0.38, 0, Math.PI * 2);
  ctx.stroke();
  drawStripes(ctx, W, H, '#ffffff', 0.045);
  ctx.restore();

  const initial = (ad.name || 'A').trim()[0].toUpperCase();
  ctx.save();
  ctx.globalAlpha = 0.14;
  ctx.fillStyle = '#ffffff';
  ctx.font = font(430, '800');
  ctx.textAlign = 'right';
  ctx.fillText(initial, W + 30, H - 20);
  ctx.restore();

  const L = 108;
  const LX = 54;
  const LY = 54;
  ctx.save();
  ctx.globalAlpha = 0.96;
  ctx.fillStyle = '#ffffff';
  roundedRect(ctx, LX, LY, L, L, 26);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = base;
  ctx.font = font(62, '800');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(initial, LX + L / 2, LY + L / 2 + 4);
  ctx.restore();

  const textX = LX + L + 34;
  ctx.save();
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  const size = fitFont(ctx, ad.name, W - textX - 64, 80, 38, '800');
  ctx.font = font(size, '800');
  ctx.fillText(ad.name, textX, 116);
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  const tSize = fitFont(ctx, ad.tagline || '', W - textX - 64, 32, 20, '500');
  ctx.font = font(tSize, '500');
  ctx.fillText(ad.tagline || '', textX, 164);
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.3)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(54, H - 84);
  ctx.lineTo(W - 54, H - 84);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.72)';
  ctx.font = font(19, '700');
  ctx.textAlign = 'left';
  letterSpaced(ctx, 'CHENNAI · PIXEL CITY', 54, H - 48, 3.5);
  ctx.textAlign = 'right';
  if (meta && meta.zoneName) {
    letterSpaced(ctx, meta.zoneName.toUpperCase(), W - 54, H - 48, 2.5, 'right');
  }
  ctx.restore();
}

export function drawAvailableAd(ctx, W, H, meta) {
  const tierColor = (meta && meta.tierColor) || '#f4a63b';
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, '#111d31');
  grad.addColorStop(1, '#070c16');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  for (let y = 34; y < H; y += 34) {
    for (let x = 34; x < W; x += 34) {
      ctx.beginPath();
      ctx.arc(x, y, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  ctx.save();
  ctx.globalAlpha = 0.05;
  ctx.fillStyle = tierColor;
  ctx.font = font(420, '800');
  ctx.textAlign = 'right';
  ctx.fillText('AD', W + 10, H - 24);
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = hexA(tierColor, 0.85);
  ctx.lineWidth = 4;
  ctx.setLineDash([16, 12]);
  roundedRect(ctx, 26, 26, W - 52, H - 52, 18);
  ctx.stroke();
  ctx.restore();

  const label = (meta && meta.tierLabel ? meta.tierLabel + ' SPOT' : 'AD SPACE');
  ctx.save();
  ctx.font = font(19, '800');
  const chipW = ctx.measureText(label).width + 46;
  ctx.fillStyle = tierColor;
  roundedRect(ctx, 52, 48, chipW, 44, 10);
  ctx.fill();
  ctx.fillStyle = '#171209';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 52 + chipW / 2, 71);
  ctx.restore();

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffffff';
  const size = fitFont(ctx, 'YOUR BRAND HERE', W - 160, 96, 52, '800');
  ctx.font = font(size, '800');
  ctx.fillText('YOUR BRAND HERE', W / 2, H * 0.55);

  ctx.fillStyle = tierColor;
  ctx.font = font(34, '700');
  const price = meta && meta.price ? `${formatINR(meta.price)} · 3 months` : 'Request this spot';
  ctx.fillText(price, W / 2, H * 0.55 + 66);
  ctx.restore();

  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.66)';
  ctx.font = font(21, '700');
  ctx.textAlign = 'center';
  letterSpaced(ctx, 'TAP TO CLAIM THIS SPOT', W / 2 - 150, H - 58, 3.2);
  ctx.restore();
}

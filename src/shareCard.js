import { drawSponsorAd } from './adArt.js?v=2';
import { FONT_STACK, SERIF_STACK } from './utils.js?v=4';

const fontA = (size, weight = '600') => `${weight} ${size}px ${FONT_STACK}`;
const fontS = (size, weight = '600', italic = false) => `${italic ? 'italic ' : ''}${weight} ${size}px ${SERIF_STACK}`;

function spaced(ctx, text, x, y, spacing, align = 'left') {
  const chars = [...text];
  const widths = chars.map((ch) => ctx.measureText(ch).width + spacing);
  const total = widths.reduce((a, b) => a + b, 0) - spacing;
  let cx = align === 'right' ? x - total : x;
  const prev = ctx.textAlign;
  ctx.textAlign = 'left';
  chars.forEach((ch, i) => {
    ctx.fillText(ch, cx, y);
    cx += widths[i];
  });
  ctx.textAlign = prev;
}

function drawSeal(ctx, x, y, unit, gap) {
  const colors = ['#e8a33a', '#e2603b', '#e8a33a', '#2f8c7f', '#f3ead8', '#0b0e0c', '#e2603b', '#e8a33a', '#2f8c7f'];
  ctx.save();
  ctx.fillStyle = '#0b0e0c';
  const size = unit * 3 + gap * 2;
  ctx.fillRect(x - 5, y - 5, size + 10, size + 10);
  ctx.strokeStyle = '#f3ead8';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(x - 5, y - 5, size + 10, size + 10);
  let i = 0;
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      ctx.fillStyle = colors[i++];
      ctx.fillRect(x + c * (unit + gap), y + r * (unit + gap), unit, unit);
    }
  }
  ctx.restore();
}

function registration(ctx, x, y, size = 14) {
  ctx.save();
  ctx.strokeStyle = 'rgba(243,234,216,0.28)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x - size, y);
  ctx.lineTo(x + size, y);
  ctx.moveTo(x, y - size);
  ctx.lineTo(x, y + size);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, 5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function mixedLine(ctx, parts, x, y) {
  let cx = x;
  for (const part of parts) {
    ctx.font = part.font;
    ctx.fillStyle = part.color || '#f3ead8';
    ctx.fillText(part.text, cx, y);
    cx += ctx.measureText(part.text).width;
  }
}

/**
 * 1080×1080 print-style share card.
 * adCanvas is the 1024×512 artwork, ad has name/tagline/color.
 */
export function buildShareCard(adCanvas, ad, meta = {}) {
  const S = 1080;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d');
  const tierColor = meta.tierColor || '#e8a33a';

  // midnight ground
  ctx.fillStyle = '#090c0a';
  ctx.fillRect(0, 0, S, S);

  const glow = ctx.createRadialGradient(980, 40, 0, 980, 40, 820);
  glow.addColorStop(0, 'rgba(240,174,74,0.16)');
  glow.addColorStop(0.55, 'rgba(226,96,59,0.05)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, S, S);

  const glow2 = ctx.createRadialGradient(80, 980, 0, 80, 980, 650);
  glow2.addColorStop(0, 'rgba(47,140,127,0.1)');
  glow2.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow2;
  ctx.fillRect(0, 0, S, S);

  // halftone dots
  ctx.fillStyle = 'rgba(243,234,216,0.07)';
  for (let y = 24; y < S; y += 26) {
    for (let x = 24; x < S; x += 26) {
      ctx.beginPath();
      ctx.arc(x, y, 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // sun rings
  ctx.save();
  ctx.strokeStyle = 'rgba(240,174,74,0.16)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(1010, 120, 300, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(1010, 120, 210, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // marigold top band
  ctx.fillStyle = '#e8a33a';
  ctx.fillRect(0, 0, S, 12);
  ctx.fillStyle = 'rgba(243,234,216,0.55)';
  ctx.fillRect(0, 12, S, 1);

  // registration
  registration(ctx, 26, 40);
  registration(ctx, S - 26, 40);
  registration(ctx, 26, S - 26);
  registration(ctx, S - 26, S - 26);

  // header
  drawSeal(ctx, 66, 64, 16, 4);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#f3ead8';
  ctx.font = fontA(22, 700);
  spaced(ctx, 'CHENNAI PIXEL CITY', 148, 84, 4.2);
  ctx.fillStyle = '#e8a33a';
  ctx.font = fontA(10, 700);
  spaced(ctx, 'VIRTUAL WORLD · MADRAS 2026', 150, 108, 2.6);

  // stamp
  ctx.save();
  ctx.translate(902, 70);
  ctx.rotate(-0.07);
  ctx.strokeStyle = '#e2603b';
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 4]);
  ctx.strokeRect(0, 0, 132, 54);
  ctx.setLineDash([]);
  ctx.fillStyle = '#e2603b';
  ctx.font = fontA(10, 800);
  ctx.textAlign = 'center';
  spaced(ctx, 'PREVIEW 100', 66, 22, 2, 'center');
  ctx.font = fontS(20, 700);
  ctx.fillText('2026', 66, 44);
  ctx.restore();

  // headline
  mixedLine(ctx, [
    { text: 'My brand,', font: fontS(62, 700), color: '#f3ead8' },
  ], 64, 218);
  mixedLine(ctx, [
    { text: 'on the ', font: fontS(62, 700), color: '#f3ead8' },
    { text: 'Chennai', font: fontS(62, 700, true), color: '#e2603b' },
    { text: ' map.', font: fontS(62, 700), color: '#f3ead8' },
  ], 64, 286);

  // board with dark mat and cream rule
  const bx = 66;
  const by = 340;
  const bw = 948;
  const bh = 474;

  ctx.save();
  ctx.fillStyle = tierColor;
  ctx.fillRect(bx - 4, by - 4, bw + 20, bh + 20);
  ctx.fillStyle = '#121613';
  ctx.fillRect(bx - 12, by - 12, bw + 24, bh + 24);
  ctx.strokeStyle = 'rgba(243,234,216,0.75)';
  ctx.lineWidth = 3;
  ctx.strokeRect(bx - 12, by - 12, bw + 24, bh + 24);
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.rect(bx, by, bw, bh);
  ctx.clip();
  if (adCanvas) {
    ctx.drawImage(adCanvas, 0, 0, adCanvas.width, adCanvas.height, bx, by, bw, bh);
  } else if (ad) {
    const temp = document.createElement('canvas');
    temp.width = 1024;
    temp.height = 512;
    drawSponsorAd(temp.getContext('2d'), 1024, 512, ad, meta);
    ctx.drawImage(temp, 0, 0, 1024, 512, bx, by, bw, bh);
  }
  ctx.restore();

  // meta under board
  const zone = (meta.zoneName || 'Chennai').toUpperCase();
  const tier = (meta.tierLabel || 'Founding').toUpperCase();
  const index = meta.index ? `#${String(meta.index).padStart(3, '0')}` : '';
  const total = meta.total || 100;

  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(243,234,216,0.58)';
  ctx.font = fontA(10, 700);
  spaced(ctx, `${zone}  ·  ${tier}${index ? `  ·  ${index} / ${total}` : ''}`, 68, 862, 2.2);

  ctx.fillStyle = '#f3ead8';
  ctx.font = fontS(38, 700);
  ctx.fillText(ad.name || 'Your brand', 66, 910);

  ctx.fillStyle = 'rgba(243,234,216,0.55)';
  ctx.font = fontA(20, 500);
  ctx.fillText(ad.tagline || '', 68, 938);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#e8a33a';
  ctx.font = fontS(30, 700);
  ctx.fillText(index || 'PREVIEW', S - 66, 900);
  ctx.fillStyle = 'rgba(243,234,216,0.5)';
  ctx.font = fontA(10, 700);
  spaced(ctx, 'CHENNAIPIXEL.CITY', S - 66, 924, 2.2, 'right');
  ctx.fillStyle = 'rgba(243,234,216,0.35)';
  ctx.font = fontA(9, 700);
  spaced(ctx, 'A VIRTUAL 3D BILLBOARD WORLD FOR NAMMA CHENNAI', S - 66, 942, 1.4, 'right');

  // footer rule
  ctx.strokeStyle = 'rgba(243,234,216,0.15)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(66, 978);
  ctx.lineTo(S - 66, 978);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(243,234,216,0.38)';
  ctx.font = fontA(10, 700);
  spaced(ctx, 'CHENNAI PIXEL CITY · MADRAS · 2026', 66, 1006, 1.8);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#e8a33a';
  ctx.font = `600 18px "Noto Sans Tamil", ${FONT_STACK}`;
  ctx.fillText('சென்னை', S - 66, 1010);

  // marigold bottom band
  ctx.fillStyle = '#e8a33a';
  ctx.fillRect(0, S - 48, S, 48);
  ctx.fillStyle = '#0b0e0c';
  ctx.font = fontA(10, 700);
  ctx.textAlign = 'left';
  spaced(ctx, 'VIRTUAL WORLD · PREVIEW', 66, S - 20, 2.4);
  ctx.textAlign = 'right';
  spaced(ctx, 'MADE IN MADRAS', S - 66, S - 20, 2.4, 'right');

  return canvas;
}

export function downloadCanvas(canvas, filename) {
  const a = document.createElement('a');
  a.download = filename;
  a.href = canvas.toDataURL('image/png');
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export function slugify(text) {
  return String(text || 'brand')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 42) || 'brand';
}

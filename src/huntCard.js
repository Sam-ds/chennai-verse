// Portrait invite card for a secret drop. The Marina photo fills the card,
// with the gold key + padlock and the invite copy over a soft bottom gradient.
// It never contains the secret message or the code.
const HERO_SRC = './assets/hero-marina.jpg';
let heroPromise = null;

function loadHero() {
  if (!heroPromise) {
    heroPromise = new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = HERO_SRC;
    });
  }
  return heroPromise;
}

export async function buildHuntCard({ zone = 'Chennai', name = '', expiresAt = null } = {}) {
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  const hero = await loadHero();
  if (hero) {
    // Full-bleed cover. The 4:5 crop also removes the demo billboards on the
    // left edge of the landscape hero image.
    const scale = Math.max(W / hero.width, H / hero.height);
    const dw = hero.width * scale;
    const dh = hero.height * scale;
    ctx.drawImage(hero, (W - dw) / 2, (H - dh) / 2, dw, dh);
  } else {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#071419');
    bg.addColorStop(0.55, '#0f3438');
    bg.addColorStop(1, '#101f19');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
  }

  // Soft top vignette so the brand line sits on the darker part of the sky.
  const topShade = ctx.createLinearGradient(0, 0, 0, 300);
  topShade.addColorStop(0, 'rgba(3, 9, 10, 0.62)');
  topShade.addColorStop(0.5, 'rgba(3, 9, 10, 0.24)');
  topShade.addColorStop(1, 'rgba(3, 9, 10, 0)');
  ctx.fillStyle = topShade;
  ctx.fillRect(0, 0, W, 300);

  // Stronger bottom dim so the copy stays readable over the photo.
  const shade = ctx.createLinearGradient(0, 560, 0, H);
  shade.addColorStop(0, 'rgba(5, 12, 14, 0)');
  shade.addColorStop(0.2, 'rgba(5, 12, 14, 0.18)');
  shade.addColorStop(0.45, 'rgba(5, 12, 14, 0.48)');
  shade.addColorStop(0.7, 'rgba(5, 12, 14, 0.72)');
  shade.addColorStop(0.88, 'rgba(5, 12, 14, 0.84)');
  shade.addColorStop(1, 'rgba(5, 12, 14, 0.9)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 560, W, H - 560);

  // Header
  ctx.textAlign = 'left';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
  ctx.shadowBlur = 14;
  ctx.fillStyle = '#f6efe0';
  ctx.font = '600 26px Archivo, system-ui, sans-serif';
  if ('letterSpacing' in ctx) ctx.letterSpacing = '7px';
  ctx.fillText('CHENNAI VERSE', 56, 100);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '3px';
  ctx.fillStyle = '#f4d06f';
  ctx.font = '600 19px Archivo, system-ui, sans-serif';
  ctx.fillText('LOCKED DROP', 58, 136);
  ctx.shadowBlur = 0;

  // Gold key + padlock over the lighthouse
  drawKey(ctx, 450, 560, 0.86);
  drawLock(ctx, 745, 625, 0.98);

  // Copy over the photo
  ctx.shadowColor = 'rgba(0, 0, 0, 0.38)';
  ctx.shadowBlur = 12;
  ctx.fillStyle = '#f6efe0';
  ctx.font = '700 60px Archivo, system-ui, sans-serif';
  wrapText(ctx, 'A key with a secret message for you.', 64, 900, 960, 70);
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 8;
  ctx.fillStyle = '#f4d06f';
  ctx.font = '600 40px Archivo, system-ui, sans-serif';
  ctx.fillText('Somewhere in Chennai Verse.', 64, 1060);
  ctx.fillStyle = 'rgba(246, 239, 224, 0.85)';
  ctx.font = '400 32px Archivo, system-ui, sans-serif';
  ctx.fillText('Walk or drive to the gold key. Enter the code.', 64, 1128);
  ctx.fillStyle = 'rgba(246, 239, 224, 0.55)';
  ctx.font = '400 26px Archivo, system-ui, sans-serif';
  ctx.fillText(`Hidden by ${name || 'a friend'}`, 64, 1184);
  ctx.shadowBlur = 0;

  ctx.fillStyle = 'rgba(246, 239, 224, 0.92)';
  ctx.font = '600 28px Archivo, system-ui, sans-serif';
  ctx.fillText('chennaiverse.in', 64, 1288);
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(244, 208, 111, 0.95)';
  ctx.font = '600 21px Archivo, system-ui, sans-serif';
  ctx.fillText(`Code required · Expires ${formatExpiry(expiresAt)}`, W - 64, 1286);

  return canvas;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawKey(ctx, x, y, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.42);
  ctx.scale(scale, scale);
  ctx.strokeStyle = '#f4d06f';
  ctx.shadowColor = 'rgba(244, 208, 111, 0.65)';
  ctx.shadowBlur = 42;
  ctx.lineWidth = 26;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(-70, 0, 74, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(230, 0);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(150, 0);
  ctx.lineTo(150, 62);
  ctx.moveTo(205, 0);
  ctx.lineTo(205, 46);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(-70, 0, 30, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(8, 18, 20, 0.85)';
  ctx.fill();
  ctx.restore();
}

function drawLock(ctx, x, y, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.shadowColor = 'rgba(244, 208, 111, 0.5)';
  ctx.shadowBlur = 34;
  ctx.strokeStyle = 'rgba(244, 208, 111, 0.95)';
  ctx.fillStyle = 'rgba(10, 26, 32, 0.9)';
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.arc(0, 0, 58, Math.PI, 0);
  ctx.stroke();
  roundRect(ctx, -74, 0, 148, 118, 20);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 50, 12, 0, Math.PI * 2);
  ctx.fillStyle = '#f4d06f';
  ctx.fill();
  ctx.fillRect(-6, 50, 12, 30);
  ctx.restore();
}

function formatExpiry(value) {
  if (!value) return 'in 2 days';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'in 2 days';
  return date.toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, y);
      line = word;
      y += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, y);
}

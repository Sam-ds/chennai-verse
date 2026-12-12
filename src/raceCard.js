// Chennai Circuit result card. Local canvas only - no network or uploads.
const SANS = 'Archivo, "Segoe UI", system-ui, sans-serif';
const SERIF = 'Fraunces, "Iowan Old Style", Georgia, serif';

function fmt(ms) {
  const total = Math.max(0, Number(ms) || 0) / 1000;
  const m = Math.floor(total / 60);
  const s = total - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

function spaced(ctx, text, x, y, spacing, align = 'left') {
  const chars = [...String(text)];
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

function checkerBand(ctx, y, h, cell = 18) {
  const W = 1080;
  for (let x = 0; x < W; x += cell) {
    for (let row = 0; row < Math.ceil(h / cell); row += 1) {
      ctx.fillStyle = (Math.floor(x / cell) + row) % 2 === 0 ? '#f4b04a' : '#101624';
      ctx.fillRect(x, y + row * cell, cell, cell);
    }
  }
}

export async function buildRaceCard({ total = 0, best = 0, laps = 1, date = new Date() } = {}) {
  try {
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
  } catch (e) { /* fonts are best effort */ }

  const W = 1080;
  const H = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#08101d');
  bg.addColorStop(0.55, '#102437');
  bg.addColorStop(1, '#0b1a22');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const glow = ctx.createRadialGradient(850, 250, 20, 850, 250, 620);
  glow.addColorStop(0, 'rgba(244, 176, 74, 0.2)');
  glow.addColorStop(1, 'rgba(244, 176, 74, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = 'rgba(246, 239, 224, 0.055)';
  for (let y = 28; y < H; y += 28) {
    for (let x = 28; x < W; x += 28) {
      ctx.beginPath();
      ctx.arc(x, y, 1.15, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  checkerBand(ctx, 0, 18, 18);
  checkerBand(ctx, H - 18, 18, 18);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#f4b04a';
  ctx.font = `800 20px ${SANS}`;
  spaced(ctx, 'CHENNAI VERSE  ·  CHENNAI CIRCUIT', 66, 92, 3.2);
  ctx.fillStyle = 'rgba(246, 239, 224, 0.58)';
  ctx.font = `600 15px ${SANS}`;
  spaced(ctx, 'VIRTUAL RACE RESULT  ·  MADRAS 2026', 68, 122, 2.2);

  ctx.fillStyle = '#f6efe0';
  ctx.font = `700 92px ${SERIF}`;
  ctx.fillText('FINISHED.', 62, 270);

  ctx.fillStyle = '#f4b04a';
  ctx.font = `800 18px ${SANS}`;
  spaced(ctx, `TOTAL TIME  ·  ${laps} LAP${laps === 1 ? '' : 'S'}`, 68, 322, 2.4);

  ctx.fillStyle = '#f6efe0';
  ctx.font = `700 150px ${SERIF}`;
  ctx.fillText(fmt(total), 60, 470);

  const rule = ctx.createLinearGradient(66, 0, W - 66, 0);
  rule.addColorStop(0, 'rgba(244, 176, 74, 0.8)');
  rule.addColorStop(1, 'rgba(244, 176, 74, 0)');
  ctx.fillStyle = rule;
  ctx.fillRect(66, 512, W - 132, 2);

  // best lap
  ctx.fillStyle = 'rgba(246, 239, 224, 0.55)';
  ctx.font = `700 14px ${SANS}`;
  spaced(ctx, 'BEST LAP', 68, 566, 2.4);
  ctx.fillStyle = '#f6efe0';
  ctx.font = `700 56px ${SERIF}`;
  ctx.fillText(fmt(best || total), 66, 626);

  // result pills
  const pills = [
    ['TRACK', 'CHENNAI CIRCUIT'],
    ['MODE', 'VIRTUAL'],
    ['DATE', date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })],
  ];
  let px = 66;
  for (const [label, value] of pills) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
    ctx.strokeStyle = 'rgba(246, 239, 224, 0.14)';
    ctx.lineWidth = 1;
    const pw = label === 'TRACK' ? 330 : 230;
    ctx.beginPath();
    ctx.roundRect(px, 670, pw, 74, 16);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(246, 239, 224, 0.45)';
    ctx.font = `700 11px ${SANS}`;
    spaced(ctx, label, px + 18, 694, 1.8);
    ctx.fillStyle = '#f6efe0';
    ctx.font = `600 18px ${SANS}`;
    ctx.fillText(value, px + 18, 726);
    px += pw + 12;
  }

  // stylised circuit
  const cx = W / 2;
  const cy = 940;
  ctx.save();
  ctx.strokeStyle = 'rgba(246, 239, 224, 0.18)';
  ctx.lineWidth = 74;
  ctx.beginPath();
  ctx.ellipse(cx, cy, 342, 156, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#1b2b3c';
  ctx.lineWidth = 62;
  ctx.beginPath();
  ctx.ellipse(cx, cy, 342, 156, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(244, 176, 74, 0.5)';
  ctx.lineWidth = 2;
  ctx.setLineDash([12, 12]);
  ctx.beginPath();
  ctx.ellipse(cx, cy, 342, 156, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // start/finish checker
  for (let i = 0; i < 7; i += 1) {
    for (let j = 0; j < 4; j += 1) {
      ctx.fillStyle = (i + j) % 2 === 0 ? '#f6efe0' : '#e4572e';
      ctx.fillRect(cx + 330 + i * 7, cy - 28 + j * 14, 7, 14);
    }
  }

  // car on the line
  ctx.translate(cx + 352, cy - 4);
  ctx.fillStyle = '#e4572e';
  ctx.beginPath();
  ctx.roundRect(-14, -8, 28, 16, 6);
  ctx.fill();
  ctx.fillStyle = '#f4b04a';
  ctx.beginPath();
  ctx.arc(5, 0, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(246, 239, 224, 0.55)';
  ctx.font = `600 15px ${SANS}`;
  spaced(ctx, 'A VIRTUAL RACE  ·  NO REAL CARS', cx, 1132, 2.2, 'center');

  // footer
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f4b04a';
  ctx.font = `800 34px ${SANS}`;
  ctx.fillText('chennaiverse.in', 66, 1238);
  ctx.fillStyle = 'rgba(246, 239, 224, 0.55)';
  ctx.font = `500 22px ${SANS}`;
  ctx.fillText('Think you can beat it? Race me.', 68, 1275);
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(246, 239, 224, 0.38)';
  ctx.font = `700 15px ${SANS}`;
  spaced(ctx, 'CHENNAI CIRCUIT', W - 66, 1238, 2.4, 'right');
  ctx.fillStyle = 'rgba(246, 239, 224, 0.28)';
  ctx.font = `600 14px ${SANS}`;
  ctx.fillText('Made in Madras', W - 66, 1268);
  ctx.textAlign = 'left';

  return canvas;
}

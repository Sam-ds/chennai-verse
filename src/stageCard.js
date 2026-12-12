// Portrait "watch with me" card for the Open Auditorium.
// The background is the live 3D shot of the auditorium, and the playing frame is
// shown on a screen panel, so the card looks like the Chennai Verse stage without
// depending on a remote image.

const PANEL = { x: 90, y: 300, w: 900, h: 506 };

export async function buildStageCard({ shot = '', poster = null, title = '', author = '', link = '' } = {}) {
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  const img = shot ? await loadImage(shot) : null;
  if (img) {
    const scale = Math.max(W / img.width, H / img.height);
    const dw = img.width * scale;
    const dh = img.height * scale;
    ctx.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
    ctx.fillStyle = 'rgba(6, 12, 16, 0.16)';
    ctx.fillRect(0, 0, W, H);
  } else {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#081018');
    bg.addColorStop(0.55, '#102032');
    bg.addColorStop(1, '#0b1412');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
  }

  // Stage screen: a bright panel with the playing frame, like the 3D screen.
  if (poster) {
    drawCoverImage(ctx, poster, PANEL);
    // A soft glow under the screen sells the "big screen in a dark hall" look.
    const glow = ctx.createRadialGradient(W / 2, PANEL.y + PANEL.h / 2, 40, W / 2, PANEL.y + PANEL.h / 2, 620);
    glow.addColorStop(0, 'rgba(123, 108, 255, 0.22)');
    glow.addColorStop(1, 'rgba(123, 108, 255, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, PANEL.y - 180, W, PANEL.h + 360);
  } else {
    // No frame available: draw the empty screen and a play badge.
    ctx.fillStyle = 'rgba(9, 16, 24, 0.9)';
    ctx.fillRect(PANEL.x, PANEL.y, PANEL.w, PANEL.h);
    ctx.strokeStyle = 'rgba(123, 108, 255, 0.4)';
    ctx.lineWidth = 6;
    ctx.strokeRect(PANEL.x, PANEL.y, PANEL.w, PANEL.h);

    const cx = PANEL.x + PANEL.w / 2;
    const cy = PANEL.y + PANEL.h / 2;
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
    ctx.shadowBlur = 40;
    ctx.beginPath();
    ctx.arc(cx, cy, 78, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(8, 14, 18, 0.72)';
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(244, 208, 111, 0.95)';
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 20, cy - 32);
    ctx.lineTo(cx + 38, cy);
    ctx.lineTo(cx - 20, cy + 32);
    ctx.closePath();
    ctx.fillStyle = '#f4d06f';
    ctx.fill();
    ctx.restore();
  }

  // Top vignette so the brand line sits on the darker part of the sky.
  const top = ctx.createLinearGradient(0, 0, 0, 300);
  top.addColorStop(0, 'rgba(3, 8, 11, 0.8)');
  top.addColorStop(0.55, 'rgba(3, 8, 11, 0.32)');
  top.addColorStop(1, 'rgba(3, 8, 11, 0)');
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, W, 300);

  // Bottom band for the copy.
  const bottom = ctx.createLinearGradient(0, 820, 0, H);
  bottom.addColorStop(0, 'rgba(5, 10, 13, 0)');
  bottom.addColorStop(0.22, 'rgba(5, 10, 13, 0.55)');
  bottom.addColorStop(0.45, 'rgba(4, 9, 12, 0.9)');
  bottom.addColorStop(1, 'rgba(3, 7, 9, 0.98)');
  ctx.fillStyle = bottom;
  ctx.fillRect(0, 820, W, H - 820);

  // Brand
  ctx.textAlign = 'left';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
  ctx.shadowBlur = 14;
  ctx.fillStyle = '#f6efe0';
  ctx.font = '600 26px Archivo, system-ui, sans-serif';
  if ('letterSpacing' in ctx) ctx.letterSpacing = '7px';
  ctx.fillText('CHENNAI VERSE', 56, 100);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '3px';
  ctx.fillStyle = '#f4d06f';
  ctx.font = '600 19px Archivo, system-ui, sans-serif';
  ctx.fillText('OPEN AUDITORIUM', 58, 136);
  ctx.shadowBlur = 0;

  // Copy
  ctx.textAlign = 'left';
  let y = 978;
  if (poster) {
    ctx.fillStyle = '#f4d06f';
    ctx.font = '700 21px Archivo, system-ui, sans-serif';
    if ('letterSpacing' in ctx) ctx.letterSpacing = '3px';
    ctx.fillText('● PLAYING ON THE STAGE', 92, 900);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  }

  // Title from YouTube's oEmbed, one line, ellipsised.
  if (title) {
    ctx.fillStyle = 'rgba(246, 239, 224, 0.72)';
    ctx.font = '500 24px Archivo, system-ui, sans-serif';
    ctx.fillText(fitText(ctx, title, 900), 92, 936);
    y = 1012;
  }

  ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
  ctx.shadowBlur = 14;
  ctx.fillStyle = '#f6efe0';
  ctx.font = '700 56px Archivo, system-ui, sans-serif';
  wrapText(ctx, 'Join me in the Open Auditorium.', 62, y, 956, 64);

  ctx.fillStyle = '#f4d06f';
  ctx.font = '600 38px Archivo, system-ui, sans-serif';
  wrapText(ctx, 'Watch this with me in Chennai Verse.', 62, y + 88, 956, 46);

  ctx.fillStyle = 'rgba(246, 239, 224, 0.78)';
  ctx.font = '400 25px Archivo, system-ui, sans-serif';
  const footLine = author
    ? `Video by ${author} · Tap the link to watch`
    : 'Tap the link — the stage opens and plays.';
  ctx.fillText(fitText(ctx, footLine, 900), 62, y + 144);
  ctx.shadowBlur = 0;

  // Footer
  ctx.fillStyle = 'rgba(246, 239, 224, 0.92)';
  ctx.font = '600 27px Archivo, system-ui, sans-serif';
  ctx.fillText('chennaiverse.in', 62, 1282);

  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(244, 208, 111, 0.95)';
  ctx.font = '600 21px Archivo, system-ui, sans-serif';
  ctx.fillText(link ? 'Invite link inside' : 'See you on the stage', W - 62, 1280);

  return canvas;
}

function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawCoverImage(ctx, img, rect) {
  const { x, y, w, h } = rect;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  const scale = Math.max(w / img.width, h / img.height);
  const dw = img.width * scale;
  const dh = img.height * scale;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = 'rgba(244, 208, 111, 0.55)';
  ctx.lineWidth = 4;
  ctx.shadowColor = 'rgba(244, 208, 111, 0.4)';
  ctx.shadowBlur = 24;
  ctx.strokeRect(x, y, w, h);
  ctx.restore();
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = String(text || '').split(' ');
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

function fitText(ctx, text, maxWidth) {
  let value = String(text || '').trim();
  if (ctx.measureText(value).width <= maxWidth) return value;
  while (value.length > 1 && ctx.measureText(`${value}…`).width > maxWidth) {
    value = value.slice(0, -1);
  }
  return `${value.trimEnd()}…`;
}

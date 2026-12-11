// Builds the "share this view" postcard from a captured WebGL frame.
// Everything is local: a 2D canvas, no network, no libraries.

function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawCover(ctx, img, x, y, w, h) {
  if (!img || !img.width || !img.height) return false;
  const scale = Math.max(w / img.width, h / img.height);
  const dw = img.width * scale;
  const dh = img.height * scale;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  return true;
}

function spacedText(ctx, text, x, y, spacing) {
  const chars = [...text];
  let cursor = x;
  for (const ch of chars) {
    ctx.fillText(ch, cursor, y);
    cursor += ctx.measureText(ch).width + spacing;
  }
}

export async function buildViewCard(shotDataUrl, meta = {}) {
  try {
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
  } catch (e) { /* fonts are best effort */ }

  const W = 1080;
  const H = 1350;
  const photoH = 900;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#0b0e0c';
  ctx.fillRect(0, 0, W, H);

  let img = null;
  if (shotDataUrl) img = await loadImage(shotDataUrl);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, photoH);
  ctx.clip();
  const drewPhoto = drawCover(ctx, img, 0, 0, W, photoH);
  ctx.restore();
  if (!drewPhoto) {
    // Fallback: a calm Madras gradient instead of a blank frame.
    const g = ctx.createLinearGradient(0, 0, W, photoH);
    g.addColorStop(0, '#123039');
    g.addColorStop(0.55, '#2b6f63');
    g.addColorStop(1, '#e9cd94');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, photoH);
  }

  const fade = ctx.createLinearGradient(0, photoH - 280, 0, photoH);
  fade.addColorStop(0, 'rgba(11,14,12,0)');
  fade.addColorStop(1, 'rgba(11,14,12,1)');
  ctx.fillStyle = fade;
  ctx.fillRect(0, photoH - 280, W, 280);

  // footer
  ctx.fillStyle = '#f3ead8';
  ctx.font = '600 30px Fraunces, Georgia, serif';
  spacedText(ctx, 'CHENNAI VERSE', 76, 1005, 6);

  ctx.fillStyle = '#f1b04e';
  ctx.fillRect(76, 1030, 78, 4);

  ctx.fillStyle = '#f3ead8';
  ctx.font = '600 74px Fraunces, Georgia, serif';
  ctx.fillText(meta.zone || 'Chennai', 76, 1122);

  ctx.fillStyle = 'rgba(243,234,216,0.68)';
  ctx.font = '400 30px Archivo, system-ui, sans-serif';
  ctx.fillText('A 3D Chennai you can roam.', 76, 1172);

  ctx.fillStyle = 'rgba(243,234,216,0.5)';
  ctx.font = '400 24px Archivo, system-ui, sans-serif';
  ctx.fillText(`${meta.time || ''} IST  ·  13.08° N  80.27° E`, 76, 1218);

  ctx.strokeStyle = 'rgba(243,234,216,0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(76, 1262);
  ctx.lineTo(W - 76, 1262);
  ctx.stroke();

  ctx.fillStyle = '#f1b04e';
  ctx.font = '600 30px Archivo, system-ui, sans-serif';
  ctx.fillText('chennaiverse.in', 76, 1306);
  ctx.fillStyle = 'rgba(243,234,216,0.42)';
  ctx.font = '400 22px Archivo, system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('Made in Madras', W - 76, 1306);
  ctx.textAlign = 'left';

  return canvas;
}

export function canvasToBlob(canvas, type = 'image/jpeg', quality = 0.92) {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

export function downloadCanvas(canvas, filename = 'chennai-verse.jpg') {
  const link = document.createElement('a');
  link.download = filename;
  link.href = canvas.toDataURL('image/jpeg', 0.92);
  document.body.appendChild(link);
  link.click();
  link.remove();
}

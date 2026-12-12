// Portrait "watch with me" card for the Open Auditorium.
// The background is the live 3D shot of the auditorium (captured in the app), so
// the card always shows the real stage and never depends on a remote image.

export async function buildStageCard({ shot = '', link = '' } = {}) {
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
    // Lift the contrast a touch so the stage reads well in a chat preview.
    ctx.fillStyle = 'rgba(6, 12, 16, 0.18)';
    ctx.fillRect(0, 0, W, H);
  } else {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#081018');
    bg.addColorStop(0.55, '#102032');
    bg.addColorStop(1, '#0b1412');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    // Simple stage silhouette so the card still looks intentional.
    ctx.fillStyle = 'rgba(123, 108, 255, 0.16)';
    ctx.fillRect(140, 470, W - 280, 300);
    ctx.strokeStyle = 'rgba(123, 108, 255, 0.35)';
    ctx.lineWidth = 6;
    ctx.strokeRect(140, 470, W - 280, 300);
  }

  // Top vignette
  const top = ctx.createLinearGradient(0, 0, 0, 320);
  top.addColorStop(0, 'rgba(3, 8, 11, 0.78)');
  top.addColorStop(0.55, 'rgba(3, 8, 11, 0.3)');
  top.addColorStop(1, 'rgba(3, 8, 11, 0)');
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, W, 320);

  // Bottom dim, strong enough for the copy
  const bottom = ctx.createLinearGradient(0, 560, 0, H);
  bottom.addColorStop(0, 'rgba(5, 10, 13, 0)');
  bottom.addColorStop(0.22, 'rgba(5, 10, 13, 0.28)');
  bottom.addColorStop(0.5, 'rgba(5, 10, 13, 0.62)');
  bottom.addColorStop(0.78, 'rgba(5, 10, 13, 0.82)');
  bottom.addColorStop(1, 'rgba(4, 8, 11, 0.93)');
  ctx.fillStyle = bottom;
  ctx.fillRect(0, 560, W, H - 560);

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

  // Play badge
  const cx = W / 2;
  const cy = 610;
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
  ctx.shadowBlur = 40;
  ctx.beginPath();
  ctx.arc(cx, cy, 104, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(8, 14, 18, 0.72)';
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 7;
  ctx.strokeStyle = 'rgba(244, 208, 111, 0.95)';
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 26, cy - 40);
  ctx.lineTo(cx + 48, cy);
  ctx.lineTo(cx - 26, cy + 40);
  ctx.closePath();
  ctx.fillStyle = '#f4d06f';
  ctx.fill();
  ctx.restore();

  // Headline
  ctx.textAlign = 'left';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
  ctx.shadowBlur = 12;
  ctx.fillStyle = 'rgba(246, 239, 224, 0.72)';
  ctx.font = '600 34px Archivo, system-ui, sans-serif';
  ctx.fillText('Join me in the', 64, 850);

  ctx.fillStyle = '#f6efe0';
  ctx.font = '700 78px Archivo, system-ui, sans-serif';
  ctx.fillText('Open Auditorium.', 64, 940);

  ctx.fillStyle = '#f4d06f';
  ctx.font = '600 40px Archivo, system-ui, sans-serif';
  ctx.fillText('Watch this with me in Chennai Verse.', 64, 1024);

  ctx.fillStyle = 'rgba(246, 239, 224, 0.8)';
  ctx.font = '400 31px Archivo, system-ui, sans-serif';
  wrapText(ctx, 'Tap the link and the stage opens on the big screen, already playing.', 64, 1092, 950, 42);
  ctx.shadowBlur = 0;

  // Footer
  ctx.fillStyle = 'rgba(246, 239, 224, 0.92)';
  ctx.font = '600 30px Archivo, system-ui, sans-serif';
  ctx.fillText('chennaiverse.in', 64, 1268);

  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(244, 208, 111, 0.95)';
  ctx.font = '600 22px Archivo, system-ui, sans-serif';
  ctx.fillText(link ? 'Invite link inside' : 'See you on the stage', W - 64, 1266);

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

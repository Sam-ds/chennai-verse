// Local visit postcard generator. No external images, fonts, or network.
function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function wrapCentered(ctx, text, cx, y, maxWidth, lineHeight, maxLines = 2) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
      if (lines.length === maxLines - 1) break;
    } else {
      line = test;
    }
  }
  if (line && lines.length < maxLines) lines.push(line);
  lines.forEach((l, i) => ctx.fillText(l, cx, y + i * lineHeight));
}

export function makeVisitCard(spot, account) {
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#0a1220');
  bg.addColorStop(0.55, '#15243a');
  bg.addColorStop(1, spot.color);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const glow = ctx.createRadialGradient(540, 360, 20, 540, 360, 520);
  glow.addColorStop(0, 'rgba(255,255,255,.12)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  for (let i = 0; i < 60; i++) {
    const x = 30 + ((i * 173) % 1020);
    const y = 40 + ((i * 97) % 900);
    ctx.fillStyle = i % 4 === 0 ? 'rgba(244,176,74,.7)' : 'rgba(246,239,224,.25)';
    ctx.beginPath();
    ctx.arc(x, y, i % 4 === 0 ? 2.4 : 1.3, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = 'rgba(246,239,224,.22)';
  ctx.lineWidth = 2;
  roundRect(ctx, 30, 30, 1020, 1290, 30);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#f4b04a';
  ctx.font = '800 22px Arial';
  ctx.fillText('CHENNAI PIXEL CITY  ·  VIRTUAL VISIT POSTCARD', 540, 104);
  ctx.fillStyle = 'rgba(246,239,224,.55)';
  ctx.font = '600 18px Arial';
  ctx.fillText(new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }), 540, 136);

  // icon medallion
  ctx.fillStyle = 'rgba(246,239,224,.1)';
  ctx.beginPath();
  ctx.arc(540, 330, 130, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(246,239,224,.3)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(540, 330, 130, 0, Math.PI * 2);
  ctx.stroke();
  ctx.font = '170px "Segoe UI Emoji", "Apple Color Emoji", Arial';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f6efe0';
  ctx.fillText(spot.icon, 540, 345);
  ctx.textBaseline = 'alphabetic';

  ctx.fillStyle = '#f6efe0';
  ctx.font = '900 78px Georgia, serif';
  wrapCentered(ctx, spot.name, 540, 585, 880, 88, 2);

  ctx.fillStyle = 'rgba(246,239,224,.8)';
  ctx.font = '500 30px Arial';
  wrapCentered(ctx, spot.line, 540, 710, 820, 42, 2);

  ctx.fillStyle = 'rgba(246,239,224,.14)';
  roundRect(ctx, 390, 810, 300, 58, 29);
  ctx.fill();
  ctx.strokeStyle = 'rgba(244,176,74,.6)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, 390, 810, 300, 58, 29);
  ctx.stroke();
  ctx.fillStyle = '#f4b04a';
  ctx.font = '800 21px Arial';
  ctx.fillText('I WAS HERE', 540, 847);

  // skyline silhouette
  const buildings = [
    [60, 1040, 80, 180], [150, 1000, 70, 220], [230, 1060, 90, 160],
    [330, 980, 70, 240], [410, 1030, 90, 190], [510, 950, 60, 270],
    [580, 1010, 90, 210], [680, 970, 70, 250], [760, 1040, 90, 180],
    [860, 990, 70, 230], [940, 1050, 80, 170],
  ];
  ctx.fillStyle = 'rgba(8,16,29,.55)';
  for (const [x, y, w, h] of buildings) ctx.fillRect(x, y, w, h);
  ctx.fillStyle = 'rgba(244,176,74,.5)';
  for (const [x, y, w, h] of buildings) {
    for (let wy = y + 22; wy < y + h - 14; wy += 30) {
      for (let wx = x + 12; wx < x + w - 10; wx += 22) ctx.fillRect(wx, wy, 7, 11);
    }
  }
  // sea
  ctx.fillStyle = 'rgba(42,157,143,.75)';
  ctx.beginPath();
  ctx.moveTo(0, 1200);
  ctx.quadraticCurveTo(270, 1175, 540, 1200);
  ctx.quadraticCurveTo(810, 1225, 1080, 1200);
  ctx.lineTo(1080, 1350);
  ctx.lineTo(0, 1350);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(189,231,216,.5)';
  ctx.lineWidth = 3;
  for (const y of [1230, 1260, 1290]) {
    ctx.beginPath();
    ctx.moveTo(40, y);
    ctx.quadraticCurveTo(300, y - 14, 540, y);
    ctx.quadraticCurveTo(780, y + 14, 1040, y);
    ctx.stroke();
  }

  const who = account && account.name ? account.name : 'A Chennai visitor';
  ctx.fillStyle = 'rgba(246,239,224,.75)';
  ctx.font = '600 20px Arial';
  ctx.fillText(`Shared by ${who}  ·  a virtual Chennai world  ·  chennai-verse`, 540, 1318);

  return canvas;
}

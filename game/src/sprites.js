// AURORA GP — procedural sprites. One job: draw things that sit on the road.
// Cars are drawn from their silhouette (5 shapes, told apart at a glance —
// criterion 4), roadside dressing from the track's weather, braking boards
// with big readable numbers, named-corner banners, landmarks, and the
// checkered start/finish gantry. All canvas 2D, no image assets. DOM-side.
import { clamp } from './rng.js';

// Draw a car rear view at (cx, baseY) with width w (px). shape selects the
// silhouette: coupe / gt / rally / open / wedge. color = livery.
export function drawCar(ctx, cx, baseY, w, color, dark, shape, opts = {}) {
  const h = w * 0.62;
  const y = baseY - h;
  ctx.save();
  ctx.translate(cx, y);
  const s = w / 100; // scale: car drawn in a 100-wide box
  ctx.scale(s, s);

  const body = (path, fill) => {
    ctx.beginPath();
    path();
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  };
  const darkGlass = '#10141f';

  // --- Silhouette per shape ------------------------------------------------
  if (shape === 'gt') {
    body(() => { ctx.moveTo(6, 62); ctx.lineTo(10, 34); ctx.lineTo(26, 26); ctx.lineTo(74, 26); ctx.lineTo(90, 34); ctx.lineTo(94, 62); }, color);
    body(() => { ctx.moveTo(28, 28); ctx.lineTo(34, 12); ctx.lineTo(66, 12); ctx.lineTo(72, 28); }, darkGlass); // low canopy
    body(() => { ctx.moveTo(4, 40); ctx.lineTo(96, 40); ctx.lineTo(96, 46); ctx.lineTo(4, 46); }, dark); // wing
  } else if (shape === 'rally') {
    body(() => { ctx.moveTo(8, 62); ctx.lineTo(12, 30); ctx.lineTo(24, 22); ctx.lineTo(76, 22); ctx.lineTo(88, 30); ctx.lineTo(92, 62); }, color);
    body(() => { ctx.moveTo(26, 24); ctx.lineTo(32, 8); ctx.lineTo(68, 8); ctx.lineTo(74, 24); }, darkGlass); // tall cabin + roof rails
    body(() => { ctx.moveTo(30, 10); ctx.lineTo(70, 10); ctx.lineTo(70, 14); ctx.lineTo(30, 14); }, dark);
    body(() => { ctx.moveTo(10, 44); ctx.lineTo(90, 44); ctx.lineTo(90, 50); ctx.lineTo(10, 50); }, 'rgba(255,255,255,0.25)'); // rally stripe
  } else if (shape === 'open') {
    body(() => { ctx.moveTo(10, 62); ctx.lineTo(16, 36); ctx.lineTo(30, 30); ctx.lineTo(70, 30); ctx.lineTo(84, 36); ctx.lineTo(90, 62); }, color);
    body(() => { ctx.moveTo(34, 30); ctx.lineTo(38, 18); ctx.lineTo(46, 18); ctx.lineTo(46, 30); }, darkGlass); // open cockpit, driver helmet
    body(() => { ctx.moveTo(54, 30); ctx.lineTo(62, 18); ctx.lineTo(66, 30); }, darkGlass);
    body(() => { ctx.moveTo(38, 12); ctx.arc(42, 12, 6, 0, Math.PI * 2); }, '#e8e8e8'); // helmet
  } else if (shape === 'wedge') {
    body(() => { ctx.moveTo(4, 62); ctx.lineTo(18, 22); ctx.lineTo(82, 22); ctx.lineTo(96, 62); }, color);
    body(() => { ctx.moveTo(30, 24); ctx.lineTo(36, 10); ctx.lineTo(64, 10); ctx.lineTo(70, 24); }, darkGlass);
    body(() => { ctx.moveTo(2, 50); ctx.lineTo(98, 50); ctx.lineTo(98, 56); ctx.lineTo(2, 56); }, dark); // full-width light bar
  } else { // coupe (default)
    body(() => { ctx.moveTo(8, 62); ctx.lineTo(12, 32); ctx.lineTo(28, 24); ctx.lineTo(72, 24); ctx.lineTo(88, 32); ctx.lineTo(92, 62); }, color);
    body(() => { ctx.moveTo(30, 26); ctx.lineTo(36, 10); ctx.lineTo(64, 10); ctx.lineTo(70, 26); }, darkGlass);
    body(() => { ctx.moveTo(8, 40); ctx.lineTo(92, 40); ctx.lineTo(92, 45); ctx.lineTo(8, 45); }, dark);
  }

  // --- Shared: wheels, lights, plate ---------------------------------------
  ctx.fillStyle = '#0a0a0c';
  ctx.fillRect(10, 52, 16, 12);
  ctx.fillRect(74, 52, 16, 12);
  ctx.fillStyle = '#ff2e3e';
  ctx.fillRect(14, 34, 12, 5);
  ctx.fillRect(74, 34, 12, 5);
  ctx.fillStyle = '#ffe9a8';
  ctx.fillRect(40, 36, 20, 4);

  // Nitro flames (opts.nitro > 0) and brake glow (opts.braking).
  if (opts.nitro) {
    ctx.fillStyle = '#7fd4ff';
    ctx.beginPath();
    ctx.moveTo(30, 62); ctx.lineTo(36, 78 + Math.random() * 8); ctx.lineTo(42, 62);
    ctx.moveTo(58, 62); ctx.lineTo(64, 78 + Math.random() * 8); ctx.lineTo(70, 62);
    ctx.fill();
    ctx.fillStyle = '#ff9a2a';
    ctx.beginPath();
    ctx.moveTo(34, 62); ctx.lineTo(38, 72); ctx.lineTo(42, 62);
    ctx.moveTo(60, 62); ctx.lineTo(64, 72); ctx.lineTo(66, 62);
    ctx.fill();
  }
  if (opts.braking) {
    ctx.fillStyle = 'rgba(255,46,62,0.85)';
    ctx.fillRect(12, 32, 16, 8);
    ctx.fillRect(72, 32, 16, 8);
  }
  ctx.restore();
}

// Roadside dressing, drawn at (cx, baseY) with height h px (scales with
// perspective). kind comes from track.js sprite slots.
export function drawDressing(ctx, kind, cx, baseY, h, glow) {
  ctx.save();
  ctx.translate(cx, baseY);
  const s = h / 100;
  ctx.scale(s, s);
  ctx.lineWidth = 2;
  if (kind === 'pine') {
    ctx.fillStyle = '#0d2b1a';
    ctx.beginPath(); ctx.moveTo(-16, 0); ctx.lineTo(0, -95); ctx.lineTo(16, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#123f24';
    ctx.beginPath(); ctx.moveTo(-12, -30); ctx.lineTo(0, -100); ctx.lineTo(12, -30); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8f4ff';
    ctx.beginPath(); ctx.moveTo(-10, -48); ctx.lineTo(0, -100); ctx.lineTo(10, -48); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#3a2417'; ctx.fillRect(-3, -8, 6, 8);
  } else if (kind === 'lamp') {
    ctx.strokeStyle = '#222a38'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -80); ctx.stroke();
    ctx.fillStyle = glow || '#ffe9a8';
    ctx.beginPath(); ctx.arc(0, -84, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,233,168,0.25)';
    ctx.beginPath(); ctx.arc(0, -84, 18, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'torch') {
    ctx.fillStyle = '#3a2417'; ctx.fillRect(-3, -40, 6, 40);
    ctx.fillStyle = '#ff7a2a';
    ctx.beginPath(); ctx.moveTo(-7, -40); ctx.lineTo(0, -62); ctx.lineTo(7, -40); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath(); ctx.moveTo(-4, -40); ctx.lineTo(0, -54); ctx.lineTo(4, -40); ctx.closePath(); ctx.fill();
  } else if (kind === 'rock' || kind === 'crag') {
    ctx.fillStyle = kind === 'crag' ? '#2a1210' : '#4a4a52';
    ctx.beginPath(); ctx.moveTo(-22, 0); ctx.lineTo(-10, -42); ctx.lineTo(6, -52); ctx.lineTo(22, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath(); ctx.moveTo(-10, -42); ctx.lineTo(6, -52); ctx.lineTo(2, -28); ctx.closePath(); ctx.fill();
  } else if (kind === 'palm') {
    ctx.strokeStyle = '#2c4a1e'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(6, -40, 2, -78); ctx.stroke();
    ctx.strokeStyle = '#1d5c22'; ctx.lineWidth = 4;
    for (let a = 0; a < 5; a++) {
      const ang = -Math.PI * 0.15 - a * Math.PI * 0.18;
      ctx.beginPath(); ctx.moveTo(2, -78);
      ctx.quadraticCurveTo(2 + Math.cos(ang) * 26, -78 + Math.sin(ang) * 22, 2 + Math.cos(ang) * 40, -78 + Math.sin(ang) * 34);
      ctx.stroke();
    }
  } else if (kind === 'ruin' || kind === 'fern') {
    ctx.fillStyle = '#6b6a58';
    ctx.fillRect(-18, -44, 36, 44);
    ctx.fillStyle = '#8a8968';
    ctx.fillRect(-22, -52, 44, 8);
    ctx.fillStyle = '#2c4a1e';
    ctx.beginPath(); ctx.moveTo(-14, -44); ctx.lineTo(-4, -70); ctx.lineTo(4, -44); ctx.closePath(); ctx.fill();
  } else if (kind === 'cactus') {
    ctx.fillStyle = '#2f7a3a';
    ctx.fillRect(-5, -70, 10, 70);
    ctx.fillRect(-20, -46, 8, 26); ctx.fillRect(-20, -46, 20, 8);
    ctx.fillRect(12, -56, 8, 26); ctx.fillRect(0, -56, 20, 8);
  } else if (kind === 'dune') {
    ctx.fillStyle = '#c98f4a';
    ctx.beginPath(); ctx.moveTo(-40, 0); ctx.quadraticCurveTo(0, -34, 40, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e0aa62';
    ctx.beginPath(); ctx.moveTo(-30, -6); ctx.quadraticCurveTo(0, -30, 30, -6); ctx.closePath(); ctx.fill();
  } else { // fallback: small rock
    ctx.fillStyle = '#4a4a52';
    ctx.beginPath(); ctx.moveTo(-16, 0); ctx.lineTo(-6, -26); ctx.lineTo(10, -20); ctx.lineTo(16, 0); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

// Braking board: yellow post with a big number (200/100/50). Must read at
// a glance from the road — the number is the whole point (criterion 2).
export function drawBoard(ctx, cx, baseY, h, num) {
  ctx.save();
  ctx.translate(cx, baseY);
  const s = clamp(h / 90, 0.25, 2.2);
  ctx.scale(s, s);
  ctx.fillStyle = '#1c1c22';
  ctx.fillRect(-3, -58, 6, 58);
  ctx.fillStyle = '#ffd23e';
  ctx.strokeStyle = '#111';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.rect(-24, -96, 48, 40); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#111';
  ctx.font = 'bold 26px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(num), 0, -75);
  ctx.restore();
}

// Named-corner banner strung across the road at the corner entry.
export function drawCornerBanner(ctx, x0, x1, y, name, color) {
  ctx.save();
  ctx.strokeStyle = '#1c1c22';
  ctx.lineWidth = Math.max(2, (x1 - x0) * 0.008);
  ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
  const w = x1 - x0;
  const h = Math.max(14, w * 0.055);
  ctx.fillStyle = color || '#ffd23e';
  ctx.fillRect(x0, y - h, w, h);
  ctx.fillStyle = '#111';
  ctx.font = `bold ${Math.max(10, h * 0.62)}px monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(name, (x0 + x1) / 2, y - h / 2);
  ctx.restore();
}

// Landmark: big, memorable track furniture (arch / lava fall / gate / idol /
// oasis / lodge). Drawn large at the roadside; the label names it.
export function drawLandmark(ctx, kind, cx, baseY, h, label, glow) {
  ctx.save();
  ctx.translate(cx, baseY);
  const s = clamp(h / 160, 0.3, 3);
  ctx.scale(s, s);
  if (kind === 'arch') {
    ctx.fillStyle = '#8ef2c9';
    ctx.fillRect(-70, -150, 14, 150);
    ctx.fillRect(56, -150, 14, 150);
    ctx.fillRect(-70, -164, 140, 14);
    ctx.fillStyle = glow || '#7fe7c8';
    ctx.globalAlpha = 0.5;
    ctx.fillRect(-56, -150, 112, 150);
    ctx.globalAlpha = 1;
  } else if (kind === 'lavafall') {
    ctx.fillStyle = '#2a1210';
    ctx.beginPath(); ctx.moveTo(-50, 0); ctx.lineTo(-34, -130); ctx.lineTo(34, -130); ctx.lineTo(50, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ff5a2a';
    ctx.beginPath(); ctx.moveTo(-16, -10); ctx.lineTo(-10, -130); ctx.lineTo(10, -130); ctx.lineTo(16, -10); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath(); ctx.moveTo(-7, -10); ctx.lineTo(-4, -130); ctx.lineTo(4, -130); ctx.lineTo(7, -10); ctx.closePath(); ctx.fill();
  } else if (kind === 'gate' || kind === 'idol') {
    ctx.fillStyle = '#6b6a58';
    ctx.fillRect(-64, -140, 20, 140);
    ctx.fillRect(44, -140, 20, 140);
    ctx.fillRect(-64, -156, 128, 16);
    ctx.fillStyle = '#8a8968';
    ctx.fillRect(-48, -120, 96, 10);
    if (kind === 'idol') {
      ctx.fillStyle = '#9a9a7a';
      ctx.beginPath(); ctx.arc(0, -84, 26, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#111';
      ctx.fillRect(-16, -92, 8, 8); ctx.fillRect(8, -92, 8, 8);
    }
  } else if (kind === 'oasis') {
    ctx.fillStyle = '#2f7a5c';
    ctx.beginPath(); ctx.ellipse(0, -8, 56, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3fae8a';
    ctx.beginPath(); ctx.ellipse(0, -10, 44, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2f7a3a';
    ctx.fillRect(-4, -70, 8, 62);
    ctx.beginPath(); ctx.arc(0, -76, 18, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'lodge') {
    ctx.fillStyle = '#3a2417';
    ctx.beginPath(); ctx.moveTo(-56, 0); ctx.lineTo(-56, -70); ctx.lineTo(0, -110); ctx.lineTo(56, -70); ctx.lineTo(56, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd23e';
    ctx.fillRect(-34, -52, 18, 18); ctx.fillRect(16, -52, 18, 18);
  } else { // pines cluster
    ctx.fillStyle = '#0d2b1a';
    for (const [ox, oh] of [[-30, 90], [0, 120], [30, 80]]) {
      ctx.beginPath(); ctx.moveTo(ox - 16, 0); ctx.lineTo(ox, -oh); ctx.lineTo(ox + 16, 0); ctx.closePath(); ctx.fill();
    }
  }
  if (label) {
    ctx.fillStyle = 'rgba(10,10,16,0.72)';
    ctx.font = 'bold 15px monospace';
    const w = ctx.measureText(label).width + 18;
    ctx.fillRect(-w / 2, -196, w, 22);
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, -185);
  }
  ctx.restore();
}

// Start/finish gantry: two posts + checkered banner across the road.
// The label height is capped: at the start line the gantry sits right under
// the camera and an unscaled label would cover the whole screen.
export function drawGantry(ctx, x0, x1, y, label) {
  const w = x1 - x0;
  const h = Math.min(Math.max(16, w * 0.06), 44);
  ctx.save();
  ctx.fillStyle = '#1c1c22';
  ctx.fillRect(x0 - 6, y - h * 2.4, 10, h * 2.4);
  ctx.fillRect(x1 - 4, y - h * 2.4, 10, h * 2.4);
  // Checkered band.
  const cells = 14;
  const cw = w / cells;
  for (let i = 0; i < cells; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#111' : '#f5f5f5';
    ctx.fillRect(x0 + i * cw, y - h, cw + 1, h);
  }
  if (label) {
    ctx.fillStyle = 'rgba(10,10,16,0.75)';
    ctx.font = `bold ${Math.max(10, h * 0.55)}px monospace`;
    const tw = ctx.measureText(label).width + 16;
    ctx.fillRect((x0 + x1) / 2 - tw / 2, y - h * 2.1, tw, h * 0.9);
    ctx.fillStyle = '#ffe9a8';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, (x0 + x1) / 2, y - h * 1.65);
  }
  ctx.restore();
}

// AURORA GP — lap-progress strip (the HUD's top-right panel). One job:
// show where every car is on the lap, and where the corners are.
//
// Why a strip, not a 2D loop: a pseudo-3D track is a sequence of
// curvatures, not a closable 2D shape — its curvature integrates to ~17
// degrees of total turning, not 360, so any "loop" drawn from heading
// integration is a fabrication held shut by a huge closure correction
// (measured: raw closure error ~100% of the track span). The strip does
// not pretend: every mark sits at distance/totalLength, the one quantity
// the game actually knows. Corner ticks sit at their real fractions,
// the start/finish tick at 0, and each car dot at its real lap fraction.
// DOM-side.
import { clamp } from './rng.js';

// Rounded-rect path without ctx.roundRect (not present in every headless
// build): begin the path, the caller fills/strokes it.
function rr(ctx, x, y, w, h, r) {
  const q = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + q, y);
  ctx.lineTo(x + w - q, y);
  ctx.arcTo(x + w, y, x + w, y + q, q);
  ctx.lineTo(x + w, y + h - q);
  ctx.arcTo(x + w, y + h, x + w - q, y + h, q);
  ctx.lineTo(x + q, y + h);
  ctx.arcTo(x, y + h, x, y + h - q, q);
  ctx.lineTo(x, y + q);
  ctx.arcTo(x, y, x + q, y, q);
  ctx.closePath();
}

// Lap fraction of a world distance (0..1, wraps each lap). Pure, tested.
export function lapFraction(distance, totalLength) {
  const d = ((distance % totalLength) + totalLength) % totalLength;
  return d / totalLength;
}

// Name of the next named corner ahead of the player (or null past the last).
export function nextCornerName(track, distance) {
  const f = lapFraction(distance, track.totalLength);
  const seg = Math.floor(f * track.segmentCount);
  for (const c of track.corners) {
    if (c.start >= seg) return c.name;
  }
  return track.corners.length ? track.corners[0].name : null;
}

export function drawMinimap(ctx, track, player, rivals, x, y, w, h) {
  const pad = 16;
  const lineY = y + h * 0.52;
  const xAt = (fraction) => x + pad + clamp(fraction, 0, 1) * (w - pad * 2);

  // Panel.
  ctx.fillStyle = 'rgba(8,10,18,0.72)';
  rr(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Track name + next corner.
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = 'bold 10px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(track.def.name, x + 8, y + 13);
  const next = nextCornerName(track, player.distance);
  ctx.fillStyle = '#ffd23e';
  ctx.font = '10px monospace';
  ctx.fillText(next ? `NEXT: ${next}` : '', x + 8, y + 26);

  // Lap line.
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(xAt(0), lineY);
  ctx.lineTo(xAt(1), lineY);
  ctx.stroke();

  // Start/finish tick (yellow, at fraction 0).
  ctx.strokeStyle = '#ffd23e';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(xAt(0), lineY - 10);
  ctx.lineTo(xAt(0), lineY + 10);
  ctx.stroke();

  // Corner ticks (white) at each named corner's real lap fraction.
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  for (const c of track.corners) {
    const fx = xAt(c.start / track.segmentCount);
    ctx.beginPath();
    ctx.moveTo(fx, lineY - 7);
    ctx.lineTo(fx, lineY + 7);
    ctx.stroke();
  }

  // Dots: rivals first, player on top (bigger, white ring).
  const dotAt = (distance) => xAt(lapFraction(distance, track.totalLength));
  for (const r of rivals) {
    if (r.finished) continue;
    ctx.fillStyle = r.color;
    ctx.beginPath(); ctx.arc(dotAt(r.distance), lineY, 3.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = player.def.color;
  ctx.beginPath(); ctx.arc(dotAt(player.distance), lineY, 5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(dotAt(player.distance), lineY, 6.5, 0, Math.PI * 2); ctx.stroke();

  // Lap + progress under the line. After the finish the player coasts past
  // the line, but there is no lap 4 — clamp the display at the race laps.
  const lapNo = Math.min(Math.floor(player.distance / track.totalLength) + 1, 3);
  const pct = Math.floor(lapFraction(player.distance, track.totalLength) * 100);
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.font = '10px monospace';
  ctx.textAlign = 'right';
  ctx.fillText(`LAP ${lapNo} · ${pct}%`, x + w - 8, y + h - 10);
}

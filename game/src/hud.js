// AURORA GP — HUD. One job: everything the player reads while racing.
// Top band: LAP / SPEED / POS / GAP. Bottom band: nitro + best lap + track
// name. Right: the lap-progress strip. Results + championship tables at
// the finish.
// DOM-side (canvas 2D only).
import { formatTime } from './race.js';
import { drawMinimap } from './minimap.js';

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

function band(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(8,10,18,0.66)';
  rr(ctx, x, y, w, h, 8);
  ctx.fill();
}

function label(ctx, text, x, y, size, color, align = 'left') {
  ctx.fillStyle = color || 'rgba(255,255,255,0.6)';
  ctx.font = `bold ${size}px monospace`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, x, y);
}

function value(ctx, text, x, y, size, color, align = 'left') {
  ctx.fillStyle = color || '#fff';
  ctx.font = `bold ${size}px monospace`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, x, y);
}

export function drawHud(ctx, state, width, height) {
  const { race, player, track } = state;
  const topY = 12;
  const bandH = 64;

  // --- Top band: LAP | SPEED | POS | GAP ----------------------------------
  band(ctx, 12, topY, 560, bandH);
  label(ctx, 'LAP', 28, topY + 22, 12);
  value(ctx, `${race.lap}/3`, 28, topY + 52, 26);
  label(ctx, 'SPEED', 150, topY + 22, 12);
  const kmh = Math.round((player.speed / 8300) * 312);
  value(ctx, `${kmh}`, 150, topY + 52, 26);
  label(ctx, 'km/h', 214, topY + 52, 12);
  label(ctx, 'POS', 300, topY + 22, 12);
  value(ctx, `${race.position}/10`, 300, topY + 52, 26, race.position <= 3 ? '#7fe7c8' : '#fff');
  label(ctx, 'GAP', 420, topY + 22, 12);
  const gapTxt = race.position === 1
    ? (race.gapBehind ? `-${race.gapBehind.seconds.toFixed(2)}s ${race.gapBehind.name}` : 'LEADER')
    : (race.gapAhead ? `+${race.gapAhead.seconds.toFixed(2)}s ${race.gapAhead.name}` : '—');
  value(ctx, gapTxt, 420, topY + 52, 22, '#ffd23e');
  if (player.slipstreaming) {
    value(ctx, 'SLIPSTREAM!', 420, topY + 74, 13, '#7fd4ff');
  }

  // --- Minimap, top right ---------------------------------------------------
  drawMinimap(ctx, track, player, state.rivals, width - 236, topY, 224, 148);

  // --- Bottom band: nitro, best lap, car, track -----------------------------
  const botY = height - 64;
  band(ctx, 12, botY, 420, 52);
  label(ctx, 'NITRO', 28, botY + 20, 12);
  const nx = 28;
  const ny = botY + 30;
  for (let i = 0; i < 1; i++) {
    ctx.fillStyle = player.nitroCharges > 0 ? '#7fd4ff' : 'rgba(255,255,255,0.18)';
    rr(ctx, nx + i * 64, ny, 56, 10, 4);
    ctx.fill();
  }
  if (player.nitroTime > 0) {
    ctx.fillStyle = '#ff9a2a';
    rr(ctx, nx, ny, 56 * (player.nitroTime / 2.2), 10, 4);
    ctx.fill();
  }
  label(ctx, 'SPACE', 92, botY + 40, 11);
  label(ctx, 'BEST LAP', 190, botY + 20, 12);
  value(ctx, formatTime(race.bestLap), 190, botY + 46, 18);
  label(ctx, 'TIME', 330, botY + 20, 12);
  value(ctx, formatTime(race.time), 330, botY + 46, 18);

  // Track + car strip, bottom right.
  band(ctx, width - 452, botY, 440, 52);
  label(ctx, track.def.name, width - 436, botY + 22, 13, '#fff');
  label(ctx, track.def.sub, width - 436, botY + 42, 11);
  value(ctx, player.def.name, width - 24, botY + 32, 15, player.def.color, 'right');

  // Drift / offroad indicators.
  if (player.drifting) value(ctx, 'DRIFT!', width / 2, height - 92, 22, '#ffd23e', 'center');
  else if (player.offroad) value(ctx, 'OFF ROAD — SLOW', width / 2, height - 92, 22, '#ff5a6e', 'center');
}

// Results table (race finished) + championship standings.
export function drawResults(ctx, state, width, height) {
  const { race } = state;
  const results = race.results || [];
  const shown = (race.standings || []).slice(0, 5);
  const boxW = 560;
  const boxH = 96 + results.length * 30 + (shown.length ? 40 + shown.length * 24 : 0);
  const x = (width - boxW) / 2;
  // Clear the top HUD band (ends y=76) and the bottom band (starts y=656).
  const y = Math.max(88, (height - boxH) / 2 - 20);
  ctx.fillStyle = 'rgba(8,10,18,0.88)';
  rr(ctx, x, y, boxW, boxH, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();

  let cy = y + 40;
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 26px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('RACE COMPLETE', width / 2, cy);
  cy += 34;
  ctx.font = 'bold 15px monospace';
  ctx.textAlign = 'left';
  for (const r of results) {
    const me = r.isPlayer;
    ctx.fillStyle = me ? '#7fe7c8' : 'rgba(255,255,255,0.85)';
    ctx.fillText(`P${r.pos}`, x + 28, cy);
    ctx.fillStyle = r.color;
    ctx.fillRect(x + 74, cy - 11, 14, 14);
    ctx.fillStyle = me ? '#7fe7c8' : '#fff';
    ctx.fillText(r.name + (me ? '  (YOU)' : ''), x + 100, cy);
    ctx.textAlign = 'right';
    ctx.fillText(formatTime(r.time), x + boxW - 110, cy);
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.fillText(r.gap, x + boxW - 28, cy);
    ctx.textAlign = 'left';
    cy += 30;
  }
  if (shown.length) {
    cy += 12;
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 15px monospace';
    ctx.fillText('CHAMPIONSHIP', x + 28, cy);
    cy += 26;
    ctx.font = 'bold 13px monospace';
    for (const s of shown) {
      ctx.fillStyle = '#fff';
      ctx.fillText(`${s.name} — ${s.points} pts${s.wins ? ` (${s.wins} win${s.wins > 1 ? 's' : ''})` : ''}`, x + 28, cy);
      cy += 24;
    }
  }
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.font = '12px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('R restart race  •  1-4 change track  •  C change car', width / 2, y + boxH - 14);
}

// Track / car picker shown during countdown (small, bottom centre).
export function drawPicker(ctx, state, width, height) {
  const { track, player } = state;
  ctx.fillStyle = 'rgba(8,10,18,0.6)';
  ctx.font = '13px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`TRACK 1-4: ${track.def.name}   •   CAR C: ${player.def.name} — ${player.def.blurb}`, width / 2, height - 84);
}

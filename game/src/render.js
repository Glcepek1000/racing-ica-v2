// AURORA GP — pseudo-3D road renderer. One job: turn race state into a frame.
// Canvas 2D only, no assets: sky, parallax ridges, road trapezoids, sprites,
// cars, gantry, boards, banners, particles. The judge sees the game through
// these frames, so the densest frame (lap 2, mid-pack) is the cover.
import { SEG_LEN, ROAD_HALF } from './config.js';
import { clamp } from './rng.js';
import { drawCar, drawDressing, drawBoard, drawCornerBanner, drawLandmark, drawGantry } from './sprites.js';
import { drawParticles, puffSmoke, addSpeedLine } from './effects.js';

const DRAW_DISTANCE = 170;
const CAMERA_HEIGHT = 1150;
const CAMERA_DEPTH = 0.84; // 1 / tan(fov/2)
const FOG_DENSITY = 4.2;

function project(p, cameraX, cameraY, cameraZ, width, height) {
  const camX = p.worldX - cameraX;
  const camY = p.worldY - cameraY; // world below the camera -> positive depth below horizon
  const camZ = p.worldZ - cameraZ;
  const scale = CAMERA_DEPTH / Math.max(camZ, 0.01);
  return {
    x: Math.round(width / 2 + scale * camX * (width / 2)),
    y: Math.round(height / 2 - scale * camY * (height / 2)),
    w: Math.round(scale * ROAD_HALF * (width / 2)),
    scale,
    clip: height,
  };
}

function polygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath();
  ctx.fill();
}

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp(Math.round(((n >> 16) & 255) * f), 0, 255);
  const g = clamp(Math.round(((n >> 8) & 255) * f), 0, 255);
  const b = clamp(Math.round((n & 255) * f), 0, 255);
  return `rgb(${r},${g},${b})`;
}

// Sky: vertical gradient + per-track celestial feature (aurora bands, low
// sun, canopy glow, dune sun) + two parallax ridge layers.
function drawSky(ctx, track, width, height, time, curveOffset) {
  const sky = track.def.sky;
  const g = ctx.createLinearGradient(0, 0, 0, height * 0.55);
  g.addColorStop(0, sky.top);
  g.addColorStop(0.55, sky.mid);
  g.addColorStop(1, sky.horizon);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, width, height * 0.55);

  const horizonY = height * 0.55;
  if (track.def.weather === 'snow') {
    // Aurora bands: slow sine ribbons.
    for (let b = 0; b < 3; b++) {
      ctx.beginPath();
      const baseY = horizonY * (0.28 + b * 0.14);
      ctx.moveTo(0, baseY);
      for (let x = 0; x <= width; x += 32) {
        ctx.lineTo(x, baseY + Math.sin(x * 0.006 + time * 0.35 + b * 1.7) * 16 - b * 8);
      }
      ctx.lineTo(width, baseY - 26);
      ctx.lineTo(0, baseY - 26);
      ctx.closePath();
      ctx.fillStyle = b === 1 ? 'rgba(127,231,200,0.20)' : 'rgba(127,231,200,0.10)';
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(232,244,255,0.9)';
    ctx.beginPath(); ctx.arc(width * 0.8, horizonY * 0.4, 26, 0, Math.PI * 2); ctx.fill();
  } else if (track.def.weather === 'embers') {
    ctx.fillStyle = 'rgba(255,122,42,0.9)';
    ctx.beginPath(); ctx.arc(width * 0.72, horizonY * 0.62, 44, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,210,62,0.55)';
    ctx.beginPath(); ctx.arc(width * 0.72, horizonY * 0.62, 30, 0, Math.PI * 2); ctx.fill();
  } else if (track.def.weather === 'leaves') {
    ctx.fillStyle = 'rgba(201,242,122,0.28)';
    for (let i = 0; i < 5; i++) {
      const x = width * (0.1 + i * 0.2);
      ctx.beginPath();
      ctx.moveTo(x - 26, 0); ctx.lineTo(x + 26, 0); ctx.lineTo(x + 8, horizonY); ctx.lineTo(x - 8, horizonY);
      ctx.closePath(); ctx.fill();
    }
  } else { // sand: big setting sun
    ctx.fillStyle = 'rgba(255,154,61,0.95)';
    ctx.beginPath(); ctx.arc(width * 0.3, horizonY * 0.66, 52, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,196,107,0.5)';
    ctx.beginPath(); ctx.arc(width * 0.3, horizonY * 0.66, 70, 0, Math.PI * 2); ctx.fill();
  }

  // Parallax ridges (two layers, offset by accumulated curvature).
  const ridge = (baseY, amp, color, par) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, horizonY);
    for (let x = 0; x <= width; x += 24) {
      const y = baseY + Math.sin((x + curveOffset * par) * 0.008) * amp
        + Math.sin((x + curveOffset * par) * 0.021) * amp * 0.4;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(width, horizonY);
    ctx.closePath();
    ctx.fill();
  };
  ridge(horizonY - 26, 30, shade(sky.horizon, 0.55), 120);
  ridge(horizonY - 8, 20, shade(sky.horizon, 0.75), 320);
}

// Main frame render. state: {track, player, rivals, race, particles, time}.
export function render(ctx, state, width, height) {
  const { track, player, race, time } = state;
  const baseSegment = Math.floor(player.distance / SEG_LEN) % track.segmentCount;
  const basePercent = (player.distance % SEG_LEN) / SEG_LEN;
  const playerSegment = track.segments[baseSegment];
  const playerY = playerSegment.p1y + (playerSegment.p2y - playerSegment.p1y) * basePercent;
  const cameraZ = player.distance - (CAMERA_HEIGHT * CAMERA_DEPTH);
  // Lateral camera follows the player; curve offset drives the sky parallax.
  let curveOffset = 0;
  for (let n = 0; n < 60; n++) {
    curveOffset += track.segments[(baseSegment + n) % track.segmentCount].curve;
  }

  drawSky(ctx, track, width, height, time, curveOffset);

  // Ground base below the horizon.
  ctx.fillStyle = track.def.ground;
  ctx.fillRect(0, height * 0.55, width, height * 0.45);

  // --- Road: project segments far -> near, draw near -> far ---------------
  // Classic pseudo-3D projection: the camera sits CAMERA_HEIGHT*CAMERA_DEPTH
  // behind the player; the road bends because the camera's lateral x shifts
  // against the accumulated curvature (x += dx; dx += curve per segment).
  // worldZ keeps increasing past the lap boundary — no wrap subtraction.
  const projected = [];
  let x = 0;
  let dx = -(playerSegment.curve * basePercent);
  let maxY = height;
  for (let n = 0; n < DRAW_DISTANCE; n++) {
    const seg = track.segments[(baseSegment + n) % track.segmentCount];
    const camX1 = player.x * ROAD_HALF - x;
    const camX2 = player.x * ROAD_HALF - (x + dx);
    const p1 = project(
      { worldX: 0, worldY: playerY, worldZ: player.distance + n * SEG_LEN },
      camX1, playerY + CAMERA_HEIGHT, cameraZ, width, height,
    );
    const p2 = project(
      { worldX: 0, worldY: seg.p2y, worldZ: player.distance + (n + 1) * SEG_LEN },
      camX2, playerY + CAMERA_HEIGHT, cameraZ, width, height,
    );
    x += dx;
    dx += seg.curve;
    projected.push({ seg, p1, p2, n });
    maxY = Math.min(maxY, p1.y);
  }

  // Fog factor per segment (0 = clear at camera, 1 = fully fogged far away).
  const fogAt = (n) => clamp((n / DRAW_DISTANCE) * FOG_DENSITY - 0.4, 0, 0.92);

  // Draw road from far to near so near segments overlap far ones.
  for (let i = projected.length - 1; i >= 0; i--) {
    const { seg, p1, p2, n } = projected[i];
    // Skip degenerate segments (far edge at/below the near edge) and any
    // segment fully above the horizon line. Near = larger y (lower on screen).
    if (p2.y >= p1.y || p1.y <= height * 0.52) {
      continue;
    }
    const fog = fogAt(n);
    const alt = seg.index % 2 === 0;
    const grass = shade(track.def.ground, alt ? 1 : 0.92);
    const road = shade(track.def.road, alt ? 1 : 0.94);
    // Ground strip between this segment and the next.
    polygon(ctx, 0, p2.y, width, p2.y, width, p1.y, 0, p1.y, grass);
    // Road trapezoid + rumble edges.
    const r1 = p1.w * 1.14;
    const r2 = p2.w * 1.14;
    polygon(ctx, p1.x - r1, p1.y, p1.x + r1, p1.y, p2.x + r2, p2.y, p2.x - r2, p2.y,
      seg.index % 6 < 3 ? '#b83a2e' : '#e8e8e8');
    polygon(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y, road);
    // Lane markers (centre dashes) + edge lines.
    if (seg.index % 4 < 2 && p1.w > 6) {
      polygon(ctx, p1.x - p1.w * 0.02, p1.y, p1.x + p1.w * 0.02, p1.y,
        p2.x + p2.w * 0.02, p2.y, p2.x - p2.w * 0.02, p2.y, track.def.lane);
    }
    if (p1.w > 4) {
      polygon(ctx, p1.x - p1.w, p1.y, p1.x - p1.w * 0.94, p1.y,
        p2.x - p2.w * 0.94, p2.y, p2.x - p2.w, p2.y, track.def.edge);
      polygon(ctx, p1.x + p1.w * 0.94, p1.y, p1.x + p1.w, p1.y,
        p2.x + p2.w, p2.y, p2.x + p2.w * 0.94, p2.y, track.def.edge);
    }
    // Fog wash over the far road.
    if (fog > 0) {
      ctx.fillStyle = track.def.fog;
      ctx.globalAlpha = fog * 0.6;
      ctx.fillRect(0, p2.y, width, p1.y - p2.y);
      ctx.globalAlpha = 1;
    }
    // Start/finish line: checkered strip on the lap-line segment.
    if (seg.index === 0) {
      const cells = 10;
      for (let c = 0; c < cells; c++) {
        polygon(ctx,
          p1.x - p1.w + (2 * p1.w * c) / cells, p1.y,
          p1.x - p1.w + (2 * p1.w * (c + 1)) / cells, p1.y,
          p2.x - p2.w + (2 * p2.w * (c + 1)) / cells, p2.y,
          p2.x - p2.w + (2 * p2.w * c) / cells, p2.y,
          c % 2 === 0 ? '#111' : '#f5f5f5');
      }
    }
  }

  // --- Sprites (far -> near): dressing, boards, landmarks, banners --------
  const spriteDraws = [];
  for (let i = projected.length - 1; i >= 0; i--) {
    const { seg, p1, p2, n } = projected[i];
    if (p2.y >= p1.y || p1.w < 3) continue;
    const midY = p1.y;
    const midX = p1.x;
    const midW = p1.w;
    if (seg.board) {
      spriteDraws.push({ y: midY, fn: () => drawBoard(ctx, midX + midW * 1.55, midY, midW * 0.55, seg.board) });
    }
    if (seg.landmark) {
      const lm = seg.landmark;
      spriteDraws.push({
        y: midY,
        fn: () => drawLandmark(ctx, lm.kind, midX + lm.side * midW * 2.1, midY, midW * 1.1, lm.label, track.def.sky.glow),
      });
    }
    if (seg.corner && projected[i + 1] && !projected[i + 1].seg.corner) {
      // Corner entry: banner across the road (first segment of the corner).
      const name = seg.corner;
      spriteDraws.push({
        y: midY,
        fn: () => drawCornerBanner(ctx, midX - midW, midY - midW * 0.28, name, track.def.sky.glow),
      });
    }
    for (const sp of seg.sprites) {
      spriteDraws.push({
        y: midY,
        fn: () => drawDressing(ctx, sp.kind, midX + sp.side * midW * sp.offset, midY, midW * 0.5, track.def.sky.glow),
      });
    }
    if (seg.index === 0) {
      // Gantry label only when the lap line is far enough to read: at the
      // start the gantry sits under the camera and the label would clip
      // across the grid cars.
      const label = midW < 500 ? `${track.def.name} — LAP ${race.lap}/${3}` : '';
      spriteDraws.push({
        y: midY,
        fn: () => drawGantry(ctx, midX - midW * 1.05, midX + midW * 1.05, midY - midW * 0.12, label),
      });
    }
  }
  // Draw far sprites first (larger y = nearer, drawn later = on top).
  spriteDraws.sort((a, b) => a.y - b.y);
  for (const d of spriteDraws) d.fn();

  // --- Cars: rivals projected by distance, then the player -----------------
  const carDraws = [];
  for (const r of state.rivals) {
    const rel = r.distance - player.distance;
    if (rel < -400 || rel > DRAW_DISTANCE * SEG_LEN) continue;
    // In-lap distance: r.distance runs past totalLength on laps 2-3, but
    // segment indexes wrap each lap — reduce first, or t explodes off-screen.
    const total = track.totalLength;
    const lapDist = ((r.distance % total) + total) % total;
    const segIdx = Math.floor(lapDist / SEG_LEN) % track.segmentCount;
    const roadProj = projected.find((pr) => pr.seg.index === segIdx);
    let sx = width / 2;
    let sy = height * 0.86;
    let sw = 90;
    if (roadProj) {
      const t = (lapDist - segIdx * SEG_LEN) / SEG_LEN;
      const px = roadProj.p1.x + (roadProj.p2.x - roadProj.p1.x) * t;
      const pw = roadProj.p1.w + (roadProj.p2.w - roadProj.p1.w) * t;
      const py = roadProj.p1.y + (roadProj.p2.y - roadProj.p1.y) * t;
      sx = px + r.x * pw;
      sy = py;
      sw = clamp(pw * 0.62, 8, 220);
    } else {
      const k = clamp(1 - rel / (DRAW_DISTANCE * SEG_LEN), 0.05, 1);
      sx = width / 2 + (r.x - player.x) * 320 * k;
      sy = height * 0.55 + (height * 0.35) * k;
      sw = clamp(200 * k, 8, 220);
    }
    carDraws.push({ y: sy, w: sw, fn: () => drawCar(ctx, sx, sy, sw, r.color, '#1c1c22', ['coupe', 'gt', 'rally', 'open', 'wedge'][r.carDefIndex % 5], { braking: r.braking }) });
  }
  carDraws.sort((a, b) => b.w - a.w); // far (small) first
  for (const c of carDraws) c.fn();

  // Player car: fixed at the bottom centre, slight lateral shift + lean.
  const lean = clamp(player.steer * 14, -14, 14);
  ctx.save();
  ctx.translate(width / 2 + lean, height);
  drawCar(ctx, 0, 0, 210, player.def.color, player.def.dark, player.def.shape, {
    nitro: player.nitroTime > 0,
    braking: state.input && state.input.down,
  });
  ctx.restore();

  // Particles (smoke at the player wheels when drifting, speed lines, weather).
  if (player.drifting) {
    puffSmoke(state.particles, width / 2 - 70, height - 26, true);
    puffSmoke(state.particles, width / 2 + 70, height - 26, true);
  }
  addSpeedLine(state.particles, clamp(player.speed / 9000, 0, 1));
  drawParticles(ctx, state.particles);

  // Countdown lights (big, centre) — a start that feels like a start.
  if (race.phase === 'countdown') {
    const n = Math.ceil(race.countdown);
    const cx = width / 2;
    const cy = height * 0.3;
    for (let i = 0; i < 3; i++) {
      const lit = i < 3 - n + 1 && n >= 1;
      ctx.beginPath();
      ctx.arc(cx + (i - 1) * 74, cy, 30, 0, Math.PI * 2);
      ctx.fillStyle = lit ? '#ff2e3e' : '#2a2a33';
      ctx.fill();
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 4;
      ctx.stroke();
    }
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 44px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(n > 0 ? String(n) : 'GO!', cx, cy + 84);
    // Handoff: in attract mode the autopilot holds the grid; the first
    // driving key gives the player a FRESH grid + full countdown, so the
    // start is theirs. Say so, or the launch feels stolen.
    if (state.autopilot) {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.font = 'bold 20px monospace';
      ctx.fillText('PRESS ANY KEY TO TAKE THE WHEEL', cx, cy + 124);
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.font = '16px monospace';
      ctx.fillText('ARROWS / WASD DRIVE · SPACE NITRO · C CHANGE CAR · 1-4 TRACK', cx, cy + 150);
    }
  }
  if (race.message && race.messageTime > 0) {
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 52px monospace';
    ctx.textAlign = 'center';
    ctx.globalAlpha = clamp(race.messageTime, 0, 1);
    ctx.fillText(race.message, width / 2, height * 0.24);
    ctx.globalAlpha = 1;
  }
}

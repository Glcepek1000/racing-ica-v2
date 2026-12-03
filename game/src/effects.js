// AURORA GP — particles & atmosphere. One job: things that move in the air.
// Drift smoke, speed lines, nitro glow, and per-track weather (snow on
// Aurora, embers on Ember, leaves in the Jungle, sand on the Dunes).
// All canvas 2D, seeded so screenshot staging stays deterministic. DOM-side.
import { clamp, makeRng } from './rng.js';

export function makeParticles(seed = 1337) {
  return {
    rng: makeRng(seed),
    smoke: [], // {x, y, r, life, maxLife}
    lines: [], // speed lines {x, y, len, life}
    weather: [], // {x, y, vx, vy, r, kind}
    weatherKind: 'snow',
    w: 1280,
    h: 720,
  };
}

export function setWeather(p, kind, w, h) {
  p.weatherKind = kind;
  p.w = w;
  p.h = h;
  p.weather = [];
  const count = kind === 'snow' ? 90 : kind === 'embers' ? 60 : kind === 'leaves' ? 50 : 70;
  for (let i = 0; i < count; i++) {
    p.weather.push(spawnWeather(p, true));
  }
}

function spawnWeather(p, anywhere = false) {
  const r = p.rng;
  const y = anywhere ? r.next() * p.h : -10;
  const base = { x: r.next() * p.w, y, r: 1 + r.next() * 2.5, kind: p.weatherKind };
  if (p.weatherKind === 'snow') return { ...base, vx: -12 - r.next() * 18, vy: 26 + r.next() * 30 };
  if (p.weatherKind === 'embers') return { ...base, vx: -6 + r.next() * 30, vy: -(18 + r.next() * 42) };
  if (p.weatherKind === 'leaves') return { ...base, vx: -30 - r.next() * 40, vy: 34 + r.next() * 26, spin: r.next() * 6.28 };
  return { ...base, vx: 60 + r.next() * 90, vy: 8 + r.next() * 14 }; // sand: horizontal streaks
}

export function puffSmoke(p, x, y, big = false) {
  p.smoke.push({
    x: x + (p.rng.next() - 0.5) * 14,
    y: y - p.rng.next() * 6,
    r: big ? 12 + p.rng.next() * 10 : 7 + p.rng.next() * 7,
    life: 0.55 + p.rng.next() * 0.3,
    maxLife: 0.85,
  });
  if (p.smoke.length > 90) p.smoke.splice(0, p.smoke.length - 90);
}

export function addSpeedLine(p, speedRatio) {
  if (speedRatio < 0.72) return;
  if (p.rng.next() > (speedRatio - 0.7) * 2.4) return;
  const side = p.rng.next() < 0.5 ? -1 : 1;
  const edge = side < 0 ? p.rng.next() * 180 : p.w - p.rng.next() * 180;
  p.lines.push({ x: edge, y: p.rng.next() * p.h, len: 60 + speedRatio * 140, life: 0.28, maxLife: 0.28 });
  if (p.lines.length > 40) p.lines.shift();
}

export function updateParticles(p, dt) {
  for (const s of p.smoke) {
    s.life -= dt;
    s.r += dt * 46;
    s.y -= dt * 26;
  }
  p.smoke = p.smoke.filter((s) => s.life > 0);
  for (const l of p.lines) l.life -= dt;
  p.lines = p.lines.filter((l) => l.life > 0);
  for (const w of p.weather) {
    w.x += w.vx * dt;
    w.y += w.vy * dt;
    if (w.spin !== undefined) w.spin += dt * 3;
    if (w.y > p.h + 12 || w.y < -14 || w.x < -14 || w.x > p.w + 14) {
      Object.assign(w, spawnWeather(p));
    }
  }
}

export function drawParticles(ctx, p) {
  // Speed lines: white streaks at the frame edges.
  for (const l of p.lines) {
    const a = clamp(l.life / l.maxLife, 0, 1) * 0.5;
    ctx.strokeStyle = `rgba(255,255,255,${a.toFixed(2)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(l.x, l.y);
    ctx.lineTo(l.x, l.y + l.len);
    ctx.stroke();
  }
  // Drift smoke: soft grey puffs.
  for (const s of p.smoke) {
    const a = clamp(s.life / s.maxLife, 0, 1) * 0.5;
    ctx.fillStyle = `rgba(214,219,226,${a.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Weather.
  for (const w of p.weather) {
    if (w.kind === 'snow') {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath(); ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2); ctx.fill();
    } else if (w.kind === 'embers') {
      ctx.fillStyle = 'rgba(255,122,42,0.9)';
      ctx.beginPath(); ctx.arc(w.x, w.y, w.r * 0.8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,210,62,0.9)';
      ctx.beginPath(); ctx.arc(w.x, w.y, w.r * 0.4, 0, Math.PI * 2); ctx.fill();
    } else if (w.kind === 'leaves') {
      ctx.save();
      ctx.translate(w.x, w.y);
      ctx.rotate(w.spin || 0);
      ctx.fillStyle = 'rgba(140,190,80,0.85)';
      ctx.fillRect(-w.r, -w.r * 0.5, w.r * 2, w.r);
      ctx.restore();
    } else { // sand
      ctx.strokeStyle = 'rgba(255,196,107,0.5)';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(w.x, w.y); ctx.lineTo(w.x - w.r * 8, w.y); ctx.stroke();
    }
  }
}

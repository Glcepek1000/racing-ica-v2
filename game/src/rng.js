// AURORA GP — deterministic RNG (mulberry32 + helpers). Pure logic, no DOM.
// Every race, staging run and test seeds this explicitly so results reproduce.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeRng(seed) {
  const next = mulberry32(seed);
  return {
    next,
    range(min, max) { return min + (max - min) * next(); },
    int(min, max) { return Math.floor(min + (max - min + 1) * next()); },
    pick(arr) { return arr[Math.floor(next() * arr.length)]; },
    chance(p) { return next() < p; },
  };
}

// Stable string hash -> uint32 seed (for per-track / per-car seeds).
export function hashSeed(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function lerp(a, b, t) { return a + (b - a) * t; }
// Ease in/out for segment curves and hills: smoothstep on 0..1.
export function easeInOut(t) { return t * t * (3 - 2 * t); }
export function easeIn(a, b, t) { return a + (b - a) * t * t; }
export function easeOut(a, b, t) { return a + (b - a) * (1 - (1 - t) * (1 - t)); }

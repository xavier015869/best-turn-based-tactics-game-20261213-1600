// Deterministic seeded RNG (mulberry32). Combat rolls, AI tie-breaks and the
// screenshot scenes all draw from one stream, so ?seed= replays identically.

let state = 1;

export function seedRng(seed) {
  state = (seed >>> 0) || 1;
}

export function rand() {
  state |= 0;
  state = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(state ^ (state >>> 15), 1 | state);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export const randRange = (a, b) => a + rand() * (b - a);
export const randInt = (a, b) => Math.floor(randRange(a, b + 1));
export const pick = (arr) => arr[Math.floor(rand() * arr.length)];
export const chance = (pct) => rand() * 100 < pct;

// A separate cosmetic stream for particles/grass sway: visuals must never
// perturb the combat stream (and screenshots stay reproducible).
let vState = 987654321;
export function vrand() {
  vState |= 0;
  vState = (vState + 0x6d2b79f5) | 0;
  let t = Math.imul(vState ^ (vState >>> 15), 1 | vState);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export function seedVisual(seed) {
  vState = (seed * 2654435761) >>> 0 || 7;
}

// Stable per-tile hash for decoration placement (trees, tufts, cracks).
export function tileHash(x, y, salt = 0) {
  let h = (x * 374761393 + y * 668265263 + salt * 2246822519) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

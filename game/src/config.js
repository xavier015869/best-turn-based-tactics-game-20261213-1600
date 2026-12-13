// Ember Banner — global constants, palette and terrain table.
// The whole game is hand-drawn on one 1280x720 canvas; no images, no fonts,
// no libraries and no network. Everything visual is code in render.js/hud.js.

export const W = 1280;
export const H = 720;

// Isometric projection: a tile is a 72x36 diamond, lifted 14px per height step.
export const TILE_W = 80;
export const TILE_H = 40;
export const HEIGHT_PX = 16;
export const ORIGIN_X = 640; // screen position of tile (0,0)'s top corner
export const ORIGIN_Y = 102;

export const PAL = {
  ink: '#1c1426',
  parchment: '#f3e3c2',
  parchmentDim: '#c9b18a',
  gold: '#f0b84a',
  ember: '#ff7a3c',
  emberDeep: '#c63d22',
  hero: '#4ab8e8',
  heroDeep: '#1f6f9e',
  foe: '#e84a5f',
  foeDeep: '#8e2438',
  panel: 'rgba(24,16,34,0.88)',
  panelEdge: 'rgba(240,184,74,0.55)',
  moveTile: 'rgba(74,184,232,0.55)',
  atkTile: 'rgba(232,74,95,0.55)',
  healTile: 'rgba(110,230,160,0.45)',
  good: '#6ee6a0',
  bad: '#ff6b7a',
};

// Terrain keyed by the map characters in maps.js.
// cost: movement points to enter (Infinity = impassable)
// cover: hit-chance penalty for anyone shooting at a unit standing here
// height: elevation steps (high ground: +hit, +damage, longer sight lines)
export const TERRAIN = {
  '.': { name: 'Embergrass', cost: 1, cover: 0, height: 0 },
  ',': { name: 'Meadow', cost: 1, cover: 0, height: 0 },
  p: { name: 'Old Road', cost: 1, cover: 0, height: 0 },
  f: { name: 'Cinderwood', cost: 2, cover: 22, height: 0 },
  r: { name: 'Broken Ruin', cost: 2, cover: 26, height: 0 },
  '^': { name: 'Sky Plateau', cost: 2, cover: 0, height: 1 },
  F: { name: 'High Cinderwood', cost: 2, cover: 22, height: 1 },
  s: { name: 'Dawn Shrine', cost: 1, cover: 0, height: 0, shrine: true },
  B: { name: 'Ember Banner', cost: 1, cover: 0, height: 1, banner: true },
  '#': { name: 'Basalt Rock', cost: Infinity, cover: 0, height: 1 },
  '~': { name: 'Open Sky', cost: Infinity, cover: 0, height: -1 },
};

export const COMBAT = {
  baseHit: 86,
  heightHit: 11, // per elevation step of advantage
  heightDmg: 2,
  critChance: 12,
  critMult: 1.6,
  counterHit: 72,
  counterDmgMult: 0.75,
  shrineHeal: 6,
  burnDmg: 3,
};

export const PHASE_LABEL = { player: 'PLAYER PHASE', enemy: 'ENEMY PHASE' };

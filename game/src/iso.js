// Isometric projection and picking. Tiles are 72x36 diamonds; elevation
// lifts a tile's top face by HEIGHT_PX per step and its sides are drawn as
// cliff faces down to the sky, which sells the floating-isle look.

import { TILE_W, TILE_H, HEIGHT_PX, ORIGIN_X, ORIGIN_Y, TERRAIN } from './config.js';

export const tileChar = (map, x, y) =>
  x < 0 || y < 0 || y >= map.rows.length || x >= map.rows[0].length ? '~' : map.rows[y][x];

export const terrainAt = (map, x, y) => TERRAIN[tileChar(map, x, y)];
export const heightAt = (map, x, y) => terrainAt(map, x, y).height;
export const inBounds = (map, x, y) =>
  x >= 0 && y >= 0 && y < map.rows.length && x < map.rows[0].length;

// Centre of a tile's top face in screen space. fx/fy may be fractional
// (unit animation positions); height is sampled at the rounded tile.
export function iso(map, fx, fy) {
  const h = Math.max(0, heightAt(map, Math.round(fx), Math.round(fy)));
  return {
    x: ORIGIN_X + (fx - fy) * (TILE_W / 2),
    y: ORIGIN_Y + (fx + fy) * (TILE_H / 2) - h * HEIGHT_PX,
  };
}

// The four corners of a tile's top diamond (N, E, S, W).
export function diamond(map, x, y) {
  const c = iso(map, x, y);
  const hw = TILE_W / 2, hh = TILE_H / 2;
  return [
    { x: c.x, y: c.y - hh },
    { x: c.x + hw, y: c.y },
    { x: c.x, y: c.y + hh },
    { x: c.x - hw, y: c.y },
  ];
}

// Inverse projection for mouse picking. Height makes exact inversion
// ambiguous, so test candidate tiles near the flat inverse and keep the one
// whose diamond actually contains the point (front-most wins).
export function pickTile(map, mx, my) {
  const dx = (mx - ORIGIN_X) / (TILE_W / 2);
  const dy = (my - ORIGIN_Y) / (TILE_H / 2);
  const cx = Math.round((dx + dy) / 2);
  const cy = Math.round((dy - dx) / 2);
  let best = null;
  for (let y = cy - 2; y <= cy + 2; y++) {
    for (let x = cx - 2; x <= cx + 2; x++) {
      if (!inBounds(map, x, y)) continue;
      const c = iso(map, x, y);
      const d = Math.abs(mx - c.x) / (TILE_W / 2) + Math.abs(my - c.y) / (TILE_H / 2);
      if (d <= 1 && (!best || x + y > best.x + best.y)) best = { x, y };
    }
  }
  return best;
}

export const manhattan = (ax, ay, bx, by) => Math.abs(ax - bx) + Math.abs(ay - by);

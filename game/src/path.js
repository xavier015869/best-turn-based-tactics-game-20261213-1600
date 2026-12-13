// Movement ranges (Dijkstra over terrain costs) and attack-range queries.
// Enemy-occupied tiles block movement entirely; allies may be passed through
// but not stopped on — the classic tactics rules, and the AI uses the same
// code as the player so its moves are always legal.

import { terrainAt, inBounds, manhattan } from './iso.js';
import { movePoints, alive } from './units.js';

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export function unitAt(units, x, y) {
  return units.find((u) => alive(u) && u.x === x && u.y === y) || null;
}

// Returns a Map "x,y" -> {x, y, cost, prev} for every tile the unit can end
// its move on (including its start tile at cost 0).
export function moveRange(map, units, unit) {
  const budget = movePoints(unit);
  const best = new Map();
  const start = { x: unit.x, y: unit.y, cost: 0, prev: null };
  best.set(unit.x + ',' + unit.y, start);
  const queue = [start];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    for (const [dx, dy] of DIRS) {
      const x = cur.x + dx, y = cur.y + dy;
      if (!inBounds(map, x, y)) continue;
      const t = terrainAt(map, x, y);
      if (!isFinite(t.cost)) continue;
      const occupant = unitAt(units, x, y);
      if (occupant && occupant.side !== unit.side) continue; // enemies block
      const cost = cur.cost + t.cost;
      if (cost > budget) continue;
      const key = x + ',' + y;
      if (best.has(key) && best.get(key).cost <= cost) continue;
      const node = { x, y, cost, prev: cur };
      best.set(key, node);
      queue.push(node);
    }
  }
  // Cannot stop on an ally.
  for (const [key, node] of best) {
    const occ = unitAt(units, node.x, node.y);
    if (occ && occ !== unit) best.delete(key);
  }
  return best;
}

// Reconstruct the tile-by-tile path to a moveRange node (for animation).
export function pathTo(node) {
  const path = [];
  for (let n = node; n; n = n.prev) path.unshift({ x: n.x, y: n.y });
  return path;
}

// All tiles within a [min,max] Manhattan range band of a point.
export function tilesInBand(map, cx, cy, min, max) {
  const out = [];
  for (let y = cy - max; y <= cy + max; y++) {
    for (let x = cx - max; x <= cx + max; x++) {
      if (!inBounds(map, x, y)) continue;
      const d = manhattan(cx, cy, x, y);
      if (d >= min && d <= max) out.push({ x, y });
    }
  }
  return out;
}

export const inBand = (ax, ay, bx, by, band) => {
  const d = manhattan(ax, ay, bx, by);
  return d >= band[0] && d <= band[1];
};

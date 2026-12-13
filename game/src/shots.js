// Deterministic screenshot scenes (?shot=cover|battle|ability|victory&seed=1).
// Each stages a real game state — same units, same renderer, same HUD — and
// freezes time on the best frame, so the four hand-in screenshots show the
// game exactly as it plays: title over the throne isle, a mid-battle
// decision with ranges and forecast, a meteor strike, and campaign victory.

import { startMap, selectUnit, log } from './engine.js';
import { moveRange } from './path.js';
import { iso } from './iso.js';
import { burst, ring, floater, projectile } from './fx.js';
import { seedVisual } from './rng.js';

function place(S, name, x, y, hp) {
  const u = S.units.find((v) => v.name === name);
  if (!u) return null;
  u.x = x; u.y = y; u.px = x; u.py = y;
  if (hp !== undefined) u.hp = hp;
  return u;
}

export function setupShot(S, shot) {
  seedVisual(1234);
  S.frozen = true;
  S.time = 2.35;
  S.banner = null;

  if (shot === 'cover') {
    startMap(S, 2);
    S.screen = 'title';
    S.banner = null;
    place(S, 'Bram', 5, 5);
    place(S, 'Sera', 3, 6);
    place(S, 'Ilia', 8, 6);
    place(S, 'Noor', 6, 7);
    place(S, 'Vesskar', 6, 2);
    place(S, 'Throne Guard', 4, 3);
    const guards = S.units.filter((u) => u.name === 'Throne Guard');
    if (guards[1]) { guards[1].x = 8; guards[1].y = 3; guards[1].px = 8; guards[1].py = 3; }
    S.selected = null;
    S.log = [];
  } else if (shot === 'battle') {
    startMap(S, 0);
    S.screen = 'battle';
    S.turn = 3;
    S.banner = null;
    place(S, 'Bram', 5, 4, 29);
    const sera = place(S, 'Sera', 4, 2, 24); // on the plateau: high ground
    place(S, 'Ilia', 3, 5, 18);
    place(S, 'Noor', 2, 6, 27);
    place(S, 'Gloam Hexer', 7, 2, 14); // exactly range 3 from Sera
    const brutes = S.units.filter((u) => u.name === 'Raider Brute');
    brutes[0].x = 8; brutes[0].y = 4; brutes[0].px = 8; brutes[0].py = 4; brutes[0].hp = 21;
    brutes[1].x = 9; brutes[1].y = 6; brutes[1].px = 9; brutes[1].py = 6;
    const runners = S.units.filter((u) => u.name === 'Ash Runner');
    runners[0].x = 7; runners[0].y = 7; runners[0].px = 7; runners[0].py = 7; runners[0].hp = 12;
    runners[1].x = 10; runners[1].y = 3; runners[1].px = 10; runners[1].py = 3;
    selectUnit(S, sera);
    S.moveTiles = moveRange(S.map, S.units, sera);
    S.hover = { x: 7, y: 2 }; // forecast panel for the hexer
    S.cursor = { x: 7, y: 2 };
    S.log = [];
    log(S, 'Bram hits Raider Brute for 8.', 'good');
    log(S, 'Ilia calls down a Cinder Meteor!', 'good');
    log(S, 'Gloam Hexer frosts Bram.', 'bad');
    log(S, 'Rout the Ashen raiders.', 'objective');
  } else if (shot === 'ability') {
    startMap(S, 2);
    S.screen = 'battle';
    S.turn = 6;
    S.banner = null;
    place(S, 'Bram', 5, 4, 24);
    place(S, 'Sera', 3, 6, 19);
    const ilia = place(S, 'Ilia', 7, 5, 22);
    place(S, 'Noor', 6, 7, 21);
    const boss = place(S, 'Vesskar', 6, 2, 31);
    const guards = S.units.filter((u) => u.name === 'Throne Guard');
    guards[0].x = 5; guards[0].y = 2; guards[0].px = 5; guards[0].py = 2; guards[0].hp = 18;
    guards[1].x = 7; guards[1].y = 2; guards[1].px = 7; guards[1].py = 2; guards[1].hp = 26;
    place(S, 'Gloam Hexer', 6, 1, 9);
    const runners = S.units.filter((u) => u.name === 'Ash Runner');
    runners[0].x = 2; runners[0].y = 5; runners[0].px = 2; runners[0].py = 5;
    runners[1].x = 10; runners[1].y = 5; runners[1].px = 10; runners[1].py = 5;
    selectUnit(S, ilia);
    ilia.moved = true;
    S.moveTiles = null;
    S.mode = 'target-ability';
    S.targetTiles = [
      { x: 6, y: 2 }, { x: 5, y: 2 }, { x: 7, y: 2 }, { x: 6, y: 1 }, { x: 6, y: 3 },
    ];
    S.hover = { x: 6, y: 2 };
    S.cursor = { x: 6, y: 2 };
    // Freeze the meteor at impact: fireball, blast particles, damage numbers.
    const c = iso(S.map, 6, 2);
    projectile(S.fx, { x: c.x + 120, y: c.y - 210 }, { x: c.x, y: c.y - 8 }, 'meteor', null);
    S.fx.projectiles[0].t = 0.62;
    burst(S.fx, c.x, c.y - 16, {
      n: 64, colors: ['#fff6d8', '#ffb84a', '#ff7a3c', '#c63d22'],
      speed: 250, life: 1.0, size: 4.6, up: -120,
    });
    burst(S.fx, c.x - 40, c.y - 10, { n: 26, colors: ['#ffb84a', '#ff7a3c'], speed: 170, up: -90 });
    burst(S.fx, c.x + 44, c.y - 12, { n: 26, colors: ['#fff0c8', '#ff9a4a'], speed: 170, up: -90 });
    ring(S.fx, c.x, c.y, '#ffb84a', 118);
    S.fx.flashes[0].r = 92;
    floater(S.fx, c.x, c.y - 96, '11', '#ffb84a', true);
    floater(S.fx, c.x - 72, c.y - 78, '11 BURNING', '#ff9a4a');
    floater(S.fx, c.x + 76, c.y - 80, '11', '#ffb84a', true);
    boss.flash = 0.85;
    S.log = [];
    log(S, 'Ilia calls down a Cinder Meteor!', 'good');
    log(S, 'Vesskar is burning.', 'good');
    log(S, 'Defeat Vesskar, the Ash Tyrant.', 'objective');
  } else if (shot === 'victory') {
    startMap(S, 2);
    S.screen = 'campaign';
    S.banner = null;
    S.turn = 7;
    S.stars = 3;
    S.campaign = { stars: [3, 2, 3], turns: 21, kills: 17 };
    S.stats = { kills: 6, heroesLost: 0, damageDealt: 148, heals: 42 };
    place(S, 'Bram', 5, 4, 26);
    place(S, 'Sera', 3, 6, 24);
    place(S, 'Ilia', 8, 6, 17);
    place(S, 'Noor', 6, 7, 27);
    for (const u of S.units) {
      if (u.side === 'foe') { u.dead = true; u.deathT = 1; u.hp = 0; }
    }
    S.selected = null;
    S.log = [];
  }
}

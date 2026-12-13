// Battle engine: turns, movement, combat maths, abilities, status effects,
// win/lose checks and the enemy AI. Presentation is queued as timed steps
// so attacks animate in sequence while the rules resolve deterministically.

import { COMBAT } from './config.js';
import { MAPS } from './maps.js';
import { makeUnit, clsOf, alive } from './units.js';
import { terrainAt, heightAt, manhattan } from './iso.js';
import { moveRange, pathTo, unitAt, inBand } from './path.js';
import { chance, rand } from './rng.js';
import { burst, ring, floater, projectile } from './fx.js';
import { sfx } from './audio.js';
import { iso } from './iso.js';

export function log(S, text, kind = '') {
  S.log.unshift({ text, kind });
  S.log = S.log.slice(0, 40);
}

export function startMap(S, idx) {
  const def = MAPS[idx];
  S.mapIdx = idx;
  S.map = def;
  S.units = [
    ...def.heroes.map(([c, n, x, y]) => makeUnit(c, n, x, y)),
    ...def.foes.map(([c, n, x, y]) => makeUnit(c, n, x, y)),
  ];
  S.turn = 1;
  S.phase = 'player';
  S.selected = null;
  S.mode = 'idle';
  S.moveTiles = null;
  S.preMove = null;
  S.queue = [];
  S.result = null;
  S.log = [];
  S.stats = { kills: 0, heroesLost: 0, damageDealt: 0, heals: 0 };
  S.cursor = { x: def.heroes[0][2], y: def.heroes[0][3] };
  log(S, def.objective, 'objective');
  showBanner(S, 'PLAYER PHASE', 'Turn 1 — ' + def.title);
}

export function showBanner(S, text, sub = '') {
  S.banner = { text, sub, t: 0, dur: 1.6 };
}

export const heroes = (S) => S.units.filter((u) => u.side === 'hero');
export const foes = (S) => S.units.filter((u) => u.side === 'foe');
export const busy = (S) => S.queue.length > 0;

// ---- animation queue -------------------------------------------------------
function step(S, dur, update, done) {
  S.queue.push({ t: 0, dur, update, done });
}
export function wait(S, dur, done) {
  step(S, dur, null, done);
}

export function updateEngine(S, dt) {
  if (S.banner) {
    S.banner.t += dt;
    if (S.banner.t > S.banner.dur) S.banner = null;
  }
  for (const u of S.units || []) {
    u.flash = Math.max(0, u.flash - dt * 3.2);
    u.lunge = Math.max(0, u.lunge - dt * 4.5);
    if (u.dead) u.deathT = Math.min(1, u.deathT + dt * 1.8);
  }
  const cur = S.queue && S.queue[0];
  if (!cur) return;
  cur.t += dt;
  const k = Math.min(1, cur.t / cur.dur);
  if (cur.update) cur.update(k);
  if (k >= 1) {
    S.queue.shift();
    if (cur.done) cur.done();
  }
}

// ---- combat maths ----------------------------------------------------------
export function forecast(S, att, def, abilityId = null) {
  const a = clsOf(att), d = clsOf(def);
  const hDiff = heightAt(S.map, att.x, att.y) - heightAt(S.map, def.x, def.y);
  let cover = terrainAt(S.map, def.x, def.y).cover;
  let atk = a.atk;
  if (abilityId === 'bash') atk += 4;
  if (abilityId === 'pierce') cover = 0;
  const defVal = abilityId === 'pierce' ? Math.floor(d.def / 2) : d.def + (def.guarding ? 3 : 0);
  const hit = Math.max(35, Math.min(100, COMBAT.baseHit + hDiff * COMBAT.heightHit - cover));
  const dmg = Math.max(1, atk - defVal + Math.max(0, hDiff) * COMBAT.heightDmg);
  const counter = alive(def) && inBand(def.x, def.y, att.x, att.y, d.range)
    ? {
        hit: Math.max(30, Math.min(100, COMBAT.counterHit - hDiff * COMBAT.heightHit -
          terrainAt(S.map, att.x, att.y).cover)),
        dmg: Math.max(1, Math.round((d.atk - a.def) * COMBAT.counterDmgMult)),
      }
    : null;
  return { hit, dmg, crit: COMBAT.critChance, counter, cover, hDiff };
}

function applyDamage(S, target, raw, source) {
  let dmg = raw;
  if (target.shieldPts > 0) {
    const absorbed = Math.min(target.shieldPts, dmg);
    target.shieldPts -= absorbed;
    dmg -= absorbed;
  }
  target.hp = Math.max(0, target.hp - dmg);
  target.flash = 1;
  if (source && source.side === 'hero') S.stats.damageDealt += raw;
  if (target.hp <= 0 && !target.dead) {
    target.dead = true;
    target.deathT = 0;
    const p = iso(S.map, target.px, target.py);
    burst(S.fx, p.x, p.y - 26, {
      n: 26, colors: ['#fff0c8', '#f0b84a', clsOf(target).color], speed: 150, life: 0.9,
    });
    ring(S.fx, p.x, p.y, target.side === 'hero' ? '#4ab8e8' : '#e84a5f', 70);
    sfx.death();
    log(S, `${target.name} has fallen.`, target.side === 'hero' ? 'bad' : 'good');
    if (target.side === 'foe') S.stats.kills++;
    else S.stats.heroesLost++;
  }
  return dmg;
}

function strike(S, att, def, abilityId, done) {
  const f = forecast(S, att, def, abilityId);
  const p = iso(S.map, def.px, def.py);
  if (!chance(f.hit)) {
    floater(S.fx, p.x, p.y - 58, 'MISS', '#c9b18a');
    sfx.miss();
    log(S, `${att.name} misses ${def.name} (${f.hit}%).`);
    wait(S, 0.32, done);
    return;
  }
  const crit = chance(f.crit);
  const dmg = crit ? Math.round(f.dmg * COMBAT.critMult) : f.dmg;
  applyDamage(S, def, dmg, att);
  floater(S.fx, p.x, p.y - 60, crit ? `${dmg} CRIT!` : `${dmg}`, crit ? '#ffb84a' : '#fff0c8', crit);
  burst(S.fx, p.x, p.y - 30, {
    n: crit ? 24 : 13, colors: ['#ffd88a', '#ff7a3c', '#e84a5f'], speed: crit ? 190 : 130,
  });
  if (crit) { sfx.crit(); S.fx.shake = Math.max(S.fx.shake, 5); } else sfx.hit();
  log(S, `${att.name} hits ${def.name} for ${dmg}${crit ? ' (crit)' : ''}.`,
    att.side === 'hero' ? 'good' : 'bad');
  if (abilityId === 'bash' && alive(def)) knockback(S, att, def);
  if (abilityId === 'frost' && alive(def)) {
    def.frost = 1;
    floater(S.fx, p.x, p.y - 84, 'FROST −2 MOV', '#a8e0f0');
    burst(S.fx, p.x, p.y - 30, { n: 16, colors: ['#d8f4ff', '#a8e0f0', '#6ab8d8'], speed: 90, gravity: 60 });
    sfx.frost();
  }
  wait(S, 0.42, done);
}

function knockback(S, att, def) {
  const dx = Math.sign(def.x - att.x), dy = Math.sign(def.y - att.y);
  const nx = def.x + dx, ny = def.y + dy;
  const t = terrainAt(S.map, nx, ny);
  if (isFinite(t.cost) && !unitAt(S.units, nx, ny)) {
    def.x = nx; def.y = ny;
    step(S, 0.22, (k) => {
      def.px += (nx - def.px) * Math.min(1, k * 2.4);
      def.py += (ny - def.py) * Math.min(1, k * 2.4);
    }, () => { def.px = nx; def.py = ny; });
    log(S, `${def.name} is shoved back!`);
  }
}

// Full attack presentation: lunge or projectile, strike, possible counter.
export function queueAttack(S, att, def, abilityId, after) {
  att.face = def.x >= att.x ? 1 : -1;
  const ranged = manhattan(att.x, att.y, def.x, def.y) > 1;
  const from = iso(S.map, att.px, att.py);
  const to = iso(S.map, def.px, def.py);
  const impact = () => {
    strike(S, att, def, abilityId, () => {
      const f = forecast(S, att, def);
      if (alive(def) && alive(att) && f.counter && abilityId !== 'pierce') {
        def.face = att.x >= def.x ? 1 : -1;
        def.lunge = 1;
        def.lungeDir = [Math.sign(att.x - def.x), Math.sign(att.y - def.y)];
        sfx.swing();
        wait(S, 0.24, () => {
          const p = iso(S.map, att.px, att.py);
          if (chance(f.counter.hit)) {
            applyDamage(S, att, f.counter.dmg, def);
            floater(S.fx, p.x, p.y - 60, `${f.counter.dmg}`, '#ffb0b8');
            burst(S.fx, p.x, p.y - 30, { n: 10, colors: ['#ffd88a', '#e84a5f'] });
            sfx.hit();
            log(S, `${def.name} counters for ${f.counter.dmg}.`);
          } else {
            floater(S.fx, p.x, p.y - 58, 'MISS', '#c9b18a');
            sfx.miss();
          }
          wait(S, 0.36, after);
        });
      } else if (after) after();
    });
  };
  if (ranged) {
    const kind = att.cls === 'ranger' ? 'arrow' : att.cls === 'hexer' ? 'frost' : 'bolt';
    if (kind === 'arrow') sfx.bow(); else sfx.magic();
    projectile(S.fx, { x: from.x, y: from.y - 44 }, { x: to.x, y: to.y - 34 }, kind, null);
    wait(S, 0.36, impact);
  } else {
    att.lunge = 1;
    att.lungeDir = [Math.sign(def.x - att.x), Math.sign(def.y - att.y)];
    sfx.swing();
    wait(S, 0.22, impact);
  }
}

// ---- abilities -------------------------------------------------------------
export function queueAbility(S, unit, target, after) {
  const ab = clsOf(unit).ability;
  unit.cooldown = ab.cooldown;
  unit.face = target.x >= unit.x ? 1 : -1;
  if (ab.id === 'meteor') {
    const to = iso(S.map, target.x, target.y);
    sfx.meteor();
    projectile(S.fx, { x: to.x + 190, y: to.y - 330 }, { x: to.x, y: to.y - 8 }, 'meteor', null);
    wait(S, 0.58, () => {
      S.fx.shake = Math.max(S.fx.shake, 9);
      burst(S.fx, to.x, to.y - 10, {
        n: 52, colors: ['#fff6d8', '#ffb84a', '#ff7a3c', '#c63d22'],
        speed: 260, life: 1.0, size: 4.4, up: -130,
      });
      ring(S.fx, to.x, to.y, '#ffb84a', 130);
      const tiles = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]];
      for (const [dx, dy] of tiles) {
        const victim = unitAt(S.units, target.x + dx, target.y + dy);
        if (victim && victim.side !== unit.side) {
          applyDamage(S, victim, 11, unit);
          const p = iso(S.map, victim.px, victim.py);
          floater(S.fx, p.x, p.y - 62, '11', '#ffb84a', true);
          if (alive(victim)) {
            victim.burn = 2;
            floater(S.fx, p.x, p.y - 88, 'BURNING', '#ff9a4a');
          }
        }
      }
      log(S, `${unit.name} calls down a Cinder Meteor!`, 'good');
      wait(S, 0.55, after);
    });
  } else if (ab.id === 'mend') {
    const p = iso(S.map, target.px, target.py);
    sfx.heal();
    burst(S.fx, p.x, p.y - 20, {
      n: 26, colors: ['#d8ffd8', '#6ee6a0', '#fff0c8'], speed: 60, gravity: -90, up: -70, life: 1.0,
    });
    ring(S.fx, p.x, p.y, '#6ee6a0', 64);
    const healed = Math.min(14, target.maxHp - target.hp);
    target.hp += healed;
    target.shieldPts = Math.max(target.shieldPts, 6);
    S.stats.heals += healed;
    floater(S.fx, p.x, p.y - 64, `+${healed} ✚ WARD`, '#6ee6a0', true);
    log(S, `${unit.name} mends ${target.name} (+${healed}, warded).`, 'good');
    wait(S, 0.55, after);
  } else if (ab.id === 'slam') {
    sfx.meteor();
    S.fx.shake = Math.max(S.fx.shake, 8);
    const c = iso(S.map, unit.px, unit.py);
    burst(S.fx, c.x, c.y - 6, { n: 44, colors: ['#ffb84a', '#c63d22', '#8a5a3c'], speed: 240, up: -110 });
    ring(S.fx, c.x, c.y, '#ff7a3c', 120);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const victim = unitAt(S.units, unit.x + dx, unit.y + dy);
      if (victim && victim.side !== unit.side) {
        applyDamage(S, victim, 8, unit);
        const p = iso(S.map, victim.px, victim.py);
        floater(S.fx, p.x, p.y - 62, '8', '#ffb0b8', true);
      }
    }
    log(S, `${unit.name} slams the isle itself!`, 'bad');
    wait(S, 0.6, after);
  } else {
    // bash / pierce / frost are strikes with modifiers
    queueAttack(S, unit, target, ab.id, after);
  }
}

// ---- movement --------------------------------------------------------------
export function queueMove(S, unit, node, after) {
  const path = pathTo(node);
  unit.x = node.x;
  unit.y = node.y;
  unit.moved = true;
  if (path.length <= 1) { if (after) after(); return; }
  let seg = 0;
  const segDur = 0.15;
  const advance = () => {
    if (seg >= path.length - 1) {
      unit.px = unit.x; unit.py = unit.y;
      if (after) after();
      return;
    }
    const a = path[seg], b = path[seg + 1];
    unit.face = b.x > a.x || b.y < a.y ? 1 : -1;
    sfx.step();
    step(S, segDur, (k) => {
      unit.px = a.x + (b.x - a.x) * k;
      unit.py = a.y + (b.y - a.y) * k - Math.sin(k * Math.PI) * 0.12;
    }, () => { seg++; advance(); });
  };
  advance();
}

export function finishUnit(S, unit) {
  unit.acted = true;
  unit.moved = true;
  if (S.selected === unit) deselect(S);
  checkEnd(S);
}

export function deselect(S) {
  S.selected = null;
  S.mode = 'idle';
  S.moveTiles = null;
  S.preMove = null;
}

export function selectUnit(S, unit) {
  S.selected = unit;
  S.mode = 'idle';
  S.preMove = null;
  S.moveTiles = unit.moved ? null : moveRange(S.map, S.units, unit);
  S.cursor = { x: unit.x, y: unit.y };
  sfx.select();
}

// ---- phases ----------------------------------------------------------------
function phaseStart(S, side) {
  for (const u of S.units.filter((v) => v.side === side && alive(v))) {
    u.guarding = false;
    if (u.cooldown > 0) u.cooldown--;
    if (u.burn > 0) {
      u.burn--;
      applyDamage(S, u, COMBAT.burnDmg, null);
      const p = iso(S.map, u.px, u.py);
      floater(S.fx, p.x, p.y - 62, `−${COMBAT.burnDmg} burn`, '#ff9a4a');
      burst(S.fx, p.x, p.y - 26, { n: 12, colors: ['#ffb84a', '#ff7a3c'], gravity: -60, up: -50 });
      log(S, `${u.name} burns for ${COMBAT.burnDmg}.`, 'bad');
    }
    if (terrainAt(S.map, u.x, u.y).shrine && alive(u) && u.hp < u.maxHp) {
      const healed = Math.min(COMBAT.shrineHeal, u.maxHp - u.hp);
      u.hp += healed;
      const p = iso(S.map, u.px, u.py);
      floater(S.fx, p.x, p.y - 62, `+${healed} shrine`, '#6ee6a0');
    }
  }
}

export function endPlayerPhase(S) {
  deselect(S);
  for (const u of heroes(S)) u.frost = 0;
  S.phase = 'enemy';
  showBanner(S, 'ENEMY PHASE', 'The Ashen Court moves…');
  sfx.banner(false);
  wait(S, 1.0, () => {
    phaseStart(S, 'foe');
    const order = foes(S).filter(alive).sort((a, b) => clsOf(b).init - clsOf(a).init);
    runEnemy(S, order, 0);
  });
}

function beginPlayerPhase(S) {
  S.turn++;
  S.phase = 'player';
  for (const u of foes(S)) u.frost = 0;
  for (const u of heroes(S)) { u.moved = false; u.acted = false; }
  phaseStart(S, 'hero');
  showBanner(S, 'PLAYER PHASE', 'Turn ' + S.turn);
  sfx.banner(true);
  if (!checkEnd(S)) {
    const first = heroes(S).find(alive);
    if (first) selectUnit(S, first);
  }
}

// ---- enemy AI --------------------------------------------------------------
// Scores every (destination, target) pair by expected damage, kill value and
// the safety of the destination (cover/height), then takes the best. With no
// attack available it advances on the nearest hero, preferring cover.
function planEnemy(S, unit) {
  const range = moveRange(S.map, S.units, unit);
  const targets = heroes(S).filter(alive);
  const ab = clsOf(unit).ability;
  let best = null;
  for (const node of range.values()) {
    const t = terrainAt(S.map, node.x, node.y);
    const safety = t.cover * 0.14 + t.height * 2.2;
    const ghost = { ...unit, x: node.x, y: node.y };
    for (const target of targets) {
      const bands = [clsOf(unit).range];
      if (ab && unit.cooldown === 0) bands.push(ab.range);
      for (let bi = 0; bi < bands.length; bi++) {
        if (!inBand(node.x, node.y, target.x, target.y, bands[bi])) continue;
        const f = forecast(S, ghost, target, bi === 1 ? ab.id : null);
        let score = (f.dmg * f.hit) / 100 + safety + rand() * 1.5;
        if (f.dmg >= target.hp + target.shieldPts) score += 34; // secure the kill
        score += (target.maxHp - target.hp) * 0.22; // focus the wounded
        if (target.cls === 'arcanist' || target.cls === 'warden') score += 4;
        if (bi === 1 && ab.id === 'frost' && target.frost > 0) score -= 6;
        if (!best || score > best.score) {
          best = { node, target, ability: bi === 1, score };
        }
      }
    }
    if (ab && ab.id === 'slam' && unit.cooldown === 0) {
      const adj = targets.filter((tg) => manhattan(node.x, node.y, tg.x, tg.y) === 1).length;
      if (adj >= 2) {
        const score = adj * 11 + safety;
        if (!best || score > best.score) best = { node, target: unit, ability: true, score };
      }
    }
  }
  if (best) return best;
  // No attack: advance toward the nearest hero, favouring safe ground.
  let bestNode = null, bestScore = -Infinity;
  for (const node of range.values()) {
    const d = Math.min(...targets.map((tg) => manhattan(node.x, node.y, tg.x, tg.y)));
    const t = terrainAt(S.map, node.x, node.y);
    const score = -d * 3 + t.cover * 0.12 + t.height * 2 + rand();
    if (score > bestScore) { bestScore = score; bestNode = node; }
  }
  return { node: bestNode, target: null, ability: false };
}

function runEnemy(S, order, i) {
  if (checkEnd(S)) return;
  if (i >= order.length) {
    wait(S, 0.5, () => beginPlayerPhase(S));
    return;
  }
  const unit = order[i];
  if (!alive(unit)) { runEnemy(S, order, i + 1); return; }
  S.cursor = { x: unit.x, y: unit.y };
  const plan = planEnemy(S, unit);
  const act = () => {
    if (!alive(unit) || checkEnd(S)) { runEnemy(S, order, i + 1); return; }
    if (plan.target && alive(plan.target)) {
      const done = () => { unit.acted = true; wait(S, 0.28, () => runEnemy(S, order, i + 1)); };
      if (plan.ability) queueAbility(S, unit, plan.target, done);
      else queueAttack(S, unit, plan.target, null, done);
    } else {
      unit.guarding = terrainAt(S.map, unit.x, unit.y).cover > 0;
      unit.acted = true;
      wait(S, 0.22, () => runEnemy(S, order, i + 1));
    }
  };
  if (plan.node && (plan.node.x !== unit.x || plan.node.y !== unit.y)) {
    queueMove(S, unit, plan.node, () => wait(S, 0.16, act));
  } else act();
}

// ---- win / lose ------------------------------------------------------------
export function checkEnd(S) {
  if (S.result) return true;
  const heroesAlive = heroes(S).some(alive);
  const foesAlive = foes(S).some(alive);
  const boss = foes(S).find((u) => u.cls === 'boss');
  let result = null;
  if (!heroesAlive) result = 'defeat';
  else if (S.map.kind === 'boss' && boss && !alive(boss)) result = 'victory';
  else if (S.map.kind !== 'seize' && !foesAlive) result = 'victory';
  else if (S.map.kind === 'seize' && !foesAlive) result = 'victory';
  if (!result) return false;
  settle(S, result);
  return true;
}

export function seizeBanner(S, unit) {
  log(S, `${unit.name} raises the Ember Banner!`, 'good');
  const p = iso(S.map, unit.px, unit.py);
  burst(S.fx, p.x, p.y - 50, { n: 44, colors: ['#fff0c8', '#f0b84a', '#ff7a3c'], speed: 190, up: -120 });
  ring(S.fx, p.x, p.y, '#f0b84a', 120);
  settle(S, 'victory');
}

function settle(S, result) {
  S.result = result;
  const par = [8, 9, 10][S.mapIdx];
  S.stars = result === 'victory'
    ? 1 + (S.stats.heroesLost === 0 ? 1 : 0) + (S.turn <= par ? 1 : 0)
    : 0;
  if (result === 'victory') sfx.victory(); else sfx.defeat();
  wait(S, 1.5, () => {
    S.screen = result === 'victory'
      ? (S.mapIdx >= MAPS.length - 1 ? 'campaign' : 'victory')
      : 'defeat';
    if (result === 'victory') {
      S.campaign.stars[S.mapIdx] = Math.max(S.campaign.stars[S.mapIdx] || 0, S.stars);
      S.campaign.turns += S.turn;
      S.campaign.kills += S.stats.kills;
    }
  });
}

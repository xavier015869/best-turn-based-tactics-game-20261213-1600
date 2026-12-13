// Ember Banner — entry point. Owns the game state, input (mouse + keyboard),
// screen flow and the render loop. Rules live in engine.js, drawing in
// render.js/hud.js; this file only wires them together.

import { W, H } from './config.js';
import { MAPS } from './maps.js';
import { clsOf, alive } from './units.js';
import { pickTile, terrainAt, manhattan } from './iso.js';
import { moveRange, unitAt, tilesInBand, inBand } from './path.js';
import {
  startMap, selectUnit, deselect, queueMove, queueAttack, queueAbility,
  finishUnit, endPlayerPhase, seizeBanner, updateEngine, heroes, log, busy,
} from './engine.js';
import { makeFx, updateFx } from './fx.js';
import { drawSky, drawBoard } from './render.js';
import {
  drawHud, drawTitle, drawBriefing, drawEndScreen, drawHelp, drawPause,
} from './hud.js';
import { initAudio, toggleMute, sfx } from './audio.js';
import { seedRng, seedVisual } from './rng.js';
import { setupShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = W;
canvas.height = H;
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || (Date.now() % 100000);
seedRng(seed);
seedVisual(seed);

const S = {
  screen: 'title', // title | briefing | battle | victory | defeat | campaign
  mapIdx: 0, map: MAPS[2], units: [], turn: 1, phase: 'player',
  selected: null, mode: 'idle', moveTiles: null, targetTiles: null,
  preMove: null, pathPreview: null,
  hover: null, cursor: { x: 5, y: 5 }, mouse: { x: -99, y: -99 },
  buttons: [], log: [], queue: [], banner: null, result: null, stars: 0,
  stats: { kills: 0, heroesLost: 0, damageDealt: 0, heals: 0 },
  campaign: { stars: [], turns: 0, kills: 0 },
  fx: makeFx(), time: 0, help: false, paused: false, frozen: false,
};

// Title backdrop: the throne isle with both armies in place.
startMap(S, 2);
S.screen = 'title';
S.banner = null;
S.selected = null;
S.log = [];

const shot = params.get('shot');
if (shot) setupShot(S, shot);

function setStatus(msg) { if (statusEl) statusEl.textContent = msg; }

function newCampaign() {
  S.campaign = { stars: [], turns: 0, kills: 0 };
  startMap(S, 0);
  S.screen = 'briefing';
  S.banner = null;
}

function toTitle() {
  startMap(S, 2);
  S.screen = 'title';
  S.banner = null;
  S.selected = null;
  S.log = [];
  S.paused = false;
  S.help = false;
}

function beginBattle() {
  S.screen = 'battle';
  S.banner = { text: 'PLAYER PHASE', sub: 'Turn 1 — ' + S.map.title, t: 0, dur: 1.6 };
  sfx.banner(true);
  const first = heroes(S).find(alive);
  if (first) selectUnit(S, first);
  setStatus(S.map.objective);
}

function autoSelectNext() {
  if (S.screen !== 'battle' || S.phase !== 'player' || S.result) return;
  const next = heroes(S).find((u) => alive(u) && !u.acted);
  if (next) selectUnit(S, next);
  else deselect(S);
}

function afterAction(unit) {
  finishUnit(S, unit);
  autoSelectNext();
}

// Tiles to highlight for the current targeting mode.
function refreshTargetTiles() {
  const u = S.selected;
  if (!u || S.mode === 'idle') { S.targetTiles = null; return; }
  if (S.mode === 'target-attack') {
    S.targetTiles = tilesInBand(S.map, u.x, u.y, clsOf(u).range[0], clsOf(u).range[1])
      .filter((t) => terrainAt(S.map, t.x, t.y).cost !== Infinity || unitAt(S.units, t.x, t.y));
  } else if (S.mode === 'target-ability') {
    const ab = clsOf(u).ability;
    if (ab.id === 'meteor' && S.hover && inBand(u.x, u.y, S.hover.x, S.hover.y, ab.range)) {
      // Preview the plus-shaped blast on the hovered tile.
      S.targetTiles = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]
        .map(([dx, dy]) => ({ x: S.hover.x + dx, y: S.hover.y + dy }));
    } else {
      S.targetTiles = tilesInBand(S.map, u.x, u.y, ab.range[0], ab.range[1]);
    }
  }
}

function enterTargetMode(mode) {
  S.mode = mode;
  refreshTargetTiles();
  sfx.ui();
}

function clickTile(tx, ty) {
  if (S.screen !== 'battle' || S.phase !== 'player' || busy(S) || S.result || S.paused) return;
  const clicked = unitAt(S.units, tx, ty);
  const u = S.selected;

  if (S.mode === 'target-attack' && u) {
    if (clicked && clicked.side === 'foe' && inBand(u.x, u.y, tx, ty, clsOf(u).range)) {
      S.mode = 'idle'; S.targetTiles = null;
      queueAttack(S, u, clicked, null, () => afterAction(u));
    } else { S.mode = 'idle'; S.targetTiles = null; sfx.ui(); }
    return;
  }
  if (S.mode === 'target-ability' && u) {
    const ab = clsOf(u).ability;
    const valid =
      (ab.id === 'meteor' && inBand(u.x, u.y, tx, ty, ab.range)) ||
      (ab.id === 'mend' && clicked && clicked.side === 'hero' && inBand(u.x, u.y, tx, ty, ab.range)) ||
      ((ab.id === 'bash' || ab.id === 'pierce') && clicked && clicked.side === 'foe' &&
        inBand(u.x, u.y, tx, ty, ab.range));
    if (valid) {
      S.mode = 'idle'; S.targetTiles = null;
      const target = ab.id === 'meteor' ? { x: tx, y: ty } : clicked;
      queueAbility(S, u, target, () => afterAction(u));
    } else { S.mode = 'idle'; S.targetTiles = null; sfx.error(); }
    return;
  }

  // Idle mode.
  if (clicked && clicked.side === 'hero' && !clicked.acted) {
    selectUnit(S, clicked);
    return;
  }
  if (!u || u.acted) return;
  if (clicked && clicked.side === 'foe' && inBand(u.x, u.y, tx, ty, clsOf(u).range)) {
    queueAttack(S, u, clicked, null, () => afterAction(u));
    return;
  }
  if (!u.moved && S.moveTiles) {
    const node = S.moveTiles.get(tx + ',' + ty);
    if (node && (tx !== u.x || ty !== u.y)) {
      S.preMove = { x: u.x, y: u.y };
      S.pathPreview = null;
      queueMove(S, u, node, () => {
        S.moveTiles = null;
        log(S, `${u.name} moves to ${tx + 1},${ty + 1}.`);
        const foesInRange = S.units.some((v) => alive(v) && v.side === 'foe' &&
          inBand(u.x, u.y, v.x, v.y, clsOf(u).range));
        setStatus(foesInRange ? 'Enemy in range — click to attack.' : 'Choose an action.');
      });
      return;
    }
  }
  if (clicked === u) { /* keep selected */ return; }
  sfx.error();
}

function dispatch(id) {
  initAudio();
  const u = S.selected;
  switch (id) {
    case 'start': case 'again': newCampaign(); sfx.ui(); break;
    case 'begin': beginBattle(); break;
    case 'continue':
      startMap(S, S.mapIdx + 1);
      S.screen = 'briefing';
      S.banner = null;
      sfx.ui();
      break;
    case 'retry':
      startMap(S, S.mapIdx);
      S.screen = 'briefing';
      S.banner = null;
      sfx.ui();
      break;
    case 'title': toTitle(); sfx.ui(); break;
    case 'help': S.help = true; sfx.ui(); break;
    case 'closehelp': S.help = false; sfx.ui(); break;
    case 'mute': toggleMute(); sfx.ui(); break;
    case 'pause': if (S.screen === 'battle') S.paused = true; break;
    case 'resume': S.paused = false; sfx.ui(); break;
    case 'restart':
      S.paused = false;
      startMap(S, S.mapIdx);
      S.screen = 'briefing';
      S.banner = null;
      break;
    case 'attack': if (u) enterTargetMode('target-attack'); break;
    case 'ability': if (u && clsOf(u).ability && u.cooldown === 0) enterTargetMode('target-ability'); break;
    case 'guard':
      if (u) {
        u.guarding = true;
        log(S, `${u.name} guards (+3 DEF).`);
        sfx.ui();
        afterAction(u);
      }
      break;
    case 'wait': if (u) { log(S, `${u.name} waits.`); afterAction(u); } break;
    case 'seize': if (u) { seizeBanner(S, u); finishUnit(S, u); } break;
    case 'undo':
      if (u && S.preMove && !busy(S)) {
        u.x = S.preMove.x; u.y = S.preMove.y;
        u.px = u.x; u.py = u.y;
        u.moved = false;
        S.preMove = null;
        S.moveTiles = moveRange(S.map, S.units, u);
        sfx.ui();
      }
      break;
    case 'endturn':
      if (S.phase === 'player' && !busy(S) && !S.result) {
        setStatus('Enemy phase');
        endPlayerPhase(S);
      }
      break;
  }
}

// ---- pointer input ---------------------------------------------------------
function toGameCoords(e) {
  const r = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - r.left) * (W / r.width),
    y: (e.clientY - r.top) * (H / r.height),
  };
}

canvas.addEventListener('pointermove', (e) => {
  const p = toGameCoords(e);
  S.mouse = p;
  if (S.screen === 'battle') {
    S.hover = pickTile(S.map, p.x, p.y);
    if (S.hover) S.cursor = { ...S.hover };
    if (S.selected && S.moveTiles && S.hover) {
      const node = S.moveTiles.get(S.hover.x + ',' + S.hover.y);
      S.pathPreview = node ? (() => {
        const path = [];
        for (let n = node; n; n = n.prev) path.unshift({ x: n.x, y: n.y });
        return path;
      })() : null;
    } else S.pathPreview = null;
    refreshTargetTiles();
  }
});

canvas.addEventListener('pointerdown', (e) => {
  initAudio();
  const p = toGameCoords(e);
  S.mouse = p;
  const btn = [...S.buttons].reverse().find(
    (b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
  if (btn) { dispatch(btn.id); return; }
  if (S.help || S.paused) return;
  const tile = pickTile(S.map, p.x, p.y);
  if (tile) clickTile(tile.x, tile.y);
});

// ---- keyboard input --------------------------------------------------------
window.addEventListener('keydown', (e) => {
  initAudio();
  const key = e.key.toLowerCase();
  if (key === 'm') { toggleMute(); return; }
  if (key === 'h' || key === '?') { S.help = !S.help; return; }
  if (S.help) { if (key === 'escape' || key === 'enter') S.help = false; return; }
  if (key === 'p') { if (S.screen === 'battle') S.paused = !S.paused; return; }
  if (S.paused) { if (key === 'escape') S.paused = false; return; }

  if (S.screen === 'title' && (key === 'enter' || key === ' ')) { newCampaign(); return; }
  if (S.screen === 'briefing' && (key === 'enter' || key === ' ')) { beginBattle(); return; }
  if (S.screen !== 'battle') return;

  const dirs = {
    arrowup: [-1, -1], w: [-1, -1], arrowdown: [1, 1], s: [1, 1],
    arrowleft: [-1, 1], a: [-1, 1], arrowright: [1, -1], d: [1, -1],
  };
  if (dirs[key]) {
    e.preventDefault();
    const [dx, dy] = dirs[key];
    S.cursor = {
      x: Math.max(0, Math.min(S.map.rows[0].length - 1, S.cursor.x + dx)),
      y: Math.max(0, Math.min(S.map.rows.length - 1, S.cursor.y + dy)),
    };
    S.hover = { ...S.cursor };
    refreshTargetTiles();
  } else if (key === 'enter') {
    clickTile(S.cursor.x, S.cursor.y);
  } else if (key === 'tab') {
    e.preventDefault();
    if (S.phase !== 'player' || busy(S)) return;
    const ready = heroes(S).filter((u) => alive(u) && !u.acted);
    if (!ready.length) return;
    const idx = ready.indexOf(S.selected);
    selectUnit(S, ready[(idx + 1) % ready.length]);
  } else if (key === ' ') {
    e.preventDefault();
    dispatch('endturn');
  } else if (key === 'escape') {
    if (S.mode !== 'idle') { S.mode = 'idle'; S.targetTiles = null; }
    else deselect(S);
  } else if (key === '1') dispatch('attack');
  else if (key === '2') dispatch('ability');
  else if (key === '3') dispatch('guard');
  else if (key === '4') dispatch('wait');
});

// ---- main loop -------------------------------------------------------------
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!S.frozen && !S.paused) {
    S.time += dt;
    updateEngine(S, dt);
    updateFx(S.fx, dt);
  }
  S.buttons = [];
  ctx.save();
  if (S.fx.shake > 0 && !S.frozen) {
    ctx.translate((Math.random() - 0.5) * S.fx.shake, (Math.random() - 0.5) * S.fx.shake);
  }
  drawSky(ctx, S.time, S.screen === 'title' ? 0 : 0.08);
  drawBoard(ctx, S, S.time);
  ctx.restore();

  if (S.screen === 'battle') drawHud(S, ctx, S.time);
  else if (S.screen === 'title') drawTitle(S, ctx, S.time);
  else if (S.screen === 'briefing') { drawHud(S, ctx, S.time); drawBriefing(S, ctx, S.time); }
  else drawEndScreen(S, ctx, S.time);
  if (S.help) drawHelp(S, ctx);
  if (S.paused) drawPause(S, ctx);
}
requestAnimationFrame(frame);

// Exposed for headless playtests.
window.__game = S;
window.__dispatch = dispatch;
window.__clickTile = clickTile;

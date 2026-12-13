// Heads-up display and full screens: turn-order ribbon, unit panel,
// objective/log panel, action bar, damage forecast, phase banners and the
// title / briefing / victory / defeat / help screens. Buttons are registered
// into S.buttons each frame; main.js dispatches clicks by id.

import { W, H, PAL } from './config.js';
import { clsOf, alive, movePoints } from './units.js';
import { terrainAt, manhattan } from './iso.js';
import { unitAt } from './path.js';
import { forecast, heroes, foes } from './engine.js';
import { drawFigure, drawBanner } from './render.js';
import { isMuted } from './audio.js';

const SERIF = "Georgia, 'Times New Roman', serif";

function panel(ctx, x, y, w, h, alpha = 0.88) {
  ctx.save();
  ctx.fillStyle = `rgba(24,16,34,${alpha})`;
  ctx.strokeStyle = PAL.panelEdge;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(240,184,74,0.18)';
  ctx.beginPath();
  ctx.roundRect(x + 4, y + 4, w - 8, h - 8, 9);
  ctx.stroke();
  ctx.restore();
}

function text(ctx, str, x, y, size, color = PAL.parchment, align = 'left', weight = 700) {
  ctx.save();
  ctx.font = `${weight} ${size}px ${SERIF}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
  ctx.restore();
}

function wrap(ctx, str, x, y, maxW, size, color, lineH = size * 1.32, align = 'left') {
  ctx.save();
  ctx.font = `400 ${size}px ${SERIF}`;
  const words = str.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxW && line) {
      text(ctx, line, x, yy, size, color, align, 400);
      line = word;
      yy += lineH;
    } else line = test;
  }
  if (line) text(ctx, line, x, yy, size, color, align, 400);
  ctx.restore();
  return yy + lineH;
}

function button(S, ctx, x, y, w, h, id, label, opts = {}) {
  const hover = S.mouse.x >= x && S.mouse.x <= x + w && S.mouse.y >= y && S.mouse.y <= y + h;
  const disabled = !!opts.disabled;
  ctx.save();
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  if (disabled) { grad.addColorStop(0, '#3a3044'); grad.addColorStop(1, '#2a2234'); }
  else if (opts.primary) { grad.addColorStop(0, hover ? '#ffb84a' : '#e89a34'); grad.addColorStop(1, '#b86a1e'); }
  else { grad.addColorStop(0, hover ? '#4a3a5e' : '#382a4a'); grad.addColorStop(1, '#281c38'); }
  ctx.fillStyle = grad;
  ctx.strokeStyle = disabled ? 'rgba(160,140,120,0.3)' : PAL.gold;
  ctx.lineWidth = hover && !disabled ? 2.2 : 1.4;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 9);
  ctx.fill();
  ctx.stroke();
  ctx.font = `800 ${opts.size || 16}px ${SERIF}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = disabled ? '#8a7c8e' : opts.primary ? '#2c1a08' : PAL.parchment;
  ctx.fillText(label, x + w / 2, y + h / 2 + (opts.size || 16) * 0.36);
  if (opts.sub) {
    ctx.font = `400 11px ${SERIF}`;
    ctx.fillStyle = disabled ? '#6e6078' : opts.primary ? '#5c3a10' : PAL.parchmentDim;
    ctx.fillText(opts.sub, x + w / 2, y + h - 6);
  }
  ctx.restore();
  if (!disabled) S.buttons.push({ x, y, w, h, id });
  return hover;
}

function hpBar(ctx, x, y, w, u) {
  ctx.fillStyle = 'rgba(10,6,16,0.85)';
  ctx.fillRect(x, y, w, 13);
  const frac = Math.max(0, u.hp / u.maxHp);
  const g = ctx.createLinearGradient(x, y, x + w, y);
  g.addColorStop(0, frac > 0.5 ? '#3cae66' : frac > 0.26 ? '#d89a2c' : '#d83c4e');
  g.addColorStop(1, frac > 0.5 ? '#6ee6a0' : frac > 0.26 ? '#f0b84a' : '#ff6b7a');
  ctx.fillStyle = g;
  ctx.fillRect(x + 1.5, y + 1.5, (w - 3) * frac, 10);
  if (u.shieldPts > 0) {
    ctx.fillStyle = '#a8e0f0';
    ctx.fillRect(x + 1.5 + (w - 3) * frac, y + 1.5, Math.min((w - 3) * (1 - frac), u.shieldPts * 3), 10);
  }
  text(ctx, `${u.hp} / ${u.maxHp}${u.shieldPts ? '  ⛨' + u.shieldPts : ''}`, x + w / 2, y + 11, 11.5, '#fff6e0', 'center', 800);
}

// ---- turn order ribbon -----------------------------------------------------
function drawRibbon(S, ctx, t) {
  const order = S.units.filter(alive).sort((a, b) => clsOf(b).init - clsOf(a).init);
  const chipW = 54, gap = 6;
  const totalW = order.length * (chipW + gap) - gap;
  const x0 = (W - totalW) / 2, y = 10;
  panel(ctx, x0 - 118, y - 4, totalW + 236, 66, 0.8);
  text(ctx, 'TURN ORDER', x0 - 104, y + 20, 12, PAL.gold, 'left', 800);
  text(ctx, `Turn ${S.turn}`, x0 - 104, y + 40, 15, PAL.parchment);
  text(ctx, S.phase === 'player' ? 'Your move' : 'Enemy move',
    x0 + totalW + 104, y + 28, 14,
    S.phase === 'player' ? '#8ad8f8' : '#ff9aa8', 'right', 800);
  order.forEach((u, i) => {
    const x = x0 + i * (chipW + gap);
    const c = clsOf(u);
    const activeSide = (S.phase === 'player') === (u.side === 'hero');
    const spent = u.side === 'hero' && u.acted && S.phase === 'player';
    ctx.save();
    ctx.globalAlpha = spent ? 0.45 : activeSide ? 1 : 0.72;
    ctx.fillStyle = u.side === 'hero' ? 'rgba(31,111,158,0.55)' : 'rgba(142,36,56,0.55)';
    ctx.strokeStyle = S.selected === u ? PAL.gold : u.side === 'hero' ? '#4ab8e8' : '#e84a5f';
    ctx.lineWidth = S.selected === u ? 2.6 : 1.4;
    ctx.beginPath();
    ctx.roundRect(x, y, chipW, 50, 8);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x + 2, y + 2, chipW - 4, 34, 6);
    ctx.clip();
    drawFigure(ctx, c, x + chipW / 2, y + 52, 0.62, 1, t, { still: true, seed: u.bobSeed });
    ctx.restore();
    // Mini HP strip + initiative.
    ctx.fillStyle = 'rgba(10,6,16,0.8)';
    ctx.fillRect(x + 5, y + 40, chipW - 10, 5);
    ctx.fillStyle = u.hp / u.maxHp > 0.4 ? '#6ee6a0' : '#ff6b7a';
    ctx.fillRect(x + 5, y + 40, (chipW - 10) * Math.max(0, u.hp / u.maxHp), 5);
    text(ctx, String(c.init), x + chipW - 6, y + 14, 11, PAL.gold, 'right', 800);
    if (spent) text(ctx, '✓', x + 9, y + 15, 13, '#6ee6a0', 'left', 800);
  });
}

// ---- side panels -----------------------------------------------------------
function drawUnitPanel(S, ctx, t) {
  const hovered = S.hover ? unitAt(S.units, S.hover.x, S.hover.y) : null;
  const u = hovered || S.selected || heroes(S).find(alive);
  if (!u) return;
  const c = clsOf(u);
  const x = 14, y = 92, w = 216, h = 332;
  panel(ctx, x, y, w, h);
  // Portrait backdrop: sunset disc behind the figure.
  const g = ctx.createRadialGradient(x + w / 2, y + 84, 8, x + w / 2, y + 84, 86);
  g.addColorStop(0, u.side === 'hero' ? 'rgba(255,190,110,0.55)' : 'rgba(232,74,95,0.4)');
  g.addColorStop(1, 'rgba(255,150,80,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x + w / 2, y + 84, 86, 0, Math.PI * 2); ctx.fill();
  drawFigure(ctx, c, x + w / 2, y + 148, 1.72, 1, t, {
    seed: u.bobSeed, staffColor: u.cls === 'hexer' ? '#a8e0f0' : '#c89af0',
  });
  text(ctx, u.name, x + w / 2, y + 176, 21, PAL.parchment, 'center', 800);
  text(ctx, `${c.name} · ${c.role}`, x + w / 2, y + 196, 12.5,
    u.side === 'hero' ? '#8ad8f8' : '#ff9aa8', 'center');
  hpBar(ctx, x + 18, y + 206, w - 36, u);
  const stats = [
    ['MOV', movePoints(u) + (u.frost ? ' ❄' : '')],
    ['RNG', c.range[0] === c.range[1] ? c.range[0] : `${c.range[0]}–${c.range[1]}`],
    ['ATK', c.atk], ['DEF', c.def + (u.guarding ? '+3' : '')],
  ];
  stats.forEach(([k, v], i) => {
    const sx = x + 18 + i * 47;
    ctx.fillStyle = 'rgba(255,240,210,0.07)';
    ctx.beginPath(); ctx.roundRect(sx, y + 228, 42, 40, 7); ctx.fill();
    text(ctx, k, sx + 21, y + 243, 10.5, PAL.parchmentDim, 'center', 800);
    text(ctx, String(v), sx + 21, y + 262, 16, PAL.parchment, 'center', 800);
  });
  if (c.ability) {
    const ready = u.cooldown === 0;
    ctx.fillStyle = ready ? 'rgba(240,184,74,0.14)' : 'rgba(255,255,255,0.04)';
    ctx.strokeStyle = ready ? PAL.gold : 'rgba(200,180,150,0.3)';
    ctx.beginPath(); ctx.roundRect(x + 14, y + 274, w - 28, 52, 8); ctx.fill(); ctx.stroke();
    text(ctx, `${c.ability.icon} ${c.ability.name}`, x + 24, y + 293, 14.5,
      ready ? PAL.gold : PAL.parchmentDim, 'left', 800);
    text(ctx, ready ? 'READY' : `CD ${u.cooldown}`, x + w - 24, y + 293, 11.5,
      ready ? '#6ee6a0' : '#ff9aa8', 'right', 800);
    wrap(ctx, c.ability.desc, x + 24, y + 310, w - 48, 10.5, PAL.parchmentDim, 13);
  }
  const status = [];
  if (u.burn) status.push('♨ Burning');
  if (u.frost) status.push('❄ Frosted');
  if (u.shieldPts) status.push('⛨ Warded');
  if (u.guarding) status.push('⛉ Guarding');
  if (status.length) text(ctx, status.join('   '), x + w / 2, y + h - 8, 11.5, '#ffb84a', 'center');
}

function drawObjectivePanel(S, ctx) {
  const x = W - 230, y = 92, w = 216, h = 332;
  panel(ctx, x, y, w, h);
  text(ctx, S.map.title.toUpperCase(), x + 14, y + 26, 11.5, PAL.gold, 'left', 800);
  let yy = wrap(ctx, S.map.objective, x + 14, y + 48, w - 28, 13.5, PAL.parchment, 18);
  const foesLeft = foes(S).filter(alive).length;
  const heroesLeft = heroes(S).filter(alive).length;
  text(ctx, `⚔ Enemies left: ${foesLeft}`, x + 14, yy + 8, 14, '#ff9aa8');
  text(ctx, `⛨ Heroes standing: ${heroesLeft}/4`, x + 14, yy + 30, 14, '#8ad8f8');
  yy += 48;
  // Terrain readout for the hovered/cursor tile.
  const cur = S.hover || S.cursor;
  if (cur) {
    const terr = terrainAt(S.map, cur.x, cur.y);
    ctx.strokeStyle = 'rgba(240,184,74,0.3)';
    ctx.beginPath(); ctx.moveTo(x + 14, yy); ctx.lineTo(x + w - 14, yy); ctx.stroke();
    text(ctx, `Tile ${cur.x + 1},${cur.y + 1} — ${terr.name}`, x + 14, yy + 20, 13, PAL.parchment, 'left', 800);
    const bits = [];
    if (isFinite(terr.cost)) bits.push(`move cost ${terr.cost}`);
    else bits.push('impassable');
    if (terr.cover) bits.push(`cover −${terr.cover}% hit`);
    if (terr.height > 0) bits.push('high ground +hit/dmg');
    if (terr.shrine) bits.push('heals 6/turn');
    if (terr.banner) bits.push('seize to win');
    yy = wrap(ctx, bits.join(' · '), x + 14, yy + 38, w - 28, 11.5, PAL.parchmentDim, 15) + 2;
  }
  ctx.strokeStyle = 'rgba(240,184,74,0.3)';
  ctx.beginPath(); ctx.moveTo(x + 14, yy); ctx.lineTo(x + w - 14, yy); ctx.stroke();
  text(ctx, 'BATTLE LOG', x + 14, yy + 18, 11, PAL.gold, 'left', 800);
  S.log.slice(0, 6).forEach((entry, i) => {
    const color = entry.kind === 'good' ? '#9ae8b8' : entry.kind === 'bad' ? '#ff9aa8'
      : entry.kind === 'objective' ? PAL.gold : PAL.parchmentDim;
    text(ctx, entry.text.length > 34 ? entry.text.slice(0, 33) + '…' : entry.text,
      x + 14, yy + 38 + i * 17, 11.5, color, 'left', 400);
  });
}

// ---- forecast + action bar -------------------------------------------------
function drawForecast(S, ctx) {
  const att = S.selected;
  if (!att || S.phase !== 'player' || att.acted) return;
  const cur = S.hover || S.cursor;
  if (!cur) return;
  const def = unitAt(S.units, cur.x, cur.y);
  if (!def || def.side === 'hero') return;
  const abilityId = S.mode === 'target-ability' ? clsOf(att).ability?.id : null;
  const band = abilityId ? clsOf(att).ability.range : clsOf(att).range;
  if (!inBandCheck(att, def, band)) return;
  const f = forecast(S, att, def, abilityId);
  const w = 252, h = f.counter ? 128 : 104;
  const x = 250, y = 492;
  panel(ctx, x, y, w, h, 0.94);
  text(ctx, '⚔ DAMAGE FORECAST', x + w / 2, y + 22, 12, PAL.gold, 'center', 800);
  text(ctx, `${att.name} → ${def.name}`, x + w / 2, y + 44, 16, PAL.parchment, 'center', 800);
  const kill = f.dmg >= def.hp + def.shieldPts;
  text(ctx, `${f.dmg} dmg · ${f.hit}% hit · ${f.crit}% crit`,
    x + w / 2, y + 68, 15, kill ? '#ffb84a' : '#9ae8b8', 'center', 800);
  if (kill) text(ctx, '☠ LETHAL', x + w / 2, y + 88, 13, '#ff6b7a', 'center', 800);
  else if (f.cover) text(ctx, `cover −${f.cover}%`, x + w / 2, y + 88, 12, PAL.parchmentDim, 'center', 400);
  else if (f.hDiff) text(ctx, f.hDiff > 0 ? 'high ground bonus' : 'shooting uphill', x + w / 2, y + 88, 12, PAL.parchmentDim, 'center', 400);
  if (f.counter) {
    text(ctx, `counter: ${f.counter.dmg} dmg · ${f.counter.hit}%`,
      x + w / 2, y + h - 12, 13, '#ff9aa8', 'center');
  }
}
const inBandCheck = (a, b, band) => {
  const d = manhattan(a.x, a.y, b.x, b.y);
  return d >= band[0] && d <= band[1];
};

function drawActionBar(S, ctx) {
  const y = H - 76;
  panel(ctx, 238, y - 8, W - 476, 72, 0.82);
  const u = S.selected;
  const canAct = u && S.phase === 'player' && !u.acted && S.queue.length === 0 && !S.result;
  const ab = u ? clsOf(u).ability : null;
  const onBanner = u && terrainAt(S.map, u.x, u.y).banner && S.map.kind === 'seize';
  let x = 254;
  const bw = 118;
  button(S, ctx, x, y, bw, 46, 'attack', '⚔ Attack', {
    disabled: !canAct, sub: u ? `range ${clsOf(u).range.join('–')}` : '', size: 15,
  }); x += bw + 8;
  button(S, ctx, x, y, bw + 22, 46, 'ability', ab ? `${ab.icon} ${ab.name}` : 'Ability', {
    disabled: !canAct || !ab || u.cooldown > 0,
    sub: ab ? (u.cooldown > 0 ? `cooldown ${u.cooldown}` : 'ready') : '', size: 14,
  }); x += bw + 30;
  if (onBanner) {
    button(S, ctx, x, y, bw, 46, 'seize', '⚑ Seize!', { disabled: !canAct, primary: true, size: 16 });
  } else {
    button(S, ctx, x, y, bw, 46, 'guard', '⛉ Guard', {
      disabled: !canAct, sub: '+3 DEF', size: 15,
    });
  }
  x += bw + 8;
  button(S, ctx, x, y, 92, 46, 'wait', 'Wait', { disabled: !canAct, size: 15 });
  x += 100;
  button(S, ctx, x, y, 92, 46, 'undo', '↩ Undo', {
    disabled: !canAct || !S.preMove, sub: 'move', size: 15,
  });
  button(S, ctx, W - 254 - 150, y, 150, 46, 'endturn', 'END TURN ▸', {
    disabled: S.phase !== 'player' || S.queue.length > 0 || !!S.result,
    primary: true, size: 17,
  });
  // Mode hint.
  let hint = 'Click a hero, then a blue tile to move. Click a red-ringed enemy to attack.';
  if (S.phase === 'enemy') hint = 'Enemy phase — the Ashen Court is moving…';
  else if (S.mode === 'target-attack') hint = 'Choose a target in the red tiles (Esc to cancel).';
  else if (S.mode === 'target-ability') hint = `Choose a target for ${ab ? ab.name : 'the ability'} (Esc to cancel).`;
  else if (u && u.moved && !u.acted) hint = `${u.name} has moved — attack, use an ability, guard or wait.`;
  else if (u && !u.acted) hint = `${u.name} ready — move up to ${movePoints(u)} tiles, then act. Tab: next hero.`;
  text(ctx, hint, W / 2, H - 86, 13.5, 'rgba(243,227,194,0.92)', 'center', 400);
}

function drawBannerOverlay(S, ctx) {
  if (!S.banner) return;
  const k = S.banner.t / S.banner.dur;
  const alpha = k < 0.18 ? k / 0.18 : k > 0.78 ? (1 - k) / 0.22 : 1;
  const slide = (1 - Math.min(1, k / 0.18)) * 60;
  ctx.save();
  ctx.globalAlpha = Math.max(0, alpha);
  const hero = S.banner.text.includes('PLAYER');
  const grad = ctx.createLinearGradient(240, 0, W - 240, 0);
  grad.addColorStop(0, 'rgba(20,12,30,0)');
  grad.addColorStop(0.5, hero ? 'rgba(18,52,80,0.92)' : 'rgba(80,18,30,0.92)');
  grad.addColorStop(1, 'rgba(20,12,30,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(240, 292, W - 480, 104);
  ctx.fillStyle = hero ? '#4ab8e8' : '#e84a5f';
  ctx.fillRect(340, 292, W - 680, 3);
  ctx.fillRect(340, 393, W - 680, 3);
  ctx.font = `800 52px ${SERIF}`;
  ctx.textAlign = 'center';
  ctx.lineWidth = 7;
  ctx.strokeStyle = 'rgba(16,8,20,0.9)';
  ctx.strokeText(S.banner.text, W / 2 + slide, 350);
  ctx.fillStyle = '#fff3d0';
  ctx.fillText(S.banner.text, W / 2 + slide, 350);
  if (S.banner.sub) {
    ctx.font = `400 19px ${SERIF}`;
    ctx.fillStyle = PAL.parchment;
    ctx.fillText(S.banner.sub, W / 2 + slide, 380);
  }
  ctx.restore();
}

export function drawHud(S, ctx, t) {
  drawRibbon(S, ctx, t);
  drawUnitPanel(S, ctx, t);
  drawObjectivePanel(S, ctx);
  drawForecast(S, ctx);
  drawActionBar(S, ctx);
  // Corner utility buttons.
  button(S, ctx, 14, H - 62, 52, 44, 'help', '?', { size: 20 });
  button(S, ctx, 74, H - 62, 52, 44, 'mute', isMuted() ? '✕♪' : '♪', { size: 18 });
  button(S, ctx, W - 66, H - 62, 52, 44, 'pause', '❚❚', { size: 15 });
  drawBannerOverlay(S, ctx);
}

// ---- full screens ----------------------------------------------------------
export function drawTitle(S, ctx, t) {
  ctx.save();
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(18,8,28,0.62)');
  g.addColorStop(0.5, 'rgba(18,8,28,0.18)');
  g.addColorStop(1, 'rgba(18,8,28,0.66)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  drawBanner(ctx, 348, 300, t, 1.7);
  drawBanner(ctx, 932, 300, t + 2, 1.7);
  ctx.textAlign = 'center';
  ctx.font = `800 88px ${SERIF}`;
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(24,10,20,0.92)';
  ctx.strokeText('EMBER BANNER', W / 2, 138);
  const tg = ctx.createLinearGradient(0, 66, 0, 144);
  tg.addColorStop(0, '#fff3d0');
  tg.addColorStop(0.55, '#f0b84a');
  tg.addColorStop(1, '#c63d22');
  ctx.fillStyle = tg;
  ctx.fillText('EMBER BANNER', W / 2, 138);
  text(ctx, '— TACTICS OF THE SHATTERED SKY —', W / 2, 176, 21, PAL.parchment, 'center', 800);
  text(ctx, 'Four heroes. Three floating isles. One banner to raise before the Ashen Court burns the sky.',
    W / 2, 208, 16.5, 'rgba(243,227,194,0.94)', 'center', 400);
  button(S, ctx, W / 2 - 170, 452, 340, 62, 'start', '⚔  BEGIN CAMPAIGN', { primary: true, size: 21 });
  button(S, ctx, W / 2 - 170, 528, 164, 48, 'help', 'How to Play', { size: 16 });
  button(S, ctx, W / 2 + 6, 528, 164, 48, 'mute', isMuted() ? '♪ Sound Off' : '♪ Sound On', { size: 16 });
  const features = [
    'Isometric high ground & cover', '4 hero classes · abilities & cooldowns',
    'Damage forecasts · counters · crits', 'Enemy AI that flanks and focuses',
    '3-map campaign · star ratings',
  ];
  features.forEach((f, i) => {
    text(ctx, '✦ ' + f, 196 + (i % 3) * 330, 626 + Math.floor(i / 3) * 26, 14.5,
      'rgba(243,227,194,0.9)', 'left', 400);
  });
  text(ctx, 'Mouse + keyboard · Tab next hero · Space end turn · Esc cancel',
    W / 2, 692, 13, 'rgba(201,177,138,0.9)', 'center', 400);
  ctx.restore();
}

export function drawBriefing(S, ctx, t) {
  ctx.fillStyle = 'rgba(16,8,24,0.55)';
  ctx.fillRect(0, 0, W, H);
  const w = 620, h = 400, x = (W - w) / 2, y = 150;
  panel(ctx, x, y, w, h, 0.95);
  drawBanner(ctx, x + 56, y + 128, t, 1.15);
  text(ctx, S.map.title, x + w / 2, y + 62, 34, PAL.parchment, 'center', 800);
  text(ctx, 'OBJECTIVE', x + w / 2, y + 98, 12, PAL.gold, 'center', 800);
  wrap(ctx, S.map.objective, x + w / 2, y + 124, w - 170, 17, '#9ae8b8', 23, 'center');
  wrap(ctx, S.map.briefing, x + 60, y + 196, w - 120, 16, PAL.parchment, 24);
  const foesCount = foes(S).length;
  text(ctx, `Enemy force: ${foesCount}   ·   Your heroes: Bram · Sera · Ilia · Noor`,
    x + w / 2, y + 312, 14.5, PAL.parchmentDim, 'center', 400);
  button(S, ctx, x + w / 2 - 150, y + h - 66, 300, 52, 'begin', '⚔  TO BATTLE', { primary: true, size: 19 });
}

function starsRow(ctx, cx, y, stars, size = 44) {
  for (let i = 0; i < 3; i++) {
    const x = cx + (i - 1) * (size + 16);
    ctx.save();
    ctx.font = `${size}px ${SERIF}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = i < stars ? '#f0b84a' : 'rgba(160,140,150,0.4)';
    ctx.shadowColor = i < stars ? 'rgba(240,184,74,0.8)' : 'transparent';
    ctx.shadowBlur = i < stars ? 18 : 0;
    ctx.fillText('★', x, y);
    ctx.restore();
  }
}

export function drawEndScreen(S, ctx, t) {
  ctx.fillStyle = 'rgba(16,8,24,0.5)';
  ctx.fillRect(0, 0, W, H);
  const w = 640, h = 440, x = (W - w) / 2, y = 132;
  if (S.screen !== 'defeat') {
    // The four heroes flank the victory panel, banners raised.
    drawBanner(ctx, 128, 470, t, 1.5);
    drawBanner(ctx, 1152, 470, t + 2, 1.5);
    const heroCls = ['vanguard', 'ranger', 'arcanist', 'warden'];
    const spots = [[196, 560], [272, 596], [1008, 596], [1084, 560]];
    heroCls.forEach((cls, i) => {
      const u = S.units.find((v) => v.cls === cls);
      if (u) drawFigure(ctx, clsOf(u), spots[i][0], spots[i][1], 1.55, i < 2 ? 1 : -1, t, { seed: u.bobSeed });
    });
  }
  panel(ctx, x, y, w, h, 0.94);
  if (S.screen === 'defeat') {
    text(ctx, 'THE BANNER FALLS', W / 2, y + 78, 42, '#ff9aa8', 'center', 800);
    wrap(ctx, 'Your heroes are scattered to the winds. The isles still wait — ' +
      'use high ground, cover and Sera\'s range, and try again.',
      x + 70, y + 126, w - 140, 16.5, PAL.parchment, 25);
    button(S, ctx, W / 2 - 250, y + h - 84, 240, 54, 'retry', '↻ Retry Map', { primary: true, size: 18 });
    button(S, ctx, W / 2 + 10, y + h - 84, 240, 54, 'title', 'Title Screen', { size: 18 });
    return;
  }
  if (S.screen === 'campaign') {
    const total = S.campaign.stars.reduce((a, b) => a + (b || 0), 0);
    text(ctx, 'THE SKY IS OURS', W / 2, y + 74, 46, PAL.gold, 'center', 800);
    text(ctx, 'Vesskar has fallen and the Ember Banner flies over every isle.',
      W / 2, y + 108, 16.5, PAL.parchment, 'center', 400);
    starsRow(ctx, W / 2, y + 178, Math.round(total / 3), 54);
    text(ctx, `Campaign stars: ${total} / 9`, W / 2, y + 216, 19, PAL.parchment, 'center', 800);
    const rows = [
      ['Total turns', S.campaign.turns],
      ['Enemies defeated', S.campaign.kills],
      ['Final map turns', S.turn],
      ['Heroes standing', heroes(S).filter(alive).length + ' / 4'],
    ];
    rows.forEach(([k, v], i) => {
      text(ctx, k, W / 2 - 150, y + 256 + i * 28, 16, PAL.parchmentDim, 'left', 400);
      text(ctx, String(v), W / 2 + 150, y + 256 + i * 28, 16, PAL.parchment, 'right', 800);
    });
    button(S, ctx, W / 2 - 250, y + h - 74, 240, 54, 'again', '↻ Play Again', { primary: true, size: 18 });
    button(S, ctx, W / 2 + 10, y + h - 74, 240, 54, 'title', 'Title Screen', { size: 18 });
    return;
  }
  // Map victory.
  text(ctx, 'VICTORY!', W / 2, y + 74, 48, PAL.gold, 'center', 800);
  text(ctx, S.map.title + ' — secured', W / 2, y + 108, 17, PAL.parchment, 'center', 400);
  starsRow(ctx, W / 2, y + 176, S.stars || 1, 52);
  const rows = [
    ['Turns taken', S.turn],
    ['Enemies defeated', S.stats.kills],
    ['Heroes standing', heroes(S).filter(alive).length + ' / 4'],
    ['Damage dealt', S.stats.damageDealt],
    ['Healing done', S.stats.heals],
  ];
  rows.forEach(([k, v], i) => {
    text(ctx, k, W / 2 - 150, y + 216 + i * 27, 15.5, PAL.parchmentDim, 'left', 400);
    text(ctx, String(v), W / 2 + 150, y + 216 + i * 27, 15.5, PAL.parchment, 'right', 800);
  });
  button(S, ctx, W / 2 - 150, y + h - 70, 300, 54, 'continue', 'Next Isle ▸', { primary: true, size: 19 });
}

export function drawHelp(S, ctx) {
  ctx.fillStyle = 'rgba(14,7,22,0.78)';
  ctx.fillRect(0, 0, W, H);
  const w = 780, h = 560, x = (W - w) / 2, y = 76;
  panel(ctx, x, y, w, h, 0.97);
  text(ctx, 'HOW TO PLAY', W / 2, y + 48, 30, PAL.gold, 'center', 800);
  const lines = [
    ['Goal', 'Win all three isles: rout the raiders, seize the banner, slay Vesskar.'],
    ['Your turn', 'Each hero may move once (blue tiles) and take one action: attack, ability, guard, seize or wait.'],
    ['Attacking', 'Red-ringed enemies are in range. Hover one for the damage forecast — hit %, damage, crit and counter.'],
    ['Terrain', 'Forest and ruins give cover (−hit). Plateaus are high ground (+hit, +damage). Shrines heal. Sky and rock block.'],
    ['Classes', 'Bram the Vanguard tanks and shoves. Sera the Ranger snipes at range 2–3. Ilia\'s meteor burns clusters. Noor heals and wards.'],
    ['Abilities', 'Each hero has a signature ability on a cooldown — the gold box in the unit panel shows when it is ready.'],
    ['Enemy AI', 'The Ashen Court flanks, focuses wounded heroes, takes cover and secures kills. Guard (+3 DEF) when exposed.'],
    ['Controls', 'Mouse: select / move / target. Arrows or WASD: cursor. Enter: confirm. Tab: next hero. Space: end turn. Esc: cancel. M: mute. P: pause.'],
  ];
  let yy = y + 86;
  for (const [k, v] of lines) {
    text(ctx, k, x + 36, yy, 15.5, PAL.gold, 'left', 800);
    yy = wrap(ctx, v, x + 150, yy, w - 186, 14.5, PAL.parchment, 20) + 8;
  }
  button(S, ctx, W / 2 - 110, y + h - 62, 220, 46, 'closehelp', 'Close', { primary: true, size: 17 });
}

export function drawPause(S, ctx) {
  ctx.fillStyle = 'rgba(14,7,22,0.72)';
  ctx.fillRect(0, 0, W, H);
  const w = 420, h = 340, x = (W - w) / 2, y = 186;
  panel(ctx, x, y, w, h, 0.97);
  text(ctx, 'PAUSED', W / 2, y + 62, 36, PAL.gold, 'center', 800);
  button(S, ctx, W / 2 - 140, y + 96, 280, 50, 'resume', 'Resume', { primary: true, size: 18 });
  button(S, ctx, W / 2 - 140, y + 158, 280, 50, 'restart', 'Restart Map', { size: 17 });
  button(S, ctx, W / 2 - 140, y + 220, 280, 50, 'title', 'Title Screen', { size: 17 });
}

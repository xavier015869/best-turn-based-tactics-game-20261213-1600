// All board rendering: sunset sky, drifting sky-isles, the isometric board
// with cliff faces, terrain decoration, range highlights and the hand-drawn
// unit figures. Painter's algorithm throughout: tiles back-to-front, then
// units sorted by depth so tall trees and heroes overlap correctly.

import { W, H, TILE_W, TILE_H, PAL } from './config.js';
import { iso, diamond, terrainAt, tileChar } from './iso.js';
import { clsOf, alive } from './units.js';
import { tileHash } from './rng.js';
import { drawFx } from './fx.js';

const TILE_COLORS = {
  '.': ['#7fae4e', '#6d9a40'],
  ',': ['#8fbc58', '#7aa84a'],
  p: ['#c9a86a', '#b8945a'],
  f: ['#5c8a42', '#4c7836'],
  F: ['#648f46', '#547c3a'],
  r: ['#9a8a72', '#87765e'],
  '^': ['#93b85a', '#7fa34c'],
  s: ['#a8c078', '#93ac66'],
  B: ['#a8b86a', '#93a458'],
  '#': ['#6e5a66', '#5c4a56'],
};

function poly(ctx, pts, fill) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

export function drawSky(ctx, t, mood = 0) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#241436');
  g.addColorStop(0.34, '#5c2a52');
  g.addColorStop(0.58, '#b84a4a');
  g.addColorStop(0.78, '#e87a44');
  g.addColorStop(1, '#3c1e33');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Stars fading into the dusk at the top.
  for (let i = 0; i < 90; i++) {
    const x = tileHash(i, 3) * W;
    const y = tileHash(i, 7) * 240;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 0.8 + i));
    ctx.fillStyle = `rgba(255,240,210,${(0.75 - y / 340) * tw})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // The low sun and its halo, centred behind the board.
  const sunX = 640, sunY = 468;
  const halo = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 430);
  halo.addColorStop(0, 'rgba(255,214,140,0.85)');
  halo.addColorStop(0.25, 'rgba(255,150,80,0.38)');
  halo.addColorStop(1, 'rgba(255,120,60,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#ffe3ae';
  ctx.beginPath(); ctx.arc(sunX, sunY, 62, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff3d0';
  ctx.beginPath(); ctx.arc(sunX, sunY, 50, 0, Math.PI * 2); ctx.fill();

  // Distant floating isles, silhouetted in two parallax bands.
  drawFarIsles(ctx, t, 0.35, 'rgba(60,30,64,0.75)', 300);
  drawFarIsles(ctx, t, 0.7, 'rgba(44,22,48,0.9)', 470);

  // Cloud sea below the board.
  for (let i = 0; i < 26; i++) {
    const speed = 4 + tileHash(i, 11) * 7;
    const x = ((tileHash(i, 13) * (W + 420) + t * speed) % (W + 420)) - 210;
    const y = 560 + tileHash(i, 17) * 150;
    const r = 46 + tileHash(i, 19) * 80;
    const cg = ctx.createRadialGradient(x, y, 4, x, y, r);
    cg.addColorStop(0, 'rgba(255,196,150,0.30)');
    cg.addColorStop(1, 'rgba(255,170,130,0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.7, r * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Drifting embers.
  for (let i = 0; i < 46; i++) {
    const x = (tileHash(i, 23) * W + Math.sin(t * 0.6 + i * 2.1) * 22 + W) % W;
    const y = H - ((tileHash(i, 29) * H + t * (14 + tileHash(i, 31) * 20)) % H);
    ctx.fillStyle = `rgba(255,${150 + Math.floor(tileHash(i, 37) * 70)},70,${0.25 + 0.5 * Math.abs(Math.sin(t * 2 + i))})`;
    ctx.beginPath(); ctx.arc(x, y, 1.4 + tileHash(i, 41) * 1.8, 0, Math.PI * 2); ctx.fill();
  }
  if (mood) { ctx.fillStyle = `rgba(20,8,28,${mood})`; ctx.fillRect(0, 0, W, H); }
}

function drawFarIsles(ctx, t, par, color, baseY) {
  ctx.fillStyle = color;
  for (let i = 0; i < 7; i++) {
    const w = 90 + tileHash(i, baseY) * 190;
    const x = ((tileHash(i, baseY + 1) * (W + 500) - t * 3 * par) % (W + 500) + W + 500) % (W + 500) - 250;
    const y = baseY + tileHash(i, baseY + 2) * 90 + Math.sin(t * 0.24 + i * 1.7) * 5;
    ctx.beginPath();
    ctx.moveTo(x - w / 2, y);
    ctx.lineTo(x - w * 0.28, y - 13 - tileHash(i, 5) * 10);
    ctx.lineTo(x + w * 0.3, y - 11);
    ctx.lineTo(x + w / 2, y);
    ctx.lineTo(x + w * 0.14, y + 30 + tileHash(i, 6) * 34);
    ctx.lineTo(x - w * 0.05, y + 52 + tileHash(i, 8) * 40);
    ctx.lineTo(x - w * 0.2, y + 26);
    ctx.closePath();
    ctx.fill();
    // A tiny tree or ruin spike on some isles.
    if (tileHash(i, 9) > 0.45) {
      ctx.fillRect(x + w * 0.08, y - 30, 4, 20);
      ctx.beginPath();
      ctx.arc(x + w * 0.08 + 2, y - 34, 11, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawTile(ctx, S, x, y, t) {
  const ch = tileChar(S.map, x, y);
  if (ch === '~') return;
  const terr = terrainAt(S.map, x, y);
  const pts = diamond(S.map, x, y);
  const c = iso(S.map, x, y);
  const depth = 30 + terr.height * 15;

  // Cliff faces (south-west darker, south-east lit by the sun).
  poly(ctx, [pts[3], pts[2], { x: pts[2].x, y: pts[2].y + depth }, { x: pts[3].x, y: pts[3].y + depth }], '#4a3040');
  poly(ctx, [pts[2], pts[1], { x: pts[1].x, y: pts[1].y + depth }, { x: pts[2].x, y: pts[2].y + depth }], '#6e4450');
  // Rock strata.
  ctx.strokeStyle = 'rgba(30,16,30,0.35)';
  ctx.lineWidth = 1.4;
  for (let i = 1; i <= 2; i++) {
    const yy = depth * i / 3;
    ctx.beginPath();
    ctx.moveTo(pts[3].x + 3, pts[3].y + yy);
    ctx.lineTo(pts[2].x, pts[2].y + yy + 3);
    ctx.lineTo(pts[1].x - 3, pts[1].y + yy);
    ctx.stroke();
  }
  // Tapered underside tip for edge tiles reads as a floating shard.
  const below = tileChar(S.map, x + 1, y + 1);
  if (below === '~') {
    poly(ctx, [
      { x: pts[3].x, y: pts[3].y + depth },
      { x: pts[1].x, y: pts[1].y + depth },
      { x: c.x, y: c.y + depth + 34 },
    ], '#3a2436');
  }

  // Top face with a checker of two tones and a soft sun-side sheen.
  const colors = TILE_COLORS[ch] || TILE_COLORS['.'];
  poly(ctx, pts, colors[(x + y) % 2]);
  const sheen = ctx.createLinearGradient(pts[3].x, pts[3].y, pts[1].x, pts[1].y);
  sheen.addColorStop(0, 'rgba(30,20,60,0.16)');
  sheen.addColorStop(0.55, 'rgba(255,220,160,0)');
  sheen.addColorStop(1, 'rgba(255,190,110,0.20)');
  poly(ctx, pts, sheen);
  ctx.strokeStyle = 'rgba(28,18,36,0.28)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < 4; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.stroke();

  drawDecoration(ctx, S, x, y, ch, c, t);
}

function drawDecoration(ctx, S, x, y, ch, c, t) {
  const h = tileHash(x, y, 3);
  if (ch === 'f' || ch === 'F') {
    drawTree(ctx, c.x - 10 + h * 8, c.y + 2, 0.95, t + x);
    drawTree(ctx, c.x + 12 - h * 6, c.y - 3, 0.72, t + y * 2);
    drawTree(ctx, c.x + 1, c.y + 7, 0.58, t + x * 3);
  } else if (ch === '#') {
    ctx.fillStyle = '#58465c';
    ctx.beginPath();
    ctx.moveTo(c.x - 20, c.y + 8);
    ctx.lineTo(c.x - 9, c.y - 26 - h * 10);
    ctx.lineTo(c.x + 4, c.y - 34 - h * 8);
    ctx.lineTo(c.x + 19, c.y + 6);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#7a647e';
    ctx.beginPath();
    ctx.moveTo(c.x - 9, c.y - 26 - h * 10);
    ctx.lineTo(c.x + 4, c.y - 34 - h * 8);
    ctx.lineTo(c.x + 6, c.y + 7);
    ctx.lineTo(c.x - 4, c.y + 8);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,170,110,0.5)';
    ctx.beginPath();
    ctx.moveTo(c.x + 4, c.y - 34 - h * 8);
    ctx.lineTo(c.x + 19, c.y + 6);
    ctx.lineTo(c.x + 6, c.y + 7);
    ctx.closePath(); ctx.fill();
  } else if (ch === 'r') {
    ctx.fillStyle = '#a89a80';
    ctx.fillRect(c.x - 16, c.y - 20, 8, 26);
    ctx.fillRect(c.x + 8, c.y - 13, 8, 19);
    ctx.fillStyle = '#8a7c64';
    ctx.fillRect(c.x - 18, c.y - 24, 12, 5);
    ctx.fillRect(c.x - 14, c.y + 2, 26, 5);
    ctx.strokeStyle = 'rgba(60,48,36,0.5)';
    ctx.beginPath();
    ctx.moveTo(c.x - 13, c.y - 18); ctx.lineTo(c.x - 11, c.y - 4);
    ctx.moveTo(c.x + 11, c.y - 11); ctx.lineTo(c.x + 13, c.y + 1);
    ctx.stroke();
  } else if (ch === 's') {
    // Dawn shrine: stone arch, glowing crystal, light pool.
    const glow = ctx.createRadialGradient(c.x, c.y - 14, 2, c.x, c.y - 14, 46);
    glow.addColorStop(0, 'rgba(140,255,190,0.5)');
    glow.addColorStop(1, 'rgba(140,255,190,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.ellipse(c.x, c.y, 44, 22, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#b8ac90';
    ctx.fillRect(c.x - 15, c.y - 30, 6, 34);
    ctx.fillRect(c.x + 9, c.y - 30, 6, 34);
    ctx.fillRect(c.x - 17, c.y - 36, 34, 7);
    const bob = Math.sin(t * 2 + x) * 2.4;
    ctx.fillStyle = '#8ff0b8';
    ctx.beginPath();
    ctx.moveTo(c.x, c.y - 30 + bob);
    ctx.lineTo(c.x + 6, c.y - 18 + bob);
    ctx.lineTo(c.x, c.y - 8 + bob);
    ctx.lineTo(c.x - 6, c.y - 18 + bob);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.moveTo(c.x, c.y - 30 + bob);
    ctx.lineTo(c.x + 3, c.y - 18 + bob);
    ctx.lineTo(c.x, c.y - 12 + bob);
    ctx.lineTo(c.x - 3, c.y - 18 + bob);
    ctx.closePath(); ctx.fill();
  } else if (ch === 'B') {
    drawBanner(ctx, c.x, c.y + 4, t, 1.15);
  } else {
    // Grass tufts and ember-flowers on open ground.
    ctx.strokeStyle = 'rgba(46,84,34,0.75)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 3; i++) {
      const gx = c.x - 16 + tileHash(x, y, 10 + i) * 32;
      const gy = c.y - 4 + tileHash(x, y, 20 + i) * 12;
      const sway = Math.sin(t * 1.8 + x * 2 + i) * 1.6;
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.quadraticCurveTo(gx + sway, gy - 6, gx + sway * 1.6, gy - 9);
      ctx.stroke();
    }
    if (h > 0.72) {
      ctx.fillStyle = '#ffb84a';
      const fx = c.x - 12 + h * 24, fy = c.y + 2;
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(fx + Math.cos(a) * 2.6, fy + Math.sin(a) * 2.6, 2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#fff0c8';
      ctx.beginPath(); ctx.arc(fx, fy, 1.8, 0, Math.PI * 2); ctx.fill();
    }
    if (ch === 'p') {
      ctx.fillStyle = 'rgba(120,92,54,0.5)';
      ctx.beginPath();
      ctx.ellipse(c.x - 8 + h * 16, c.y + 1, 7, 3, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawTree(ctx, x, y, s, t) {
  const sway = Math.sin(t * 1.3) * 1.8 * s;
  ctx.fillStyle = '#4a3220';
  ctx.fillRect(x - 2.4 * s, y - 15 * s, 4.8 * s, 16 * s);
  const blobs = [[0, -26, 15], [-10, -18, 11], [10, -19, 11.5], [0, -36, 11]];
  for (const [dx, dy, r] of blobs) {
    ctx.fillStyle = '#2e5c34';
    ctx.beginPath(); ctx.arc(x + dx * s + sway, y + dy * s, r * s, 0, Math.PI * 2); ctx.fill();
  }
  for (const [dx, dy, r] of blobs) {
    ctx.fillStyle = '#3f7a42';
    ctx.beginPath(); ctx.arc(x + (dx - 3) * s + sway, y + (dy - 3) * s, r * 0.72 * s, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,170,90,0.55)';
  ctx.beginPath(); ctx.arc(x + 8 * s + sway, y - 30 * s, 6 * s, 0, Math.PI * 2); ctx.fill();
  // Ember-fruit dots.
  ctx.fillStyle = '#ffb84a';
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(x + (tileHash(i, x | 0) * 20 - 10) * s + sway, y - (18 + tileHash(i, y | 0) * 16) * s, 1.7 * s, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawBanner(ctx, x, y, t, s = 1) {
  ctx.strokeStyle = '#3c2a1a';
  ctx.lineWidth = 3.4 * s;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 62 * s); ctx.stroke();
  ctx.fillStyle = '#f0b84a';
  ctx.beginPath(); ctx.arc(x, y - 64 * s, 3.6 * s, 0, Math.PI * 2); ctx.fill();
  const wave = Math.sin(t * 3.2) * 3 * s;
  const wave2 = Math.sin(t * 3.2 + 1.1) * 4 * s;
  ctx.fillStyle = '#c63d22';
  ctx.beginPath();
  ctx.moveTo(x, y - 62 * s);
  ctx.quadraticCurveTo(x + 20 * s, y - 64 * s + wave, x + 38 * s, y - 56 * s + wave2);
  ctx.lineTo(x + 30 * s, y - 44 * s + wave2);
  ctx.lineTo(x + 38 * s, y - 33 * s + wave2);
  ctx.quadraticCurveTo(x + 18 * s, y - 38 * s + wave, x, y - 36 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f0b84a';
  ctx.beginPath();
  ctx.arc(x + 15 * s, y - 49 * s + wave * 0.6, 6.4 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff0c8';
  ctx.beginPath();
  ctx.arc(x + 15 * s, y - 49 * s + wave * 0.6, 3.2 * s, 0, Math.PI * 2);
  ctx.fill();
}

// ---- unit figures ----------------------------------------------------------
// A chibi-but-armoured figure ~56px tall, drawn from primitives. The same
// routine renders board units and HUD portraits (larger scale, no shadow).
export function drawFigure(ctx, cls, x, y, s, face, t, opts = {}) {
  const c = cls;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(face * s, s);
  const bob = opts.still ? 0 : Math.sin(t * 2.6 + (opts.seed || 0)) * 1.3;
  ctx.translate(0, bob);

  // Cloak behind everything.
  ctx.fillStyle = c.cloak;
  ctx.beginPath();
  ctx.moveTo(-4, -40);
  ctx.quadraticCurveTo(-17, -26, -14 + Math.sin(t * 2.2 + (opts.seed || 0)) * 2, -2);
  ctx.lineTo(-2, -4);
  ctx.closePath(); ctx.fill();

  // Legs and boots.
  ctx.fillStyle = c.trim;
  ctx.fillRect(-7, -16, 5.6, 13);
  ctx.fillRect(2, -16, 5.6, 13);
  ctx.fillStyle = '#2c1e14';
  ctx.fillRect(-8.4, -4.6, 8, 4.6);
  ctx.fillRect(1.4, -4.6, 8, 4.6);

  // Torso armour with a lit breastplate and belt.
  ctx.fillStyle = c.color;
  ctx.beginPath();
  ctx.moveTo(-9, -16);
  ctx.lineTo(-10.5, -38);
  ctx.quadraticCurveTo(0, -43, 10.5, -38);
  ctx.lineTo(9, -16);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,235,200,0.35)';
  ctx.beginPath();
  ctx.moveTo(2, -40);
  ctx.quadraticCurveTo(9, -38, 9.6, -30);
  ctx.lineTo(8.6, -18);
  ctx.lineTo(2, -18);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = c.trim;
  ctx.fillRect(-9.4, -19.5, 18.8, 4);
  ctx.fillStyle = '#f0b84a';
  ctx.fillRect(-2.4, -19.8, 4.8, 4.6);
  // Pauldrons.
  ctx.fillStyle = c.trim;
  ctx.beginPath(); ctx.arc(-10.5, -37, 6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(10.5, -37, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = c.color;
  ctx.beginPath(); ctx.arc(-11, -38.6, 4.4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(10, -38.6, 4.4, 0, Math.PI * 2); ctx.fill();

  // Shield on the off arm.
  if (c.shield) {
    ctx.fillStyle = c.trim;
    ctx.beginPath();
    ctx.moveTo(-17, -36);
    ctx.lineTo(-6, -38);
    ctx.lineTo(-6.6, -18);
    ctx.quadraticCurveTo(-11.5, -11, -16.4, -18);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = c.color;
    ctx.beginPath();
    ctx.moveTo(-15.2, -34.4);
    ctx.lineTo(-7.8, -36);
    ctx.lineTo(-8.3, -19.4);
    ctx.quadraticCurveTo(-11.5, -14.4, -14.7, -19.4);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f0b84a';
    ctx.beginPath(); ctx.arc(-11.5, -27, 3, 0, Math.PI * 2); ctx.fill();
  }

  // Weapon arm + weapon, raised when attacking (opts.raise 0..1).
  const raise = opts.raise || 0;
  ctx.save();
  ctx.translate(10.5, -36);
  ctx.rotate(-0.5 - raise * 1.5 + (opts.still ? 0 : Math.sin(t * 2.6 + (opts.seed || 0)) * 0.06));
  ctx.fillStyle = c.color;
  ctx.fillRect(-2.6, -2, 5.2, 13);
  ctx.fillStyle = c.skin;
  ctx.beginPath(); ctx.arc(0, 12, 3.4, 0, Math.PI * 2); ctx.fill();
  drawWeapon(ctx, c.weapon, t, opts);
  ctx.restore();

  // Head: skin, hair/hood/helmet, determined eyes.
  ctx.fillStyle = c.skin;
  ctx.beginPath(); ctx.arc(0, -48, 9.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,220,190,0.5)';
  ctx.beginPath(); ctx.arc(3.4, -50, 5.4, 0, Math.PI * 2); ctx.fill();
  if (c.weapon === 'bow' || c.weapon === 'dagger') {
    // Hood.
    ctx.fillStyle = c.cloak;
    ctx.beginPath();
    ctx.arc(0, -49, 11, Math.PI * 0.95, Math.PI * 2.05);
    ctx.quadraticCurveTo(11, -40, 6, -38);
    ctx.lineTo(-7, -38);
    ctx.quadraticCurveTo(-11.5, -42, -10.6, -50);
    ctx.closePath(); ctx.fill();
  } else if (c.boss) {
    // Horned crown + flame hair.
    ctx.fillStyle = c.hair;
    for (let i = 0; i < 5; i++) {
      const a = -0.4 + i * 0.42;
      ctx.beginPath();
      ctx.moveTo(Math.sin(a) * 8 - 3, -54);
      ctx.quadraticCurveTo(Math.sin(a) * 13, -66 - Math.sin(t * 6 + i) * 2.4, Math.sin(a) * 8 + 3.4, -54);
      ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = '#2c1a12';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(-8.6, -52);
    ctx.quadraticCurveTo(-17, -58, -18.6, -68);
    ctx.moveTo(8.6, -52);
    ctx.quadraticCurveTo(17, -58, 18.6, -68);
    ctx.stroke();
    ctx.fillStyle = '#f0b84a';
    ctx.fillRect(-8.6, -56.5, 17.2, 3.6);
  } else if (c.weapon === 'sword' || c.weapon === 'axe' || c.weapon === 'greatsword') {
    // Plumed helm.
    ctx.fillStyle = '#b8bcc8';
    ctx.beginPath(); ctx.arc(0, -49.5, 10.4, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillRect(-10.4, -50.5, 20.8, 3.2);
    ctx.fillStyle = c.cloak;
    ctx.beginPath();
    ctx.moveTo(-2, -59.6);
    ctx.quadraticCurveTo(8, -64, 13, -57 + Math.sin(t * 3) * 1.6);
    ctx.quadraticCurveTo(6, -56.4, -2, -56.4);
    ctx.closePath(); ctx.fill();
  } else {
    // Hair.
    ctx.fillStyle = c.hair;
    ctx.beginPath(); ctx.arc(0, -50.5, 10.2, Math.PI * 0.98, Math.PI * 2.02); ctx.fill();
    ctx.fillRect(-10.2, -51, 4.6, 13);
    ctx.fillRect(5.6, -51, 4.6, 10);
    if (c.weapon === 'staff') {
      ctx.fillStyle = '#f0b84a';
      ctx.beginPath(); ctx.arc(0, -57.6, 2.6, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Eyes (angry brows for foes).
  ctx.fillStyle = '#241820';
  ctx.beginPath(); ctx.arc(3.6, -47.6, 1.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(-2.8, -47.6, 1.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(36,24,32,0.8)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  if (c.side === 'foe') {
    ctx.moveTo(1.6, -51.4); ctx.lineTo(5.6, -50);
    ctx.moveTo(-4.8, -50); ctx.lineTo(-0.8, -51.4);
  } else {
    ctx.moveTo(1.6, -50.6); ctx.lineTo(5.4, -50.6);
    ctx.moveTo(-4.6, -50.6); ctx.lineTo(-1, -50.6);
  }
  ctx.stroke();
  ctx.restore();
}

function drawWeapon(ctx, weapon, t, opts) {
  ctx.save();
  ctx.translate(0, 12);
  if (weapon === 'sword' || weapon === 'greatsword') {
    const len = weapon === 'greatsword' ? 40 : 30;
    ctx.rotate(0.5);
    ctx.fillStyle = '#d8dce8';
    ctx.beginPath();
    ctx.moveTo(-2.2, 0); ctx.lineTo(2.2, 0); ctx.lineTo(1.2, -len);
    ctx.lineTo(0, -len - 5); ctx.lineTo(-1.2, -len);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillRect(0.2, -len + 2, 1.1, len - 3);
    ctx.fillStyle = '#f0b84a';
    ctx.fillRect(-5.4, -1.6, 10.8, 3.2);
    ctx.fillStyle = '#4a3220';
    ctx.fillRect(-1.8, 1.6, 3.6, 6);
  } else if (weapon === 'axe') {
    ctx.rotate(0.45);
    ctx.fillStyle = '#5c4028';
    ctx.fillRect(-1.8, -26, 3.6, 34);
    ctx.fillStyle = '#a8aebc';
    ctx.beginPath();
    ctx.moveTo(1, -27);
    ctx.quadraticCurveTo(15, -24, 14, -12);
    ctx.quadraticCurveTo(8, -16, 1, -15);
    ctx.closePath(); ctx.fill();
  } else if (weapon === 'dagger') {
    ctx.rotate(0.7);
    ctx.fillStyle = '#d8dce8';
    ctx.beginPath();
    ctx.moveTo(-1.8, 0); ctx.lineTo(1.8, 0); ctx.lineTo(0, -17);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2c2c3c';
    ctx.fillRect(-3.6, 0, 7.2, 2.6);
  } else if (weapon === 'bow') {
    ctx.rotate(0.15);
    ctx.strokeStyle = '#6e4a26';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(-4, -8, 21, -1.15, 1.15);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(243,227,194,0.85)';
    ctx.lineWidth = 1.1;
    const bx = -4 + Math.cos(1.15) * 21, by = -8 + Math.sin(1.15) * 21;
    const tx = -4 + Math.cos(-1.15) * 21, ty = -8 + Math.sin(-1.15) * 21;
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(2, -8);
    ctx.lineTo(bx, by);
    ctx.stroke();
    ctx.strokeStyle = '#f3e3c2';
    ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(-8, -8); ctx.lineTo(13, -8); ctx.stroke();
  } else if (weapon === 'staff') {
    ctx.rotate(0.22);
    ctx.fillStyle = '#5c4028';
    ctx.fillRect(-1.7, -34, 3.4, 44);
    const pulse = 0.75 + 0.25 * Math.sin(t * 4);
    const g = ctx.createRadialGradient(0, -39, 1, 0, -39, 13 * pulse);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.45, opts.staffColor || '#c89af0');
    g.addColorStop(1, 'rgba(140,90,230,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, -39, 13 * pulse, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = opts.staffColor || '#9a5ae8';
    ctx.beginPath();
    ctx.moveTo(0, -46); ctx.lineTo(4.4, -39); ctx.lineTo(0, -32); ctx.lineTo(-4.4, -39);
    ctx.closePath(); ctx.fill();
  } else if (weapon === 'mace') {
    ctx.rotate(0.4);
    ctx.fillStyle = '#6e4a26';
    ctx.fillRect(-1.7, -20, 3.4, 27);
    ctx.fillStyle = '#f0b84a';
    ctx.beginPath(); ctx.arc(0, -25, 6.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff0c8';
    ctx.beginPath(); ctx.arc(-2, -27.4, 2.6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawUnit(ctx, S, u, t) {
  const c = clsOf(u);
  const p = iso(S.map, u.px, u.py);
  const lungeX = u.lunge * u.lungeDir[0] * 13 - u.lunge * u.lungeDir[1] * 13;
  const lungeY = u.lunge * (u.lungeDir[0] + u.lungeDir[1]) * 6.5;
  const x = p.x + lungeX, y = p.y + 8 + lungeY;

  // Team ring on the ground.
  const spent = u.side === 'hero' && u.acted && S.phase === 'player';
  ctx.save();
  ctx.globalAlpha = u.dead ? 1 - u.deathT : 1;
  ctx.strokeStyle = u.side === 'hero' ? 'rgba(74,184,232,0.9)' : 'rgba(232,74,95,0.9)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 8, 25, 12, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(16,8,20,0.42)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 9, 19, 8.6, 0, 0, Math.PI * 2);
  ctx.fill();

  if (S.selected === u) {
    const pulse = 1 + Math.sin(t * 5) * 0.07;
    ctx.strokeStyle = '#f0b84a';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 8, 30 * pulse, 15 * pulse, 0, 0, Math.PI * 2);
    ctx.stroke();
    // Bouncing marker.
    const my = y - 84 + Math.sin(t * 4.4) * 3.4;
    ctx.fillStyle = '#f0b84a';
    ctx.beginPath();
    ctx.moveTo(p.x - 8, my); ctx.lineTo(p.x + 8, my); ctx.lineTo(p.x, my + 11);
    ctx.closePath(); ctx.fill();
  }

  const scale = (c.boss ? 1.4 : 1.12) * (u.dead ? 1 - u.deathT * 0.25 : 1);
  if (spent) ctx.globalAlpha *= 0.62;
  if (u.flash > 0) {
    ctx.shadowColor = 'rgba(255,90,90,0.95)';
    ctx.shadowBlur = 22 * u.flash;
  }
  drawFigure(ctx, c, x, y, scale, u.face, t, {
    seed: u.bobSeed,
    raise: u.lunge,
    staffColor: u.cls === 'hexer' ? '#a8e0f0' : '#c89af0',
  });
  ctx.shadowBlur = 0;

  // Status pips.
  let pipX = x - 14;
  const pip = (color, glyph) => {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(pipX, y - 66 * scale, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1c1426';
    ctx.font = '700 9px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(glyph, pipX, y - 66 * scale + 3.2);
    pipX += 16;
  };
  if (alive(u)) {
    if (u.burn > 0) pip('#ff9a4a', '♨');
    if (u.frost > 0) pip('#a8e0f0', '❄');
    if (u.shieldPts > 0) pip('#8ff0b8', '⛨');
    if (u.guarding) pip('#f0b84a', '⛉');
  }

  // HP bar with name for heroes and the boss (hidden on the title backdrop).
  if (alive(u) && S.screen !== 'title') {
    const bw = c.boss ? 62 : 46;
    const bx = x - bw / 2, by = y - 62 * scale;
    ctx.fillStyle = 'rgba(16,8,20,0.78)';
    ctx.fillRect(bx - 1.5, by - 1.5, bw + 3, 8.6);
    const frac = Math.max(0, u.hp / u.maxHp);
    ctx.fillStyle = frac > 0.5 ? '#6ee6a0' : frac > 0.26 ? '#f0b84a' : '#ff6b7a';
    ctx.fillRect(bx, by, bw * frac, 5.6);
    if (u.shieldPts > 0) {
      ctx.fillStyle = '#a8e0f0';
      ctx.fillRect(bx + bw * frac, by, Math.min(bw * (1 - frac), u.shieldPts * 2), 5.6);
    }
    if (u.side === 'hero' || c.boss) {
      ctx.font = '700 11.5px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(20,10,24,0.85)';
      ctx.strokeText(u.name, x, by - 5);
      ctx.fillStyle = c.boss ? '#ffb0b8' : '#eaf6ff';
      ctx.fillText(u.name, x, by - 5);
    }
  }
  ctx.restore();
}

function highlightDiamond(ctx, S, x, y, fill, stroke) {
  const pts = diamond(S.map, x, y);
  const inset = pts.map((p) => {
    const c = iso(S.map, x, y);
    return { x: c.x + (p.x - c.x) * 0.92, y: c.y + (p.y - c.y) * 0.92 };
  });
  poly(ctx, inset, fill);
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(inset[0].x, inset[0].y);
    for (let i = 1; i < 4; i++) ctx.lineTo(inset[i].x, inset[i].y);
    ctx.closePath();
    ctx.stroke();
  }
}

export function drawBoard(ctx, S, t) {
  const rows = S.map.rows.length, cols = S.map.rows[0].length;
  // Tiles back-to-front.
  for (let sum = 0; sum <= cols + rows - 2; sum++) {
    for (let x = 0; x < cols; x++) {
      const y = sum - x;
      if (y < 0 || y >= rows) continue;
      drawTile(ctx, S, x, y, t);
    }
  }

  // Movement range.
  if (S.moveTiles && S.selected && !S.selected.moved && S.phase === 'player') {
    for (const node of S.moveTiles.values()) {
      if (node.x === S.selected.x && node.y === S.selected.y) continue;
      highlightDiamond(ctx, S, node.x, node.y, PAL.moveTile, 'rgba(160,225,255,0.75)');
    }
  }
  // Attack / ability target tiles.
  if (S.targetTiles) {
    const fill = S.mode === 'target-ability' && S.selected?.cls === 'warden'
      ? PAL.healTile : PAL.atkTile;
    for (const tile of S.targetTiles) {
      highlightDiamond(ctx, S, tile.x, tile.y, fill, 'rgba(255,200,200,0.8)');
    }
  }
  // Reachable enemies pulse even before choosing Attack.
  if (S.selected && S.phase === 'player' && !S.selected.acted && S.mode === 'idle') {
    for (const u of S.units) {
      if (!alive(u) || u.side === 'hero') continue;
      const d = Math.abs(u.x - S.selected.x) + Math.abs(u.y - S.selected.y);
      const r = clsOf(S.selected).range;
      if (d >= r[0] && d <= r[1]) {
        const pulse = 0.55 + 0.45 * Math.sin(t * 5.4);
        highlightDiamond(ctx, S, u.x, u.y, `rgba(232,74,95,${0.34 * pulse})`, '#ff8a9a');
      }
    }
  }
  // Path preview dots.
  if (S.pathPreview && S.pathPreview.length > 1) {
    ctx.fillStyle = '#fff0c8';
    for (const p of S.pathPreview.slice(1)) {
      const c = iso(S.map, p.x, p.y);
      ctx.beginPath(); ctx.arc(c.x, c.y, 4, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Hover / keyboard cursor.
  const cur = S.hover || S.cursor;
  if (cur && S.screen === 'battle') {
    const pts = diamond(S.map, cur.x, cur.y);
    ctx.strokeStyle = 'rgba(255,240,200,0.95)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < 4; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    ctx.stroke();
  }

  // Units sorted by depth (front units draw last).
  const sorted = [...S.units].sort((a, b) => (a.px + a.py) - (b.px + b.py));
  for (const u of sorted) {
    if (u.dead && u.deathT >= 1) continue;
    drawUnit(ctx, S, u, t);
  }

  drawFx(ctx, S.fx);

  // Vignette to focus the board.
  const v = ctx.createRadialGradient(640, 380, 320, 640, 380, 820);
  v.addColorStop(0, 'rgba(16,6,22,0)');
  v.addColorStop(1, 'rgba(16,6,22,0.42)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);
}

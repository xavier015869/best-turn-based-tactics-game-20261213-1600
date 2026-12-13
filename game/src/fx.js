// Particles, projectiles, floating combat text and screen shake.
// Pure presentation: the engine spawns effects, render.js draws them.

import { vrand } from './rng.js';

export function makeFx() {
  return { particles: [], floaters: [], projectiles: [], shake: 0, flashes: [] };
}

export function burst(fx, x, y, opts = {}) {
  const {
    n = 16, colors = ['#ffb84a', '#ff7a3c', '#fff0c8'], speed = 130,
    life = 0.7, size = 3.4, gravity = 260, up = -60, drag = 1.6,
  } = opts;
  for (let i = 0; i < n; i++) {
    const a = vrand() * Math.PI * 2;
    const v = speed * (0.3 + vrand() * 0.9);
    fx.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6 + up,
      life: life * (0.5 + vrand() * 0.8), maxLife: life,
      size: size * (0.5 + vrand()), color: colors[Math.floor(vrand() * colors.length)],
      gravity, drag,
    });
  }
}

export function ring(fx, x, y, color = '#f0b84a', maxR = 90) {
  fx.flashes.push({ x, y, r: 6, maxR, life: 0.45, maxLife: 0.45, color });
}

export function floater(fx, x, y, text, color = '#fff0c8', big = false) {
  fx.floaters.push({ x, y, text, color, big, life: 1.25, maxLife: 1.25 });
}

export function projectile(fx, from, to, kind, onArrive) {
  fx.projectiles.push({
    x0: from.x, y0: from.y, x1: to.x, y1: to.y, t: 0,
    dur: kind === 'meteor' ? 0.55 : 0.34, kind, onArrive,
  });
}

export function updateFx(fx, dt) {
  fx.shake = Math.max(0, fx.shake - dt * 26);
  for (const p of fx.particles) {
    p.life -= dt;
    p.vy += p.gravity * dt;
    const d = Math.max(0, 1 - p.drag * dt);
    p.vx *= d; p.vy *= d;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  fx.particles = fx.particles.filter((p) => p.life > 0);
  for (const f of fx.floaters) { f.life -= dt; f.y -= 34 * dt; }
  fx.floaters = fx.floaters.filter((f) => f.life > 0);
  for (const f of fx.flashes) { f.life -= dt; f.r += (f.maxR - f.r) * dt * 9; }
  fx.flashes = fx.flashes.filter((f) => f.life > 0);
  for (const pr of fx.projectiles) {
    pr.t += dt / pr.dur;
    if (pr.t >= 1 && !pr.done) { pr.done = true; pr.onArrive && pr.onArrive(); }
  }
  fx.projectiles = fx.projectiles.filter((p) => !p.done);
}

export function drawFx(ctx, fx) {
  for (const f of fx.flashes) {
    const a = Math.max(0, f.life / f.maxLife);
    ctx.save();
    ctx.globalAlpha = a * 0.8;
    ctx.strokeStyle = f.color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(f.x, f.y, f.r, f.r * 0.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  for (const pr of fx.projectiles) {
    const t = Math.min(1, pr.t);
    const arc = pr.kind === 'arrow' ? 46 : pr.kind === 'bolt' ? 26 : 0;
    const x = pr.x0 + (pr.x1 - pr.x0) * t;
    const y = pr.y0 + (pr.y1 - pr.y0) * t - Math.sin(t * Math.PI) * arc;
    ctx.save();
    if (pr.kind === 'arrow') {
      const ang = Math.atan2(pr.y1 - pr.y0, pr.x1 - pr.x0);
      ctx.translate(x, y);
      ctx.rotate(ang);
      ctx.strokeStyle = '#f3e3c2';
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(-11, 0); ctx.lineTo(9, 0); ctx.stroke();
      ctx.fillStyle = '#e8e0c8';
      ctx.beginPath(); ctx.moveTo(9, -3.4); ctx.lineTo(15, 0); ctx.lineTo(9, 3.4); ctx.fill();
      ctx.fillStyle = '#e84a5f';
      ctx.beginPath(); ctx.moveTo(-11, 0); ctx.lineTo(-16, -4); ctx.lineTo(-15, 0); ctx.lineTo(-16, 4); ctx.fill();
    } else if (pr.kind === 'meteor') {
      const g = ctx.createRadialGradient(x, y, 2, x, y, 26);
      g.addColorStop(0, '#fff6d8');
      g.addColorStop(0.4, '#ffb84a');
      g.addColorStop(1, 'rgba(198,61,34,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, 26, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#5c2c1a';
      ctx.beginPath(); ctx.arc(x, y, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ff9a4a';
      ctx.beginPath(); ctx.arc(x - 3, y - 3, 5, 0, Math.PI * 2); ctx.fill();
    } else { // magic bolt
      const color = pr.kind === 'frost' ? '#a8e0f0' : '#c89af0';
      const g = ctx.createRadialGradient(x, y, 1, x, y, 15);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.5, color);
      g.addColorStop(1, 'rgba(120,80,220,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, 15, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  for (const p of fx.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life / p.maxLife * 1.6));
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  for (const f of fx.floaters) {
    const a = Math.max(0, Math.min(1, f.life / f.maxLife * 2));
    ctx.save();
    ctx.globalAlpha = a;
    ctx.font = `800 ${f.big ? 30 : 21}px Georgia, 'Times New Roman', serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(20,10,24,0.85)';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
    ctx.restore();
  }
}

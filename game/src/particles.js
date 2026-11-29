// Ember Clash — hit feedback: sparks, impact stars, dust, embers.
// The hit has to read at a glance, so sparks are big, bright and
// star-shaped, and every hit plants an impact star at the contact point.

export class Particles {
  constructor() {
    this.list = [];
  }

  clear() { this.list.length = 0; }

  add(p) { this.list.push(p); }

  burst(x, y, n, color, speed, size, life, kind) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.4 + Math.random() * 0.8);
      this.list.push({
        kind: kind || 'spark', x, y,
        vx: Math.cos(a) * s, vy: Math.sin(a) * s - speed * 0.25,
        t: 0, life: life * (0.6 + Math.random() * 0.7),
        size: size * (0.7 + Math.random() * 0.6),
        color, rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 14,
      });
    }
  }

  // The big one: a starburst plus an impact star that pops at the hit.
  hitBurst(x, y, heavy, color) {
    this.burst(x, y, heavy ? 22 : 14, color || '#ffd34d', heavy ? 520 : 380, heavy ? 9 : 6, 0.42, 'spark');
    this.burst(x, y, 6, '#ffffff', 240, 5, 0.3, 'spark');
    this.list.push({ kind: 'star', x, y, vx: 0, vy: 0, t: 0, life: 0.28, size: heavy ? 46 : 32, color: color || '#ffd34d', rot: 0.4, vr: 6 });
    this.list.push({ kind: 'ring', x, y, vx: 0, vy: 0, t: 0, life: 0.3, size: 12, color: '#ffffff', rot: 0, vr: 0 });
  }

  blockBurst(x, y) {
    this.burst(x, y, 8, '#9fd8ff', 260, 5, 0.25, 'spark');
    this.list.push({ kind: 'ring', x, y, vx: 0, vy: 0, t: 0, life: 0.22, size: 10, color: '#9fd8ff', rot: 0, vr: 0 });
  }

  dust(x, y, n) {
    for (let i = 0; i < (n || 6); i++) {
      this.list.push({
        kind: 'dust', x: x + (Math.random() - 0.5) * 50, y: y + 2,
        vx: (Math.random() - 0.5) * 120, vy: -20 - Math.random() * 50,
        t: 0, life: 0.5 + Math.random() * 0.3, size: 7 + Math.random() * 8,
        color: '#c9a06a', rot: 0, vr: 0,
      });
    }
  }

  embers(x, y) {
    this.list.push({
      kind: 'ember', x, y, vx: (Math.random() - 0.5) * 40, vy: -60 - Math.random() * 60,
      t: 0, life: 0.7, size: 4 + Math.random() * 4, color: '#ff9a3d', rot: 0, vr: 0,
    });
  }

  update(dt) {
    for (const p of this.list) {
      p.t += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      if (p.kind === 'spark') p.vy -= 300 * dt;
      if (p.kind === 'dust') { p.vy += 60 * dt; p.vx *= 0.96; }
      if (p.kind === 'ember') p.vy -= 40 * dt;
    }
    this.list = this.list.filter((p) => p.t < p.life && p.y > -40);
  }

  draw(ctx, toScreen, zoom) {
    for (const p of this.list) {
      const a = 1 - p.t / p.life;
      const [sx, sy] = toScreen(p.x, p.y);
      if (p.kind === 'star') {
        const s = p.size * zoom * (1 + (p.t / p.life) * 0.9);
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(p.rot);
        ctx.globalAlpha = a;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const ang = (i / 8) * Math.PI * 2;
          const r = i % 2 === 0 ? s : s * 0.38;
          ctx[i === 0 ? 'moveTo' : 'lineTo'](Math.cos(ang) * r, Math.sin(ang) * r);
        }
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(0, 0, s * 0.22, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      } else if (p.kind === 'ring') {
        const r = (p.size + (p.t / p.life) * 46) * zoom;
        ctx.save();
        ctx.globalAlpha = a * 0.9;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 3 * zoom;
        ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      } else if (p.kind === 'dust') {
        ctx.save();
        ctx.globalAlpha = a * 0.5;
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(sx, sy, p.size * zoom * (1 + p.t), 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      } else if (p.kind === 'ember') {
        ctx.save();
        ctx.globalAlpha = a;
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(sx, sy, p.size * zoom, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      } else {
        // spark: a short bright streak along its velocity
        ctx.save();
        ctx.globalAlpha = a;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(2, p.size * 0.45 * zoom);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx - p.vx * 0.03 * zoom, sy - p.vy * 0.03 * zoom);
        ctx.stroke();
        ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
  }
}

// Ember Clash — special-move projectiles: Pip's ember orb and Bram's
// lobbed boulder. They fly, arc, clash with each other, and are blocked
// or hit like any strike. Gravity bends the boulder's arc.

import { WORLD } from './config.js';

export class Projectile {
  constructor(owner, def) {
    this.owner = owner;
    this.kind = def.kind;             // 'ember' | 'boulder'
    this.x = owner.x + owner.facing * 58;
    this.y = 92;
    this.vx = owner.facing * def.speed;
    this.vy = def.kind === 'boulder' ? 240 : 0;
    this.damage = def.damage;
    this.radius = def.radius;
    this.arc = def.arc || 0;         // gravity on this projectile only
    this.dead = false;
    this.spin = 0;
    this.life = 2.4;
  }

  update(dt, match) {
    this.life -= dt;
    if (this.life <= 0) { this.dead = true; return; }
    this.vy -= this.arc * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.spin += dt * 9;
    if (this.y < this.radius) { this.y = this.radius; this.vy = Math.abs(this.vy) * 0.45; }
    if (this.x < 0 || this.x > WORLD.width) { this.dead = true; return; }
    const foe = match.foeOf(this.owner);
    if (foe && foe.state !== 'ko') {
      const dx = foe.x - this.x;
      const dy = (foe.y + 74) - this.y;
      if (Math.abs(dx) < this.radius + 34 && Math.abs(dy) < 92) {
        this.dead = true;
        const wasBlocked = foe.state === 'block' && foe.onGround;
        foe.takeHit(
          { kind: 'special', damage: this.damage, knock: 240, hitstop: 0.08, meter: 10 },
          this.owner, match,
        );
        if (wasBlocked) match.spawnBlockSpark(foe, this.owner);
      }
    }
  }

  draw(ctx, toScreen) {
    const [sx, sy] = toScreen(this.x, this.y);
    if (this.kind === 'ember') {
      const r = this.radius + Math.sin(this.spin * 2) * 2;
      const g = ctx.createRadialGradient(sx, sy, 2, sx, sy, r * 2.1);
      g.addColorStop(0, 'rgba(255,243,176,0.95)');
      g.addColorStop(0.4, 'rgba(255,160,60,0.85)');
      g.addColorStop(1, 'rgba(255,80,20,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(sx, sy, r * 2.1, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff3b0';
      ctx.beginPath(); ctx.arc(sx, sy, r * 0.55, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(this.spin);
      ctx.fillStyle = '#8d8578';
      ctx.beginPath();
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        const rr = this.radius * (0.85 + (i % 2) * 0.25);
        ctx[i === 0 ? 'moveTo' : 'lineTo'](Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#6b6357';
      ctx.beginPath(); ctx.arc(-5, -4, 5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }
}

// Two projectiles meeting mid-air cancel each other in a burst of sparks.
export function clashProjectiles(list, match) {
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j];
      if (a.owner === b.owner || a.dead || b.dead) continue;
      if (Math.abs(a.x - b.x) < 40 && Math.abs(a.y - b.y) < 40) {
        a.dead = b.dead = true;
        match.spawnClash((a.x + b.x) / 2, (a.y + b.y) / 2);
      }
    }
  }
}

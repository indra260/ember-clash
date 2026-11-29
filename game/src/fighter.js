// Ember Clash — one fighter: state machine, attacks, damage, meter.
// States: idle, walk, jump, attack, block, hit, blockstun, ko, win.
// The fighter never decides anything here; the match hands it an intent
// (from a human or the AI) and it acts on it.

import { WORLD, MOVES, FIGHTERS } from './config.js';
import { stepBody, applyFriction, inReach } from './physics.js';

let nextId = 1;

export class Fighter {
  constructor(which, side) {
    this.which = which;              // 'pip' | 'bram'
    this.def = FIGHTERS[which];
    this.id = nextId++;
    this.side = side;                // 1 = left (P1), 2 = right (P2)
    this.facing = side === 1 ? 1 : -1;
    this.reset(side === 1 ? 520 : WORLD.width - 520);
    this.roundsWon = 0;
    this.ai = null;                  // set by the match for CPU control
    this.walkPhase = Math.random() * 6;
    this.attackHasHit = false;
    this.specialTimer = 0;
  }

  reset(x) {
    this.x = x;
    this.y = 0;
    this.vx = 0;
    this.vy = 0;
    this.onGround = true;
    this.justLanded = false;
    this.hp = this.def.hp;
    this.meter = 0;
    this.state = 'idle';
    this.stateT = 0;
    this.attackKind = null;
    this.attackT = 0;
    this.hitstun = 0;
    this.blockstun = 0;
    this.flash = 0;                  // hit tint, 0..1 (never a white bleach)
    this.koBounce = 0;
    this.winT = 0;
    this.specialTimer = 0;
  }

  get busy() {
    return this.state === 'attack' || this.state === 'hit' ||
      this.state === 'blockstun' || this.state === 'ko' || this.state === 'win';
  }

  moveData(kind) {
    const base = MOVES[kind];
    const dmg = kind === 'heavy' ? this.def.heavyDamage : base.damage;
    return { ...base, damage: dmg };
  }

  // Start an attack if the fighter is free to act.
  tryAttack(kind, match) {
    if (this.busy || this.state === 'block') return false;
    if (kind === 'special') {
      if (this.meter < WORLD.specialCost || this.specialTimer > 0) return false;
      this.meter -= WORLD.specialCost;
      this.specialTimer = this.def.special.cooldown;
    }
    const data = this.moveData(kind);
    this.state = 'attack';
    this.attackKind = kind;
    this.attackT = 0;
    this.attackHasHit = false;
    this.stateT = 0;
    if (kind === 'special') {
      match.spawnProjectile(this);
      match.sfx.special();
    } else {
      match.sfx.swing();
    }
    return true;
  }

  // Resolve damage from an incoming strike. Returns 'hit' | 'blocked'.
  takeHit(att, foe, match) {
    if (this.state === 'ko') return 'none';
    const blocking = this.state === 'block' && this.onGround && this.facing !== foe.facing;
    if (blocking) {
      this.hp = Math.max(1, this.hp - 1); // chip: a block never kills
      this.state = 'blockstun';
      this.blockstun = att.kind === 'heavy' ? 0.28 : 0.16;
      this.stateT = 0;
      this.vx = foe.facing * 140;
      this.meter = Math.min(WORLD.maxMeter, this.meter + 4);
      match.sfx.block();
      match.spawnBlockSpark(this, foe);
      return 'blocked';
    }
    this.hp = Math.max(0, this.hp - att.damage);
    this.state = 'hit';
    this.hitstun = att.kind === 'heavy' ? 0.34 : 0.22;
    this.stateT = 0;
    this.flash = 1;
    this.vx = foe.facing * att.knock;
    if (!this.onGround) this.vy = Math.max(this.vy, 120);
    this.meter = Math.min(WORLD.maxMeter, this.meter + 5);
    foe.meter = Math.min(WORLD.maxMeter, foe.meter + att.meter);
    match.sfx.hit(att.kind !== 'light');
    match.addHitstop(att.hitstop);
    match.addShake(att.kind === 'heavy' ? 0.55 : 0.3);
    match.spawnHitFx(this, foe, att);
    if (this.hp <= 0) match.onKnockout(this, foe);
    return 'hit';
  }

  update(dt, intent, foe, match) {
    this.stateT += dt;
    this.flash = Math.max(0, this.flash - dt * 3.2);
    this.specialTimer = Math.max(0, this.specialTimer - dt);
    if (this.justLanded) {
      this.justLanded = false;
      if (this.state !== 'ko' && this.state !== 'win') match.sfx.land();
      match.spawnDust(this.x, 0);
    }

    switch (this.state) {
      case 'ko': {
        // A knocked-out fighter still falls under gravity (stepBody below)
        // and bounces once, softly, on the ground — never floats.
        if (this.onGround && Math.abs(this.vy) < 1 && this.koBounce < 1) this.koBounce++;
        break;
      }
      case 'win': {
        this.winT += dt;
        this.vx = 0;
        break;
      }
      case 'hit': {
        this.hitstun -= dt;
        if (this.hitstun <= 0 && this.hp > 0) { this.state = 'idle'; this.stateT = 0; }
        break;
      }
      case 'blockstun': {
        this.blockstun -= dt;
        if (this.blockstun <= 0) { this.state = 'idle'; this.stateT = 0; }
        break;
      }
      case 'attack': {
        this.attackT += dt;
        const data = this.moveData(this.attackKind);
        const total = (data.startup + data.active + data.recovery) / 60;
        const activeStart = data.startup / 60;
        const activeEnd = (data.startup + data.active) / 60;
        // Anti-air: a heavy thrown while the foe is jumping in close
        // rises into an uppercut instead of swinging at empty air.
        const foeAbove = foe.y > 60 && Math.abs(foe.x - this.x) < 200;
        if (this.attackKind === 'heavy' && foeAbove && this.onGround) {
          if (this.attackT >= activeStart && this.attackT < activeEnd && !this.attackHasHit) {
            this.vy = 520; this.onGround = false;
          }
        }
        if (!this.attackHasHit && this.attackT >= activeStart && this.attackT < activeEnd && this.attackKind !== 'special') {
          const reach = data.reach;
          if (inReach(this, foe, reach)) {
            this.attackHasHit = true;
            foe.takeHit({ ...data, kind: this.attackKind }, this, match);
          }
        }
        // Air attacks keep falling: gravity is applied by stepBody below,
        // in this state exactly like every other state.
        if (this.attackT >= total) {
          this.state = 'idle';
          this.stateT = 0;
          this.attackKind = null;
        }
        break;
      }
      case 'block': {
        this.vx = 0;
        if (!intent.block) { this.state = 'idle'; this.stateT = 0; }
        break;
      }
      default: { // idle, walk, jump — free to act
        if (this.onGround) {
          if (intent.block) { this.state = 'block'; this.stateT = 0; this.vx = 0; break; }
          if (intent.jump) {
            this.vy = this.def.jumpVel;
            this.onGround = false;
            this.state = 'jump';
            this.stateT = 0;
            match.sfx.jump();
            match.spawnDust(this.x, 0);
            break;
          }
          if (intent.special && this.tryAttack('special', match)) break;
          if (intent.heavy && this.tryAttack('heavy', match)) break;
          if (intent.light && this.tryAttack('light', match)) break;
          const dir = (intent.right ? 1 : 0) - (intent.left ? 1 : 0);
          if (dir !== 0) {
            this.state = 'walk';
            this.vx = dir * this.def.speed;
            this.walkPhase += dt * 11;
            if (dir !== this.facing && Math.abs(foe.x - this.x) > 200) this.facing = dir;
          } else {
            this.state = 'idle';
            this.vx = 0;
          }
        } else {
          // Airborne: steering stays, and an air attack is allowed —
          // gravity still pulls through the whole attack (see stepBody).
          if (intent.light && this.attackKind === null) {
            this.state = 'attack';
            this.attackKind = 'air';
            this.attackT = 0;
            this.attackHasHit = false;
            match.sfx.swing();
          }
          const dir = (intent.right ? 1 : 0) - (intent.left ? 1 : 0);
          this.vx = dir * this.def.speed * 0.85 + (this.vx * 0.15);
          if (intent.heavy && this.attackKind === null) {
            this.state = 'attack';
            this.attackKind = 'air';
            this.attackT = 0;
            this.attackHasHit = false;
            this.vy = Math.min(this.vy, 60);
            match.sfx.swing();
          }
        }
      }
    }

    // Face the foe whenever free on the ground.
    if (this.onGround && !this.busy && this.state !== 'block') {
      this.facing = foe.x >= this.x ? 1 : -1;
    }
    if (this.state === 'walk' || this.state === 'idle') applyFriction(this, dt, 0);
    if (this.state === 'hit' || this.state === 'blockstun') applyFriction(this, dt, 900);
    if (this.state === 'ko') applyFriction(this, dt, 700); // slide, then settle
    stepBody(this, dt);
  }

  // Pose the renderer reads: lean, crouch, limb angles and whether lying.
  pose() {
    const p = { lean: 0, armF: 0, armB: 0, legF: 0, legB: 0, crouch: 0, lying: false, jump: !this.onGround };
    switch (this.state) {
      case 'walk': p.legF = Math.sin(this.walkPhase) * 0.5; p.legB = -Math.sin(this.walkPhase) * 0.5; p.lean = 0.12; break;
      case 'jump': p.legF = 0.5; p.legB = -0.4; p.armF = -0.9; break;
      case 'attack': {
        const d = this.moveData(this.attackKind || 'light');
        const t = this.attackT / ((d.startup + d.active + d.recovery) / 60);
        if (this.attackKind === 'light') { p.armF = -1.5 + t * 0.4; p.lean = 0.25; }
        else if (this.attackKind === 'heavy') { p.armF = -2.2 + t * 0.8; p.armB = 0.9; p.lean = 0.35; }
        else if (this.attackKind === 'air') { p.legF = 1.1; p.legB = -0.6; p.lean = 0.3; }
        else { p.armF = -1.2; p.armB = -1.2; p.lean = 0.15; }
        break;
      }
      case 'block': p.armF = -1.1; p.armB = -1.1; p.crouch = 0.25; p.lean = -0.12; break;
      case 'hit': p.lean = -0.45; p.armF = 0.9; p.armB = 0.7; break;
      case 'ko': p.lying = true; break;
      case 'win': p.armF = -1.5; p.armB = -2.1; p.lean = -0.08; break;
      default: p.lean = 0.05; p.armF = Math.sin(this.stateT * 2.2 + this.id) * 0.08; break;
    }
    return p;
  }
}

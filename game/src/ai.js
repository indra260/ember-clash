// Ember Clash — the autopilot brain: whiff-punish, anti-air, spacing and
// meter discipline. It thinks in short plans, re-decided a few times a
// second, and it never spends meter on a guess.

import { WORLD } from './config.js';

export class Brain {
  constructor(skill) {
    this.skill = skill ?? 0.72; // 0..1: reaction speed and mistake rate
    this.thinkT = 0;
    this.plan = 'approach';
    this.planT = 0;
    this.holdBlock = 0;
    this.jumpInAt = 0;
  }

  // Returns an intent shaped exactly like the keyboard player's.
  decide(me, foe, match, dt) {
    this.thinkT -= dt;
    this.planT -= dt;
    this.holdBlock = Math.max(0, this.holdBlock - dt);
    const dx = foe.x - me.x;
    const adx = Math.abs(dx);
    const dir = dx >= 0 ? 1 : -1;
    const intent = { left: false, right: false, toward: false, away: false, block: false, jump: false, light: false, heavy: false, special: false };

    if (me.state === 'ko' || me.state === 'win') return intent;

    // Re-think on a schedule: faster when skilled, slower when green.
    if (this.thinkT <= 0) {
      this.thinkT = 0.12 + (1 - this.skill) * 0.14;
      this.pickPlan(me, foe, adx, dir, match);
    }

    // Whiff-punish: the foe just swung at air and is still recovering.
    const foeWhiffed = foe.state === 'attack' && foe.attackT > 0.28 && adx < 260;
    if (foeWhiffed && me.state !== 'attack') {
      intent.toward = true;
      if (adx < 130) intent.heavy = true;
      return this.finish(intent, dir);
    }

    // Anti-air: the foe is jumping in — meet them with a rising heavy.
    const foeJumpingIn = foe.y > 50 && foe.vy < 200 && adx < 190;
    if (foeJumpingIn && me.onGround && me.state !== 'attack') {
      if (adx < 130) { intent.heavy = true; return this.finish(intent, dir); }
      intent.away = true; // too close to stuff it: give ground, then punish the landing
      return this.finish(intent, dir);
    }

    // Defence: the foe is mid-swing in range — block, don't trade blindly.
    const foeSwinging = foe.state === 'attack' && foe.attackT < 0.22 && adx < 150;
    if (foeSwinging && Math.random() < 0.55 * this.skill + 0.2) {
      intent.block = true;
      return this.finish(intent, dir);
    }

    // Meter discipline: a special only when it is likely to land — the
    // foe is recovering, walking in, or low on health — never at full
    // screen into a block, never the instant the meter fills.
    const specialReady = me.meter >= WORLD.specialCost && me.specialTimer <= 0;
    const specialOpening = foe.state === 'hit' || foe.state === 'blockstun' ||
      (foe.state === 'walk' && adx > 200 && adx < 560) ||
      (foe.hp <= 22 && adx < 520 && foe.state !== 'block');
    if (specialReady && specialOpening && me.onGround && Math.random() < 0.8) {
      intent.special = true;
      return this.finish(intent, dir);
    }

    // Jump-in: occasionally leap at a mid-range foe with an air kick.
    if (this.plan === 'jumpin' && me.onGround && me.state !== 'attack') {
      intent.jump = true;
      this.plan = 'approach';
      this.jumpInAt = match.time;
    }
    if (!me.onGround && match.time - this.jumpInAt < 0.55 && adx < 150) intent.light = true;

    // Spacing: close the gap, or hold the sweet spot for the heavy.
    const sweet = me.which === 'pip' ? 100 : 120;
    if (this.plan === 'retreat') {
      intent.away = true;
    } else if (adx > sweet + 30) {
      intent.toward = true;
    } else if (adx < sweet - 45) {
      intent.away = true;
    } else if (me.onGround && me.state !== 'attack') {
      // In range: poke. Lights to check, heavies when the foe is open.
      const r = Math.random();
      if (foe.state === 'hit' || foe.state === 'blockstun') intent.heavy = true;
      else if (r < 0.3) intent.light = true;
      else if (r < 0.42) intent.heavy = true;
      else if (r < 0.5) intent.block = true; // bait: show a guard, then punish
    }
    return this.finish(intent, dir);
  }

  pickPlan(me, foe, adx, dir, match) {
    if (this.planT > 0) return;
    this.planT = 0.5 + Math.random() * 0.7;
    const r = Math.random();
    if (foe.hp < me.hp && adx > 420 && r < 0.4) this.plan = 'jumpin';
    else if (me.hp < 30 && r < 0.35) this.plan = 'retreat';
    else if (adx < 90 && r < 0.3) this.plan = 'retreat';
    else this.plan = 'approach';
  }

  // Fill the derived fields (left/right/toward/away) from the chosen side.
  finish(intent, dir) {
    if (intent.toward) { if (dir > 0) intent.right = true; else intent.left = true; }
    if (intent.away) { if (dir > 0) intent.left = true; else intent.right = true; }
    return intent;
  }
}

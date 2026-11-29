// Ember Clash — the one physics rule everything obeys, and the shared
// movement helpers. The rule that matters: gravity applies EVERY frame a
// fighter is airborne — while attacking in the air, while knocked out,
// while winning. Nothing ever hangs frozen in the sky.

import { WORLD } from './config.js';

// Integrate one body for a step. `b` carries x, y (height above ground),
// vx, vy and onGround. Gravity runs whenever y > 0 OR vy != 0, in every
// state: idle, attacking, hit, KO, victory. Landing snaps to the ground.
export function stepBody(b, dt) {
  const wasAirborne = !b.onGround;
  b.vy -= WORLD.gravity * dt;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  if (b.y <= 0) {
    b.y = 0;
    const landedHard = wasAirborne && b.vy < -520;
    b.vy = 0;
    if (!b.onGround) b.justLanded = landedHard;
    b.onGround = true;
  } else {
    b.onGround = false;
  }
  // Stage walls: nobody leaves the arena, nobody walks through the other.
  const margin = WORLD.fighterHalfWidth;
  if (b.x < margin) { b.x = margin; if (b.vx < 0) b.vx = 0; }
  if (b.x > WORLD.width - margin) { b.x = WORLD.width - margin; if (b.vx > 0) b.vx = 0; }
}

// Ground friction: horizontal speed decays toward zero when nothing drives it.
export function applyFriction(b, dt, rate) {
  const dec = (rate || WORLD.walkFriction) * dt;
  if (b.vx > 0) b.vx = Math.max(0, b.vx - dec);
  else if (b.vx < 0) b.vx = Math.min(0, b.vx + dec);
}

// Keep two fighters from overlapping: push them apart on the ground plane.
export function separate(a, b) {
  const min = WORLD.fighterHalfWidth * 2 - 6;
  const dx = b.x - a.x;
  const adx = Math.abs(dx);
  if (adx >= min || a.y > 4 || b.y > 4) return;
  const push = (min - adx) / 2;
  const dir = dx >= 0 ? 1 : -1;
  a.x -= dir * push;
  b.x += dir * push;
  const m = WORLD.fighterHalfWidth;
  a.x = Math.max(m, Math.min(WORLD.width - m, a.x));
  b.x = Math.max(m, Math.min(WORLD.width - m, b.x));
}

// True when the attacker can reach the defender with a move of this reach:
// in front, roughly the same height, inside the move's range.
export function inReach(att, def, reach) {
  const dx = (def.x - att.x) * att.facing;
  if (dx < -20 || dx > reach) return false;
  return Math.abs(def.y - att.y) < 120;
}

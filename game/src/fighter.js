// Ember Clash — fighter.js
// One job: one fighter's body — state machine, physics, and the moves it can do.
// Gravity runs on every airborne frame in every state (a fighter never hangs in
// the air because it got hit while jumping).

import { FIGHTERS, MOVES, GRAVITY, FLOOR_Y, MAX_METER, SPECIAL_COST } from './config.js';

export function makeFighter(id, x, facing) {
  const def = FIGHTERS[id];
  return {
    id,
    def,
    x,
    y: FLOOR_Y,
    vx: 0,
    vy: 0,
    facing, // 1 faces right, -1 faces left
    state: 'idle',
    stateFrame: 0,
    move: null,
    moveName: null,
    health: 100,
    meter: 0,
    roundsWon: 0,
    blocking: false,
    grounded: true,
    flash: 0, // amber hit-flash frames left
    hasHit: false,
    comboTaken: 0,
    surgeAnnounced: false,
    walkPhase: 0,
    wins: 0,
  };
}

export function fighterWidth(f) {
  return f.def.width;
}

export function fighterHeight(f) {
  return f.def.height;
}

// The hurtbox: where this fighter can be hit right now.
export function hurtbox(f) {
  const w = f.def.width;
  const h = f.state === 'down' || f.state === 'ko' ? 46 : f.def.height;
  return { x: f.x - w / 2, y: f.y - h, w, h };
}

// The active hitbox of the move in progress, or null.
export function activeHitbox(f) {
  if (f.state !== 'attack' || !f.move) return null;
  const m = f.move;
  const age = f.stateFrame - m.startup;
  if (age < 0 || age >= m.active) return null;
  const reach = m.reach + (m.shockwave ? 40 : 0);
  const front = f.x + (f.facing * f.def.width) / 2;
  return {
    x: f.facing === 1 ? front : front - reach,
    y: f.y - f.def.height - 6,
    w: reach,
    h: f.def.height * 0.72,
  };
}

function startMove(f, name) {
  const table = MOVES[f.id];
  const move = table[name];
  if (!move) return false;
  if (name === 'special' && f.meter < SPECIAL_COST) return false;
  if (name === 'special') f.meter -= SPECIAL_COST;
  f.move = move;
  f.moveName = name;
  f.state = 'attack';
  f.stateFrame = 0;
  f.hasHit = false;
  f.spawned = false;
  f.vx = 0;
  if (move.lunge) f.vx = f.facing * move.lunge;
  return true;
}

// Cancel rules: a light can chain into a heavy, and any normal can cancel into
// the special. Cancels keep the fight flowing instead of stopping after one hit.
function tryCancel(f, buffer, frame) {
  if (f.state !== 'attack' || !f.move) return false;
  const age = f.stateFrame;
  const m = f.move;
  if (age < m.startup + m.active) return false; // still in the hitting part
  if (f.moveName === 'jab' && buffer.take('heavy')) return startMove(f, 'heavy');
  if (f.moveName !== 'special' && buffer.take('special')) return startMove(f, 'special');
  return false;
}

export function updateFighter(f, buffer, opponent, frame, events) {
  f.stateFrame++;
  if (f.flash > 0) f.flash--;

  // --- physics: gravity every airborne frame, in every state ---
  if (!f.grounded) {
    f.vy += GRAVITY;
    f.y += f.vy;
    if (f.y >= FLOOR_Y) {
      f.y = FLOOR_Y;
      f.vy = 0;
      f.grounded = true;
      if (f.state === 'launched') {
        f.state = 'down';
        f.stateFrame = 0;
        events.push({ type: 'land', fighter: f });
      } else if (f.state === 'jump') {
        f.state = 'idle';
        f.stateFrame = 0;
        events.push({ type: 'land', fighter: f });
      }
    }
  }
  f.x += f.vx;
  if (f.state !== 'attack' || !f.move || !f.move.lunge) {
    f.vx *= 0.6;
    if (Math.abs(f.vx) < 0.2) f.vx = 0;
  }
  // Stay on the stage.
  if (f.x < 70) f.x = 70;
  if (f.x > 1210) f.x = 1210;

  // --- state machine ---
  switch (f.state) {
    case 'idle':
    case 'walk': {
      // Face the opponent, always.
      f.facing = opponent.x >= f.x ? 1 : -1;
      if (buffer) {
        // Down + heavy is the launcher (Tail Sweep / Claw Uppercut): check it
        // before a plain heavy, or the heavy would eat the press.
        if (buffer.held('block') && buffer.take('heavy')) {
          startMove(f, 'sweep');
          events.push({ type: 'sound', name: 'sweep' });
          break;
        }
        if (buffer.take('light')) { startMove(f, 'jab'); events.push({ type: 'sound', name: 'jab' }); break; }
        if (buffer.take('heavy')) { startMove(f, 'heavy'); events.push({ type: 'sound', name: f.id === 'bram' ? 'charge' : 'heavy' }); break; }
        if (buffer.take('special')) { if (startMove(f, 'special')) events.push({ type: 'sound', name: f.id === 'bram' ? 'slam' : 'fire' }); break; }
        if (buffer.take('up') && f.grounded) {
          f.state = 'jump';
          f.stateFrame = 0;
          f.vy = f.def.jump;
          f.grounded = false;
          events.push({ type: 'sound', name: 'jump' });
          break;
        }
      }
      // Holding the block key plants the fighter in a guard stance.
      f.blocking = !!(buffer && buffer.held('block') && f.grounded);
      const toward = f.facing === 1 ? buffer?.held('right') : buffer?.held('left');
      const back = f.facing === 1 ? buffer?.held('left') : buffer?.held('right');
      if (toward && !f.blocking) {
        f.state = 'walk';
        f.x += f.facing * f.def.speed;
        f.walkPhase += 0.25;
      } else if (back && !f.blocking) {
        f.state = 'walk';
        f.x -= f.facing * f.def.speed * 0.8;
        f.walkPhase += 0.2;
      } else {
        f.state = 'idle';
      }
      break;
    }
    case 'jump': {
      f.facing = opponent.x >= f.x ? 1 : -1;
      // Air attacks: light in the air is a jumping jab.
      if (buffer && buffer.take('light')) { startMove(f, 'jab'); break; }
      if (buffer && buffer.take('heavy')) { startMove(f, 'heavy'); break; }
      const toward = f.facing === 1 ? buffer?.held('right') : buffer?.held('left');
      const back = f.facing === 1 ? buffer?.held('left') : buffer?.held('right');
      if (toward) f.x += f.facing * f.def.speed * 0.9;
      if (back) f.x -= f.facing * f.def.speed * 0.7;
      break;
    }
    case 'attack': {
      if (tryCancel(f, buffer, frame)) break;
      const m = f.move;
      const total = m.startup + m.active + m.recovery;
      if (f.stateFrame >= total) {
        f.state = f.grounded ? 'idle' : 'jump';
        f.stateFrame = 0;
        f.move = null;
        f.moveName = null;
      }
      break;
    }
    case 'blockstun': {
      if (f.stateFrame >= 12) {
        f.state = 'idle';
        f.stateFrame = 0;
      }
      break;
    }
    case 'hitstun': {
      if (f.stateFrame >= 16) {
        f.state = 'idle';
        f.stateFrame = 0;
      }
      break;
    }
    case 'launched': {
      // Airborne from a launcher: nothing to do but fall (gravity above).
      break;
    }
    case 'down': {
      if (f.stateFrame >= 40) {
        f.state = 'idle';
        f.stateFrame = 0;
      }
      break;
    }
    case 'ko':
    case 'win':
      break;
    default:
      f.state = 'idle';
      f.stateFrame = 0;
      break;
  }
}

// Meter gain, with the comeback surge: under 30 HP you build meter 50% faster.
export function gainMeter(f, amount) {
  const surge = f.health <= 30 ? 1.5 : 1;
  f.meter = Math.min(MAX_METER, f.meter + amount * surge);
}

export function resetFighterForRound(f, x, facing) {
  f.x = x;
  f.y = FLOOR_Y;
  f.vx = 0;
  f.vy = 0;
  f.facing = facing;
  f.state = 'idle';
  f.stateFrame = 0;
  f.move = null;
  f.moveName = null;
  f.health = 100;
  f.meter = 0;
  f.blocking = false;
  f.grounded = true;
  f.flash = 0;
  f.hasHit = false;
  f.comboTaken = 0;
  f.surgeAnnounced = false;
  f.roundsWon = f.roundsWon; // kept across rounds; reset by the match
}

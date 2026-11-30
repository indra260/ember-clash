// Ember Clash — ai.js
// One job: the CPU opponent's brain. It reads the fight like a player would —
// it punishes whiffed attacks, anti-airs a jumper, and saves its meter for a
// moment that matters — and it gets sharper every round, and sharper still
// when it is behind (the difficulty curve).

import { FLOOR_Y } from './config.js';

// Difficulty knobs per round (1-based) and per situation. Round 3's CPU reacts
// almost twice as fast as round 1's, and a CPU that lost the last round presses
// harder instead of giving up.
export function difficultyFor(round, cpuLostLast, playerRounds, cpuRounds) {
  const behind = cpuRounds < playerRounds ? 1 : 0;
  return {
    reaction: Math.max(6, 20 - round * 4 - (cpuLostLast ? 3 : 0) - behind * 2),
    aggression: Math.min(0.95, 0.42 + round * 0.1 + (cpuLostLast ? 0.08 : 0) + behind * 0.06),
    whiffPunish: Math.min(0.95, 0.35 + round * 0.16),
    antiAir: Math.min(0.95, 0.4 + round * 0.14),
    meterUse: Math.min(0.95, 0.3 + round * 0.15),
    blockChance: Math.min(0.7, 0.25 + round * 0.08),
    walkIn: 0.55 + round * 0.05,
  };
}

export function makeAi() {
  return {
    thinkTimer: 0,
    plan: 'approach', // approach | retreat | attack | block | jump | punish
    planTimer: 0,
    held: new Set(), // virtual held keys, as action names
    queued: [], // virtual presses, as action names
  };
}

function press(ai, action) {
  ai.queued.push(action);
}

function hold(ai, action, on) {
  if (on) ai.held.add(action);
  else ai.held.delete(action);
}

// The brain runs on a reaction timer: it only re-decides every N frames, so
// its reads feel human instead of frame-perfect.
export function updateAi(ai, self, foe, diff, frame) {
  ai.thinkTimer--;
  ai.planTimer--;
  const dist = Math.abs(foe.x - self.x);
  const foeAttacking = foe.state === 'attack' && foe.move;
  const foeStartup = foeAttacking ? foe.stateFrame < foe.move.startup : false;
  const foeRecovering = foeAttacking && foe.stateFrame > foe.move.startup + foe.move.active;
  const foeAirborne = !foe.grounded;
  const foeWhiffed = foeAttacking && foeRecovering && !foe.hasHit;

  if (ai.thinkTimer <= 0) {
    ai.thinkTimer = diff.reaction + Math.floor(Math.random() * 6);
    // --- read the opponent ---
    if (foeAirborne && foe.y < FLOOR_Y - 60 && Math.random() < diff.antiAir) {
      ai.plan = 'antiair';
    } else if (foeWhiffed && dist < 190 && Math.random() < diff.whiffPunish) {
      ai.plan = 'punish'; // whiff punish: walk in and take the free hit
    } else if (foeAttacking && foeStartup && dist < 150 && Math.random() < diff.blockChance) {
      ai.plan = 'block';
    } else if (self.meter >= 50 && foe.state !== 'blockstun' && Math.random() < diff.meterUse && dist < 420) {
      ai.plan = 'special';
    } else if (dist > 170) {
      ai.plan = Math.random() < diff.walkIn ? 'approach' : 'wait';
    } else if (Math.random() < diff.aggression) {
      ai.plan = 'attack';
    } else {
      ai.plan = Math.random() < 0.5 ? 'retreat' : 'wait';
    }
    ai.planTimer = 14 + Math.floor(Math.random() * 18);
  }
  if (ai.planTimer <= 0 && ai.plan !== 'approach') ai.plan = 'approach';

  // --- act on the plan ---
  hold(ai, 'left', false);
  hold(ai, 'right', false);
  hold(ai, 'block', false);
  const toward = foe.x > self.x ? 'right' : 'left';
  const away = foe.x > self.x ? 'left' : 'right';
  switch (ai.plan) {
    case 'approach':
      hold(ai, toward, true);
      if (dist < 200 && Math.random() < 0.3) press(ai, 'light');
      break;
    case 'retreat':
      hold(ai, away, true);
      break;
    case 'wait':
      break;
    case 'block':
      hold(ai, 'block', true);
      break;
    case 'attack': {
      hold(ai, toward, true);
      const roll = Math.random();
      if (dist < 110) press(ai, roll < 0.55 ? 'light' : 'heavy');
      else if (dist < 170) press(ai, 'heavy');
      else press(ai, 'light');
      // Sometimes chain into the launcher for a juggle.
      if (Math.random() < 0.3) {
        hold(ai, 'block', true);
        press(ai, 'heavy');
      }
      ai.plan = 'approach';
      break;
    }
    case 'punish': {
      hold(ai, toward, true);
      press(ai, dist < 130 ? 'heavy' : 'light');
      ai.plan = 'approach';
      break;
    }
    case 'antiair': {
      hold(ai, 'block', true);
      press(ai, 'heavy'); // launcher as the anti-air: pops them up for a juggle
      ai.plan = 'approach';
      break;
    }
    case 'special':
      press(ai, 'special');
      ai.plan = 'approach';
      break;
    case 'jump':
      press(ai, 'up');
      ai.plan = 'approach';
      break;
    default:
      break;
  }
  return ai;
}

// The AI drives the same InputBuffer interface as a human, so its inputs go
// through the same buffering and cancel rules.
export function aiBufferAdapter(ai) {
  return {
    take(action) {
      const i = ai.queued.indexOf(action);
      if (i === -1) return false;
      ai.queued.splice(i, 1);
      return true;
    },
    held(action) {
      return ai.held.has(action);
    },
  };
}

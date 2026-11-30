// Ember Clash — shots.js
// One job: stage the game's own states for screenshots. Each shot sets up the
// real game — same fighters, same physics, same renderer — at a chosen moment,
// so every screenshot is a true render of the game running in the browser.
//
//   ?shot=start  the title menu over the CPU demo fight
//   ?shot=play   mid-fight: both fighters trading blows, sparks in the air
//   ?shot=end    the round just ended in a K.O., loser down with X eyes
//
// A ?seed= number keeps the demo deterministic for a given shot.

import { FLOOR_Y } from './config.js';
import { startMatch } from './game.js';
import { makeCombat } from './combat.js';

function seededRandom(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function applyShot(game, params) {
  const shot = params.get('shot');
  if (!shot) return false;
  const seed = Number(params.get('seed') || 1);
  const rand = seededRandom(seed);
  const savedRandom = Math.random;
  Math.random = rand;
  try {
    if (shot === 'start') {
      game.mode = 'menu';
      return true;
    }
    if (shot === 'play') {
      startMatch(game, true);
      game.mode = 'fight';
      game.introTimer = 99;
      // A real mid-fight: both fighters hurt, meters half full, close together.
      game.p1.x = 560;
      game.p2.x = 700;
      game.p1.health = 64;
      game.p2.health = 58;
      game.p1.meter = 62;
      game.p2.meter = 41;
      game.p1.state = 'attack';
      game.p1.stateFrame = 12;
      game.p1.move = { startup: 11, active: 4, recovery: 16, reach: 96, damage: 10, knock: 5, launch: 0, meter: 11, hitstop: 7, sound: 'heavy' };
      game.p1.moveName = 'heavy';
      game.p2.state = 'hitstun';
      game.p2.stateFrame = 4;
      game.p2.flash = 6;
      game.combat.sparks.push(
        { x: 690, y: 500, vx: 2, vy: -2, life: 12, maxLife: 14, color: '#ffd166', size: 5 },
        { x: 700, y: 510, vx: -3, vy: -1, life: 10, maxLife: 14, color: '#ff7a1a', size: 4 },
        { x: 680, y: 495, vx: 1, vy: 2, life: 11, maxLife: 14, color: '#ffd166', size: 4 },
      );
      game.combat.stars.push({ x: 695, y: 505, life: 10, maxLife: 12, size: 42, rot: 0.3 });
      game.combat.combo = { attacker: game.p1, hits: 3, timer: 40, damage: 23 };
      game.combat.momentum = 34;
      game.timeLeft = 41;
      return true;
    }
    if (shot === 'end') {
      startMatch(game, true);
      game.mode = 'roundEnd';
      game.endTimer = 20;
      game.p1.roundsWon = 1;
      game.p2.health = 0;
      game.p2.state = 'ko';
      game.p2.stateFrame = 10;
      game.p2.x = 820;
      game.p1.state = 'win';
      game.p1.x = 560;
      game.winner = game.p1;
      game.timeLeft = 23;
      game.combat = makeCombat();
      return true;
    }
  } finally {
    Math.random = savedRandom;
  }
  return false;
}

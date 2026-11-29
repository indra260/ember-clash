// Ember Clash — tuning constants, fighter definitions and move data.
// One job: every number the rest of the game reads. No drawing, no input here.

export const WORLD = {
  width: 1680,          // stage width in world units
  gravity: 2500,        // world units / s^2, applied EVERY frame while airborne
  walkFriction: 2600,
  fighterHeight: 148,   // standing height, world units
  fighterHalfWidth: 34, // body half-width for push-out and range checks
  roundTime: 60,        // seconds per round
  roundsToWin: 2,       // best of 3
  maxHp: 100,
  maxMeter: 100,
  specialCost: 50,
};

export const CAMERA = {
  groundScreenY: 606,   // where the ground line sits on the 1280x720 canvas
  minZoom: 0.85,        // far apart: the whole field still fits
  maxZoom: 1.5,         // close up: fighters fill the frame
  zoomSlack: 430,       // distance padding folded into the zoom fit
};

// A move is one entry of an attack: startup frames before it can hit,
// active frames while its hitbox lives, recovery frames after it whiffs,
// plus reach, damage, knockback, hit-stop and the meter it builds.
export const MOVES = {
  light:  { startup: 5,  active: 4,  recovery: 9,  reach: 92,  damage: 5,  knock: 130,  hitstop: 0.055, meter: 7,  name: 'Ember Jab' },
  heavy:  { startup: 12, active: 5,  recovery: 17, reach: 132, damage: 11, knock: 320,  hitstop: 0.1,   meter: 12, name: 'Cinder Slam' },
  upper:  { startup: 8,  active: 6,  recovery: 18, reach: 108, damage: 10, knock: 260,  hitstop: 0.09,  meter: 11, name: 'Rising Fang' },
  air:    { startup: 4,  active: 9,  recovery: 6,  reach: 96,  damage: 7,  knock: 200,  hitstop: 0.07,  meter: 8,  name: 'Diving Kick' },
  special:{ startup: 14, active: 1,  recovery: 20, reach: 0,   damage: 0,  knock: 0,    hitstop: 0,     meter: 0,  name: 'Special' },
};

export const FIGHTERS = {
  pip: {
    id: 'pip',
    name: 'Pip',
    title: 'the Ember Fox',
    speed: 330,
    jumpVel: 980,
    hp: 100,
    // Pip is quick and light: faster walk, softer heavy, quicker special.
    heavyDamage: 10,
    special: { kind: 'ember', speed: 620, damage: 9, radius: 15, arc: 0, cooldown: 0.9 },
    palette: {
      fur: '#e8641e', furDark: '#b83f0e', belly: '#ffe3b3', ear: '#ff9a3d',
      accent: '#ffb347', flame: '#ffcf4d', flameCore: '#fff3b0', eye: '#2b1608',
      glove: '#7a2d0c', pants: '#5c2a12',
    },
  },
  bram: {
    id: 'bram',
    name: 'Bram',
    title: 'the Boulder Badger',
    speed: 255,
    jumpVel: 880,
    hp: 100,
    // Bram is slow and heavy: harder hits, a lobbed rock that arcs.
    heavyDamage: 14,
    special: { kind: 'boulder', speed: 430, damage: 13, radius: 19, arc: 420, cooldown: 1.2 },
    palette: {
      fur: '#6f6a63', furDark: '#4a453f', belly: '#d8d2c4', ear: '#8f8880',
      accent: '#c9b458', flame: '#b8a05a', flameCore: '#e8d9a0', eye: '#1c1712',
      glove: '#3d3833', pants: '#453d33',
    },
  },
};

export const CONTROLS = {
  p1: {
    left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS',
    light: 'KeyF', heavy: 'KeyG', special: 'KeyH',
  },
  p2: {
    left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown',
    light: 'Comma', heavy: 'Period', special: 'Slash',
  },
};

export const SHOT_MODES = ['cover', 'fight', 'ko', 'title'];

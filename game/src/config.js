// Ember Clash — config.js
// One job: every number the game tunes on. Move tables, stages, timing.
// Pip the Ember Fox (fast, light) vs Bram the Boulder Badger (slow, heavy).

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const FLOOR_Y = 612;
export const GRAVITY = 0.85;
export const WALK_SPEED = 4.6;
export const JUMP_VELOCITY = -15.5;
export const ROUND_TIME = 60;
export const MAX_HEALTH = 100;
export const MAX_METER = 100;
export const SPECIAL_COST = 50;
export const INPUT_BUFFER_FRAMES = 8;
export const HITSTOP_LIGHT = 4;
export const HITSTOP_HEAVY = 7;
export const HITSTOP_SPECIAL = 10;
export const COMBO_WINDOW_FRAMES = 50;
export const JUGGLE_SCALE = 0.85;
export const CHIP_RATIO = 0.12;
export const SURGE_HP = 30;

// A move: startup frames before the hitbox is live, active frames it can hit,
// recovery frames before the fighter can act again, plus reach and damage.
export const MOVES = {
  pip: {
    jab:    { name: 'Ember Jab',    startup: 5,  active: 3, recovery: 8,  reach: 78,  damage: 5,  knock: 2.5, launch: 0,    meter: 7,  hitstop: HITSTOP_LIGHT,  sound: 'jab' },
    heavy:  { name: 'Fox Fang',     startup: 11, active: 4, recovery: 16, reach: 96,  damage: 10, knock: 5,   launch: 0,    meter: 11, hitstop: HITSTOP_HEAVY,  sound: 'heavy' },
    sweep:  { name: 'Tail Sweep',   startup: 13, active: 4, recovery: 20, reach: 104, damage: 8,  knock: 4,   launch: -11,  meter: 12, hitstop: HITSTOP_HEAVY,  sound: 'sweep', launcher: true },
    special:{ name: 'Fireball',     startup: 14, active: 2, recovery: 22, reach: 60,  damage: 14, knock: 6,   launch: -6,   meter: 0,  hitstop: HITSTOP_SPECIAL, sound: 'fire', projectile: true },
  },
  bram: {
    jab:    { name: 'Boulder Jab',  startup: 7,  active: 3, recovery: 10, reach: 82,  damage: 6,  knock: 3,   launch: 0,    meter: 7,  hitstop: HITSTOP_LIGHT,  sound: 'jab' },
    heavy:  { name: 'Shoulder Charge', startup: 16, active: 6, recovery: 22, reach: 150, damage: 13, knock: 8, launch: 0,   meter: 13, hitstop: HITSTOP_HEAVY,  sound: 'charge', lunge: 9 },
    sweep:  { name: 'Claw Uppercut', startup: 14, active: 4, recovery: 20, reach: 92,  damage: 9,  knock: 5,   launch: -12,  meter: 12, hitstop: HITSTOP_HEAVY,  sound: 'sweep', launcher: true },
    special:{ name: 'Ground Slam', startup: 18, active: 4, recovery: 26, reach: 170, damage: 16, knock: 9,   launch: -9,   meter: 0,  hitstop: HITSTOP_SPECIAL, sound: 'slam', shockwave: true },
  },
};

export const FIGHTERS = {
  pip: {
    id: 'pip',
    name: 'Pip',
    title: 'the Ember Fox',
    color: '#ff7a1a',
    dark: '#c24e00',
    light: '#ffb347',
    height: 118,
    width: 62,
    speed: 5.2,
    jump: -16,
    walkBob: 3,
  },
  bram: {
    id: 'bram',
    name: 'Bram',
    title: 'the Boulder Badger',
    color: '#8a7a66',
    dark: '#4d4238',
    light: '#c9b8a3',
    height: 132,
    width: 84,
    speed: 3.9,
    jump: -14,
    walkBob: 2,
  },
};

// One stage per round: the match rotates through all three.
export const STAGES = [
  {
    id: 'grove',
    name: 'Ember Grove',
    sky: ['#2b1055', '#7597de'],
    sun: '#ffd166',
    far: '#3d2b63',
    mid: '#5b3a5e',
    ground: '#4a2c2a',
    groundTop: '#7a4a2b',
    accent: '#ff9f1c',
    prop: 'trees',
  },
  {
    id: 'falls',
    name: 'Boulder Falls',
    sky: ['#0f2027', '#2c5364'],
    sun: '#e8f6ff',
    far: '#1d3a4a',
    mid: '#2f5d6e',
    ground: '#2e2a26',
    groundTop: '#5d6b63',
    accent: '#7fd4ff',
    prop: 'falls',
  },
  {
    id: 'market',
    name: 'Cinder Market',
    sky: ['#3a1c00', '#b34700'],
    sun: '#ffcf5c',
    far: '#5c2a12',
    mid: '#7a3a1a',
    ground: '#33241a',
    groundTop: '#8a5a33',
    accent: '#ff5c8a',
    prop: 'stalls',
  },
];

export const MUSIC = {
  // A short minor-key bass loop (MIDI notes) plus a hat tick every other step.
  bpm: 116,
  bass: [45, 45, 48, 43, 45, 45, 52, 50, 45, 45, 48, 43, 57, 55, 52, 50],
  lead: [69, 0, 72, 0, 76, 0, 72, 69, 69, 0, 72, 0, 79, 76, 72, 0],
};

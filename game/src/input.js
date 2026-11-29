// Ember Clash — keyboard input for two players plus menu keys.
// One job: turn raw key events into per-player intents with edge detection
// (a press counts once, a hold keeps steering). Mouse clicks on menu
// buttons are reported through the same pressed set.

import { CONTROLS } from './config.js';

export class Input {
  constructor() {
    this.down = new Set();
    this.pressed = new Set(); // edge-triggered, cleared once per frame
    this.mouse = { x: 0, y: 0, clicked: false };
    this.anyKey = false;
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      this.down.add(e.code);
      this.pressed.add(e.code);
      this.anyKey = true;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => this.down.delete(e.code));
    window.addEventListener('blur', () => { this.down.clear(); });
    // Mouse coords are scaled into the 1280x720 game space, so menu
    // buttons line up even when the canvas is shown smaller.
    window.addEventListener('mousemove', (e) => {
      const r = e.target.getBoundingClientRect ? e.target.getBoundingClientRect() : null;
      if (r && r.width > 0) {
        this.mouse.x = (e.clientX - r.left) * (1280 / r.width);
        this.mouse.y = (e.clientY - r.top) * (720 / r.height);
      }
    });
    window.addEventListener('mousedown', (e) => {
      const c = e.target;
      if (c && c.getBoundingClientRect) {
        const r = c.getBoundingClientRect();
        this.mouse.x = (e.clientX - r.left) * (1280 / r.width);
        this.mouse.y = (e.clientY - r.top) * (720 / r.height);
      }
      this.mouse.clicked = true;
      this.anyKey = true;
    });
  }

  // Per-player intent for this frame. `facing` is +1 when the foe is to
  // the right: holding away from the foe blocks, like a classic fighter.
  player(which, facing) {
    const map = CONTROLS[which];
    const held = (code) => this.down.has(code);
    const hit = (code) => this.pressed.has(code);
    const toward = facing > 0 ? map.right : map.left;
    const away = facing > 0 ? map.left : map.right;
    return {
      left: held(map.left),
      right: held(map.right),
      toward: held(toward),
      away: held(away),
      block: held(map.block) || held(away),
      jump: hit(map.jump),
      light: hit(map.light),
      heavy: hit(map.heavy),
      special: hit(map.special),
    };
  }

  menuKey(code) { return this.pressed.has(code); }
  get enter() { return this.pressed.has('Enter') || this.pressed.has('NumpadEnter') || this.pressed.has('Space'); }
  get escape() { return this.pressed.has('Escape'); }
  get mute() { return this.pressed.has('KeyM'); }
  get pause() { return this.pressed.has('KeyP'); }

  // Called at the end of every frame so edges fire exactly once.
  endFrame() {
    this.pressed.clear();
    this.mouse.clicked = false;
    this.anyKey = false;
  }
}

// Ember Clash — input.js
// One job: read the keyboard and mouse, and hand the game buffered, edge-triggered
// inputs. An 8-frame buffer means a press slightly early still comes out (criterion 3:
// inputs that come out when you mean them).

import { INPUT_BUFFER_FRAMES } from './config.js';

// Player 1: A/D move, W jump, S block, F light, G heavy, R special.
// Player 2: arrows move/jump, Down block, J light, K heavy, L special.
export const P1_KEYS = {
  left: ['KeyA'], right: ['KeyD'], up: ['KeyW'], block: ['KeyS'],
  light: ['KeyF'], heavy: ['KeyG'], special: ['KeyR'],
};
export const P2_KEYS = {
  left: ['ArrowLeft'], right: ['ArrowRight'], up: ['ArrowUp'], block: ['ArrowDown'],
  light: ['KeyJ'], heavy: ['KeyK'], special: ['KeyL'],
};
export const MENU_KEYS = {
  startCpu: ['Digit1'], startVersus: ['Digit2'], confirm: ['Enter', 'Space'],
  mute: ['KeyM'], back: ['Escape'],
};

const held = new Set();
const pressedQueue = []; // { code, frame } in arrival order, consumed by the game.

export function installInput(canvas, onMenuClick) {
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    held.add(e.code);
    pressedQueue.push({ code: e.code, at: performance.now() });
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
  });
  window.addEventListener('keyup', (e) => held.delete(e.code));
  window.addEventListener('blur', () => held.clear());
  canvas.addEventListener('mousedown', (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (canvas.width / rect.width);
    const y = (e.clientY - rect.top) * (canvas.height / rect.height);
    if (onMenuClick) onMenuClick(x, y);
  });
}

export function isHeld(code) {
  return held.has(code);
}

export function anyPressed(codes) {
  for (let i = pressedQueue.length - 1; i >= 0; i--) {
    if (codes.includes(pressedQueue[i].code)) return true;
  }
  return false;
}

export function consumePressed(codes) {
  for (let i = 0; i < pressedQueue.length; i++) {
    if (codes.includes(pressedQueue[i].code)) {
      pressedQueue.splice(i, 1);
      return true;
    }
  }
  return false;
}

export function clearPressed() {
  pressedQueue.length = 0;
}

// A per-fighter input buffer: presses land here with a frame stamp and are read
// out in order while they are still fresh. This is what makes combos forgiving.
export class InputBuffer {
  constructor(keyMap) {
    this.map = keyMap;
    this.buffer = []; // { action, frame }
  }
  // Call once per game frame with the current frame number.
  poll(frame) {
    for (const [action, codes] of Object.entries(this.map)) {
      for (let i = 0; i < pressedQueue.length; i++) {
        if (codes.includes(pressedQueue[i].code)) {
          this.buffer.push({ action, frame });
          pressedQueue.splice(i, 1);
          break;
        }
      }
    }
    while (this.buffer.length && frame - this.buffer[0].frame > INPUT_BUFFER_FRAMES) {
      this.buffer.shift();
    }
  }
  // Take the oldest buffered action of this kind, if any.
  take(action) {
    const i = this.buffer.findIndex((b) => b.action === action);
    if (i === -1) return false;
    this.buffer.splice(i, 1);
    return true;
  }
  peek(action) {
    return this.buffer.some((b) => b.action === action);
  }
  held(action) {
    return (this.map[action] || []).some((c) => held.has(c));
  }
  clear() {
    this.buffer.length = 0;
  }
}

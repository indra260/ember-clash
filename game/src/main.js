// Ember Clash — main.js
// One job: boot the game — canvas, input, the 60fps loop, menu keys — and
// expose a small read-only test hook so a playtest script can watch the match
// (mode, health, rounds) without touching the game itself.

import { VIEW_W, VIEW_H } from './config.js';
import {
  makeGame, update, render, handleMenuKeys, handleMenuClick, handleMatchEndKeys,
} from './game.js';
import { installInput, consumePressed, MENU_KEYS } from './input.js';
import { ensureAudio, toggleMute, startMusic } from './audio.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const game = makeGame(canvas);
const statusEl = document.getElementById('status');

installInput(canvas, (x, y) => {
  ensureAudio();
  if (game.mode === 'menu') handleMenuClick(game, x, y);
});

const params = new URLSearchParams(window.location.search);
const staged = applyShot(game, params);

let last = performance.now();
let acc = 0;
const STEP = 1000 / 60;

function frame(now) {
  acc += Math.min(100, now - last);
  last = now;
  while (acc >= STEP) {
    acc -= STEP;
    if (game.mode === 'menu') {
      handleMenuKeys(game);
    } else if (game.mode === 'matchEnd') {
      handleMatchEndKeys(game);
    }
    if (consumePressed(MENU_KEYS.mute)) {
      toggleMute();
    }
    update(game);
  }
  render(game);
  if (statusEl) {
    statusEl.textContent = `Ember Clash: ${game.mode}, round ${game.round}, `
      + `Pip ${Math.max(0, Math.round(game.p1.health))} health, `
      + `Bram ${Math.max(0, Math.round(game.p2.health))} health.`;
  }
  requestAnimationFrame(frame);
}

// First interaction unlocks audio (browsers block sound before a gesture).
window.addEventListener('keydown', () => ensureAudio(), { once: true });
window.addEventListener('mousedown', () => ensureAudio(), { once: true });

// Test hook: read-only state for the playtest harness.
window.__ember = {
  game,
  staged,
  state() {
    return {
      mode: game.mode,
      round: game.round,
      versusCpu: game.versusCpu,
      p1Health: game.p1.health,
      p2Health: game.p2.health,
      p1State: game.p1.state,
      p2State: game.p2.state,
      p1Rounds: game.p1.roundsWon,
      p2Rounds: game.p2.roundsWon,
      timeLeft: game.timeLeft,
      comboHits: game.combat.combo.hits,
      projectiles: game.combat.projectiles.length,
      stage: game.stage.name,
    };
  },
};

if (!staged) startMusic();
requestAnimationFrame(frame);

// Ember Clash — bootstrap and the fixed-step game loop.
// The canvas is a fixed 1280x720 stage scaled by CSS; the loop runs at a
// fixed 1/60s step so fights play the same on any machine. Any runtime
// error is recorded on window.__emberClash for the playtest driver.

import { Match } from './match.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { applyShot, } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

window.__emberClash = {
  errors: [],
  version: 'ember-clash-rebuild-1',
  state() {
    const m = window.__match;
    if (!m) return { phase: 'boot' };
    const [a, b] = m.fighters;
    return {
      phase: m.phase, mode: m.mode, round: m.round, timer: Math.round(m.timer * 10) / 10,
      hp1: a.hp, hp2: b.hp, wins1: a.roundsWon, wins2: b.roundsWon,
      x1: Math.round(a.x), x2: Math.round(b.x), y1: Math.round(a.y), y2: Math.round(b.y),
      state1: a.state, state2: b.state, frozen: m.frozen,
    };
  },
};

window.addEventListener('error', (e) => {
  window.__emberClash.errors.push(String(e.message || e.error || 'error'));
});
window.addEventListener('unhandledrejection', (e) => {
  window.__emberClash.errors.push('rejection: ' + String(e.reason));
});

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const sfx = new SoundBank();
const input = new Input();
const match = new Match(sfx);
window.__match = match;

// Resize the canvas element to the window while keeping 1280x720 inside.
function fit() {
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
  canvas.style.width = `${Math.floor(1280 * scale)}px`;
  canvas.style.height = `${Math.floor(720 * scale)}px`;
}
window.addEventListener('resize', fit);
fit();

if (shot) {
  try {
    applyShot(match, shot);
  } catch (err) {
    window.__emberClash.errors.push('shot: ' + String(err && err.message || err));
  }
}

document.addEventListener('pointerdown', () => sfx.unlock(), { once: false });
document.addEventListener('keydown', () => sfx.unlock(), { once: false });

const STEP = 1 / 60;
let last = performance.now();
let acc = 0;

function announce() {
  if (!statusEl) return;
  const s = window.__emberClash.state();
  statusEl.textContent = `Ember Clash: ${s.phase}, round ${s.round}, Pip ${s.hp1} health, Bram ${s.hp2} health.`;
}

function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.25) dt = 0.25;
  acc += dt;
  let guard = 0;
  while (acc >= STEP && guard++ < 5) {
    acc -= STEP;
    // Human intents for this step, from the live keyboard.
    const f1 = match.fighters[0];
    const f2 = match.fighters[1];
    match.setHuman(1, input.player('p1', f1.facing));
    match.setHuman(2, match.mode === 'versus' ? input.player('p2', f2.facing) : null);
    if (input.mute) { const m = sfx.toggleMute(); if (statusEl) statusEl.textContent = m ? 'Muted.' : 'Sound on.'; }
    if (input.pause && match.phase === 'fight') match.paused = !match.paused;
    if (input.escape && match.phase !== 'title') match.startAttract();
    match.update(STEP, input);
    input.endFrame();
  }
  if (acc > STEP) acc = 0;
  ctx.clearRect(0, 0, 1280, 720);
  match.render(ctx);
  if (match.phase !== 'title' && Math.random() < 0.01) announce();
}

requestAnimationFrame(frame);
announce();

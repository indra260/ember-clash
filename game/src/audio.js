// Ember Clash — audio.js
// One job: every sound the game makes, synthesized live with WebAudio — no audio
// files, no network. Each move has its own voice, plus a small bass-and-hat loop
// that keeps the fight moving.

import { MUSIC } from './config.js';

let ctx = null;
let master = null;
let musicGain = null;
let muted = false;
let musicTimer = null;
let step = 0;

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  musicGain = ctx.createGain();
  musicGain.gain.value = 0.16;
  musicGain.connect(master);
}

export function isMuted() {
  return muted;
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

function midiToFreq(m) {
  return 440 * Math.pow(2, (m - 69) / 12);
}

function tone(freq, dur, type, vol, slideTo) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(g).connect(master);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noise(dur, vol, lowpass) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(filter).connect(g).connect(master);
  src.start(t);
}

// Distinct voice per move, so a jab, a heavy and a special never sound alike.
export function playSound(name) {
  if (!ctx || muted) return;
  switch (name) {
    case 'jab': tone(220, 0.07, 'square', 0.22, 140); noise(0.05, 0.12, 3000); break;
    case 'heavy': tone(130, 0.16, 'sawtooth', 0.3, 55); noise(0.12, 0.25, 1200); break;
    case 'sweep': noise(0.16, 0.22, 900); tone(180, 0.12, 'triangle', 0.2, 90); break;
    case 'fire': tone(520, 0.22, 'sawtooth', 0.2, 180); noise(0.2, 0.14, 2500); break;
    case 'charge': tone(90, 0.22, 'sawtooth', 0.32, 45); noise(0.18, 0.28, 800); break;
    case 'slam': tone(70, 0.3, 'sine', 0.5, 30); noise(0.25, 0.35, 500); break;
    case 'block': tone(660, 0.05, 'square', 0.14); tone(880, 0.05, 'square', 0.1); break;
    case 'jump': tone(300, 0.14, 'sine', 0.14, 620); break;
    case 'land': noise(0.06, 0.14, 700); break;
    case 'ko': tone(392, 0.5, 'triangle', 0.35); tone(523, 0.5, 'triangle', 0.3); tone(659, 0.7, 'triangle', 0.3); noise(0.4, 0.2, 400); break;
    case 'round': tone(523, 0.12, 'square', 0.2); tone(784, 0.2, 'square', 0.2); break;
    case 'fight': tone(784, 0.1, 'square', 0.22); tone(1046, 0.22, 'square', 0.22); break;
    case 'combo': tone(880, 0.08, 'square', 0.16); tone(1174, 0.1, 'square', 0.16); break;
    case 'surge': tone(440, 0.3, 'sawtooth', 0.18, 880); break;
    case 'select': tone(660, 0.08, 'square', 0.18); tone(990, 0.1, 'square', 0.18); break;
    default: tone(440, 0.08, 'square', 0.15); break;
  }
}

function musicStep() {
  if (!ctx || muted) return;
  const i = step % MUSIC.bass.length;
  const bassNote = MUSIC.bass[i];
  const leadNote = MUSIC.lead[i];
  if (bassNote) {
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = midiToFreq(bassNote);
    g.gain.setValueAtTime(0.5, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    osc.connect(g).connect(musicGain);
    osc.start(t);
    osc.stop(t + 0.26);
  }
  if (leadNote) {
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.value = midiToFreq(leadNote);
    g.gain.setValueAtTime(0.08, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    osc.connect(g).connect(musicGain);
    osc.start(t);
    osc.stop(t + 0.2);
  }
  if (step % 2 === 0) noise(0.03, 0.05, 6000);
  step++;
}

export function startMusic() {
  ensureAudio();
  if (!ctx || musicTimer) return;
  const stepMs = 60000 / MUSIC.bpm / 2;
  musicTimer = window.setInterval(musicStep, stepMs);
}

export function stopMusic() {
  if (musicTimer) {
    window.clearInterval(musicTimer);
    musicTimer = null;
  }
}

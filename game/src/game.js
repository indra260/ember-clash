// Ember Clash — game.js
// One job: run the match — menu and attract mode, round intros, the 60-second
// clock, K.O. and time-up, best-of-3, and the rematch. It owns the camera too:
// the view follows the fighters and zooms in when they close in.

import {
  VIEW_W, VIEW_H, FLOOR_Y, ROUND_TIME, STAGES,
} from './config.js';
import { makeFighter, updateFighter, resetFighterForRound } from './fighter.js';
import {
  makeCombat, resolveHits, updateProjectiles, updateEffects,
  checkSurge, resetCombat, separateFighters,
} from './combat.js';
import { makeAi, difficultyFor, updateAi, aiBufferAdapter } from './ai.js';
import { InputBuffer, P1_KEYS, P2_KEYS, MENU_KEYS, consumePressed } from './input.js';
import { playSound, startMusic, stopMusic } from './audio.js';
import { drawStage } from './stage.js';
import { drawFighter, drawEffects, drawHud, drawBanner } from './render.js';

export function makeGame(canvas) {
  const ctx = canvas.getContext('2d');
  const game = {
    canvas,
    ctx,
    mode: 'menu', // menu | intro | fight | roundEnd | matchEnd | attract
    versusCpu: true,
    p1: makeFighter('pip', 420, 1),
    p2: makeFighter('bram', 860, -1),
    combat: makeCombat(),
    round: 1,
    stage: STAGES[0],
    timeLeft: ROUND_TIME,
    frame: 0,
    time: 0,
    introTimer: 0,
    endTimer: 0,
    winner: null,
    matchWinner: null,
    camX: 640,
    camZoom: 1,
    shakeX: 0,
    shakeY: 0,
    ai1: makeAi(),
    ai2: makeAi(),
    buf1: new InputBuffer(P1_KEYS),
    buf2: new InputBuffer(P2_KEYS),
    cpuLostLast: false,
    lastCpuRounds: 0,
    lastPlayerRounds: 0,
    menuButtons: [],
  };
  return game;
}

function startRound(game, round) {
  game.round = round;
  game.stage = STAGES[(round - 1) % STAGES.length];
  resetFighterForRound(game.p1, 420, 1);
  resetFighterForRound(game.p2, 860, -1);
  resetCombat(game.combat);
  game.timeLeft = ROUND_TIME;
  game.mode = 'intro';
  game.introTimer = 0;
  game.winner = null;
  game.buf1.clear();
  game.buf2.clear();
  playSound('round');
}

export function startMatch(game, versusCpu) {
  game.versusCpu = versusCpu;
  game.p1.roundsWon = 0;
  game.p2.roundsWon = 0;
  game.cpuLostLast = false;
  game.lastCpuRounds = 0;
  game.lastPlayerRounds = 0;
  startMusic();
  startRound(game, 1);
}

function endRound(game, winner, how) {
  game.mode = 'roundEnd';
  game.endTimer = 0;
  game.winner = winner;
  winner.roundsWon++;
  winner.state = 'win';
  winner.stateFrame = 0;
  const loser = winner === game.p1 ? game.p2 : game.p1;
  if (how === 'ko') {
    loser.state = 'ko';
    loser.stateFrame = 0;
    loser.health = 0;
    playSound('ko');
  }
  game.cpuLostLast = game.versusCpu && winner === game.p1;
}

function endMatch(game) {
  game.mode = 'matchEnd';
  game.endTimer = 0;
  game.matchWinner = game.p1.roundsWon > game.p2.roundsWon ? game.p1 : game.p2;
  stopMusic();
}

function updateFight(game) {
  const { p1, p2 } = game;
  game.frame++;
  game.time++;
  // Hit-stop freezes the fighters (but not the sparks) for a beat.
  const frozen = game.combat.hitstop > 0;
  if (!frozen) {
    game.buf1.poll(game.frame);
    game.buf2.poll(game.frame);
    const events = [];
    // Player 1 is human. Player 2 is the CPU in VS CPU, human in versus.
    updateFighter(p1, game.buf1, p2, game.frame, events);
    if (game.versusCpu) {
      const diff = difficultyFor(game.round, game.cpuLostLast, p1.roundsWon, p2.roundsWon);
      updateAi(game.ai2, p2, p1, diff, game.frame);
      updateFighter(p2, aiBufferAdapter(game.ai2), p1, game.frame, events);
    } else {
      updateFighter(p2, game.buf2, p1, game.frame, events);
    }
    separateFighters(p1, p2);
    resolveHits(game.combat, p1, p2, events);
    updateProjectiles(game.combat, p1, p2, events);
    checkSurge(game.combat, p1, events);
    checkSurge(game.combat, p2, events);
    for (const e of events) {
      if (e.type === 'sound') playSound(e.name);
    }
    // Clock.
    game.timeLeft -= 1 / 60;
    if (game.timeLeft <= 0) {
      game.timeLeft = 0;
      const winner = p1.health === p2.health ? null : p1.health > p2.health ? p1 : p2;
      if (winner) endRound(game, winner, 'time');
      else {
        // Draw round: nobody takes it.
        game.mode = 'roundEnd';
        game.endTimer = 0;
        game.winner = null;
      }
      return;
    }
    if (p1.health <= 0) { endRound(game, p2, 'ko'); return; }
    if (p2.health <= 0) { endRound(game, p1, 'ko'); return; }
  }
  updateEffects(game.combat);
}

function updateAttract(game) {
  // The title screen plays a CPU-vs-CPU demo behind the menu.
  game.frame++;
  game.time++;
  const events = [];
  const d1 = difficultyFor(1, false, 0, 0);
  const d2 = difficultyFor(1, false, 0, 0);
  updateAi(game.ai1, game.p1, game.p2, d1, game.frame);
  updateAi(game.ai2, game.p2, game.p1, d2, game.frame);
  updateFighter(game.p1, aiBufferAdapter(game.ai1), game.p2, game.frame, events);
  updateFighter(game.p2, aiBufferAdapter(game.ai2), game.p1, game.frame, events);
  separateFighters(game.p1, game.p2);
  resolveHits(game.combat, game.p1, game.p2, events);
  updateProjectiles(game.combat, game.p1, game.p2, events);
  updateEffects(game.combat);
  if (game.p1.health <= 0 || game.p2.health <= 0) {
    resetFighterForRound(game.p1, 420, 1);
    resetFighterForRound(game.p2, 860, -1);
    resetCombat(game.combat);
  }
}

function updateCamera(game) {
  const { p1, p2 } = game;
  const mid = (p1.x + p2.x) / 2;
  const dist = Math.abs(p1.x - p2.x);
  const targetX = mid;
  // Zoom in when the fighters close in, out when they spread apart.
  const targetZoom = Math.max(0.82, Math.min(1.12, 1.25 - dist / 1400));
  game.camX += (targetX - game.camX) * 0.08;
  game.camZoom += (targetZoom - game.camZoom) * 0.06;
  const s = game.combat.shake;
  game.shakeX = (Math.random() - 0.5) * s * 2;
  game.shakeY = (Math.random() - 0.5) * s * 2;
}

export function update(game) {
  switch (game.mode) {
    case 'menu':
      updateAttract(game);
      break;
    case 'attract':
      updateAttract(game);
      break;
    case 'intro': {
      game.introTimer++;
      game.time++;
      if (game.introTimer === 50) playSound('fight');
      if (game.introTimer > 95) {
        game.mode = 'fight';
        game.frame = 0;
      }
      break;
    }
    case 'fight':
      updateFight(game);
      break;
    case 'roundEnd': {
      game.endTimer++;
      game.time++;
      updateEffects(game.combat);
      if (game.endTimer > 150) {
        if (game.p1.roundsWon >= 2 || game.p2.roundsWon >= 2) endMatch(game);
        else startRound(game, game.round + 1);
      }
      break;
    }
    case 'matchEnd': {
      game.endTimer++;
      game.time++;
      updateEffects(game.combat);
      break;
    }
    default:
      break;
  }
  updateCamera(game);
}

function applyCamera(ctx, game) {
  const z = game.camZoom;
  const cx = game.camX;
  ctx.translate(VIEW_W / 2, VIEW_H / 2);
  ctx.scale(z, z);
  ctx.translate(-cx + game.shakeX, -VIEW_H / 2 + game.shakeY);
}

export function render(game) {
  const { ctx } = game;
  ctx.save();
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#11141b';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawStage(ctx, game.stage, game.camX, game.camZoom, game.time);
  ctx.save();
  applyCamera(ctx, game);
  drawFighter(ctx, game.p1, game.time);
  drawFighter(ctx, game.p2, game.time);
  drawEffects(ctx, game.combat);
  ctx.restore();
  if (game.mode === 'fight' || game.mode === 'intro' || game.mode === 'roundEnd') {
    drawHud(ctx, game);
  }
  if (game.mode === 'intro') {
    const t = game.introTimer;
    if (t < 50) {
      drawBanner(ctx, `ROUND ${game.round}`, `${game.stage.name} — ${game.p1.def.name} vs ${game.p2.def.name}`, '#ffd166');
    } else {
      drawBanner(ctx, 'FIGHT!', '', '#ff5c1a');
    }
  }
  if (game.mode === 'roundEnd') {
    if (game.winner) {
      const how = game.winner.health > 0 && (game.p1.health === 0 || game.p2.health === 0) ? 'K.O.!' : 'TIME!';
      drawBanner(ctx, how, `${game.winner.def.name} takes round ${game.round}`, '#ffd166');
    } else {
      drawBanner(ctx, 'DRAW', 'No one takes the round', '#bfe9ff');
    }
  }
  if (game.mode === 'matchEnd' && game.matchWinner) {
    drawBanner(ctx, `${game.matchWinner.def.name.toUpperCase()} WINS!`, 'Press Enter for a rematch — 1: vs CPU, 2: two players', '#ffd166');
  }
  if (game.mode === 'menu') {
    drawMenu(ctx, game);
  }
  ctx.restore();
}

function drawMenu(ctx, game) {
  ctx.save();
  ctx.fillStyle = 'rgba(10,8,20,0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.9)';
  ctx.shadowBlur = 18;
  ctx.font = '900 96px system-ui, sans-serif';
  ctx.fillStyle = '#ff7a1a';
  ctx.fillText('EMBER CLASH', VIEW_W / 2, 200);
  ctx.font = '700 30px system-ui, sans-serif';
  ctx.fillStyle = '#ffd166';
  ctx.fillText('Pip the Ember Fox  vs  Bram the Boulder Badger', VIEW_W / 2, 248);
  ctx.shadowBlur = 0;
  ctx.font = '700 22px system-ui, sans-serif';
  ctx.fillStyle = '#fff';
  const b1 = { x: VIEW_W / 2 - 330, y: 300, w: 300, h: 64 };
  const b2 = { x: VIEW_W / 2 + 30, y: 300, w: 300, h: 64 };
  game.menuButtons = [
    { ...b1, action: 'cpu', label: '[1] VS CPU' },
    { ...b2, action: 'versus', label: '[2] 2 PLAYERS' },
  ];
  for (const b of game.menuButtons) {
    ctx.fillStyle = 'rgba(255,122,26,0.92)';
    ctx.beginPath();
    ctx.roundRect(b.x, b.y, b.w, b.h, 12);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '900 26px system-ui, sans-serif';
    ctx.fillText(b.label, b.x + b.w / 2, b.y + 42);
  }
  ctx.font = '400 19px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.fillText('P1: A/D move · W jump · S block · F light · G heavy · R special (fireball)', VIEW_W / 2, 420);
  ctx.fillText('P2: ←/→ move · ↑ jump · ↓ block · J light · K heavy · L special (ground slam)', VIEW_W / 2, 450);
  ctx.fillText('Down + Heavy launches — juggle them in the air. Low health = Ember Surge: faster meter.', VIEW_W / 2, 480);
  ctx.fillText('Best of 3 · 60-second rounds · M mutes music · Click a button or press 1 / 2', VIEW_W / 2, 510);
  ctx.font = '400 16px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.fillText('A demo fight plays behind this menu — the CPU is already warming up.', VIEW_W / 2, 560);
  ctx.restore();
}

export function handleMenuKeys(game) {
  if (consumePressed(MENU_KEYS.startCpu)) {
    playSound('select');
    startMatch(game, true);
    return true;
  }
  if (consumePressed(MENU_KEYS.startVersus)) {
    playSound('select');
    startMatch(game, false);
    return true;
  }
  return false;
}

export function handleMenuClick(game, x, y) {
  for (const b of game.menuButtons || []) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
      playSound('select');
      startMatch(game, b.action === 'cpu');
      return true;
    }
  }
  return false;
}

export function handleMatchEndKeys(game) {
  if (consumePressed(MENU_KEYS.confirm) || consumePressed(MENU_KEYS.startCpu)) {
    startMatch(game, true);
    return true;
  }
  if (consumePressed(MENU_KEYS.startVersus)) {
    startMatch(game, false);
    return true;
  }
  return false;
}

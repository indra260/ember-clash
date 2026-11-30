// Ember Clash — render.js
// One job: draw everything — the two fighters in every pose, the HUD, the
// sparks, the impact stars and the banners. Fighters are drawn from shapes:
// Pip a quick orange fox, Bram a broad grey-brown badger, distinct in
// silhouette and colour at any distance.

import { VIEW_W, VIEW_H, FLOOR_Y, MAX_HEALTH, MAX_METER, STAGES } from './config.js';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// --- fighters ---------------------------------------------------------------

function drawPip(ctx, f, t) {
  const c = f.def.color;
  const dark = f.def.dark;
  const light = f.def.light;
  const dir = f.facing;
  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.scale(dir, 1);
  const bob = f.state === 'idle' ? Math.sin(t * 0.12) * 2 : 0;
  const down = f.state === 'down' || f.state === 'ko';
  if (down) {
    // KO pose: lying on the floor, X eyes, dizzy stars circling above.
    ctx.rotate(-Math.PI / 2 + 0.12);
    ctx.translate(0, -6);
  } else if (f.state === 'launched') {
    ctx.rotate(-0.5);
  } else if (f.state === 'hitstun') {
    ctx.rotate(-0.16);
  } else if (f.state === 'attack' && f.moveName === 'heavy') {
    ctx.rotate(0.14);
  }
  const h = f.def.height;
  // Tail with a flame tip, swaying.
  const wag = Math.sin(t * 0.15 + f.walkPhase) * 8;
  ctx.fillStyle = c;
  ctx.beginPath();
  ctx.moveTo(-22, -52 + bob);
  ctx.quadraticCurveTo(-58, -66 + wag, -64, -34 + wag);
  ctx.quadraticCurveTo(-40, -28, -24, -40 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(-60, -36 + wag, 9, 0, Math.PI * 2);
  ctx.fill();
  // Legs.
  ctx.fillStyle = dark;
  const step = f.state === 'walk' ? Math.sin(f.walkPhase * 2) * 7 : 0;
  ctx.fillRect(-14, -30, 9, 30);
  ctx.fillRect(5 + step * 0.4, -30, 9, 30 - Math.abs(step) * 0.5);
  // Body.
  ctx.fillStyle = c;
  ctx.beginPath();
  ctx.ellipse(0, -58 + bob, 26, 34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff3e0';
  ctx.beginPath();
  ctx.ellipse(10, -48 + bob, 13, 20, 0, 0, Math.PI * 2);
  ctx.fill();
  // Head.
  ctx.fillStyle = c;
  ctx.beginPath();
  ctx.arc(8, -102 + bob, 21, 0, Math.PI * 2);
  ctx.fill();
  // Ears.
  ctx.beginPath();
  ctx.moveTo(-6, -116 + bob);
  ctx.lineTo(-2, -134 + bob);
  ctx.lineTo(8, -118 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(14, -118 + bob);
  ctx.lineTo(24, -132 + bob);
  ctx.lineTo(28, -114 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = light;
  ctx.beginPath();
  ctx.moveTo(0, -116 + bob);
  ctx.lineTo(3, -126 + bob);
  ctx.lineTo(7, -117 + bob);
  ctx.closePath();
  ctx.fill();
  // Snout.
  ctx.fillStyle = '#fff3e0';
  ctx.beginPath();
  ctx.ellipse(24, -96 + bob, 10, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#222';
  ctx.beginPath();
  ctx.arc(32, -98 + bob, 3, 0, Math.PI * 2);
  ctx.fill();
  // Eyes: X when KO'd, bright otherwise.
  if (down) {
    ctx.strokeStyle = '#222';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(2, -110 + bob); ctx.lineTo(10, -102 + bob);
    ctx.moveTo(10, -110 + bob); ctx.lineTo(2, -102 + bob);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#1c0f00';
    ctx.beginPath();
    ctx.arc(14, -106 + bob, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Arms: guard up when blocking, extended on attacks.
  ctx.strokeStyle = dark;
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (f.state === 'attack' && (f.moveName === 'jab' || f.moveName === 'heavy')) {
    const reach = f.moveName === 'jab' ? 44 : 58;
    ctx.moveTo(14, -66 + bob);
    ctx.lineTo(14 + reach, -70 + bob);
  } else if (f.blocking || f.state === 'blockstun') {
    ctx.moveTo(6, -70 + bob);
    ctx.lineTo(26, -88 + bob);
    ctx.moveTo(2, -58 + bob);
    ctx.lineTo(24, -72 + bob);
  } else if (f.state === 'attack' && f.moveName === 'sweep') {
    ctx.moveTo(10, -40 + bob);
    ctx.lineTo(40, -26);
  } else {
    ctx.moveTo(12, -66 + bob);
    ctx.lineTo(26, -52 + bob);
  }
  ctx.stroke();
  // Amber hit-flash: a translucent tint that keeps the fighter's own colours.
  if (f.flash > 0) {
    ctx.globalAlpha = (f.flash / 8) * 0.45;
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.ellipse(0, -58 + bob, 30, 62, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  // Ember surge glow when low on health.
  if (f.health <= 30 && f.health > 0 && f.state !== 'ko') {
    ctx.globalAlpha = 0.25 + 0.15 * Math.sin(t * 0.25);
    ctx.strokeStyle = '#ff5c1a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(0, -58 + bob, 36, 68, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  // Dizzy stars circling a KO'd fighter.
  if (down) {
    for (let i = 0; i < 3; i++) {
      const a = t * 0.08 + (i * Math.PI * 2) / 3;
      const sx = f.x + Math.cos(a) * 34;
      const sy = f.y - 66 + Math.sin(a) * 10;
      drawStar(ctx, sx, sy, 9, '#ffd166');
    }
  }
}

function drawBram(ctx, f, t) {
  const c = f.def.color;
  const dark = f.def.dark;
  const light = f.def.light;
  const dir = f.facing;
  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.scale(dir, 1);
  const bob = f.state === 'idle' ? Math.sin(t * 0.1 + 1) * 1.5 : 0;
  const down = f.state === 'down' || f.state === 'ko';
  if (down) {
    ctx.rotate(-Math.PI / 2 + 0.1);
    ctx.translate(0, -8);
  } else if (f.state === 'launched') {
    ctx.rotate(0.45);
  } else if (f.state === 'hitstun') {
    ctx.rotate(-0.12);
  } else if (f.state === 'attack' && f.moveName === 'heavy') {
    ctx.rotate(0.18);
  }
  const h = f.def.height;
  // Legs: thick and planted.
  ctx.fillStyle = dark;
  const step = f.state === 'walk' ? Math.sin(f.walkPhase * 2) * 5 : 0;
  ctx.fillRect(-24, -34, 16, 34);
  ctx.fillRect(10 + step * 0.4, -34, 16, 34 - Math.abs(step) * 0.5);
  // Body: a broad boulder of a badger.
  ctx.fillStyle = c;
  ctx.beginPath();
  ctx.ellipse(0, -66 + bob, 38, 44, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = light;
  ctx.beginPath();
  ctx.ellipse(8, -56 + bob, 22, 28, 0, 0, Math.PI * 2);
  ctx.fill();
  // Head with the badger stripe.
  ctx.fillStyle = c;
  ctx.beginPath();
  ctx.arc(10, -118 + bob, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f5f0e6';
  ctx.beginPath();
  ctx.ellipse(10, -118 + bob, 10, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  // Ears.
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.arc(-8, -138 + bob, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(26, -136 + bob, 7, 0, Math.PI * 2);
  ctx.fill();
  // Snout.
  ctx.fillStyle = light;
  ctx.beginPath();
  ctx.ellipse(30, -110 + bob, 11, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#222';
  ctx.beginPath();
  ctx.arc(39, -112 + bob, 3.5, 0, Math.PI * 2);
  ctx.fill();
  // Eyes.
  if (down) {
    ctx.strokeStyle = '#222';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(2, -126 + bob); ctx.lineTo(12, -118 + bob);
    ctx.moveTo(12, -126 + bob); ctx.lineTo(2, -118 + bob);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#1c0f00';
    ctx.beginPath();
    ctx.arc(16, -122 + bob, 3.6, 0, Math.PI * 2);
    ctx.fill();
  }
  // Arms: huge paws, claws on the heavy.
  ctx.strokeStyle = dark;
  ctx.lineWidth = 12;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (f.state === 'attack' && f.moveName === 'heavy') {
    ctx.moveTo(20, -80 + bob);
    ctx.lineTo(20 + 78, -84 + bob);
    ctx.stroke();
    ctx.strokeStyle = '#e8e0d0';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(98, -90 + bob); ctx.lineTo(108, -84 + bob);
    ctx.moveTo(98, -84 + bob); ctx.lineTo(108, -78 + bob);
    ctx.stroke();
  } else if (f.state === 'attack' && f.moveName === 'sweep') {
    ctx.moveTo(16, -50 + bob);
    ctx.lineTo(52, -30);
    ctx.stroke();
  } else if (f.blocking || f.state === 'blockstun') {
    ctx.moveTo(10, -84 + bob);
    ctx.lineTo(34, -104 + bob);
    ctx.moveTo(4, -66 + bob);
    ctx.lineTo(32, -84 + bob);
    ctx.stroke();
  } else {
    ctx.moveTo(18, -80 + bob);
    ctx.lineTo(38, -62 + bob);
    ctx.stroke();
  }
  if (f.flash > 0) {
    ctx.globalAlpha = (f.flash / 8) * 0.45;
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.ellipse(0, -66 + bob, 42, 72, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  if (f.health <= 30 && f.health > 0 && f.state !== 'ko') {
    ctx.globalAlpha = 0.25 + 0.15 * Math.sin(t * 0.25);
    ctx.strokeStyle = '#ff5c1a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(0, -66 + bob, 48, 78, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  if (down) {
    for (let i = 0; i < 3; i++) {
      const a = t * 0.08 + (i * Math.PI * 2) / 3;
      const sx = f.x + Math.cos(a) * 40;
      const sy = f.y - 76 + Math.sin(a) * 10;
      drawStar(ctx, sx, sy, 10, '#ffd166');
    }
  }
}

export function drawFighter(ctx, f, t) {
  if (f.id === 'pip') drawPip(ctx, f, t);
  else drawBram(ctx, f, t);
}

export function drawStar(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 - Math.PI / 2;
    const rad = i % 2 === 0 ? r : r * 0.42;
    const px = x + Math.cos(a) * rad;
    const py = y + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

// --- effects ----------------------------------------------------------------

export function drawEffects(ctx, combat) {
  for (const s of combat.sparks) {
    ctx.globalAlpha = Math.max(0, s.life / s.maxLife);
    ctx.fillStyle = s.color;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const st of combat.stars) {
    const p = st.life / st.maxLife;
    ctx.globalAlpha = p;
    drawStar(ctx, st.x, st.y, st.size * (0.6 + 0.4 * p), '#ffffff');
    ctx.globalAlpha = p * 0.8;
    drawStar(ctx, st.x, st.y, st.size * 0.55 * p, '#ffd166');
  }
  ctx.globalAlpha = 1;
  for (const pr of combat.projectiles) {
    ctx.fillStyle = '#ff7a1a';
    ctx.beginPath();
    ctx.arc(pr.x, pr.y, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(pr.x, pr.y, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,122,26,0.5)';
    ctx.beginPath();
    ctx.arc(pr.x - pr.vx * 2, pr.y, 10, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const sw of combat.shockwaves) {
    const p = sw.life / sw.maxLife;
    ctx.globalAlpha = p * 0.7;
    ctx.fillStyle = '#c9b8a3';
    ctx.beginPath();
    ctx.ellipse(sw.x, sw.y - 10, 90 * (1 - p * 0.4), 26 * p + 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  for (const t of combat.floatingTexts) {
    ctx.globalAlpha = Math.min(1, t.life / 20);
    ctx.font = `900 ${t.size}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    ctx.strokeText(t.text, t.x, t.y);
    ctx.fillStyle = t.color;
    ctx.fillText(t.text, t.x, t.y);
  }
  ctx.globalAlpha = 1;
}

// --- HUD --------------------------------------------------------------------

function healthBar(ctx, x, y, w, h, frac, color, flip) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  rr(ctx, x - 3, y - 3, w + 6, h + 6, 6);
  ctx.fill();
  ctx.fillStyle = '#2a1210';
  ctx.fillRect(x, y, w, h);
  const fw = Math.max(0, w * frac);
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  grad.addColorStop(0, color);
  grad.addColorStop(1, '#ffd166');
  ctx.fillStyle = grad;
  if (flip) ctx.fillRect(x + w - fw, y, fw, h);
  else ctx.fillRect(x, y, fw, h);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillRect(x, y, w, 3);
}

function meterBar(ctx, x, y, w, h, frac, color, flip) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  rr(ctx, x - 2, y - 2, w + 4, h + 4, 5);
  ctx.fill();
  ctx.fillStyle = '#101418';
  ctx.fillRect(x, y, w, h);
  const fw = Math.max(0, w * frac);
  ctx.fillStyle = color;
  if (flip) ctx.fillRect(x + w - fw, y, fw, h);
  else ctx.fillRect(x, y, fw, h);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(x + w * 0.5 - 1, y, 2, h);
}

export function drawHud(ctx, game) {
  const { p1, p2, timeLeft, round, stage } = game;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  // Names + health.
  ctx.font = '900 26px system-ui, sans-serif';
  ctx.fillStyle = '#fff';
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 6;
  ctx.fillText('PIP', 36, 52);
  ctx.textAlign = 'right';
  ctx.fillText('BRAM', VIEW_W - 36, 52);
  ctx.shadowBlur = 0;
  healthBar(ctx, 36, 60, 480, 22, p1.health / MAX_HEALTH, '#ff7a1a', false);
  healthBar(ctx, VIEW_W - 36 - 480, 60, 480, 22, p2.health / MAX_HEALTH, '#8a7a66', true);
  // Round pips.
  for (let i = 0; i < 2; i++) {
    ctx.fillStyle = i < p1.roundsWon ? '#ffd166' : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(52 + i * 26, 100, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = i < p2.roundsWon ? '#ffd166' : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(VIEW_W - 52 - i * 26, 100, 8, 0, Math.PI * 2);
    ctx.fill();
  }
  // Timer.
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath();
  ctx.arc(VIEW_W / 2, 66, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = timeLeft <= 10 ? '#ff3b30' : '#fff';
  ctx.font = '900 34px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.ceil(timeLeft)), VIEW_W / 2, 78);
  // Round + stage line, clear of the stage art.
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText(`ROUND ${round}  •  ${stage.name}`, VIEW_W / 2, 122);
  // Momentum bar: who is winning the recent exchanges.
  const mw = 220;
  const mx = VIEW_W / 2 - mw / 2;
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  rr(ctx, mx - 2, 132, mw + 4, 12, 6);
  ctx.fill();
  ctx.fillStyle = '#ff7a1a';
  const m = game.combat.momentum;
  if (m > 0) ctx.fillRect(VIEW_W / 2, 134, (mw / 2) * (m / 100), 8);
  else if (m < 0) ctx.fillRect(VIEW_W / 2 + (mw / 2) * (m / 100), 134, (mw / 2) * (-m / 100), 8);
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.fillText('MOMENTUM', VIEW_W / 2, 160);
  // Meters.
  meterBar(ctx, 36, VIEW_H - 34, 300, 14, p1.meter / MAX_METER, '#ff9f1c', false);
  meterBar(ctx, VIEW_W - 36 - 300, VIEW_H - 34, 300, 14, p2.meter / MAX_METER, '#7fd4ff', true);
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd166';
  ctx.fillText('SPECIAL [R] — 50', 36, VIEW_H - 42);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#bfe9ff';
  ctx.fillText('SPECIAL [L] — 50', VIEW_W - 36, VIEW_H - 42);
  // Combo counter, big at the side of the attacker.
  const cb = game.combat.combo;
  if (cb.hits >= 2) {
    const atk = cb.attacker;
    const x = atk.id === 'pip' ? 150 : VIEW_W - 150;
    ctx.textAlign = 'center';
    ctx.font = '900 44px system-ui, sans-serif';
    ctx.lineWidth = 7;
    ctx.strokeStyle = 'rgba(0,0,0,0.75)';
    ctx.strokeText(`${cb.hits}`, x, 260);
    ctx.fillStyle = '#ffd166';
    ctx.fillText(`${cb.hits}`, x, 260);
    ctx.font = '900 22px system-ui, sans-serif';
    ctx.strokeText('HIT COMBO', x, 290);
    ctx.fillStyle = '#fff';
    ctx.fillText('HIT COMBO', x, 290);
  }
  ctx.textAlign = 'left';
}

export function drawBanner(ctx, text, sub, color) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(0, 250, VIEW_W, 150);
  ctx.font = '900 92px system-ui, sans-serif';
  ctx.lineWidth = 12;
  ctx.strokeStyle = 'rgba(0,0,0,0.8)';
  ctx.strokeText(text, VIEW_W / 2, 340);
  ctx.fillStyle = color;
  ctx.fillText(text, VIEW_W / 2, 340);
  if (sub) {
    ctx.font = '700 26px system-ui, sans-serif';
    ctx.fillStyle = '#fff';
    ctx.fillText(sub, VIEW_W / 2, 382);
  }
  ctx.restore();
}

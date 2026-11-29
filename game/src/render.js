// Ember Clash — everything the eye sees: the two fighters, the HUD and
// the banners. Pip and Bram are drawn from the same skeleton but with
// different silhouettes and colours, so they read apart at a glance.
// A hit flash never bleaches a fighter white: it tints the fighter's own
// palette toward warm amber and adds a coloured outline.

import { WORLD } from './config.js';

// Mix a hex colour toward amber by t (0..1). Keeps the fighter's own hue.
function tint(hex, t) {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const m = (c, target) => Math.round(c + (target - c) * t);
  return `rgb(${m(r, 255)},${m(g, 207)},${m(b, 77)})`;
}

function limb(ctx, x1, y1, x2, y2, w, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function ellipse(ctx, x, y, rx, ry, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function circle(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

export function drawFighter(ctx, f, cam, time) {
  const [sx, sy] = cam.toScreen(f.x, f.y);
  const z = cam.zoom;
  const pal = f.def.palette;
  const flash = f.flash;
  const P = {};
  for (const k of Object.keys(pal)) P[k] = flash > 0 ? tint(pal[k], flash * 0.55) : pal[k];
  const pose = f.pose();

  ctx.save();
  ctx.translate(sx, sy);
  if (pose.lying) {
    // KO pose: flat on the back, head to the side, X eyes, dizzy stars.
    ctx.scale(f.facing * z, z);
    ctx.rotate(-0.06);
    ellipse(ctx, 0, -16, 62, 17, P.furDark);
    ellipse(ctx, 0, -24, 52, 15, P.fur);
    ellipse(ctx, -6, -26, 30, 9, P.belly);
    // Head slumped to the side.
    circle(ctx, 66, -18, 22, P.fur);
    if (f.which === 'pip') {
      ctx.fillStyle = P.fur;
      ctx.beginPath(); ctx.moveTo(56, -34); ctx.lineTo(50, -56); ctx.lineTo(66, -40); ctx.closePath(); ctx.fill();
    }
    // X eyes: the readable "out cold" signal.
    ctx.strokeStyle = P.eye;
    ctx.lineWidth = 3;
    for (const [ex, ey] of [[60, -22], [72, -20]]) {
      ctx.beginPath();
      ctx.moveTo(ex - 4, ey - 4); ctx.lineTo(ex + 4, ey + 4);
      ctx.moveTo(ex + 4, ey - 4); ctx.lineTo(ex - 4, ey + 4);
      ctx.stroke();
    }
    // Dizzy stars circling the head.
    for (let i = 0; i < 3; i++) {
      const a = time * 2.4 + (i * Math.PI * 2) / 3;
      const px = 66 + Math.cos(a) * 30;
      const py = -44 + Math.sin(a) * 8;
      drawMiniStar(ctx, px, py, 6, '#ffd34d');
    }
    limb(ctx, 30, -28, 52, -44, 8, P.fur);
    limb(ctx, -30, -20, -52, -34, 9, P.furDark);
    if (f.which === 'pip') {
      limb(ctx, -58, -18, -84, -30, 10, P.flame);
      circle(ctx, -88, -32, 7, P.flameCore);
    }
    ctx.restore();
    return;
  }

  ctx.scale(f.facing * z, z);
  ctx.rotate(pose.lean);
  const crouch = pose.crouch * 18;
  const bob = f.state === 'idle' ? Math.sin(time * 2.4 + f.id * 2) * 2.5 : 0;
  const hipY = -72 + crouch;
  const shoulderY = -118 + crouch + bob * 0.4;
  const headY = -152 + crouch + bob;

  // --- Tail (behind the body). Pip: long flame-tipped tail. Bram: stub. ---
  if (f.which === 'pip') {
    const wag = Math.sin(time * 5 + f.id) * 6;
    limb(ctx, -24, -88, -52, -104 + wag, 13, P.fur);
    limb(ctx, -52, -104 + wag, -66, -84 + wag, 11, P.flame);
    circle(ctx, -67, -82 + wag, 8, P.flameCore);
  } else {
    limb(ctx, -26, -86, -40, -78, 12, P.furDark);
  }

  // --- Legs. ---
  const legSwing = pose.legF * 26;
  limb(ctx, -8, hipY, -14 + legSwing * 0.4, -6, 13, P.pants);
  limb(ctx, 8, hipY, 16 - legSwing * 0.4, -6, 13, P.pants);
  ellipse(ctx, -14 + legSwing * 0.4, -4, 11, 5, P.glove);
  ellipse(ctx, 16 - legSwing * 0.4, -4, 11, 5, P.glove);

  // --- Body: Bram is a broad boulder, Pip a lean fox. ---
  const bw = f.which === 'bram' ? 38 : 30;
  ellipse(ctx, 0, -102 + crouch, bw, 40 - crouch * 0.3, P.fur);
  ellipse(ctx, 4, -96 + crouch, bw - 12, 28, P.belly);
  if (f.which === 'bram') {
    // Stone pauldron on the front shoulder.
    circle(ctx, 16, shoulderY + 2, 15, '#8d8578');
    circle(ctx, 16, shoulderY + 2, 9, '#6b6357');
    // Badger back stripe.
    limb(ctx, -6, -138 + crouch, -10, -78, 5, P.belly);
  }

  // --- Back arm, then head, then front arm (so the front arm reads). ---
  arm(ctx, -12, shoulderY, pose.armB + 0.5, P);
  drawHead(ctx, f, P, headY, time);
  arm(ctx, 12, shoulderY, pose.armF, P);

  // --- Hit tint outline: a warm amber ring, never a white wash. ---
  if (flash > 0) {
    ctx.save();
    ctx.globalAlpha = flash * 0.85;
    ctx.strokeStyle = '#ffc23d';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(0, -84 + crouch, 46, 82, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function arm(ctx, sx, sy, angle, P) {
  const ex = sx + Math.cos(angle) * 40;
  const ey = sy + Math.sin(angle) * 40;
  limb(ctx, sx, sy, ex, ey, 11, P.fur);
  circle(ctx, ex, ey, 9, P.glove);
}

function drawHead(ctx, f, P, headY, time) {
  const pip = f.which === 'pip';
  circle(ctx, 8, headY, pip ? 25 : 27, P.fur);
  if (pip) {
    // Tall fox ears.
    ctx.fillStyle = P.fur;
    ctx.beginPath(); ctx.moveTo(-6, headY - 18); ctx.lineTo(-14, headY - 46); ctx.lineTo(6, headY - 26); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(14, headY - 20); ctx.lineTo(20, headY - 48); ctx.lineTo(28, headY - 22); ctx.closePath(); ctx.fill();
    ctx.fillStyle = P.ear;
    ctx.beginPath(); ctx.moveTo(-8, headY - 24); ctx.lineTo(-12, headY - 40); ctx.lineTo(-1, headY - 28); ctx.closePath(); ctx.fill();
    // Ember tuft on the forehead.
    drawMiniStar(ctx, 8, headY - 24, 5, P.flame);
    // Muzzle + nose.
    ellipse(ctx, 26, headY + 6, 12, 8, P.belly);
    circle(ctx, 36, headY + 2, 4, P.eye);
  } else {
    // Round badger ears and the white face stripe.
    circle(ctx, -10, headY - 22, 8, P.ear);
    circle(ctx, 24, headY - 22, 8, P.ear);
    ellipse(ctx, 12, headY - 2, 13, 20, P.belly);
    ellipse(ctx, 26, headY + 8, 10, 7, P.belly);
    circle(ctx, 36, headY + 4, 4, P.eye);
  }
  // Eye: a bright dot, or X when dizzied (never used standing, kept for hits).
  const eyeY = headY - 4;
  if (f.state === 'hit') {
    ctx.strokeStyle = P.eye;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(12, eyeY - 3); ctx.lineTo(20, eyeY + 3);
    ctx.moveTo(20, eyeY - 3); ctx.lineTo(12, eyeY + 3);
    ctx.stroke();
  } else {
    circle(ctx, 16, eyeY, 3.5, P.eye);
    circle(ctx, 17.5, eyeY - 1, 1.2, '#ffffff');
  }
}

function drawMiniStar(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const rr = i % 2 === 0 ? r : r * 0.4;
    ctx[i === 0 ? 'moveTo' : 'lineTo'](x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath(); ctx.fill();
}

// ---------------------------------------------------------------- HUD ----

export function drawHUD(ctx, match) {
  const [a, b] = match.fighters;
  bar(ctx, 28, 22, 540, 26, a, false);
  bar(ctx, 712, 22, 540, 26, b, true);
  // Names and round pips.
  ctx.textAlign = 'left';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillStyle = '#fff';
  ctx.fillText(`P1 · ${a.def.name} ${a.def.title}`, 30, 92);
  ctx.textAlign = 'right';
  ctx.fillText(`P2 · ${b.def.name} ${b.def.title}`, 1250, 92);
  pips(ctx, 30, 110, a.roundsWon, '#ffb347');
  pips(ctx, 1250, 110, b.roundsWon, '#c9b458', true);
  // Timer badge in the middle.
  ctx.fillStyle = 'rgba(20,10,20,0.72)';
  ctx.beginPath();
  ctx.moveTo(640, 8); ctx.lineTo(690, 8); ctx.lineTo(682, 62); ctx.lineTo(598, 62); ctx.lineTo(590, 8);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#ffd34d';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.max(0, Math.ceil(match.timer))), 640, 48);
  // Round label under the timer.
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillStyle = '#ffd34d';
  ctx.fillText(`ROUND ${match.round}`, 640, 82);
  // Mode + mute hint, bottom corners, out of the stage's way.
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.textAlign = 'left';
  ctx.fillText(match.mode === 'versus' ? '2 PLAYERS · P1: A/D + F/G/H · P2: Arrows + , . /' : 'VS CPU · A/D move · W jump · F light · G heavy · H special', 28, 706);
  ctx.textAlign = 'right';
  ctx.fillText('M mute · P pause · Esc menu', 1252, 706);
}

function bar(ctx, x, y, w, h, f, flip) {
  // Frame.
  ctx.fillStyle = 'rgba(10,6,10,0.7)';
  ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  // Empty track.
  ctx.fillStyle = '#3d1420';
  ctx.fillRect(x, y, w, h);
  // Fill: Pip burns orange, Bram is stone gold.
  const frac = Math.max(0, f.hp / WORLD.maxHp);
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  if (f.which === 'pip') { grad.addColorStop(0, '#ff7a1e'); grad.addColorStop(1, '#ffc23d'); }
  else { grad.addColorStop(0, '#b8a05a'); grad.addColorStop(1, '#e8d9a0'); }
  ctx.fillStyle = grad;
  const fw = Math.round(w * frac);
  if (flip) ctx.fillRect(x + w - fw, y, fw, h);
  else ctx.fillRect(x, y, fw, h);
  // Low-health pulse.
  if (frac < 0.25) {
    ctx.fillStyle = `rgba(255,60,40,${0.25 + 0.2 * Math.sin(Date.now() / 130)})`;
    ctx.fillRect(x, y, w, h);
  }
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
  // Meter bar underneath.
  const my = y + h + 6;
  ctx.fillStyle = 'rgba(10,6,10,0.7)';
  ctx.fillRect(x - 2, my - 2, w + 4, 12);
  ctx.fillStyle = '#1d2a44';
  ctx.fillRect(x, my, w, 8);
  const mw = Math.round(w * (f.meter / WORLD.maxMeter));
  ctx.fillStyle = f.meter >= WORLD.specialCost ? '#37d0ff' : '#2a7ea8';
  if (flip) ctx.fillRect(x + w - mw, my, mw, 8);
  else ctx.fillRect(x, my, mw, 8);
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, my, w, 8);
  if (f.meter >= WORLD.specialCost) {
    ctx.fillStyle = '#bff1ff';
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.textAlign = flip ? 'right' : 'left';
    ctx.fillText('SPECIAL READY', flip ? x + w : x, my + 20);
  }
}

function pips(ctx, x, y, won, color, right) {
  for (let i = 0; i < 2; i++) {
    const px = right ? x - i * 26 : x + i * 26;
    ctx.beginPath();
    ctx.arc(px, y, 8, 0, Math.PI * 2);
    ctx.fillStyle = i < won ? color : 'rgba(255,255,255,0.25)';
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

// ------------------------------------------------------------- banners ----

export function drawBanner(ctx, text, sub, color, scale) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.translate(640, 300);
  ctx.scale(scale || 1, scale || 1);
  ctx.font = 'bold 92px system-ui, sans-serif';
  ctx.lineWidth = 14;
  ctx.strokeStyle = 'rgba(20,8,4,0.85)';
  ctx.strokeText(text, 0, 0);
  ctx.fillStyle = color || '#ffd34d';
  ctx.fillText(text, 0, 0);
  if (sub) {
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.lineWidth = 7;
    ctx.strokeText(sub, 0, 48);
    ctx.fillStyle = '#fff';
    ctx.fillText(sub, 0, 48);
  }
  ctx.restore();
}

export function drawTitle(ctx, match, time) {
  ctx.fillStyle = 'rgba(16,8,24,0.45)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.textAlign = 'center';
  ctx.font = 'bold 96px system-ui, sans-serif';
  ctx.lineWidth = 12;
  ctx.strokeStyle = 'rgba(20,8,4,0.9)';
  ctx.strokeText('EMBER CLASH', 640, 190);
  const g = ctx.createLinearGradient(0, 110, 0, 200);
  g.addColorStop(0, '#ffc23d');
  g.addColorStop(1, '#ff5a1e');
  ctx.fillStyle = g;
  ctx.fillText('EMBER CLASH', 640, 190);
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillStyle = '#ffe3b3';
  ctx.fillText('Pip the Ember Fox  vs  Bram the Boulder Badger', 640, 232);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillStyle = '#fff';
  ctx.fillText('Best of 3 rounds · 60 seconds · first to 2 round wins', 640, 266);
  // Menu buttons.
  const blink = Math.sin(time * 4) > -0.2;
  button(ctx, 640, 350, 420, 58, '1 — VS CPU  (you are Pip)', match.hover === 0, blink);
  button(ctx, 640, 424, 420, 58, '2 — TWO PLAYERS  (Pip vs Bram)', match.hover === 1, blink);
  button(ctx, 640, 498, 420, 58, 'Watch the demo fight', match.hover === 2, blink);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.fillText('P1: A/D move · W jump · S block · F light · G heavy · H special', 640, 580);
  ctx.fillText('P2: ←/→ move · ↑ jump · ↓ block · , light · . heavy · / special', 640, 606);
  ctx.fillText('Click a button or press 1 / 2 / 3 · Enter starts VS CPU', 640, 640);
}

function button(ctx, cx, cy, w, h, label, hover, blink) {
  ctx.fillStyle = hover ? 'rgba(255,160,60,0.92)' : 'rgba(20,10,20,0.78)';
  ctx.strokeStyle = hover ? '#fff' : '#ffb347';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(cx - w / 2, cy - h / 2, w, h, 10);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = hover ? '#241207' : (blink ? '#ffe3b3' : '#fff');
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, cx, cy + 7);
}

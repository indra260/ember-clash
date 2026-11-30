// Ember Clash — stage.js
// One job: paint the stage behind the fighters. Three arenas, one per round,
// each with its own sky, parallax silhouettes and props — drawn from shapes,
// never from an image file, so the stage never fights the sprites.

import { VIEW_W, VIEW_H, FLOOR_Y } from './config.js';

function ridge(ctx, baseY, amp, color, seed, parallax) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, VIEW_H);
  for (let x = 0; x <= VIEW_W; x += 32) {
    const y = baseY + Math.sin((x + seed) * 0.011 + parallax) * amp + Math.sin((x + seed) * 0.031) * amp * 0.4;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(VIEW_W, VIEW_H);
  ctx.closePath();
  ctx.fill();
}

function drawTrees(ctx, stage, camX) {
  ctx.fillStyle = stage.mid;
  for (let i = 0; i < 9; i++) {
    const wx = i * 170 - ((camX * 0.25) % 170);
    const h = 130 + ((i * 53) % 70);
    const x = wx - 60;
    ctx.fillRect(x + 14, FLOOR_Y - h + 40, 10, h);
    ctx.beginPath();
    ctx.moveTo(x - 18, FLOOR_Y - h + 60);
    ctx.lineTo(x + 19, FLOOR_Y - h - 30);
    ctx.lineTo(x + 56, FLOOR_Y - h + 60);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = stage.accent;
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    ctx.arc(x + 19, FLOOR_Y - h - 34, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = stage.mid;
  }
}

function drawFalls(ctx, stage, camX) {
  ctx.fillStyle = stage.mid;
  for (let i = 0; i < 5; i++) {
    const wx = i * 300 - ((camX * 0.3) % 300);
    ctx.fillRect(wx, 120, 54, FLOOR_Y - 120);
    ctx.fillStyle = 'rgba(200,235,255,0.55)';
    ctx.fillRect(wx + 12, 120, 30, FLOOR_Y - 120);
    ctx.fillStyle = stage.mid;
    ctx.beginPath();
    ctx.ellipse(wx + 27, FLOOR_Y - 6, 60, 14, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  for (let i = 0; i < 4; i++) {
    const wx = ((i * 331 + 90) % 1280) - ((camX * 0.15) % 40);
    ctx.fillRect(wx, 60, 3, 130);
  }
}

function drawStalls(ctx, stage, camX) {
  for (let i = 0; i < 6; i++) {
    const wx = i * 230 - ((camX * 0.35) % 230);
    const x = wx - 40;
    ctx.fillStyle = stage.mid;
    ctx.fillRect(x, FLOOR_Y - 120, 150, 120);
    ctx.fillStyle = i % 2 ? '#c0392b' : stage.accent;
    ctx.beginPath();
    ctx.moveTo(x - 10, FLOOR_Y - 118);
    ctx.lineTo(x + 160, FLOOR_Y - 118);
    ctx.lineTo(x + 140, FLOOR_Y - 158);
    ctx.lineTo(x + 10, FLOOR_Y - 158);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd166';
    for (let j = 0; j < 3; j++) {
      ctx.beginPath();
      ctx.arc(x + 30 + j * 45, FLOOR_Y - 92, 8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(x + 10, FLOOR_Y - 40, 130, 40);
  }
}

export function drawStage(ctx, stage, camX, camZoom, time) {
  // Sky gradient.
  const sky = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
  sky.addColorStop(0, stage.sky[0]);
  sky.addColorStop(1, stage.sky[1]);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Sun / moon.
  ctx.fillStyle = stage.sun;
  ctx.globalAlpha = 0.9;
  ctx.beginPath();
  ctx.arc(1050 - camX * 0.05, 110, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.25;
  ctx.beginPath();
  ctx.arc(1050 - camX * 0.05, 110, 66, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  // Parallax ridges.
  ridge(ctx, 470, 26, stage.far, 40, camX * 0.001);
  ridge(ctx, 540, 20, stage.mid, 130, camX * 0.002);
  // Props.
  if (stage.prop === 'trees') drawTrees(ctx, stage, camX);
  if (stage.prop === 'falls') drawFalls(ctx, stage, camX);
  if (stage.prop === 'stalls') drawStalls(ctx, stage, camX);
  // Ground.
  ctx.fillStyle = stage.ground;
  ctx.fillRect(0, FLOOR_Y, VIEW_W, VIEW_H - FLOOR_Y);
  ctx.fillStyle = stage.groundTop;
  ctx.fillRect(0, FLOOR_Y, VIEW_W, 10);
  // Drifting embers / snow / lantern light, per stage.
  ctx.fillStyle = stage.accent;
  for (let i = 0; i < 14; i++) {
    const px = (i * 173 + time * (0.3 + (i % 3) * 0.2)) % 1300 - 10;
    const py = 120 + ((i * 97) % 420) + Math.sin(time * 0.02 + i) * 12;
    ctx.globalAlpha = 0.35 + 0.3 * Math.sin(time * 0.05 + i * 2);
    ctx.beginPath();
    ctx.arc(px, py, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Stage edge markers: the fighters can never leave the lit floor.
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(64, FLOOR_Y, 4, VIEW_H - FLOOR_Y);
  ctx.fillRect(1212, FLOOR_Y, 4, VIEW_H - FLOOR_Y);
}

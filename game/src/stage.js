// Ember Clash — the dusk field and the fight camera.
// The camera tracks the fighters' midpoint and zooms so they stay BIG:
// close together the lens tightens, far apart it eases out, and the sky
// never eats half the frame. The stage is painted in layers — sky, sun,
// hills, trees, torches, ground — so it reads behind the fighters without
// ever fighting them.

import { WORLD, CAMERA } from './config.js';

export class Camera {
  constructor() {
    this.x = WORLD.width / 2;
    this.zoom = 1.2;
    this.shake = 0;
    this.shakeT = 0;
  }

  addShake(amount) { this.shake = Math.min(1, this.shake + amount); }

  update(dt, a, b) {
    const mid = (a.x + b.x) / 2;
    const dist = Math.abs(a.x - b.x);
    // Fit both fighters plus a margin: zoom out as they separate, in as
    // they close. At a brawl's distance the fighters are ~220px tall.
    const targetZoom = Math.max(
      CAMERA.minZoom,
      Math.min(CAMERA.maxZoom, 1280 / (dist + CAMERA.zoomSlack)),
    );
    // Smooth the zoom toward the fit: fighters grow as they close in.
    this.zoom += (targetZoom - this.zoom) * Math.min(1, dt * 4);
    const viewW = 1280 / this.zoom;
    const targetX = Math.max(viewW / 2, Math.min(WORLD.width - viewW / 2, mid));
    this.x += (targetX - this.x) * Math.min(1, dt * 6);
    this.shake = Math.max(0, this.shake - dt * 2.2);
    this.shakeT += dt * 47;
  }

  // World (x, height-above-ground) -> canvas pixels.
  toScreen(x, y) {
    const sx = (x - this.x) * this.zoom + 640;
    const sy = CAMERA.groundScreenY - y * this.zoom;
    if (this.shake > 0.01) {
      const m = this.shake * this.shake * 13;
      return [sx + Math.sin(this.shakeT * 1.3) * m, sy + Math.cos(this.shakeT * 1.7) * m * 0.7];
    }
    return [sx, sy];
  }

  get viewLeft() { return this.x - 640 / this.zoom; }
  get viewRight() { return this.x + 640 / this.zoom; }
}

export function drawStage(ctx, cam, time, fighters) {
  const W = 1280, H = 720;
  // --- Sky: a dusk gradient, warm at the horizon, violet above. ---
  const sky = ctx.createLinearGradient(0, 0, 0, CAMERA.groundScreenY);
  sky.addColorStop(0, '#2b1e4e');
  sky.addColorStop(0.45, '#7a3a5e');
  sky.addColorStop(0.75, '#e2603c');
  sky.addColorStop(1, '#ffb347');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, CAMERA.groundScreenY + 2);

  // --- Low sun with a soft halo, sitting just above the horizon. ---
  const sunX = 640 + (cam.x - WORLD.width / 2) * -0.04;
  const sunY = 470;
  const halo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 150);
  halo.addColorStop(0, 'rgba(255,214,120,0.9)');
  halo.addColorStop(0.35, 'rgba(255,150,70,0.45)');
  halo.addColorStop(1, 'rgba(255,120,50,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 150, sunY - 150, 300, 300);
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath(); ctx.arc(sunX, sunY, 42, 0, Math.PI * 2); ctx.fill();

  // --- Distant hills, slow parallax. ---
  drawRidge(ctx, cam, 0.12, 505, '#4a2b52', 26, 620);
  drawRidge(ctx, cam, 0.22, 542, '#3a2140', 20, 430);

  // --- Tree line silhouettes, faster parallax, a few embers drifting. ---
  ctx.fillStyle = '#241631';
  const baseX = -((cam.x * 0.35) % 140);
  for (let x = baseX - 140; x < W + 160; x += 140) {
    const h = 52 + ((x * 7) % 37);
    drawTree(ctx, x + 40, 566, h);
  }

  // --- Ground: warm trampled earth with a grass lip at the top edge. ---
  const [gx0] = cam.toScreen(0, 0);
  const [gx1] = cam.toScreen(WORLD.width, 0);
  const groundTop = CAMERA.groundScreenY;
  const g = ctx.createLinearGradient(0, groundTop, 0, H);
  g.addColorStop(0, '#8a5a34');
  g.addColorStop(0.25, '#6e4526');
  g.addColorStop(1, '#4a2c17');
  ctx.fillStyle = g;
  ctx.fillRect(0, groundTop, W, H - groundTop);
  ctx.fillStyle = '#5d7a35';
  ctx.fillRect(0, groundTop, W, 7);
  ctx.fillStyle = '#7fae4a';
  ctx.fillRect(0, groundTop, W, 3);
  // Grass tufts and pebbles, seeded by world position so they don't crawl.
  ctx.strokeStyle = 'rgba(127,174,74,0.8)';
  ctx.lineWidth = 2;
  const start = Math.floor(cam.viewLeft / 46) * 46;
  for (let wx = start; wx < cam.viewRight + 46; wx += 46) {
    const [sx] = cam.toScreen(wx, 0);
    const sway = Math.sin(time * 1.6 + wx * 0.11) * 3;
    ctx.beginPath();
    ctx.moveTo(sx, groundTop + 4);
    ctx.lineTo(sx - 3 + sway, groundTop - 9);
    ctx.moveTo(sx + 4, groundTop + 4);
    ctx.lineTo(sx + 7 + sway, groundTop - 8);
    ctx.stroke();
  }
  // Arena edge torches: two flames that mark the bounds of the field.
  drawTorch(ctx, cam, 60, time);
  drawTorch(ctx, cam, WORLD.width - 60, time);

  // Soft contact shadows under both fighters.
  for (const f of fighters) {
    const [sx] = cam.toScreen(f.x, 0);
    const w = (f.state === 'ko' ? 120 : 84) * cam.zoom;
    ctx.fillStyle = 'rgba(20,8,4,0.35)';
    ctx.beginPath();
    ctx.ellipse(sx, groundTop + 12, w / 2, 9, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawRidge(ctx, cam, par, baseY, color, amp, wavelength) {
  // A smooth screen-space ridge that slides with parallax: no seams, no jumps.
  const off = (cam.x * par) % wavelength;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-4, baseY + 90);
  for (let sx = -20; sx <= 1300; sx += 26) {
    const y = baseY + Math.sin(((sx + off) / wavelength) * Math.PI * 2) * amp
      + Math.sin(((sx + off) / wavelength) * Math.PI * 5.3) * amp * 0.35;
    ctx.lineTo(sx, y);
  }
  ctx.lineTo(1284, baseY + 90);
  ctx.closePath();
  ctx.fill();
}

function drawTree(ctx, x, baseY, h) {
  ctx.beginPath();
  ctx.moveTo(x, baseY);
  ctx.lineTo(x - 16, baseY - h * 0.55);
  ctx.lineTo(x - 6, baseY - h * 0.55);
  ctx.lineTo(x, baseY - h);
  ctx.lineTo(x + 6, baseY - h * 0.55);
  ctx.lineTo(x + 16, baseY - h * 0.55);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(x - 2, baseY - h * 0.3, 4, h * 0.3);
}

function drawTorch(ctx, cam, wx, time) {
  const [sx] = cam.toScreen(wx, 0);
  if (sx < -40 || sx > 1320) return;
  const top = CAMERA.groundScreenY - 92 * cam.zoom;
  ctx.strokeStyle = '#3a2412';
  ctx.lineWidth = 6 * cam.zoom;
  ctx.beginPath();
  ctx.moveTo(sx, CAMERA.groundScreenY);
  ctx.lineTo(sx, top);
  ctx.stroke();
  const fl = 10 + Math.sin(time * 9 + wx) * 3;
  const fg = ctx.createRadialGradient(sx, top - 8, 1, sx, top - 8, 26);
  fg.addColorStop(0, 'rgba(255,240,170,0.95)');
  fg.addColorStop(0.5, 'rgba(255,140,40,0.7)');
  fg.addColorStop(1, 'rgba(255,90,20,0)');
  ctx.fillStyle = fg;
  ctx.beginPath();
  ctx.ellipse(sx, top - 8, 13, 16 + fl, 0, 0, Math.PI * 2);
  ctx.fill();
}

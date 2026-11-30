// Ember Clash — combat.js
// One job: what happens when fists meet — hit detection, blocking, combos,
// juggles, projectiles, hit-stop, sparks and shake. A hit lands once per swing;
// a launcher pops the victim up and the next hits juggle them in the air with
// damage that scales down each hit, so a long combo earns its keep.

import { activeHitbox, hurtbox, gainMeter, fighterWidth } from './fighter.js';
import { MAX_METER, CHIP_RATIO, JUGGLE_SCALE, COMBO_WINDOW_FRAMES, SURGE_HP } from './config.js';

export function makeCombat() {
  return {
    hitstop: 0,
    shake: 0,
    sparks: [], // {x, y, vx, vy, life, maxLife, color, size}
    stars: [], // impact stars: {x, y, life, maxLife, size, rot}
    projectiles: [], // {x, y, vx, owner, damage, life, kind}
    shockwaves: [], // {x, y, life, maxLife, owner}
    combo: { attacker: null, hits: 0, timer: 0, damage: 0 },
    floatingTexts: [], // {x, y, text, life, color, size}
    firstHitDone: false,
    momentum: 0, // -100..100, positive means Pip is winning the exchanges
  };
}

function overlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function spawnSparks(c, x, y, big, color) {
  const n = big ? 16 : 9;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = (big ? 7 : 4.5) * (0.5 + Math.random());
    c.sparks.push({
      x, y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 1.5,
      life: big ? 22 : 14,
      maxLife: big ? 22 : 14,
      color: color || (Math.random() < 0.5 ? '#ffd166' : '#ff7a1a'),
      size: big ? 5 : 3.5,
    });
  }
  // The 8-point impact star: one bold shape that reads even at a glance.
  c.stars.push({ x, y, life: 12, maxLife: 12, size: big ? 46 : 30, rot: Math.random() * 0.8 });
}

function addText(c, x, y, text, color, size) {
  c.floatingTexts.push({ x, y, text, life: 50, color, size: size || 28 });
}

// Apply one landed hit. Returns true when it connected.
function applyHit(c, attacker, victim, move, hitX, hitY, events, isJuggle) {
  const blocked = victim.blocking && victim.grounded && victim.state !== 'launched' && victim.state !== 'down';
  let dmg = move.damage;
  if (isJuggle) dmg = Math.max(1, Math.round(dmg * Math.pow(JUGGLE_SCALE, c.combo.hits)));
  if (blocked) {
    dmg = Math.max(1, Math.round(dmg * CHIP_RATIO));
    victim.health = Math.max(0, victim.health - dmg);
    victim.state = 'blockstun';
    victim.stateFrame = 0;
    victim.vx = attacker.facing * 2;
    // A block still shows the hit landing: blue-white sparks at the guard.
    spawnSparks(c, hitX, hitY, false, '#bfe9ff');
    events.push({ type: 'sound', name: 'block' });
    gainMeter(victim, 4);
    gainMeter(attacker, move.meter * 0.5);
    return true;
  }
  victim.health = Math.max(0, victim.health - dmg);
  victim.flash = 8; // amber flash that keeps the fighter's own colours
  victim.vx = attacker.facing * move.knock;
  gainMeter(attacker, move.meter);
  gainMeter(victim, 5);
  c.hitstop = Math.max(c.hitstop, move.hitstop);
  c.shake = Math.max(c.shake, move.damage >= 10 ? 9 : 5);
  spawnSparks(c, hitX, hitY, move.damage >= 10, null);

  if (move.launcher || victim.state === 'launched') {
    // Launcher or juggle hit: pop them up and keep them there.
    victim.state = 'launched';
    victim.stateFrame = 0;
    victim.vy = move.launch || -9;
    victim.grounded = false;
    victim.y -= 2;
  } else {
    victim.state = 'hitstun';
    victim.stateFrame = 0;
  }
  victim.comboTaken++;

  // Combo counting: same attacker, still inside the window.
  if (c.combo.attacker === attacker && c.combo.timer > 0) {
    c.combo.hits++;
    c.combo.damage += dmg;
  } else {
    c.combo = { attacker, hits: 1, timer: COMBO_WINDOW_FRAMES, damage: dmg };
  }
  if (c.combo.hits >= 2) {
    addText(c, victim.x, victim.y - victim.def.height - 46, `${c.combo.hits} HITS!`, '#ffd166', 30);
    events.push({ type: 'sound', name: 'combo' });
  }
  if (!c.firstHitDone) {
    c.firstHitDone = true;
    addText(c, 640, 200, 'FIRST HIT!', '#ff5c8a', 34);
  }
  // Momentum: who is winning the recent exchanges.
  c.momentum = Math.max(-100, Math.min(100, c.momentum + (attacker.id === 'pip' ? 8 : -8)));
  events.push({ type: 'sound', name: move.sound });
  return true;
}

export function resolveHits(c, p1, p2, events) {
  for (const [attacker, victim] of [[p1, p2], [p2, p1]]) {
    if (attacker.state !== 'attack' || !attacker.move) continue;
    // A special's payload leaves on its startup frame, hit or whiff.
    if (!attacker.spawned && attacker.stateFrame >= attacker.move.startup) {
      attacker.spawned = true;
      if (attacker.move.projectile) {
        c.projectiles.push({
          x: attacker.x + attacker.facing * 60, y: attacker.y - 70,
          vx: attacker.facing * 11, owner: attacker, damage: 12, life: 90, kind: 'fire',
        });
      }
      if (attacker.move.shockwave) {
        c.shockwaves.push({ x: attacker.x + attacker.facing * 90, y: attacker.y - 8, life: 26, maxLife: 26, owner: attacker });
      }
    }
    if (attacker.hasHit) continue;
    const hb = activeHitbox(attacker);
    if (!hb) continue;
    const vb = hurtbox(victim);
    if (!overlap(hb, vb)) continue;
    attacker.hasHit = true;
    const hitX = attacker.facing === 1 ? hb.x + hb.w : hb.x;
    const hitY = hb.y + hb.h / 2;
    const isJuggle = victim.state === 'launched' || !victim.grounded;
    applyHit(c, attacker, victim, attacker.move, hitX, hitY, events, isJuggle);
  }
}

export function updateProjectiles(c, p1, p2, events) {
  for (const pr of c.projectiles) {
    pr.x += pr.vx;
    pr.life--;
    for (const victim of [p1, p2]) {
      if (victim === pr.owner) continue;
      const vb = hurtbox(victim);
      if (pr.x > vb.x && pr.x < vb.x + vb.w && pr.y > vb.y && pr.y < vb.y + vb.h) {
        pr.life = 0;
        const fake = { damage: pr.damage, knock: 5, launch: -5, meter: 6, hitstop: 6, sound: 'fire' };
        applyHit(c, pr.owner, victim, fake, pr.x, pr.y, events, !victim.grounded);
        break;
      }
    }
  }
  c.projectiles = c.projectiles.filter((p) => p.life > 0 && p.x > 20 && p.x < 1260);
  for (const sw of c.shockwaves) {
    sw.life--;
    // The shockwave erupts where Bram slammed and hangs there, a wall of dust.
    for (const victim of [p1, p2]) {
      if (victim === sw.owner || sw.life < 20) continue;
      const vb = hurtbox(victim);
      const reach = 190;
      const inRange = sw.owner.facing === 1
        ? vb.x < sw.x + reach && vb.x + vb.w > sw.x
        : vb.x + vb.w > sw.x - reach && vb.x < sw.x;
      if (victim.grounded && inRange && victim.state !== 'launched') {
        const fake = { damage: 10, knock: 7, launch: -9, meter: 0, hitstop: 8, sound: 'slam' };
        applyHit(c, sw.owner, victim, fake, victim.x, victim.y - 40, events, false);
        sw.life = 0;
        break;
      }
    }
  }
  c.shockwaves = c.shockwaves.filter((s) => s.life > 0);
}

export function updateEffects(c) {
  if (c.hitstop > 0) c.hitstop--;
  if (c.shake > 0) c.shake *= 0.82;
  if (c.shake < 0.4) c.shake = 0;
  for (const s of c.sparks) {
    s.x += s.vx;
    s.y += s.vy;
    s.vy += 0.35;
    s.life--;
  }
  c.sparks = c.sparks.filter((s) => s.life > 0);
  for (const s of c.stars) s.life--;
  c.stars = c.stars.filter((s) => s.life > 0);
  for (const t of c.floatingTexts) {
    t.y -= 0.7;
    t.life--;
  }
  c.floatingTexts = c.floatingTexts.filter((t) => t.life > 0);
  if (c.combo.timer > 0) c.combo.timer--;
  if (c.combo.timer === 0) {
    c.combo.hits = 0;
    c.combo.damage = 0;
    c.combo.attacker = null;
  }
  // Momentum drifts back toward even when nothing lands.
  if (c.momentum > 0) c.momentum -= 0.15;
  if (c.momentum < 0) c.momentum += 0.15;
}

export function checkSurge(c, fighter, events) {
  if (fighter.health <= SURGE_HP && fighter.health > 0 && !fighter.surgeAnnounced) {
    fighter.surgeAnnounced = true;
    // High above the fighter, clear of the combo callout.
    addText(c, fighter.x, fighter.y - fighter.def.height - 110, 'EMBER SURGE!', '#ff5c1a', 30);
    events.push({ type: 'sound', name: 'surge' });
  }
}

export function resetCombat(c) {
  c.hitstop = 0;
  c.shake = 0;
  c.sparks.length = 0;
  c.stars.length = 0;
  c.projectiles.length = 0;
  c.shockwaves.length = 0;
  c.floatingTexts.length = 0;
  c.combo = { attacker: null, hits: 0, timer: 0, damage: 0 };
  c.firstHitDone = false;
  c.momentum = 0;
}

// Keep fighters from standing inside each other.
export function separateFighters(p1, p2) {
  const minDist = (fighterWidth(p1) + fighterWidth(p2)) / 2 - 6;
  const dx = p2.x - p1.x;
  if (Math.abs(dx) < minDist) {
    const push = (minDist - Math.abs(dx)) / 2;
    const dir = dx >= 0 ? 1 : -1;
    if (p1.state !== 'ko' && p1.state !== 'down') p1.x -= dir * push;
    if (p2.state !== 'ko' && p2.state !== 'down') p2.x += dir * push;
  }
}

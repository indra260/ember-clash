// Ember Clash — the match: phases, rounds, timer, KO, camera, effects.
// It owns the two fighters, the projectiles and the particles, and hands
// each frame to the stage and the renderer. Phases: title, intro, fight,
// roundEnd, matchEnd. Attract mode runs a CPU-vs-CPU demo behind the title.

import { WORLD } from './config.js';
import { Fighter } from './fighter.js';
import { Brain } from './ai.js';
import { Particles } from './particles.js';
import { Projectile, clashProjectiles } from './projectiles.js';
import { Camera, drawStage } from './stage.js';
import { drawFighter, drawHUD, drawBanner, drawTitle } from './render.js';
import { separate } from './physics.js';

export class Match {
  constructor(sfx) {
    this.sfx = sfx;
    this.fighters = [new Fighter('pip', 1), new Fighter('bram', 2)];
    this.particles = new Particles();
    this.projectiles = [];
    this.camera = new Camera();
    this.phase = 'title';
    this.mode = 'cpu';           // 'cpu' | 'versus' | 'attract'
    this.round = 1;
    this.timer = WORLD.roundTime;
    this.time = 0;
    this.phaseT = 0;
    this.hitstop = 0;
    this.frozen = false;         // shot mode: hold one frame still
    this.banner = null;          // {text, sub, color, t, dur}
    this.paused = false;
    this.hover = -1;
    this.winner = null;
    this.errors = [];
    this.brain1 = new Brain(0.72);
    this.brain2 = new Brain(0.66);
    this.fighters[1].ai = this.brain2;
    this.startAttract();
  }

  foeOf(f) { return this.fighters[0] === f ? this.fighters[1] : this.fighters[0]; }

  startAttract() {
    this.mode = 'attract';
    this.phase = 'title';
    this.phaseT = 0;
    this.fighters[0].reset(520);
    this.fighters[1].reset(WORLD.width - 520);
    this.fighters[0].roundsWon = 0;
    this.fighters[1].roundsWon = 0;
    this.fighters[0].ai = this.brain1;
    this.fighters[1].ai = this.brain2;
    this.projectiles = [];
    this.particles.clear();
    this.timer = WORLD.roundTime;
    this.round = 1;
    this.winner = null;
  }

  startMatch(mode) {
    this.mode = mode;
    this.round = 1;
    this.fighters[0].roundsWon = 0;
    this.fighters[1].roundsWon = 0;
    this.fighters[0].ai = mode === 'attract' ? this.brain1 : null;
    this.fighters[1].ai = mode === 'versus' ? null : this.brain2;
    this.startRound();
    this.sfx.select();
  }

  startRound() {
    this.fighters[0].reset(520);
    this.fighters[1].reset(WORLD.width - 520);
    this.projectiles = [];
    this.particles.clear();
    this.timer = WORLD.roundTime;
    this.phase = 'intro';
    this.phaseT = 0;
    this.winner = null;
    this.showBanner(`ROUND ${this.round}`, this.mode === 'versus' ? 'Pip vs Bram — best of 3' : 'You are Pip — beat Bram!', '#ffd34d', 1.5);
  }

  showBanner(text, sub, color, dur) {
    this.banner = { text, sub, color, t: 0, dur: dur || 1.4 };
  }

  addHitstop(s) { this.hitstop = Math.max(this.hitstop, s); }
  addShake(a) { this.camera.addShake(a); }

  spawnProjectile(f) {
    this.projectiles.push(new Projectile(f, f.def.special));
  }

  spawnHitFx(defender, attacker, att) {
    const hx = defender.x - attacker.facing * 30;
    const hy = defender.y + 96;
    const color = attacker.which === 'pip' ? '#ffb347' : '#e8d9a0';
    this.particles.hitBurst(hx, hy, att.kind === 'heavy', color);
  }

  spawnBlockSpark(defender, attacker) {
    this.particles.blockBurst(defender.x - attacker.facing * 30, defender.y + 96);
  }

  spawnClash(x, y) {
    this.particles.hitBurst(x, y, true, '#9fd8ff');
    this.sfx.block();
  }

  spawnDust(x, y) { this.particles.dust(x, y, 6); }

  onKnockout(loser, winner) {
    loser.state = 'ko';
    loser.stateT = 0;
    loser.vy = 260;              // pop up, then gravity brings them down
    loser.onGround = false;
    loser.vx = winner.facing * 160;
    loser.attackKind = null;
    winner.state = 'win';
    winner.stateT = 0;
    winner.winT = 0;
    winner.attackKind = null;
    this.phase = 'roundEnd';
    this.phaseT = 0;
    this.winner = winner;
    winner.roundsWon += 1;
    this.showBanner('K.O.!', `${winner.def.name} takes round ${this.round}`, '#ff5a3c', 2.2);
    this.sfx.ko();
    this.particles.burst(loser.x, loser.y + 90, 26, '#ffd34d', 480, 8, 0.6, 'spark');
    this.particles.dust(loser.x, 0, 14);
  }

  endRoundByTime() {
    const [a, b] = this.fighters;
    if (a.hp === b.hp) {
      this.showBanner('DRAW', 'Round replayed — nobody blinked', '#9fd8ff', 1.8);
      this.phase = 'roundEnd';
      this.phaseT = 0;
      this.winner = null;
      return;
    }
    const winner = a.hp > b.hp ? a : b;
    const loser = winner === a ? b : a;
    loser.hp = Math.max(0, loser.hp);
    this.onKnockout(loser, winner);
    this.showBanner('TIME!', `${winner.def.name} takes round ${this.round} on health`, '#ffd34d', 2.2);
  }

  update(dt, input) {
    this.time += dt;
    if (this.banner) {
      this.banner.t += dt;
      if (this.banner.t > this.banner.dur) this.banner = null;
    }
    if (this.frozen) return;

    // Title: hover the buttons, start on key or click.
    if (this.phase === 'title') {
      this.updateTitle(input);
      if (this.phase !== 'title') {
        // A menu choice started a match: hand over to the intro phase.
        this.camera.update(dt, this.fighters[0], this.fighters[1]);
        this.particles.update(dt);
        return;
      }
      this.updateFighters(dt, true);
      // A demo KO just restarts the demo: the title never leaves.
      if (this.phase !== 'title') this.startAttract();
      this.camera.update(dt, this.fighters[0], this.fighters[1]);
      this.particles.update(dt);
      return;
    }

    if (this.paused) return;

    if (this.phase === 'intro') {
      this.phaseT += dt;
      this.updateFighters(dt, false);
      this.camera.update(dt, this.fighters[0], this.fighters[1]);
      if (this.phaseT > 1.5) {
        this.phase = 'fight';
        this.phaseT = 0;
        this.showBanner('FIGHT!', '', '#fff', 0.7);
        this.sfx.bell();
      }
      return;
    }

    // Hit-stop freezes the fighters (not the particles) for a beat.
    if (this.hitstop > 0) {
      this.hitstop -= dt;
      this.particles.update(dt * 0.35);
      return;
    }

    if (this.phase === 'fight') {
      this.timer -= dt;
      if (this.timer <= 0) {
        this.timer = 0;
        this.endRoundByTime();
      } else {
        this.updateFighters(dt, true);
      }
    } else if (this.phase === 'roundEnd') {
      this.phaseT += dt;
      // The KO'd fighter keeps falling under gravity; the winner celebrates.
      this.updateFighters(dt, false);
      if (this.phaseT > 2.4) {
        if (this.winner && this.winner.roundsWon >= WORLD.roundsToWin) {
          this.phase = 'matchEnd';
          this.phaseT = 0;
          this.sfx.roundWin();
        } else if (this.winner) {
          this.round += 1;
          this.startRound();
        } else {
          this.startRound(); // draw: replay the round
        }
      }
    } else if (this.phase === 'matchEnd') {
      this.phaseT += dt;
      this.updateFighters(dt, false);
      if (this.phaseT > 1 && (input.enter || input.anyKey)) {
        this.startAttract();
      }
    }

    // Projectiles and particles always tick while the match runs.
    for (const p of this.projectiles) p.update(dt, this);
    clashProjectiles(this.projectiles, this);
    this.projectiles = this.projectiles.filter((p) => !p.dead);
    this.particles.update(dt);
    this.camera.update(dt, this.fighters[0], this.fighters[1]);
    this.sfx.updateMusic(dt, this.phase === 'fight');
  }

  updateFighters(dt, fighting) {
    const [a, b] = this.fighters;
    const ia = a.ai ? a.ai.decide(a, b, this, dt) : null;
    const ib = b.ai ? b.ai.decide(b, a, this, dt) : null;
    // Face each other before intents are read (block = hold away).
    a.facing = b.x >= a.x ? 1 : -1;
    b.facing = a.x >= b.x ? 1 : -1;
    const empty = { left: false, right: false, toward: false, away: false, block: false, jump: false, light: false, heavy: false, special: false };
    const intentA = fighting ? (ia || { ...empty }) : { ...empty };
    const intentB = fighting ? (ib || { ...empty }) : { ...empty };
    // Human intents are attached by main.js before update() via setHuman(),
    // and only count while the round is actually being fought.
    if (fighting) {
      if (this.humanA) Object.assign(intentA, this.humanA);
      if (this.humanB) Object.assign(intentB, this.humanB);
    }
    a.update(dt, intentA, b, this);
    b.update(dt, intentB, a, this);
    separate(a, b);
    // Pip's tail flame sheds embers while he fights.
    if (Math.random() < dt * 6 && a.state !== 'ko') this.particles.embers(a.x - a.facing * 60, a.y + 70);
  }

  updateTitle(input) {
    const mx = input.mouse.x, my = input.mouse.y;
    const buttons = [
      { y: 350, action: () => this.startMatch('cpu') },
      { y: 424, action: () => this.startMatch('versus') },
      { y: 498, action: () => { this.mode = 'attract'; this.startRound(); this.phase = 'fight'; } },
    ];
    this.hover = -1;
    buttons.forEach((btn, i) => {
      if (Math.abs(mx - 640) < 210 && Math.abs(my - btn.y) < 29) this.hover = i;
    });
    if (input.mouse.clicked && this.hover >= 0) { buttons[this.hover].action(); return; }
    if (input.menuKey('Digit1')) this.startMatch('cpu');
    else if (input.menuKey('Digit2')) this.startMatch('versus');
    else if (input.menuKey('Digit3')) { this.mode = 'attract'; this.startRound(); this.phase = 'fight'; }
    else if (input.enter) this.startMatch('cpu');
  }

  setHuman(which, intent) {
    if (which === 1) this.humanA = intent;
    else this.humanB = intent;
  }

  render(ctx) {
    drawStage(ctx, this.camera, this.time, this.fighters);
    for (const p of this.projectiles) p.draw(ctx, (x, y) => this.camera.toScreen(x, y));
    // Loser first so the winner draws on top at the KO.
    const ordered = [...this.fighters].sort((x, y) => (x.state === 'ko' ? -1 : 0) - (y.state === 'ko' ? -1 : 0));
    for (const f of ordered) drawFighter(ctx, f, this.camera, this.time);
    this.particles.draw(ctx, (x, y) => this.camera.toScreen(x, y), this.camera.zoom);
    if (this.phase !== 'title') drawHUD(ctx, this);
    if (this.banner && this.banner.t < this.banner.dur) {
      const pop = Math.min(1, this.banner.t * 6);
      drawBanner(ctx, this.banner.text, this.banner.sub, this.banner.color, 0.7 + pop * 0.3);
    }
    if (this.phase === 'title') drawTitle(ctx, this, this.time);
    if (this.phase === 'matchEnd' && this.winner) {
      ctx.fillStyle = 'rgba(16,8,24,0.45)';
      ctx.fillRect(0, 0, 1280, 720);
      drawBanner(ctx, `${this.winner.def.name.toUpperCase()} WINS!`, `${this.winner.def.name} ${this.winner.def.title} takes the match ${this.winner.roundsWon}–${this.foeOf(this.winner).roundsWon}`, '#ffd34d', 1);
      ctx.textAlign = 'center';
      ctx.font = 'bold 22px system-ui, sans-serif';
      ctx.fillStyle = '#fff';
      ctx.fillText('Press Enter for the title screen', 640, 420);
    }
    if (this.paused) {
      ctx.fillStyle = 'rgba(10,6,16,0.6)';
      ctx.fillRect(0, 0, 1280, 720);
      drawBanner(ctx, 'PAUSED', 'P to resume · Esc for menu', '#fff', 1);
    }
  }
}

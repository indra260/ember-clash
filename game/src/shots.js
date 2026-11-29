// Ember Clash — deterministic screenshot scenes. Each ?shot= mode poses
// the match in one frozen frame, with fixed positions and no randomness,
// so the cover and the other shots are stable renders of the real game.
// The shots are staged from the live match objects, never composited.

export function applyShot(match, mode) {
  const [a, b] = match.fighters;
  match.frozen = true;
  match.paused = false;
  match.banner = null;
  match.projectiles = [];
  match.particles.clear();

  if (mode === 'title') {
    match.startAttract();
    match.frozen = true;
    match.time = 3.2; // let the demo settle into a readable pose
    return;
  }

  match.mode = 'versus';
  match.phase = 'fight';
  match.phaseT = 0;
  match.round = 1;

  if (mode === 'cover') {
    // A heavy landing: Pip's Cinder Slam connects, impact star bursting.
    a.reset(700);
    b.reset(830);
    a.facing = 1; b.facing = -1;
    a.hp = 78; b.hp = 54;
    a.meter = 62; b.meter = 30;
    a.state = 'attack'; a.attackKind = 'heavy'; a.attackT = 0.21; a.attackHasHit = true;
    b.state = 'hit'; b.hitstun = 0.3; b.flash = 1; b.vx = 320;
    match.timer = 42;
    match.camera.x = 765;
    match.camera.zoom = 1.42;
    match.particles.hitBurst(800, 96, true, '#ffb347');
    match.particles.burst(800, 96, 10, '#ff7a1e', 380, 7, 0.4, 'spark');
    match.camera.addShake(0.3);
  } else if (mode === 'fight') {
    // A different beat: Bram leaps in with a diving kick, Pip guards low.
    a.reset(560);
    b.reset(1010);
    a.facing = 1; b.facing = -1;
    a.hp = 88; b.hp = 71;
    a.meter = 40; b.meter = 88;
    a.state = 'block'; a.stateT = 0.1;
    b.state = 'attack'; b.attackKind = 'air'; b.attackT = 0.12; b.attackHasHit = false;
    b.y = 150; b.vy = -140; b.onGround = false;
    match.timer = 33;
    match.camera.x = 785;
    match.camera.zoom = 1.18;
    match.particles.dust(560, 0, 8);
  } else if (mode === 'ko') {
    // The round's end: Bram flat on his back, X eyes, Pip victorious.
    a.reset(690);
    b.reset(880);
    a.facing = 1; b.facing = -1;
    a.hp = 46; b.hp = 0;
    a.meter = 100; b.meter = 12;
    a.state = 'win'; a.winT = 0.8; a.stateT = 0.8;
    b.state = 'ko'; b.stateT = 1.2; b.vx = 0;
    match.timer = 12;
    match.round = 2;
    a.roundsWon = 1; b.roundsWon = 0;
    match.winner = a;
    match.phase = 'roundEnd';
    match.phaseT = 0.4;
    match.showBanner('K.O.!', 'Pip takes round 2', '#ff5a3c', 2.2);
    match.camera.x = 785;
    match.camera.zoom = 1.3;
    match.particles.burst(880, 60, 12, '#ffd34d', 300, 7, 0.5, 'spark');
    match.particles.dust(880, 0, 10);
  }

  // One frozen render pass worth of camera smoothing, then hold.
  match.camera.update(0.016, a, b);
  match.time = 1.0;
}

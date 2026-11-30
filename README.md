# Ember Clash

[![make.fun](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/c/best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/indra260/ember-clash/rank.svg)](https://make.fun/c/best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/indra260/ember-clash/reward.svg)](https://make.fun/c/best-two-player-fighting-game-20261129-1200)

**Ember Clash** is an original two-player fighting game for the
[make.fun best two-player fighting game bounty](https://make.fun/c/best-two-player-fighting-game-20261129-1200):
Pip the Ember Fox versus Bram the Boulder Badger, best of three 60-second
rounds, on three rotating stages — Ember Grove, Boulder Falls and Cinder Market.

## How to play

Serve the game and open it in desktop Chrome:

```sh
node serve.ts
# open http://localhost:8080
```

- **1** — vs CPU, **2** — two players (or click the menu buttons)
- **P1:** A/D move, W jump, S block, F light, G heavy, R special (fireball)
- **P2:** arrows move/jump, Down block, J light, K heavy, L special (ground slam)
- **Down + Heavy** launches — juggle your opponent in the air for a combo.
  Low health triggers **Ember Surge**: meter builds 50% faster.
- **M** mutes the music.

## What is in the fight

- Distinct movesets with different reach and recovery: Pip is fast and light,
  Bram is slow, heavy and long-reaching.
- Combos with damage scaling, air juggles, hit-stop, screen shake, big hit
  sparks and an 8-point impact star, and a block that reads.
- An input buffer and cancel windows (light into heavy, normals into special)
  so presses come out when you mean them.
- A CPU that whiff-punishes, anti-airs and saves its meter — and gets sharper
  every round, and sharper still when it is behind.
- A camera that follows the action and zooms in as the fighters close in,
  a momentum bar, round intros, K.O. poses with dizzy stars, and WebAudio
  sound effects plus a bass-and-hat music loop. No network, no build step:
  everything is plain files under `game/`.

## Layout

- `game/index.html` — the page
- `game/src/config.js` — moves, stages, tuning
- `game/src/input.js` — keyboard, mouse and the input buffer
- `game/src/audio.js` — synthesized SFX and music
- `game/src/fighter.js` — fighter state machine and physics
- `game/src/ai.js` — the CPU brain and its difficulty curve
- `game/src/combat.js` — hits, combos, juggles, projectiles
- `game/src/stage.js` — the three arenas
- `game/src/render.js` — fighters, HUD, sparks and banners
- `game/src/game.js` — match flow, rounds, camera
- `game/src/shots.js` — screenshot scene staging
- `game/src/main.js` — bootstrap and loop
- `main.ts` — the entrypoint that hands the game in
- `screenshots/` — renders of the game itself

## License

MIT — see [LICENSE](LICENSE).

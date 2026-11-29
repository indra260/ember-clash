[![Ember Clash — make.fun](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/c/best-two-player-fighting-game-20261129-1200)
[![Rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/indra260/ember-clash/rank.svg)](https://make.fun/c/best-two-player-fighting-game-20261129-1200)
[![Reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/indra260/ember-clash/reward.svg)](https://make.fun/c/best-two-player-fighting-game-20261129-1200)

# Ember Clash

A two-player fighting game in the browser: **Pip the Ember Fox** (fast, fire)
against **Bram the Boulder Badger** (slow, heavy, stone). Best of 3 rounds,
60 seconds a round, health bars, a special meter, and a fight camera that
keeps the fighters big in the frame. Built from scratch for the make.fun
best-two-player-fighting-game bounty — original characters, art, and
synthesised sound, no copied assets.

## How to play

Open `game/index.html` from any static server (`node serve.ts`, then
http://localhost:8080) — the game runs fully offline, no network requests.

- **Title screen:** press `1` for VS CPU (you are Pip), `2` for two players,
  `3` to watch the CPU-vs-CPU demo, or click a button. `Enter` starts VS CPU.
- **Goal:** win 2 rounds. A round ends by K.O. or on health when the
  60-second timer runs out.

### Controls

| | Player 1 — Pip | Player 2 — Bram |
|---|---|---|
| Move | `A` / `D` | `←` / `→` |
| Jump | `W` | `↑` |
| Block (hold away works too) | `S` | `↓` |
| Light attack | `F` | `,` |
| Heavy attack | `G` | `.` |
| Special (costs 50 meter) | `H` | `/` |

`M` mutes, `P` pauses, `Esc` returns to the title screen.

### Moves

- **Light** — quick jab, short reach, builds meter.
- **Heavy** — long slam with big hit-stop; thrown at a jumper it rises into
  an anti-air uppercut.
- **Air kick** — light or heavy while jumping; gravity keeps pulling through
  the whole attack.
- **Special** — Pip hurls an ember orb, Bram lobs a bouncing boulder.
  Projectiles clash mid-air and cancel each other out.
- **Block** — hold away from your opponent (or the block key). Blocks take
  1 chip damage and never kill.

### The CPU

The autopilot reads the fight: it punishes whiffed attacks, meets jump-ins
with an anti-air, guards when you swing in range, and only spends its
special meter when the opening is real — a foe recovering, walking in, or
low on health.

## Feel

- A fight camera tracks the midpoint and zooms so the fighters fill the
  frame; the dusk field (sun, hills, pines, torches) stays behind them.
- Hits land with a big starburst, an impact star, hit-stop, and screen
  shake. A hit flash tints the fighter's own colours warm — it never
  bleaches them white.
- A knocked-out fighter drops with X eyes and circling stars while the
  winner celebrates. Gravity applies in the air in every state, so nobody
  ever hangs frozen in the sky.
- All sound effects and the bass loop are synthesised with WebAudio — no
  audio files at all.

## Layout

- `game/index.html` — the page; `game/src/main.js` boots the loop.
- `game/src/config.js` — tuning, fighters, moves. `input.js` — keyboard.
- `game/src/physics.js` — gravity and movement. `fighter.js` — the
  fighter state machine. `ai.js` — the CPU brain.
- `game/src/projectiles.js` — ember orb and boulder. `particles.js` —
  sparks, impact stars, dust. `stage.js` — dusk field and fight camera.
- `game/src/render.js` — fighters, HUD, banners. `match.js` — rounds,
  timer, K.O., modes. `shots.js` — deterministic screenshot scenes.
- `main.ts` — the entry program: copies `game/` + `screenshots/` and
  writes `dossier.json`. `serve.ts` — local static server.
- `screenshots/` — 3 screenshots taken from this game running in a browser.

## License

MIT — see `LICENSE`.

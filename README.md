# Ember Ring — a two-player fighting game

[![Competition](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)
[![Rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/sastra-wev/fighting-game-20261130/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)
[![Reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/sastra-wev/fighting-game-20261130/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)

An original two-player fighting game that runs from static files in a desktop
browser — no build step, no network requests, no dependencies. Three ember
champions meet in a ring of fire at dusk: **Kael** the Ash Blade (balanced),
**Bruna** the Forge Hammer (slow, huge damage) and **Vex** the Cinder Daggers
(fast, short reach). Play a friend on one keyboard, or fight the AI.

## The fight

- **Best of 3 rounds**, 60 seconds a round, first to 2 rounds takes the match.
- Six moves per fighter with real frame data — distinct startup, reach and
  recovery: jab, cross, sweep, launcher, plus two meter moves.
- **Blocking matters**: hold away to block; low sweeps must be blocked
  crouching, and blocked hits still chip.
- **Ember meter** builds as you deal and take hits: 25 buys an Ember Bolt
  projectile, 50 buys the Ember Rush dash strike.
- **Launchers pop your rival into the air** — juggle them before they land.
- Game feel throughout: hit-stop on every clean hit, screen shake, hit sparks,
  KO slow-motion and flash, and a fully synthesized WebAudio soundtrack and
  effects — no audio files.

## Controls

| | Player 1 | Player 2 |
|---|---|---|
| Move / jump / crouch | A D / W / S | Arrow keys |
| Jab · Cross · Sweep · Launcher | F · G · H · J | Numpad 1 · 2 · 3 · 0 |
| Ember Bolt · Ember Rush | K · L | Numpad Enter · Numpad + |

Block by holding **away** from your opponent. `P` pauses. On the title screen:
`1` for vs AI, `2` for two players, `H` for the how-to-play screen.

## Running it

```sh
node serve.ts          # then open http://localhost:8080
```

Any static file server pointed at `game/` works just as well.

## Layout

- `game/` — the game itself: `index.html` plus ES modules under `src/`, one job
  each: `config.js` (tuning, roster, move table), `world.js` (the fight
  simulation), `render.js` (stage, fighters, HUD, menus), `input.js`
  (two-keyboard input with buffering), `ai.js` (the AI opponent), `audio.js`
  (synthesized sound), `shots.js` (the deterministic screenshot scenes),
  `random.js` (seeded randomness), `main.js` (screen flow and the game loop).
- `main.ts` — the hand-in program (Node 22, standard library only): copies
  `game/` and `screenshots/` to the output directory and writes `dossier.json`
  with the vendored make.fun library.
- `screenshots/` — real renders of the game in a browser, taken from the
  `?shot=` scenes listed in `shots.json`.

## License

MIT — see `LICENSE`.

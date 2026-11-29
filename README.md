# Contraption Yard

[![make.fun bounty](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/shincanx/contraption-yard/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/shincanx/contraption-yard/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

A physics sandbox game for the [make.fun bounty "Make the best physics sandbox game"](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300).

Build wild machines from beams, wheels, ropes and motors — then let gravity
decide whether they work. A contraption-builder sandbox with a custom 2D
verlet physics engine (no libraries, no network): every beam, wheel, rope
and crate is simulated, breaks under stress, and can be rebuilt better.

## How to play

Serve the game and open it in desktop Chrome:

```sh
node serve.ts
# open http://localhost:8080
```

Pick a challenge from the dropdown, build with the toolbar, press **Space**
(or **▶ Run**) to test your machine under gravity.

### Tools (keys 1–9)

| Tool | What it does |
| --- | --- |
| Grab (1) | Drag parts around |
| Beam (2) | Drag to lay a wooden beam — ends snap onto nearby joints |
| Wheel (3) | Click to drop a wheel |
| Rope (4) | Drag from a part to tie a rope |
| Motor (5) | Click a wheel to motorise it; click again to reverse |
| Ball (6) | Drop a bouncy ball |
| Crate (7) | Drop a crate |
| Pin (8) | Pin a joint in place (or unpin it) |
| Erase (9) | Remove a part |

**Space** run / pause, **R** reset the challenge, **Ctrl+Z** undo,
**Delete** erase the part under the cursor. Sound on/off is in the toolbar.

### Challenges

- **Gap Runner** — build a vehicle, load the crate, and carry it across
  the chasm into the green delivery zone.
- **Sky Flag** — get any part of your machine to touch the red flag on top
  of the tower.
- **Load Test** — build a stand on the platform, then hold the falling
  10-tonne anvil up for 10 seconds.

Wins are rated one to three stars by parts used and time. Your best is kept
in local storage.

## Under the hood

- `game/index.html` — canvas + DOM toolbar and HUD.
- `game/src/config.js` — world size, physics tuning, palette, tools, challenges.
- `game/src/random.js` — deterministic seeded RNG (mulberry32).
- `game/src/physics.js` — verlet point masses, rod / rope / spring
  constraints, motorised wheels with a speed governor, collisions against
  static segments and against beams (so a crate can sit on a bridge).
  Only player beams snap under stress; wheels, crates and the anvil are
  structural.
- `game/src/parts.js` — part factories with reference-counted shared
  joints; beams snap onto nearby joints so structures join up.
- `game/src/world.js` — terrain, the three challenges, win/lose checks,
  particles, screen shake.
- `game/src/render.js` — canvas 2D painting: sky, hills, terrain, parts,
  particles, overlays.
- `game/src/audio.js` — synthesised WebAudio effects (no audio files).
- `game/src/input.js` — mouse + keyboard, drag-to-place, ghost previews.
- `game/src/shots.js` — the four staged screenshot scenes, built with the
  same part factories and stepped through the real simulation.
- `game/src/main.js` — boot, fixed-step loop, screens, HUD wiring.

Screenshots are real renders of the game (`?shot=build|collapse|toolbar|result&seed=7`).

## Hand-in

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to `/output` and writes `/output/dossier.json` with the
vendored `buildDossier` from `vendor/makefun-game.ts`.

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see [LICENSE](LICENSE).

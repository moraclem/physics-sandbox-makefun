# Tumbleworks — Build, Break, Rebuild

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/moraclem/physics-sandbox-makefun/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/moraclem/physics-sandbox-makefun/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

Built for the make.fun bounty — a physics sandbox where every beam can snap, so every bridge is a gamble.

A 2D physics sandbox game for the [make.fun bounty "Make the best physics sandbox game"](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300).

Build structures and vehicles from parts — beams, planks, wheels, motor wheels, iron balls, springs, ropes, balloons and anchor pins — then press **Run** and let gravity have its say. Beams strain, glow red, and snap when overloaded. Break it, improve it, run it again.

## How to play

Serve the `game/` folder with any static server and open `index.html` in desktop Chrome:

```sh
node serve.ts   # or: python3 -m http.server -d game 8080
```

- **Build:** pick a part from the toolbar (keys `1`–`0`), then drag on the canvas. Beam ends snap to nearby joints — that is how bridges hold together. Click a joint with the Anchor Pin to freeze it in mid-air.
- **Run:** press `Space` or the Run button. While running, drag any part to grab and fling it.
- **Challenges:** four modes in the top bar — Free Build, Cross the Gap (bridge the gap and roll the cargo ball to the flag), Climb the Hill (build a motor vehicle and drive it up), and Tower High (reach the gold line and hold it for 10 seconds). Fewer parts and a surviving structure earn more stars.
- **Reset:** `R` clears your build, `Esc` returns to build mode.

## How it works

No library, no build step, no network requests. The game is plain ES modules under `game/src/`:

| File | Job |
| --- | --- |
| `physics.js` | Verlet point/constraint engine: gravity, breakable beams, ropes, springs, rolling wheels, balloons |
| `parts.js` | The buildable pieces and how they join (snap, groups, integrity) |
| `render.js` | Canvas drawing: textured materials, stress glow, dust and debris particles |
| `input.js` | Mouse + keyboard, drag-to-place with ghost preview |
| `levels.js` | The four challenges, win conditions and star scoring |
| `audio.js` | Procedural WebAudio effects (thud, snap, pop, win chime) |
| `demo.js` | Scripted scenes for the screenshots, built with the same part functions |
| `main.js` | Game loop, build/run modes, HUD, camera, win checks |

## License

MIT — see `LICENSE`.

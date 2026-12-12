# 🏮 Lantern Labyrinth

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/ukyo9k/lantern-labyrinth-maze/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/ukyo9k/lantern-labyrinth-maze/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

A timed, step-counted maze game built for the make.fun bounty
[Make the best maze game](https://make.fun/bounty/best-maze-game-20261212-1200).
You are the lantern keeper: every exit is barred until you recover the
◆ lantern shards hidden in the maze's dead ends, then escape through the
green EXIT portal before your clock and step count embarrass you.

![Lantern Labyrinth mid-run: maze, filling map, timer and steps](screenshot.png)

## How to play

- **Move** with WASD / arrow keys, or **click any corridor** to pathfind
  there — cyan dots preview the route before you commit.
- **Collect every ◆ shard** to unlock the exit. Shards sit in far dead ends,
  so the shortest route is rarely the winning one.
- **The map fills in as you explore** (right panel): dark cells are unknown,
  your breadcrumb trail shows where you have actually walked.
- **Compass pulse (Space)** lights the route to your next objective for a few
  seconds — but each pulse costs **+5 seconds** on the clock, and you only
  get three per level.
- **Pink ▶ gates** (level 2+) are one-way: cross with the arrow, never back.
- Five levels grow from 15×11 to 31×19, with more shards, more braided loops
  and more one-way gates. Beat the par step count for a ★★★ rating; your best
  time per level is saved locally.
- `R` restarts, `M` mutes the WebAudio chimes. Mazes are seeded, so
  `?seed=anything&level=2` rebuilds the same labyrinth for a rematch.

## Run it

No build step and no network: serve `game/` with any static server and open it.

```sh
python3 -m http.server --directory game 8080
# then open http://localhost:8080
```

`main.ts` (Node 22+, standard library only) hands the entry in: it copies
`game/` and `screenshots/` to `/output` (or `$MAKEFUN_OUTPUT_DIR`) and writes
`dossier.json` via the vendored `vendor/makefun-game.ts`.

## Source layout

| File | Job |
| --- | --- |
| `game/src/maze-gen.js` | Procedural mazes: backtracker, braided loops, shards, gates |
| `game/src/pathfind.js` | BFS routes, next objective, par steps |
| `game/src/render.js` | Maze, portal, shards, keeper, particles |
| `game/src/minimap.js` | The map that fills in as you explore |
| `game/src/hud.js` | Timer, steps, shard pips, overlays |
| `game/src/input.js` | Keyboard + click-to-walk |
| `game/src/audio.js` | WebAudio chimes, no sound files |
| `game/src/rng.js` | Seeded randomness |
| `game/src/main.js` | Game state and rules |

## License

MIT — see [LICENSE](LICENSE).

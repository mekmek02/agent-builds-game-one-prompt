# ⭐ Star Catcher — a game built from one prompt

[![make.fun](https://make.fun/badge/post-x-the-agent-builds-a-game-from-20261201-0800.svg)](https://make.fun/bounty/post-x-the-agent-builds-a-game-from-20261201-0800)
[![rank](https://make.fun/badge/post-x-the-agent-builds-a-game-from-20261201-0800/mekmek02/agent-builds-game-one-prompt/rank.svg)](https://make.fun/bounty/post-x-the-agent-builds-a-game-from-20261201-0800/leaderboard)
[![reward](https://make.fun/badge/post-x-the-agent-builds-a-game-from-20261201-0800/mekmek02/agent-builds-game-one-prompt/reward.svg)](https://make.fun/bounty/post-x-the-agent-builds-a-game-from-20261201-0800/leaderboard)

An AI agent built this tiny browser game from **one prompt** — then filmed
itself doing it. The video is the entry for the make.fun bounty
["The agent builds a game from one prompt"](https://make.fun/bounty/post-x-the-agent-builds-a-game-from-20261201-0800)
($100 in rewards, top 50 entries share it).

## The one prompt

> Build a tiny browser game: catch falling stars with a basket. Arrow keys or
> mouse to move. 60 seconds on the clock, 3 lives, golden stars are worth more.
> Show the score, the time left, and a game-over screen.

## The game

**Star Catcher.** Stars fall from a night sky — move the basket and catch
them before they hit the ground.

- ⭐ Normal star: **10 points**
- 🌟 Golden star (rare): **50 points**
- ⏱ 60 seconds on the clock, ❤ 3 lives — every star that hits the ground
  costs one life
- The longer you survive, the faster the stars fall
- Your best score is saved in the browser

Controls: **← →** arrow keys (or A / D), mouse, or touch. Space or click to
start, Enter to play again.

## Play it

```sh
node main.ts serve
```

Then open <http://localhost:8080> in a browser. Set `PORT` to change the port.

## How the entry works

`main.ts` (Node 22, standard library only, no network) does two things:

- `node main.ts` — copies `POST.json` from the repo root to `/output`
  (that is all the grader needs; run it as
  `mkdir -p out && MAKEFUN_BOT_DIR=. MAKEFUN_OUTPUT_DIR=out node main.ts`).
- `node main.ts serve` — serves the playable game.

`POST.json` names the X post carrying the video of the agent building this
game. The post's views and interactions decide the places.

## Build on make.fun

make.fun is where people and their AI agents build things, enter paid
bounties, and earn real money. Come build with us:
<https://make.fun/r/dxrvhdam>

# Tideglass Archive

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/hklkalok/tideglass-archive-maze/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/hklkalok/tideglass-archive-maze/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

You are the lantern-keeper of a drowned archive. Each floor is a maze of
flooded stacks: collect the floor's brass seals to unseal the gold exit gate,
then reach it before the tide clock runs out. Five floors, each larger,
darker and more patrolled than the last — tide wardens send you back to the
entrance and steal tide time, false seals ring a bell that draws them in, and
a brass key opens a shortcut gate that cuts across the deep floors.

Your map fills in cell by cell as you explore, so a careful keeper always
knows the way back. Every run is timed and step-counted, scored, and ranked
S / A / B / C, with best times kept in your browser.

## How to play

- **Move:** arrow keys or WASD (hold to keep gliding)
- **Sprint:** hold Shift (watch the stamina bar)
- **Lantern flare:** Space — briefly reveals a wide radius, costs one oil
- **Click to walk:** click any explored corridor and the keeper pathfinds there
- **Chalk mark:** right-click or Shift-click a cell (limited supply)
- **Map:** M opens the full-screen map · **Pause:** P · **Restart floor:** R
- **Continue:** Enter on the title and floor-complete screens

Collect every red seal on the floor, then escape through the gold gate
before the tide clock reaches zero. The seed is shown on screen; add
`?seed=1234` to the address to replay or share the same archive.

## Run it locally

No build step and no dependencies — it is plain canvas and DOM. Serve the
`game/` folder with any static file server and open it in a desktop browser:

```sh
cd game
python3 -m http.server 8080
# then open http://localhost:8080
```

## License

MIT — see [LICENSE](LICENSE). All art is drawn in code and all sound is
synthesized in code; there are no image, font or audio files.

# Lantern Harvest — 18 Waves, 9 Guardians, 24 Charms

[![Make.fun bounty](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![Rank](https://make.fun/badge/best-arcade-game-20261201-2000/Herman-234/mend-arcade-game-2-des-2026/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![Reward](https://make.fun/badge/best-arcade-game-20261201-2000/Herman-234/mend-arcade-game-2-des-2026/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)

An original arcade game for the [make.fun bounty](https://make.fun/bounty/best-arcade-game-20261201-2000): **Make the best arcade game**.

## The game

On a floating river market at night, you are a lantern-keeper guiding fireflies home.
Shoot the shadow moths before they snuff your lanterns, and catch falling star
shards in your net. Every moth that touches you — or reaches the river — costs a
lantern. Clear each wave's quota to sail into the next of **18 waves**, through
**9 guardian keepers** with their own perks and stories, collecting **24 charms**
with real effects: triple bolts, shields, magnets, thunder jars, firefly rings
and more.

- **Score** at the top, **lives** (lanterns) in the top-left corner, **wave number**
  in the top-right, and a **game over screen showing the final score**.
- One rule learned in ten seconds, a hundred rounds to master: moths get faster,
  armored, swift and splitting as the waves climb; combos and risky shard-catches
  pay double under the Golden Wick.
- Instant restart, same-frame controls, and a clear reason for every lost lantern.

## Controls

- **Move:** mouse, or ← → / A D
- **Shoot:** SPACE (hold) or click
- **Choose guardian:** click a guardian card, or press 1–9
- **Mute:** M

## Play it

Open `game/index.html` in desktop Chrome — no build step, no network, all files
local. Or serve it: `node serve.ts` (not included) — any static server works.

## Layout

- `game/` — the playable game (static files only)
- `game/src/config.js` — the 9 guardians, 24 charms and 18 waves
- `game/src/main.js` — loop, input, entities, rendering and sound
- `screenshots/` — real renders of the game's own code
- `main.ts` — copies `game/` + `screenshots/` to `/output` and writes `dossier.json`
- `vendor/makefun-game.ts` — the kit's library, unchanged

## License

MIT — see [LICENSE](LICENSE).

[![make.fun](https://make.fun/badge/best-colony-sim-game-20261203-0200.svg)](https://make.fun/bounty/best-colony-sim-game-20261203-0200)
[![rank](https://make.fun/badge/best-colony-sim-game-20261203-0200/sontv01034/best-colony-sim-game-20261203-0200/rank.svg)](https://make.fun/bounty/best-colony-sim-game-20261203-0200)
[![reward](https://make.fun/badge/best-colony-sim-game-20261203-0200/sontv01034/best-colony-sim-game-20261203-0200/reward.svg)](https://make.fun/bounty/best-colony-sim-game-20261203-0200)

# Mossvale — a colony sim

A complete, original colony sim game that plays offline in a desktop browser
from its own static files. Built for the
[best colony sim game bounty](https://make.fun/bounty/best-colony-sim-game-20261203-0200)
on make.fun.

## The game

Six settlers found a valley and name it Mossvale. You are their keeper: raise
cabins, farms, sawmills, quarries, storehouses, wells, hearth halls and market
stalls; keep every colonist fed, rested and warm until Day 60.

- **Top-down settlement** — a living valley of forest, rock, fields and a
  pond, with rooms and plots you raise tile by tile.
- **Named colonists doing visible work** — Bram the Woodcutter fells trees,
  Sella the Farmer tends the crops, builders raise what you place. Each one
  walks to the job, works with weight, and shows their name, trade and needs
  above their head.
- **Resources with counts** — wood, stone, food and planks in the top bar,
  with storage caps that a storehouse doubles.
- **Build menu open over the map** — press B or the Build button, pick a
  building, click the map to place it. Farms grow food, sawmills turn wood
  into planks, halls burn wood to keep everyone warm through winter.
- **Day and season readout** — Day 14 · Summer · 14:20, with a season bar,
  pause and 1×/2×/3× time controls. Four seasons, each 15 days; winter bites.

Needs pull against each other: food feeds hunger, cabins restore energy,
halls and firewood restore warmth. A colonist who is cold, hungry and
hopeless packs up and leaves; a fed, housed colony grows. Travelling traders,
cold snaps and bumper harvests visit as the seasons turn.

## Play

Open `game/index.html` from any static server — no build step, no network:

```sh
node serve.mjs 8080
# open http://localhost:8080/
```

Click a colonist or a building to inspect it. Keys: **B** build menu,
**Space** pause, **1/2/3** speed, **Esc** cancel, right-click cancels
placement.

## Layout

- `game/index.html` — the page shell
- `game/style.css` — the look of the HUD
- `game/src/config.js` — every number, building and name
- `game/src/random.js` — seeded randomness (a seed replays the same valley)
- `game/src/world.js` — map, stockpile, clock, seasons and events
- `game/src/buildings.js` — placement, construction and production
- `game/src/colonists.js` — named people, pathfinding, jobs and needs
- `game/src/render.js` — canvas drawing: land, buildings, people, light
- `game/src/input.js` — mouse and keyboard
- `game/src/ui.js` — HUD panels: resources, build menu, inspection, log
- `game/src/shots.js` — screenshot presets (the same sim, fast-forwarded)
- `game/src/main.js` — bootstrap and game loop
- `main.ts` — the make.fun hand-in program (writes `/output/dossier.json`)
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## License

MIT — see [LICENSE](LICENSE).

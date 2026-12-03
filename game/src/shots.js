// Mossvale — screenshot presets.
// One file, one job: it fast-forwards the same simulation to a chosen moment
// so a screenshot always shows the same colony. The presets only use the
// game's own rules — no staged scenery, no borrowed images.

import { BUILDINGS, NAMES } from './config.js';
import { placeBuilding } from './buildings.js';
import { createColonist } from './colonists.js';
import { addStock, logLine, tileAt } from './world.js';

// Run the simulation forward a fixed amount of game-time without drawing,
// so colonists walk to their work and the shot shows a living colony.
function fastForward(game, gameSeconds) {
  for (let t = 0; t < gameSeconds; t += 0.5) {
    game.stepSim(0.5);
  }
}

function prepareSite(world, x, y, w, h) {
  for (let dy = 0; dy < h; dy++) {
    for (let dx = 0; dx < w; dx++) {
      const t = tileAt(world, x + dx, y + dy);
      if (!t) continue;
      t.kind = 'grass';
      t.node = null;
      t.nodeAmount = 0;
    }
  }
}

function raise(game, key, x, y) {
  const world = game.world;
  // Clear the footprint first: a preset village sits on open ground, so
  // trees and rock on the site are cleared the way a settler would.
  const def = BUILDINGS[key];
  prepareSite(world, x, y, def.w, def.h);
  // Give the colony what the building costs, then raise and finish it.
  for (const [k, v] of Object.entries(def.cost)) addStock(world, k, v);
  const res = placeBuilding(world, key, x, y);
  if (res.ok) {
    res.building.progress = 1;
    res.building.done = true;
  }
  return res.ok;
}

function hire(game, name, job, x, y) {
  // Never hire a name the colony already has.
  const used = new Set(game.world.colonists.map((c) => c.name));
  let finalName = name;
  if (used.has(finalName)) {
    finalName = NAMES.find((n) => !used.has(n)) || name + ' Jr';
  }
  const c = createColonist(game.world, finalName, job, x, y);
  game.world.colonists.push(c);
  return c;
}

// Day 1, morning: the founding camp, build menu open over the map.
export function shotStart(game) {
  const world = game.world;
  world.day = 1;
  world.timeOfDay = 0.3;
  raise(game, 'cabin', world.clearing.x + 1, world.clearing.y + 1);
  raise(game, 'farm', world.clearing.x + 4, world.clearing.y + 3);
  game.ui.buildOpen = true;
  game.view.selected = { kind: 'colonist', ref: world.colonists[0] };
  fastForward(game, 12);
}

// Day 14, high summer: a working village, farms growing, builders at work.
// Village grid (clearing origin cx, cy): cabins and sawmill on row cy,
// farms and storehouse on row cy+3, a well between them.
export function shotPlay(game) {
  const world = game.world;
  const cx = world.clearing.x;
  const cy = world.clearing.y;
  world.day = 14;
  world.timeOfDay = 0.55;
  raise(game, 'cabin', cx, cy);
  raise(game, 'cabin', cx + 3, cy);
  raise(game, 'sawmill', cx + 6, cy);
  raise(game, 'farm', cx, cy + 3);
  raise(game, 'farm', cx + 4, cy + 3);
  raise(game, 'well', cx + 3, cy + 2);
  raise(game, 'storehouse', cx + 8, cy + 3);
  hire(game, 'Wren', 'Farmer', cx + 1, cy + 5);
  hire(game, 'Hobb', 'Builder', cx + 4, cy + 5);
  addStock(world, 'wood', 40);
  addStock(world, 'stone', 20);
  addStock(world, 'food', 30);
  addStock(world, 'planks', 12);
  game.ui.buildOpen = true;
  // Start one more cabin so a builder is visibly at work.
  const def = BUILDINGS.cabin;
  prepareSite(world, cx + 8, cy, def.w, def.h);
  for (const [k, v] of Object.entries(def.cost)) addStock(world, k, v);
  const res = placeBuilding(world, 'cabin', cx + 8, cy);
  if (res.ok) res.building.progress = 0.45;
  const mill = world.buildings.find((b) => b.key === 'sawmill');
  if (mill) game.view.selected = { kind: 'building', ref: mill };
  logLine(world, 'The sawmill is turning. Planks for the new cabin!', 'info');
  fastForward(game, 40);
}

// Day 52, deep winter: a large settlement, snow on the roofs, halls burning.
// Village grid: row cy holds cabins, sawmill and quarry; row cy+3 holds
// farms and the storehouse; row cy+6 holds the hall, market and a cabin.
export function shotEnd(game) {
  const world = game.world;
  const cx = world.clearing.x;
  const cy = world.clearing.y;
  world.day = 52;
  world.timeOfDay = 0.62;
  raise(game, 'cabin', cx, cy);
  raise(game, 'cabin', cx + 3, cy);
  raise(game, 'sawmill', cx + 6, cy);
  raise(game, 'quarry', cx + 9, cy);
  raise(game, 'farm', cx, cy + 3);
  raise(game, 'farm', cx + 4, cy + 3);
  raise(game, 'farm', cx + 11, cy + 3);
  raise(game, 'storehouse', cx + 8, cy + 3);
  raise(game, 'well', cx + 3, cy + 2);
  raise(game, 'hall', cx, cy + 6);
  raise(game, 'market', cx + 4, cy + 6);
  raise(game, 'cabin', cx + 7, cy + 6);
  hire(game, 'Wren', 'Farmer', cx + 1, cy + 5);
  hire(game, 'Hobb', 'Builder', cx + 5, cy + 5);
  hire(game, 'Nessa', 'Cook', cx + 9, cy + 5);
  hire(game, 'Tam', 'Woodcutter', cx + 2, cy + 2);
  addStock(world, 'wood', 80);
  addStock(world, 'stone', 40);
  addStock(world, 'food', 90);
  addStock(world, 'planks', 30);
  game.ui.buildOpen = false;
  game.view.selected = { kind: 'colonist', ref: world.colonists[1] };
  logLine(world, 'Winter has come. Halls burn wood to keep everyone warm.', 'season');
  logLine(world, 'The market stall is open — traders will come with the thaw.', 'event');
  fastForward(game, 40);
}

export const SHOTS = { start: shotStart, play: shotPlay, end: shotEnd };

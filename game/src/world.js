// Mossvale — the world: map, stockpile, clock and events.
// One file, one job: it owns the tile grid, the day/season clock, the
// colony's resources and the seasonal events. Nothing here draws or listens.

import {
  COLS, ROWS, TERRAIN, START_STOCK, BASE_CAP, STOREHOUSE_BONUS,
  SEASONS, DAYS_PER_SEASON, SEASON_LINES, DAY_SECONDS,
} from './config.js';
import { makeRng } from './random.js';

export function tileIndex(x, y) {
  return y * COLS + x;
}

export function inBounds(x, y) {
  return x >= 0 && y >= 0 && x < COLS && y < ROWS;
}

// A tile: terrain kind, an optional tree/rock node, and a building slot.
function makeTile(kind) {
  return { kind, node: null, nodeAmount: 0, building: null, farmGrowth: 0 };
}

export function createWorld(seed) {
  const rng = makeRng(seed);
  const tiles = [];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      tiles.push(makeTile(TERRAIN.GRASS));
    }
  }

  // Scatter forest groves.
  for (let g = 0; g < 9; g++) {
    const cx = rng.int(2, COLS - 3);
    const cy = rng.int(2, ROWS - 3);
    const r = rng.int(2, 4);
    for (let y = cy - r; y <= cy + r; y++) {
      for (let x = cx - r; x <= cx + r; x++) {
        if (!inBounds(x, y)) continue;
        if ((x - cx) * (x - cx) + (y - cy) * (y - cy) > r * r) continue;
        const t = tiles[tileIndex(x, y)];
        if (t.kind === TERRAIN.GRASS && rng.chance(0.85)) {
          t.kind = TERRAIN.FOREST;
          t.node = 'tree';
          t.nodeAmount = rng.int(2, 4);
        }
      }
    }
  }

  // Scatter rock outcrops.
  for (let g = 0; g < 6; g++) {
    const cx = rng.int(2, COLS - 3);
    const cy = rng.int(2, ROWS - 3);
    const r = rng.int(1, 2);
    for (let y = cy - r; y <= cy + r; y++) {
      for (let x = cx - r; x <= cx + r; x++) {
        if (!inBounds(x, y)) continue;
        const t = tiles[tileIndex(x, y)];
        if (t.kind === TERRAIN.GRASS && rng.chance(0.8)) {
          t.kind = TERRAIN.ROCK;
          t.node = 'rock';
          t.nodeAmount = rng.int(3, 5);
        }
      }
    }
  }

  // One pond in a corner, and fertile soil patches near the middle.
  const pondX = rng.int(2, 6);
  const pondY = rng.int(2, 5);
  for (let y = pondY; y < pondY + 3; y++) {
    for (let x = pondX; x < pondX + 4; x++) {
      if (!inBounds(x, y)) continue;
      const t = tiles[tileIndex(x, y)];
      t.kind = TERRAIN.WATER;
      t.node = null;
    }
  }
  for (let g = 0; g < 5; g++) {
    const cx = rng.int(10, COLS - 8);
    const cy = rng.int(8, ROWS - 6);
    for (let y = cy; y < cy + 2; y++) {
      for (let x = cx; x < cx + 3; x++) {
        if (!inBounds(x, y)) continue;
        const t = tiles[tileIndex(x, y)];
        if (t.kind === TERRAIN.GRASS) t.kind = TERRAIN.FIELD;
      }
    }
  }

  // Keep the founding clearing in the middle free of trees and rock.
  const clearX = Math.floor(COLS / 2) - 3;
  const clearY = Math.floor(ROWS / 2) - 2;
  for (let y = clearY; y < clearY + 5; y++) {
    for (let x = clearX; x < clearX + 7; x++) {
      const t = tiles[tileIndex(x, y)];
      t.kind = TERRAIN.GRASS;
      t.node = null;
      t.nodeAmount = 0;
    }
  }

  return {
    seed,
    rng,
    tiles,
    stock: { ...START_STOCK },
    day: 1,
    timeOfDay: 0.32, // morning
    speed: 1,
    paused: false,
    buildings: [],
    colonists: [],
    log: [],
    events: [],
    stats: { woodCut: 0, stoneMined: 0, foodHarvested: 0, built: 0, lost: 0 },
    over: false,
    won: false,
    nextEventDay: 6,
    clearing: { x: clearX, y: clearY },
  };
}

export function seasonOf(day) {
  const idx = Math.floor((day - 1) / DAYS_PER_SEASON) % SEASONS.length;
  return SEASONS[idx];
}

export function seasonDayOf(day) {
  return ((day - 1) % DAYS_PER_SEASON) + 1;
}

export function clockText(world) {
  const hours = 5 + Math.floor(world.timeOfDay * 19);
  const mins = Math.floor((world.timeOfDay * 19 * 60) % 60);
  return String(hours).padStart(2, '0') + ':' + String(mins).padStart(2, '0');
}

export function storageCap(world) {
  const houses = world.buildings.filter((b) => b.key === 'storehouse').length;
  const cap = {};
  for (const k of Object.keys(BASE_CAP)) {
    cap[k] = BASE_CAP[k] + houses * STOREHOUSE_BONUS[k];
  }
  return cap;
}

export function housingCap(world) {
  let beds = 0;
  for (const b of world.buildings) {
    if (b.key === 'cabin' || b.key === 'hall') beds += 2;
  }
  return beds;
}

export function addStock(world, kind, amount) {
  const cap = storageCap(world);
  const next = world.stock[kind] + amount;
  world.stock[kind] = Math.max(0, Math.min(cap[kind], next));
}

export function canAfford(world, cost) {
  for (const [k, v] of Object.entries(cost)) {
    if ((world.stock[k] || 0) < v) return false;
  }
  return true;
}

export function payCost(world, cost) {
  for (const [k, v] of Object.entries(cost)) {
    world.stock[k] -= v;
  }
}

export function logLine(world, text, kind) {
  world.log.unshift({ day: world.day, text, kind: kind || 'info' });
  if (world.log.length > 40) world.log.length = 40;
}

// Advance the clock by dt game-seconds; returns true when a new day begins.
export function advanceClock(world, dt, onNewDay) {
  const dayFrac = dt / DAY_SECONDS;
  world.timeOfDay += dayFrac;
  if (world.timeOfDay < 1) return false;
  world.timeOfDay -= 1;
  world.day += 1;
  const season = seasonOf(world.day);
  if (seasonDayOf(world.day) === 1) {
    logLine(world, SEASON_LINES[season], 'season');
  }
  if (onNewDay) onNewDay(world, season);
  return true;
}

// Seasonal events: a trader, a harsh cold snap, a bumper crop.
export function maybeEvent(world) {
  if (world.day < world.nextEventDay) return;
  world.nextEventDay = world.day + world.rng.int(5, 9);
  const roll = world.rng.next();
  const season = seasonOf(world.day);
  if (roll < 0.34) {
    const pay = world.rng.int(8, 16);
    addStock(world, 'food', pay);
    world.events.push({ day: world.day, text: 'A travelling trader leaves ' + pay + ' food for your spare wood.' });
    logLine(world, 'A travelling trader passes through and leaves ' + pay + ' food.', 'event');
  } else if (roll < 0.62 && season === 'Winter') {
    world.events.push({ day: world.day, text: 'A cold snap bites. Halls burn extra wood tonight.' });
    logLine(world, 'A bitter cold snap! Halls burn extra wood tonight.', 'event');
    const halls = world.buildings.filter((b) => b.key === 'hall').length;
    addStock(world, 'wood', -(4 + halls * 2));
  } else if (roll < 0.8 && season === 'Autumn') {
    const bonus = world.rng.int(10, 20);
    addStock(world, 'food', bonus);
    logLine(world, 'A bumper harvest from the wild hedges: +' + bonus + ' food.', 'event');
  } else {
    const names = world.colonists.map((c) => c.name);
    const who = names.length ? world.rng.pick(names) : 'A scout';
    logLine(world, who + ' finds a cache of old tools in the ruins. The colony feels hopeful.', 'event');
    for (const c of world.colonists) c.morale = Math.min(100, c.morale + 8);
  }
}

export function tileAt(world, x, y) {
  if (!inBounds(x, y)) return null;
  return world.tiles[tileIndex(x, y)];
}

// Tiles a colonist can walk across: anything without a building or water.
export function walkable(world, x, y) {
  const t = tileAt(world, x, y);
  if (!t) return false;
  if (t.kind === TERRAIN.WATER) return false;
  if (t.building) return false;
  return true;
}

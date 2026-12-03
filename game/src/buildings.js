// Mossvale — buildings: placement, construction and production.
// One file, one job: it knows how a building is raised, what it costs, and
// what it makes each day. Rendering and input live elsewhere.

import { BUILDINGS, TERRAIN } from './config.js';
import {
  tileAt, inBounds, canAfford, payCost, addStock, logLine, tileIndex,
} from './world.js';

let nextBuildingId = 1;

export function createBuilding(key, x, y) {
  const def = BUILDINGS[key];
  return {
    id: nextBuildingId++,
    key,
    name: def.name,
    x,
    y,
    w: def.w,
    h: def.h,
    color: def.color,
    roof: def.roof,
    progress: 0, // 0..1 while under construction
    done: false,
    growth: 0, // farm crop growth 0..1
    stored: 0, // quarry/sawmill work-in-progress
    workers: 0,
  };
}

// Can a building of this footprint sit here? Tiles must be free, dry land.
export function canPlace(world, key, x, y) {
  const def = BUILDINGS[key];
  if (!def) return { ok: false, why: 'Unknown building.' };
  for (let dy = 0; dy < def.h; dy++) {
    for (let dx = 0; dx < def.w; dx++) {
      const tx = x + dx;
      const ty = y + dy;
      if (!inBounds(tx, ty)) return { ok: false, why: 'Outside the valley.' };
      const t = tileAt(world, tx, ty);
      if (!t || t.kind === TERRAIN.WATER) return { ok: false, why: 'Too wet to build on.' };
      if (t.building) return { ok: false, why: 'Something already stands there.' };
      if (t.node) return { ok: false, why: 'Clear the trees or rock first.' };
    }
  }
  return { ok: true };
}

// Raise a building: pay, stamp the tiles, queue it for the builders.
export function placeBuilding(world, key, x, y) {
  const def = BUILDINGS[key];
  const check = canPlace(world, key, x, y);
  if (!check.ok) return { ok: false, why: check.why };
  if (!canAfford(world, def.cost)) {
    return { ok: false, why: 'Not enough resources.' };
  }
  payCost(world, def.cost);
  const b = createBuilding(key, x, y);
  for (let dy = 0; dy < b.h; dy++) {
    for (let dx = 0; dx < b.w; dx++) {
      tileAt(world, x + dx, y + dy).building = b;
    }
  }
  world.buildings.push(b);
  world.stats.built += 1;
  logLine(world, 'Raising a ' + def.name + ' — the builders get to work.', 'build');
  return { ok: true, building: b };
}

// Is there a well next to this building? Farms beside a well grow faster.
export function nearWell(world, b) {
  for (const w of world.buildings) {
    if (w.key !== 'well' || !w.done) continue;
    const dx = Math.max(0, Math.max(b.x - (w.x + w.w - 1), w.x - (b.x + b.w - 1)));
    const dy = Math.max(0, Math.max(b.y - (w.y + w.h - 1), w.y - (b.y + b.h - 1)));
    if (dx + dy <= 1) return true;
  }
  return false;
}

// Daily production for finished buildings. Called once per new day.
export function dailyProduction(world, season) {
  for (const b of world.buildings) {
    if (!b.done) continue;
    if (b.key === 'farm') {
      const rate = season === 'Winter' ? 0.25 : season === 'Summer' ? 1.4 : 1;
      b.growth += rate * (nearWell(world, b) ? 2 : 1) * 0.5;
      if (b.growth >= 1) {
        b.growth = 0;
        const amount = BUILDINGS.farm.yields;
        addStock(world, 'food', amount);
        world.stats.foodHarvested += amount;
        logLine(world, 'The farm yields ' + amount + ' food.', 'harvest');
      }
    } else if (b.key === 'quarry') {
      const amount = BUILDINGS.quarry.yields;
      addStock(world, 'stone', amount);
      world.stats.stoneMined += amount;
    } else if (b.key === 'sawmill') {
      // The sawmill works only while a colonist tends it (see colonists.js);
      // its daily tick tops up nothing on its own.
    }
  }
  // Winter warmth: halls burn wood; without a hall, colonists shiver.
  if (season === 'Winter') {
    const halls = world.buildings.filter((b) => b.key === 'hall' && b.done).length;
    const burn = 2 + halls * 2;
    addStock(world, 'wood', -burn);
    if (world.stock.wood <= 0) {
      for (const c of world.colonists) c.warmth = Math.max(0, c.warmth - 18);
      logLine(world, 'No firewood left! The colonists shiver through the night.', 'warn');
    }
  }
}

// A builder works on a site: returns true when construction finished.
export function buildTick(b, amount) {
  if (b.done) return true;
  b.progress += amount;
  if (b.progress >= 1) {
    b.progress = 1;
    b.done = true;
    return true;
  }
  return false;
}

// The footprint tiles of a building, for the renderer and pathing.
export function buildingTiles(b) {
  const out = [];
  for (let dy = 0; dy < b.h; dy++) {
    for (let dx = 0; dx < b.w; dx++) {
      out.push({ x: b.x + dx, y: b.y + dy });
    }
  }
  return out;
}

// A free tile next to a building, for a colonist to stand and work from.
export function workStand(world, b) {
  const candidates = [];
  for (let dy = -1; dy <= b.h; dy++) {
    for (let dx = -1; dx <= b.w; dx++) {
      if (dx >= 0 && dx < b.w && dy >= 0 && dy < b.h) continue;
      const x = b.x + dx;
      const y = b.y + dy;
      if (!inBounds(x, y)) continue;
      const t = tileAt(world, x, y);
      if (!t || t.kind === TERRAIN.WATER || t.building) continue;
      candidates.push({ x, y });
    }
  }
  if (!candidates.length) return null;
  // Nearest to the building centre.
  const cx = b.x + b.w / 2;
  const cy = b.y + b.h / 2;
  candidates.sort((a, c2) => (a.x - cx) ** 2 + (a.y - cy) ** 2 - ((c2.x - cx) ** 2 + (c2.y - cy) ** 2));
  return candidates[0];
}

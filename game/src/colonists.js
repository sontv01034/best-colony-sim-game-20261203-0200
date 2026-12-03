// Mossvale — colonists: who they are, where they walk, what they do.
// One file, one job: named people with jobs, needs and a visible workday.
// They path across the map with a small breadth-first search and they carry
// what they gather back to the storehouse.

import {
  NAMES, START_JOBS, JOB_COLORS, WALK_SPEED, WORK_TIME, NEEDS,
  TERRAIN,
} from './config.js';
import {
  tileAt, tileIndex, walkable, addStock, logLine, inBounds, seasonOf,
  housingCap,
} from './world.js';
import { buildTick, workStand } from './buildings.js';

let nextColonistId = 1;

export function createColonist(world, name, job, x, y) {
  const c = {
    id: nextColonistId++,
    name,
    job,
    color: JOB_COLORS[job] || JOB_COLORS.Idle,
    x: x + 0.5,
    y: y + 0.5,
    tx: x,
    ty: y,
    path: [],
    state: 'idle', // idle | walk | work | eat | rest | build
    stateText: 'Looking for work',
    workTimer: 0,
    target: null, // {kind:'tree'|'rock'|'farm'|'build'|'sawmill'|'store', x, y, ref}
    carry: null, // {kind, amount}
    hunger: 82,
    energy: 88,
    warmth: 90,
    morale: 72,
    facing: 1,
    bob: 0,
  };
  return c;
}

export function foundColony(world, rng) {
  const names = rng.shuffle(NAMES);
  const cx = world.clearing.x + 3;
  const cy = world.clearing.y + 2;
  for (let i = 0; i < START_JOBS.length; i++) {
    const job = START_JOBS[i];
    // Spread out across the clearing so their name labels never stack.
    const x = cx + (i % 3) * 2 - 2;
    const y = cy + Math.floor(i / 3) * 2;
    world.colonists.push(createColonist(world, names[i], job, x, y));
  }
  logLine(world, 'Six settlers found Mossvale. Build them a home before nightfall.', 'info');
}

// Breadth-first path across walkable tiles. Returns a list of {x, y} steps.
export function findPath(world, sx, sy, tx, ty) {
  const startX = Math.floor(sx);
  const startY = Math.floor(sy);
  if (startX === tx && startY === ty) return [];
  const key = (x, y) => y * 1000 + x;
  const prev = new Map();
  const seen = new Set([key(startX, startY)]);
  const queue = [{ x: startX, y: startY }];
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  while (queue.length) {
    const cur = queue.shift();
    for (const [dx, dy] of dirs) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (!inBounds(nx, ny)) continue;
      if (seen.has(key(nx, ny))) continue;
      // The destination tile may hold a tree or rock to work on.
      const isDest = nx === tx && ny === ty;
      if (!isDest && !walkable(world, nx, ny)) continue;
      if (isDest && tileAt(world, nx, ny).kind === TERRAIN.WATER) continue;
      seen.add(key(nx, ny));
      prev.set(key(nx, ny), cur);
      if (isDest) {
        const path = [];
        let at = { x: nx, y: ny };
        while (!(at.x === startX && at.y === startY)) {
          path.unshift(at);
          at = prev.get(key(at.x, at.y));
        }
        return path;
      }
      queue.push({ x: nx, y: ny });
    }
  }
  return null;
}

function nearestTileWith(world, want, fromX, fromY) {
  let best = null;
  let bestD = Infinity;
  for (let y = 0; y < 25; y++) {
    for (let x = 0; x < 40; x++) {
      const t = world.tiles[tileIndex(x, y)];
      if (!want(t)) continue;
      const d = (x - fromX) ** 2 + (y - fromY) ** 2;
      if (d < bestD) {
        bestD = d;
        best = { x, y, tile: t };
      }
    }
  }
  return best;
}

function startWalking(c, world, tx, ty) {
  const path = findPath(world, c.x, c.y, tx, ty);
  if (!path) {
    c.state = 'idle';
    c.stateText = 'No path there';
    return false;
  }
  c.path = path;
  c.tx = tx;
  c.ty = ty;
  c.state = 'walk';
  return true;
}

// Pick the next job for a colonist, by their trade.
function chooseWork(c, world) {
  const fx = Math.floor(c.x);
  const fy = Math.floor(c.y);
  if (c.job === 'Woodcutter') {
    const spot = nearestTileWith(world, (t) => t.node === 'tree' && t.nodeAmount > 0, fx, fy);
    if (spot) {
      c.target = { kind: 'tree', x: spot.x, y: spot.y };
      c.stateText = 'Off to fell a tree';
      return startWalking(c, world, spot.x, spot.y);
    }
  } else if (c.job === 'Stonecutter') {
    const spot = nearestTileWith(world, (t) => t.node === 'rock' && t.nodeAmount > 0, fx, fy);
    if (spot) {
      c.target = { kind: 'rock', x: spot.x, y: spot.y };
      c.stateText = 'Off to the rocks';
      return startWalking(c, world, spot.x, spot.y);
    }
  } else if (c.job === 'Farmer') {
    const farm = world.buildings.find((b) => b.key === 'farm' && b.done);
    if (farm) {
      const stand = workStand(world, farm);
      if (stand) {
        c.target = { kind: 'farm', x: stand.x, y: stand.y, ref: farm };
        c.stateText = 'Tending the farm';
        return startWalking(c, world, stand.x, stand.y);
      }
    }
    // No farm yet: forage the wild hedges for food.
    const spot = nearestTileWith(world, (t) => t.kind === TERRAIN.FIELD && !t.building, fx, fy);
    if (spot) {
      c.target = { kind: 'forage', x: spot.x, y: spot.y };
      c.stateText = 'Foraging the fields';
      return startWalking(c, world, spot.x, spot.y);
    }
  } else if (c.job === 'Builder') {
    const site = world.buildings.find((b) => !b.done);
    if (site) {
      const stand = workStand(world, site);
      if (stand) {
        c.target = { kind: 'build', x: stand.x, y: stand.y, ref: site };
        c.stateText = 'Building the ' + site.name;
        return startWalking(c, world, stand.x, stand.y);
      }
    }
  } else if (c.job === 'Cook') {
    const mill = world.buildings.find((b) => b.key === 'sawmill' && b.done);
    if (mill && world.stock.wood >= 3) {
      const stand = workStand(world, mill);
      if (stand) {
        c.target = { kind: 'sawmill', x: stand.x, y: stand.y, ref: mill };
        c.stateText = 'Sawing planks';
        return startWalking(c, world, stand.x, stand.y);
      }
    }
  }
  if (c.job === 'Forager') {
    const spot = nearestTileWith(world, (t) => t.kind === TERRAIN.FIELD && !t.building, fx, fy);
    if (spot) {
      c.target = { kind: 'forage', x: spot.x, y: spot.y };
      c.stateText = 'Foraging the fields';
      return startWalking(c, world, spot.x, spot.y);
    }
  }
  // Nothing to do: wander to the clearing and wait.
  c.state = 'idle';
  c.stateText = 'Waiting for work';
  c.target = null;
  return false;
}

function finishWork(c, world) {
  const t = c.target;
  if (!t) return;
  if (t.kind === 'tree') {
    const tile = tileAt(world, t.x, t.y);
    if (tile && tile.node === 'tree' && tile.nodeAmount > 0) {
      tile.nodeAmount -= 1;
      addStock(world, 'wood', 4);
      world.stats.woodCut += 4;
      if (tile.nodeAmount <= 0) {
        tile.node = null;
        tile.kind = TERRAIN.GRASS;
      }
    }
  } else if (t.kind === 'rock') {
    const tile = tileAt(world, t.x, t.y);
    if (tile && tile.node === 'rock' && tile.nodeAmount > 0) {
      tile.nodeAmount -= 1;
      addStock(world, 'stone', 3);
      world.stats.stoneMined += 3;
      if (tile.nodeAmount <= 0) {
        tile.node = null;
        tile.kind = TERRAIN.GRASS;
      }
    }
  } else if (t.kind === 'forage') {
    addStock(world, 'food', 3);
    world.stats.foodHarvested += 3;
  } else if (t.kind === 'farm') {
    if (t.ref && t.ref.done) {
      t.ref.growth = Math.min(1, t.ref.growth + 0.34);
    }
  } else if (t.kind === 'sawmill') {
    if (world.stock.wood >= 3) {
      addStock(world, 'wood', -3);
      addStock(world, 'planks', 2);
    }
  } else if (t.kind === 'build') {
    if (t.ref && !t.ref.done) {
      if (buildTick(t.ref, 0.2)) {
        logLine(world, 'The ' + t.ref.name + ' is finished!', 'build');
      }
    }
  }
  c.target = null;
}

// One simulation step for a colonist. dt is in game-seconds.
export function updateColonist(c, world, dt) {
  c.bob += dt * (c.state === 'walk' ? 9 : 2);
  if (c.state === 'walk') {
    if (!c.path.length) {
      c.state = 'work';
      c.workTimer = WORK_TIME;
      c.stateText = c.target ? 'Working' : 'Arrived';
      return;
    }
    const step = c.path[0];
    const px = step.x + 0.5;
    const py = step.y + 0.5;
    const dx = px - c.x;
    const dy = py - c.y;
    const dist = Math.hypot(dx, dy);
    const move = WALK_SPEED * dt;
    if (dist <= move) {
      c.x = px;
      c.y = py;
      c.path.shift();
    } else {
      c.x += (dx / dist) * move;
      c.y += (dy / dist) * move;
      c.facing = dx >= 0 ? 1 : -1;
    }
    return;
  }
  if (c.state === 'work') {
    c.workTimer -= dt;
    if (c.workTimer <= 0) {
      finishWork(c, world);
      c.state = 'idle';
      c.stateText = 'Catching breath';
    }
    return;
  }
  if (c.state === 'eat') {
    c.workTimer -= dt;
    if (c.workTimer <= 0) {
      if (world.stock.food >= 1) {
        addStock(world, 'food', -1);
        c.hunger = Math.min(100, c.hunger + 42);
      }
      c.state = 'idle';
    }
    return;
  }
  if (c.state === 'rest') {
    c.workTimer -= dt;
    c.energy = Math.min(100, c.energy + dt * 6);
    if (c.workTimer <= 0 || c.energy >= 99) {
      c.state = 'idle';
      c.stateText = 'Rested and ready';
    }
    return;
  }
  // idle: needs first, then work.
  if (c.hunger < 34 && world.stock.food > 0) {
    c.state = 'eat';
    c.workTimer = 3;
    c.stateText = 'Eating';
    return;
  }
  if (c.energy < 22 && housingCap(world) > world.colonists.length) {
    c.state = 'rest';
    c.workTimer = 10;
    c.stateText = 'Resting in a cabin';
    return;
  }
  chooseWork(c, world);
}

// Daily needs: hunger falls, energy falls, winter bites.
export function dailyNeeds(world) {
  const season = seasonOf(world.day);
  for (const c of world.colonists) {
    c.hunger = Math.max(0, c.hunger - NEEDS.hungerPerDay);
    c.energy = Math.max(0, c.energy - NEEDS.energyPerDay);
    if (season === 'Winter') {
      const halls = world.buildings.filter((b) => b.key === 'hall' && b.done).length;
      c.warmth = Math.max(0, c.warmth - (halls > 0 ? 8 : NEEDS.warmthPerWinterDay));
    } else {
      c.warmth = Math.min(100, c.warmth + 20);
    }
    c.morale = Math.max(0, Math.min(100, c.morale + (c.hunger > 50 ? 2 : -4)));
    // A starving, freezing colonist with no hope packs up and leaves.
    if (c.hunger <= 0 && c.warmth <= 0 && c.morale <= 8) {
      world.colonists = world.colonists.filter((o) => o !== c);
      world.stats.lost += 1;
      logLine(world, c.name + ' leaves Mossvale, cold and hungry.', 'warn');
    }
  }
  // The colony grows when it is fed, housed and warm.
  const beds = housingCap(world);
  if (world.colonists.length < beds && world.stock.food > 25 && world.colonists.length < 12) {
    const used = new Set(world.colonists.map((c) => c.name));
    const name = NAMES.find((n) => !used.has(n)) || 'Traveller';
    const cx = world.clearing.x + 3;
    const cy = world.clearing.y + 2;
    const job = world.rng.pick(['Woodcutter', 'Farmer', 'Forager', 'Stonecutter']);
    const newcomer = createColonist(world, name, job, cx, cy);
    world.colonists.push(newcomer);
    addStock(world, 'food', -10);
    logLine(world, name + ' the ' + job + ' joins the colony!', 'event');
  }
  if (!world.colonists.length) {
    world.over = true;
    logLine(world, 'Mossvale stands empty. The colony has failed.', 'warn');
  }
}

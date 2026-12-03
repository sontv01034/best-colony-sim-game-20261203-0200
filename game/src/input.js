// Mossvale — input: mouse and keyboard.
// One file, one job: it turns clicks and keys into game actions — select a
// colonist or a building, place a building from the menu, pause and speed.
// It never draws and never owns the simulation.

import { TILE, BUILDINGS } from './config.js';
import { tileAt } from './world.js';
import { canPlace, placeBuilding } from './buildings.js';

export function createView() {
  return {
    selected: null, // {kind:'colonist'|'building', ref}
    buildKey: null, // building key being placed, or null
    ghost: null, // {x, y, w, h, ok, name, why}
    hover: { x: 0, y: 0 },
  };
}

export function canvasTile(evt, canvas) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  const px = (evt.clientX - rect.left) * scaleX;
  const py = (evt.clientY - rect.top) * scaleY;
  return { x: Math.floor(px / TILE), y: Math.floor(py / TILE), px, py };
}

export function attachInput(game, canvas) {
  const view = game.view;

  canvas.addEventListener('mousemove', (evt) => {
    const t = canvasTile(evt, canvas);
    view.hover = t;
    if (view.buildKey) updateGhost(game, t.x, t.y);
  });

  canvas.addEventListener('click', (evt) => {
    const t = canvasTile(evt, canvas);
    if (view.buildKey) {
      const res = placeBuilding(game.world, view.buildKey, t.x, t.y);
      if (!res.ok) {
        game.flash = res.why;
      } else {
        game.flash = null;
        view.buildKey = null;
        view.ghost = null;
        game.ui.refreshBuildMenu();
      }
      return;
    }
    selectAt(game, t.x, t.y);
  });

  canvas.addEventListener('contextmenu', (evt) => {
    evt.preventDefault();
    cancelBuild(game);
  });

  window.addEventListener('keydown', (evt) => {
    if (evt.target && (evt.target.tagName === 'INPUT' || evt.target.tagName === 'TEXTAREA')) return;
    const w = game.world;
    if (evt.key === ' ' || evt.key === 'Spacebar') {
      evt.preventDefault();
      w.paused = !w.paused;
      game.ui.refreshSpeed();
    } else if (evt.key === '1') {
      w.speed = 1;
      w.paused = false;
      game.ui.refreshSpeed();
    } else if (evt.key === '2') {
      w.speed = 2;
      w.paused = false;
      game.ui.refreshSpeed();
    } else if (evt.key === '3') {
      w.speed = 3;
      w.paused = false;
      game.ui.refreshSpeed();
    } else if (evt.key === 'b' || evt.key === 'B') {
      game.ui.toggleBuildMenu();
    } else if (evt.key === 'Escape') {
      cancelBuild(game);
      view.selected = null;
      game.ui.refreshInfo();
    }
  });
}

export function updateGhost(game, x, y) {
  const def = BUILDINGS[game.view.buildKey];
  if (!def) {
    game.view.ghost = null;
    return;
  }
  const check = canPlace(game.world, game.view.buildKey, x, y);
  game.view.ghost = {
    x, y, w: def.w, h: def.h, ok: check.ok, name: def.name, why: check.why || '',
  };
}

export function startBuild(game, key) {
  const view = game.view;
  if (view.buildKey === key) {
    cancelBuild(game);
    return;
  }
  view.buildKey = key;
  view.selected = null;
  updateGhost(game, view.hover.x, view.hover.y);
  game.ui.refreshBuildMenu();
  game.ui.refreshInfo();
}

export function cancelBuild(game) {
  game.view.buildKey = null;
  game.view.ghost = null;
  game.ui.refreshBuildMenu();
}

function selectAt(game, x, y) {
  const world = game.world;
  // A colonist standing on this tile wins over the tile itself.
  let best = null;
  let bestD = Infinity;
  for (const c of world.colonists) {
    const d = (c.x - (x + 0.5)) ** 2 + (c.y - (y + 0.5)) ** 2;
    if (d < bestD) {
      bestD = d;
      best = c;
    }
  }
  if (best && bestD < 1.2) {
    game.view.selected = { kind: 'colonist', ref: best };
    game.ui.refreshInfo();
    return;
  }
  const t = tileAt(world, x, y);
  if (t && t.building) {
    game.view.selected = { kind: 'building', ref: t.building };
    game.ui.refreshInfo();
    return;
  }
  game.view.selected = null;
  game.ui.refreshInfo();
}

// Mossvale — entry point: wires the world, the view, the input and the UI.
// One file, one job: it starts the game, steps the simulation and draws it.
// The rules live in config.js, the people in colonists.js, the drawing in
// render.js and the panels in ui.js.

import { MAP_W, MAP_H, WIN_DAY } from './config.js';
import { createWorld, advanceClock, maybeEvent, seasonOf, logLine } from './world.js';
import { foundColony, updateColonist, dailyNeeds } from './colonists.js';
import { dailyProduction } from './buildings.js';
import { drawWorld } from './render.js';
import { createView, attachInput } from './input.js';
import { createUi } from './ui.js';
import { SHOTS } from './shots.js';
import { hashSeed } from './random.js';

function readParams() {
  const q = new URLSearchParams(window.location.search);
  const seedText = q.get('seed') || 'mossvale';
  const seed = /^\d+$/.test(seedText) ? Number(seedText) : hashSeed(seedText);
  return { seed, shot: q.get('shot') || null };
}

export function startGame() {
  const params = readParams();
  const world = createWorld(params.seed);
  world.particles = [];
  world.particleClock = 0;
  foundColony(world, world.rng);

  const canvas = document.getElementById('game');
  canvas.width = MAP_W;
  canvas.height = MAP_H;
  const ctx = canvas.getContext('2d');

  const game = {
    world,
    view: createView(),
    ui: null,
    flash: null,
    ended: false,
    lastTs: 0,
    hudTimer: 0,
  };
  game.ui = createUi(game);
  game.ui.mount();
  attachInput(game, canvas);

  // A whole day passes: production, needs, events, and the win check.
  game.tickDay = function tickDay() {
    const w = game.world;
    const season = seasonOf(w.day);
    dailyProduction(w, season);
    dailyNeeds(w);
    maybeEvent(w);
    if (w.day >= WIN_DAY && !w.over) {
      w.over = true;
      w.won = true;
      game.ui.showEnd(true);
    }
    if (w.over && !w.won) game.ui.showEnd(false);
    game.ui.refreshAll();
  };

  // Step the simulation by dt game-seconds: colonists walk and work.
  game.stepSim = function stepSim(dt) {
    const w = game.world;
    w.particleClock += dt;
    for (const c of w.colonists.slice()) {
      updateColonist(c, w, dt);
    }
    // Prune old particles.
    if (w.particles.length > 60) w.particles.splice(0, w.particles.length - 60);
  };

  function frame(ts) {
    const w = game.world;
    const dtReal = Math.min(0.1, (ts - game.lastTs) / 1000 || 0);
    game.lastTs = ts;
    if (!w.paused && !w.over) {
      // One real second is one game-second at 1x, so a day lasts
      // DAY_SECONDS of real time and colonists walk at WALK_SPEED tiles
      // per game-second.
      const dtGame = dtReal * w.speed;
      const newDay = advanceClock(w, dtGame, () => game.tickDay());
      game.stepSim(dtGame);
      if (newDay) game.ui.refreshAll();
    }
    drawWorld(ctx, w, game.view);
    game.hudTimer += dtReal;
    if (game.hudTimer > 0.5) {
      game.hudTimer = 0;
      game.ui.refreshStock();
      game.ui.refreshClock();
      game.ui.refreshLog();
      if (game.flash) {
        game.ui.els.log.innerHTML =
          '<div class="log-line warn"><span>!</span> ' + game.flash + '</div>' +
          game.ui.els.log.innerHTML;
        game.flash = null;
      }
    }
    requestAnimationFrame(frame);
  }

  // Screenshot presets run the same simulation, then freeze the clock so
  // the capture is stable: paused, at the preset's day and hour.
  if (params.shot && SHOTS[params.shot]) {
    SHOTS[params.shot](game);
    world.paused = true;
    // Sync the build menu's visible state with the shot's choice.
    game.ui.els.menu.classList.toggle('closed', !game.ui.buildOpen);
    game.ui.els.menuToggle.textContent = game.ui.buildOpen ? 'Build ✕' : 'Build ☰';
    game.ui.refreshAll();
    game.ui.refreshSpeed();
    document.title = 'Mossvale — ' + params.shot;
  }

  requestAnimationFrame(frame);
  return game;
}

window.addEventListener('DOMContentLoaded', startGame);

// Mossvale — interface: the HUD around the map.
// One file, one job: it owns every DOM panel — the resource bar, the
// day/season readout, the build menu, the selection card and the event log.
// It reads the world; it never simulates.

import {
  BUILDINGS, BUILD_ORDER, RESOURCE_LABELS, WIN_DAY, SEASONS,
} from './config.js';
import {
  seasonOf, seasonDayOf, storageCap, housingCap, canAfford,
} from './world.js';
import { startBuild, cancelBuild } from './input.js';

const RESOURCE_ICONS = { wood: '🪵', stone: '🪨', food: '🌾', planks: '🧱' };

function costText(cost) {
  return Object.entries(cost)
    .map(([k, v]) => RESOURCE_ICONS[k] + ' ' + v)
    .join('  ');
}

export function createUi(game) {
  const ui = {
    game,
    els: {},
    buildOpen: true,
  };

  ui.mount = function mount() {
    ui.els.stock = document.getElementById('stock');
    ui.els.clock = document.getElementById('clock');
    ui.els.speed = document.getElementById('speed');
    ui.els.menu = document.getElementById('build-menu');
    ui.els.menuList = document.getElementById('build-list');
    ui.els.info = document.getElementById('info');
    ui.els.log = document.getElementById('log');
    ui.els.banner = document.getElementById('banner');
    ui.els.menuToggle = document.getElementById('menu-toggle');

    document.getElementById('btn-pause').addEventListener('click', () => {
      game.world.paused = !game.world.paused;
      ui.refreshSpeed();
    });
    document.getElementById('btn-1x').addEventListener('click', () => setSpeed(1));
    document.getElementById('btn-2x').addEventListener('click', () => setSpeed(2));
    document.getElementById('btn-3x').addEventListener('click', () => setSpeed(3));
    ui.els.menuToggle.addEventListener('click', () => ui.toggleBuildMenu());
    document.getElementById('btn-help').addEventListener('click', () => {
      ui.els.banner.classList.remove('hidden');
      ui.els.banner.innerHTML = helpHtml() + '<button id="banner-close">Close</button>';
      document.getElementById('banner-close').addEventListener('click', () => {
        ui.els.banner.classList.add('hidden');
      });
    });

    function setSpeed(n) {
      game.world.speed = n;
      game.world.paused = false;
      ui.refreshSpeed();
    }
    ui.refreshBuildMenu();
    ui.refreshSpeed();
    ui.refreshAll();
  };

  ui.toggleBuildMenu = function toggleBuildMenu() {
    ui.buildOpen = !ui.buildOpen;
    ui.els.menu.classList.toggle('closed', !ui.buildOpen);
    ui.els.menuToggle.textContent = ui.buildOpen ? 'Build ✕' : 'Build ☰';
  };

  ui.refreshBuildMenu = function refreshBuildMenu() {
    const world = game.world;
    const view = game.view;
    const list = ui.els.menuList;
    list.innerHTML = '';
    for (const key of BUILD_ORDER) {
      const def = BUILDINGS[key];
      const affordable = canAfford(world, def.cost);
      const item = document.createElement('div');
      item.className = 'build-item' + (view.buildKey === key ? ' active' : '') + (affordable ? '' : ' poor');
      item.innerHTML =
        '<div class="build-name"><span class="swatch" style="background:' + def.color + '"></span>' +
        def.name + '</div>' +
        '<div class="build-cost">' + costText(def.cost) + '</div>' +
        '<div class="build-desc">' + def.desc + '</div>';
      item.addEventListener('click', () => startBuild(game, key));
      list.appendChild(item);
    }
    const hint = document.createElement('div');
    hint.className = 'build-hint';
    hint.textContent = view.buildKey
      ? 'Placing ' + BUILDINGS[view.buildKey].name + ' — click the map, right-click to cancel.'
      : 'Click a building, then click the map to place it. Keys: B menu, Space pause, 1/2/3 speed.';
    list.appendChild(hint);
  };

  ui.refreshSpeed = function refreshSpeed() {
    const w = game.world;
    const label = w.paused ? '⏸ Paused' : w.speed === 1 ? '▶ 1×' : w.speed === 2 ? '▶▶ 2×' : '▶▶▶ 3×';
    ui.els.speed.textContent = label;
    document.getElementById('btn-pause').textContent = w.paused ? '▶ Resume' : '⏸ Pause';
    for (const n of [1, 2, 3]) {
      document.getElementById('btn-' + n + 'x').classList.toggle('on', !w.paused && w.speed === n);
    }
  };

  ui.refreshStock = function refreshStock() {
    const world = game.world;
    const cap = storageCap(world);
    const beds = housingCap(world);
    ui.els.stock.innerHTML = Object.keys(RESOURCE_LABELS)
      .map((k) => {
        const v = world.stock[k];
        const full = v >= cap[k];
        return '<span class="res' + (full ? ' full' : '') + '">' + RESOURCE_ICONS[k] + ' ' +
          RESOURCE_LABELS[k] + ' <b>' + v + '</b>/' + cap[k] + '</span>';
      })
      .join('') +
      '<span class="res">👥 <b>' + world.colonists.length + '</b>/' + beds + ' beds</span>';
  };

  ui.refreshClock = function refreshClock() {
    const world = game.world;
    const season = seasonOf(world.day);
    const sIdx = SEASONS.indexOf(season);
    ui.els.clock.innerHTML =
      '<b>Day ' + world.day + '</b> · ' + season + ' ' + seasonDayOf(world.day) + '/15' +
      '<span class="season-bar">' +
      SEASONS.map((s, i) => '<span class="season-seg' + (i === sIdx ? ' now' : '') + '">' + s.slice(0, 3) + '</span>').join('') +
      '</span>';
  };

  ui.refreshInfo = function refreshInfo() {
    const sel = game.view.selected;
    const el = ui.els.info;
    if (!sel || !sel.ref) {
      el.innerHTML =
        '<h3>Mossvale</h3>' +
        '<p>Click a colonist or a building to inspect it. Open the <b>Build</b> menu to raise new halls, farms and mills.</p>' +
        '<p>Goal: reach <b>Day ' + WIN_DAY + '</b> with a thriving colony. Winter is coming — store food and firewood.</p>';
      return;
    }
    if (sel.kind === 'colonist') {
      const c = sel.ref;
      el.innerHTML =
        '<h3>' + c.name + ' — ' + c.job + '</h3>' +
        '<p class="state">' + c.stateText + '</p>' +
        needBar('Hunger', c.hunger) + needBar('Energy', c.energy) +
        needBar('Warmth', c.warmth) + needBar('Morale', c.morale) +
        '<p class="tip">Hunger falls each day. Feed the colony from farms and forage, rest in cabins, keep warm in winter.</p>';
    } else {
      const b = sel.ref;
      const def = BUILDINGS[b.key];
      el.innerHTML =
        '<h3>' + b.name + '</h3>' +
        '<p>' + def.desc + '</p>' +
        (b.done
          ? '<p class="state">Finished and working.</p>' +
            (b.key === 'farm' ? '<p>Growth: ' + Math.round(b.growth * 100) + '%</p>' : '')
          : '<p class="state">Under construction: ' + Math.round(b.progress * 100) + '% — assign a Builder.</p>');
    }
    function needBar(label, value) {
      const cls = value > 50 ? 'good' : value > 25 ? 'mid' : 'bad';
      return '<div class="need"><span>' + label + '</span><div class="bar"><div class="fill ' + cls +
        '" style="width:' + Math.round(value) + '%"></div></div><b>' + Math.round(value) + '</b></div>';
    }
  };

  ui.refreshLog = function refreshLog() {
    const world = game.world;
    ui.els.log.innerHTML = world.log.slice(0, 8)
      .map((e) => '<div class="log-line ' + e.kind + '"><span>Day ' + e.day + '</span> ' + e.text + '</div>')
      .join('');
  };

  ui.refreshAll = function refreshAll() {
    ui.refreshStock();
    ui.refreshClock();
    ui.refreshInfo();
    ui.refreshLog();
    ui.refreshBuildMenu();
  };

  ui.showEnd = function showEnd(won) {
    const world = game.world;
    ui.els.banner.classList.remove('hidden');
    ui.els.banner.innerHTML = won
      ? '<h2>🏆 Mossvale thrives!</h2><p>Day ' + WIN_DAY + ' — ' + world.colonists.length +
        ' colonists, ' + world.stats.built + ' buildings raised. The valley is yours.</p>' +
        '<button onclick="location.reload()">Play again</button>'
      : '<h2>The colony has fallen</h2><p>Mossvale stands empty on Day ' + world.day +
        '. The valley forgets quickly — try again, and store more food before winter.</p>' +
        '<button onclick="location.reload()">Try again</button>';
  };

  return ui;
}

function helpHtml() {
  return '<h2>How to play Mossvale</h2>' +
    '<p><b>Goal:</b> keep your colonists fed, rested and warm until Day ' + WIN_DAY + '.</p>' +
    '<p><b>Work:</b> Woodcutters fell trees, Stonecutters mine rock, Farmers tend farms, ' +
    'Builders raise what you place, Cooks saw planks at the sawmill, Foragers gather wild food.</p>' +
    '<p><b>Build:</b> open the Build menu, pick a building, click the map. Farms grow food, ' +
    'sawmills turn wood into planks, cabins house colonists, halls keep them warm in winter.</p>' +
    '<p><b>Keys:</b> B build menu · Space pause · 1/2/3 speed · Esc cancel · right-click cancel placement.</p>';
}

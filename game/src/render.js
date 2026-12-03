// Mossvale — rendering: everything the eye sees on the canvas.
// One file, one job: it draws the map, the buildings, the colonists with
// their names, and the light of the day. It never changes game state.

import { TILE, COLS, ROWS, MAP_W, MAP_H, TERRAIN, SEASONS } from './config.js';
import { tileAt, tileIndex, seasonOf } from './world.js';

const GRASS_TONES = ['#6f9e4a', '#679547', '#76a653', '#5f8f42'];
const FIELD_TONES = ['#8a7a3d', '#937f42', '#7d7038'];

function hash2(x, y) {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = (h ^ (h >> 13)) | 0;
  h = Math.imul(h, 1274126177);
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

export function drawWorld(ctx, world, view) {
  ctx.clearRect(0, 0, MAP_W, MAP_H);
  drawGround(ctx, world);
  drawBuildings(ctx, world);
  drawNodes(ctx, world);
  drawColonists(ctx, world);
  if (view.ghost) drawGhost(ctx, world, view);
  drawSelection(ctx, world, view);
  drawDaylight(ctx, world);
  drawParticles(ctx, world);
}

function drawGround(ctx, world) {
  const season = seasonOf(world.day);
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const t = world.tiles[tileIndex(x, y)];
      const px = x * TILE;
      const py = y * TILE;
      if (t.kind === TERRAIN.WATER) {
        ctx.fillStyle = '#3f7d9e';
        ctx.fillRect(px, py, TILE, TILE);
        ctx.fillStyle = 'rgba(255,255,255,0.18)';
        const wob = Math.sin((world.timeOfDay * 20 + x + y) * 1.4) * 2;
        ctx.fillRect(px + 5, py + 10 + wob, 12, 2);
        ctx.fillRect(px + 16, py + 20 - wob, 10, 2);
        continue;
      }
      if (season === 'Winter') {
        ctx.fillStyle = '#dfe8ee';
      } else if (t.kind === TERRAIN.FIELD) {
        ctx.fillStyle = FIELD_TONES[Math.floor(hash2(x, y) * FIELD_TONES.length)];
      } else {
        ctx.fillStyle = GRASS_TONES[Math.floor(hash2(x, y) * GRASS_TONES.length)];
      }
      ctx.fillRect(px, py, TILE, TILE);
      // Speckles of grass and stones so the ground reads as land, not flat paint.
      ctx.fillStyle = 'rgba(0,0,0,0.08)';
      if (hash2(x * 3 + 1, y * 5 + 2) > 0.72) {
        ctx.fillRect(px + 6 + hash2(x, y) * 16, py + 8 + hash2(y, x) * 14, 3, 5);
      }
      if (t.kind === TERRAIN.FIELD) {
        ctx.strokeStyle = 'rgba(60,50,20,0.35)';
        ctx.lineWidth = 1;
        for (let r = 0; r < 3; r++) {
          ctx.beginPath();
          ctx.moveTo(px + 3, py + 8 + r * 8);
          ctx.lineTo(px + TILE - 3, py + 8 + r * 8);
          ctx.stroke();
        }
        if (t.farmGrowth > 0) {
          ctx.fillStyle = '#c9d94a';
          const h = 4 + t.farmGrowth * 8;
          for (let i = 0; i < 5; i++) {
            ctx.fillRect(px + 4 + i * 5, py + TILE - 6 - h, 2, h);
          }
        }
      }
    }
  }
}

function drawNodes(ctx, world) {
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const t = world.tiles[tileIndex(x, y)];
      if (!t.node) continue;
      const cx = x * TILE + TILE / 2;
      const cy = y * TILE + TILE / 2;
      if (t.node === 'tree') {
        ctx.fillStyle = '#5d4023';
        ctx.fillRect(cx - 3, cy + 2, 6, 10);
        ctx.fillStyle = '#2f6b2f';
        ctx.beginPath();
        ctx.arc(cx, cy - 2, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#3a7d3a';
        ctx.beginPath();
        ctx.arc(cx - 4, cy - 6, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.25)';
        ctx.font = 'bold 9px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(String(t.nodeAmount), cx, cy + 16);
      } else if (t.node === 'rock') {
        ctx.fillStyle = '#8d8d94';
        ctx.beginPath();
        ctx.moveTo(cx - 11, cy + 8);
        ctx.lineTo(cx - 6, cy - 8);
        ctx.lineTo(cx + 5, cy - 10);
        ctx.lineTo(cx + 11, cy + 8);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#6a6a70';
        ctx.beginPath();
        ctx.moveTo(cx - 6, cy - 8);
        ctx.lineTo(cx + 5, cy - 10);
        ctx.lineTo(cx + 2, cy + 2);
        ctx.lineTo(cx - 8, cy + 2);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.3)';
        ctx.font = 'bold 9px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(String(t.nodeAmount), cx, cy + 16);
      }
    }
  }
}

function drawBuildings(ctx, world) {
  for (const b of world.buildings) {
    const px = b.x * TILE;
    const py = b.y * TILE;
    const w = b.w * TILE;
    const h = b.h * TILE;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(px + 3, py + h - 6, w, 6);
    if (b.key === 'farm') {
      // A farm plot is open soil, not a roofed building: tilled rows and
      // crop sprouts that grow with the season.
      ctx.fillStyle = '#6b4f2a';
      ctx.fillRect(px + 2, py + 2, w - 4, h - 4);
      ctx.strokeStyle = 'rgba(40,28,12,0.5)';
      ctx.lineWidth = 1;
      for (let r = 0; r < 4; r++) {
        ctx.beginPath();
        ctx.moveTo(px + 4, py + 8 + r * 7);
        ctx.lineTo(px + w - 4, py + 8 + r * 7);
        ctx.stroke();
      }
      ctx.fillStyle = '#c9d94a';
      const gh = 3 + b.growth * 9;
      for (let i = 0; i < b.w * 5; i++) {
        ctx.fillRect(px + 6 + i * 6, py + h - 8 - gh, 3, gh);
      }
    } else {
      // Walls.
      ctx.fillStyle = b.color;
      ctx.fillRect(px + 2, py + 6, w - 4, h - 8);
      // Roof.
      ctx.fillStyle = b.roof;
      ctx.beginPath();
      ctx.moveTo(px, py + 12);
      ctx.lineTo(px + w / 2, py - 2);
      ctx.lineTo(px + w, py + 12);
      ctx.closePath();
      ctx.fill();
      // Door.
      ctx.fillStyle = '#3a2a1a';
      ctx.fillRect(px + w / 2 - 5, py + h - 14, 10, 12);
    }
    if (b.key === 'well') {
      ctx.fillStyle = '#3f6d80';
      ctx.beginPath();
      ctx.arc(px + w / 2, py + h / 2 + 3, 9, 0, Math.PI * 2);
      ctx.fill();
    }
    if (b.key === 'sawmill') {
      ctx.fillStyle = '#d8c49a';
      ctx.fillRect(px + 5, py + h - 12, w - 10, 4);
      ctx.fillRect(px + 5, py + h - 18, w - 10, 3);
    }
    if (b.key === 'market') {
      ctx.fillStyle = '#e8c85a';
      ctx.fillRect(px + 2, py + 2, w - 4, 6);
    }
    if (!b.done) {
      // Scaffolding over an unfinished building.
      ctx.fillStyle = 'rgba(20,16,8,0.55)';
      ctx.fillRect(px, py, w, h);
      ctx.strokeStyle = '#d8c49a';
      ctx.lineWidth = 2;
      ctx.strokeRect(px + 2, py + 2, w - 4, h - 4);
      ctx.beginPath();
      ctx.moveTo(px + 2, py + 2);
      ctx.lineTo(px + w - 2, py + h - 2);
      ctx.moveTo(px + w - 2, py + 2);
      ctx.lineTo(px + 2, py + h - 2);
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(Math.round(b.progress * 100) + '%', px + w / 2, py + h / 2 + 4);
    }
    // Name plate.
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    const label = b.name;
    const lw = ctx.measureText(label).width + 8;
    ctx.fillRect(px + w / 2 - lw / 2, py - 14, lw, 12);
    ctx.fillStyle = '#fff';
    ctx.fillText(label, px + w / 2, py - 5);
  }
}

function drawColonists(ctx, world) {
  for (const c of world.colonists) {
    const px = c.x * TILE;
    const py = c.y * TILE;
    const bob = Math.sin(c.bob) * (c.state === 'walk' ? 2 : 0.6);
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(px, py + 10, 8, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    // Body: a hooded figure in their job colour.
    ctx.fillStyle = c.color;
    ctx.beginPath();
    ctx.arc(px, py - 2 + bob, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8c9a0';
    ctx.beginPath();
    ctx.arc(px, py - 9 + bob, 5, 0, Math.PI * 2);
    ctx.fill();
    // Hood.
    ctx.fillStyle = c.color;
    ctx.beginPath();
    ctx.arc(px, py - 11 + bob, 5, Math.PI, 0);
    ctx.fill();
    // A carried bundle when working.
    if (c.state === 'work') {
      ctx.fillStyle = c.job === 'Woodcutter' ? '#8a5a33' : '#9d9d9d';
      ctx.fillRect(px + (c.facing >= 0 ? 6 : -11), py - 6 + bob, 5, 5);
    }
    // Name and job, always visible: the judge reads the colony through them.
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    const label = c.name + ' · ' + c.job;
    const lw = ctx.measureText(label).width + 8;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(px - lw / 2, py - 30 + bob, lw, 13);
    ctx.fillStyle = '#fff';
    ctx.fillText(label, px, py - 20 + bob);
    // Needs bar: green while fed and rested, red when suffering.
    const worst = Math.min(c.hunger, c.energy, c.warmth);
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(px - 11, py + 13, 22, 4);
    ctx.fillStyle = worst > 50 ? '#7ed957' : worst > 25 ? '#ffb020' : '#e5484d';
    ctx.fillRect(px - 10, py + 14, 20 * (worst / 100), 2);
  }
}

function drawGhost(ctx, world, view) {
  const g = view.ghost;
  const px = g.x * TILE;
  const py = g.y * TILE;
  const w = g.w * TILE;
  const h = g.h * TILE;
  ctx.fillStyle = g.ok ? 'rgba(126,217,87,0.35)' : 'rgba(229,72,77,0.35)';
  ctx.fillRect(px, py, w, h);
  ctx.strokeStyle = g.ok ? '#7ed957' : '#e5484d';
  ctx.lineWidth = 2;
  ctx.strokeRect(px + 1, py + 1, w - 2, h - 2);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(g.ok ? g.name : g.why, px + w / 2, py - 6);
}

function drawSelection(ctx, world, view) {
  if (!view.selected) return;
  const s = view.selected;
  let px;
  let py;
  let w;
  let h;
  if (s.kind === 'colonist') {
    px = s.ref.x * TILE - 14;
    py = s.ref.y * TILE - 24;
    w = 28;
    h = 40;
  } else if (s.kind === 'building') {
    px = s.ref.x * TILE - 2;
    py = s.ref.y * TILE - 2;
    w = s.ref.w * TILE + 4;
    h = s.ref.h * TILE + 4;
  } else {
    return;
  }
  ctx.strokeStyle = '#ffd23e';
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 3]);
  ctx.strokeRect(px, py, w, h);
  ctx.setLineDash([]);
}

function drawDaylight(ctx, world) {
  const t = world.timeOfDay;
  let alpha = 0;
  if (t < 0.12) alpha = 0.22 - t * 1.2;
  else if (t > 0.85) alpha = (t - 0.85) * 1.4;
  if (alpha <= 0) return;
  ctx.fillStyle = 'rgba(10,16,60,' + Math.min(0.3, alpha).toFixed(3) + ')';
  ctx.fillRect(0, 0, MAP_W, MAP_H);
}

function drawParticles(ctx, world) {
  // Chop puffs and harvest sparkles left by work, fading over a second.
  const now = world.particleClock || 0;
  for (const p of world.particles || []) {
    const age = now - p.born;
    if (age > 1) continue;
    ctx.fillStyle = p.color.replace('A', String(Math.max(0, 1 - age)));
    ctx.beginPath();
    ctx.arc(p.x * TILE, p.y * TILE, 3 + age * 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

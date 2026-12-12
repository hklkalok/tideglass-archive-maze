// Lantern rendering: the flooded maze itself. Deep stone walls, pale sand
// corridors, dim silhouettes where the keeper has not been, warm light where
// the lantern has, a gold exit gate, red seals and cyan lantern glow.

import { DIRECTIONS, hasWallBetween, cellKey, isShortcutGateEdge } from './maze-generation.js';

export const STAGE = { width: 1280, height: 800 };
export const MAZE_RECT = { x: 24, y: 116, w: 828, h: 656 };
export const PANEL_RECT = { x: 876, y: 116, w: 380, h: 656 };
export const MAP_RECT = { x: 898, y: 196, w: 336, h: 252 };

export function mazeCellLayout(state) {
  const { cols, rows } = state.maze;
  const cell = Math.floor(Math.min(MAZE_RECT.w / cols, MAZE_RECT.h / rows));
  const w = cell * cols;
  const h = cell * rows;
  return {
    cell,
    x: MAZE_RECT.x + Math.floor((MAZE_RECT.w - w) / 2),
    y: MAZE_RECT.y + Math.floor((MAZE_RECT.h - h) / 2),
    w, h,
  };
}

export function cellCenter(layout, cx, cy) {
  return { x: layout.x + (cx + 0.5) * layout.cell, y: layout.y + (cy + 0.5) * layout.cell };
}

export function cellAtPoint(state, px, py) {
  const layout = mazeCellLayout(state);
  const x = Math.floor((px - layout.x) / layout.cell);
  const y = Math.floor((py - layout.y) / layout.cell);
  if (x < 0 || y < 0 || x >= state.maze.cols || y >= state.maze.rows) return null;
  return { x, y };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawFloodedMaze(ctx, state, now) {
  const palette = state.design.palette;
  const layout = mazeCellLayout(state);
  const { cell } = layout;
  const shakeX = state.shake > 0 ? Math.sin(now * 90) * 3 * state.shake * 6 : 0;
  ctx.save();
  ctx.translate(shakeX, 0);

  // Stone bed under the whole floor.
  ctx.fillStyle = palette.wall;
  roundRect(ctx, layout.x - 10, layout.y - 10, layout.w + 20, layout.h + 20, 16);
  ctx.fill();
  ctx.strokeStyle = palette.wallEdge;
  ctx.lineWidth = 3;
  ctx.stroke();

  drawCorridorCells(ctx, state, layout, now);
  drawChalkMarks(ctx, state, layout);
  drawWalkTarget(ctx, state, layout, now);
  drawPickupsAndSeals(ctx, state, layout, now);
  drawWallEdges(ctx, state, layout);
  drawExitGate(ctx, state, layout, now);
  drawShortcutGate(ctx, state, layout, now);
  drawRipples(ctx, state, layout, now);
  for (const warden of state.wardens) drawTideWarden(ctx, state, layout, warden, now);
  drawLanternKeeper(ctx, state, layout, now);
  drawParticles(ctx, state, layout, now);
  drawExitBeacon(ctx, state, layout, now);
  ctx.restore();
  return layout;
}

function drawCorridorCells(ctx, state, layout, now) {
  const palette = state.design.palette;
  const { cell } = layout;
  const flare = now < state.flareUntil;
  for (let y = 0; y < state.maze.rows; y++) {
    for (let x = 0; x < state.maze.cols; x++) {
      const explored = state.explored.has(cellKey(x, y));
      const distToKeeper = Math.hypot(x - state.keeper.cx, y - state.keeper.cy);
      const lanternReach = state.design.lanternRadius * (flare ? 2.1 : 1);
      const lit = distToKeeper <= lanternReach;
      let fill = palette.dim;
      if (explored && lit) fill = palette.corridor;
      else if (explored) fill = palette.water;
      else if (lit) fill = palette.water;
      ctx.fillStyle = fill;
      ctx.fillRect(layout.x + x * cell, layout.y + y * cell, cell + 0.5, cell + 0.5);
      // Animated water sheen on explored corridors.
      if (explored && ((x + y) % 3 === 0)) {
        const sheen = 0.10 + 0.08 * Math.sin(now * 2 + x * 0.7 + y * 1.1);
        ctx.fillStyle = 'rgba(255,255,255,' + sheen.toFixed(3) + ')';
        ctx.fillRect(layout.x + x * cell + cell * 0.18, layout.y + y * cell + cell * 0.62,
          cell * 0.64, Math.max(2, cell * 0.07));
      }
    }
  }
}

function drawWallEdges(ctx, state, layout) {
  const palette = state.design.palette;
  const { cell } = layout;
  ctx.strokeStyle = palette.wall;
  ctx.lineWidth = Math.max(6, cell * 0.30);
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let y = 0; y < state.maze.rows; y++) {
    for (let x = 0; x < state.maze.cols; x++) {
      const px = layout.x + x * cell;
      const py = layout.y + y * cell;
      for (const dir of DIRECTIONS) {
        if (!hasWallBetween(state.maze, x, y, dir)) continue;
        if (isShortcutGateEdge(state.gate, x, y, x + dir.dx, y + dir.dy)) continue;
        if (dir.name === 'north') { ctx.moveTo(px, py); ctx.lineTo(px + cell, py); }
        if (dir.name === 'south') { ctx.moveTo(px, py + cell); ctx.lineTo(px + cell, py + cell); }
        if (dir.name === 'west') { ctx.moveTo(px, py); ctx.lineTo(px, py + cell); }
        if (dir.name === 'east') { ctx.moveTo(px + cell, py); ctx.lineTo(px + cell, py + cell); }
      }
    }
  }
  ctx.stroke();
  // A lighter crest line so walls read as raised stone, not gaps.
  ctx.strokeStyle = palette.wallEdge;
  ctx.lineWidth = Math.max(2, cell * 0.07);
  ctx.stroke();
}

function drawChalkMarks(ctx, state, layout) {
  const { cell } = layout;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(3, cell * 0.11);
  ctx.lineCap = 'round';
  for (const key of state.chalkMarks) {
    const [x, y] = key.split(',').map(Number);
    const c = cellCenter(layout, x, y);
    const r = cell * 0.26;
    ctx.beginPath();
    ctx.moveTo(c.x - r, c.y - r);
    ctx.lineTo(c.x + r, c.y + r);
    ctx.moveTo(c.x + r, c.y - r);
    ctx.lineTo(c.x - r, c.y + r);
    ctx.stroke();
  }
}

function drawWalkTarget(ctx, state, layout, now) {
  if (!state.walkTarget || state.keeper.queue.length === 0) return;
  const c = cellCenter(layout, state.walkTarget.x, state.walkTarget.y);
  ctx.strokeStyle = '#19e3d2';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(c.x, c.y, layout.cell * (0.30 + 0.05 * Math.sin(now * 6)), 0, Math.PI * 2);
  ctx.stroke();
}

function drawSealDisc(ctx, c, cell, now, dull) {
  const pulse = 1 + 0.07 * Math.sin(now * 4 + c.x);
  ctx.fillStyle = dull ? '#a33b3b' : '#e0262e';
  ctx.beginPath();
  ctx.arc(c.x, c.y, cell * 0.30 * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffd34d';
  ctx.lineWidth = Math.max(2, cell * 0.08);
  ctx.stroke();
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold ' + Math.round(cell * 0.34) + 'px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('印', c.x, c.y + 1);
}

function drawPickupsAndSeals(ctx, state, layout, now) {
  const { cell } = layout;
  for (const pickup of state.pickups) {
    if (pickup.taken || !state.explored.has(cellKey(pickup.x, pickup.y))) continue;
    const c = cellCenter(layout, pickup.x, pickup.y);
    if (pickup.kind === 'oil') {
      ctx.fillStyle = '#19b8d2';
      roundRect(ctx, c.x - cell * 0.16, c.y - cell * 0.24, cell * 0.32, cell * 0.48, cell * 0.10);
      ctx.fill();
      ctx.fillStyle = '#fff3b0';
      ctx.beginPath();
      ctx.arc(c.x, c.y, cell * 0.10, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#ffffff';
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(-0.6);
      ctx.fillRect(-cell * 0.07, -cell * 0.26, cell * 0.14, cell * 0.52);
      ctx.restore();
    }
  }
  for (const seal of state.seals) {
    if (seal.taken) continue;
    drawSealDisc(ctx, cellCenter(layout, seal.x, seal.y), cell, now, false);
  }
  for (const seal of state.falseSeals) {
    if (seal.taken) continue;
    drawSealDisc(ctx, cellCenter(layout, seal.x, seal.y), cell, now, true);
  }
  if (state.brassKey && !state.brassKey.taken) {
    const c = cellCenter(layout, state.brassKey.x, state.brassKey.y);
    ctx.strokeStyle = '#ffd34d';
    ctx.lineWidth = Math.max(3, cell * 0.11);
    ctx.beginPath();
    ctx.arc(c.x - cell * 0.14, c.y - cell * 0.10, cell * 0.16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(c.x - cell * 0.02, c.y + cell * 0.02);
    ctx.lineTo(c.x + cell * 0.26, c.y + cell * 0.30);
    ctx.moveTo(c.x + cell * 0.16, c.y + cell * 0.20);
    ctx.lineTo(c.x + cell * 0.28, c.y + cell * 0.12);
    ctx.stroke();
    labelTag(ctx, c.x, c.y - cell * 0.52, 'KEY', '#8a5f00', '#ffd34d');
  }
}

export function labelTag(ctx, x, y, text, fg, bg) {
  ctx.font = 'bold 13px Verdana, sans-serif';
  const w = ctx.measureText(text).width + 14;
  // Keep tags inside the maze frame even at the outermost cells.
  x = Math.min(Math.max(x, MAZE_RECT.x + w / 2 + 4), MAZE_RECT.x + MAZE_RECT.w - w / 2 - 4);
  y = Math.max(y, MAZE_RECT.y + 14);
  ctx.fillStyle = bg;
  roundRect(ctx, x - w / 2, y - 10, w, 20, 9);
  ctx.fill();
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 1);
}

function drawExitGate(ctx, state, layout, now) {
  const { cell } = layout;
  const c = cellCenter(layout, state.exit.x, state.exit.y);
  const open = state.exitUnlocked;
  const glow = open ? 0.55 + 0.25 * Math.sin(now * 5) : 0.22;
  ctx.fillStyle = 'rgba(255, 190, 40, ' + glow.toFixed(3) + ')';
  ctx.beginPath();
  ctx.arc(c.x, c.y, cell * 0.62, 0, Math.PI * 2);
  ctx.fill();
  // Gate posts and arch.
  ctx.fillStyle = '#c98f00';
  ctx.fillRect(c.x - cell * 0.38, c.y - cell * 0.40, cell * 0.14, cell * 0.80);
  ctx.fillRect(c.x + cell * 0.24, c.y - cell * 0.40, cell * 0.14, cell * 0.80);
  ctx.fillRect(c.x - cell * 0.42, c.y - cell * 0.48, cell * 0.84, cell * 0.16);
  ctx.fillStyle = open ? '#fff0b3' : '#d9a51f';
  ctx.fillRect(c.x - cell * 0.24, c.y - cell * 0.32, cell * 0.48, cell * 0.72);
  ctx.strokeStyle = '#8a5f00';
  ctx.lineWidth = 2;
  ctx.strokeRect(c.x - cell * 0.24, c.y - cell * 0.32, cell * 0.48, cell * 0.72);
  if (!open) {
    // Chains across a sealed gate.
    ctx.strokeStyle = '#3a3a42';
    ctx.lineWidth = Math.max(3, cell * 0.10);
    ctx.beginPath();
    ctx.moveTo(c.x - cell * 0.36, c.y - cell * 0.28);
    ctx.lineTo(c.x + cell * 0.36, c.y + cell * 0.28);
    ctx.moveTo(c.x + cell * 0.36, c.y - cell * 0.28);
    ctx.lineTo(c.x - cell * 0.36, c.y + cell * 0.28);
    ctx.stroke();
    ctx.fillStyle = '#22222a';
    ctx.beginPath();
    ctx.arc(c.x, c.y, cell * 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd34d';
    ctx.beginPath();
    ctx.arc(c.x, c.y - cell * 0.03, cell * 0.055, 0, Math.PI * 2);
    ctx.fill();
  }
  labelTag(ctx, c.x, c.y - cell * 0.72, open ? 'EXIT OPEN' : 'EXIT · SEALED', '#4d3400', '#ffd34d');
}

function drawShortcutGate(ctx, state, layout, now) {
  if (!state.gate) return;
  const { cell } = layout;
  const a = cellCenter(layout, state.gate.ax, state.gate.ay);
  const b = cellCenter(layout, state.gate.bx, state.gate.by);
  const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const vertical = state.gate.ax === state.gate.bx;
  ctx.fillStyle = state.gateOpen ? '#7be495' : '#b07a2a';
  if (vertical) ctx.fillRect(mid.x - cell * 0.42, mid.y - cell * 0.10, cell * 0.84, cell * 0.20);
  else ctx.fillRect(mid.x - cell * 0.10, mid.y - cell * 0.42, cell * 0.20, cell * 0.84);
  ctx.strokeStyle = '#3a2a08';
  ctx.lineWidth = 2;
  ctx.strokeRect(
    vertical ? mid.x - cell * 0.42 : mid.x - cell * 0.10,
    vertical ? mid.y - cell * 0.10 : mid.y - cell * 0.42,
    vertical ? cell * 0.84 : cell * 0.20,
    vertical ? cell * 0.20 : cell * 0.84);
  labelTag(ctx, mid.x, mid.y - cell * 0.55,
    state.gateOpen ? 'SHORTCUT OPEN' : 'KEY GATE', '#3a2a08',
    state.gateOpen ? '#7be495' : '#e8b34d');
}

function drawRipples(ctx, state, layout, now) {
  const { cell } = layout;
  for (const ripple of state.ripples) {
    const age = now - ripple.born;
    if (age < 0 || age > 0.7) continue;
    const c = cellCenter(layout, ripple.x, ripple.y);
    ctx.strokeStyle = 'rgba(25, 227, 210, ' + (0.45 * (1 - age / 0.7)).toFixed(3) + ')';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(c.x, c.y + cell * 0.22, cell * (0.12 + age * 0.45), cell * (0.05 + age * 0.18), 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawTideWarden(ctx, state, layout, warden, now) {
  const { cell } = layout;
  const c = cellCenter(layout, warden.cx, warden.cy);
  const alerted = now < state.alertUntil;
  ctx.fillStyle = 'rgba(10, 10, 24, 0.35)';
  ctx.beginPath();
  ctx.ellipse(c.x, c.y + cell * 0.30, cell * 0.34, cell * 0.12, 0, 0, Math.PI * 2);
  ctx.fill();
  // Hooded warden body.
  ctx.fillStyle = alerted ? '#5e1220' : '#23233d';
  ctx.beginPath();
  ctx.moveTo(c.x, c.y - cell * 0.44);
  ctx.quadraticCurveTo(c.x + cell * 0.38, c.y - cell * 0.10, c.x + cell * 0.30, c.y + cell * 0.38);
  ctx.lineTo(c.x - cell * 0.30, c.y + cell * 0.38);
  ctx.quadraticCurveTo(c.x - cell * 0.38, c.y - cell * 0.10, c.x, c.y - cell * 0.44);
  ctx.fill();
  ctx.strokeStyle = alerted ? '#ff4455' : '#6a6ad0';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Eyes in the dark.
  const blink = Math.sin(now * 1.7 + warden.cx) > 0.96 ? 0.2 : 1;
  ctx.fillStyle = '#ff3344';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(c.x + side * cell * 0.13, c.y - cell * 0.14, cell * 0.055, cell * 0.075 * blink, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  labelTag(ctx, c.x, c.y - cell * 0.66, 'WARDEN', '#ffffff', alerted ? '#c81e2e' : '#34345e');
}

function drawLanternKeeper(ctx, state, layout, now) {
  const { cell } = layout;
  const keeper = state.keeper;
  let bumpX = 0;
  let bumpY = 0;
  if (state.bumpDir && now < state.bumpUntil) {
    const t = 1 - (state.bumpUntil - now) / 0.16;
    const push = Math.sin(t * Math.PI) * cell * 0.14;
    bumpX = state.bumpDir.dx * push;
    bumpY = state.bumpDir.dy * push;
  }
  const c = cellCenter(layout, keeper.cx, keeper.cy);
  c.x += bumpX;
  c.y += bumpY;
  const breathe = 1 + 0.06 * Math.sin(now * 2.6);
  const flare = now < state.flareUntil;
  // Cyan lantern glow.
  const glowRadius = cell * (flare ? 3.4 : 1.9) * breathe;
  const gradient = ctx.createRadialGradient(c.x, c.y, cell * 0.1, c.x, c.y, glowRadius);
  gradient.addColorStop(0, 'rgba(120, 255, 240, 0.55)');
  gradient.addColorStop(0.55, 'rgba(25, 227, 210, 0.20)');
  gradient.addColorStop(1, 'rgba(25, 227, 210, 0)');
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(c.x, c.y, glowRadius, 0, Math.PI * 2);
  ctx.fill();
  // Keeper: teal hood, pale face, lantern held ahead.
  const invulnerable = now < state.invulnerableUntil;
  ctx.globalAlpha = invulnerable && Math.floor(now * 8) % 2 === 0 ? 0.45 : 1;
  ctx.fillStyle = 'rgba(6, 40, 44, 0.35)';
  ctx.beginPath();
  ctx.ellipse(c.x, c.y + cell * 0.32, cell * 0.32, cell * 0.11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0e7d86';
  ctx.beginPath();
  ctx.moveTo(c.x, c.y - cell * 0.46);
  ctx.quadraticCurveTo(c.x + cell * 0.36, c.y - cell * 0.08, c.x + cell * 0.28, c.y + cell * 0.38);
  ctx.lineTo(c.x - cell * 0.28, c.y + cell * 0.38);
  ctx.quadraticCurveTo(c.x - cell * 0.36, c.y - cell * 0.08, c.x, c.y - cell * 0.46);
  ctx.fill();
  ctx.strokeStyle = '#19e3d2';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = '#ffe3c2';
  ctx.beginPath();
  ctx.arc(c.x, c.y - cell * 0.16, cell * 0.17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#17323a';
  ctx.beginPath();
  ctx.arc(c.x - cell * 0.06, c.y - cell * 0.17, cell * 0.028, 0, Math.PI * 2);
  ctx.arc(c.x + cell * 0.06, c.y - cell * 0.17, cell * 0.028, 0, Math.PI * 2);
  ctx.fill();
  const facingOffset = {
    east: [cell * 0.34, cell * 0.08], west: [-cell * 0.34, cell * 0.08],
    north: [cell * 0.20, -cell * 0.30], south: [cell * 0.20, cell * 0.30],
  }[keeper.facing] || [cell * 0.34, cell * 0.08];
  const lantern = { x: c.x + facingOffset[0], y: c.y + facingOffset[1] };
  ctx.fillStyle = '#8a5f00';
  ctx.fillRect(lantern.x - cell * 0.10, lantern.y - cell * 0.14, cell * 0.20, cell * 0.28);
  ctx.fillStyle = '#bffff4';
  ctx.fillRect(lantern.x - cell * 0.065, lantern.y - cell * 0.09, cell * 0.13, cell * 0.18);
  ctx.globalAlpha = 1;
  labelTag(ctx, c.x, c.y - cell * 0.72, 'YOU', '#04323a', '#19e3d2');
}

function drawParticles(ctx, state, layout, now) {
  for (const particle of state.particles) {
    const age = now - particle.born;
    if (age < 0 || age > particle.life) continue;
    const t = age / particle.life;
    const c = cellCenter(layout, particle.x + particle.vx * age, particle.y + particle.vy * age - t * 0.7);
    ctx.globalAlpha = 1 - t;
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.arc(c.x, c.y, Math.max(1.5, layout.cell * 0.07 * (1 - t * 0.5)), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function burstParticles(state, x, y, color, count) {
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + Math.random() * 0.5;
    const speed = 0.8 + Math.random() * 1.6;
    state.particles.push({
      x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      born: state.run.clock, life: 0.7 + Math.random() * 0.5, color,
    });
  }
  if (state.particles.length > 160) state.particles.splice(0, state.particles.length - 160);
}

// A small gold arrow by the keeper always points at the exit gate, so the
// way out is worth finding and findable even before it is explored.
function drawExitBeacon(ctx, state, layout, now) {
  const keeper = cellCenter(layout, state.keeper.cx, state.keeper.cy);
  const exit = cellCenter(layout, state.exit.x, state.exit.y);
  const angle = Math.atan2(exit.y - keeper.y, exit.x - keeper.x);
  const orbit = layout.cell * 0.78;
  const tip = { x: keeper.x + Math.cos(angle) * orbit, y: keeper.y + Math.sin(angle) * orbit };
  ctx.save();
  ctx.translate(tip.x, tip.y);
  ctx.rotate(angle);
  ctx.fillStyle = '#ffd34d';
  ctx.strokeStyle = '#8a5f00';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(11, 0);
  ctx.lineTo(-7, -7);
  ctx.lineTo(-3, 0);
  ctx.lineTo(-7, 7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  // Pulsing ring on the gate itself.
  ctx.strokeStyle = 'rgba(255, 211, 77, ' + (0.55 + 0.35 * Math.sin(now * 4)).toFixed(3) + ')';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(exit.x, exit.y, layout.cell * (0.58 + 0.06 * Math.sin(now * 4)), 0, Math.PI * 2);
  ctx.stroke();
}

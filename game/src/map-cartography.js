// Map cartography: the keeper's chart. It starts blank and fills cell by
// cell as corridors are explored, with the keeper, found seals, chalk marks
// and the gold exit beacon inked in. M opens it full-screen with a legend.

import { DIRECTIONS, hasWallBetween, cellKey } from './maze-generation.js';
import { exploredPercent } from './archive-state.js';
import { PANEL_RECT, MAP_RECT } from './lantern-rendering.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawArchiveMapPanel(ctx, state, now) {
  const palette = state.design.palette;
  ctx.fillStyle = palette.panel;
  roundRect(ctx, PANEL_RECT.x, PANEL_RECT.y, PANEL_RECT.w, PANEL_RECT.h, 16);
  ctx.fill();
  ctx.strokeStyle = palette.wallEdge;
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 30px Georgia, serif';
  ctx.fillText('MAP', MAP_RECT.x, PANEL_RECT.y + 42);
  ctx.fillStyle = palette.accent;
  ctx.font = 'bold 30px Verdana, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(exploredPercent(state) + '%', MAP_RECT.x + MAP_RECT.w, PANEL_RECT.y + 42);
  ctx.fillStyle = '#cfe8e2';
  ctx.font = '15px Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('fills as you explore  ·  M = full map', MAP_RECT.x, PANEL_RECT.y + 66);

  drawExploredChart(ctx, state, MAP_RECT, now);
  drawMapLegend(ctx, state, MAP_RECT.x, MAP_RECT.y + MAP_RECT.h + 34);
}

export function drawExploredChart(ctx, state, rect, now) {
  const palette = state.design.palette;
  const { cols, rows } = state.maze;
  const cell = Math.min(rect.w / cols, rect.h / rows);
  const w = cell * cols;
  const h = cell * rows;
  const ox = rect.x + (rect.w - w) / 2;
  const oy = rect.y + (rect.h - h) / 2;

  ctx.fillStyle = '#07161c';
  roundRect(ctx, rect.x - 6, rect.y - 6, rect.w + 12, rect.h + 12, 12);
  ctx.fill();
  ctx.strokeStyle = palette.wallEdge;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Parchment only where the keeper has actually been.
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (!state.explored.has(cellKey(x, y))) continue;
      ctx.fillStyle = '#e8d9ae';
      ctx.fillRect(ox + x * cell, oy + y * cell, cell + 0.5, cell + 0.5);
    }
  }
  // Ink the walls of explored cells.
  ctx.strokeStyle = '#14505c';
  ctx.lineWidth = Math.max(1.6, cell * 0.20);
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (!state.explored.has(cellKey(x, y))) continue;
      const px = ox + x * cell;
      const py = oy + y * cell;
      for (const dir of DIRECTIONS) {
        if (!hasWallBetween(state.maze, x, y, dir)) continue;
        if (dir.name === 'north') { ctx.moveTo(px, py); ctx.lineTo(px + cell, py); }
        if (dir.name === 'south') { ctx.moveTo(px, py + cell); ctx.lineTo(px + cell, py + cell); }
        if (dir.name === 'west') { ctx.moveTo(px, py); ctx.lineTo(px, py + cell); }
        if (dir.name === 'east') { ctx.moveTo(px + cell, py); ctx.lineTo(px + cell, py + cell); }
      }
    }
  }
  ctx.stroke();

  const centre = (cx, cy) => ({ x: ox + (cx + 0.5) * cell, y: oy + (cy + 0.5) * cell });

  // Chalk marks.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(2, cell * 0.16);
  for (const key of state.chalkMarks) {
    const [x, y] = key.split(',').map(Number);
    const c = centre(x, y);
    const r = cell * 0.30;
    ctx.beginPath();
    ctx.moveTo(c.x - r, c.y - r);
    ctx.lineTo(c.x + r, c.y + r);
    ctx.moveTo(c.x + r, c.y - r);
    ctx.lineTo(c.x - r, c.y + r);
    ctx.stroke();
  }
  // Found seals.
  for (const seal of state.seals) {
    if (seal.taken || !state.explored.has(cellKey(seal.x, seal.y))) continue;
    const c = centre(seal.x, seal.y);
    ctx.fillStyle = '#e0262e';
    ctx.beginPath();
    ctx.arc(c.x, c.y, Math.max(4, cell * 0.34), 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffd34d';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  if (state.brassKey && !state.brassKey.taken &&
      state.explored.has(cellKey(state.brassKey.x, state.brassKey.y))) {
    const c = centre(state.brassKey.x, state.brassKey.y);
    ctx.fillStyle = '#ffd34d';
    ctx.beginPath();
    ctx.arc(c.x, c.y, Math.max(4, cell * 0.30), 0, Math.PI * 2);
    ctx.fill();
  }
  // Exit beacon: always inked, gold and pulsing.
  const exit = centre(state.exit.x, state.exit.y);
  ctx.fillStyle = '#ffd34d';
  ctx.strokeStyle = '#8a5f00';
  ctx.lineWidth = 2;
  const gateR = Math.max(6, cell * 0.46);
  ctx.fillRect(exit.x - gateR / 1.4, exit.y - gateR / 1.4, gateR * 1.43, gateR * 1.43);
  ctx.strokeRect(exit.x - gateR / 1.4, exit.y - gateR / 1.4, gateR * 1.43, gateR * 1.43);
  ctx.strokeStyle = 'rgba(255, 211, 77, ' + (0.6 + 0.4 * Math.sin(now * 4)).toFixed(3) + ')';
  ctx.beginPath();
  ctx.arc(exit.x, exit.y, gateR * (1.25 + 0.15 * Math.sin(now * 4)), 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#4d3400';
  ctx.font = 'bold ' + Math.max(10, Math.round(cell * 0.62)) + 'px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('E', exit.x, exit.y + 1);
  // Wardens the keeper has seen nearby.
  for (const warden of state.wardens) {
    if (!state.explored.has(cellKey(warden.x, warden.y))) continue;
    const c = centre(warden.cx, warden.cy);
    ctx.fillStyle = '#ff3344';
    ctx.beginPath();
    ctx.arc(c.x, c.y, Math.max(3.5, cell * 0.28), 0, Math.PI * 2);
    ctx.fill();
  }
  // The keeper.
  const keeper = centre(state.keeper.cx, state.keeper.cy);
  ctx.fillStyle = '#19e3d2';
  ctx.strokeStyle = '#04323a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(keeper.x, keeper.y, Math.max(5, cell * 0.40), 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(keeper.x, keeper.y, Math.max(2, cell * 0.16), 0, Math.PI * 2);
  ctx.fill();
}

function legendDot(ctx, x, y, color, label) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y - 5, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8f4f0';
  ctx.font = 'bold 16px Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 14, y);
}

export function drawMapLegend(ctx, state, x, y) {
  legendDot(ctx, x + 8, y, '#19e3d2', 'You');
  legendDot(ctx, x + 92, y, '#ffd34d', 'Exit gate');
  legendDot(ctx, x + 222, y, '#e0262e', 'Seal');
  legendDot(ctx, x + 8, y + 30, '#ff3344', 'Warden');
  legendDot(ctx, x + 92, y + 30, '#ffffff', 'Chalk mark');
  legendDot(ctx, x + 222, y + 30, '#e8d9ae', 'Explored');
}

export function drawFullScreenMap(ctx, state, now) {
  ctx.fillStyle = 'rgba(4, 18, 24, 0.94)';
  ctx.fillRect(0, 0, 1280, 800);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 44px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('Floor ' + state.floorNumber + ' — ' + state.design.name, 640, 66);
  ctx.fillStyle = state.design.palette.accent;
  ctx.font = 'bold 26px Verdana, sans-serif';
  ctx.fillText('Map ' + exploredPercent(state) + '% explored · seals ' +
    state.sealsHeld + '/' + state.seals.length +
    (state.exitUnlocked ? ' · EXIT OPEN' : ' · exit sealed'), 640, 104);
  drawExploredChart(ctx, state, { x: 240, y: 122, w: 800, h: 520 }, now);
  drawMapLegend(ctx, state, 430, 692);
  ctx.fillStyle = '#cfe8e2';
  ctx.font = '18px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Press M or click to return to the maze', 640, 768);
}

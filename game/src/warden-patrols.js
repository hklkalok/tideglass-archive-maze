// Tide wardens: they patrol the flooded corridors on the deeper floors.
// A touch costs tide time and sends the keeper back to the entrance (seals
// kept), so a wrong turn into a patrol genuinely hurts.

import { findCorridorPath, corridorDistances, cellKey } from './maze-generation.js';
import { makeSeededRng } from './seeded-random.js';

export const WARDEN_TIDE_PENALTY = 15;

export function spawnTideWardens(state) {
  const count = state.design.wardens;
  state.wardens = [];
  if (count === 0) return state.wardens;
  const rng = makeSeededRng(state.run.seed * 31 + state.floorNumber * 101);
  const dist = corridorDistances(state.maze, state.entrance, state.gate, false);
  const farCells = [];
  for (let y = 0; y < state.maze.rows; y++) {
    for (let x = 0; x < state.maze.cols; x++) {
      const d = dist.get(cellKey(x, y)) || 0;
      if (d >= 12) farCells.push({ x, y, d });
    }
  }
  farCells.sort((a, b) => b.d - a.d);
  for (let i = 0; i < count && farCells.length > 0; i++) {
    const pick = farCells[Math.floor(rng() * Math.min(30, farCells.length))];
    state.wardens.push({
      x: pick.x, y: pick.y, cx: pick.x, cy: pick.y,
      target: null, path: [], rngState: Math.floor(rng() * 1e9),
      speed: state.design.wardenSpeed * (0.92 + i * 0.07),
    });
  }
  return state.wardens;
}

function wardenRandom(warden) {
  warden.rngState ^= warden.rngState << 13;
  warden.rngState ^= warden.rngState >>> 17;
  warden.rngState ^= warden.rngState << 5;
  warden.rngState >>>= 0;
  return warden.rngState / 4294967296;
}

function choosePatrolDestination(state, warden) {
  const alerted = state.run.clock < state.alertUntil;
  if (alerted) {
    return { x: state.keeper.x, y: state.keeper.y };
  }
  // Patrol near the seals and exit half the time: guarding what matters.
  if (wardenRandom(warden) < 0.5) {
    const guards = state.seals.filter((s) => !s.taken).concat([state.exit]);
    const spot = guards[Math.floor(wardenRandom(warden) * guards.length)];
    return {
      x: Math.min(state.maze.cols - 1, Math.max(0, spot.x + Math.floor(wardenRandom(warden) * 5) - 2)),
      y: Math.min(state.maze.rows - 1, Math.max(0, spot.y + Math.floor(wardenRandom(warden) * 5) - 2)),
    };
  }
  return {
    x: Math.floor(wardenRandom(warden) * state.maze.cols),
    y: Math.floor(wardenRandom(warden) * state.maze.rows),
  };
}

export function updateWardenPatrols(state, dt) {
  const alerted = state.run.clock < state.alertUntil;
  for (const warden of state.wardens) {
    if (!warden.target && warden.path.length === 0) {
      const goal = choosePatrolDestination(state, warden);
      const path = findCorridorPath(
        state.maze, { x: warden.x, y: warden.y }, goal, state.gate, state.gateOpen);
      warden.path = path || [];
    }
    if (!warden.target && warden.path.length > 0) {
      warden.target = warden.path.shift();
    }
    if (!warden.target) continue;
    const speed = warden.speed * (alerted ? 1.45 : 1);
    const dx = warden.target.x - warden.cx;
    const dy = warden.target.y - warden.cy;
    const distance = Math.hypot(dx, dy);
    const stride = speed * dt;
    if (distance <= stride) {
      warden.cx = warden.target.x;
      warden.cy = warden.target.y;
      warden.x = warden.target.x;
      warden.y = warden.target.y;
      warden.target = null;
      if (alerted) warden.path = []; // re-aim at the keeper every cell
    } else {
      warden.cx += (dx / distance) * stride;
      warden.cy += (dy / distance) * stride;
    }
  }
}

export function wardenTouchingKeeper(state) {
  if (state.run.clock < state.invulnerableUntil) return null;
  for (const warden of state.wardens) {
    if (Math.hypot(warden.cx - state.keeper.cx, warden.cy - state.keeper.cy) < 0.45) {
      return warden;
    }
  }
  return null;
}

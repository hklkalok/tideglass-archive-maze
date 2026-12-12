// Keeper movement: smooth gliding between cells, instant answers to keys,
// click-to-walk pathfinding over explored corridors, and a soft bump when a
// wall says no.

import { canStep, findCorridorPath, DIRECTIONS, cellKey } from './maze-generation.js';
import { revealAroundKeeper } from './archive-state.js';

export const KEEPER_WALK_SPEED = 5.6; // cells per second
export const KEEPER_SPRINT_SPEED = 8.6;

export function directionByName(name) {
  return DIRECTIONS.find((d) => d.name === name);
}

// Try to start gliding one cell. Returns 'moved', 'bumped' or 'busy'.
export function tryStepKeeper(state, dirName, now) {
  const keeper = state.keeper;
  if (keeper.target) return 'busy';
  const dir = directionByName(dirName);
  keeper.facing = dirName;
  if (!canStep(state.maze, keeper.x, keeper.y, dir, state.gate, state.gateOpen)) {
    state.bumpDir = dir;
    state.bumpUntil = now + 0.16;
    state.shake = Math.max(state.shake, 0.12);
    return 'bumped';
  }
  keeper.target = { x: keeper.x + dir.dx, y: keeper.y + dir.dy };
  keeper.moving = true;
  return 'moved';
}

// Click-to-walk: only explored corridors, so the map you have drawn is the
// route you can trust the keeper to follow.
export function queueWalkToExploredCell(state, goal) {
  if (!state.explored.has(cellKey(goal.x, goal.y))) return null;
  const start = state.keeper.target || { x: state.keeper.x, y: state.keeper.y };
  const path = findCorridorPath(state.maze, start, goal, state.gate, state.gateOpen);
  if (!path || path.length === 0) return null;
  state.keeper.queue = path;
  state.walkTarget = goal;
  return path;
}

export function cancelQueuedWalk(state) {
  state.keeper.queue = [];
  state.walkTarget = null;
}

// Advance the glide. onArrive(state) fires each time a new cell is entered:
// that is where steps, seals, pickups and the exit are settled.
export function updateKeeperGlide(state, dt, sprinting, onArrive) {
  const keeper = state.keeper;
  if (!keeper.target && keeper.queue.length > 0) {
    const next = keeper.queue.shift();
    const dx = next.x - keeper.x;
    const dy = next.y - keeper.y;
    if (Math.abs(dx) + Math.abs(dy) === 1) {
      keeper.target = next;
      keeper.facing = dx === 1 ? 'east' : dx === -1 ? 'west' : dy === 1 ? 'south' : 'north';
      keeper.moving = true;
    } else {
      cancelQueuedWalk(state);
    }
  }
  if (!keeper.target) {
    keeper.moving = false;
    return;
  }
  const speed = sprinting ? KEEPER_SPRINT_SPEED : KEEPER_WALK_SPEED;
  const dx = keeper.target.x - keeper.cx;
  const dy = keeper.target.y - keeper.cy;
  const distance = Math.hypot(dx, dy);
  const stride = speed * dt;
  if (distance <= stride) {
    keeper.cx = keeper.target.x;
    keeper.cy = keeper.target.y;
    keeper.x = keeper.target.x;
    keeper.y = keeper.target.y;
    keeper.target = null;
    state.steps += 1;
    revealAroundKeeper(state, state.design.lanternRadius);
    state.ripples.push({ x: keeper.x, y: keeper.y, born: state.run.clock });
    if (state.ripples.length > 14) state.ripples.shift();
    onArrive(state);
  } else {
    keeper.cx += (dx / distance) * stride;
    keeper.cy += (dy / distance) * stride;
  }
}

export function sendKeeperBackToEntrance(state) {
  const keeper = state.keeper;
  keeper.x = state.entrance.x;
  keeper.y = state.entrance.y;
  keeper.cx = state.entrance.x;
  keeper.cy = state.entrance.y;
  keeper.target = null;
  keeper.moving = false;
  cancelQueuedWalk(state);
  revealAroundKeeper(state, state.design.lanternRadius);
}

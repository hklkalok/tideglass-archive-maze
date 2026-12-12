// Run state for the archive: building a floor, placing seals and pickups,
// the tide clock, scoring and ranks, and best times kept between visits.

import { makeSeededRng, rngShuffle } from './seeded-random.js';
import {
  generateFloodedMaze, corridorDistances, deadEndCells, chooseShortcutGate, cellKey,
} from './maze-generation.js';
import { floorDesign, TOTAL_FLOORS } from './floor-designs.js';

export function createArchiveRun(seed) {
  return {
    seed,
    screen: 'title',
    floorNumber: 1,
    totalScore: 0,
    totalSteps: 0,
    totalTime: 0,
    mapOverlay: false,
    message: '',
    messageUntil: 0,
    clock: 0,
  };
}

export function startArchiveFloor(run, floorNumber) {
  const design = floorDesign(floorNumber);
  const rng = makeSeededRng(run.seed * 1000 + floorNumber * 77);
  const maze = generateFloodedMaze(design.cols, design.rows, rng, design.loopChance);
  const entrance = { x: 0, y: design.rows - 1 };
  const gate = design.shortcutKey ? chooseShortcutGate(maze, rng) : null;
  const dist = corridorDistances(maze, entrance, gate, false);

  const exit = farthestCell(maze, dist, entrance);
  const taken = new Set([cellKey(entrance.x, entrance.y), cellKey(exit.x, exit.y)]);
  const seals = placeSeals(maze, dist, design.seals, taken, rng, gate);
  const falseSeals = placeFalseSeals(maze, dist, design.falseSeals, taken, rng, gate);
  const brassKey = gate ? placeBrassKey(maze, dist, taken, rng) : null;
  const pickups = placeDeadEndPickups(maze, taken, rng, gate);

  const state = {
    run,
    design,
    maze,
    floorNumber,
    entrance,
    exit,
    seals,
    falseSeals,
    brassKey,
    gate,
    gateOpen: false,
    exitUnlocked: false,
    pickups,
    explored: new Set(),
    chalkMarks: new Set(),
    chalkLeft: 6,
    oilLeft: 2,
    sealsHeld: 0,
    steps: 0,
    elapsed: 0,
    tideLeft: design.tideSeconds,
    stamina: 1,
    flareUntil: -1,
    invulnerableUntil: -1,
    alertUntil: -1,
    shake: 0,
    bumpDir: null,
    bumpUntil: -1,
    particles: [],
    ripples: [],
    keeper: {
      x: entrance.x, y: entrance.y,
      cx: entrance.x, cy: entrance.y,
      target: null, queue: [], facing: 'east', moving: false,
    },
    wardens: [],
    finished: null,
  };
  revealAroundKeeper(state, design.lanternRadius);
  return state;
}

function farthestCell(maze, dist, entrance) {
  let best = entrance;
  let bestDist = -1;
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const d = dist.get(cellKey(x, y)) || 0;
      const cornerBonus = (x === maze.cols - 1 ? 2 : 0) + (y === 0 ? 2 : 0);
      if (d + cornerBonus > bestDist) {
        bestDist = d + cornerBonus;
        best = { x, y };
      }
    }
  }
  return best;
}

// Seals hide in far dead ends first, then far cells, spread apart so the
// route to the gate crosses the whole floor.
function placeSeals(maze, dist, count, taken, rng, gate) {
  const ends = rngShuffle(rng, deadEndCells(maze, gate, false))
    .filter((c) => !taken.has(cellKey(c.x, c.y)))
    .sort((a, b) => (dist.get(cellKey(b.x, b.y)) || 0) - (dist.get(cellKey(a.x, a.y)) || 0));
  const far = [];
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if (!taken.has(cellKey(x, y))) far.push({ x, y, d: dist.get(cellKey(x, y)) || 0 });
    }
  }
  far.sort((a, b) => b.d - a.d);
  const pool = [...ends, ...far.slice(0, 40)];
  const seals = [];
  for (const cell of pool) {
    if (seals.length >= count) break;
    if (taken.has(cellKey(cell.x, cell.y))) continue;
    if (seals.some((s) => Math.abs(s.x - cell.x) + Math.abs(s.y - cell.y) < 5)) continue;
    seals.push({ x: cell.x, y: cell.y, taken: false });
    taken.add(cellKey(cell.x, cell.y));
  }
  return seals;
}

function placeFalseSeals(maze, dist, count, taken, rng, gate) {
  const ends = rngShuffle(rng, deadEndCells(maze, gate, false))
    .filter((c) => !taken.has(cellKey(c.x, c.y)) && (dist.get(cellKey(c.x, c.y)) || 0) > 8);
  const result = [];
  for (const cell of ends) {
    if (result.length >= count) break;
    result.push({ x: cell.x, y: cell.y, taken: false });
    taken.add(cellKey(cell.x, cell.y));
  }
  return result;
}

function placeBrassKey(maze, dist, taken, rng) {
  const spots = [];
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const d = dist.get(cellKey(x, y)) || 0;
      if (!taken.has(cellKey(x, y)) && d > 6) spots.push({ x, y, d });
    }
  }
  spots.sort((a, b) => b.d - a.d);
  const pick = spots[Math.floor(rng() * Math.min(12, spots.length))] || spots[0];
  if (!pick) return null;
  taken.add(cellKey(pick.x, pick.y));
  return { x: pick.x, y: pick.y, taken: false };
}

// Dead ends pay the curious: oil for the flare, chalk for marking the way.
function placeDeadEndPickups(maze, taken, rng, gate) {
  const ends = rngShuffle(rng, deadEndCells(maze, gate, false))
    .filter((c) => !taken.has(cellKey(c.x, c.y)));
  const kinds = ['oil', 'chalk', 'oil', 'chalk', 'chalk'];
  const pickups = [];
  for (const cell of ends) {
    if (pickups.length >= kinds.length) break;
    pickups.push({ x: cell.x, y: cell.y, kind: kinds[pickups.length], taken: false });
    taken.add(cellKey(cell.x, cell.y));
  }
  return pickups;
}

export function revealAroundKeeper(state, radius) {
  const { keeper, maze } = state;
  const r = Math.ceil(radius);
  for (let y = keeper.y - r; y <= keeper.y + r; y++) {
    for (let x = keeper.x - r; x <= keeper.x + r; x++) {
      if (x < 0 || y < 0 || x >= maze.cols || y >= maze.rows) continue;
      if (Math.hypot(x - keeper.x, y - keeper.y) <= radius + 0.4) {
        state.explored.add(cellKey(x, y));
      }
    }
  }
}

export function exploredPercent(state) {
  return Math.round((state.explored.size / (state.maze.cols * state.maze.rows)) * 100);
}

export function formatClock(seconds) {
  const whole = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(whole / 60);
  const secs = whole % 60;
  return mins + ':' + String(secs).padStart(2, '0');
}

export function scoreFinishedFloor(state) {
  const timeBonus = Math.round(state.tideLeft) * 10;
  const sealBonus = state.sealsHeld * 150;
  const stepCost = state.steps * 2;
  const slowCost = Math.round(state.elapsed) * 3;
  return Math.max(100, 1000 + timeBonus + sealBonus - stepCost - slowCost);
}

export function rankForScore(score, floorNumber) {
  const par = 1000 + floorNumber * 350;
  if (score >= par + 650) return 'S';
  if (score >= par + 200) return 'A';
  if (score >= par - 250) return 'B';
  return 'C';
}

export function loadBestTimes() {
  try {
    return JSON.parse(localStorage.getItem('tideglass-best-times') || '{}');
  } catch {
    return {};
  }
}

export function recordBestTime(floorNumber, seconds) {
  const best = loadBestTimes();
  const key = 'floor' + floorNumber;
  if (!best[key] || seconds < best[key]) {
    best[key] = Math.round(seconds);
    try {
      localStorage.setItem('tideglass-best-times', JSON.stringify(best));
    } catch { /* private mode: best times simply do not persist */ }
  }
  return best[key];
}

export { TOTAL_FLOORS };

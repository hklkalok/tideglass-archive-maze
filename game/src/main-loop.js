// Main loop: wiring the archive together — input (keyboard and mouse), the
// tide clock, seal and pickup settlement, warden consequences, screens, and
// deterministic staging for screenshots via seed/state URL parameters.

import {
  createArchiveRun, startArchiveFloor, revealAroundKeeper,
  scoreFinishedFloor, rankForScore, recordBestTime, TOTAL_FLOORS,
} from './archive-state.js';
import {
  tryStepKeeper, queueWalkToExploredCell, cancelQueuedWalk,
  updateKeeperGlide, sendKeeperBackToEntrance,
} from './keeper-movement.js';
import {
  spawnTideWardens, updateWardenPatrols, wardenTouchingKeeper, WARDEN_TIDE_PENALTY,
} from './warden-patrols.js';
import { drawFloodedMaze, cellAtPoint, burstParticles } from './lantern-rendering.js';
import { drawArchiveMapPanel, drawFullScreenMap } from './map-cartography.js';
import {
  drawTimedCountedHud, drawKeeperSuppliesAndButtons, drawKeeperMessage,
  drawTitleScreen, drawFloorCompleteScreen, drawTideOutScreen, drawPauseOverlay,
  KEEPER_BUTTONS,
} from './hud-and-screens.js';
import { createArchiveSoundBank } from './synthesized-sound.js';
import { findCorridorPath, cellKey } from './maze-generation.js';

const canvas = document.getElementById('tideglass-canvas');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const seed = Number.parseInt(params.get('seed') || '', 10) ||
  Math.floor(Math.random() * 900000 + 100000);
const run = createArchiveRun(seed);
const sound = createArchiveSoundBank();
let state = loadFloor(Number.parseInt(params.get('floor') || '1', 10) || 1);
const heldKeys = new Set();
let lastDirection = null;
let lastFrameTime = performance.now();
let tideAlarmSecond = -1;

function loadFloor(floorNumber) {
  run.floorNumber = Math.min(Math.max(floorNumber, 1), TOTAL_FLOORS);
  const fresh = startArchiveFloor(run, run.floorNumber);
  spawnTideWardens(fresh);
  return fresh;
}

function showMessage(text, seconds) {
  run.message = text;
  run.messageUntil = run.clock + (seconds || 2.6);
}

function startKeeping() {
  sound.unlock();
  if (run.screen === 'title') {
    run.screen = 'playing';
    showMessage('Find ' + state.seals.length + ' seals, then the gold gate', 3);
  } else if (run.screen === 'complete') {
    if (state.finished && state.finished.gameComplete) {
      run.totalScore = 0;
      state = loadFloor(1);
    } else {
      state = loadFloor(run.floorNumber + 1);
    }
    run.screen = 'playing';
    showMessage('Floor ' + run.floorNumber + ' — ' + state.design.name, 3);
  } else if (run.screen === 'tideout') {
    state = loadFloor(run.floorNumber);
    run.screen = 'playing';
    showMessage('The tide ebbs. Try again, keeper', 2.6);
  }
}

function restartFloor() {
  state = loadFloor(run.floorNumber);
  run.screen = 'playing';
  run.mapOverlay = false;
  showMessage('Floor ' + run.floorNumber + ' reset', 1.8);
}

function useLanternFlare() {
  if (run.screen !== 'playing') return;
  if (state.oilLeft <= 0) {
    showMessage('No lantern oil left — search dead ends', 2.2);
    sound.play('bump');
    return;
  }
  state.oilLeft -= 1;
  state.flareUntil = run.clock + 2.6;
  revealAroundKeeper(state, state.design.lanternRadius * 2.1);
  burstParticles(state, state.keeper.x, state.keeper.y, '#bffff4', 22);
  sound.play('flareWhoosh');
  showMessage('Lantern flare — the stacks light up', 1.8);
}

function dropChalkMark(cell) {
  const key = cellKey(cell.x, cell.y);
  if (state.chalkMarks.has(key)) {
    state.chalkMarks.delete(key);
    showMessage('Chalk mark rubbed out', 1.4);
    return;
  }
  if (state.chalkLeft <= 0) {
    showMessage('Out of chalk — search dead ends', 2);
    sound.play('bump');
    return;
  }
  state.chalkLeft -= 1;
  state.chalkMarks.add(key);
  sound.play('chalkMark');
  showMessage('Chalk mark dropped (' + state.chalkLeft + ' left)', 1.4);
}

// Settled every time the keeper enters a new cell.
function settleKeeperArrival() {
  const { keeper } = state;
  if (state.steps % 2 === 0) sound.play('footstep');
  for (const seal of state.seals) {
    if (!seal.taken && seal.x === keeper.x && seal.y === keeper.y) {
      seal.taken = true;
      state.sealsHeld += 1;
      burstParticles(state, seal.x, seal.y, '#ff5560', 26);
      burstParticles(state, seal.x, seal.y, '#ffd34d', 14);
      if (state.sealsHeld >= state.seals.length) {
        state.exitUnlocked = true;
        sound.play('gateUnlock');
        burstParticles(state, state.exit.x, state.exit.y, '#ffd34d', 36);
        showMessage('All seals held — EXIT OPEN! Follow the gold arrow', 3.4);
      } else {
        sound.play('sealChime');
        showMessage('Seal ' + state.sealsHeld + '/' + state.seals.length +
          ' — ' + (state.seals.length - state.sealsHeld) + ' to go', 2.4);
      }
    }
  }
  for (const seal of state.falseSeals) {
    if (!seal.taken && seal.x === keeper.x && seal.y === keeper.y) {
      seal.taken = true;
      state.alertUntil = run.clock + 9;
      sound.play('falseBell');
      burstParticles(state, seal.x, seal.y, '#c792ff', 24);
      showMessage('A false seal! The bell draws the wardens', 3);
    }
  }
  if (state.brassKey && !state.brassKey.taken &&
      state.brassKey.x === keeper.x && state.brassKey.y === keeper.y) {
    state.brassKey.taken = true;
    state.gateOpen = true;
    sound.play('keyPickup');
    showMessage('Brass key — the shortcut gate swings open', 3);
  }
  for (const pickup of state.pickups) {
    if (pickup.taken || pickup.x !== keeper.x || pickup.y !== keeper.y) continue;
    pickup.taken = true;
    if (pickup.kind === 'oil') {
      state.oilLeft += 1;
      sound.play('oilPickup');
      showMessage('+1 lantern oil (Space to flare)', 2);
    } else {
      state.chalkLeft += 3;
      sound.play('chalkMark');
      showMessage('+3 chalk marks', 2);
    }
    burstParticles(state, pickup.x, pickup.y, '#bffff4', 12);
  }
  if (keeper.x === state.exit.x && keeper.y === state.exit.y) {
    if (state.exitUnlocked) finishFloor();
    else showMessage('Sealed shut — ' + (state.seals.length - state.sealsHeld) +
      ' seal(s) still missing', 2.4);
  }
}

function finishFloor() {
  const score = scoreFinishedFloor(state);
  const gameComplete = run.floorNumber >= TOTAL_FLOORS;
  state.finished = {
    score,
    rank: rankForScore(score, run.floorNumber),
    bestTime: recordBestTime(run.floorNumber, state.elapsed),
    gameComplete,
  };
  run.totalScore += score;
  run.totalSteps += state.steps;
  run.totalTime += state.elapsed;
  run.screen = 'complete';
  sound.play('winArpeggio');
  burstParticles(state, state.exit.x, state.exit.y, '#ffd34d', 44);
}

function wardenCatchesKeeper() {
  state.tideLeft = Math.max(0, state.tideLeft - WARDEN_TIDE_PENALTY);
  state.invulnerableUntil = run.clock + 2.5;
  state.shake = 0.5;
  sound.play('wardenWarning');
  sendKeeperBackToEntrance(state);
  showMessage('A warden caught you! −' + WARDEN_TIDE_PENALTY +
    's tide, back to the entrance (seals kept)', 3.4);
}

const KEY_DIRECTIONS = {
  ArrowUp: 'north', KeyW: 'north',
  ArrowRight: 'east', KeyD: 'east',
  ArrowDown: 'south', KeyS: 'south',
  ArrowLeft: 'west', KeyA: 'west',
};

window.addEventListener('keydown', (event) => {
  if (KEY_DIRECTIONS[event.code] || event.code === 'Space') event.preventDefault();
  sound.unlock();
  if (KEY_DIRECTIONS[event.code]) {
    heldKeys.add(event.code);
    lastDirection = KEY_DIRECTIONS[event.code];
    if (run.screen === 'playing' && !run.mapOverlay) cancelQueuedWalk(state);
  }
  if (event.repeat) return;
  if (event.code === 'Enter') startKeeping();
  else if (event.code === 'Space') useLanternFlare();
  else if (event.code === 'KeyM') {
    if (run.screen === 'playing') run.mapOverlay = !run.mapOverlay;
  } else if (event.code === 'KeyP' || event.code === 'Escape') togglePause();
  else if (event.code === 'KeyR') {
    if (run.screen === 'playing' || run.screen === 'paused' || run.screen === 'tideout') restartFloor();
  } else if (event.code === 'KeyQ') {
    showMessage(sound.toggleMute() ? 'Sound off' : 'Sound on', 1.4);
  }
});

window.addEventListener('keyup', (event) => {
  heldKeys.delete(event.code);
  const stillHeld = [...heldKeys].filter((code) => KEY_DIRECTIONS[code]);
  lastDirection = stillHeld.length ? KEY_DIRECTIONS[stillHeld[stillHeld.length - 1]] : null;
});

function togglePause() {
  if (run.screen === 'playing') run.screen = 'paused';
  else if (run.screen === 'paused') run.screen = 'playing';
}

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (canvas.width / rect.width),
    y: (event.clientY - rect.top) * (canvas.height / rect.height),
  };
}

canvas.addEventListener('contextmenu', (event) => event.preventDefault());

canvas.addEventListener('pointerdown', (event) => {
  sound.unlock();
  const point = canvasPoint(event);
  if (run.screen === 'title' || run.screen === 'complete' || run.screen === 'tideout') {
    startKeeping();
    return;
  }
  if (run.mapOverlay) {
    run.mapOverlay = false;
    return;
  }
  for (const button of KEEPER_BUTTONS) {
    if (point.x >= button.x && point.x <= button.x + button.w &&
        point.y >= button.y && point.y <= button.y + button.h) {
      if (button.id === 'flare') useLanternFlare();
      else if (button.id === 'pause') togglePause();
      else if (button.id === 'map') run.mapOverlay = true;
      else if (button.id === 'restart') restartFloor();
      return;
    }
  }
  if (run.screen !== 'playing') return;
  const cell = cellAtPoint(state, point.x, point.y);
  if (!cell) return;
  if (event.button === 2 || event.shiftKey) {
    dropChalkMark(cell);
    return;
  }
  const path = queueWalkToExploredCell(state, cell);
  if (path) showMessage('Walking the charted route (' + path.length + ' steps)', 1.4);
  else showMessage('Only explored corridors can be clicked — chart it first', 2);
});

function updatePlaying(dt) {
  state.elapsed += dt;
  state.tideLeft -= dt;
  if (state.tideLeft <= 10 && state.tideLeft > 0) {
    const whole = Math.ceil(state.tideLeft);
    if (whole !== tideAlarmSecond) {
      tideAlarmSecond = whole;
      sound.play('tideAlarm');
    }
  }
  if (state.tideLeft <= 0) {
    state.tideLeft = 0;
    run.screen = 'tideout';
    sound.play('tideOut');
    return;
  }
  const sprintWanted = heldKeys.has('ShiftLeft') || heldKeys.has('ShiftRight');
  const sprinting = sprintWanted && state.stamina > 0.02 && state.keeper.moving;
  if (sprinting) state.stamina = Math.max(0, state.stamina - dt * 0.30);
  else state.stamina = Math.min(1, state.stamina + dt * 0.16);

  if (lastDirection && !state.keeper.target && !run.mapOverlay) {
    const result = tryStepKeeper(state, lastDirection, run.clock);
    if (result === 'bumped') sound.play('bump');
  }
  updateKeeperGlide(state, dt, sprinting, settleKeeperArrival);
  updateWardenPatrols(state, dt);
  if (wardenTouchingKeeper(state)) wardenCatchesKeeper();
  state.shake = Math.max(0, state.shake - dt * 1.6);
}

function render() {
  ctx.fillStyle = '#06181d';
  ctx.fillRect(0, 0, 1280, 800);
  drawFloodedMaze(ctx, state, run.clock);
  drawArchiveMapPanel(ctx, state, run.clock);
  drawKeeperSuppliesAndButtons(ctx, state, sound.isMuted());
  drawTimedCountedHud(ctx, state, run.clock);
  drawKeeperMessage(ctx, state, run.clock);
  if (run.mapOverlay && run.screen === 'playing') drawFullScreenMap(ctx, state, run.clock);
  if (run.screen === 'title') drawTitleScreen(ctx, run, run.clock);
  else if (run.screen === 'complete') drawFloorCompleteScreen(ctx, state);
  else if (run.screen === 'tideout') drawTideOutScreen(ctx, state);
  else if (run.screen === 'paused') drawPauseOverlay(ctx, state);
}

function frame(nowMs) {
  const dt = Math.min(0.05, (nowMs - lastFrameTime) / 1000);
  lastFrameTime = nowMs;
  run.clock += dt;
  if (run.screen === 'playing' && !run.mapOverlay) updatePlaying(dt);
  else state.shake = Math.max(0, state.shake - dt * 1.6);
  render();
  requestAnimationFrame(frame);
}

// --- Screenshot staging -------------------------------------------------
// ?shot=cover|deep|map|complete stages a real mid-run moment of the actual
// game (explored chart, seals held, wardens placed) so screenshots are
// honest renders. Normal play never passes a shot parameter.

function exploreAlongRoute(waypoints, radius) {
  let cursor = { x: state.entrance.x, y: state.entrance.y };
  for (const goal of waypoints) {
    const path = findCorridorPath(state.maze, cursor, goal, state.gate, state.gateOpen);
    if (!path) continue;
    for (const cell of path) {
      state.keeper.x = cell.x;
      state.keeper.y = cell.y;
      revealAroundKeeper(state, radius);
    }
    cursor = goal;
  }
  return cursor;
}

function placeKeeperAt(cell) {
  state.keeper.x = cell.x;
  state.keeper.y = cell.y;
  state.keeper.cx = cell.x;
  state.keeper.cy = cell.y;
  state.keeper.target = null;
  state.keeper.queue = [];
  revealAroundKeeper(state, state.design.lanternRadius);
}

function stageShot(name) {
  if (name === 'cover') {
    state = loadFloor(2);
    run.screen = 'playing';
    const firstSeal = state.seals[0];
    const secondSeal = state.seals[1] || state.exit;
    exploreAlongRoute([firstSeal], 1.5);
    firstSeal.taken = true;
    state.sealsHeld = 1;
    const towardSecond = findCorridorPath(state.maze, firstSeal, secondSeal, state.gate, false) || [];
    const midway = towardSecond[Math.floor(towardSecond.length * 0.45)] || firstSeal;
    exploreAlongRoute([midway], 1.5);
    placeKeeperAt(midway);
    state.elapsed = 74;
    state.steps = 86;
    state.tideLeft = 106;
    state.chalkLeft = 5;
    state.chalkMarks.add(cellKey(firstSeal.x, firstSeal.y));
    if (state.wardens[0]) {
      const near = towardSecond[Math.min(towardSecond.length - 1,
        Math.floor(towardSecond.length * 0.45) + 4)] || midway;
      Object.assign(state.wardens[0], { x: near.x, y: near.y, cx: near.x, cy: near.y, target: null, path: [] });
      state.explored.add(cellKey(near.x, near.y));
    }
    showMessage('Seal 1/3 — the gold gate is still chained', 999);
  } else if (name === 'deep') {
    state = loadFloor(4);
    run.screen = 'playing';
    if (state.brassKey) state.brassKey.taken = true;
    state.gateOpen = true;
    exploreAlongRoute(
      [state.seals[0], state.seals[1], state.seals[2], state.exit, state.entrance],
      state.design.lanternRadius + 2.4);
    state.seals[0].taken = true;
    state.seals[1].taken = true;
    state.sealsHeld = 2;
    const route = findCorridorPath(state.maze, state.entrance, state.exit, state.gate, true) || [];
    for (let i = 4; i < route.length; i += 7) {
      state.chalkMarks.add(cellKey(route[i].x, route[i].y));
    }
    state.chalkLeft = 3;
    placeKeeperAt(route[Math.floor(route.length * 0.38)] || state.entrance);
    // Spread the patrols along the charted route for a readable moment.
    state.wardens.forEach((warden, i) => {
      const spot = route[Math.floor(route.length * [0.62, 0.8, 0.18][i % 3])];
      if (spot) Object.assign(warden,
        { x: spot.x, y: spot.y, cx: spot.x, cy: spot.y, target: null, path: [] });
    });
    state.elapsed = 168;
    state.steps = 214;
    state.tideLeft = 72;
    state.oilLeft = 3;
    showMessage('Shortcut open — 2 seals to go', 999);
  } else if (name === 'map') {
    state = loadFloor(3);
    run.screen = 'playing';
    if (state.brassKey) state.brassKey.taken = true;
    state.gateOpen = true;
    exploreAlongRoute([state.seals[0], state.exit], state.design.lanternRadius + 0.9);
    state.seals[0].taken = true;
    state.sealsHeld = 1;
    const route = findCorridorPath(state.maze, state.entrance, state.exit, state.gate, true) || [];
    placeKeeperAt(route[Math.floor(route.length * 0.5)] || state.entrance);
    state.elapsed = 121;
    state.steps = 143;
    state.tideLeft = 89;
    run.mapOverlay = true;
  } else if (name === 'complete') {
    state = loadFloor(2);
    run.screen = 'playing';
    exploreAlongRoute([state.seals[0], state.seals[1], state.seals[2] || state.exit, state.exit],
      state.design.lanternRadius + 1.2);
    for (const seal of state.seals) seal.taken = true;
    state.sealsHeld = state.seals.length;
    state.exitUnlocked = true;
    placeKeeperAt(state.exit);
    state.elapsed = 58;
    state.steps = 78;
    state.tideLeft = 122;
    finishFloor();
  }
}

const shot = params.get('shot');
if (shot) stageShot(shot);

// A small handle for local playtesting in the browser console.
window.__tideglass = {
  get state() { return state; },
  get run() { return run; },
  startKeeping, restartFloor, useLanternFlare, dropChalkMark,
};

requestAnimationFrame(frame);

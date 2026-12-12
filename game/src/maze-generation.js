// Maze generation and route-finding for the flooded stacks.
// Walls are a bitmask per cell: north 1, east 2, south 4, west 8.

export const WALL_NORTH = 1;
export const WALL_EAST = 2;
export const WALL_SOUTH = 4;
export const WALL_WEST = 8;

export const DIRECTIONS = [
  { name: 'north', dx: 0, dy: -1, wall: WALL_NORTH, opposite: WALL_SOUTH },
  { name: 'east', dx: 1, dy: 0, wall: WALL_EAST, opposite: WALL_WEST },
  { name: 'south', dx: 0, dy: 1, wall: WALL_SOUTH, opposite: WALL_NORTH },
  { name: 'west', dx: -1, dy: 0, wall: WALL_WEST, opposite: WALL_EAST },
];

export function cellKey(x, y) {
  return x + ',' + y;
}

export function insideMaze(maze, x, y) {
  return x >= 0 && y >= 0 && x < maze.cols && y < maze.rows;
}

// Recursive-backtracker carve, then braid a few loops so a wrong turn is a
// detour with a way back, not always a dead stop.
export function generateFloodedMaze(cols, rows, rng, loopChance) {
  const walls = new Array(cols * rows).fill(15);
  const visited = new Array(cols * rows).fill(false);
  const stack = [{ x: 0, y: rows - 1 }];
  visited[(rows - 1) * cols] = true;
  while (stack.length > 0) {
    const cell = stack[stack.length - 1];
    const options = DIRECTIONS.filter((d) => {
      const nx = cell.x + d.dx;
      const ny = cell.y + d.dy;
      return nx >= 0 && ny >= 0 && nx < cols && ny < rows && !visited[ny * cols + nx];
    });
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const dir = options[Math.floor(rng() * options.length)];
    const nx = cell.x + dir.dx;
    const ny = cell.y + dir.dy;
    walls[cell.y * cols + cell.x] &= ~dir.wall;
    walls[ny * cols + nx] &= ~dir.opposite;
    visited[ny * cols + nx] = true;
    stack.push({ x: nx, y: ny });
  }
  const maze = { cols, rows, walls };
  braidLoopsIntoMaze(maze, rng, loopChance);
  return maze;
}

export function braidLoopsIntoMaze(maze, rng, loopChance) {
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      for (const dir of [DIRECTIONS[1], DIRECTIONS[2]]) {
        const nx = x + dir.dx;
        const ny = y + dir.dy;
        if (!insideMaze(maze, nx, ny)) continue;
        if ((maze.walls[y * maze.cols + x] & dir.wall) && rng() < loopChance) {
          maze.walls[y * maze.cols + x] &= ~dir.wall;
          maze.walls[ny * maze.cols + nx] &= ~dir.opposite;
        }
      }
    }
  }
}

export function hasWallBetween(maze, x, y, dir) {
  return (maze.walls[y * maze.cols + x] & dir.wall) !== 0;
}

// The shortcut gate is one walled edge that becomes passable once unlocked.
export function isShortcutGateEdge(gate, x, y, nx, ny) {
  if (!gate) return false;
  return (gate.ax === x && gate.ay === y && gate.bx === nx && gate.by === ny) ||
    (gate.bx === x && gate.by === y && gate.ax === nx && gate.ay === ny);
}

export function openNeighbours(maze, x, y, gate, gateOpen) {
  const result = [];
  for (const dir of DIRECTIONS) {
    const nx = x + dir.dx;
    const ny = y + dir.dy;
    if (!insideMaze(maze, nx, ny)) continue;
    if (!hasWallBetween(maze, x, y, dir)) {
      result.push({ x: nx, y: ny, dir });
    } else if (gateOpen && isShortcutGateEdge(gate, x, y, nx, ny)) {
      result.push({ x: nx, y: ny, dir, throughGate: true });
    }
  }
  return result;
}

export function canStep(maze, x, y, dir, gate, gateOpen) {
  const nx = x + dir.dx;
  const ny = y + dir.dy;
  if (!insideMaze(maze, nx, ny)) return false;
  if (!hasWallBetween(maze, x, y, dir)) return true;
  return Boolean(gateOpen && isShortcutGateEdge(gate, x, y, nx, ny));
}

// Breadth-first route across open corridors; returns cells after the start.
export function findCorridorPath(maze, start, goal, gate, gateOpen) {
  if (start.x === goal.x && start.y === goal.y) return [];
  const cameFrom = new Map();
  const queue = [{ x: start.x, y: start.y }];
  cameFrom.set(cellKey(start.x, start.y), null);
  while (queue.length > 0) {
    const cell = queue.shift();
    for (const next of openNeighbours(maze, cell.x, cell.y, gate, gateOpen)) {
      const key = cellKey(next.x, next.y);
      if (cameFrom.has(key)) continue;
      cameFrom.set(key, cell);
      if (next.x === goal.x && next.y === goal.y) {
        const path = [];
        let cursor = next;
        while (cursor && !(cursor.x === start.x && cursor.y === start.y)) {
          path.unshift({ x: cursor.x, y: cursor.y });
          cursor = cameFrom.get(cellKey(cursor.x, cursor.y));
        }
        return path;
      }
      queue.push(next);
    }
  }
  return null;
}

export function corridorDistances(maze, start, gate, gateOpen) {
  const dist = new Map();
  const queue = [{ x: start.x, y: start.y }];
  dist.set(cellKey(start.x, start.y), 0);
  while (queue.length > 0) {
    const cell = queue.shift();
    const d = dist.get(cellKey(cell.x, cell.y));
    for (const next of openNeighbours(maze, cell.x, cell.y, gate, gateOpen)) {
      const key = cellKey(next.x, next.y);
      if (!dist.has(key)) {
        dist.set(key, d + 1);
        queue.push(next);
      }
    }
  }
  return dist;
}

export function deadEndCells(maze, gate, gateOpen) {
  const ends = [];
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if (openNeighbours(maze, x, y, gate, gateOpen).length === 1) ends.push({ x, y });
    }
  }
  return ends;
}

// Pick a walled edge whose two sides are far apart by corridor, so opening
// it is a genuine shortcut worth hunting the key for.
export function chooseShortcutGate(maze, rng) {
  const candidates = [];
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      for (const dir of [DIRECTIONS[1], DIRECTIONS[2]]) {
        const nx = x + dir.dx;
        const ny = y + dir.dy;
        if (!insideMaze(maze, nx, ny)) continue;
        if (!hasWallBetween(maze, x, y, dir)) continue;
        const path = findCorridorPath(maze, { x, y }, { x: nx, y: ny }, null, false);
        if (path && path.length >= 12) {
          candidates.push({ ax: x, ay: y, bx: nx, by: ny, saving: path.length });
        }
      }
    }
  }
  if (candidates.length === 0) return null;
  candidates.sort((a, b) => b.saving - a.saving);
  const top = candidates.slice(0, Math.min(8, candidates.length));
  return top[Math.floor(rng() * top.length)];
}

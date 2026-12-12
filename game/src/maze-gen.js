// maze-gen.js — procedural labyrinths: recursive backtracker, braided loops,
// farthest-cell exit, and lantern shards placed in tempting dead ends.
import { makeRng, shuffleInPlace } from './rng.js';

export const LEVELS = [
  { name: 'Ember Entry', cols: 15, rows: 11, shards: 2, braid: 0.04, gates: 0, theme: 0 },
  { name: 'Moss Galleries', cols: 19, rows: 13, shards: 3, braid: 0.07, gates: 1, theme: 1 },
  { name: 'The Drowned Stair', cols: 23, rows: 15, shards: 3, braid: 0.10, gates: 2, theme: 2 },
  { name: 'Violet Deep', cols: 27, rows: 17, shards: 4, braid: 0.13, gates: 3, theme: 3 },
  { name: 'Heart of the Lantern', cols: 31, rows: 19, shards: 5, braid: 0.16, gates: 4, theme: 4 },
];

export function cellIndex(maze, x, y) { return y * maze.cols + x; }
export function insideMaze(maze, x, y) { return x >= 0 && y >= 0 && x < maze.cols && y < maze.rows; }

// walls per cell: [north, east, south, west] booleans
export function generateMaze(levelIndex, seedText) {
  const spec = LEVELS[Math.min(levelIndex, LEVELS.length - 1)];
  const rng = makeRng(seedText + ':' + levelIndex);
  const { cols, rows } = spec;
  const walls = Array.from({ length: cols * rows }, () => [true, true, true, true]);
  const maze = { cols, rows, walls, spec, levelIndex };
  carveWithBacktracker(maze, rng);
  braidLoops(maze, rng, spec.braid);
  maze.start = { x: 0, y: rows - 1 };
  maze.exit = farthestCell(maze, maze.start);
  maze.shards = placeShardsInDeadEnds(maze, rng, spec.shards);
  maze.gates = placeOneWayGates(maze, rng, spec.gates);
  maze.solutionLength = distanceField(maze, maze.start)[cellIndex(maze, maze.exit.x, maze.exit.y)];
  return maze;
}

function carveWithBacktracker(maze, rng) {
  const seen = new Set([0]);
  const stack = [{ x: 0, y: 0 }];
  const dirs = [[0, -1, 0, 2], [1, 0, 1, 3], [0, 1, 2, 0], [-1, 0, 3, 1]];
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = dirs.filter(([dx, dy]) => {
      const nx = cur.x + dx, ny = cur.y + dy;
      return insideMaze(maze, nx, ny) && !seen.has(cellIndex(maze, nx, ny));
    });
    if (!options.length) { stack.pop(); continue; }
    const [dx, dy, wallHere, wallThere] = options[Math.floor(rng() * options.length)];
    const nx = cur.x + dx, ny = cur.y + dy;
    maze.walls[cellIndex(maze, cur.x, cur.y)][wallHere] = false;
    maze.walls[cellIndex(maze, nx, ny)][wallThere] = false;
    seen.add(cellIndex(maze, nx, ny));
    stack.push({ x: nx, y: ny });
  }
}

// Knocking extra walls makes loops: shorter rescues, but easier to get turned around.
function braidLoops(maze, rng, fraction) {
  const candidates = [];
  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    if (x + 1 < maze.cols && maze.walls[cellIndex(maze, x, y)][1]) candidates.push([x, y, 1]);
    if (y + 1 < maze.rows && maze.walls[cellIndex(maze, x, y)][2]) candidates.push([x, y, 2]);
  }
  shuffleInPlace(rng, candidates);
  const count = Math.floor(candidates.length * fraction);
  for (let i = 0; i < count; i++) {
    const [x, y, dir] = candidates[i];
    maze.walls[cellIndex(maze, x, y)][dir] = false;
    maze.walls[cellIndex(maze, x + (dir === 1 ? 1 : 0), y + (dir === 2 ? 1 : 0))][dir === 1 ? 3 : 0] = false;
  }
}

export function openNeighbours(maze, x, y) {
  const w = maze.walls[cellIndex(maze, x, y)];
  const out = [];
  if (!w[0] && y > 0) out.push({ x, y: y - 1, dir: 0 });
  if (!w[1] && x + 1 < maze.cols) out.push({ x: x + 1, y, dir: 1 });
  if (!w[2] && y + 1 < maze.rows) out.push({ x, y: y + 1, dir: 2 });
  if (!w[3] && x > 0) out.push({ x: x - 1, y, dir: 3 });
  return out;
}

export function distanceField(maze, from) {
  const dist = new Array(maze.cols * maze.rows).fill(-1);
  const queue = [from];
  dist[cellIndex(maze, from.x, from.y)] = 0;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    for (const n of openNeighbours(maze, cur.x, cur.y)) {
      const i = cellIndex(maze, n.x, n.y);
      if (dist[i] === -1) { dist[i] = dist[cellIndex(maze, cur.x, cur.y)] + 1; queue.push(n); }
    }
  }
  return dist;
}

function farthestCell(maze, from) {
  const dist = distanceField(maze, from);
  let best = from, bestDist = -1;
  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    const d = dist[cellIndex(maze, x, y)];
    if (d > bestDist) { bestDist = d; best = { x, y }; }
  }
  return best;
}

function placeShardsInDeadEnds(maze, rng, count) {
  const dist = distanceField(maze, maze.start);
  const deadEnds = [];
  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    if ((x === maze.start.x && y === maze.start.y) || (x === maze.exit.x && y === maze.exit.y)) continue;
    if (openNeighbours(maze, x, y).length === 1) deadEnds.push({ x, y, d: dist[cellIndex(maze, x, y)] });
  }
  shuffleInPlace(rng, deadEnds);
  deadEnds.sort((a, b) => b.d - a.d);
  const chosen = [];
  for (const c of deadEnds) {
    if (chosen.length >= count) break;
    if (chosen.every((s) => Math.abs(s.x - c.x) + Math.abs(s.y - c.y) > 4)) chosen.push({ x: c.x, y: c.y, taken: false });
  }
  // Fallback if braiding ate the dead ends: far cells anywhere.
  while (chosen.length < count) {
    const x = Math.floor(rng() * maze.cols), y = Math.floor(rng() * maze.rows);
    if (!chosen.some((s) => s.x === x && s.y === y)) chosen.push({ x, y, taken: false });
  }
  return chosen;
}

// One-way gates sit on open edges (later levels): cross with the arrow, never back.
// A gate is only kept if the full start -> every shard -> exit route still exists,
// so no seed can ever seal the keeper in.
function placeOneWayGates(maze, rng, count) {
  const edges = [];
  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    for (const n of openNeighbours(maze, x, y)) if (n.dir === 1 || n.dir === 2) edges.push({ x, y, dir: n.dir });
  }
  shuffleInPlace(rng, edges);
  const gates = [];
  maze.gates = gates;
  for (const edge of edges) {
    if (gates.length >= count) break;
    const candidate = { ...edge, flip: rng() < 0.5 };
    gates.push(candidate);
    if (!routeStillSolvable(maze)) gates.pop();
  }
  return gates;
}

function reachableWithGates(maze, from, to) {
  const seen = new Set([cellIndex(maze, from.x, from.y)]);
  const queue = [from];
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    if (cur.x === to.x && cur.y === to.y) return true;
    for (const n of openNeighbours(maze, cur.x, cur.y)) {
      if (gateBlocks(maze, cur.x, cur.y, n.dir)) continue;
      const i = cellIndex(maze, n.x, n.y);
      if (!seen.has(i)) { seen.add(i); queue.push(n); }
    }
  }
  return false;
}
function routeStillSolvable(maze) {
  // Shards may be collected in any order, so every leg must exist:
  // start -> each shard, shard -> shard, and each shard -> exit.
  const stops = [maze.start, ...maze.shards];
  return stops.every((from) =>
    maze.shards.every((to) => reachableWithGates(maze, from, to)) &&
    reachableWithGates(maze, from, maze.exit));
}

// Is moving from (x,y) in direction dir blocked by a one-way gate?
export function gateBlocks(maze, x, y, dir) {
  for (const g of maze.gates) {
    const allowedDir = g.flip ? (g.dir + 2) % 4 : g.dir;
    const fromX = g.flip ? g.x + (g.dir === 1 ? 1 : 0) : g.x;
    const fromY = g.flip ? g.y + (g.dir === 2 ? 1 : 0) : g.y;
    const backX = g.flip ? g.x : g.x + (g.dir === 1 ? 1 : 0);
    const backY = g.flip ? g.y : g.y + (g.dir === 2 ? 1 : 0);
    if (x === backX && y === backY && dir === (allowedDir + 2) % 4) return true;
    if (x === fromX && y === fromY && dir === allowedDir) return false;
  }
  return false;
}

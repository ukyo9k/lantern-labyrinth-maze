// pathfind.js — breadth-first routes for click-to-walk, the compass pulse,
// and the par-step target. Respects walls and one-way gates.
import { cellIndex, gateBlocks, openNeighbours } from './maze-gen.js';

export function findPath(maze, from, to) {
  if (from.x === to.x && from.y === to.y) return [];
  const prev = new Map();
  const queue = [from];
  const seen = new Set([cellIndex(maze, from.x, from.y)]);
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    for (const n of openNeighbours(maze, cur.x, cur.y)) {
      if (gateBlocks(maze, cur.x, cur.y, n.dir)) continue;
      const i = cellIndex(maze, n.x, n.y);
      if (seen.has(i)) continue;
      seen.add(i);
      prev.set(i, cur);
      if (n.x === to.x && n.y === to.y) return rebuildPath(maze, prev, to);
      queue.push(n);
    }
  }
  return null;
}

function rebuildPath(maze, prev, to) {
  const path = [];
  let cur = to;
  while (prev.has(cellIndex(maze, cur.x, cur.y))) {
    path.unshift({ x: cur.x, y: cur.y });
    cur = prev.get(cellIndex(maze, cur.x, cur.y));
  }
  return path;
}

// The next objective: nearest untaken shard, else the exit once unlocked.
export function nextObjective(maze, player, shardsHeld) {
  const untaken = maze.shards.filter((s) => !s.taken);
  if (!untaken.length) return { cell: maze.exit, label: 'EXIT', kind: 'exit' };
  let best = null;
  for (const shard of untaken) {
    const path = findPath(maze, player, shard);
    if (path && (!best || path.length < best.path.length)) best = { cell: shard, label: 'SHARD', kind: 'shard', path };
  }
  return best || { cell: maze.exit, label: 'EXIT (locked)', kind: 'exit' };
}

// Par = optimal route visiting every shard then the exit (greedy order).
export function parSteps(maze) {
  let at = maze.start, total = 0;
  const remaining = maze.shards.map((s) => ({ x: s.x, y: s.y }));
  while (remaining.length) {
    let bestI = 0, bestLen = Infinity;
    remaining.forEach((s, i) => {
      const p = findPath(maze, at, s);
      const len = p ? p.length : 9999;
      if (len < bestLen) { bestLen = len; bestI = i; }
    });
    total += bestLen;
    at = remaining.splice(bestI, 1)[0];
  }
  const last = findPath(maze, at, maze.exit);
  return total + (last ? last.length : 0);
}

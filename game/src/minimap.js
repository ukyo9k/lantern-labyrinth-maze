// minimap.js — the explorer's map: dark until walked, fills in cell by cell
// (your cell plus a lantern-lit ring), so backtracking is a real decision.
import { cellIndex, openNeighbours } from './maze-gen.js';

export function createExploredSet(maze) { return new Set(); }

// Reveal the player's cell and neighbours within lantern radius.
export function revealAround(maze, explored, x, y, radius = 1) {
  for (let dy = -radius; dy <= radius; dy++) for (let dx = -radius; dx <= radius; dx++) {
    const nx = x + dx, ny = y + dy;
    if (nx >= 0 && ny >= 0 && nx < maze.cols && ny < maze.rows) explored.add(cellIndex(maze, nx, ny));
  }
}

export function exploredPercent(maze, explored) {
  return Math.round((explored.size / (maze.cols * maze.rows)) * 100);
}

export function drawMinimap(canvas, maze, explored, player, trail, theme) {
  const ctx = canvas.getContext('2d');
  const cw = canvas.width / maze.cols;
  const ch = canvas.height / maze.rows;
  ctx.fillStyle = '#0b0e1a';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    if (!explored.has(cellIndex(maze, x, y))) continue;
    ctx.fillStyle = theme.mapFloor;
    ctx.fillRect(x * cw + 0.5, y * ch + 0.5, cw - 1, ch - 1);
    // Draw only the walls of explored cells, so the map reads as corridors.
    ctx.strokeStyle = theme.mapWall;
    ctx.lineWidth = Math.max(1, cw * 0.18);
    const w = maze.walls[cellIndex(maze, x, y)];
    ctx.beginPath();
    if (w[0]) { ctx.moveTo(x * cw, y * ch); ctx.lineTo((x + 1) * cw, y * ch); }
    if (w[1]) { ctx.moveTo((x + 1) * cw, y * ch); ctx.lineTo((x + 1) * cw, (y + 1) * ch); }
    if (w[2]) { ctx.moveTo(x * cw, (y + 1) * ch); ctx.lineTo((x + 1) * cw, (y + 1) * ch); }
    if (w[3]) { ctx.moveTo(x * cw, y * ch); ctx.lineTo(x * cw, (y + 1) * ch); }
    ctx.stroke();
  }
  // Breadcrumb trail of where you have actually walked.
  ctx.fillStyle = 'rgba(255,214,120,0.55)';
  for (const step of trail) ctx.fillRect(step.x * cw + cw * 0.38, step.y * ch + ch * 0.38, cw * 0.24, ch * 0.24);
  // Shards and exit appear on the map only once explored — finding them matters.
  for (const s of maze.shards) {
    if (s.taken || !explored.has(cellIndex(maze, s.x, s.y))) continue;
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc((s.x + 0.5) * cw, (s.y + 0.5) * ch, cw * 0.28, 0, Math.PI * 2); ctx.fill();
  }
  if (explored.has(cellIndex(maze, maze.exit.x, maze.exit.y))) {
    ctx.fillStyle = '#3dff9e';
    ctx.fillRect(maze.exit.x * cw + 1, maze.exit.y * ch + 1, cw - 2, ch - 2);
  }
  // Player dot with white ring, always visible.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc((player.x + 0.5) * cw, (player.y + 0.5) * ch, Math.max(2.5, cw * 0.34), 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ff9f1c'; ctx.lineWidth = 2; ctx.stroke();
  void openNeighbours;
}

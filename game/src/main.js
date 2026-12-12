// main.js — game state and rules: start a level, walk the keeper cell to cell,
// collect shards to unlock the exit, spend compass pulses, win and advance.
import { LEVELS, generateMaze, gateBlocks } from './maze-gen.js';
import { findPath, nextObjective, parSteps } from './pathfind.js';
import { drawMaze, mazeOrigin, spawnBurst, stepParticles, THEMES } from './render.js';
import { createExploredSet, drawMinimap, exploredPercent, revealAround } from './minimap.js';
import { formatTime, hideOverlay, showOverlay, starRating, updateHud } from './hud.js';
import { attachKeyboard, attachMouse } from './input.js';
import * as sound from './audio.js';

const els = {
  canvas: document.getElementById('maze-canvas'),
  minimap: document.getElementById('minimap-canvas'),
  overlay: document.getElementById('overlay'),
  overlayCard: document.getElementById('overlay-card'),
  timer: document.getElementById('hud-timer'),
  steps: document.getElementById('hud-steps'),
  par: document.getElementById('hud-par'),
  level: document.getElementById('level-line'),
  shards: document.getElementById('hud-shards'),
  shardLabel: document.getElementById('hud-shard-label'),
  explored: document.getElementById('hud-explored'),
  best: document.getElementById('hud-best'),
  objective: document.getElementById('objective-line'),
  pulseCount: document.getElementById('pulse-count'),
};
const ctx = els.canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seedText = params.get('seed') || 'lantern-' + new Date().toISOString().slice(0, 10);
const shotMode = params.get('shot');

const state = {
  levelIndex: 0, maze: null, mode: 'ready',
  player: { x: 0, y: 0, px: 0, py: 0, facing: [1, 0] },
  walkQueue: [], previewPath: null, trail: [], explored: new Set(),
  steps: 0, elapsed: 0, startedAt: 0, par: 0, shardsHeld: 0, unlocked: false,
  pulsesLeft: 3, pulsePath: null, pulseUntil: 0, particles: [],
  objectiveText: '', exploredPct: 0, best: null, frozen: false,
};

function loadBest(levelIndex) {
  try { const v = localStorage.getItem('lantern-best-' + levelIndex); return v ? Number(v) : null; }
  catch { return null; }
}
function saveBest(levelIndex, seconds) {
  try { localStorage.setItem('lantern-best-' + levelIndex, String(seconds)); } catch { /* private mode */ }
}

export function startLevel(levelIndex, showHelp) {
  state.levelIndex = Math.max(0, Math.min(levelIndex, LEVELS.length - 1));
  state.maze = generateMaze(state.levelIndex, seedText);
  state.player = { x: state.maze.start.x, y: state.maze.start.y, px: state.maze.start.x, py: state.maze.start.y, facing: [1, 0] };
  state.walkQueue = []; state.previewPath = null;
  state.trail = [{ ...state.maze.start }];
  state.explored = createExploredSet(state.maze);
  revealAround(state.maze, state.explored, state.player.x, state.player.y, 1);
  state.steps = 0; state.elapsed = 0; state.shardsHeld = 0; state.unlocked = false;
  state.pulsesLeft = 3; state.pulsePath = null; state.pulseUntil = 0; state.particles = [];
  state.par = parSteps(state.maze);
  state.best = loadBest(state.levelIndex);
  state.mode = showHelp ? 'ready' : 'playing';
  state.startedAt = performance.now();
  refreshObjective();
  markActiveLevelButton();
  if (showHelp) showStartOverlay(); else hideOverlay(els);
}

function showStartOverlay() {
  const spec = state.maze.spec;
  showOverlay(els, `
    <h2>🏮 Lantern Labyrinth</h2>
    <p><b>Level ${state.levelIndex + 1} · ${spec.name}</b> — a ${spec.cols}×${spec.rows} maze.</p>
    <p>Collect all <b>${spec.shards} ◆ lantern shards</b> hidden in dead ends to unlock the green <b>EXIT</b>, then escape.
    Your run is <b>timed and step-counted</b>; the map fills in as you explore. A compass pulse (Space) reveals the route but costs <b>+5 seconds</b>.</p>
    <p>WASD / arrows to walk · click a corridor to pathfind there</p>
    <button id="overlay-start" type="button">▶ Light the lantern — start</button>`);
  document.getElementById('overlay-start').addEventListener('click', beginRun);
}
function beginRun() {
  if (state.mode === 'won') { startLevel(state.levelIndex + 1, false); return; }
  state.mode = 'playing';
  state.startedAt = performance.now() - state.elapsed * 1000;
  hideOverlay(els);
}

function refreshObjective() {
  const objective = nextObjective(state.maze, state.player, state.shardsHeld);
  state.objectiveText = state.unlocked
    ? '➜ EXIT OPEN — follow the green portal out!'
    : `➜ Next: ${objective.label === 'SHARD' ? 'a ◆ lantern shard' : objective.label} · ${state.maze.shards.length - state.shardsHeld} shard(s) still lock the exit`;
  state.exploredPct = exploredPercent(state.maze, state.explored);
  els.pulseCount.textContent = `(${state.pulsesLeft} left, +5s each)`;
}

function canStep(dx, dy, dir) {
  const walls = state.maze.walls[state.player.y * state.maze.cols + state.player.x];
  return !walls[dir] && !gateBlocks(state.maze, state.player.x, state.player.y, dir);
}

function queueDirection([dx, dy, dir]) {
  if (state.mode === 'ready') beginRun();
  if (state.mode !== 'playing' || state.walkQueue.length > 2) return;
  const from = state.walkQueue.length ? state.walkQueue[state.walkQueue.length - 1] : state.player;
  const walls = state.maze.walls[from.y * state.maze.cols + from.x];
  if (walls[dir] || gateBlocks(state.maze, from.x, from.y, dir)) {
    state.player.facing = [dx, dy];
    sound.playBump();
    return;
  }
  state.walkQueue.push({ x: from.x + dx, y: from.y + dy });
}

function arriveAtCell(cell) {
  state.player.x = cell.x; state.player.y = cell.y;
  state.steps++;
  state.trail.push({ x: cell.x, y: cell.y });
  revealAround(state.maze, state.explored, cell.x, cell.y, 1);
  sound.playStep();
  const shard = state.maze.shards.find((s) => !s.taken && s.x === cell.x && s.y === cell.y);
  if (shard) collectShard(shard);
  if (cell.x === state.maze.exit.x && cell.y === state.maze.exit.y) {
    if (state.unlocked) winLevel();
    else {
      state.objectiveText = `🔒 The exit is barred — ${state.maze.shards.length - state.shardsHeld} shard(s) still missing!`;
      sound.playBump();
    }
  }
  refreshObjective();
}

function collectShard(shard) {
  shard.taken = true;
  state.shardsHeld++;
  sound.playShardChime();
  const { cell, ox, oy } = mazeOrigin(els.canvas, state.maze);
  spawnBurst(state, ox + (shard.x + 0.5) * cell, oy + (shard.y + 0.5) * cell, '#ffd166', 26);
  if (state.shardsHeld >= state.maze.shards.length) {
    state.unlocked = true;
    sound.playUnlockFanfare();
    spawnBurst(state, ox + (state.maze.exit.x + 0.5) * cell, oy + (state.maze.exit.y + 0.5) * cell, '#3dff9e', 40);
  }
}

function winLevel() {
  state.mode = 'won';
  state.walkQueue = [];
  sound.playWinFanfare();
  if (!state.best || state.elapsed < state.best) { state.best = state.elapsed; saveBest(state.levelIndex, state.elapsed); }
  const parSeconds = state.par * 0.55;
  const stars = starRating(state.steps, state.par, state.elapsed, parSeconds);
  const isLast = state.levelIndex >= LEVELS.length - 1;
  showOverlay(els, `
    <h2>🎉 You escaped!</h2>
    <div class="stars">${stars}</div>
    <p class="big-stats">⏱ ${formatTime(state.elapsed)} &nbsp;·&nbsp; 👣 ${state.steps} steps (par ${state.par})</p>
    <p>${state.exploredPct}% of the map explored · ${state.pulsesLeft} compass pulse(s) to spare</p>
    <button id="overlay-next" type="button">${isLast ? '↻ Play the deepest maze again' : '▶ Next level: ' + LEVELS[state.levelIndex + 1].name}</button>`);
  document.getElementById('overlay-next').addEventListener('click', () => startLevel(isLast ? state.levelIndex : state.levelIndex + 1, false));
}

function fireCompassPulse() {
  if (state.mode !== 'playing') return;
  if (state.pulsesLeft <= 0) { state.objectiveText = '✦ No compass pulses left — trust your map!'; return; }
  const objective = nextObjective(state.maze, state.player, state.shardsHeld);
  state.pulsePath = findPath(state.maze, state.player, objective.cell) || [];
  state.pulseUntil = performance.now() + 2600;
  state.pulsesLeft--;
  state.startedAt -= 5000; // the pulse costs +5 seconds on the clock
  sound.playPulse();
  refreshObjective();
}

function cellFromPixel(point) {
  if (!point) return null;
  const { cell, ox, oy } = mazeOrigin(els.canvas, state.maze);
  const x = Math.floor((point.px - ox) / cell);
  const y = Math.floor((point.py - oy) / cell);
  return x >= 0 && y >= 0 && x < state.maze.cols && y < state.maze.rows ? { x, y } : null;
}
function previewTo(point) {
  const cell = cellFromPixel(point);
  state.previewPath = cell && state.mode === 'playing' ? findPath(state.maze, state.player, cell) : null;
}
function walkTo(point) {
  if (state.mode === 'ready') beginRun();
  const cell = cellFromPixel(point);
  if (!cell || state.mode !== 'playing') return;
  const path = findPath(state.maze, state.player, cell);
  if (path) { state.walkQueue = path.slice(); state.previewPath = null; }
}

const heldDirection = attachKeyboard({
  onDirection: queueDirection,
  onPulse: fireCompassPulse,
  onRestart: () => startLevel(state.levelIndex, false),
  onMute: toggleMute,
  onConfirm: () => { if (state.mode !== 'playing') beginRun(); },
});
attachMouse(els.canvas, { onHover: previewTo, onClickCell: walkTo });
document.getElementById('btn-pulse').addEventListener('click', fireCompassPulse);
document.getElementById('btn-restart').addEventListener('click', () => startLevel(state.levelIndex, false));
document.getElementById('btn-mute').addEventListener('click', toggleMute);
function toggleMute() {
  sound.setMuted(!sound.isMuted());
  document.getElementById('btn-mute').textContent = sound.isMuted() ? '🔇 Muted (M)' : '🔊 Sound (M)';
}

const picker = document.getElementById('level-picker');
LEVELS.forEach((spec, i) => {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.textContent = `${i + 1} ${spec.name}`;
  btn.addEventListener('click', () => startLevel(i, false));
  picker.appendChild(btn);
});
function markActiveLevelButton() {
  [...picker.children].forEach((btn, i) => btn.classList.toggle('active', i === state.levelIndex));
}

// Smooth cell-to-cell walking; held keys keep feeding the queue.
let lastFrame = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  if (state.mode === 'playing' && !state.frozen) {
    state.elapsed = (now - state.startedAt) / 1000;
    const held = heldDirection();
    if (held && state.walkQueue.length === 0) queueDirection(held);
  }
  moveKeeper(dt);
  stepParticles(state);
  drawMaze(ctx, els.canvas, state, now);
  drawMinimap(els.minimap, state.maze, state.explored, state.player, state.trail, THEMES[state.maze.spec.theme]);
  updateHud(els, state);
  requestAnimationFrame(frame);
}
function moveKeeper(dt) {
  const target = state.walkQueue[0];
  if (!target) { state.player.px = state.player.x; state.player.py = state.player.y; return; }
  state.player.facing = [Math.sign(target.x - state.player.px) || state.player.facing[0], Math.sign(target.y - state.player.py)];
  const speed = 7.5 * dt;
  const dx = target.x - state.player.px, dy = target.y - state.player.py;
  const dist = Math.hypot(dx, dy);
  if (dist <= speed) {
    state.player.px = target.x; state.player.py = target.y;
    state.walkQueue.shift();
    arriveAtCell(target);
  } else {
    state.player.px += (dx / dist) * speed;
    state.player.py += (dy / dist) * speed;
  }
}

// --- Screenshot staging (?shot=cover|start|deep|win&seed=...): real game state,
// auto-walked along real routes so every shot is an honest render. ---
function simulateWalk(cells) {
  for (const cell of cells) {
    state.player.x = cell.x; state.player.y = cell.y;
    state.player.px = cell.x; state.player.py = cell.y;
    state.steps++;
    state.trail.push({ x: cell.x, y: cell.y });
    revealAround(state.maze, state.explored, cell.x, cell.y, 1);
    const shard = state.maze.shards.find((s) => !s.taken && s.x === cell.x && s.y === cell.y);
    if (shard) { shard.taken = true; state.shardsHeld++; }
  }
  state.unlocked = state.shardsHeld >= state.maze.shards.length;
  refreshObjective();
}
function stageShot(kind) {
  state.frozen = true;
  if (kind === 'start') { startLevel(0, true); state.frozen = true; return; }
  if (kind === 'deep') {
    startLevel(3, false);
    const first = findPath(state.maze, state.player, state.maze.shards[0]) || [];
    simulateWalk(first);
    const toward = findPath(state.maze, state.player, state.maze.shards[1]) || [];
    simulateWalk(toward.slice(0, Math.floor(toward.length * 0.55)));
    state.elapsed = 96.4; state.pulsesLeft = 2; refreshObjective();
    state.previewPath = findPath(state.maze, state.player, state.maze.shards[1]);
    return;
  }
  if (kind === 'win') {
    startLevel(1, false);
    for (const shard of [...state.maze.shards]) simulateWalk(findPath(state.maze, state.player, shard) || []);
    simulateWalk(findPath(state.maze, state.player, state.maze.exit) || []);
    state.elapsed = 74.2; state.pulsesLeft = 1;
    winLevel();
    return;
  }
  // cover: mid-run on level 2, one shard banked, map half filled, pulse lit.
  startLevel(1, false);
  simulateWalk(findPath(state.maze, state.player, state.maze.shards[0]) || []);
  const toward = findPath(state.maze, state.player, state.maze.shards[1]) || [];
  simulateWalk(toward.slice(0, Math.floor(toward.length * 0.6)));
  state.elapsed = 47.3; state.pulsesLeft = 2;
  const objective = nextObjective(state.maze, state.player, state.shardsHeld);
  state.pulsePath = findPath(state.maze, state.player, objective.cell) || [];
  state.pulseUntil = performance.now() + 60000;
  state.previewPath = null;
  refreshObjective();
}

if (shotMode) stageShot(shotMode);
else startLevel(Number(params.get('level') || 0), true);
requestAnimationFrame(frame);
void canStep;

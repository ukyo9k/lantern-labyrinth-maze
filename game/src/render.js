// render.js — draws the whole labyrinth: stone walls, lit corridors, glowing
// exit portal, lantern shards, one-way gates, path preview and the keeper.
export const THEMES = [
  { floor: '#232946', floorAlt: '#1d2340', wall: '#e8b34b', wallDark: '#9a742a', glow: '#ffd166', mapFloor: '#3a4470', mapWall: '#e8b34b', bg: '#12162b' },
  { floor: '#1e3328', floorAlt: '#182a20', wall: '#7fd08a', wallDark: '#3f7a4c', glow: '#b7ffb0', mapFloor: '#2e5a3e', mapWall: '#7fd08a', bg: '#0e1c14' },
  { floor: '#17303d', floorAlt: '#122833', wall: '#5cc8e6', wallDark: '#2b7a99', glow: '#a8ecff', mapFloor: '#24566e', mapWall: '#5cc8e6', bg: '#0a1a24' },
  { floor: '#2e1e42', floorAlt: '#251838', wall: '#c39bff', wallDark: '#7a52c4', glow: '#e6d4ff', mapFloor: '#4a3470', mapWall: '#c39bff', bg: '#180f2b' },
  { floor: '#3d1e24', floorAlt: '#33181e', wall: '#ff8a7a', wallDark: '#b34a3e', glow: '#ffc4b0', mapFloor: '#6e3440', mapWall: '#ff8a7a', bg: '#240e12' },
];

export function cellSizeFor(canvas, maze) {
  return Math.min(canvas.width / maze.cols, canvas.height / maze.rows);
}
export function mazeOrigin(canvas, maze) {
  const cell = cellSizeFor(canvas, maze);
  return { cell, ox: (canvas.width - cell * maze.cols) / 2, oy: (canvas.height - cell * maze.rows) / 2 };
}

export function drawMaze(ctx, canvas, state, nowMs) {
  const { maze } = state;
  const theme = THEMES[maze.spec.theme];
  const { cell, ox, oy } = mazeOrigin(canvas, maze);
  ctx.fillStyle = theme.bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  drawFloorTiles(ctx, maze, theme, cell, ox, oy, state);
  drawTrailAndPreview(ctx, state, cell, ox, oy);
  drawStartAndExit(ctx, state, theme, cell, ox, oy, nowMs);
  drawShards(ctx, state, cell, ox, oy, nowMs);
  drawOneWayGates(ctx, maze, cell, ox, oy);
  drawWalls(ctx, maze, theme, cell, ox, oy);
  drawCompassPulse(ctx, state, cell, ox, oy, nowMs);
  drawLanternKeeper(ctx, state, cell, ox, oy, nowMs);
  drawParticles(ctx, state);
}

function drawFloorTiles(ctx, maze, theme, cell, ox, oy, state) {
  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    ctx.fillStyle = (x + y) % 2 ? theme.floor : theme.floorAlt;
    ctx.fillRect(ox + x * cell, oy + y * cell, cell + 1, cell + 1);
  }
  // Warm pool of lantern light around the keeper.
  const px = ox + (state.player.px + 0.5) * cell;
  const py = oy + (state.player.py + 0.5) * cell;
  const grad = ctx.createRadialGradient(px, py, cell * 0.3, px, py, cell * 4.2);
  grad.addColorStop(0, 'rgba(255,190,90,0.34)');
  grad.addColorStop(1, 'rgba(255,190,90,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(px - cell * 4.2, py - cell * 4.2, cell * 8.4, cell * 8.4);
}

function drawTrailAndPreview(ctx, state, cell, ox, oy) {
  ctx.fillStyle = 'rgba(255,214,120,0.35)';
  for (const s of state.trail) {
    ctx.beginPath();
    ctx.arc(ox + (s.x + 0.5) * cell, oy + (s.y + 0.5) * cell, cell * 0.09, 0, Math.PI * 2);
    ctx.fill();
  }
  if (state.previewPath && state.previewPath.length) {
    ctx.fillStyle = 'rgba(120,230,255,0.9)';
    for (const s of state.previewPath) {
      ctx.beginPath();
      ctx.arc(ox + (s.x + 0.5) * cell, oy + (s.y + 0.5) * cell, cell * 0.13, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawStartAndExit(ctx, state, theme, cell, ox, oy, nowMs) {
  const { maze } = state;
  // START pad
  ctx.fillStyle = 'rgba(140,180,255,0.85)';
  ctx.fillRect(ox + maze.start.x * cell + cell * 0.14, oy + maze.start.y * cell + cell * 0.14, cell * 0.72, cell * 0.72);
  ctx.fillStyle = '#0b1020';
  ctx.font = `bold ${Math.max(9, cell * 0.3)}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('IN', ox + (maze.start.x + 0.5) * cell, oy + (maze.start.y + 0.52) * cell);
  // EXIT portal: green when open, barred amber while shards are missing.
  const ex = ox + (maze.exit.x + 0.5) * cell;
  const ey = oy + (maze.exit.y + 0.5) * cell;
  const pulse = 0.5 + 0.5 * Math.sin(nowMs / 280);
  const open = state.unlocked;
  const halo = ctx.createRadialGradient(ex, ey, 2, ex, ey, cell * (1.1 + pulse * 0.35));
  halo.addColorStop(0, open ? 'rgba(61,255,158,0.85)' : 'rgba(255,170,60,0.7)');
  halo.addColorStop(1, 'rgba(61,255,158,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(ex - cell * 1.6, ey - cell * 1.6, cell * 3.2, cell * 3.2);
  ctx.fillStyle = open ? '#12b76a' : '#8a5a12';
  ctx.beginPath(); ctx.arc(ex, ey, cell * 0.44, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = open ? '#b6ffd9' : '#ffd166';
  ctx.lineWidth = Math.max(2, cell * 0.09); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${Math.max(10, cell * 0.34)}px system-ui, sans-serif`;
  ctx.fillText('EXIT', ex, ey + 1);
  if (!open) { // iron bars across the portal until every shard is banked
    ctx.strokeStyle = '#2b2b33'; ctx.lineWidth = Math.max(2, cell * 0.07);
    for (const off of [-0.24, 0, 0.24]) {
      ctx.beginPath(); ctx.moveTo(ex + off * cell, ey - cell * 0.4); ctx.lineTo(ex + off * cell, ey + cell * 0.4); ctx.stroke();
    }
  }
  // Floating label so the way out is findable at a glance.
  ctx.font = `bold ${Math.max(11, cell * 0.36)}px system-ui, sans-serif`;
  const label = open ? '▼ EXIT — WAY OUT' : `▼ EXIT (needs ${maze.shards.length - state.shardsHeld} shards)`;
  const tw = ctx.measureText(label).width + 14;
  const ly = Math.max(14, ey - cell * 0.95);
  const labelX = Math.max(tw / 2 + 4, Math.min(ctx.canvas.width - tw / 2 - 4, ex));
  ctx.fillStyle = open ? 'rgba(6,80,44,0.92)' : 'rgba(90,55,5,0.92)';
  ctx.beginPath(); ctx.roundRect(labelX - tw / 2, ly - 12, tw, 24, 7); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillText(label, labelX, ly + 1);
  void theme;
}

function drawShards(ctx, state, cell, ox, oy, nowMs) {
  for (const s of state.maze.shards) {
    if (s.taken) continue;
    const cx = ox + (s.x + 0.5) * cell;
    const cy = oy + (s.y + 0.5) * cell + Math.sin(nowMs / 350 + s.x) * cell * 0.06;
    const r = cell * 0.3;
    const halo = ctx.createRadialGradient(cx, cy, 1, cx, cy, r * 2.4);
    halo.addColorStop(0, 'rgba(255,209,102,0.8)'); halo.addColorStop(1, 'rgba(255,209,102,0)');
    ctx.fillStyle = halo; ctx.fillRect(cx - r * 2.4, cy - r * 2.4, r * 4.8, r * 4.8);
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r * 0.72, cy); ctx.lineTo(cx, cy + r); ctx.lineTo(cx - r * 0.72, cy);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#fff3c4'; ctx.lineWidth = 2; ctx.stroke();
  }
}

function drawOneWayGates(ctx, maze, cell, ox, oy) {
  ctx.fillStyle = '#ff5d8f';
  ctx.font = `bold ${Math.max(12, cell * 0.5)}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const g of maze.gates) {
    const dir = g.flip ? (g.dir + 2) % 4 : g.dir;
    const cx = ox + (g.x + (g.dir === 1 ? 1 : 0.5)) * cell;
    const cy = oy + (g.y + (g.dir === 2 ? 1 : 0.5)) * cell;
    ctx.fillText(['▲', '▶', '▼', '◀'][dir], cx, cy);
  }
}

function drawWalls(ctx, maze, theme, cell, ox, oy) {
  ctx.lineCap = 'round';
  for (let pass = 0; pass < 2; pass++) {
    ctx.strokeStyle = pass === 0 ? theme.wallDark : theme.wall;
    ctx.lineWidth = Math.max(3, cell * (pass === 0 ? 0.22 : 0.13));
    ctx.beginPath();
    for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
      const w = maze.walls[y * maze.cols + x];
      const x0 = ox + x * cell, y0 = oy + y * cell;
      if (w[0]) { ctx.moveTo(x0, y0); ctx.lineTo(x0 + cell, y0); }
      if (w[3]) { ctx.moveTo(x0, y0); ctx.lineTo(x0, y0 + cell); }
      if (y === maze.rows - 1 && w[2]) { ctx.moveTo(x0, y0 + cell); ctx.lineTo(x0 + cell, y0 + cell); }
      if (x === maze.cols - 1 && w[1]) { ctx.moveTo(x0 + cell, y0); ctx.lineTo(x0 + cell, y0 + cell); }
    }
    ctx.stroke();
  }
}

function drawCompassPulse(ctx, state, cell, ox, oy, nowMs) {
  if (!state.pulseUntil || nowMs > state.pulseUntil || !state.pulsePath) return;
  const fade = (state.pulseUntil - nowMs) / 2600;
  ctx.fillStyle = `rgba(255,120,200,${0.25 + fade * 0.65})`;
  for (const s of state.pulsePath) {
    ctx.beginPath();
    ctx.arc(ox + (s.x + 0.5) * cell, oy + (s.y + 0.5) * cell, cell * 0.17, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawLanternKeeper(ctx, state, cell, ox, oy, nowMs) {
  const cx = ox + (state.player.px + 0.5) * cell;
  const bob = Math.sin(nowMs / 180) * cell * 0.03;
  const cy = oy + (state.player.py + 0.5) * cell + bob;
  const r = cell * 0.34;
  // Cloak body
  ctx.fillStyle = '#ff9f1c';
  ctx.beginPath(); ctx.arc(cx, cy + r * 0.25, r, Math.PI, 0); ctx.lineTo(cx + r, cy + r); ctx.lineTo(cx - r, cy + r); ctx.closePath(); ctx.fill();
  // Hood + face
  ctx.fillStyle = '#ffe8c2';
  ctx.beginPath(); ctx.arc(cx, cy - r * 0.28, r * 0.62, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#26304d';
  const lookX = state.player.facing[0] * r * 0.18, lookY = state.player.facing[1] * r * 0.12;
  ctx.beginPath(); ctx.arc(cx - r * 0.22 + lookX, cy - r * 0.3 + lookY, r * 0.1, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + r * 0.22 + lookX, cy - r * 0.3 + lookY, r * 0.1, 0, Math.PI * 2); ctx.fill();
  // Held lantern, swinging ahead of the keeper
  const lx = cx + state.player.facing[0] * r * 1.25;
  const ly = cy + r * 0.35 + state.player.facing[1] * r * 0.7 + Math.sin(nowMs / 240) * 2;
  ctx.strokeStyle = '#5a3d10'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(cx, cy + r * 0.4); ctx.lineTo(lx, ly - r * 0.3); ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.roundRect(lx - r * 0.3, ly - r * 0.3, r * 0.6, r * 0.72, 3); ctx.fill();
  ctx.strokeStyle = '#8a5a12'; ctx.stroke();
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    ctx.fillStyle = p.color;
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}
export function spawnBurst(state, x, y, color, count = 22) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2, sp = 0.6 + Math.random() * 2.4;
    state.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 0.6, r: 2 + Math.random() * 3, life: 1, color });
  }
}
export function stepParticles(state) {
  for (const p of state.particles) { p.x += p.vx; p.y += p.vy; p.vy += 0.05; p.life -= 0.022; }
  state.particles = state.particles.filter((p) => p.life > 0);
}

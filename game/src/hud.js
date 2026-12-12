// hud.js — timer, step counter, shard pips, objective line and overlays.
// The run is always timed AND counted, in big readable numbers.
export function formatTime(totalSeconds) {
  const m = Math.floor(totalSeconds / 60);
  const s = Math.floor(totalSeconds % 60);
  const tenth = Math.floor((totalSeconds * 10) % 10);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${tenth}`;
}
export function shardPips(held, needed) {
  return '◆'.repeat(held) + '◇'.repeat(Math.max(0, needed - held));
}
export function starRating(steps, par, seconds, parSeconds) {
  let stars = 1;
  if (steps <= par * 1.45) stars++;
  if (steps <= par * 1.15 && seconds <= parSeconds * 1.6) stars++;
  return '★'.repeat(stars) + '☆'.repeat(3 - stars);
}
export function updateHud(els, state) {
  els.timer.textContent = formatTime(state.elapsed);
  els.steps.textContent = String(state.steps);
  els.par.textContent = 'par ' + state.par;
  els.level.textContent = `Level ${state.levelIndex + 1} · ${state.maze.spec.name}`;
  els.shards.textContent = shardPips(state.shardsHeld, state.maze.shards.length);
  els.shardLabel.textContent = state.unlocked
    ? 'EXIT OPEN — run for the green portal!'
    : `Lantern shards ${state.shardsHeld}/${state.maze.shards.length} to unlock the exit`;
  els.explored.textContent = state.exploredPct + '% mapped';
  els.best.textContent = state.best ? 'Best ' + formatTime(state.best) : 'Best —';
  els.objective.textContent = state.objectiveText;
}
export function showOverlay(els, html) {
  els.overlayCard.innerHTML = html;
  els.overlay.classList.remove('hidden');
}
export function hideOverlay(els) { els.overlay.classList.add('hidden'); }

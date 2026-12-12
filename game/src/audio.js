// audio.js — tiny WebAudio chimes, no sound files. Muted until first input.
let ctx = null;
let muted = false;
export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }
function ensureContext() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; } }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function tone(freq, startOffset, duration, type = 'sine', gainValue = 0.06) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type; osc.frequency.value = freq;
  const t = ac.currentTime + startOffset;
  gain.gain.setValueAtTime(gainValue, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  osc.connect(gain).connect(ac.destination);
  osc.start(t); osc.stop(t + duration + 0.02);
}
export function playStep() { tone(220 + Math.random() * 40, 0, 0.05, 'triangle', 0.015); }
export function playBump() { tone(90, 0, 0.09, 'square', 0.03); }
export function playShardChime() { tone(880, 0, 0.18); tone(1318, 0.09, 0.24); }
export function playUnlockFanfare() { [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.11, 0.3)); }
export function playWinFanfare() { [392, 523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, i * 0.13, 0.42)); }
export function playPulse() { tone(660, 0, 0.35, 'sine', 0.04); tone(990, 0.12, 0.35, 'sine', 0.03); }

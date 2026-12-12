// input.js — keyboard (WASD/arrows, held-key repeat) and mouse click-to-walk
// with a hover path preview. Emits intents; main.js owns the rules.
const KEY_DIRS = {
  ArrowUp: [0, -1, 0], KeyW: [0, -1, 0],
  ArrowRight: [1, 0, 1], KeyD: [1, 0, 1],
  ArrowDown: [0, 1, 2], KeyS: [0, 1, 2],
  ArrowLeft: [-1, 0, 3], KeyA: [-1, 0, 3],
};
export function attachKeyboard(handlers) {
  const held = [];
  window.addEventListener('keydown', (event) => {
    if (KEY_DIRS[event.code]) {
      event.preventDefault();
      if (!held.includes(event.code)) held.push(event.code);
      handlers.onDirection(KEY_DIRS[event.code]);
    } else if (event.code === 'Space') { event.preventDefault(); handlers.onPulse(); }
    else if (event.code === 'KeyR') handlers.onRestart();
    else if (event.code === 'KeyM') handlers.onMute();
    else if (event.code === 'Enter') handlers.onConfirm();
  });
  window.addEventListener('keyup', (event) => {
    const i = held.indexOf(event.code);
    if (i >= 0) held.splice(i, 1);
  });
  return function heldDirection() {
    const code = held[held.length - 1];
    return code ? KEY_DIRS[code] : null;
  };
}
export function attachMouse(canvas, handlers) {
  canvas.addEventListener('mousemove', (event) => handlers.onHover(eventCell(canvas, event)));
  canvas.addEventListener('mouseleave', () => handlers.onHover(null));
  canvas.addEventListener('click', (event) => handlers.onClickCell(eventCell(canvas, event)));
}
function eventCell(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  return {
    px: (event.clientX - rect.left) * (canvas.width / rect.width),
    py: (event.clientY - rect.top) * (canvas.height / rect.height),
  };
}

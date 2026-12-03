// Keyboard input. Held keys produce steering/throttle; R is a one-shot restart action.
// Supports both Arrow keys and WASD.
export function createInput() {
  const keys = new Set();
  let restart = false;

  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd', 'r', ' '].includes(k) || e.code === 'Space') {
      e.preventDefault();
    }
    keys.add(k);
    if (k === 'r' && !e.repeat) restart = true;
  });
  window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  window.addEventListener('blur', () => keys.clear());

  return {
    throttle() {
      const up = keys.has('arrowup') || keys.has('w');
      const down = keys.has('arrowdown') || keys.has('s');
      return (up ? 1 : 0) - (down ? 1 : 0);
    },
    steer() {
      const right = keys.has('arrowright') || keys.has('d');
      const left = keys.has('arrowleft') || keys.has('a');
      return (right ? 1 : 0) - (left ? 1 : 0);
    },
    consumeRestart() {
      const r = restart;
      restart = false;
      return r;
    },
  };
}

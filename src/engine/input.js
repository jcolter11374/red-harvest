// Keyboard state lives in a mutable object, never in React state.
const TYPING = el => el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable);

export function createInput() {
  const keys = new Set();
  const pressed = [];
  const stick = { x: 0, y: 0 };          // analog vector from the on-screen joystick
  const act = { held: false };           // the on-screen Act button is down
  const down = e => {
    if (TYPING(e.target)) {
      if (e.code !== 'Escape') return;   // Esc still closes dialogs while typing
      e.target.blur();
    }
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
    keys.add(e.code);
    if (!e.repeat) pressed.push(e.code);
  };
  const up = e => { keys.delete(e.code); };
  const clear = () => { keys.clear(); pressed.length = 0; stick.x = 0; stick.y = 0; act.held = false; };
  const vis = () => { if (document.hidden) clear(); };
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', clear);           // prevents stuck walking after alt-tab
  document.addEventListener('visibilitychange', vis);
  return {
    keys,
    stick,
    act,
    actHeld: () => act.held || keys.has('Space') || keys.has('KeyE'),
    press(code) { pressed.push(code); },   // on-screen buttons feed the same queue as the keyboard
    takePressed() { return pressed.splice(0, pressed.length); },
    clear,
    dispose() {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', clear);
      document.removeEventListener('visibilitychange', vis);
    },
  };
}

export function moveVector(keys, stick) {
  if (stick && Math.hypot(stick.x, stick.y) > 0.2) {
    const m = Math.min(1, Math.hypot(stick.x, stick.y));
    const a = Math.atan2(stick.y, stick.x);
    return { x: Math.cos(a) * m, y: Math.sin(a) * m };
  }
  let x = 0, y = 0;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
  if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
  if (x && y) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
  return { x, y };
}

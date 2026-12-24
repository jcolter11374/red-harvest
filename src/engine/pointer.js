import { view } from './constants.js';

// The canvas is drawn at exactly `view.scale` CSS pixels per art pixel from its top-left
// corner, so client coordinates project straight into canvas pixels.
export function clientToCanvas(canvas, clientX, clientY) {
  const r = canvas.getBoundingClientRect();
  const x = (clientX - r.left) / view.scale;
  const y = (clientY - r.top) / view.scale;
  return { x, y, inside: x >= 0 && y >= 0 && x < view.w && y < view.h };
}

// Where the drawn image sits on the page, in CSS pixels.
export function viewRect(el) {
  const r = el.getBoundingClientRect();
  return { left: r.left, top: r.top, scale: view.scale };
}

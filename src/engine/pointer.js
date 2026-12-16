import { VIEW_W, VIEW_H } from './constants.js';

// The canvas element is stretched to its container with `object-fit: contain`, so the
// drawn 3:2 image is letterboxed inside the element box. Project client coordinates
// into the true rendered rectangle, then into canvas pixels.
export function clientToCanvas(canvas, clientX, clientY) {
  const r = canvas.getBoundingClientRect();
  const scale = Math.min(r.width / VIEW_W, r.height / VIEW_H);
  const drawnW = VIEW_W * scale, drawnH = VIEW_H * scale;
  const offX = r.left + (r.width - drawnW) / 2;
  const offY = r.top + (r.height - drawnH) / 2;
  const x = (clientX - offX) / scale;
  const y = (clientY - offY) / scale;
  const inside = x >= 0 && y >= 0 && x < VIEW_W && y < VIEW_H;
  return { x, y, inside };
}

// Where the drawn 3:2 image sits inside the element, in CSS pixels.
export function viewRect(el) {
  const r = el.getBoundingClientRect();
  const scale = Math.min(r.width / VIEW_W, r.height / VIEW_H);
  return { left: r.left + (r.width - VIEW_W * scale) / 2, top: r.top + (r.height - VIEW_H * scale) / 2, scale, width: r.width, height: r.height };
}

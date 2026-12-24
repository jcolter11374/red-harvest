export const TILE = 16;

// The visible slice of the world, in art pixels. It always fills the stage, whatever its shape:
// `scale` is CSS pixels per art pixel. padT/padB are art pixels covered by the HUD at the top and
// bottom, so the camera can keep the chairman and the map edges clear of it.
export const view = { w: 480, h: 320, scale: 1, padT: 0, padB: 0 };

// Desktop shows about 30x20 tiles. Small screens zoom in instead of shrinking the art, so a
// tile is never less than about 30 CSS pixels: big enough to see and to tap.
const MIN_SCALE = 1.85;
export function fitView(cssW, cssH, dpr = 1, { padT = 0, padB = 0 } = {}) {
  const want = Math.max(MIN_SCALE, Math.min(cssW / 480, cssH / 320));
  const step = dpr >= 2 ? 1 : 0.5;     // whole device pixels per art pixel keep the art even
  view.scale = Math.max(step, Math.round((want * dpr) / step) * step) / dpr;
  view.w = Math.ceil(cssW / view.scale); view.h = Math.ceil(cssH / view.scale);
  view.padT = Math.round(padT / view.scale); view.padB = Math.round(padB / view.scale);
  return view;
}
export const REACH = 1.9;    // tiles from player center
export const MIN_PER_SEC = 2.0; // game minutes per real second (6:00 to midnight in ~9 real minutes)
export const WALK = 4.2, SPRINT = 6.6, TRACTOR = 6.0; // tiles per second
export const PORTAL_COOLDOWN = 0.8; // seconds

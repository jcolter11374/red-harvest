// Procedural pixel-art sprites drawn with fillRect. Every function that changes
// text alignment or alpha wraps itself in save()/restore().
import { TILE } from './constants.js';
import { CROPS } from '../game/data.js';

export const R = (c, x, y, w, h, col) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), w, h); };
const hash = (x, y, s = 0) => { let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

// ---------------- tiles ----------------
const GRASS = { spring: ['#5f9e3f', '#4f8a33', '#78b24e'], summer: ['#4f8a2f', '#437a27', '#64a03c'], autumn: ['#8f8a3a', '#7a6f2e', '#a89a48'], winter: ['#d9e4ec', '#c6d3de', '#eef4f8'] };
export function drawTile(c, code, x, y, season, zone) {
  const px = x * TILE, py = y * TILE;
  const g = GRASS[season];
  switch (code) {
    case 'g': {
      R(c, px, py, 16, 16, g[0]);
      for (let i = 0; i < 6; i++) { const hx = Math.floor(hash(x, y, i) * 15), hy = Math.floor(hash(y, x, i) * 15); R(c, px + hx, py + hy, 1, 2, i % 2 ? g[1] : g[2]); }
      if (season !== 'winter' && hash(x, y, 9) > 0.93) { R(c, px + 6, py + 7, 2, 2, season === 'autumn' ? '#d35400' : hash(x, y, 3) > 0.5 ? '#f1c40f' : '#ecf0f1'); }
      break;
    }
    case 'm': {
      // steppe meadow ground: grass base a shade drier; the tall stems are drawn live (see drawMeadow)
      R(c, px, py, 16, 16, season === 'winter' ? g[0] : g[1]);
      for (let i = 0; i < 5; i++) R(c, px + Math.floor(hash(x, y, i) * 15), py + Math.floor(hash(y, x, i) * 15), 1, 2, season === 'winter' ? g[2] : '#8a8a3a');
      break;
    }
    case 'd': {
      const base = season === 'winter' ? '#5a4c42' : '#3e2e22';
      R(c, px, py, 16, 16, base);
      for (let i = 0; i < 5; i++) R(c, px + Math.floor(hash(x, y, i) * 15), py + Math.floor(hash(y, x, i + 3) * 15), 2, 1, i % 2 ? '#2e2119' : '#4e3b2c');
      if (season === 'winter') for (let i = 0; i < 4; i++) R(c, px + Math.floor(hash(x, y, i + 7) * 14), py + Math.floor(hash(y, x, i + 9) * 14), 2, 2, '#dfe8ef');
      break;
    }
    case 'p': {
      R(c, px, py, 16, 16, season === 'winter' ? '#b8b0a4' : '#8a7350');
      for (let i = 0; i < 4; i++) R(c, px + Math.floor(hash(x, y, i) * 14), py + Math.floor(hash(y, x, i) * 14), 2, 1, season === 'winter' ? '#cfc8bd' : '#a08a62');
      break;
    }
    case 'w': {
      R(c, px, py, 16, 16, season === 'winter' ? '#8fb3c9' : '#2471a3');
      break;
    }
    case 's': {
      R(c, px, py, 16, 16, '#c9b27a');
      for (let i = 0; i < 4; i++) R(c, px + Math.floor(hash(x, y, i) * 15), py + Math.floor(hash(y, x, i) * 15), 1, 1, '#a89060');
      break;
    }
    case 'b': {
      R(c, px, py, 16, 16, season === 'winter' ? '#8fb3c9' : '#2471a3');
      R(c, px, py, 16, 16, '#7a5a3a');
      for (let j = 0; j < 4; j++) R(c, px, py + j * 4 + 3, 16, 1, '#5a3f26');
      R(c, px + (x % 2 ? 0 : 15), py, 1, 16, '#4a3320');
      break;
    }
    case 'x': {
      drawTile(c, zone.tiles[y][x + 1] === 'd' || zone.tiles[y][x - 1] === 'd' ? 'g' : 'g', x, y, season, zone);
      R(c, px + 6, py + 2, 4, 13, '#6b4a2b');
      R(c, px + 6, py + 2, 4, 1, '#8a6a44');
      const horiz = zone.tiles[y][x - 1] === 'x' || zone.tiles[y][x + 1] === 'x';
      const vert = zone.tiles[y - 1]?.[x] === 'x' || zone.tiles[y + 1]?.[x] === 'x';
      if (horiz) { R(c, px, py + 5, 16, 2, '#8a6a44'); R(c, px, py + 10, 16, 2, '#7a5a3a'); }
      if (vert) R(c, px + 7, py, 2, 16, '#7a5a3a');
      break;
    }
    case 'r': {
      drawTile(c, 'g', x, y, season, zone);
      for (let i = 0; i < 4; i++) R(c, px + i * 4 + 1, py + 3, 2, 10, '#5a4030');
      R(c, px, py + 5, 16, 1, '#7f8c8d'); R(c, px, py + 10, 16, 1, '#7f8c8d');
      break;
    }
    case 'W': {
      R(c, px, py, 16, 16, '#5a3d2a');
      for (let j = 0; j < 4; j++) { R(c, px, py + j * 4, 16, 3, j % 2 ? '#6b4a2b' : '#634428'); R(c, px, py + j * 4 + 3, 16, 1, '#3a2618'); }
      break;
    }
    case 'f': {
      const hay = zone.floor === 'hay';
      R(c, px, py, 16, 16, hay ? '#a88a4a' : '#8a6a44');
      if (hay) { for (let i = 0; i < 7; i++) R(c, px + Math.floor(hash(x, y, i) * 14), py + Math.floor(hash(y, x, i) * 15), 3, 1, i % 2 ? '#c9a95a' : '#8a6f38'); }
      else { R(c, px, py + 7, 16, 1, '#6b5034'); R(c, px, py + 15, 16, 1, '#6b5034'); R(c, px + ((y % 2) ? 5 : 11), py, 1, 7, '#6b5034'); R(c, px + ((y % 2) ? 11 : 4), py + 8, 1, 7, '#6b5034'); }
      break;
    }
    default: R(c, px, py, 16, 16, '#ff00ff');
  }
}

// ---------------- characters ----------------
export function drawCharacter(c, x, y, o) {
  // x,y = foot center in px. o: { facing, phase, moving, shirt, pants, skirt, hair, cap, kerchief, commissar, player, swing }
  const f = o.facing || 'down';
  const step = o.moving ? Math.sin(o.phase) : 0;
  const bob = o.moving ? Math.abs(step) * 1 : 0;
  const top = y - 22 - bob;
  c.save();
  c.globalAlpha = 0.28; c.fillStyle = '#000'; c.beginPath(); c.ellipse(x, y, 6, 2.2, 0, 0, Math.PI * 2); c.fill(); c.globalAlpha = 1;
  const behind = o.swing && f === 'up';
  if (behind) drawTool(c, x, top, f, o.swing);
  // legs or skirt
  if (o.skirt) {
    R(c, x - 5, top + 13, 10, 7, o.skirt); R(c, x - 6, top + 17, 12, 3, o.skirt);
    R(c, x - 3 + (step > 0 ? 1 : 0), y - 2, 2, 2, '#2a1a10'); R(c, x + 1 - (step < 0 ? 1 : 0), y - 2, 2, 2, '#2a1a10');
  } else {
    const l = step * 2;
    R(c, x - 4, top + 14 + Math.max(0, -l), 3, 6 - Math.max(0, -l), o.pants || '#333');
    R(c, x + 1, top + 14 + Math.max(0, l), 3, 6 - Math.max(0, l), o.pants || '#333');
    R(c, x - 4, y - 2, 3, 2, '#1a1a1a'); R(c, x + 1, y - 2, 3, 2, '#1a1a1a');
  }
  // body
  const coat = o.commissar ? 3 : 0;
  R(c, x - 5, top + 7, 10, 8 + coat, o.shirt);
  R(c, x - 5, top + 13, 10, 1, '#2a1a10'); // belt
  if (o.commissar) { R(c, x - 1, top + 7, 1, 7, '#2a1a10'); R(c, x - 5, top + 7, 10, 1, '#5d6630'); }
  if (o.player) R(c, x - 6, top + 9, 1, 3, '#c0392b');
  // arms
  const arm = o.moving ? step * 1.5 : 0;
  if (f !== 'right') R(c, x - 7, top + 8 + arm, 2, 6, o.shirt);
  if (f !== 'left') R(c, x + 5, top + 8 - arm, 2, 6, o.shirt);
  R(c, x - 7, top + 13 + arm, 2, 2, '#e8b88a'); R(c, x + 5, top + 13 - arm, 2, 2, '#e8b88a');
  // head
  R(c, x - 4, top, 8, 8, '#e8b88a');
  if (f === 'down') { R(c, x - 2, top + 4, 1, 1, '#2a1a10'); R(c, x + 1, top + 4, 1, 1, '#2a1a10'); if (o.beard) R(c, x - 3, top + 6, 6, 2, o.hair); }
  if (f === 'left') R(c, x - 3, top + 4, 1, 1, '#2a1a10');
  if (f === 'right') R(c, x + 2, top + 4, 1, 1, '#2a1a10');
  // hair / headwear
  if (o.kerchief) {
    R(c, x - 5, top - 1, 10, 4, o.kerchief); R(c, x - 5, top + 2, 1, 4, o.kerchief); R(c, x + 4, top + 2, 1, 4, o.kerchief);
    if (f === 'up') R(c, x - 4, top, 8, 7, o.kerchief);
    R(c, x - 1, top + 7, 2, 1, o.kerchief);
  } else {
    R(c, x - 4, top - 1, 8, 3, o.hair || '#3a2a1a');
    if (f === 'up') R(c, x - 4, top, 8, 7, o.hair || '#3a2a1a');
  }
  if (o.commissar) {
    // budenovka: pointed cloth helmet with a red star
    R(c, x - 5, top - 2, 10, 4, o.cap); R(c, x - 3, top - 4, 6, 2, o.cap); R(c, x - 1, top - 6, 2, 2, o.cap);
    if (f !== 'up') R(c, x - 1, top - 1, 2, 2, '#c0392b');
  } else if (o.cap) {
    R(c, x - 5, top - 2, 10, 3, o.cap);
    if (f === 'down') R(c, x - 5, top + 1, 10, 1, '#1a1a1a');
    if (o.player && f !== 'up') R(c, x - 1, top - 1, 2, 1, '#c0392b');
  }
  if (o.swing && !behind) drawTool(c, x, top, f, o.swing);
  c.restore();
}

function drawTool(c, x, top, f, sw) {
  const p = Math.min(1, sw.t / sw.dur);
  const ease = 1 - (1 - p) * (1 - p);
  const base = { down: Math.PI / 2, up: -Math.PI / 2, left: Math.PI, right: 0 }[f];
  const ang = base - 1.2 + ease * 2.0;
  const hx = x + (f === 'left' ? -5 : f === 'right' ? 5 : 4), hy = top + 11;
  const len = sw.tool === 'rod' ? 16 : 10;
  const ex = hx + Math.cos(ang) * len, ey = hy + Math.sin(ang) * len;
  c.save();
  c.strokeStyle = '#7a5230'; c.lineWidth = 2; c.lineCap = 'square';
  c.beginPath(); c.moveTo(hx, hy); c.lineTo(ex, ey); c.stroke();
  const head = { hoe: '#9aa0a6', axe: '#b0b6bb', pickaxe: '#8a9096', sickle: '#d0d6db', can: '#5b7a8a', seed: '#c9a66b', rod: '#7a5230' }[sw.tool] || '#aaa';
  c.fillStyle = head;
  if (sw.tool === 'can') { c.fillRect(Math.round(ex) - 3, Math.round(ey) - 2, 6, 5); c.fillStyle = '#7fb3d5'; if (p > 0.4) c.fillRect(Math.round(ex) + 2, Math.round(ey) + 3, 1, 3); }
  else if (sw.tool === 'sickle') { c.beginPath(); c.arc(ex, ey, 4, ang - 2, ang + 0.5); c.strokeStyle = head; c.stroke(); }
  else if (sw.tool === 'seed') { for (let i = 0; i < 3; i++) c.fillRect(Math.round(ex + i * 2 - 2), Math.round(ey + p * 6 + i), 1, 1); }
  else if (sw.tool === 'rod') { c.strokeStyle = '#ddd'; c.lineWidth = 1; c.beginPath(); c.moveTo(ex, ey); c.lineTo(ex + Math.cos(base) * 10, ey + Math.sin(base) * 10 + 6); c.stroke(); }
  else { const nx = -Math.sin(ang), ny = Math.cos(ang); c.fillRect(Math.round(ex - nx * 3) - 1, Math.round(ey - ny * 3) - 1, 3, 3); c.fillRect(Math.round(ex + nx * 2) - 1, Math.round(ey + ny * 2) - 1, 2, 2); }
  c.restore();
}

// ---------------- animals ----------------
export function drawAnimal(c, x, y, a, s, t) {
  c.save();
  c.globalAlpha = 0.25; c.fillStyle = '#000'; c.beginPath(); c.ellipse(x, y, a.kind === 'cow' ? 9 : 4, 2, 0, 0, Math.PI * 2); c.fill(); c.globalAlpha = 1;
  const flip = s.facing === 'left' ? -1 : 1;
  const legs = Math.sin(s.phase) > 0 ? 1 : 0;
  if (a.kind === 'cow') {
    R(c, x - 7, y - 4, 2, 4 - legs, '#4a3a2a'); R(c, x + 5, y - 4, 2, 4 - (1 - legs), '#4a3a2a'); R(c, x - 3, y - 4, 2, 4, '#4a3a2a'); R(c, x + 2, y - 4, 2, 4, '#4a3a2a');
    R(c, x - 8, y - 12, 16, 9, a.id === 'burka' ? '#7a4a2a' : '#eeeae0');
    R(c, x - 5, y - 11, 5, 4, a.id === 'burka' ? '#5a3a1a' : '#6b4a2b'); R(c, x + 2, y - 8, 4, 3, a.id === 'burka' ? '#5a3a1a' : '#6b4a2b');
    const hx = x + flip * 9;
    R(c, hx - 3, y - 14, 6, 6, a.id === 'burka' ? '#7a4a2a' : '#eeeae0'); R(c, hx - 2, y - 10, 4, 2, '#e8a0a0');
    R(c, hx - 4, y - 15, 1, 2, '#ddd'); R(c, hx + 3, y - 15, 1, 2, '#ddd');
    R(c, hx + flip - 1, y - 13, 1, 1, '#111');
  } else {
    const bob = Math.sin(t * 8 + x) > 0.7 ? 1 : 0;
    R(c, x - 3, y - 7, 7, 5, a.id === 'pestr' ? '#a0703a' : '#f4f0e8');
    R(c, x + flip * 3 - 1, y - 10 + bob, 3, 4, a.id === 'pestr' ? '#a0703a' : '#f4f0e8');
    R(c, x + flip * 3, y - 11 + bob, 2, 1, '#c0392b');
    R(c, x + flip * 5 - (flip < 0 ? 1 : 0), y - 9 + bob, 1, 1, '#e8a33a');
    R(c, x - 1, y - 2, 1, 2, '#e8a33a'); R(c, x + 1, y - 2, 1, 2, '#e8a33a');
  }
  if (a.product) { R(c, x - 1, y - 22, 3, 3, '#f1c40f'); R(c, x, y - 23, 1, 1, '#fff'); }
  c.restore();
}

// ---------------- tractor ----------------
export function drawTractor(c, x, y, t, time, driving) {
  c.save();
  c.globalAlpha = 0.3; c.fillStyle = '#000'; c.beginPath(); c.ellipse(x, y, 14, 3, 0, 0, Math.PI * 2); c.fill(); c.globalAlpha = 1;
  const shake = driving ? (Math.sin(time * 40) > 0 ? 1 : 0) : 0;
  const body = t.repaired ? '#4a5a3a' : '#6a6a5a';
  R(c, x - 12, y - 12 - shake, 10, 12, '#1a1a1a'); R(c, x - 11, y - 11 - shake, 8, 10, '#2a2a2a'); R(c, x - 8, y - 7 - shake, 2, 2, '#888');
  R(c, x + 6, y - 7, 6, 7, '#1a1a1a'); R(c, x + 8, y - 5, 2, 2, '#777');
  R(c, x - 4, y - 14 - shake, 16, 8, body); R(c, x + 4, y - 16 - shake, 8, 4, body);
  R(c, x + 10, y - 22 - shake, 2, 8, '#2a2a2a');
  R(c, x + 6, y - 12 - shake, 3, 3, '#c0392b');
  R(c, x - 6, y - 16 - shake, 4, 3, '#3a3a3a');
  if (!t.repaired) { R(c, x + 2, y - 18, 1, 1, '#c0392b'); R(c, x - 2, y - 6, 3, 1, '#8b4513'); }
  c.restore();
}

// ---------------- props ----------------
export function drawTree(c, o, season, t, stump) {
  const x = o.x * TILE + 8, y = o.y * TILE + 15;
  c.save();
  c.globalAlpha = 0.25; c.fillStyle = '#000'; c.beginPath(); c.ellipse(x, y, 7, 2.5, 0, 0, Math.PI * 2); c.fill(); c.globalAlpha = 1;
  const sway = Math.round(Math.sin(t * 1.3 + o.x * 0.7 + o.y) * 0.8);
  if (o.kind === 'birch') {
    R(c, x - 2, y - 18, 4, 18, '#eeeae0');
    for (let i = 0; i < 4; i++) R(c, x - 2 + (i % 2) * 2, y - 16 + i * 4, 2, 1, '#2a2a2a');
    if (stump) { c.restore(); return; }
    const leaf = { spring: ['#7cc055', '#5f9e3f'], summer: ['#5aa03a', '#3f7f2a'], autumn: ['#e6b422', '#c98a1a'], winter: [null, null] }[season];
    if (leaf[0]) {
      for (const [dx, dy, r] of [[-5, -24, 6], [5, -25, 6], [0, -31, 7], [-3, -19, 5], [4, -19, 5]]) { c.fillStyle = leaf[1]; c.beginPath(); c.arc(x + dx + sway, y + dy + 1, r, 0, 6.3); c.fill(); }
      for (const [dx, dy, r] of [[-5, -25, 5], [5, -26, 5], [0, -32, 6]]) { c.fillStyle = leaf[0]; c.beginPath(); c.arc(x + dx + sway, y + dy, r, 0, 6.3); c.fill(); }
    } else {
      c.strokeStyle = '#5a4a3a'; c.lineWidth = 1;
      for (const [dx, dy] of [[-6, -28], [6, -27], [0, -34], [-4, -22], [5, -21]]) { c.beginPath(); c.moveTo(x, y - 16); c.lineTo(x + dx + sway, y + dy); c.stroke(); }
    }
  } else {
    R(c, x - 2, y - 8, 4, 8, '#5a3a22');
    if (stump) { c.restore(); return; }
    const dark = season === 'winter' ? '#2f5a3a' : '#2c5a2a', light = season === 'winter' ? '#e8f0f4' : '#3f7a35';
    for (let i = 0; i < 4; i++) {
      const w = 14 - i * 3, yy = y - 10 - i * 7;
      c.fillStyle = dark; c.beginPath(); c.moveTo(x - w / 2 - 1 + sway * (i / 3), yy + 2); c.lineTo(x + w / 2 + 1 + sway * (i / 3), yy + 2); c.lineTo(x + sway * (i / 3), yy - 9); c.fill();
      R(c, x - w / 2 + 2 + sway * (i / 3), yy, w - 4, 1, light);
    }
  }
  c.restore();
}

// Tall feather-grass and hay on an unmown meadow tile; stubble when mown.
const MEADOW = { spring: ['#7fb24e', '#9ac25a', '#e8d8a8'], summer: ['#a8a84a', '#c8b85a', '#e8e0c0'], autumn: ['#b89a4a', '#a8823a', '#d8c890'] };
export function drawMeadow(c, tx, ty, season, grown, t) {
  const x = tx * TILE, y = ty * TILE;
  if (season === 'winter') return;
  const col = MEADOW[season];
  if (!grown) { for (let i = 0; i < 6; i++) R(c, x + 1 + Math.floor(hash(tx, ty, i) * 14), y + 9 + Math.floor(hash(ty, tx, i) * 6), 1, 2, col[2]); return; }
  for (let i = 0; i < 7; i++) {
    const hx = x + 1 + Math.floor(hash(tx, ty, i + 20) * 14), h = 7 + Math.floor(hash(ty, tx, i + 20) * 6);
    const sway = Math.round(Math.sin(t * 1.8 + tx * 0.7 + i) * 1);
    R(c, hx + sway, y + 15 - h, 1, h, i % 2 ? col[0] : col[1]);
    if (i % 3 === 0) R(c, hx + sway, y + 14 - h, 1, 2, col[2]); // feather-grass plume
  }
}

export function drawDebris(c, type, tx, ty, extra) {
  const x = tx * TILE, y = ty * TILE;
  if (type === 'hive') { drawHive(c, x, y, extra); return; }
  if (type === 'rock') {
    R(c, x + 2, y + 6, 12, 9, '#6f6f6f'); R(c, x + 3, y + 4, 9, 4, '#8a8a8a'); R(c, x + 4, y + 5, 3, 2, '#a5a5a5'); R(c, x + 2, y + 14, 12, 1, '#4a4a4a');
  } else if (type === 'stump') {
    R(c, x + 3, y + 7, 10, 8, '#6b4a2b'); R(c, x + 3, y + 5, 10, 4, '#a07a4a'); R(c, x + 6, y + 6, 4, 2, '#7a5a3a'); R(c, x + 1, y + 13, 3, 2, '#5a3a22'); R(c, x + 12, y + 13, 3, 2, '#5a3a22');
  } else if (type === 'scarecrow') {
    R(c, x + 7, y - 6, 2, 21, '#7a5230');            // post
    R(c, x + 1, y - 1, 14, 2, '#7a5230');            // cross-bar
    R(c, x + 3, y - 2, 10, 8, '#8b251a');            // red shirt
    R(c, x + 6, y + 6, 4, 6, '#3a3a5a');             // trousers
    R(c, x + 5, y - 11, 6, 6, '#e8d8a8');            // sack head
    R(c, x + 4, y - 12, 8, 2, '#d4b04a'); R(c, x + 6, y - 14, 4, 2, '#d4b04a'); // straw hat
    R(c, x + 6, y - 9, 1, 1, '#2a1a10'); R(c, x + 9, y - 9, 1, 1, '#2a1a10');
    R(c, x + 1, y + 1, 2, 2, '#d4b04a'); R(c, x + 13, y + 1, 2, 2, '#d4b04a'); // straw hands
    R(c, x + 4, y + 14, 8, 1, 'rgba(0,0,0,0.25)');
  } else {
    for (let i = 0; i < 5; i++) R(c, x + 3 + i * 2, y + 8 - (i % 2) * 3, 1, 7 + (i % 2) * 3, i % 2 ? '#6a8a2a' : '#4f7a22');
    R(c, x + 7, y + 4, 2, 2, '#d4c24a');
  }
}

export function drawCrop(c, s, tx, ty, t, season) {
  if (!s.crop) return;
  const x = tx * TILE + 8, y = ty * TILE + 14;
  const crop = s.crop;
  const def = CROPS[crop.type];
  const stage = crop.ready ? 3 : crop.age === 0 ? 0 : crop.age < def.days / 2 ? 1 : 2;
  const sway = Math.round(Math.sin(t * 2 + tx * 0.9 + ty * 0.4) * (stage >= 2 ? 1 : 0));
  if (stage === 0) {
    // freshly sown: a raked-up mound with pale seed husks and a first green tip
    R(c, x - 5, y - 4, 10, 3, '#5a3f2a'); R(c, x - 4, y - 5, 8, 1, '#6e5036'); R(c, x - 5, y - 1, 10, 1, '#140e0a');
    R(c, x - 3, y - 4, 2, 1, '#f0dca0'); R(c, x + 1, y - 3, 2, 1, '#f0dca0'); R(c, x - 1, y - 5, 2, 1, '#e6cf8e');
    R(c, x + 3, y - 5, 1, 1, '#f0dca0');
    R(c, x, y - 7, 1, 2, '#7fc23a'); R(c, x + 1, y - 8, 1, 1, '#9ad44a');
    return;
  }
  if (stage === 1) { R(c, x - 1, y - 5, 2, 4, def.leaf); R(c, x - 3, y - 6, 2, 2, def.leaf); R(c, x + 1, y - 7, 2, 2, def.leaf); return; }
  const grain = ['wheat', 'rye', 'barley', 'millet'].includes(crop.type);
  if (grain) {
    for (let i = -2; i <= 2; i++) {
      R(c, x + i * 2 + sway, y - 11, 1, 10, def.leaf);
      if (stage === 3) R(c, x + i * 2 + sway, y - 14 - (i % 2), 1, 4, def.color);
    }
  } else if (crop.type === 'sunflower') {
    R(c, x - 1 + sway, y - 16, 2, 15, def.leaf); R(c, x - 4, y - 8, 3, 2, def.leaf); R(c, x + 1, y - 10, 3, 2, def.leaf);
    if (stage === 3) { R(c, x - 4 + sway, y - 21, 8, 7, def.color); R(c, x - 2 + sway, y - 19, 4, 3, '#5a3a1a'); } else R(c, x - 2 + sway, y - 18, 4, 3, '#7a9a3a');
  } else if (crop.type === 'cabbage') {
    const r = stage === 3 ? 6 : 4;
    c.fillStyle = def.leaf; c.beginPath(); c.arc(x, y - r, r, 0, 6.3); c.fill();
    c.fillStyle = def.color; c.beginPath(); c.arc(x, y - r, r - 2, 0, 6.3); c.fill();
  } else if (crop.type === 'pumpkin') {
    R(c, x - 6, y - 6, 12, 2, def.leaf); R(c, x - 5, y - 9, 4, 4, def.leaf); R(c, x + 2, y - 8, 4, 4, def.leaf);
    if (stage === 3) { R(c, x - 4, y - 7, 9, 6, def.color); R(c, x - 3, y - 8, 7, 1, def.color); R(c, x - 1, y - 7, 1, 6, '#c0601a'); R(c, x, y - 10, 1, 3, '#5a7a2a'); }
    else R(c, x - 1, y - 5, 3, 3, '#e8c040');
  } else if (crop.type === 'peas' || crop.type === 'cucumber') {
    // vines on a little stake
    R(c, x, y - 13, 1, 12, '#8a6a44');
    for (let j = 0; j < 4; j++) R(c, x - 3 + (j % 2) * 4 + sway, y - 12 + j * 3, 3, 2, def.leaf);
    if (stage === 3) for (let j = 0; j < 3; j++) R(c, x - 3 + (j % 2) * 5, y - 10 + j * 3, crop.type === 'peas' ? 2 : 2, crop.type === 'peas' ? 3 : 4, def.color);
  } else if (crop.type === 'buckwheat') {
    for (let i = -2; i <= 2; i++) { R(c, x + i * 2 + sway, y - 10, 1, 9, '#a0584a'); R(c, x + i * 2 - 1 + sway, y - 12 + (i % 2), 3, 2, stage === 3 ? '#8a5a3a' : def.color); }
  } else if (crop.type === 'flax') {
    for (let i = -2; i <= 2; i++) { R(c, x + i * 2 + sway, y - 10, 1, 9, def.leaf); if (stage === 3) R(c, x + i * 2 - 1 + sway, y - 12, 3, 2, def.color); }
  } else {
    // potato, beet, turnip: leafy tops; ripe shows a bit of the root
    R(c, x - 4, y - 7, 3, 4, def.leaf); R(c, x + 1, y - 8, 3, 5, def.leaf); R(c, x - 1, y - 10, 3, 5, def.leaf);
    if (stage === 3) { R(c, x - 2, y - 3, 5, 3, def.color); if (crop.type === 'turnip') R(c, x - 2, y - 4, 5, 1, '#9a5ab0'); }
  }
  if (stage === 3 && Math.sin(t * 3 + tx * 1.7 + ty) > 0.92) { R(c, x + 3, y - 16, 1, 3, '#fff'); R(c, x + 2, y - 15, 3, 1, '#fff'); }
}

// A straw skep on a stand; a full comb shows a drip of honey.
function drawHive(c, x, y, honey) {
  R(c, x + 3, y + 12, 10, 3, '#5a3a22');
  R(c, x + 3, y + 4, 10, 8, '#c8a04a'); R(c, x + 4, y + 2, 8, 2, '#c8a04a'); R(c, x + 6, y + 1, 4, 1, '#c8a04a');
  for (let j = y + 4; j < y + 12; j += 2) R(c, x + 3, j, 10, 1, '#a8802a');
  R(c, x + 7, y + 9, 2, 3, '#2a1a10');
  if (honey) R(c, x + 11, y + 10, 2, 3, '#f1a40f');
}

export function drawForage(c, id, tx, ty) {
  const x = tx * TILE, y = ty * TILE;
  if (id === 'mushroom') { R(c, x + 7, y + 9, 3, 5, '#eee4cc'); R(c, x + 5, y + 6, 7, 4, '#8a4a1a'); R(c, x + 6, y + 6, 2, 1, '#b06a3a'); }
  else if (id === 'tulip') { R(c, x + 7, y + 7, 1, 7, '#4f8a33'); R(c, x + 5, y + 10, 2, 3, '#5f9a3a'); R(c, x + 6, y + 4, 4, 4, '#d0312b'); R(c, x + 6, y + 3, 1, 2, '#e04a3a'); R(c, x + 9, y + 3, 1, 2, '#e04a3a'); }
  else if (id === 'thyme') { for (const [dx, dy] of [[4, 10], [7, 9], [10, 10], [6, 12], [9, 12]]) { R(c, x + dx, y + dy, 2, 3, '#5a7a4a'); R(c, x + dx, y + dy - 1, 2, 1, '#b07ac0'); } }
  else if (id === 'rosehip') { R(c, x + 4, y + 8, 8, 5, '#5a6a3a'); for (const [dx, dy] of [[4, 7], [8, 6], [11, 9], [6, 11]]) R(c, x + dx, y + dy, 2, 2, '#d0402a'); }
  else { for (const [dx, dy] of [[5, 9], [8, 8], [10, 10], [7, 11]]) R(c, x + dx, y + dy, 2, 2, '#c0392b'); R(c, x + 6, y + 6, 4, 2, '#3f7a35'); }
}

function windowFrame(c, x, y, lit) {
  R(c, x - 1, y - 2, 8, 10, '#ecf0f1'); R(c, x, y - 3, 6, 1, '#2e6fb0'); R(c, x + 2, y - 4, 2, 1, '#2e6fb0');
  R(c, x, y, 6, 6, lit ? '#f7d774' : '#2c3e50'); R(c, x + 2, y, 1, 6, '#ecf0f1'); R(c, x, y + 2, 6, 1, '#ecf0f1');
  R(c, x - 1, y + 6, 8, 1, '#2e6fb0');
}

export function drawBuilding(c, o, season, night, electrified) {
  const x = o.x * TILE, y = o.y * TILE, w = o.w * TILE, h = o.h * TILE;
  const roofH = Math.round(h * 0.55);
  const wallY = y + roofH - 2, wallH = h - roofH + 2;
  const styles = {
    isba:      { wall: ['#6b4a2b', '#5a3d22'], roof: ['#7a4a2a', '#5f3920'], log: true },
    barn:      { wall: ['#7a2e1f', '#6a2518'], roof: ['#6a6a6a', '#555'], plank: true },
    selpo:     { wall: ['#d4b06a', '#c49f5a'], roof: ['#3f6f4a', '#2f5a3a'] },
    selsoviet: { wall: ['#d8d0bc', '#c8c0ac'], roof: ['#8b251a', '#6f1d14'] },
    workshop:  { wall: ['#8b4a3a', '#7a3f30'], roof: ['#6a6f73', '#55595c'], brick: true },
    readinghut:{ wall: ['#6b4a2b', '#5a3d22'], roof: ['#4a6a7a', '#3a5a6a'], log: true },
  };
  const s = styles[o.style] || styles.isba;
  c.save();
  c.globalAlpha = 0.3; R(c, x + 2, y + h - 2, w, 4, '#000'); c.globalAlpha = 1;
  // walls
  R(c, x, wallY, w, wallH, s.wall[0]);
  if (s.log) for (let j = wallY; j < y + h; j += 4) { R(c, x, j + 3, w, 1, '#3a2618'); R(c, x - 1, j, 2, 3, '#7a5a3a'); R(c, x + w - 1, j, 2, 3, '#7a5a3a'); }
  if (s.plank) for (let i = x; i < x + w; i += 4) R(c, i, wallY, 1, wallH, s.wall[1]);
  if (s.brick) for (let j = wallY, r = 0; j < y + h; j += 3, r++) { R(c, x, j, w, 1, s.wall[1]); for (let i = x + (r % 2) * 4; i < x + w; i += 8) R(c, i, j, 1, 3, s.wall[1]); }
  // roof (front-facing slope seen from above) with overhang
  R(c, x - 3, y - 8, w + 6, roofH + 8, s.roof[0]);
  for (let j = y - 6; j < y + roofH; j += 4) R(c, x - 3, j, w + 6, 1, s.roof[1]);
  R(c, x - 3, y + roofH - 1, w + 6, 2, '#2a1a10');
  R(c, x - 3, y - 8, w + 6, 2, s.roof[1]);
  if (season === 'winter') { R(c, x - 3, y - 8, w + 6, Math.round(roofH * 0.6), '#eef4f8'); R(c, x - 3, y - 8 + Math.round(roofH * 0.6), w + 6, 1, '#c6d3de'); }
  if (o.style === 'isba' || o.style === 'workshop' || o.style === 'readinghut') { R(c, x + w - 14, y - 14, 6, 10, '#8b3a2a'); R(c, x + w - 15, y - 15, 8, 2, '#6a2a1a'); }
  if (o.style === 'selsoviet') { R(c, x + w / 2 - 1, y - 22, 2, 16, '#ccc'); R(c, x + w / 2 + 1, y - 22, 9, 6, '#c0392b'); R(c, x + w / 2 + 3, y - 20, 2, 2, '#f1c40f'); }
  // door
  const dx = (o.doorX - o.x) * TILE + x;
  const doorW = o.style === 'barn' || o.style === 'workshop' ? 14 : 10;
  R(c, dx + 8 - doorW / 2 - 1, y + h - 15, doorW + 2, 15, '#2a1a10');
  R(c, dx + 8 - doorW / 2, y + h - 14, doorW, 14, o.style === 'barn' ? '#5a1f14' : '#4a3020');
  if (doorW > 10) { R(c, dx + 7, y + h - 14, 1, 14, '#2a1a10'); R(c, dx + 8 - doorW / 2, y + h - 10, doorW, 1, '#2a1a10'); }
  R(c, dx + 8 + doorW / 2 - 3, y + h - 7, 1, 1, '#d4af37');
  // windows
  const lit = night && (electrified || o.style === 'isba');
  const wy = wallY + 5;
  for (let i = x + 6; i < x + w - 8; i += 22) { if (Math.abs(i + 3 - (dx + 8)) < 12) continue; windowFrame(c, i, wy, lit); }
  // signboard
  const sign = { selpo: 'СЕЛЬПО', selsoviet: 'СЕЛЬСОВЕТ', workshop: 'МТС', barn: 'КОЛХОЗ', readinghut: 'ИЗБА-ЧИТАЛЬНЯ' }[o.style];
  if (sign) {
    c.font = 'bold 7px "Russo One", "JetBrains Mono", monospace'; c.textAlign = 'center'; c.textBaseline = 'middle';
    const tw = Math.ceil(c.measureText(sign).width) + 6;
    R(c, x + w / 2 - tw / 2, y + roofH - 12, tw, 9, '#8b251a'); R(c, x + w / 2 - tw / 2, y + roofH - 12, tw, 1, '#d4af37'); R(c, x + w / 2 - tw / 2, y + roofH - 4, tw, 1, '#d4af37');
    c.fillStyle = '#f1e4c0'; c.fillText(sign, x + w / 2, y + roofH - 7.5);
  }
  c.restore();
}

export function drawProp(c, o, ctx) {
  const x = o.x * TILE, y = o.y * TILE, w = (o.w || 1) * TILE, h = (o.h || 1) * TILE;
  c.save();
  switch (o.type) {
    case 'bed':
      R(c, x + 1, y + 1, w - 2, h - 1, '#5a3a22'); R(c, x + 3, y + 3, w - 6, 9, '#f4f0e8');
      R(c, x + 2, y + 13, w - 4, h - 15, '#a0281e');
      for (let j = y + 15; j < y + h - 3; j += 6) for (let i = x + 4; i < x + w - 4; i += 6) R(c, i, j, 3, 3, '#d4a03a');
      break;
    case 'stove':
      R(c, x, y + 2, w, h - 2, '#e8e0d0'); R(c, x, y + 2, w, 3, '#f6f2ea'); R(c, x + 2, y - 8, 10, 12, '#ddd5c4');
      R(c, x + w / 2 - 6, y + h - 16, 12, 10, '#2a1a10');
      R(c, x + w / 2 - 4, y + h - 12, 8, 6, ctx.flicker ? '#e67e22' : '#d35400');
      R(c, x + 3, y + h - 6, 6, 3, '#c9bfa8');
      break;
    case 'table':
      R(c, x + 1, y + 2, w - 2, h - 8, '#7a5230'); R(c, x + 1, y + 2, w - 2, 2, '#8f6a44'); R(c, x + 3, y + h - 6, 2, 6, '#5a3a22'); R(c, x + w - 5, y + h - 6, 2, 6, '#5a3a22');
      R(c, x + w / 2 - 3, y - 6, 6, 9, '#d4af37'); R(c, x + w / 2 - 2, y - 8, 4, 2, '#b8941f'); R(c, x + w / 2 + 3, y - 2, 2, 1, '#b8941f');
      break;
    case 'icon':
      R(c, x + 2, y + 2, 12, 13, '#b8941f'); R(c, x + 4, y + 4, 8, 9, '#c9bfa8'); R(c, x + 6, y + 5, 4, 4, '#e0b080'); R(c, x + 5, y + 9, 6, 4, '#3a3a3a');
      break;
    case 'granary': {
      // grain bins with sacks; fill level shows how many days of food are stored
      R(c, x + 1, y + 2, w - 2, h - 3, '#6b4a2b'); R(c, x + 1, y + 2, w - 2, 3, '#8a6a44');
      const lvl = Math.max(0, Math.min(1, (ctx.granary || 0) / 42));
      const fh = Math.round((h - 10) * lvl);
      R(c, x + 3, y + h - 4 - fh, w - 6, fh, '#d9b86c');
      for (let i = 0; i < 3; i++) R(c, x + 4 + i * 9, y + h - 6, 7, 6, '#c9b27a');
      R(c, x + 3, y + 5, w - 6, 1, '#4a3020');
      break;
    }
    case 'chest':
      R(c, x + 1, y + 4, 14, 11, '#6b4a2b'); R(c, x + 1, y + 4, 14, 3, '#8a6a44'); R(c, x + 7, y + 7, 2, 3, '#d4af37');
      break;
    case 'trough':
      R(c, x, y + 4, w, 10, '#5a3a22'); R(c, x + 2, y + 6, w - 4, 5, ctx.fed ? '#c9a95a' : '#3a2618');
      break;
    case 'haybale':
      R(c, x + 1, y + 3, 14, 12, '#d4b04a'); R(c, x + 1, y + 7, 14, 1, '#a88a3a'); R(c, x + 1, y + 11, 14, 1, '#a88a3a');
      break;
    case 'counter':
      R(c, x, y + 2, w, h - 2, '#7a5230'); R(c, x, y + 2, w, 3, '#9a7048');
      R(c, x + 8, y - 4, 8, 6, '#d4af37'); R(c, x + 24, y - 3, 6, 5, '#c0392b'); R(c, x + 40, y - 5, 10, 7, '#e8e0d0'); R(c, x + 56, y - 3, 5, 5, '#3f7a35');
      break;
    case 'shelf':
      R(c, x, y, w, h, '#5a3a22');
      for (let i = x + 2; i < x + w - 3; i += 5) { R(c, i, y + 3, 3, 4, ['#c0392b', '#d4af37', '#2e6fb0', '#e8e0d0'][(i / 5) % 4 | 0]); R(c, i, y + 10, 3, 4, ['#3f7a35', '#e8e0d0', '#c0392b', '#d4af37'][(i / 5) % 4 | 0]); }
      break;
    case 'assembly':
      R(c, x, y + 2, w, h - 4, '#8b251a'); R(c, x, y + 2, w, 2, '#c0392b'); R(c, x, y + h - 4, w, 2, '#5a1a12');
      for (let i = x + 6; i < x + w; i += 18) { R(c, i, y + 6, 6, 8, '#f4f0e8'); R(c, i + 1, y + 7, 4, 1, '#555'); R(c, i + 1, y + 9, 4, 1, '#555'); }
      break;
    case 'banner': {
      R(c, x, y + 1, w, h - 2, '#c0392b'); R(c, x, y + 1, w, 1, '#d4af37'); R(c, x, y + h - 2, w, 1, '#d4af37');
      c.font = 'bold 6px "Russo One", monospace'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#f1c40f';
      c.fillText(ctx.indoor ? '★ СЛАВА ТРУДУ ★' : 'ВПЕРЁД!', x + w / 2, y + h / 2 + 0.5);
      if (!ctx.indoor) { R(c, x, y + h - 1, 2, 6, '#5a3a22'); R(c, x + w - 2, y + h - 1, 2, 6, '#5a3a22'); }
      break;
    }
    case 'bench':
      R(c, x, y + 6, w, 5, '#7a5230'); R(c, x + 2, y + 11, 2, 4, '#5a3a22'); R(c, x + w - 4, y + 11, 2, 4, '#5a3a22');
      break;
    case 'workbench':
      R(c, x, y + 4, w, h - 6, '#7a5230'); R(c, x, y + 4, w, 3, '#9a7048'); R(c, x + 2, y + h - 3, 3, 3, '#5a3a22'); R(c, x + w - 5, y + h - 3, 3, 3, '#5a3a22');
      R(c, x + 8, y + 1, 10, 3, '#888'); R(c, x + 24, y, 3, 6, '#7a5230'); R(c, x + 22, y, 7, 2, '#999'); R(c, x + 40, y + 2, 12, 2, '#b0b6bb');
      break;
    case 'engine':
      R(c, x + 2, y + 6, w - 4, h - 8, '#4a4f54'); R(c, x + 4, y + 2, w - 8, 6, '#5f666c'); for (let i = x + 6; i < x + w - 6; i += 5) R(c, i, y + 3, 3, 3, '#2f3438');
      break;
    case 'barrels':
      for (let i = 0; i < (o.w || 1); i++) { R(c, x + i * 16 + 2, y + 1, 12, 14, '#2c3e50'); R(c, x + i * 16 + 2, y + 4, 12, 1, '#1a252f'); R(c, x + i * 16 + 2, y + 10, 12, 1, '#1a252f'); R(c, x + i * 16 + 4, y + 1, 8, 2, '#34495e'); }
      break;
    case 'wagon':
      R(c, x, y + h - 4, w, 2, '#2a2a2a'); R(c, x + 4, y + h - 5, 6, 5, '#111'); R(c, x + w - 10, y + h - 5, 6, 5, '#111');
      R(c, x, y - 6, w, h, '#8b251a'); R(c, x, y - 6, w, 2, '#a0301f'); for (let i = x + 4; i < x + w; i += 6) R(c, i, y - 4, 1, h - 4, '#6f1d14');
      R(c, x + w / 2 - 6, y - 2, 12, 12, '#5a1a12'); R(c, x + w / 2 - 2, y + 2, 4, 4, '#f1c40f');
      break;
    case 'telegraph':
      R(c, x + 7, y - 14, 2, 30, '#5a3a22'); R(c, x + 3, y - 12, 10, 2, '#5a3a22'); R(c, x + 3, y - 14, 2, 2, '#ddd'); R(c, x + 11, y - 14, 2, 2, '#ddd');
      R(c, x + 3, y + 2, 10, 8, '#2c3e50'); R(c, x + 4, y + 3, 8, 3, ctx.unread ? (ctx.blink ? '#f1c40f' : '#c0392b') : '#555');
      break;
    case 'well':
      R(c, x, y + 4, 16, 11, '#7f8c8d'); R(c, x + 2, y + 6, 12, 6, '#1a3a5a'); R(c, x, y + 4, 16, 2, '#95a5a6');
      R(c, x, y - 10, 2, 15, '#5a3a22'); R(c, x + 14, y - 10, 2, 15, '#5a3a22'); R(c, x - 2, y - 12, 20, 3, '#7a4a2a');
      break;
    case 'tractorshed':
      R(c, x, y, w, h, '#8a8478'); for (let i = 0; i < w; i += 16) R(c, x + i, y, 1, h, '#7a7468'); R(c, x, y, w, 1, '#6a6458');
      break;
    case 'hive':
      drawHive(c, x, y, true);
      break;
    case 'kurgan': {
      // a low grassy burial mound with a robbers' trench in its flank
      const gr = ctx.season === 'winter' ? ['#e6eef4', '#c6d3de'] : ctx.season === 'autumn' ? ['#a09040', '#8a7a34'] : ['#6a9a3e', '#5a8a34'];
      c.fillStyle = gr[1]; c.beginPath(); c.ellipse(x + w / 2, y + h - 6, w / 2, h / 2 + 2, 0, Math.PI, 0); c.fill();
      c.fillStyle = gr[0]; c.beginPath(); c.ellipse(x + w / 2, y + h - 6, w / 2 - 4, h / 2 - 2, 0, Math.PI, 0); c.fill();
      R(c, x, y + h - 6, w, 3, gr[1]);
      R(c, x + w / 2 + 8, y + h - 16, 10, 6, '#5a4030'); R(c, x + w / 2 + 9, y + h - 15, 8, 2, '#3a2a1a');
      break;
    }
    case 'stonebaba':
      // a Polovtsian stone figure, hands on its belly, facing east
      R(c, x + 4, y - 10, 8, 24, '#8a8478'); R(c, x + 5, y - 13, 6, 4, '#9a9488'); R(c, x + 6, y - 9, 1, 1, '#5a5448'); R(c, x + 9, y - 9, 1, 1, '#5a5448');
      R(c, x + 5, y + 1, 6, 2, '#6a6458'); R(c, x + 4, y + 13, 8, 2, 'rgba(0,0,0,0.25)');
      break;
    case 'haystack':
      R(c, x + 2, y + 6, w - 4, h - 7, '#c8a440'); R(c, x + 5, y + 1, w - 10, 6, '#d4b04a'); R(c, x + 10, y - 3, w - 20, 5, '#d4b04a');
      for (let i = x + 4; i < x + w - 4; i += 5) R(c, i, y + 8, 1, h - 10, '#a88a3a');
      R(c, x + w / 2, y - 7, 1, 6, '#5a3a22');
      break;
    case 'dungheap':
      R(c, x + 1, y + 7, 14, 8, '#4a3420'); R(c, x + 3, y + 4, 10, 4, ctx.manure ? '#5a4028' : '#3a2a1a'); R(c, x + 5, y + 8, 2, 1, '#6a5030'); R(c, x + 10, y + 10, 2, 1, '#6a5030');
      R(c, x + 12, y - 4, 1, 12, '#7a5230'); R(c, x + 10, y - 5, 5, 2, '#9aa0a6');
      break;
    case 'noticeboard': {
      R(c, x + 2, y - 6, w - 4, h + 2, '#7a5230'); R(c, x + 4, y - 4, w - 8, h - 2, '#a07a4a');
      const n = ctx.requests || 0;
      for (let i = 0; i < Math.max(1, n); i++) R(c, x + 6 + i * 7, y - 2 + (i % 2), 5, 7, n ? '#f4f0e8' : '#c9bfa8');
      if (n) R(c, x + 7, y - 2, 3, 1, '#c0392b');
      break;
    }
    case 'blackboard':
      R(c, x, y + 1, w, h + 4, '#5a3a22'); R(c, x + 2, y + 3, w - 4, h, '#2a3a2e');
      // chalk: a big А Б В and a ruled line of handwriting under it
      c.font = 'bold 8px "Russo One", monospace'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#e8e4d8';
      c.fillText('А Б В', x + w / 2, y + 8);
      for (let i = x + 6; i < x + w - 6; i += 4) R(c, i, y + 15 + ((i / 4) % 2), 3, 1, '#c8c4b8');
      break;
    case 'bookshelf':
      R(c, x, y, w, h, '#5a3a22');
      for (let i = x + 2; i < x + w - 2; i += 3) { R(c, i, y + 2, 2, 5, ['#c0392b', '#e8e0d0', '#2e6fb0', '#8b251a', '#d4af37'][(i / 3) % 5 | 0]); R(c, i, y + 9, 2, 5, ['#e8e0d0', '#c0392b', '#3f7a35', '#d4af37'][(i / 3) % 4 | 0]); }
      break;
    case 'house':
      drawBuilding(c, { ...o, doorX: o.x + Math.floor(o.w / 2) }, ctx.season, ctx.night, ctx.electrified);
      break;
    default:
      R(c, x, y, w, h, '#888');
  }
  c.restore();
}

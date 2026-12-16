// Layered renderer: clear -> ground cache -> soil & crops -> Y-sorted entities ->
// world UI (reticle, badges, floaters) -> lighting -> weather -> transition fade.
import { TILE, VIEW_W, VIEW_H } from './constants.js';
import { ZONES } from '../game/maps.js';
import { NPCS } from '../game/data.js';
import { hoverInfo } from './sim.js';
import { R, drawTile, drawCharacter, drawAnimal, drawTractor, drawTree, drawDebris, drawCrop, drawForage, drawBuilding, drawProp, drawMeadow } from './sprites.js';
import { meadowGrown } from '../game/actions.js';

export function createRenderer(canvas, textCanvas) {
  const c = canvas.getContext('2d');
  c.imageSmoothingEnabled = false;
  const light = document.createElement('canvas');
  light.width = VIEW_W; light.height = VIEW_H;
  return {
    c, cacheKey: null, cache: null, weather: [],
    light, lc: light.getContext('2d'),
    // In-world text is drawn on a second canvas at the screen's real resolution, so it
    // stays sharp instead of being upscaled with the pixel art.
    tc: textCanvas ? textCanvas.getContext('2d') : null, textCanvas, texts: [], textDirty: false,
  };
}

function groundCache(r, zone, season) {
  const key = `${zone.id}:${season}`;
  if (r.cacheKey === key) return r.cache;
  const cv = document.createElement('canvas');
  cv.width = zone.w * TILE; cv.height = zone.h * TILE;
  const c = cv.getContext('2d');
  for (let y = 0; y < zone.h; y++) for (let x = 0; x < zone.w; x++) drawTile(c, zone.tiles[y][x], x, y, season, zone);
  // ground-level props baked in
  for (const o of zone.objects) if (o.ground) drawProp(c, o, {});
  r.cacheKey = key; r.cache = cv;
  return cv;
}

// Darkness over the day: a grey dawn, full light through the afternoon, a long dusk
// and a properly dark night. Hours past 24 cover the electrification bonus hour.
const DARK_CURVE = [[0, 0.82], [5, 0.82], [6, 0.5], [7, 0], [17.5, 0], [19, 0.3], [20.5, 0.68], [22, 0.82], [26, 0.82]];
export function darknessAt(minute, indoor) {
  const h = minute / 60;
  let d = 0.82;
  for (let i = 1; i < DARK_CURVE.length; i++) {
    const [h1, d1] = DARK_CURVE[i], [h0, d0] = DARK_CURVE[i - 1];
    if (h <= h1) { d = d0 + (d1 - d0) * ((h - h0) / (h1 - h0)); break; }
  }
  return indoor ? d * 0.5 : d;
}

export function render(r, sim, g) {
  const { c } = r;
  const zone = ZONES[g.player.zone];
  const season = g.time.season;
  const t = sim.t;
  const camX = Math.round(sim.cam.x), camY = Math.round(sim.cam.y);
  const dark = darknessAt(g.time.minute, zone.indoor);
  const night = dark > 0.25;
  const electrified = g.kolkhoz.resolutions.includes('electrification');

  // 1. clear every frame (no smearing)
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.fillStyle = '#0c0a09';
  c.fillRect(0, 0, VIEW_W, VIEW_H);
  c.save();
  c.translate(-camX, -camY);

  // visible tile range
  const x0 = Math.max(0, Math.floor(camX / TILE) - 1), x1 = Math.min(zone.w - 1, Math.ceil((camX + VIEW_W) / TILE) + 1);
  const y0 = Math.max(0, Math.floor(camY / TILE) - 1), y1 = Math.min(zone.h - 1, Math.ceil((camY + VIEW_H) / TILE) + 2);

  // 2. ground
  c.drawImage(groundCache(r, zone, season), 0, 0);
  if (season !== 'winter') {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const code = zone.tiles[y][x];
      if (code !== 'w') continue;
      const ph = Math.sin(t * 1.6 + x * 0.8 + y * 1.3);
      if (ph > 0.55) R(c, x * TILE + ((x * 7 + y * 3) % 10), y * TILE + 5 + Math.round(ph * 3), 4, 1, '#5dade2');
      if (zone.tiles[y - 1]?.[x] !== 'w') R(c, x * TILE, y * TILE, 16, 2, '#1b5e8a');
    }
  }

  // 3. soil layer (farm only)
  if (zone.id === 'farm') {
    for (const [key, s] of Object.entries(g.soil)) {
      const [x, y] = key.split(',').map(Number);
      if (x < x0 || x > x1 || y < y0 || y > y1) continue;
      const px = x * TILE, py = y * TILE;
      R(c, px, py, 16, 16, s.watered ? '#1c1511' : '#2e2119');
      for (let j = 2; j < 16; j += 4) R(c, px + 1, py + j, 14, 1, s.watered ? '#120d0a' : '#1c1511');
      if (s.watered) { c.save(); c.globalAlpha = 0.18; R(c, px, py, 16, 16, '#2471a3'); c.restore(); }
    }
  }
  if (zone.id === 'forest' || zone.id === 'steppe') {
    for (const [key, id] of Object.entries(g.forage)) {
      const [zid, rest] = key.split(':'); if (zid !== zone.id) continue;
      const [x, y] = rest.split(',').map(Number);
      drawForage(c, id, x, y);
    }
  }

  // 4. Y-sorted entities, by ground baseline (footY in px)
  const list = [];
  const ctxFor = { season, night, electrified, indoor: zone.indoor, flicker: Math.sin(t * 13) > 0, fed: g.livestock.some(a => a.fed), unread: g.telegrams.some(m => !m.read), granary: g.kolkhoz.granary, blink: Math.sin(t * 6) > 0, manure: g.manurePile >= 1, requests: g.requests?.length || 0 };
  for (const o of zone.objects) {
    if (o.ground) continue;
    const footY = (o.y + (o.h || 1)) * TILE - (o.type === 'banner' && zone.indoor ? 32 : 0);
    if ((o.x + (o.w || 1)) * TILE < camX - 32 || o.x * TILE > camX + VIEW_W + 32 || footY < camY - 8 || footY - 80 > camY + VIEW_H) continue;
    if (o.type === 'tree') {
      const stump = zone.id === 'forest' && g.chopped[`forest:${o.x},${o.y}`] === g.dayIndex;
      list.push({ y: footY - 1, d: () => drawTree(c, o, season, t, stump) });
    } else if (o.type === 'building') list.push({ y: footY, d: () => drawBuilding(c, o, season, night, electrified) });
    else list.push({ y: footY, d: () => drawProp(c, o, ctxFor) });
  }
  if (zone.id === 'farm') {
    for (const [key, type] of Object.entries(g.debris)) {
      const [x, y] = key.split(',').map(Number);
      if (x < x0 || x > x1 || y < y0 || y > y1) continue;
      list.push({ y: (y + 1) * TILE - 1, d: () => drawDebris(c, type, x, y, type === 'hive' ? g.hives[key]?.honey : 0) });
    }
    for (const [key, s] of Object.entries(g.soil)) {
      if (!s.crop) continue;
      const [x, y] = key.split(',').map(Number);
      if (x < x0 || x > x1 || y < y0 || y > y1) continue;
      list.push({ y: (y + 1) * TILE - 2, d: () => drawCrop(c, s, x, y, t, season) });
    }
  }
  if (zone.id === 'steppe') {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (zone.tiles[y][x] !== 'm') continue;
      const grown = meadowGrown(g, x, y);
      list.push({ y: (y + 1) * TILE - 3, d: () => drawMeadow(c, x, y, season, grown, t) });
    }
  }
  for (const [id, a] of Object.entries(sim.actors)) {
    if (a.zone !== zone.id) continue;
    if (NPCS[id]) {
      const n = NPCS[id];
      list.push({ y: a.y * TILE, d: () => drawCharacter(c, a.x * TILE, a.y * TILE, { ...n, facing: a.facing, phase: a.phase, moving: a.tx != null }) });
    }
  }
  if (zone.id === 'barn') for (const an of g.livestock) {
    const s = sim.actors[an.id];
    list.push({ y: s.y * TILE, d: () => drawAnimal(c, s.x * TILE, s.y * TILE, an, s, t) });
  }
  if (g.tractor.zone === zone.id && !g.player.onTractor) list.push({ y: g.tractor.y * TILE, d: () => drawTractor(c, g.tractor.x * TILE, g.tractor.y * TILE, g.tractor, t, false) });
  const p = g.player;
  list.push({
    y: p.y * TILE + 0.5,
    d: () => {
      const pal = { shirt: '#8a8a6a', pants: '#3a3a3a', hair: '#5a3a1a', cap: '#5a5a4a', player: true };
      if (p.onTractor) {
        drawTractor(c, p.x * TILE, p.y * TILE, g.tractor, t, sim.moving);
        drawCharacter(c, p.x * TILE - 4, p.y * TILE - 9, { ...pal, facing: p.facing === 'up' ? 'up' : 'down', moving: false, phase: 0, swing: sim.swing });
      } else drawCharacter(c, p.x * TILE, p.y * TILE, { ...pal, facing: p.facing, phase: sim.walkPhase, moving: sim.moving, swing: sim.swing });
    },
  });
  list.sort((a, b) => a.y - b.y);
  for (const e of list) e.d();

  // chimney smoke in pixel space
  if (!zone.indoor) {
    for (const o of zone.objects) {
      if (o.type !== 'building' && o.type !== 'house') continue;
      if (o.style !== 'isba' && o.style !== 'workshop') continue;
      const cx = (o.x + o.w) * TILE - 11, cy = o.y * TILE - 16;
      c.save();
      for (let i = 0; i < 5; i++) {
        const ph = (t * 0.5 + i / 5) % 1;
        c.globalAlpha = 0.45 * (1 - ph);
        c.fillStyle = '#c8c8c8';
        const s = 3 + ph * 5;
        c.fillRect(Math.round(cx + Math.sin(ph * 6 + i) * 3 + ph * 8 - s / 2), Math.round(cy - ph * 28 - s / 2), Math.round(s), Math.round(s));
      }
      c.restore();
    }
  }

  // particles
  for (const q of sim.particles) {
    c.save(); c.globalAlpha = 1 - q.t / q.life; c.fillStyle = q.color;
    c.fillRect(Math.round(q.x * TILE), Math.round(q.y * TILE), Math.ceil(q.size), Math.ceil(q.size)); c.restore();
  }

  // 5. world UI: name tags near NPCs, building labels, reticle, badge
  for (const [id, a] of Object.entries(sim.actors)) {
    if (a.zone !== zone.id || !NPCS[id]) continue;
    if (Math.hypot(a.x - p.x, a.y - p.y) < 3.2) r.texts.push({ kind: 'tag', x: a.x * TILE, y: a.y * TILE - 30, text: NPCS[id].short, fg: '#f1e4c0', bg: '#141210', border: '#d4af37' });
  }
  const hi = hoverInfo(sim, g);
  if (hi && !sim.paused) {
    const { tx, ty, ctx, inReach } = hi;
    const good = ctx && !ctx.info && ctx.ok && inReach;
    const col = !ctx ? 'rgba(241,228,192,0.5)' : good ? '#f1c40f' : ctx.info ? '#7fb3d5' : '#c0392b';
    reticle(c, tx * TILE, ty * TILE, col, t);
    if (ctx) {
      const label = !inReach && !ctx.info ? `${ctx.label} · too far` : !ctx.ok && ctx.need ? `Need ${ctx.need}` : ctx.label;
      r.texts.push({ kind: 'tag', x: tx * TILE + 8, y: ty * TILE - 6, text: label, fg: good ? '#f1c40f' : '#f1e4c0', bg: good ? '#141210' : '#2a1410', border: good ? '#d4af37' : '#8b251a' });
    }
  }
  for (const f of sim.floaters) r.texts.push({ kind: 'float', x: f.x * TILE, y: f.y * TILE - 8, text: f.text, fg: f.color, alpha: Math.min(1, (f.life - f.t) * 2.5) });
  c.restore();

  // 6. lighting: a darkness layer with light pools cut out of it, then a warm glow on top
  if (dark > 0.01) {
    const { lc } = r;
    lc.globalCompositeOperation = 'source-over';
    lc.clearRect(0, 0, VIEW_W, VIEW_H);
    lc.fillStyle = zone.indoor ? `rgba(18, 12, 8, ${dark})` : `rgba(6, 9, 30, ${dark})`;
    lc.fillRect(0, 0, VIEW_W, VIEW_H);
    const lights = [];
    const light = (wx, wy, rad, a) => {
      const sx = wx - camX, sy = wy - camY;
      if (sx < -rad || sy < -rad || sx > VIEW_W + rad || sy > VIEW_H + rad) return;
      lights.push([sx, sy, rad, a]);
    };
    for (const o of zone.objects) {
      if (o.type === 'building' || o.type === 'house') { if (electrified || o.style === 'isba') light((o.x + o.w / 2) * TILE, (o.y + o.h) * TILE - 10, electrified ? 64 : 44, 0.75); }
      if (o.type === 'stove') light((o.x + 1.5) * TILE, (o.y + 2.5) * TILE, 80, 0.9);
    }
    // the chairman carries a lantern after dark
    light(p.x * TILE, (p.y - 0.8) * TILE, zone.indoor ? 90 : 58, zone.indoor ? 0.6 : 0.8);
    lc.globalCompositeOperation = 'destination-out';
    for (const [sx, sy, rad, a] of lights) {
      const gr = lc.createRadialGradient(sx, sy, 0, sx, sy, rad);
      gr.addColorStop(0, `rgba(0,0,0,${a})`); gr.addColorStop(0.55, `rgba(0,0,0,${a * 0.6})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
      lc.fillStyle = gr; lc.fillRect(sx - rad, sy - rad, rad * 2, rad * 2);
    }
    c.drawImage(r.light, 0, 0);
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (const [sx, sy, rad, a] of lights) {
      const gr = c.createRadialGradient(sx, sy, 0, sx, sy, rad * 0.8);
      gr.addColorStop(0, `rgba(255, 170, 70, ${0.22 * a * dark})`); gr.addColorStop(1, 'rgba(255, 170, 70, 0)');
      c.fillStyle = gr; c.fillRect(sx - rad, sy - rad, rad * 2, rad * 2);
    }
    c.restore();
  }

  // 7. weather & seasonal ambience (outdoors, screen space)
  if (!zone.indoor) drawWeather(r, c, g, t, night);

  // 8. zone transition fade
  if (sim.fade > 0) { c.save(); c.globalAlpha = sim.fade; c.fillStyle = '#0c0a09'; c.fillRect(0, 0, VIEW_W, VIEW_H); c.restore(); }

  // 9. sharp text layer
  drawTexts(r, camX, camY, 1 - sim.fade);
}

// Draw queued world text at native resolution on the overlay canvas, matching the
// letterboxed position of the game canvas underneath it.
function drawTexts(r, camX, camY, fadeAlpha) {
  const { tc, textCanvas: el, texts } = r;
  r.texts = [];
  if (!tc) return;
  const dpr = window.devicePixelRatio || 1;
  const cw = el.clientWidth, ch = el.clientHeight;
  const bw = Math.round(cw * dpr), bh = Math.round(ch * dpr);
  if (el.width !== bw || el.height !== bh) { el.width = bw; el.height = bh; r.textDirty = true; }
  if (!texts.length && !r.textDirty) return;
  tc.setTransform(1, 0, 0, 1, 0, 0);
  tc.clearRect(0, 0, bw, bh);
  r.textDirty = texts.length > 0;
  if (!texts.length) return;
  const scale = Math.min(cw / VIEW_W, ch / VIEW_H);
  const offX = (cw - VIEW_W * scale) / 2, offY = (ch - VIEW_H * scale) / 2;
  tc.setTransform(dpr, 0, 0, dpr, 0, 0);
  // text grows with the view but stays in a readable band
  const fs = Math.max(11, Math.min(16, scale * 4.6));
  tc.font = `700 ${fs}px "JetBrains Mono", ui-monospace, monospace`;
  tc.textAlign = 'center'; tc.textBaseline = 'middle';
  for (const t of texts) {
    const sx = Math.round(offX + (t.x - camX) * scale), sy = Math.round(offY + (t.y - camY) * scale);
    tc.globalAlpha = (t.alpha ?? 1) * fadeAlpha;
    if (t.kind === 'tag') {
      const w = Math.ceil(tc.measureText(t.text).width + fs * 1.1), h = Math.round(fs * 1.6);
      const lx = Math.round(sx - w / 2), ly = Math.round(sy - h / 2);
      tc.fillStyle = t.bg; tc.globalAlpha *= 0.92; tc.fillRect(lx, ly, w, h); tc.globalAlpha = (t.alpha ?? 1) * fadeAlpha;
      tc.strokeStyle = t.border; tc.lineWidth = 1.5; tc.strokeRect(lx + 0.75, ly + 0.75, w - 1.5, h - 1.5);
      tc.fillStyle = t.fg; tc.fillText(t.text, sx, ly + h / 2 + 1);
    } else {
      tc.lineJoin = 'round'; tc.lineWidth = 3; tc.strokeStyle = 'rgba(0,0,0,0.85)';
      tc.strokeText(t.text, sx, sy); tc.fillStyle = t.fg; tc.fillText(t.text, sx, sy);
    }
  }
  tc.globalAlpha = 1;
}

function reticle(c, x, y, col, t) {
  const o = Math.sin(t * 6) > 0 ? 0 : 1;
  c.save(); c.fillStyle = col;
  for (const [cx, cy, sx, sy] of [[x - o, y - o, 1, 1], [x + 16 + o, y - o, -1, 1], [x - o, y + 16 + o, 1, -1], [x + 16 + o, y + 16 + o, -1, -1]]) {
    c.fillRect(sx > 0 ? cx : cx - 4, sy > 0 ? cy : cy - 1, 4, 1);
    c.fillRect(sx > 0 ? cx : cx - 1, sy > 0 ? cy : cy - 4, 1, 4);
  }
  c.restore();
}

function drawWeather(r, c, g, t, night) {
  const w = g.weather, season = g.time.season;
  const want = w === 'rain' ? 120 : w === 'snow' ? 90 : season === 'spring' ? 14 : season === 'autumn' ? 18 : season === 'summer' && night ? 16 : 0;
  const kind = w === 'rain' ? 'rain' : w === 'snow' ? 'snow' : season === 'spring' ? 'petal' : season === 'autumn' ? 'leaf' : 'firefly';
  if (r.weatherKind !== kind) { r.weather = []; r.weatherKind = kind; }
  while (r.weather.length < want) r.weather.push({ x: Math.random() * VIEW_W, y: Math.random() * VIEW_H, s: Math.random(), p: Math.random() * 6 });
  r.weather.length = Math.min(r.weather.length, want);
  c.save();
  if (w === 'rain' || w === 'overcast') { c.fillStyle = 'rgba(40,50,70,0.18)'; c.fillRect(0, 0, VIEW_W, VIEW_H); }
  for (const q of r.weather) {
    if (kind === 'rain') { q.y += 7; q.x -= 2; c.fillStyle = 'rgba(170,200,230,0.55)'; c.fillRect(Math.round(q.x), Math.round(q.y), 1, 5); }
    else if (kind === 'snow') { q.y += 0.5 + q.s * 0.6; q.x += Math.sin(t + q.p) * 0.3; c.fillStyle = '#fff'; c.fillRect(Math.round(q.x), Math.round(q.y), q.s > 0.6 ? 2 : 1, q.s > 0.6 ? 2 : 1); }
    else if (kind === 'petal' || kind === 'leaf') { q.y += 0.35 + q.s * 0.3; q.x += Math.sin(t * 1.5 + q.p) * 0.6 + 0.2; c.fillStyle = kind === 'petal' ? '#f5c6d6' : q.s > 0.5 ? '#d35400' : '#e6b422'; c.fillRect(Math.round(q.x), Math.round(q.y), 2, 1); }
    else { q.x += Math.sin(t + q.p) * 0.3; q.y += Math.cos(t * 0.8 + q.p) * 0.3; c.globalAlpha = 0.5 + 0.5 * Math.sin(t * 3 + q.p); c.fillStyle = '#f7f78a'; c.fillRect(Math.round(q.x), Math.round(q.y), 1, 1); c.globalAlpha = 1; }
    if (q.y > VIEW_H) { q.y = -5; q.x = Math.random() * (VIEW_W + 40); }
    if (q.x < -5) q.x = VIEW_W + 4; if (q.x > VIEW_W + 5) q.x = -4;
  }
  c.restore();
}

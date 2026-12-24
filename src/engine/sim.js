// High-frequency simulation: lives entirely in mutable objects held by refs.
import { ZONES } from '../game/maps.js';
import { ITEMS, NPCS, CROPS, TOOLS_FOR_DEBRIS } from '../game/data.js';
import * as A from '../game/actions.js';
import { TILE, view, REACH, MIN_PER_SEC, WALK, SPRINT, TRACTOR, PORTAL_COOLDOWN } from './constants.js';
import { TRACTOR_WEAR, FERTILITY_LABEL, START_FERTILITY } from '../game/data.js';
import { currentGoal, advanceGuide, nextPortal } from '../game/goals.js';
import { moveVector } from './input.js';
import { sfx } from './audio.js';

const HALF_W = 0.28, BOX_H = 0.26; // player foot box in tiles

export function createSim(g) {
  const sim = {
    t: 0,
    cam: { x: 0, y: 0 },
    moving: false, walkPhase: 0,
    swing: null,                 // { tool, t, dur, dir }
    floaters: [], particles: [],
    hover: null,                 // { tx, ty } tile under pointer
    pointer: { x: 0, y: 0, inside: false, down: false, lastTile: null, lastMove: 0, drag: null, path: [], lastHover: null },
    aim: null,                   // { tx, ty, ctx } what the Act button or E would do right now
    focus: null,                 // the tile "Go" walked us to: Act works it until we step away
    hold: null,                  // the job being repeated while Act is held: { verb, auto }
    holdDelay: 0,
    fishing: null,               // { tx, ty, t, biteAt } a line in the water
    goal: null, goalAcc: 1,      // what to do next (game/goals.js), refreshed a few times a second
    travel: null,                // walking to a goal, across zones: { zone, x, y } or { npc }
    touch: false,
    approach: null,              // { tx, ty, act, fromDrag, best, stuck }: walk to a tile, then act on it
    portalCooldown: PORTAL_COOLDOWN,
    actors: {},                  // npc/animal wander positions
    paused: false,
    actionLock: 0,
    fade: 0,                     // zone transition fade (1 -> 0)
    minuteAcc: 0,
    syncAcc: 0,
  };
  snapCamera(sim, g);
  initActors(sim, g);
  return sim;
}

function initActors(sim, g) {
  for (const [id, n] of Object.entries(NPCS)) sim.actors[id] = { x: n.x + 0.5, y: n.y + 0.9, hx: n.x + 0.5, hy: n.y + 0.9, tx: null, ty: null, wait: Math.random() * 3, facing: 'down', zone: n.zone, phase: 0 };
  for (const a of g.livestock) sim.actors[a.id] = { x: a.x + 0.5, y: a.y + 0.9, hx: a.x + 0.5, hy: a.y + 0.9, tx: null, ty: null, wait: Math.random() * 2, facing: 'right', zone: 'barn', phase: 0 };
}

export const zoneOf = g => ZONES[g.player.zone];

// ---------- collision ----------
function solidAt(g, zone, tx, ty) {
  if (tx < 0 || ty < 0 || tx >= zone.w || ty >= zone.h) return true;
  if (zone.solid[ty][tx]) return true;
  if (zone.id === 'farm') {
    const d = g.debris[`${tx},${ty}`];
    if (d === 'rock' || d === 'stump' || d === 'scarecrow' || d === 'hive') return true;
  }
  return false;
}
function tractorBox(g) {
  const t = g.tractor;
  return { x0: t.x - 0.8, x1: t.x + 0.8, y0: t.y - 0.6, y1: t.y };
}
function boxBlocked(g, zone, x, y, ignoreTractor) {
  const x0 = x - HALF_W, x1 = x + HALF_W, y0 = y - BOX_H, y1 = y - 0.02;
  for (let ty = Math.floor(y0); ty <= Math.floor(y1); ty++)
    for (let tx = Math.floor(x0); tx <= Math.floor(x1); tx++)
      if (solidAt(g, zone, tx, ty)) return true;
  if (!ignoreTractor && g.tractor.zone === zone.id && !g.player.onTractor) {
    const b = tractorBox(g);
    if (x1 > b.x0 && x0 < b.x1 && y1 > b.y0 && y0 < b.y1) return true;
  }
  return false;
}

function moveWithSlide(g, zone, p, dx, dy) {
  // axis-separated with corner assist so you slide around posts instead of snagging
  if (dx) {
    if (!boxBlocked(g, zone, p.x + dx, p.y)) p.x += dx;
    else if (!dy) for (const off of [0.18, -0.18, 0.32, -0.32]) {
      if (!boxBlocked(g, zone, p.x + dx, p.y + off) && !boxBlocked(g, zone, p.x, p.y + off * 0.3)) { p.y += Math.sign(off) * Math.abs(dx) * 0.8; break; }
    }
  }
  if (dy) {
    if (!boxBlocked(g, zone, p.x, p.y + dy)) p.y += dy;
    else if (!dx) for (const off of [0.18, -0.18, 0.32, -0.32]) {
      if (!boxBlocked(g, zone, p.x + off, p.y + dy) && !boxBlocked(g, zone, p.x + off * 0.3, p.y)) { p.x += Math.sign(off) * Math.abs(dy) * 0.8; break; }
    }
  }
}

// ---------- camera ----------
function camTarget(sim, g) {
  const z = zoneOf(g);
  const px = g.player.x * TILE, py = (g.player.y - 0.5) * TILE;
  const mw = z.w * TILE, mh = z.h * TILE;
  // the strips under the HUD (padT, padB) don't count as visible
  const { w: vw, h: vh, padT, padB } = view, open = vh - padT - padB;
  let x = px - vw / 2, y = py - padT - open / 2;
  x = mw <= vw ? (mw - vw) / 2 : Math.max(0, Math.min(mw - vw, x));
  y = mh <= open ? (mh - open) / 2 - padT : Math.max(-padT, Math.min(mh - vh + padB, y));
  return { x, y };
}
export function snapCamera(sim, g) { const t = camTarget(sim, g); sim.cam.x = t.x; sim.cam.y = t.y; }

// ---------- feedback ----------
export function floatText(sim, x, y, text, color = '#f1c40f') {
  // stack fresh floaters instead of overlapping them
  const crowd = sim.floaters.filter(f => f.t < 0.6 && Math.abs(f.x - x) < 2 && Math.abs(f.y - y) < 0.8).length;
  y -= crowd * 0.7;
  sim.floaters.push({ x, y, text, color, t: 0, life: 1.3 });
}
function puff(sim, x, y, color, n = 4, spread = 0.3) {
  for (let i = 0; i < n; i++) sim.particles.push({ x: x + (Math.random() - 0.5) * spread, y, vx: (Math.random() - 0.5) * 0.8, vy: -Math.random() * 0.8, life: 0.4 + Math.random() * 0.3, t: 0, color, size: 1 + Math.random() * 1.5 });
}

// ---------- zone transitions ----------
function usePortal(sim, g, portal, hooks) {
  const p = g.player;
  if (p.onTractor && ZONES[portal.to].indoor) { hooks.toast('Park the tractor first (press E)'); sim.portalCooldown = 0.6; sim.travel = null; return; }
  if (p.onTractor && !['farm', 'mts', 'village'].includes(portal.to)) { hooks.toast('The tractor stays on the roads and fields'); sim.portalCooldown = 0.6; sim.travel = null; return; }
  p.zone = portal.to;
  p.x = portal.spawn.x; p.y = portal.spawn.y;
  p.facing = portal.dir === 'up' ? 'up' : portal.dir === 'down' ? 'down' : portal.dir;
  if (p.onTractor) { g.tractor.zone = p.zone; g.tractor.x = p.x; g.tractor.y = p.y; }
  sim.portalCooldown = PORTAL_COOLDOWN;
  sim.fade = 1;
  sim.swing = null;
  sim.approach = null;
  sim.focus = null;
  sim.fishing = null;
  snapCamera(sim, g);
  sfx('door');
  hooks.notify(true);
}

function portalAt(zone, fx, fy) {
  return zone.portals.find(pt => fx >= pt.x && fx < pt.x + pt.w && fy >= pt.y && fy < pt.y + pt.h);
}
const DIRV = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

// ---------- context actions ----------
function npcNear(sim, g, tx, ty) {
  for (const [id, a] of Object.entries(sim.actors)) {
    if (a.zone !== g.player.zone || !NPCS[id]) continue;
    // the sprite covers the foot tile and the one above it
    if (Math.abs(a.x - (tx + 0.5)) < 0.85 && ty + 0.5 > a.y - 1.9 && ty + 0.5 < a.y + 0.6) return id;
  }
  return null;
}
function animalNear(sim, g, tx, ty) {
  if (g.player.zone !== 'barn') return null;
  for (const a of g.livestock) {
    const s = sim.actors[a.id];
    if (Math.abs(s.x - (tx + 0.5)) < 0.9 && Math.abs(s.y - 0.4 - (ty + 0.5)) < 0.9) return a.id;
  }
  return null;
}
function objectAt(zone, tx, ty) {
  return zone.objects.find(o => o.interact && tx >= o.x && tx < o.x + (o.w || 1) && ty >= o.y && ty < o.y + (o.h || 1));
}
function treeAt(zone, tx, ty) {
  return zone.objects.find(o => o.type === 'tree' && o.x === tx && o.y === ty);
}

const OBJECT_ACTIONS = {
  sleep: 'Sleep', cook: 'Cook', craft: 'Craft', shop: 'Shop', assembly: 'Assembly',
  deliver: 'Deliver', granary: 'Granary', gosplan: 'Telegraph', refill: 'Refill can', feed: 'Fill troughs', backpack: 'Backpack',
  manure: 'Fork up manure', board: 'Requests board', study: 'Read for an hour', kurgan: 'Dig at the kurgan', ilyahive: "Ilya's hives",
};

// Which tool would do the obvious job here, when the selected item can't? The chairman pulls it
// out for that one action and the selection stays put, so with seeds in hand one tile can be
// tilled, sown and watered by working it three times.
function autoTool(g, zone, tx, ty, c) {
  if (c?.ok && !c.info) return null;
  let id = null;
  if (c?.needId) id = c.needId;
  else if (c?.refill) id = g.player.canWater < g.player.canMax ? 'can' : null;
  else if (zone.id === 'farm' && zone.tiles[ty]?.[tx] === 'd') {
    const s = g.soil[`${tx},${ty}`], sel = ITEMS[A.selectedItem(g)?.id];
    if (g.debris[`${tx},${ty}`]) return null;
    if (s?.crop && !s.crop.ready && !s.watered) id = 'can';
    else if (!s && (sel?.kind === 'seed' || g.player.onTractor)) id = 'hoe';
  } else if (!c && zone.tiles[ty]?.[tx] === 'w') id = A.countItem(g, 'rod') ? 'rod' : g.player.canWater < g.player.canMax ? 'can' : null;
  return id && A.countItem(g, id) ? id : null;
}

// Returns { label, ok, verb, ... } describing what a click on tile (tx,ty) would do.
export function contextAt(sim, g, tx, ty) {
  let c = toolContext(sim, g, tx, ty);
  const tool = autoTool(g, zoneOf(g), tx, ty, c);
  if (tool) {
    c = A.withTool(tool, () => toolContext(sim, g, tx, ty));
    if (c?.act) { const act = c.act; c.act = () => A.withTool(tool, act); c.auto = true; }
  }
  if (c) c.verb = c.label.split(' ')[0];
  return c;
}

function toolContext(sim, g, tx, ty) {
  const zone = zoneOf(g);
  const item = A.selectedItem(g);
  const tool = item?.id;
  const key = `${tx},${ty}`;

  const npc = npcNear(sim, g, tx, ty);
  if (npc) return { label: `Talk · ${NPCS[npc].short}`, ok: true, modal: ['dialogue', { npcId: npc }] };

  const animal = animalNear(sim, g, tx, ty);
  if (animal) {
    const a = g.livestock.find(x => x.id === animal);
    return { label: a.product ? `Collect ${a.kind === 'cow' ? 'milk' : 'egg'}` : `Pet ${a.name}`, ok: true, act: () => A.tendAnimal(g, animal) };
  }

  if (g.tractor.zone === zone.id && !g.player.onTractor) {
    const t = g.tractor;
    if (tx + 0.5 > t.x - 1.2 && tx + 0.5 < t.x + 1.2 && ty + 0.5 > t.y - 1.2 && ty + 0.5 < t.y + 0.4) {
      if (!t.repaired) return { label: t.broken ? 'Fix broken tractor' : 'Repair tractor', ok: true, act: () => A.repairTractor(g) };
      if (tool === 'fuel' || (t.fuel <= 0 && A.countItem(g, 'fuel'))) return { label: 'Refuel', ok: true, act: () => A.refuelTractor(g) };
      return { label: 'Drive tractor', ok: true, special: 'mount' };
    }
  }

  const obj = objectAt(zone, tx, ty);
  if (obj) {
    const label = OBJECT_ACTIONS[obj.interact];
    if (obj.interact === 'refill') return { label, ok: tool === 'can', refill: true, act: () => A.refill(g) };
    if (obj.interact === 'feed') return { label, ok: true, act: () => A.feedAnimals(g) };
    if (obj.interact === 'manure') return { label: `${label} (${Math.floor(g.manurePile || 0)})`, ok: g.manurePile >= 1, act: () => A.takeManure(g) };
    if (obj.interact === 'kurgan') return { label, ok: tool === 'pickaxe', need: 'Pickaxe', needId: 'pickaxe', act: () => A.digKurgan(g), swing: 'pickaxe', lock: 0.5 };
    if (obj.interact === 'ilyahive') return { label: "Ilya's hives · ask him about bees", ok: false, info: true };
    const modal = { sleep: 'sleep', cook: 'stove', craft: 'workbench', shop: 'shop', assembly: 'assembly', deliver: 'deliver', granary: 'granary', gosplan: 'gosplan', backpack: 'backpack', board: 'board', study: 'study' }[obj.interact];
    return { label, ok: true, modal: [modal, {}] };
  }

  const portal = portalAt(zone, tx + 0.5, ty + 0.5);
  if (portal) return { label: portal.label, ok: true, portal };

  const tile = zone.tiles[ty]?.[tx];
  if (tile === 'w' || (zone.id === 'forest' && tile === 's')) {
    if (tool === 'can') return { label: 'Refill can', ok: true, act: () => A.refill(g), swing: 'can' };
    if (tool === 'rod' && tile === 'w') return { label: 'Cast line', ok: true, act: () => A.castLine(g), swing: 'rod' };
  }

  if (zone.id === 'forest') {
    const tree = treeAt(zone, tx, ty);
    if (tree?.choppable) return { label: 'Chop tree', ok: tool === 'axe', need: 'Axe', needId: 'axe', act: () => A.chopTree(g, zone.id, tx, ty), swing: 'axe' };
  }
  if (g.forage[`${zone.id}:${key}`]) return { label: `Pick ${ITEMS[g.forage[`${zone.id}:${key}`]].name}`, ok: true, act: () => A.forage(g, zone.id, tx, ty) };
  if (zone.id === 'steppe' && zone.tiles[ty]?.[tx] === 'm') {
    if (!A.meadowGrown(g, tx, ty)) return { label: g.time.season === 'winter' ? 'Meadow under snow' : 'Mown · grows back soon', ok: false, info: true };
    return { label: 'Mow hay', ok: tool === 'sickle', need: 'Sickle', needId: 'sickle', act: () => A.mow(g, tx, ty), swing: 'sickle', drag: true };
  }

  if (zone.id === 'farm' && zone.tiles[ty]?.[tx] === 'd') {
    const d = g.debris[key];
    if (d) {
      const need = TOOLS_FOR_DEBRIS[d];
      const ok = tool === need || (d === 'weed' && tool === 'hoe');
      if (d === 'scarecrow') return { label: 'Take down scarecrow', ok, need: ITEMS[need].name, act: () => A.clearDebris(g, 'farm', tx, ty), swing: tool };
      if (d === 'hive') {
        const h = g.hives[key];
        if (tool === 'axe') return { label: 'Take up the hive', ok: true, act: () => A.clearDebris(g, 'farm', tx, ty), swing: 'axe' };
        if (h?.honey) return { label: `Collect honey (${h.honey})`, ok: true, act: () => A.collectHoney(g, tx, ty) };
        return { label: g.time.season === 'winter' ? 'Hive · wintering' : `Hive · ${A.bloomNear(g, tx, ty) ? 'bees busy in the bloom' : 'needs flowers nearby'}`, ok: false, info: true };
      }
      return { label: `Clear ${d}`, ok, need: ITEMS[need].name, needId: need, act: () => A.clearDebris(g, 'farm', tx, ty), swing: tool, drag: true };
    }
    const s = g.soil[key];
    if (s?.crop?.ready) return { label: `Harvest ${CROPS[s.crop.type].name}`, ok: true, act: () => A.harvest(g, tx, ty), swing: 'sickle', drag: true };
    // a tool with nothing to do here falls through to what the plot has to say for itself
    if (tool === 'hoe' && (!s || g.player.onTractor)) {
      if (g.player.onTractor) return { label: 'Plow (tractor)', ok: true, act: () => tractorPlow(g, tx, ty), swing: null, drag: true };
      return { label: 'Till', ok: true, act: () => A.till(g, tx, ty), swing: 'hoe', drag: true };
    }
    if (tool === 'can' && s && !s.watered) return { label: 'Water', ok: true, act: () => A.water(g, tx, ty), swing: 'can', drag: true };
    if (tool === 'scarecrow') return { label: 'Place scarecrow', ok: !s, act: () => A.placeScarecrow(g, tx, ty) };
    if (tool === 'beehive') return { label: 'Place beehive', ok: !s, act: () => A.placeHive(g, tx, ty) };
    if (tool === 'manure' && s && A.fertility(s) < 3) return { label: `Spread manure · soil ${FERTILITY_LABEL[A.fertility(s)]}`, ok: true, act: () => A.spreadManure(g, tx, ty), swing: 'seed', drag: true };
    if (ITEMS[tool]?.kind === 'seed' && !s?.crop) return { label: `Sow ${CROPS[ITEMS[tool].crop].name}`, ok: !!s && !s.crop, act: () => A.plant(g, tx, ty), swing: 'seed', drag: true };
    if (s?.crop) return { label: `${CROPS[s.crop.type].name} · ${Math.min(s.crop.age, CROPS[s.crop.type].days)}/${CROPS[s.crop.type].days} days · soil ${FERTILITY_LABEL[A.fertility(s)]}`, ok: false, info: true };
    if (s) return { label: `Tilled · soil ${FERTILITY_LABEL[A.fertility(s)]}${s.last ? ` · last ${CROPS[s.last].name}` : ''}`, ok: false, info: true };
  }
  return null;
}

function tractorPlow(g, tx, ty) {
  const t = g.tractor;
  if (t.fuel <= 0) return { ok: false, msg: 'Out of kerosene', sfx: 'deny' };
  let n = 0;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const x = tx + dx, y = ty + dy, key = `${x},${y}`;
    if (!A.isFarmTile('farm', x, y) || g.soil[key]) continue;
    if (g.debris[key] === 'weed') delete g.debris[key];
    if (g.debris[key]) continue;
    g.soil[key] = { watered: g.weather === 'rain', crop: null, fert: START_FERTILITY }; n++;
  }
  if (!n) return { ok: false, msg: 'Nothing to plow here', sfx: 'deny' };
  t.fuel = Math.max(0, t.fuel - (g.kolkhoz.resolutions.includes('mtsfuel') ? 1 : 2));
  t.condition = Math.max(0, t.condition - TRACTOR_WEAR / (g.unlocks.gifts.includes('vasily') ? 2 : 1));
  if (t.condition <= 0) { t.repaired = false; t.broken = true; return { ok: true, sfx: 'deny', float: `Plowed ${n}. The engine seized!`, breakdown: true }; }
  return { ok: true, sfx: 'till', float: t.condition <= 20 ? `Plowed ${n} · engine knocking (${t.condition}%)` : `Plowed ${n}` };
}

function inReach(g, tx, ty) {
  const r = g.player.onTractor ? REACH + 0.8 : REACH;
  return distTo(g, tx, ty) <= r;
}
const distTo = (g, tx, ty) => Math.hypot(tx + 0.5 - g.player.x, ty + 0.5 - (g.player.y - 0.4));
export function hoverInfo(sim, g) {
  if (!sim.hover) return null;
  const { tx, ty } = sim.hover;
  const ctx = contextAt(sim, g, tx, ty);
  return { tx, ty, ctx, inReach: inReach(g, tx, ty) };
}

function faceToward(g, tx, ty) {
  const dx = tx + 0.5 - g.player.x, dy = ty + 0.5 - (g.player.y - 0.4);
  g.player.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
}

// A drag (or a held Act button) repeats the job it started with. It may also use the selected
// tool on what it crosses, but it never pulls out a third tool along the way.
const sameJob = (c, job) => !!c?.drag && (c.verb === job.verb || (!c.auto && !job.auto));

// The tile the Act button or E key works on: a neighbour within arm's length first, then the
// tile the chairman faces, the one underfoot, and last anything useful right beside him.
export function actTarget(sim, g) {
  const p = g.player;
  const at = (tx, ty) => { const ctx = contextAt(sim, g, tx, ty); return ctx && { tx, ty, ctx }; };
  if (sim.focus && inReach(g, sim.focus.tx, sim.focus.ty)) {
    const t = at(sim.focus.tx, sim.focus.ty);
    if (t?.ctx.ok && !t.ctx.info) return t;
  }
  if (!p.onTractor) {
    let near = null, best = 1.6;
    for (const [id, a] of Object.entries(sim.actors)) {
      if (a.zone !== p.zone) continue;
      const beast = !NPCS[id] && g.livestock.find(x => x.id === id);
      if (beast && !beast.product && beast.pettedDay === g.dayIndex) continue; // nothing left to do for it
      const d = Math.hypot(a.x - p.x, a.y - p.y);
      if (d < best) { best = d; near = a; }
    }
    const t = near && at(Math.floor(near.x), Math.floor(near.y - 0.1));
    if (t) return t;
  }
  const facing = [p.facing, ...Object.keys(DIRV).filter(d => d !== p.facing)];
  const tiles = facing.map(d => at(Math.floor(p.x + DIRV[d][0] * 0.9), Math.floor(p.y - 0.4 + DIRV[d][1] * 0.9)));
  const front = tiles[0], under = at(Math.floor(p.x), Math.floor(p.y - 0.1));
  if (front && !front.ctx.info) return front;
  if (under && !under.ctx.info) return under;
  return tiles.find(t => t && t.ctx.ok && !t.ctx.drag && !t.ctx.info) || front || under;
}

// Execute the contextual action on a tile. Returns true if something happened.
export function interact(sim, g, tx, ty, hooks, { job = null } = {}) {
  if (sim.actionLock > 0) return false;
  const c = contextAt(sim, g, tx, ty);
  const fromDrag = !!job;
  if (!c || c.info) return false;
  if (fromDrag && !sameJob(c, job)) return false;
  if (!inReach(g, tx, ty)) { if (!fromDrag) floatText(sim, g.player.x, g.player.y - 1.6, 'Too far', '#e67e22'); return false; }
  faceToward(g, tx, ty);
  if (c.portal) { usePortal(sim, g, c.portal, hooks); return true; }
  if (c.special === 'mount') { toggleTractor(sim, g, hooks); return true; }
  if (c.modal) { hooks.openModal(c.modal[0], c.modal[1]); return true; }
  if (!c.ok && c.need) { if (!fromDrag) { floatText(sim, tx + 0.5, ty, `Need ${c.need}`, '#e67e22'); sfx('deny'); } return false; }
  if (!c.ok && fromDrag) return false;
  const res = c.act();
  if (res.cast) { sim.fishing = { tx, ty, t: 0, biteAt: 1.2 + Math.random() * 2.6 }; sim.approach = null; }
  if (c.swing && res.ok) sim.swing = { tool: c.swing, t: 0, dur: 0.22, dir: g.player.facing };
  sim.actionLock = c.lock ?? 0.16;
  if (res.sfx) sfx(res.sfx);
  if (res.float) floatText(sim, tx + 0.5, ty, res.float, res.ok ? '#f1c40f' : '#e67e22');
  else if (res.msg && !res.ok && !fromDrag) floatText(sim, tx + 0.5, ty, res.msg, '#e67e22');
  if (res.msg && res.ok) hooks.toast(res.msg);
  flushLevelUps(g, hooks);
  if (res.breakdown) { hooks.toast('The tractor broke down. Vasily can fix it with 1 part and 1 kerosene.'); toggleTractor(sim, g, hooks, true); }
  if (res.ok) {
    const col = c.swing === 'can' ? '#7fb3d5' : c.swing === 'pickaxe' ? '#9a9a9a' : '#5a4030';
    puff(sim, tx + 0.5, ty + 0.8, col, 5, 0.8);
  }
  hooks.notify(true);
  return true;
}

export function flushLevelUps(g, hooks) {
  if (!g.levelUps?.length) return;
  for (const m of g.levelUps) hooks.toast(m);
  g.levelUps = [];
  sfx('fanfare');
}

export function toggleTractor(sim, g, hooks, force = false) {
  const p = g.player, t = g.tractor;
  if (p.onTractor || force) {
    // dismount beside the tractor, on a free spot
    for (const [dx, dy] of [[0, 1.2], [1.3, 0], [-1.3, 0], [0, -1]]) {
      if (!boxBlocked(g, zoneOf(g), p.x + dx, p.y + dy, true)) {
        p.onTractor = false; t.x = p.x; t.y = p.y; p.x += dx; p.y += dy;
        hooks.toast('Tractor parked'); hooks.notify(true); return;
      }
    }
    hooks.toast('No room to step down here'); return;
  }
  if (!t.repaired) { hooks.toast('The tractor needs repair first'); return; }
  if (t.fuel <= 0) { hooks.toast('The tank is dry: refuel with kerosene'); return; }
  p.onTractor = true; p.x = t.x; p.y = t.y; sfx('engine'); hooks.toast('Select the hoe and click soil to plow 3×3'); hooks.notify(true);
}

// ---------- per-frame step ----------
export function step(sim, g, dt, input, hooks) {
  sim.t += dt;
  sim.fade = Math.max(0, sim.fade - dt * 3);
  sim.portalCooldown = Math.max(0, sim.portalCooldown - dt);
  sim.actionLock = Math.max(0, sim.actionLock - dt);
  const p = g.player;
  const zone = zoneOf(g);

  // edge-triggered keys
  for (const code of input.takePressed()) {
    if (hooks.handleKey(code)) continue;
    if (sim.paused) continue;
    if (code === 'KeyE' || code === 'Space') {
      if (sim.fishing) { pullLine(sim, g, hooks); continue; }
      if (p.onTractor && code === 'KeyE') { toggleTractor(sim, g, hooks); continue; }
      sim.travel = null; sim.approach = null;
      const t = actTarget(sim, g);
      if (!t) continue;
      if (t.ctx.info) { floatText(sim, t.tx + 0.5, t.ty, t.ctx.label, '#cfe3f2'); continue; }
      sim.hold = t.ctx.drag ? { verb: t.ctx.verb, auto: t.ctx.auto } : null;
      sim.holdDelay = 0.3;
      interact(sim, g, t.tx, t.ty, hooks);
    }
    if (code === 'KeyF') {
      const sel = A.selectedItem(g);
      const id = sel && ITEMS[sel.id].energy ? sel.id : A.pantryPick(g);
      if (!id) floatText(sim, p.x, p.y - 1.6, 'No food: cook at the stove or forage', '#e67e22');
      else if (id !== sel?.id && p.energy > p.maxEnergy - 5) floatText(sim, p.x, p.y - 1.6, 'Not hungry', '#e67e22');
      else { const r = A.eat(g, id); sfx(r.sfx); floatText(sim, p.x, p.y - 1.6, r.float || r.msg, r.ok ? '#2ecc71' : '#e67e22'); hooks.notify(true); }
    }
  }

  if (sim.paused) { input.keys.clear(); sim.moving = false; tickFx(sim, dt); return; }

  // clock
  sim.minuteAcc += dt * MIN_PER_SEC;
  if (sim.minuteAcc >= 1) {
    const m = Math.floor(sim.minuteAcc); sim.minuteAcc -= m;
    const before = Math.floor(g.time.minute / 10);
    g.time.minute += m;
    if (p.speedBuff > 0) p.speedBuff = Math.max(0, p.speedBuff - m);
    const limit = 24 * 60 + (g.kolkhoz.resolutions.includes('electrification') ? 60 : 0);
    if (g.time.minute >= limit) { hooks.passOut(); return; }
    if (Math.floor(g.time.minute / 10) !== before) hooks.notify();
  }

  // movement: keys or joystick first; otherwise walk toward a clicked or dragged-to tile
  let v = moveVector(input.keys, input.stick);
  if (v.x || v.y) { sim.approach = null; sim.travel = null; sim.focus = null; sim.pointer.path = []; }
  else {
    if (sim.travel && !sim.approach) travelStep(sim, g);
    if (sim.approach) v = approachStep(sim, g, dt, hooks);
  }
  if (sim.fishing) tickFishing(sim, g, dt, !!(v.x || v.y), hooks);
  const sprinting = (input.keys.has('ShiftLeft') || input.keys.has('ShiftRight')) !== !!g.sprintToggle || !!sim.approach?.brisk;
  let speed = p.onTractor ? TRACTOR : sprinting && p.energy > 5 ? SPRINT : WALK;
  if (p.speedBuff > 0) speed *= 1.2;
  if (p.energy <= 0) speed *= 0.6;
  sim.moving = !!(v.x || v.y);
  if (sim.moving) {
    if (Math.abs(v.x) > Math.abs(v.y) + 0.01) p.facing = v.x > 0 ? 'right' : 'left';
    else if (v.y) p.facing = v.y > 0 ? 'down' : 'up';
    const sub = Math.ceil((speed * dt) / 0.2); // sub-steps keep fast movement from tunnelling
    for (let i = 0; i < sub; i++) moveWithSlide(g, zone, p, (v.x * speed * dt) / sub, (v.y * speed * dt) / sub);
    sim.walkPhase += dt * speed * 2.2;
    if (sprinting && !p.onTractor) {
      p.energy = Math.max(0, p.energy - dt * 0.35);
      if (Math.random() < dt * 14) puff(sim, p.x, p.y, '#b8a27a', 1, 0.4);
    }
    if (p.onTractor) {
      g.tractor.x = p.x; g.tractor.y = p.y;
      g.tractor.fuel = Math.max(0, g.tractor.fuel - dt * (g.kolkhoz.resolutions.includes('mtsfuel') ? 0.15 : 0.3));
      if (Math.random() < dt * 10) puff(sim, p.x - 0.6, p.y - 1.4, '#555', 1, 0.2);
      if (g.tractor.fuel <= 0) { hooks.toast('Out of kerosene! The tractor stalls.'); toggleTractor(sim, g, hooks); }
    }
    // portals: auto-enter when walking into them, after the cooldown
    if (sim.portalCooldown <= 0) {
      const pt = portalAt(zone, p.x, p.y - 0.1);
      if (pt) {
        const [dx, dy] = DIRV[pt.dir];
        if (v.x * dx + v.y * dy > 0.5) usePortal(sim, g, pt, hooks);
      }
    }
  }

  // camera moved since the last pointer event, so re-project the pointer every frame
  if (sim.pointer.inside) updateHover(sim);

  // click-and-drag farming: tiles in reach are worked at once; past reach, the
  // chairman walks along the row after the pointer
  // Every tile the pointer crosses is queued, so a fast sweep still works the whole row.
  const ptr = sim.pointer;
  if (ptr.down && sim.hover) {
    const { tx, ty } = sim.hover;
    const prev = ptr.lastHover;
    if (!prev || prev.tx !== tx || prev.ty !== ty) {
      for (const t of tileLine(prev || sim.hover, sim.hover)) if (!ptr.path.some(q => q.tx === t.tx && q.ty === t.ty)) ptr.path.push(t);
      ptr.lastHover = { tx, ty };
    }
  }
  while (ptr.path.length && sim.actionLock <= 0) {
    const { tx, ty } = ptr.path[0];
    const key = `${tx},${ty}`;
    if (key === ptr.lastTile) { ptr.path.shift(); continue; }
    if (ptr.drag && interact(sim, g, tx, ty, hooks, { job: ptr.drag })) { ptr.lastTile = key; ptr.path.shift(); sim.approach = null; break; }
    const c = contextAt(sim, g, tx, ty);
    if (ptr.drag && sameJob(c, ptr.drag) && c.ok && !inReach(g, tx, ty)) {
      if (sim.approach?.tx !== tx || sim.approach?.ty !== ty) sim.approach = newApproach(g, tx, ty, true, true);
      if (sim.approach) break;
    }
    ptr.path.shift(); // nothing to do on this tile
  }

  // what Act would do from here; while it's held, the job goes on tile after tile
  const wasAim = sim.aim?.ctx.label;
  sim.aim = sim.fishing ? null : actTarget(sim, g);
  if (sim.aim?.ctx.label !== wasAim) hooks.notify(true);
  if (!input.actHeld()) sim.hold = null;
  else if (sim.hold && (sim.holdDelay -= dt) <= 0 && sim.actionLock <= 0 && sim.aim) interact(sim, g, sim.aim.tx, sim.aim.ty, hooks, { job: sim.hold });

  // the next thing worth doing
  sim.goalAcc += dt;
  if (sim.goalAcc > 0.3) {
    sim.goalAcc = 0;
    const done = advanceGuide(g);
    if (done) { sfx('love'); if (!g.hideGoals) hooks.toast(`✓ ${done.name}`); }
    const goal = g.hideGoals ? null : currentGoal(g);
    if (goal?.text !== sim.goal?.text) hooks.notify(true);
    sim.goal = goal;
  }

  // wandering NPCs and animals
  for (const [id, a] of Object.entries(sim.actors)) {
    if (a.zone !== p.zone) continue;
    const z = ZONES[a.zone];
    if (a.tx == null) {
      a.wait -= dt;
      if (a.wait <= 0) {
        const tx = a.hx + (Math.random() - 0.5) * 3, ty = a.hy + (Math.random() - 0.5) * 2;
        if (!z.solid[Math.floor(ty - 0.1)]?.[Math.floor(tx)]) { a.tx = tx; a.ty = ty; }
        a.wait = 2 + Math.random() * 4;
      }
    } else {
      const dx = a.tx - a.x, dy = a.ty - a.y, d = Math.hypot(dx, dy);
      const sp = (NPCS[id] ? 1.1 : 0.6) * dt;
      if (d < 0.05) { a.tx = null; }
      else {
        const nx = a.x + (dx / d) * Math.min(sp, d), ny = a.y + (dy / d) * Math.min(sp, d);
        if (z.solid[Math.floor(ny - 0.1)]?.[Math.floor(nx)]) a.tx = null;
        else { a.x = nx; a.y = ny; a.phase += dt * 6; a.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); }
      }
    }
  }

  // camera: critically damped follow, frame-rate independent
  const tgt = camTarget(sim, g);
  const k = 1 - Math.exp(-dt * 9);
  sim.cam.x += (tgt.x - sim.cam.x) * k;
  sim.cam.y += (tgt.y - sim.cam.y) * k;

  tickFx(sim, dt);

  // throttled HUD sync while moving (coords only; nothing else depends on it)
  sim.syncAcc += dt;
  if (sim.syncAcc > 0.5) { sim.syncAcc = 0; hooks.notify(); }
}

// ---------- fishing ----------
function tickFishing(sim, g, dt, moving, hooks) {
  const f = sim.fishing;
  if (moving) { sim.fishing = null; hooks.notify(true); return; } // walking off reels the line in
  const before = f.t;
  f.t += dt;
  if (before < f.biteAt && f.t >= f.biteAt) { sfx('bite'); navigator.vibrate?.(60); puff(sim, f.tx + 0.5, f.ty + 0.6, '#d6eaf8', 8, 0.6); hooks.notify(true); }
  else if (f.t > f.biteAt + A.biteWindow(g)) { sim.fishing = null; floatText(sim, g.player.x, g.player.y - 1.8, 'It got away...', '#e67e22'); hooks.notify(true); }
}
function pullLine(sim, g, hooks) {
  const f = sim.fishing;
  sim.fishing = null; sim.actionLock = 0.3;
  sim.swing = { tool: 'rod', t: 0, dur: 0.22, dir: g.player.facing };
  if (f.t < f.biteAt) { floatText(sim, g.player.x, g.player.y - 1.8, 'Too soon! Wait for the float to dip', '#e67e22'); sfx('splash'); }
  else {
    const r = A.landFish(g);
    sfx(r.sfx); floatText(sim, g.player.x, g.player.y - 1.8, r.float);
    puff(sim, f.tx + 0.5, f.ty + 0.6, '#d6eaf8', 10, 0.8);
    flushLevelUps(g, hooks);
  }
  hooks.notify(true);
}

// ---------- walking to a goal ----------
const BESIDE = 1.15; // tiles: a neighbouring tile
// The place a goal points at, in the zone the player is in now: the target itself, or the
// doorway that leads toward it.
function placeOf(sim, at) {
  if (!at?.npc) return at;
  const a = sim.actors[at.npc];
  return a && { zone: a.zone, x: a.x, y: a.y - 0.4 };
}
export function goalPoint(sim, g) {
  const to = placeOf(sim, sim.goal?.at);
  if (!to) return null;
  if (to.zone === g.player.zone) return to;
  const p = nextPortal(g.player.zone, to.zone);
  return p && { x: p.x + p.w / 2, y: p.y + p.h / 2, portal: p };
}
export function travelTo(sim, at) { if (at) { sim.travel = { at, tries: 0 }; sim.approach = null; sim.fishing = null; } }
function travelStep(sim, g) {
  const to = placeOf(sim, sim.travel.at);
  if (!to || sim.travel.tries > 12) { sim.travel = null; return; }
  if (to.zone === g.player.zone) {
    const tx = Math.floor(to.x), ty = Math.floor(to.y);
    sim.travel = null;
    // stop right beside it, so Act has it in hand
    if (distTo(g, tx, ty) > BESIDE) { sim.approach = newApproach(g, tx, ty, true, false, BESIDE) || newApproach(g, tx, ty, true); if (sim.approach) { sim.approach.arrive = true; sim.approach.brisk = true; } }
    else { faceToward(g, tx, ty); sim.focus = { tx, ty }; }
    return;
  }
  const p = nextPortal(g.player.zone, to.zone);
  if (!p) { sim.travel = null; return; }
  if (sim.portalCooldown > 0.4) return;
  sim.travel.tries++;
  sim.approach = newApproach(g, p.x, p.y, true);
  if (sim.approach) sim.approach.brisk = true;
}

function tickFx(sim, dt) {
  if (sim.swing) { sim.swing.t += dt; if (sim.swing.t >= sim.swing.dur) sim.swing = null; }
  for (const f of sim.floaters) { f.t += dt; f.y -= dt * 0.9; }
  sim.floaters = sim.floaters.filter(f => f.t < f.life);
  for (const q of sim.particles) { q.t += dt; q.x += q.vx * dt; q.y += q.vy * dt; }
  sim.particles = sim.particles.filter(q => q.t < q.life);
}

// pointer → tile
export function setPointer(sim, cx, cy, inside) {
  sim.pointer.x = cx; sim.pointer.y = cy; sim.pointer.inside = inside;
  sim.pointer.lastMove = sim.t;
  if (!inside) { sim.hover = null; return; }
  updateHover(sim);
}
function updateHover(sim) {
  const wx = sim.pointer.x + Math.round(sim.cam.x), wy = sim.pointer.y + Math.round(sim.cam.y);
  sim.hover = { tx: Math.floor(wx / TILE), ty: Math.floor(wy / TILE) };
}

// ---------- pointer actions and walk-to ----------
function newApproach(g, tx, ty, act, fromDrag = false, near = 0) {
  const route = findRoute(g, tx, ty, act, near);
  return route && { tx, ty, act, fromDrag, near, route, best: Infinity, stuck: 0 };
}

// Breadth-first search over the zone's tiles (rocks, fences and walls block) to the
// nearest tile from which the target is in reach, or to the target itself when just
// walking. Returns waypoints in tile units, or null if there's no way there.
function findRoute(g, tx, ty, act, near) {
  const zone = zoneOf(g), p = g.player;
  const W = zone.w, H = zone.h;
  const sx = Math.floor(p.x), sy = Math.floor(p.y - 0.1);
  const r = near ? near + 0.15 : p.onTractor ? REACH + 0.8 : REACH;
  const goal = (x, y) => act ? Math.hypot(tx + 0.5 - (x + 0.5), ty + 0.5 - (y + 0.2)) <= r - 0.15 : x === tx && y === ty;
  const free = (x, y) => !solidAt(g, zone, x, y);
  if (!act && !free(tx, ty)) return null;
  const prev = new Int32Array(W * H).fill(-2);
  const q = [sy * W + sx]; prev[sy * W + sx] = -1;
  let found = -1;
  for (let i = 0; i < q.length && i < 4000; i++) {
    const cur = q[i], x = cur % W, y = (cur / W) | 0;
    if (goal(x, y)) { found = cur; break; }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const nx = x + dx, ny = y + dy, n = ny * W + nx;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H || prev[n] !== -2 || !free(nx, ny)) continue;
      if (dx && dy && (!free(x + dx, y) || !free(x, y + dy))) continue; // no squeezing past corners
      prev[n] = cur; q.push(n);
    }
  }
  if (found < 0) return null;
  const route = [];
  for (let c = found; c !== -1 && c !== sy * W + sx; c = prev[c]) route.unshift({ x: (c % W) + 0.5, y: ((c / W) | 0) + 0.6 });
  // already on the right tile but standing at its far edge: step to the middle
  if (!route.length) route.push({ x: sx + 0.5, y: sy + 0.6 });
  return route;
}

// A click or tap on tile (tx,ty): act on it if it's in reach, otherwise walk over and
// act on arrival. A tap on open ground just walks there.
export function pointerAct(sim, g, tx, ty, hooks) {
  const c = contextAt(sim, g, tx, ty);
  sim.travel = null; sim.focus = null;
  if (sim.fishing) { pullLine(sim, g, hooks); return true; }
  sim.pointer.drag = c?.drag ? { verb: c.verb, auto: c.auto } : null;
  if (c?.info && sim.touch) floatText(sim, tx + 0.5, ty, c.label, '#cfe3f2'); // no hover on a phone
  if (inReach(g, tx, ty) && c && !c.info) { sim.approach = null; return interact(sim, g, tx, ty, hooks); }
  const zone = zoneOf(g);
  if (tx < 0 || ty < 0 || tx >= zone.w || ty >= zone.h) return false;
  sim.approach = newApproach(g, tx, ty, !!c && !c.info);
  // a row that starts out of reach queues its first tile too, or the drag would skip it
  if (sim.approach && sim.pointer.drag) { sim.approach.fromDrag = true; sim.pointer.path = [{ tx, ty }]; sim.pointer.lastTile = null; }
  if (!sim.approach && c && !c.info) floatText(sim, g.player.x, g.player.y - 1.6, "Can't get there", '#e67e22');
  return !!sim.approach;
}

// Tiles on a straight line between two tiles, excluding the start.
function tileLine(a, b) {
  const out = [], n = Math.max(Math.abs(b.tx - a.tx), Math.abs(b.ty - a.ty));
  for (let i = 1; i <= n; i++) out.push({ tx: Math.round(a.tx + ((b.tx - a.tx) * i) / n), ty: Math.round(a.ty + ((b.ty - a.ty) * i) / n) });
  return n ? out : [{ tx: b.tx, ty: b.ty }];
}

function approachStep(sim, g, dt, hooks) {
  const ap = sim.approach, p = g.player;
  if (ap.act && (ap.near ? distTo(g, ap.tx, ap.ty) <= ap.near : inReach(g, ap.tx, ap.ty))) {
    sim.approach = null;
    // a dragged row is worked by the queue in step(); a single click acts here
    if (ap.arrive) { faceToward(g, ap.tx, ap.ty); sim.focus = { tx: ap.tx, ty: ap.ty }; }
    else if (!ap.fromDrag) { sim.actionLock = 0; interact(sim, g, ap.tx, ap.ty, hooks); }
    return { x: 0, y: 0 };
  }
  // follow the route's waypoints; actions stop as soon as they're in reach
  while (ap.route.length > 1 && Math.hypot(ap.route[0].x - p.x, ap.route[0].y - p.y) < 0.3) { ap.route.shift(); ap.best = Infinity; }
  const wp = ap.route[0];
  if (!wp) { sim.approach = null; return { x: 0, y: 0 }; }
  const dx = wp.x - p.x, dy = wp.y - p.y, d = Math.hypot(dx, dy);
  if (ap.route.length === 1 && d < 0.12) { sim.approach = null; return { x: 0, y: 0 }; }
  // give up if we stop closing the distance (a fence or wall in the way)
  if (d < ap.best - 0.04) { ap.best = d; ap.stuck = 0; }
  else if ((ap.stuck += dt) > 0.5) {
    sim.approach = null;
    if (ap.fromDrag) sim.pointer.path = sim.pointer.path.filter(q => q.tx !== ap.tx || q.ty !== ap.ty);
    if (ap.act && !ap.fromDrag) floatText(sim, p.x, p.y - 1.6, "Can't reach", '#e67e22');
    return { x: 0, y: 0 };
  }
  const slow = ap.route.length === 1 && d < 0.5 ? Math.max(0.3, d / 0.5) : 1;
  return { x: (dx / d) * slow, y: (dy / d) * slow };
}

// Zone definitions. Tiles are single-character codes; objects are static props.
// Tile codes: g grass, d farmland dirt, p path, w water, b pier boards, s sand,
//             W wall, f wood floor, x fence, r rail, m tall steppe meadow (mowable)
export const SOLID_TILES = new Set(['w', 'W', 'x']);

function grid(w, h, fill) {
  return Array.from({ length: h }, () => Array(w).fill(fill));
}
function rect(t, x, y, w, h, c) {
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (t[j] && t[j][i] !== undefined) t[j][i] = c;
}
function treeBorder(objs, w, h, gaps, kind = 'birch') {
  const gap = (x, y) => gaps.some(g => x >= g.x && x < g.x + g.w && y >= g.y && y < g.y + g.h);
  for (let x = 0; x < w; x++) {
    if (!gap(x, 0)) objs.push({ type: 'tree', x, y: 0, kind: x % 3 ? kind : 'pine' });
    if (!gap(x, h - 1)) objs.push({ type: 'tree', x, y: h - 1, kind: x % 4 ? kind : 'pine' });
  }
  for (let y = 1; y < h - 1; y++) {
    if (!gap(0, y)) objs.push({ type: 'tree', x: 0, y, kind: y % 3 ? 'pine' : kind });
    if (!gap(w - 1, y)) objs.push({ type: 'tree', x: w - 1, y, kind: y % 3 ? 'pine' : kind });
  }
}
function building(objs, portals, o) {
  // o: {id, x, y, w, h, style, label, doorX, to, spawn}
  objs.push({ type: 'building', ...o });
  portals.push({ x: o.doorX, y: o.y + o.h, w: 1, h: 1, dir: 'up', to: o.to, spawn: o.spawn, label: `Enter ${o.label}` });
}
function interior(id, w, h, label, exitTo, exitSpawn, floor = 'f') {
  const tiles = grid(w, h, floor);
  rect(tiles, 0, 0, w, 2, 'W');           // back wall (2 tall for depth)
  rect(tiles, 0, 0, 1, h, 'W');
  rect(tiles, w - 1, 0, 1, h, 'W');
  rect(tiles, 0, h - 1, w, 1, 'W');
  const doorX = Math.floor(w / 2);
  tiles[h - 1][doorX] = 'f';              // doorway gap
  return {
    id, label, w, h, indoor: true, tiles,
    objects: [],
    portals: [{ x: doorX, y: h - 1, w: 1, h: 1, dir: 'down', to: exitTo, spawn: exitSpawn, label: 'Exit' }],
    entry: { x: doorX + 0.5, y: h - 2.5 },
  };
}

function farm() {
  const W = 40, H = 26;
  const tiles = grid(W, H, 'g');
  const objects = [], portals = [];
  rect(tiles, 4, 5, 19, 17, 'd');           // the 19×17 kolkhoz field
  rect(tiles, 23, 13, 17, 2, 'p');          // road east to the village
  rect(tiles, 28, 9, 1, 4, 'p');            // isba path
  rect(tiles, 12, 22, 2, 4, 'p');           // south track to the forest
  rect(tiles, 25, 22, 13, 1, 'r');          // rail siding
  for (let x = 3; x <= 23; x++) { tiles[4][x] = 'x'; }
  for (let y = 4; y <= 22; y++) { tiles[y][3] = 'x'; }
  for (let x = 3; x <= 23; x++) { if (x < 11 || x > 14) tiles[22][x] = 'x'; }
  for (let y = 4; y <= 22; y++) { if (y < 12 || y > 15) tiles[y][23] = 'x'; }
  treeBorder(objects, W, H, [{ x: 39, y: 13, w: 1, h: 2 }, { x: 12, y: 25, w: 2, h: 1 }]);
  building(objects, portals, { id: 'isba', x: 26, y: 4, w: 5, h: 4, style: 'isba', label: "Chairman's Isba", doorX: 28, to: 'isba', spawn: null });
  building(objects, portals, { id: 'barn', x: 32, y: 7, w: 6, h: 4, style: 'barn', label: 'Collective Barn', doorX: 34, to: 'barn', spawn: null });
  objects.push({ type: 'wagon', x: 29, y: 20, w: 3, h: 2, label: 'State Delivery Wagon', interact: 'deliver' });
  objects.push({ type: 'telegraph', x: 25, y: 9, w: 1, h: 1, label: 'Gosplan Telegraph', interact: 'gosplan' });
  objects.push({ type: 'well', x: 31, y: 16, w: 1, h: 1, label: 'Well', interact: 'refill' });
  portals.push({ x: 39, y: 13, w: 1, h: 2, dir: 'right', to: 'village', spawn: { x: 1.6, y: 14 }, label: 'To Krasnopolye' });
  portals.push({ x: 12, y: 25, w: 2, h: 1, dir: 'down', to: 'forest', spawn: { x: 13, y: 1.6 }, label: 'To the Volga Forest' });
  return { id: 'farm', label: 'Kolkhoz Fields', w: W, h: H, tiles, objects, portals };
}

function village() {
  const W = 40, H = 26;
  const tiles = grid(W, H, 'g');
  const objects = [], portals = [];
  rect(tiles, 0, 13, 40, 2, 'p');
  rect(tiles, 10, 10, 1, 3, 'p');
  rect(tiles, 23, 10, 1, 3, 'p');
  rect(tiles, 14, 15, 1, 5, 'p');
  rect(tiles, 14, 20, 2, 6, 'p');           // south track to the steppe
  rect(tiles, 26, 21, 1, 4, 'p');           // reading hut path
  rect(tiles, 16, 23, 10, 1, 'p');
  treeBorder(objects, W, H, [{ x: 0, y: 13, w: 1, h: 2 }, { x: 39, y: 13, w: 1, h: 2 }, { x: 14, y: 25, w: 2, h: 1 }]);
  building(objects, portals, { id: 'selpo', x: 7, y: 6, w: 7, h: 4, style: 'selpo', label: 'Selpo Cooperative', doorX: 10, to: 'selpo', spawn: null });
  building(objects, portals, { id: 'selsoviet', x: 19, y: 5, w: 9, h: 5, style: 'selsoviet', label: 'Selsoviet Hall', doorX: 23, to: 'selsoviet', spawn: null });
  objects.push({ type: 'house', x: 30, y: 5, w: 5, h: 4, style: 'isba', label: 'Sokolov house' });
  objects.push({ type: 'house', x: 7, y: 17, w: 5, h: 4, style: 'isba', label: 'Marfa\'s house' });
  building(objects, portals, { id: 'readinghut', x: 24, y: 17, w: 6, h: 4, style: 'readinghut', label: 'Reading Hut', doorX: 26, to: 'readinghut', spawn: null });
  objects.push({ type: 'well', x: 17, y: 17, w: 1, h: 1, label: 'Village Well', interact: 'refill' });
  objects.push({ type: 'tree', x: 4, y: 4, kind: 'birch' }, { type: 'tree', x: 35, y: 20, kind: 'birch' }, { type: 'tree', x: 20, y: 21, kind: 'pine' });
  objects.push({ type: 'banner', x: 16, y: 10, w: 2, h: 1, label: '«Вперёд к коллективу!»' });
  portals.push({ x: 0, y: 13, w: 1, h: 2, dir: 'left', to: 'farm', spawn: { x: 38.4, y: 14 }, label: 'To the Fields' });
  portals.push({ x: 39, y: 13, w: 1, h: 2, dir: 'right', to: 'mts', spawn: { x: 1.6, y: 12 }, label: 'To the MTS' });
  portals.push({ x: 14, y: 25, w: 2, h: 1, dir: 'down', to: 'steppe', spawn: { x: 15, y: 1.6 }, label: 'To the Steppe' });
  return { id: 'village', label: 'Krasnopolye Village', w: W, h: H, tiles, objects, portals };
}

function mts() {
  const W = 34, H = 22;
  const tiles = grid(W, H, 'g');
  const objects = [], portals = [];
  rect(tiles, 0, 11, 26, 2, 'p');
  rect(tiles, 8, 13, 20, 7, 'p');
  rect(tiles, 15, 10, 1, 1, 'p');
  treeBorder(objects, W, H, [{ x: 0, y: 11, w: 1, h: 2 }], 'pine');
  building(objects, portals, { id: 'workshop', x: 11, y: 4, w: 9, h: 6, style: 'workshop', label: 'MTS Workshop', doorX: 15, to: 'workshop', spawn: null });
  objects.push({ type: 'barrels', x: 22, y: 7, w: 2, h: 1, label: 'Kerosene drums' });
  objects.push({ type: 'tractorshed', x: 23, y: 14, w: 4, h: 4, label: 'Tractor bay', ground: true });
  portals.push({ x: 0, y: 11, w: 1, h: 2, dir: 'left', to: 'village', spawn: { x: 38.4, y: 14 }, label: 'To Krasnopolye' });
  return { id: 'mts', label: 'MTS Tractor Station', w: W, h: H, tiles, objects, portals };
}

function forest() {
  const W = 40, H = 26;
  const tiles = grid(W, H, 'g');
  const objects = [], portals = [];
  rect(tiles, 0, 17, 40, 1, 's');
  rect(tiles, 0, 18, 40, 7, 'w');
  rect(tiles, 18, 15, 2, 7, 'b');           // pier into the Volga
  rect(tiles, 12, 0, 2, 17, 'p');
  rect(tiles, 14, 15, 4, 2, 'p');
  treeBorder(objects, W, H, [{ x: 12, y: 0, w: 2, h: 1 }, { x: 0, y: 18, w: 1, h: 8 }, { x: 39, y: 18, w: 1, h: 8 }, { x: 1, y: 25, w: 38, h: 1 }], 'pine');
  const rng = mulberry(7);
  for (let i = 0; i < 46; i++) {
    const x = 2 + Math.floor(rng() * 36), y = 2 + Math.floor(rng() * 13);
    if (x >= 10 && x <= 15) continue;
    if (x >= 16 && x <= 24 && y >= 12) continue;
    if (objects.some(o => o.x === x && o.y === y)) continue;
    objects.push({ type: 'tree', x, y, kind: rng() > 0.45 ? 'birch' : 'pine', choppable: true });
  }
  portals.push({ x: 12, y: 0, w: 2, h: 1, dir: 'up', to: 'farm', spawn: { x: 13, y: 23.6 }, label: 'To the Fields' });
  return { id: 'forest', label: 'Volga Forest & River', w: W, h: H, tiles, objects, portals };
}

// Open steppe south of the village: hay meadows, Ilya's khutor and apiary, an old kurgan.
function steppe() {
  const W = 40, H = 26;
  const tiles = grid(W, H, 'g');
  const objects = [], portals = [];
  rect(tiles, 14, 0, 2, 9, 'p');            // track down from the village
  rect(tiles, 9, 8, 7, 1, 'p');             // to Ilya's gate
  rect(tiles, 9, 9, 1, 5, 'p');
  rect(tiles, 16, 8, 13, 1, 'p');           // east to the kurgan
  rect(tiles, 19, 11, 17, 3, 'm');          // hay meadows
  rect(tiles, 22, 14, 14, 8, 'm');
  rect(tiles, 2, 2, 10, 4, 'm');
  rect(tiles, 18, 2, 6, 4, 'm');
  // Ilya's yard: wattle fence round the khutor and hives
  for (let x = 3; x <= 17; x++) { tiles[14][x] = 'x'; tiles[23][x] = 'x'; }
  for (let y = 14; y <= 23; y++) { tiles[y][3] = 'x'; tiles[y][17] = 'x'; }
  tiles[14][9] = 'p';                       // gate
  rect(tiles, 9, 15, 1, 2, 'p');
  treeBorder(objects, W, H, [{ x: 14, y: 0, w: 2, h: 1 }], 'birch');
  objects.push({ type: 'house', x: 5, y: 15, w: 5, h: 4, style: 'isba', label: 'Ilya\'s khutor' });
  for (const [x, y] of [[11, 20], [13, 20], [15, 20], [12, 22], [14, 22]]) objects.push({ type: 'hive', x, y, w: 1, h: 1, label: 'Ilya\'s hives', interact: 'ilyahive' });
  objects.push({ type: 'kurgan', x: 28, y: 3, w: 5, h: 3, label: 'Kurgan (ancient burial mound)', interact: 'kurgan' });
  objects.push({ type: 'stonebaba', x: 30, y: 2, w: 1, h: 1, label: 'Stone baba' });
  objects.push({ type: 'haystack', x: 33, y: 9, w: 2, h: 2, label: 'Haystack' });
  objects.push({ type: 'tree', x: 6, y: 9, kind: 'birch' }, { type: 'tree', x: 25, y: 23, kind: 'birch' }, { type: 'tree', x: 37, y: 6, kind: 'pine' });
  portals.push({ x: 14, y: 0, w: 2, h: 1, dir: 'up', to: 'village', spawn: { x: 15, y: 23.6 }, label: 'To Krasnopolye' });
  return { id: 'steppe', label: 'Volga Steppe', w: W, h: H, tiles, objects, portals };
}

export function mulberry(a) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function buildInteriors(outdoor) {
  const door = (zoneId, bId) => {
    const b = outdoor[zoneId].objects.find(o => o.id === bId);
    return { zone: zoneId, spawn: { x: b.doorX + 0.5, y: b.y + b.h + 1.5 } };
  };
  const mk = (id, w, h, label, zoneId) => {
    const d = door(zoneId, id);
    const z = interior(id, w, h, label, d.zone, d.spawn);
    const p = outdoor[zoneId].portals.find(pp => pp.to === id);
    p.spawn = z.entry;
    return z;
  };
  const isba = mk('isba', 14, 10, "Chairman's Isba", 'farm');
  isba.objects.push(
    { type: 'bed', x: 1, y: 2, w: 2, h: 3, label: 'Bed', interact: 'sleep' },
    { type: 'stove', x: 10, y: 2, w: 3, h: 3, label: 'Russian Stove', interact: 'cook' },
    { type: 'table', x: 5, y: 4, w: 3, h: 2, label: 'Table' },
    { type: 'icon', x: 6, y: 1, w: 1, h: 1, label: 'Lenin portrait' },
    { type: 'chest', x: 4, y: 2, w: 1, h: 1, label: 'Backpack chest', interact: 'backpack' },
  );
  const barn = mk('barn', 16, 10, 'Collective Barn', 'farm');
  barn.floor = 'hay';
  barn.objects.push(
    { type: 'trough', x: 2, y: 2, w: 4, h: 1, label: 'Feed Trough', interact: 'feed' },
    { type: 'trough', x: 10, y: 2, w: 4, h: 1, label: 'Feed Trough', interact: 'feed' },
    { type: 'granary', x: 1, y: 3, w: 2, h: 2, label: 'Kolkhoz Granary', interact: 'granary' },
    { type: 'haybale', x: 1, y: 7, w: 1, h: 1, label: 'Hay' },
    { type: 'haybale', x: 14, y: 7, w: 1, h: 1, label: 'Hay' },
    { type: 'dungheap', x: 14, y: 3, w: 1, h: 1, label: 'Manure heap', interact: 'manure' },
  );
  const selpo = mk('selpo', 14, 9, 'Selpo Cooperative Store', 'village');
  selpo.objects.push(
    { type: 'counter', x: 3, y: 3, w: 8, h: 1, label: 'Selpo Counter', interact: 'shop' },
    { type: 'shelf', x: 1, y: 1, w: 4, h: 1, label: 'Shelves' },
    { type: 'shelf', x: 9, y: 1, w: 4, h: 1, label: 'Shelves' },
  );
  const selsoviet = mk('selsoviet', 18, 10, 'Selsoviet Hall', 'village');
  selsoviet.objects.push(
    { type: 'assembly', x: 5, y: 4, w: 8, h: 2, label: 'Village Assembly', interact: 'assembly' },
    { type: 'banner', x: 7, y: 1, w: 4, h: 1, label: 'Banner' },
    { type: 'bench', x: 3, y: 7, w: 4, h: 1, label: 'Bench' },
    { type: 'bench', x: 11, y: 7, w: 4, h: 1, label: 'Bench' },
    { type: 'noticeboard', x: 14, y: 1, w: 2, h: 1, label: 'Requests board', interact: 'board' },
  );
  const workshop = mk('workshop', 16, 10, 'MTS Workshop', 'mts');
  workshop.objects.push(
    { type: 'workbench', x: 9, y: 2, w: 4, h: 2, label: 'Workbench', interact: 'craft' },
    { type: 'engine', x: 2, y: 2, w: 2, h: 2, label: 'Spare engine block' },
    { type: 'barrels', x: 13, y: 6, w: 2, h: 1, label: 'Drums' },
  );
  const readinghut = mk('readinghut', 14, 9, 'Reading Hut · Изба-читальня', 'village');
  readinghut.objects.push(
    { type: 'blackboard', x: 5, y: 1, w: 4, h: 1, label: 'Blackboard' },
    { type: 'bookshelf', x: 1, y: 1, w: 3, h: 1, label: 'Pamphlets and primers', interact: 'study' },
    { type: 'bookshelf', x: 10, y: 1, w: 3, h: 1, label: 'Pamphlets and primers', interact: 'study' },
    { type: 'bench', x: 2, y: 5, w: 4, h: 1, label: 'Bench' },
    { type: 'bench', x: 8, y: 5, w: 4, h: 1, label: 'Bench' },
  );
  return { isba, barn, selpo, selsoviet, workshop, readinghut };
}

const outdoor = { farm: farm(), village: village(), mts: mts(), forest: forest(), steppe: steppe() };
export const ZONES = { ...outdoor, ...buildInteriors(outdoor) };

// Precompute static collision grids.
for (const z of Object.values(ZONES)) {
  z.solid = z.tiles.map(row => row.map(c => SOLID_TILES.has(c)));
  for (const o of z.objects) {
    if (o.type === 'tree') { z.solid[o.y][o.x] = true; continue; }
    if (o.ground) continue;
    const w = o.w || 1, h = o.h || 1;
    for (let j = o.y; j < o.y + h; j++) for (let i = o.x; i < o.x + w; i++) if (z.solid[j]) z.solid[j][i] = true;
  }
  // pier boards are walkable over water
  z.tiles.forEach((row, y) => row.forEach((c, x) => { if (c === 'b') z.solid[y][x] = false; }));
}

export const ZONE_NAMES = Object.fromEntries(Object.values(ZONES).map(z => [z.id, z.label]));

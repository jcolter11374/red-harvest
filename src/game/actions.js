// Pure game-rule transitions. Each mutates the game object `g` and returns a result
// { ok, msg?, sfx?, float? } so the engine can show feedback.
import { CROPS, ITEMS, NPCS, RECIPES, RESOLUTIONS, SEASONS, DAYS_PER_SEASON, SEASON_QUOTA, TOOLS_FOR_DEBRIS, DEBRIS_DROPS } from './data.js';
import { ZONES } from './maps.js';

const k = (x, y) => `${x},${y}`;
const fail = msg => ({ ok: false, msg, sfx: 'deny' });

// ---------- inventory ----------
export function countItem(g, id) {
  let n = 0;
  for (const s of g.hotbar) if (s && s.id === id) n += s.qty;
  for (const s of g.backpack) if (s.id === id) n += s.qty;
  return n;
}
export function addItem(g, id, qty = 1) {
  const kind = ITEMS[id]?.kind;
  if (kind === 'tool' && countItem(g, id) > 0) return;
  const hs = g.hotbar.find(s => s && s.id === id);
  if (hs) { hs.qty += qty; return; }
  const bs = g.backpack.find(s => s.id === id);
  if (bs) { bs.qty += qty; return; }
  const empty = g.hotbar.findIndex(s => !s);
  if (empty >= 0) g.hotbar[empty] = { id, qty };
  else g.backpack.push({ id, qty });
}
export function removeItem(g, id, qty = 1) {
  if (countItem(g, id) < qty) return false;
  let left = qty;
  for (const list of [g.backpack, g.hotbar]) {
    for (let i = 0; i < list.length && left > 0; i++) {
      const s = list[i];
      if (!s || s.id !== id) continue;
      const take = Math.min(s.qty, left);
      s.qty -= take; left -= take;
      if (s.qty <= 0) { if (list === g.hotbar) list[i] = null; else { list.splice(i, 1); i--; } }
    }
  }
  return true;
}
export const selectedItem = g => g.hotbar[g.player.selected];

function spend(g, cost) {
  if (g.player.energy < cost) return false;
  g.player.energy = Math.max(0, g.player.energy - cost);
  return true;
}
const hasTool = (g, id) => selectedItem(g)?.id === id;

// ---------- farming ----------
export function isFarmTile(zone, x, y) { return zone === 'farm' && ZONES.farm.tiles[y]?.[x] === 'd'; }

export function till(g, x, y) {
  const key = k(x, y);
  if (g.debris[key]) return fail('Clear the debris first');
  if (g.soil[key]) return fail('Already tilled');
  if (!spend(g, 2)) return fail('Too tired');
  g.soil[key] = { watered: g.weather === 'rain', crop: null };
  return { ok: true, sfx: 'till', float: 'Tilled' };
}
export function water(g, x, y) {
  const s = g.soil[k(x, y)];
  if (!s) return fail('Till the soil first');
  if (s.watered) return fail('Already watered');
  if (g.player.canWater <= 0) return fail('Can is empty: refill at a well or the Volga');
  if (!spend(g, 1)) return fail('Too tired');
  s.watered = true; g.player.canWater--;
  return { ok: true, sfx: 'water', float: `Water ${g.player.canWater}/${g.player.canMax}` };
}
export function plant(g, x, y) {
  const s = g.soil[k(x, y)];
  const item = selectedItem(g);
  const crop = ITEMS[item?.id]?.crop;
  if (!s) return fail('Till the soil first');
  if (s.crop) return fail('Something is already growing');
  if (!CROPS[crop].seasons.includes(g.time.season)) return fail(`${CROPS[crop].name} won't grow in ${g.time.season}`);
  removeItem(g, item.id, 1);
  s.crop = { type: crop, age: 0, ready: false };
  return { ok: true, sfx: 'plant', float: `Sowed ${CROPS[crop].name}` };
}
export function harvest(g, x, y) {
  const s = g.soil[k(x, y)];
  if (!s?.crop?.ready) return fail('Not ready yet');
  if (!spend(g, 1)) return fail('Too tired');
  const type = s.crop.type;
  const qty = Math.random() < 0.2 ? 2 : 1;
  addItem(g, type, qty);
  s.crop = null;
  g.player.trudodni += 0.5;
  return { ok: true, sfx: 'harvest', float: `+${qty} ${CROPS[type].name}` };
}
export function clearDebris(g, zone, x, y) {
  const key = k(x, y);
  const d = g.debris[key];
  if (zone !== 'farm' || !d) return fail('Nothing to clear');
  const need = TOOLS_FOR_DEBRIS[d];
  if (!hasTool(g, need) && !(d === 'weed' && hasTool(g, 'hoe'))) return fail(`Need the ${ITEMS[need].name}`);
  if (!spend(g, d === 'weed' ? 1 : 4)) return fail('Too tired');
  delete g.debris[key];
  addItem(g, DEBRIS_DROPS[d], d === 'weed' ? 1 : 2);
  return { ok: true, sfx: d === 'rock' ? 'rock' : d === 'stump' ? 'chop' : 'cut', float: `+${d === 'weed' ? 1 : 2} ${ITEMS[DEBRIS_DROPS[d]].name}` };
}
export function chopTree(g, zone, x, y) {
  const key = `${zone}:${x},${y}`;
  if (g.chopped[key] === g.dayIndex) return fail('Already chopped today');
  if (!spend(g, 5)) return fail('Too tired');
  g.chopped[key] = g.dayIndex;
  addItem(g, 'wood', 2);
  return { ok: true, sfx: 'chop', float: '+2 Wood' };
}
export function refill(g) {
  if (g.player.canWater >= g.player.canMax) return fail('The can is already full');
  g.player.canWater = g.player.canMax;
  return { ok: true, sfx: 'water', float: 'Can refilled' };
}
export function forage(g, zone, x, y) {
  const key = `${zone}:${x},${y}`;
  const id = g.forage[key];
  if (!id) return fail('Nothing here');
  delete g.forage[key];
  addItem(g, id, 1);
  return { ok: true, sfx: 'pickup', float: `+1 ${ITEMS[id].name}` };
}
export function fish(g) {
  if (!spend(g, 4)) return fail('Too tired');
  const r = Math.random();
  const fishId = r < 0.05 ? 'sterlet' : r < 0.3 ? 'pike' : r < 0.75 ? 'perch' : null;
  if (!fishId) return { ok: true, sfx: 'splash', float: 'Nothing bit...' };
  addItem(g, fishId, 1);
  return { ok: true, sfx: 'catch', float: `Caught a ${ITEMS[fishId].name}!` };
}
export function eat(g, id) {
  const it = ITEMS[id];
  if (!it?.energy) return fail("That isn't edible");
  if (!removeItem(g, id, 1)) return fail('None left');
  g.player.energy = Math.min(g.player.maxEnergy, g.player.energy + it.energy);
  if (it.speed) g.player.speedBuff = it.speed;
  return { ok: true, sfx: 'eat', float: `+${it.energy} energy` };
}

// ---------- livestock ----------
export function feedAnimals(g) {
  const hungry = g.livestock.filter(a => !a.fed);
  if (!hungry.length) return fail('Everyone is already fed');
  if (!spend(g, 3)) return fail('Too tired');
  hungry.forEach(a => { a.fed = true; });
  g.kolkhoz.solidarity += 1;
  return { ok: true, sfx: 'feed', float: `Fed ${hungry.length} animals` };
}
export function tendAnimal(g, id) {
  const a = g.livestock.find(x => x.id === id);
  if (!a) return fail('');
  if (a.product) {
    a.product = false;
    addItem(g, a.kind === 'cow' ? 'milk' : 'egg', 1);
    return { ok: true, sfx: 'pickup', float: a.kind === 'cow' ? '+1 Milk' : '+1 Egg' };
  }
  if (a.pettedDay === g.dayIndex) return { ok: true, sfx: 'blip', float: `${a.name} is content` };
  a.pettedDay = g.dayIndex; a.affection = Math.min(10, a.affection + 1);
  return { ok: true, sfx: 'pet', float: `${a.name} ♥ ${a.affection}` };
}

// ---------- economy & community ----------
export function buy(g, id, qty = 1) {
  const cost = ITEMS[id].price * qty;
  if (g.player.rubles < cost) return fail('Not enough rubles');
  g.player.rubles -= cost; addItem(g, id, qty);
  return { ok: true, sfx: 'coin', msg: `Bought ${qty} ${ITEMS[id].name}` };
}
export function sell(g, id, qty = 1) {
  if (ITEMS[id].kind === 'tool') return fail('The kolkhoz needs its tools');
  if (!removeItem(g, id, qty)) return fail('Not enough to sell');
  const gain = Math.floor(ITEMS[id].price * 0.8) * qty;
  g.player.rubles += gain;
  return { ok: true, sfx: 'coin', msg: `Sold for ${gain} ₽` };
}
export function deliver(g, id, qty = 1) {
  if (ITEMS[id]?.kind !== 'crop') return fail('Only harvested crops count toward the Plan');
  if (!removeItem(g, id, qty)) return fail('Not enough');
  const poods = CROPS[id].poods * qty;
  g.kolkhoz.delivered += poods;
  g.player.trudodni += poods;
  g.player.rubles += 6 * qty; // state procurement price, deliberately low
  return { ok: true, sfx: 'deliver', msg: `Delivered ${poods} pood${poods > 1 ? 's' : ''} to the State` };
}
export function craft(g, station, recipeId) {
  const r = RECIPES[station].find(x => x.id === recipeId);
  if (!r) return fail('Unknown recipe');
  if (r.unique && countItem(g, r.makes) > 0) return fail('You already have one');
  for (const [id, n] of Object.entries(r.needs)) if (countItem(g, id) < n) return fail(`Need ${n} ${ITEMS[id].name}`);
  for (const [id, n] of Object.entries(r.needs)) removeItem(g, id, n);
  addItem(g, r.makes, 1);
  return { ok: true, sfx: station === 'stove' ? 'cook' : 'craft', msg: `Made ${ITEMS[r.makes].name}` };
}
export function talk(g, npcId) {
  const n = g.npcs[npcId];
  if (!n.talkedToday) { n.talkedToday = true; n.friendship = Math.min(10, n.friendship + 0.5); g.kolkhoz.solidarity += 0.5; }
}
export function gift(g, npcId, itemId) {
  const n = g.npcs[npcId];
  if (n.giftedToday) return fail('They already received a gift today');
  if (!itemId || ITEMS[itemId].kind === 'tool') return fail('Select a non-tool item in the hotbar to give');
  if (!removeItem(g, itemId, 1)) return fail('None left');
  n.giftedToday = true;
  const loved = NPCS[npcId].likes.includes(itemId);
  n.friendship = Math.min(10, n.friendship + (loved ? 2 : 1));
  g.kolkhoz.solidarity += loved ? 2 : 1;
  return { ok: true, sfx: loved ? 'love' : 'blip', msg: loved ? `${NPCS[npcId].name} loves it!` : `${NPCS[npcId].name} thanks you.` };
}
export function passResolution(g, id) {
  const r = RESOLUTIONS.find(x => x.id === id);
  if (g.kolkhoz.resolutions.includes(id)) return fail('Already passed');
  if (g.player.rubles < r.cost.rubles) return fail('The kolkhoz treasury is short');
  if (g.kolkhoz.solidarity < r.cost.solidarity) return fail('Not enough solidarity: talk with and help the villagers');
  g.player.rubles -= r.cost.rubles; g.kolkhoz.solidarity -= r.cost.solidarity;
  g.kolkhoz.resolutions.push(id);
  if (id === 'rations') { g.player.maxEnergy += 30; g.player.energy += 30; }
  return { ok: true, sfx: 'fanfare', msg: `Resolution passed: ${r.name}` };
}

// ---------- tractor ----------
export function repairTractor(g) {
  const t = g.tractor;
  if (t.repaired) return fail('Already running');
  if (countItem(g, 'parts') < 2) return fail('Need 2 Tractor Parts (workbench or Selpo)');
  if (countItem(g, 'fuel') < 1) return fail('Need 1 Kerosene (Selpo)');
  removeItem(g, 'parts', 2); removeItem(g, 'fuel', 1);
  t.repaired = true; t.condition = 100; t.fuel = 60;
  g.kolkhoz.solidarity += 3;
  return { ok: true, sfx: 'fanfare', msg: 'The Fordson-Putilovets roars to life!' };
}
export function refuelTractor(g) {
  if (!removeItem(g, 'fuel', 1)) return fail('No kerosene');
  g.tractor.fuel = Math.min(100, g.tractor.fuel + 50);
  return { ok: true, sfx: 'water', float: `Fuel ${Math.round(g.tractor.fuel)}%` };
}

// ---------- day cycle ----------
function rollWeather(season) {
  const r = Math.random();
  if (season === 'winter') return r < 0.5 ? 'snow' : 'clear';
  if (season === 'autumn') return r < 0.4 ? 'rain' : r < 0.7 ? 'overcast' : 'clear';
  return r < 0.25 ? 'rain' : r < 0.4 ? 'overcast' : 'clear';
}

export function endDay(g, { passedOut = false } = {}) {
  const summary = { grown: 0, withered: 0, products: 0, seasonChange: null, passedOut };
  // crops
  for (const s of Object.values(g.soil)) {
    if (!s.crop) { s.watered = false; continue; }
    const c = CROPS[s.crop.type];
    if (s.watered && !s.crop.ready) { s.crop.age++; summary.grown++; if (s.crop.age >= c.days) s.crop.ready = true; }
    s.watered = false;
  }
  // livestock
  for (const a of g.livestock) { if (a.fed) { a.product = true; summary.products++; } a.fed = false; }
  for (const n of Object.values(g.npcs)) { n.talkedToday = false; n.giftedToday = false; }
  // calendar
  g.dayIndex++; g.stats.daysPlayed++;
  g.time.day++; g.time.minute = 6 * 60;
  if (g.time.day > DAYS_PER_SEASON) {
    const met = g.kolkhoz.delivered >= g.kolkhoz.quota;
    const prev = g.time.season;
    const idx = (SEASONS.indexOf(prev) + 1) % 4;
    g.time.season = SEASONS[idx]; g.time.day = 1;
    if (idx === 0) g.time.year++;
    g.kolkhoz.solidarity = Math.max(0, g.kolkhoz.solidarity + (met ? 10 : -10));
    if (met) { g.player.rubles += 200; g.kolkhoz.seasonsMet++; }
    summary.seasonChange = { from: prev, to: g.time.season, met, delivered: g.kolkhoz.delivered, quota: g.kolkhoz.quota };
    g.kolkhoz.quota = SEASON_QUOTA[g.time.season] + g.kolkhoz.seasonsMet * 5;
    g.kolkhoz.delivered = 0;
    g.telegrams.unshift({ id: `t${Date.now()}`, day: `${g.time.season} 1`, read: false,
      text: met ? `TO CHAIRMAN STOP ${prev.toUpperCase()} PLAN FULFILLED STOP BONUS 200 RUBLES STOP NEW QUOTA ${g.kolkhoz.quota} POODS STOP`
                : `TO CHAIRMAN STOP ${prev.toUpperCase()} PLAN NOT FULFILLED ${summary.seasonChange.delivered} OF ${summary.seasonChange.quota} STOP EXPLANATION EXPECTED STOP NEW QUOTA ${g.kolkhoz.quota} POODS STOP` });
    for (const s of Object.values(g.soil)) {
      if (s.crop && !CROPS[s.crop.type].seasons.includes(g.time.season)) { s.crop = null; summary.withered++; }
    }
  }
  if (g.kolkhoz.resolutions.includes('literacy') && g.dayIndex % 7 === 0) for (const n of Object.values(g.npcs)) n.friendship = Math.min(10, n.friendship + 1);
  // weather
  g.weather = g.forecast; g.forecast = rollWeather(g.time.season);
  if (g.weather === 'rain') for (const s of Object.values(g.soil)) s.watered = true;
  // nature: weeds creep back, forage respawns
  const farm = ZONES.farm;
  for (let i = 0; i < 3; i++) {
    const x = 4 + Math.floor(Math.random() * 19), y = 5 + Math.floor(Math.random() * 17);
    const key = k(x, y);
    if (farm.tiles[y][x] === 'd' && !g.soil[key] && !g.debris[key]) g.debris[key] = 'weed';
  }
  const forest = ZONES.forest;
  for (let i = 0; i < 4; i++) {
    const x = 2 + Math.floor(Math.random() * 36), y = 2 + Math.floor(Math.random() * 15);
    if (!forest.solid[y][x] && forest.tiles[y][x] === 'g' && g.time.season !== 'winter') g.forage[`forest:${x},${y}`] = Math.random() < 0.5 ? 'mushroom' : 'berries';
  }
  // player
  g.player.energy = passedOut ? Math.round(g.player.maxEnergy * 0.6) : g.player.maxEnergy;
  if (passedOut) g.player.rubles = Math.max(0, g.player.rubles - 20);
  g.player.speedBuff = 0;
  g.player.zone = 'isba'; g.player.x = 3.5; g.player.y = 6; g.player.facing = 'down';
  if (g.player.onTractor) g.player.onTractor = false;
  return summary;
}

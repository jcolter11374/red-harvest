// Pure game-rule transitions. Each mutates the game object `g` and returns a result
// { ok, msg?, sfx?, float? } so the engine can show feedback.
import { CROPS, ITEMS, NPCS, RECIPES, RESOLUTIONS, SEASONS, DAYS_PER_SEASON, SEASON_QUOTA, TOOLS_FOR_DEBRIS, DEBRIS_DROPS,
  RATION_PER_DAY, HUNGER_EXODUS_DAYS, MAX_STRIKES, PROCUREMENT_PER_POOD, BRIGADE_COST, CROW_CHANCE, SCARECROW_RADIUS,
  START_FERTILITY, FERTILITY_DOUBLE, SKILLS, SKILL_XP, MOW_REGROW_DAYS, HIVE_DAYS, HIVE_MAX, BLOOM_RADIUS, STEPPE_FORAGE,
  REQUEST_MAX, REQUEST_POOL, FRIEND_GIFT_AT } from './data.js';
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
// The engine can lend the right tool for one action (tap a rock with the hoe out and the pickaxe
// does the job) without changing what the player has selected.
let lent = null;
export function withTool(id, fn) { lent = { id, qty: 1 }; try { return fn(); } finally { lent = null; } }
export const selectedItem = g => lent || g.hotbar[g.player.selected];

function spend(g, cost) {
  if (g.player.energy < cost) return false;
  g.player.energy = Math.max(0, g.player.energy - cost);
  return true;
}
const hasTool = (g, id) => selectedItem(g)?.id === id;

// ---------- skills ----------
export function skillLevel(g, skill) {
  const xp = g.skills?.[skill] || 0;
  let lvl = 1;
  for (let i = 1; i < SKILL_XP.length; i++) if (xp >= SKILL_XP[i]) lvl = i + 1;
  return lvl;
}
export const hasPerk = (g, skill, level) => skillLevel(g, skill) >= level;
export function gainXp(g, skill, n) {
  if (!g.skills) g.skills = { farming: 0, husbandry: 0, fishing: 0, foraging: 0 };
  const before = skillLevel(g, skill);
  g.skills[skill] = (g.skills[skill] || 0) + n;
  const after = skillLevel(g, skill);
  if (after > before) (g.levelUps ||= []).push(`${SKILLS[skill].name} level ${after}! ${SKILLS[skill].perks[after - 2]}.`);
}
export const fertility = s => (s?.fert ?? START_FERTILITY);

// ---------- farming ----------
export function isFarmTile(zone, x, y) { return zone === 'farm' && ZONES.farm.tiles[y]?.[x] === 'd'; }

export function till(g, x, y) {
  const key = k(x, y);
  if (g.debris[key]) return fail('Clear the debris first');
  if (g.soil[key]) return fail('Already tilled');
  if (!spend(g, hasPerk(g, 'farming', 2) ? 1 : 2)) return fail('Too tired');
  g.soil[key] = { watered: g.weather === 'rain', crop: null, fert: START_FERTILITY };
  gainXp(g, 'farming', 0.5);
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
  const saved = hasPerk(g, 'farming', 4) && Math.random() < 0.2;
  if (!saved) removeItem(g, item.id, 1);
  // planting the same crop again draws down the soil; rotating crops does not
  let tired = false;
  if (s.last === crop && !CROPS[crop].legume) { s.fert = Math.max(0, fertility(s) - 1); tired = true; }
  const head = hasPerk(g, 'farming', 5) ? 1 : 0;
  s.crop = { type: crop, age: head, ready: head >= CROPS[crop].days };
  gainXp(g, 'farming', 0.5);
  const note = saved ? ' (seed saved)' : tired ? ` · soil ${['exhausted', 'poor', 'good'][s.fert] || 'tired'}: rotate crops` : '';
  return { ok: true, sfx: 'plant', float: `Sowed ${CROPS[crop].name}${note}` };
}
export function harvest(g, x, y) {
  const s = g.soil[k(x, y)];
  if (!s?.crop?.ready) return fail('Not ready yet');
  if (!spend(g, 1)) return fail('Too tired');
  const type = s.crop.type;
  const fert = fertility(s);
  const qty = Math.random() < FERTILITY_DOUBLE[fert] + (hasPerk(g, 'farming', 3) ? 0.1 : 0) ? 2 : 1;
  addItem(g, type, qty);
  s.crop = null; s.last = type;
  if (CROPS[type].legume) s.fert = Math.min(3, fert + 1); // peas fix nitrogen
  g.player.trudodni += 0.5;
  gainXp(g, 'farming', 2);
  return { ok: true, sfx: 'harvest', float: `+${qty} ${CROPS[type].name}${CROPS[type].legume && fert < 3 ? ' · soil enriched' : ''}` };
}
export function spreadManure(g, x, y) {
  const s = g.soil[k(x, y)];
  if (!s) return fail('Till the soil first');
  if (fertility(s) >= 3) return fail('This soil is already rich');
  if (!spend(g, 1)) return fail('Too tired');
  if (!removeItem(g, 'manure', 1)) return fail('No manure');
  s.fert = fertility(s) + 1;
  gainXp(g, 'farming', 0.5);
  return { ok: true, sfx: 'till', float: `Soil ${['exhausted', 'poor', 'good', 'rich'][s.fert]}` };
}
export function clearDebris(g, zone, x, y) {
  const key = k(x, y);
  const d = g.debris[key];
  if (zone !== 'farm' || !d) return fail('Nothing to clear');
  const need = TOOLS_FOR_DEBRIS[d];
  if (!hasTool(g, need) && !(d === 'weed' && hasTool(g, 'hoe'))) return fail(`Need the ${ITEMS[need].name}`);
  const light = d === 'weed' || d === 'scarecrow' || d === 'hive';
  const n = light ? 1 : 2;
  if (!spend(g, light ? 1 : 4)) return fail('Too tired');
  delete g.debris[key];
  if (d === 'hive') { const h = g.hives[key]; if (h?.honey) addItem(g, 'honey', h.honey); delete g.hives[key]; }
  addItem(g, DEBRIS_DROPS[d], n);
  return { ok: true, sfx: d === 'rock' ? 'rock' : d === 'stump' ? 'chop' : 'cut', float: `+${n} ${ITEMS[DEBRIS_DROPS[d]].name}` };
}
export function placeScarecrow(g, x, y) {
  const key = k(x, y);
  if (!isFarmTile('farm', x, y)) return fail('Scarecrows go on the field');
  if (g.debris[key] || g.soil[key]) return fail('Needs a clear, untilled tile');
  if (!removeItem(g, 'scarecrow', 1)) return fail('No scarecrow');
  g.debris[key] = 'scarecrow';
  return { ok: true, sfx: 'craft', float: 'Scarecrow up' };
}
export const scarecrowCovers = (g, x, y) => Object.entries(g.debris).some(([key, d]) => {
  if (d !== 'scarecrow') return false;
  const [sx, sy] = key.split(',').map(Number);
  return Math.max(Math.abs(sx - x), Math.abs(sy - y)) <= SCARECROW_RADIUS;
});
export function placeHive(g, x, y) {
  const key = k(x, y);
  if (!isFarmTile('farm', x, y)) return fail('Hives go on the field, near the flowers');
  if (g.debris[key] || g.soil[key]) return fail('Needs a clear, untilled tile');
  if (!removeItem(g, 'beehive', 1)) return fail('No beehive');
  g.debris[key] = 'hive';
  g.hives[key] = { honey: 0, age: 0 };
  return { ok: true, sfx: 'craft', float: 'Hive placed: the bees will settle in' };
}
export function collectHoney(g, x, y) {
  const h = g.hives[k(x, y)];
  if (!h?.honey) return fail(g.time.season === 'winter' ? 'The bees are wintering' : 'The comb is not full yet');
  addItem(g, 'honey', h.honey);
  const n = h.honey; h.honey = 0;
  gainXp(g, 'husbandry', 2 * n);
  return { ok: true, sfx: 'pickup', float: `+${n} Honey` };
}
// Is anything blooming for the bees near this hive?
export function bloomNear(g, x, y) {
  return Object.entries(g.soil).some(([key, s]) => {
    if (!s.crop || !CROPS[s.crop.type].bloom || s.crop.age < CROPS[s.crop.type].days / 2) return false;
    const [sx, sy] = key.split(',').map(Number);
    return Math.max(Math.abs(sx - x), Math.abs(sy - y)) <= BLOOM_RADIUS;
  });
}
export function chopTree(g, zone, x, y) {
  const key = `${zone}:${x},${y}`;
  if (g.chopped[key] === g.dayIndex) return fail('Already chopped today');
  if (!spend(g, 5)) return fail('Too tired');
  g.chopped[key] = g.dayIndex;
  const n = hasPerk(g, 'foraging', 2) ? 3 : 2;
  addItem(g, 'wood', n);
  gainXp(g, 'foraging', 1);
  return { ok: true, sfx: 'chop', float: `+${n} Wood` };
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
  const n = hasPerk(g, 'foraging', 3) && Math.random() < 0.3 ? 2 : 1;
  addItem(g, id, n);
  gainXp(g, 'foraging', 2);
  return { ok: true, sfx: 'pickup', float: `+${n} ${ITEMS[id].name}` };
}
// ---------- the steppe ----------
export function isMeadow(zone, x, y) { return zone === 'steppe' && ZONES.steppe.tiles[y]?.[x] === 'm'; }
export const meadowGrown = (g, x, y) => g.time.season !== 'winter' && !(g.dayIndex - (g.mown[k(x, y)] ?? -99) < MOW_REGROW_DAYS);
export function mow(g, x, y) {
  if (g.time.season === 'winter') return fail('Nothing to mow under the snow');
  if (!meadowGrown(g, x, y)) return fail('Mown recently: it grows back in a few days');
  if (!spend(g, 2)) return fail('Too tired');
  g.mown[k(x, y)] = g.dayIndex;
  const n = hasPerk(g, 'foraging', 4) ? 2 : 1;
  addItem(g, 'hay', n);
  gainXp(g, 'foraging', 1);
  return { ok: true, sfx: 'cut', float: `+${n} Hay` };
}
export function digKurgan(g) {
  if (!hasTool(g, 'pickaxe')) return fail('Need the Pickaxe');
  if (g.unlocks.dugDay === g.dayIndex) return fail('Enough digging for one day');
  if (g.time.season === 'winter') return fail('The ground is frozen hard');
  if (!spend(g, 8)) return fail('Too tired');
  g.unlocks.dugDay = g.dayIndex;
  gainXp(g, 'foraging', 2);
  const luck = hasPerk(g, 'foraging', 5) ? 2 : 1;
  const r = Math.random();
  if (r < 0.07 * luck) { addItem(g, 'relic', 1); return { ok: true, sfx: 'fanfare', float: 'A bronze mirror, green with age!' }; }
  if (r < 0.07 * luck + 0.3) { addItem(g, 'arrowhead', 1); return { ok: true, sfx: 'pickup', float: '+1 Bronze Arrowhead' }; }
  if (r < 0.75) { addItem(g, 'stone', 2); return { ok: true, sfx: 'rock', float: 'Only stones and old roots (+2 Stone)' }; }
  return { ok: true, sfx: 'rock', float: 'Nothing but steppe earth' };
}
export function takeManure(g) {
  const n = Math.floor(g.manurePile || 0);
  if (!n) return fail('The heap is empty: fed cows leave manure overnight');
  addItem(g, 'manure', n); g.manurePile -= n;
  return { ok: true, sfx: 'pickup', float: `+${n} Manure` };
}
// One hour with the reading hut's pamphlets.
export function study(g, skill) {
  if (g.unlocks.studiedDay === g.dayIndex) return fail('Your head is full. Come back tomorrow');
  if (!spend(g, 10)) return fail('Too tired to read');
  g.unlocks.studiedDay = g.dayIndex;
  g.time.minute += 60;
  const n = g.unlocks.gifts.includes('lidia') ? 30 : 15;
  gainXp(g, skill, n);
  return { ok: true, sfx: 'blip', msg: `An hour of reading: +${n} ${SKILLS[skill].name} experience` };
}
// Casting costs the energy; the engine then waits for a bite, and landFish runs only if the
// player pulls in time.
export function castLine(g) {
  if (!spend(g, hasPerk(g, 'fishing', 4) ? 2 : 4)) return fail('Too tired');
  gainXp(g, 'fishing', 1);
  return { ok: true, sfx: 'splash', cast: true };
}
// Seconds a bite lasts before the fish is gone.
export const biteWindow = g => 0.9 + (hasPerk(g, 'fishing', 2) ? 0.35 : 0) + (g.unlocks.gifts.includes('pyotr') ? 0.25 : 0);
export function landFish(g) {
  const r = Math.random();
  const lure = g.unlocks.gifts.includes('pyotr');
  const st = 0.05 * (hasPerk(g, 'fishing', 5) ? 2 : 1) + (lure ? 0.03 : 0);
  const pk = st + 0.25 + (hasPerk(g, 'fishing', 3) ? 0.1 : 0);
  const fishId = r < st ? 'sterlet' : r < pk ? 'pike' : 'perch';
  gainXp(g, 'fishing', fishId === 'sterlet' ? 6 : 2);
  addItem(g, fishId, 1);
  return { ok: true, sfx: 'catch', float: `Caught a ${ITEMS[fishId].name}!` };
}
// What to eat when no food is selected: the cheapest thing in the bags.
export function pantryPick(g) {
  return [...g.hotbar, ...g.backpack].filter(s => s && ITEMS[s.id].energy).sort((a, b) => ITEMS[a.id].price - ITEMS[b.id].price)[0]?.id;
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
  const fodder = countItem(g, 'hay') + countItem(g, 'fiber');
  if (fodder <= 0) return fail('No fodder: buy hay at the Selpo or cut weeds for fiber');
  if (!hasPerk(g, 'husbandry', 2) && !spend(g, 3)) return fail('Too tired');
  const fed = hungry.slice(0, fodder);
  gainXp(g, 'husbandry', fed.length * 0.5);
  for (const a of fed) { if (!removeItem(g, 'hay', 1)) removeItem(g, 'fiber', 1); a.fed = true; }
  if (fed.length < hungry.length) { g.kolkhoz.solidarity += 0.5; return { ok: true, sfx: 'feed', float: `Fed ${fed.length} of ${hungry.length}: need more fodder` }; }
  g.kolkhoz.solidarity += 1;
  return { ok: true, sfx: 'feed', float: `Fed ${hungry.length} animals` };
}
export function tendAnimal(g, id) {
  const a = g.livestock.find(x => x.id === id);
  if (!a) return fail('');
  if (a.product) {
    const n = typeof a.product === 'number' ? a.product : 1;
    a.product = false;
    addItem(g, a.kind === 'cow' ? 'milk' : 'egg', n);
    gainXp(g, 'husbandry', 1);
    return { ok: true, sfx: 'pickup', float: `+${n} ${a.kind === 'cow' ? 'Milk' : 'Egg'}${n > 1 ? ' (happy animal!)' : ''}` };
  }
  if (a.pettedDay === g.dayIndex) return { ok: true, sfx: 'blip', float: `${a.name} is content` };
  a.pettedDay = g.dayIndex; a.affection = Math.min(10, a.affection + 1);
  gainXp(g, 'husbandry', 0.5);
  return { ok: true, sfx: 'pet', float: `${a.name} ♥ ${a.affection}` };
}

// ---------- economy & community ----------
export function buy(g, id, qty = 1) {
  const cost = ITEMS[id].price * qty;
  if (g.player.rubles < cost) return fail('Not enough rubles');
  g.player.rubles -= cost; addItem(g, id, qty);
  if (ITEMS[id].kind === 'seed') g.guide.flags.seeds = true;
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
  g.kolkhoz.delivered += poods; g.guide.flags.delivered = true;
  g.player.trudodni += poods;
  g.player.rubles += PROCUREMENT_PER_POOD * poods; // state procurement price, deliberately low
  return { ok: true, sfx: 'deliver', msg: `Delivered ${poods} pood${poods > 1 ? 's' : ''} to the State` };
}
export function storeGranary(g, id, qty = 1) {
  const food = CROPS[id]?.food;
  if (!food) return fail(CROPS[id] ? `${CROPS[id].name} is an industrial crop: the village can't eat it` : 'Only food crops go in the granary');
  if (!removeItem(g, id, qty)) return fail('Not enough');
  g.kolkhoz.granary += food * qty; g.guide.flags.stored = true;
  g.player.trudodni += 0.5 * qty;
  g.kolkhoz.solidarity += 0.1 * qty;
  return { ok: true, sfx: 'feed', msg: `+${food * qty} rations in the kolkhoz granary` };
}
// Spend workday credits: the brigade waters every sown plot today.
export function orderBrigade(g) {
  const kz = g.kolkhoz;
  if (kz.brigadeDay === g.dayIndex) return fail('The brigade is already out in the fields today');
  if (kz.hungerDays > 0 || kz.granary < BRIGADE_COST.rations) return fail('Hungry people do not work: fill the granary first');
  if (g.player.trudodni < BRIGADE_COST.trudodni) return fail(`Need ${BRIGADE_COST.trudodni} trudodni to pay the brigade`);
  const plots = Object.values(g.soil).filter(s => s.crop && !s.watered);
  if (!plots.length) return fail('No dry sown plots to water');
  g.player.trudodni -= BRIGADE_COST.trudodni; kz.granary -= BRIGADE_COST.rations; kz.brigadeDay = g.dayIndex;
  plots.forEach(s => { s.watered = true; });
  return { ok: true, sfx: 'fanfare', msg: `Anya's brigade watered ${plots.length} plots` };
}
export function craft(g, station, recipeId) {
  const r = RECIPES[station].find(x => x.id === recipeId);
  if (!r) return fail('Unknown recipe');
  if (r.locked && !g.unlocks.gifts.includes(r.locked)) return fail(`Not yet: ${NPCS[r.locked].short} has to teach you`);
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

// ---------- requests board ----------
// Is this item something the village could plausibly get hold of right now?
function requestable(g, id) {
  if (CROPS[id]) return CROPS[id].seasons.includes(g.time.season);
  if (['tulip', 'thyme', 'rosehip'].includes(id)) return STEPPE_FORAGE[g.time.season].includes(id);
  if (['mushroom', 'berries'].includes(id)) return g.time.season !== 'winter';
  if (id === 'honey') return Object.keys(g.hives).length > 0 && g.time.season !== 'winter';
  if (id === 'arrowhead') return g.time.season !== 'winter';
  if (id === 'milk' || id === 'egg') return g.livestock.length > 0;
  return true;
}
export function postRequest(g) {
  const busy = new Set(g.requests.map(r => r.npc));
  const npcs = Object.keys(REQUEST_POOL).filter(id => !busy.has(id) && g.npcs[id]);
  if (!npcs.length) return null;
  const npc = npcs[Math.floor(Math.random() * npcs.length)];
  const items = REQUEST_POOL[npc].filter(id => requestable(g, id));
  if (!items.length) return null;
  const item = items[Math.floor(Math.random() * items.length)];
  const price = ITEMS[item].price;
  const qty = price >= 30 ? 1 : price >= 15 ? 2 + Math.floor(Math.random() * 2) : 3 + Math.floor(Math.random() * 3);
  const days = CROPS[item] ? 6 + Math.floor(Math.random() * 3) : 3 + Math.floor(Math.random() * 3);
  const r = { id: `r${g.dayIndex}${npc}`, npc, item, qty, due: g.dayIndex + days, reward: Math.ceil(price * qty * 1.6 / 5) * 5 + 10, posted: g.dayIndex };
  g.requests.push(r);
  return r;
}
export function fulfilRequest(g, id) {
  const r = g.requests.find(x => x.id === id);
  if (!r) return fail('That request is gone');
  if (countItem(g, r.item) < r.qty) return fail(`Need ${r.qty} ${ITEMS[r.item].name}`);
  removeItem(g, r.item, r.qty);
  g.player.rubles += r.reward;
  const n = g.npcs[r.npc]; n.friendship = Math.min(10, n.friendship + 1);
  g.kolkhoz.solidarity = Math.min(100, g.kolkhoz.solidarity + 2);
  g.requests = g.requests.filter(x => x.id !== id);
  g.requestLog.done++;
  return { ok: true, sfx: 'love', msg: `${NPCS[r.npc].short} is grateful: +${r.reward} ₽, +1 ♥, +2 solidarity` };
}

// ---------- friendship gifts ----------
// Each villager gives one gift when friendship first reaches FRIEND_GIFT_AT. Returns the id or null.
export function friendGift(g, npcId) {
  if (g.npcs[npcId].friendship < FRIEND_GIFT_AT || g.unlocks.gifts.includes(npcId)) return null;
  g.unlocks.gifts.push(npcId);
  switch (npcId) {
    case 'vasily': if (!g.tractor.repaired) addItem(g, 'parts', 1); break;
    case 'volkov': g.kolkhoz.shield = true; break;
    case 'anya': g.player.canMax = Math.max(g.player.canMax, 35); g.player.canWater = g.player.canMax; break;
    case 'lidia': gainXp(g, 'farming', 20); break;
    case 'ilya': addItem(g, 'beehive', 1); break;
    default: break;
  }
  return npcId;
}

// ---------- tractor ----------
export function repairTractor(g) {
  const t = g.tractor;
  if (t.repaired) return fail('Already running');
  const parts = t.broken ? 1 : 2;
  if (countItem(g, 'parts') < parts) return fail(`Need ${parts} Tractor Part${parts > 1 ? 's' : ''} (workbench or Selpo)`);
  if (countItem(g, 'fuel') < 1) return fail('Need 1 Kerosene (Selpo)');
  removeItem(g, 'parts', parts); removeItem(g, 'fuel', 1);
  t.repaired = true; t.condition = 100; t.fuel = Math.max(t.fuel, 60);
  if (!t.broken) g.kolkhoz.solidarity += 3;
  t.broken = false;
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

function telegram(g, text) {
  g.telegrams.unshift({ id: `t${Date.now()}${Math.random().toString(36).slice(2, 6)}`, day: `${g.time.season} ${g.time.day}`, read: false, text });
  g.telegrams = g.telegrams.slice(0, 20);
}

// The district takes what it is owed when a plan fails. Returns a short description.
function requisition(g, strike) {
  const kz = g.kolkhoz;
  if (kz.shield) { kz.shield = false; return 'Volkov kept his word: he wrote to the district himself, and no requisition brigade came. He will not be able to do it twice.'; }
  if (strike === 1) {
    const grain = Math.floor(kz.granary / 2), fine = Math.min(g.player.rubles, 150);
    kz.granary -= grain; g.player.rubles -= fine;
    g.stats.requisitioned += grain;
    return `Requisition brigade took ${grain} rations from the granary and fined you ${fine} ₽.`;
  }
  // second strike: the seed grain goes too
  let seeds = 0;
  for (const id of Object.keys(CROPS)) { const n = countItem(g, `seed_${id}`); if (n) { removeItem(g, `seed_${id}`, n); seeds += n; } }
  const grain = Math.floor(kz.granary * 0.75), fine = Math.min(g.player.rubles, 300);
  kz.granary -= grain; g.player.rubles -= fine; kz.solidarity = Math.max(0, kz.solidarity - 10);
  g.stats.requisitioned += grain;
  return `The district seized the seed grain (${seeds} packets), ${grain} rations and ${fine} ₽. The village will remember this.`;
}

// Judge the first year of the Plan. Called when winter ends.
export function judgeYear(g) {
  const met = g.kolkhoz.seasonsMet, sol = g.kolkhoz.solidarity, hungry = g.stats.hungerDaysTotal;
  if (met >= 4 && sol >= 40 && hungry <= 2) return 'hero';
  if (met >= 3 && (hungry > 4 || sol < 20)) return 'iron';
  if (met <= 2 && sol >= 40 && hungry <= 2) return 'village';
  return 'survivor';
}

export function endDay(g, { passedOut = false } = {}) {
  const kz = g.kolkhoz;
  const summary = { grown: 0, withered: 0, products: 0, crows: 0, seasonChange: null, passedOut, events: [] };
  // crows go for unprotected young crops
  for (const [key, s] of Object.entries(g.soil)) {
    if (!s.crop || s.crop.ready) continue;
    const [x, y] = key.split(',').map(Number);
    if (!scarecrowCovers(g, x, y) && Math.random() < CROW_CHANCE) { s.crop = null; summary.crows++; }
  }
  g.stats.cropsLostToCrows += summary.crows;
  // crops
  for (const s of Object.values(g.soil)) {
    if (!s.crop) { s.watered = false; continue; }
    const c = CROPS[s.crop.type];
    if (s.watered && !s.crop.ready) {
      if (fertility(s) === 0 && Math.random() < 0.5) { summary.stunted = (summary.stunted || 0) + 1; s.watered = false; continue; }
      s.crop.age++; summary.grown++; if (s.crop.age >= c.days) s.crop.ready = true;
    }
    s.watered = false;
  }
  // livestock: well-loved animals give double; neglected ones lose affection
  const loved = hasPerk(g, 'husbandry', 3) ? 4 : 6;
  for (const a of g.livestock) {
    if (a.fed && a.kind === 'cow') g.manurePile = Math.min(30, (g.manurePile || 0) + (hasPerk(g, 'husbandry', 4) ? 2 : 1));
    if (a.fed) { a.product = a.affection >= loved && Math.random() < 0.4 ? 2 : 1; summary.products++; }
    else if (a.affection > 0) a.affection--;
    a.fed = false;
  }
  for (const n of Object.values(g.npcs)) { n.talkedToday = false; n.giftedToday = false; }
  // the village eats
  if (kz.granary >= RATION_PER_DAY) { kz.granary -= RATION_PER_DAY; kz.hungerDays = 0; }
  else {
    kz.granary = 0; kz.hungerDays++; g.stats.hungerDaysTotal++;
    kz.solidarity = Math.max(0, kz.solidarity - 4);
    summary.hunger = kz.hungerDays;
  }
  // calendar
  g.dayIndex++; g.stats.daysPlayed++;
  g.time.day++; g.time.minute = 6 * 60;
  // mid-season inspection
  if (g.time.day === 8) {
    const r = kz.delivered / kz.quota;
    if (r >= 0.7 && !kz.counterPlan) {
      const extra = Math.ceil(kz.quota * 0.25 / 5) * 5;
      kz.quota += extra; kz.counterPlan = true;
      summary.events.push({ tone: 'warn', text: `Volkov "volunteered" the kolkhoz for a counter-plan: quota raised by ${extra} poods. Meet it for a bonus.` });
      telegram(g, `TO CHAIRMAN STOP KRASNOPOLYE TEMPO NOTED STOP KOLKHOZ HAS VOLUNTEERED COUNTER PLAN PLUS ${extra} POODS STOP NEW QUOTA ${kz.quota} STOP BONUS ON FULFILMENT STOP`);
    } else if (r < 0.3) {
      kz.solidarity = Math.max(0, kz.solidarity - 2);
      summary.events.push({ tone: 'warn', text: `Mid-season inspection: only ${kz.delivered} of ${kz.quota} poods. Volkov has written to the district.` });
      telegram(g, `TO CHAIRMAN STOP INSPECTION FINDS ${kz.delivered} OF ${kz.quota} POODS AT MID SEASON STOP ${kz.strikes ? `YOU ALREADY HAVE ${kz.strikes} FAILED PLAN${kz.strikes > 1 ? 'S' : ''} ON RECORD STOP ` : ''}SABOTAGE WILL BE PUNISHED STOP`);
    }
  }
  if (g.time.day > DAYS_PER_SEASON) {
    const met = kz.delivered >= kz.quota;
    const prev = g.time.season;
    const idx = (SEASONS.indexOf(prev) + 1) % 4;
    g.time.season = SEASONS[idx]; g.time.day = 1;
    if (idx === 0) g.time.year++;
    const sc = { from: prev, to: g.time.season, met, delivered: kz.delivered, quota: kz.quota, counterPlan: kz.counterPlan };
    summary.seasonChange = sc;
    if (met) {
      const bonus = 200 + (kz.counterPlan ? 150 : 0);
      g.player.rubles += bonus; kz.seasonsMet++; sc.bonus = bonus;
      kz.solidarity += 10;
      if (kz.strikes > 0) { kz.strikes--; sc.cleared = true; }
    } else {
      kz.strikes++; g.stats.seasonsFailed++; sc.strikes = kz.strikes;
      kz.solidarity = Math.max(0, kz.solidarity - 5);
      if (kz.strikes < MAX_STRIKES) sc.penalty = requisition(g, kz.strikes);
    }
    kz.quota = SEASON_QUOTA[g.time.season] + kz.seasonsMet * 5;
    kz.delivered = 0; kz.counterPlan = false;
    telegram(g, met ? `TO CHAIRMAN STOP ${prev.toUpperCase()} PLAN FULFILLED STOP BONUS ${sc.bonus} RUBLES STOP NEW QUOTA ${kz.quota} POODS STOP`
      : kz.strikes >= MAX_STRIKES ? `TO CHAIRMAN STOP THIRD FAILED PLAN STOP YOU ARE RELIEVED OF YOUR POST STOP REPORT TO DISTRICT COMMITTEE STOP`
      : `TO CHAIRMAN STOP ${prev.toUpperCase()} PLAN NOT FULFILLED ${sc.delivered} OF ${sc.quota} STOP FAILED PLANS ON RECORD ${kz.strikes} OF ${MAX_STRIKES} STOP ${kz.strikes === 1 ? 'REQUISITION ORDERED' : 'SEED FUND CONFISCATED'} STOP NEW QUOTA ${kz.quota} POODS STOP`);
    for (const s of Object.values(g.soil)) {
      if (s.crop && !CROPS[s.crop.type].seasons.includes(g.time.season)) { s.crop = null; summary.withered++; }
    }
    if (prev === 'winter' && !g.ending) g.ending = { id: judgeYear(g), final: false, seen: false };
  }
  kz.solidarity = Math.min(100, kz.solidarity);
  // game over checks (these override a year-end verdict)
  if (kz.strikes >= MAX_STRIKES) g.ending = { id: 'removed', final: true, seen: false };
  else if (kz.hungerDays >= HUNGER_EXODUS_DAYS) g.ending = { id: 'exodus', final: true, seen: false };
  if (kz.resolutions.includes('literacy') && g.dayIndex % 7 === 0) for (const n of Object.values(g.npcs)) n.friendship = Math.min(10, n.friendship + 1);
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
  const steppe = ZONES.steppe;
  const pool = STEPPE_FORAGE[g.time.season];
  const steppeFinds = Object.keys(g.forage).filter(key => key.startsWith('steppe:')).length;
  for (let i = 0; i < 4 && pool.length && steppeFinds + i < 24; i++) {
    const x = 2 + Math.floor(Math.random() * 36), y = 2 + Math.floor(Math.random() * 22);
    if (!steppe.solid[y][x] && steppe.tiles[y][x] === 'g') g.forage[`steppe:${x},${y}`] = pool[Math.floor(Math.random() * pool.length)];
  }
  if (g.time.season === 'winter') for (const key of Object.keys(g.forage)) if (key.startsWith('steppe:')) delete g.forage[key];
  // bees work while something blooms; winter they rest
  if (g.time.season !== 'winter') {
    const need = HIVE_DAYS - (hasPerk(g, 'husbandry', 5) ? 1 : 0);
    for (const [key, h] of Object.entries(g.hives)) {
      const [x, y] = key.split(',').map(Number);
      h.age++;
      if (h.age >= need) { h.age = 0; h.honey = Math.min(HIVE_MAX, h.honey + 1 + (bloomNear(g, x, y) ? 1 : 0)); }
    }
  }
  // the requests board
  for (const r of g.requests.filter(r => r.due < g.dayIndex)) {
    g.requests = g.requests.filter(x => x !== r);
    g.requestLog.failed++;
    kz.solidarity = Math.max(0, kz.solidarity - 2);
    const n = g.npcs[r.npc]; if (n) n.friendship = Math.max(0, n.friendship - 1);
    summary.events.push({ tone: 'warn', text: `${NPCS[r.npc].short}'s request for ${r.qty} ${ITEMS[r.item].name} ran out. −2 solidarity.` });
  }
  if (g.requests.length < REQUEST_MAX && Math.random() < (g.requests.length ? 0.45 : 0.8)) {
    const r = postRequest(g);
    if (r) summary.events.push({ tone: 'gold', text: `New on the Selsoviet board: ${NPCS[r.npc].short} needs ${r.qty} ${ITEMS[r.item].name} within ${r.due - g.dayIndex + 1} days (${r.reward} ₽).` });
  }
  // player
  g.player.energy = passedOut ? Math.round(g.player.maxEnergy * 0.6) : g.player.maxEnergy;
  if (passedOut) g.player.rubles = Math.max(0, g.player.rubles - 20);
  g.player.speedBuff = 0;
  g.player.zone = 'isba'; g.player.x = 3.5; g.player.y = 6; g.player.facing = 'down';
  if (g.player.onTractor) g.player.onTractor = false;
  return summary;
}

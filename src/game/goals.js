// What to do next. The first days are a short guided list; after that the same slot suggests
// the most useful job for the state of the farm. Each goal is { id, text, hint, at?, modal? }:
// `at` is a place { zone, x, y } or a villager { npc }, `modal` a window to open.
import { CROPS, RATION_PER_DAY, DAYS_PER_SEASON } from './data.js';
import { ZONES } from './maps.js';
import { countItem } from './actions.js';
import { openDecisions } from './history.js';

const spot = (zone, interact) => {
  const o = ZONES[zone].objects.find(q => q.interact === interact);
  return { zone, x: o.x + (o.w || 1) / 2, y: o.y + (o.h || 1) - 0.5 };
};
const BED = spot('isba', 'sleep'), WAGON = spot('farm', 'deliver'), WELL = spot('farm', 'refill'), TROUGH = spot('barn', 'feed');
const GRANARY = spot('barn', 'granary'), SHOP = spot('selpo', 'shop'), BOARD = spot('selsoviet', 'board');
const DOOR = { zone: 'farm', x: 28.5, y: 9.5 };
const FOOD_AHEAD = 7;       // nights of food worth keeping in the granary
const s = n => (n === 1 ? '' : 's');

const plots = (g, test) => Object.entries(g.soil).filter(([, p]) => p.crop && test(p));
const sown = g => plots(g, () => true).length;
const isDry = p => !p.crop.ready && !p.watered;
const crops = g => Object.keys(CROPS).filter(id => countItem(g, id) > 0);
const seedsNow = g => Object.keys(CROPS).filter(id => CROPS[id].seasons.includes(g.time.season) && countItem(g, `seed_${id}`) > 0);
const nearest = (g, list) => {
  let best = null, bd = Infinity;
  for (const [key] of list) {
    const [x, y] = key.split(',').map(Number);
    const d = g.player.zone === 'farm' ? Math.hypot(x + 0.5 - g.player.x, y + 0.9 - g.player.y) : Math.hypot(x - 23, y - 14);
    if (d < 0.7 && list.length > 1) continue; // underfoot is awkward to work: take the one beside it
    if (d < bd) { bd = d; best = { zone: 'farm', x: x + 0.5, y: y + 0.5 }; }
  }
  return best;
};
// The nearest ground ready for seed: a tilled plot, or field with nothing in the way.
const sowAt = g => {
  const open = [];
  ZONES.farm.tiles.forEach((row, y) => row.forEach((c, x) => {
    const key = `${x},${y}`;
    if (c === 'd' && !g.debris[key] && !g.soil[key]?.crop) open.push([key]);
  }));
  return nearest(g, open) || { zone: 'farm', x: 13, y: 14 };
};
const waterAt = g => { const dry = nearest(g, plots(g, isDry)); return dry && g.player.canWater <= 0 ? WELL : dry; };

// `when` holds a step back until it can be done; the everyday advice fills the gap.
export const GUIDE = [
  { id: 'out', name: 'Out in the fields', text: () => 'Go out to the fields', hint: 'Walk out through the door at the bottom of the room.', at: () => DOOR, done: g => g.player.zone !== 'isba' },
  { id: 'sow', name: 'First plots sown', text: g => `Sow 6 plots (${Math.min(6, sown(g))}/6)`, hint: 'Choose potato seeds, then work bare soil: once to till, once to sow.', at: sowAt, done: g => sown(g) >= 6 },
  { id: 'water', name: 'Field watered', text: g => `Water what you sowed (${plots(g, isDry).length} dry)`, hint: 'Work a dry plot and the can comes out by itself. Refill at the well.', at: waterAt, done: g => sown(g) > 0 && !plots(g, isDry).length },
  { id: 'feed', name: 'Herd fed', text: () => 'Feed the herd in the barn', hint: 'Fill a trough. Milk and eggs are ready the next morning.', at: () => TROUGH, done: g => g.livestock.every(a => a.fed) || g.livestock.some(a => a.product) },
  { id: 'rest', name: 'Seed in the ground', text: g => `Sow the rest of your seed (${sown(g)}/16)`, hint: 'The spring plan is 35 poods. Wheat counts double, potatoes feed the village.', at: sowAt, when: g => seedsNow(g).length > 0, done: g => sown(g) >= 16 || g.dayIndex > 4 },
  { id: 'sleep', name: 'First day done', text: () => 'Water the field, then go to bed', hint: 'Watered crops grow overnight, and the game saves.', at: g => waterAt(g) || BED, done: g => g.dayIndex > 1 },
  { id: 'marfa', name: 'Met Marfa', text: () => 'Meet Marfa in the village', hint: 'Follow the road east from the fields.', at: () => ({ npc: 'marfa' }), done: g => g.npcs.marfa.friendship > 0 },
  { id: 'shop', name: 'Seed bought', text: () => 'Buy more seed at the Selpo', hint: 'Twenty packets or so. Crows and hungry villagers take their share of a harvest.', at: () => SHOP, when: g => g.time.season === 'spring' && g.time.day <= 7, done: g => !!g.guide.flags.seeds },
  { id: 'deliver', name: 'First delivery to the State', text: () => 'Load a harvest on the State wagon', hint: 'The red wagon on the rail siding. This is what the Plan counts.', at: () => WAGON, when: g => crops(g).length > 0, done: g => !!g.guide.flags.delivered },
  { id: 'store', name: 'Food in the granary', text: () => 'Put food in the barn granary', hint: `The village eats ${RATION_PER_DAY} rations a night. Potatoes give 2 each.`, at: () => GRANARY, when: g => crops(g).some(id => CROPS[id].food), done: g => !!g.guide.flags.stored },
];

// Tick off finished steps. Returns the step just completed, if any.
export function advanceGuide(g) {
  const next = GUIDE.find(q => !g.guide.done.includes(q.id));
  if (!next?.done(g)) return null;
  g.guide.done.push(next.id);
  return next;
}

export function currentGoal(g) {
  const kz = g.kolkhoz, p = g.player;
  if (g.time.minute >= 21.5 * 60) return { id: 'late', text: 'It is late: go to bed', hint: 'At midnight you collapse and lose 20 ₽.', at: BED };
  if (p.energy <= 6) return { id: 'tired', text: 'You are worn out: eat or sleep', hint: 'Food restores energy. A night in bed restores all of it.', at: BED };

  const dry = plots(g, isDry), ripe = plots(g, q => q.crop.ready);
  const step = GUIDE.find(q => !g.guide.done.includes(q.id));
  // a later step waiting on its moment gives way to the everyday work
  if (step && (!step.when || step.when(g)) && !(g.dayIndex > 1 && (dry.length || ripe.length) && !['deliver', 'store'].includes(step.id))) {
    return { id: step.id, text: step.text(g), hint: step.hint, at: step.at(g), guide: true };
  }

  if (ripe.length) return { id: 'ripe', text: `Harvest ${ripe.length} ripe plot${s(ripe.length)}`, hint: 'Any tool will do: the sickle comes out by itself.', at: nearest(g, ripe) };
  if (dry.length) {
    return p.canWater > 0
      ? { id: 'dry', text: `Water ${dry.length} dry plot${s(dry.length)}`, hint: 'Dry plots do not grow tonight.', at: nearest(g, dry) }
      : { id: 'refill', text: 'Refill the watering can', hint: `${dry.length} plot${s(dry.length)} still dry. The well is east of the field.`, at: WELL };
  }
  const milk = g.livestock.filter(a => a.product).length;
  if (milk) return { id: 'collect', text: 'Collect the milk and eggs', hint: `${milk} waiting in the barn.`, at: TROUGH };
  if (g.livestock.some(a => !a.fed) && countItem(g, 'hay') + countItem(g, 'fiber') > 0) return { id: 'fodder', text: 'Fill the barn troughs', hint: 'Fed animals give milk and eggs tomorrow.', at: TROUGH };

  const carried = crops(g), days = Math.floor(kz.granary / RATION_PER_DAY);
  if (days < FOOD_AHEAD && carried.some(id => CROPS[id].food)) return { id: 'granary', text: 'Store food in the granary', hint: days ? `${days} night${s(days)} of food left. Keep a week in hand.` : 'The village has nothing to eat tonight.', at: GRANARY };
  if (carried.length && kz.delivered < kz.quota) return { id: 'wagon', text: 'Deliver to the State wagon', hint: `${kz.quota - kz.delivered} poods to go, ${DAYS_PER_SEASON - g.time.day + 1} days left.`, at: WAGON };
  if (days < 14 && carried.some(id => CROPS[id].food)) return { id: 'surplus', text: 'Store the surplus in the granary', hint: 'The plan is covered. Next season starts with nothing in the ground.', at: GRANARY };
  if (g.requests.some(r => countItem(g, r.item) >= r.qty)) return { id: 'request', text: 'You can fill a request', hint: 'Hand it over at the board in the Selsoviet.', at: BOARD };

  // Will what's in the ground cover both the plan and the table? A plot can only do one of the
  // two, so set aside enough for the village first and count the rest toward the plan.
  const left = DAYS_PER_SEASON - g.time.day;
  let need = RATION_PER_DAY * (left + FOOD_AHEAD) - kz.granary, coming = 0;
  const scared = Object.values(g.debris).includes('scarecrow');
  const luck = scared ? 0.95 : 0.8;   // crows take their share
  const growing = plots(g, q => q.crop.ready || CROPS[q.crop.type].days - q.crop.age <= left).map(([, q]) => CROPS[q.crop.type]);
  for (const c of growing.sort((x, y) => y.food / y.poods - x.food / x.poods)) {
    if (need > 0 && c.food) need -= c.food * luck; else coming += c.poods * luck;
  }
  const short = Math.ceil(kz.quota - kz.delivered - coming), hungry = need > 0;
  const fits = c => c.seasons.includes(g.time.season) && c.days <= left && (!hungry || c.food);
  if ((short > 0 || hungry) && Object.values(CROPS).some(fits)) {
    const why = hungry ? 'the village needs food' : `${short} poods short`;
    const hint = hungry ? 'Potatoes, grain and cabbage fill the granary. Flax and sunflowers do not.' : 'What is in the ground will not cover the plan.';
    if (seedsNow(g).some(id => fits(CROPS[id]))) return { id: 'sowmore', text: `Sow more: ${why}`, hint, food: hungry, at: sowAt(g) };
    if (p.rubles >= 20) return { id: 'buymore', text: `Buy seed: ${why}`, hint: `The Selpo marks what grows in ${g.time.season}.`, food: hungry, at: SHOP };
    return { id: 'earn', text: 'Raise money for seed', hint: 'Sell milk, eggs, fish or forage at the Selpo.', at: SHOP };
  }
  if (!scared && sown(g) >= 10 && (countItem(g, 'scarecrow') || p.rubles >= 60)) return { id: 'crows', text: 'Put up a scarecrow', hint: countItem(g, 'scarecrow') ? 'Place it on bare soil among the crops.' : 'Crows are taking seedlings. The Selpo sells one for 40 ₽.', at: countItem(g, 'scarecrow') ? sowAt(g) : SHOP };
  if (openDecisions(g)) return { id: 'decide', text: 'A decision is waiting', hint: 'Read it in the newspaper.', modal: 'newspaper' };
  if (g.livestock.some(a => !a.fed)) return { id: 'hay', text: 'Find fodder for the herd', hint: 'Mow hay on the steppe, or buy it at the Selpo.', at: { zone: 'steppe', x: 20.5, y: 5.5 } };
  if (!g.tractor.repaired && p.rubles >= 145) return { id: 'tractor', text: 'Get the MTS tractor running', hint: `Needs ${g.tractor.broken ? '1 part' : '2 parts'} and 1 kerosene${countItem(g, 'fuel') ? '' : ' from the Selpo'}.`, at: { zone: 'mts', x: 25, y: 16 } };
  return { id: 'free', text: 'The day\'s work is done', hint: 'Visit a neighbour, cast a line, or turn in early.' };
}

// The first doorway on the way from one zone to another.
export function nextPortal(from, to) {
  const seen = new Set([from]);
  let edge = ZONES[from].portals.map(p => ({ first: p, zone: p.to }));
  while (edge.length) {
    const next = [];
    for (const e of edge) {
      if (e.zone === to) return e.first;
      if (seen.has(e.zone)) continue;
      seen.add(e.zone);
      for (const p of ZONES[e.zone].portals) next.push({ first: e.first, zone: p.to });
    }
    edge = next;
  }
  return null;
}

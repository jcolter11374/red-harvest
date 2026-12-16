// Static game data: items, crops, NPCs, recipes, resolutions.

export const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
export const SEASON_LABEL = {
  spring: 'Spring · Весна',
  summer: 'Summer · Лето',
  autumn: 'Autumn · Осень',
  winter: 'Winter · Зима',
};
export const DAYS_PER_SEASON = 14;
export const SEASON_QUOTA = { spring: 35, summer: 50, autumn: 55, winter: 20 };

// ---- stakes ----
export const RATION_PER_DAY = 3;      // granary rations the village eats each night
export const START_GRANARY = 24;
export const HUNGER_EXODUS_DAYS = 7;  // consecutive hungry days before families leave
export const MAX_STRIKES = 3;         // failed plans before the district removes you
export const PROCUREMENT_PER_POOD = 5; // rubles the State pays per pood (deliberately low)
export const BRIGADE_COST = { trudodni: 6, rations: 2 };
export const CROW_CHANCE = 0.05;      // per unprotected growing plot per night
export const SCARECROW_RADIUS = 4;
export const TRACTOR_WEAR = 2;        // condition lost per 3x3 plow

// poods: weight credited toward the State Plan. food: rations it adds to the kolkhoz granary
// (0 = industrial crop the village cannot eat).
export const CROPS = {
  potato:    { name: 'Potato',     seasons: ['spring', 'summer'], days: 5, color: '#c9a66b', leaf: '#4f8a3a', sell: 14, poods: 1, food: 2 },
  wheat:     { name: 'Spring Wheat', seasons: ['spring', 'summer'], days: 7, color: '#e8c547', leaf: '#7fa64a', sell: 22, poods: 2, food: 2 },
  barley:    { name: 'Barley',     seasons: ['spring', 'summer'], days: 6, color: '#d9b86c', leaf: '#86a84e', sell: 18, poods: 2, food: 2 },
  flax:      { name: 'Flax',       seasons: ['spring'],           days: 6, color: '#6f8fd8', leaf: '#5f9a4a', sell: 24, poods: 2, food: 0 },
  beet:      { name: 'Sugar Beet', seasons: ['summer'],           days: 6, color: '#a3304a', leaf: '#3f8a3a', sell: 24, poods: 2, food: 1 },
  sunflower: { name: 'Sunflower',  seasons: ['summer'],           days: 8, color: '#f1c40f', leaf: '#3f7a2a', sell: 32, poods: 3, food: 0 },
  cabbage:   { name: 'Cabbage',    seasons: ['autumn', 'spring'], days: 6, color: '#9fd27a', leaf: '#5aa34a', sell: 18, poods: 1, food: 2 },
  rye:       { name: 'Winter Rye', seasons: ['autumn', 'winter'], days: 8, color: '#c8a24a', leaf: '#6f9a4a', sell: 22, poods: 2, food: 2 },
  peas:      { name: 'Field Peas', seasons: ['spring', 'summer'], days: 5, color: '#8fcf5a', leaf: '#4f9a3a', sell: 14, poods: 1, food: 1, legume: true },
  buckwheat: { name: 'Buckwheat',  seasons: ['summer'],           days: 6, color: '#f2e6e0', leaf: '#8a5a4a', sell: 20, poods: 2, food: 2, bloom: true },
  millet:    { name: 'Millet',     seasons: ['summer'],           days: 7, color: '#e0b84a', leaf: '#8aa84e', sell: 20, poods: 2, food: 2 },
  cucumber:  { name: 'Cucumber',   seasons: ['summer'],           days: 4, color: '#3f8a2a', leaf: '#5aa34a', sell: 12, poods: 1, food: 1 },
  pumpkin:   { name: 'Pumpkin',    seasons: ['autumn'],           days: 9, color: '#e67e22', leaf: '#4f8a33', sell: 34, poods: 2, food: 3 },
  turnip:    { name: 'Turnip',     seasons: ['autumn', 'winter'], days: 5, color: '#e8dcf0', leaf: '#5f9a4a', sell: 14, poods: 1, food: 1 },
};
// sunflowers count as bloom for the bees too
CROPS.sunflower.bloom = true;

// ---- soil ----
// Each plot has fertility 0-3 (new plots start at 2). Sowing the crop that was last harvested
// on the plot wears it down by 1; rotating crops does not. Peas put 1 back, manure 1.
export const START_FERTILITY = 2;
export const FERTILITY_DOUBLE = [0, 0.1, 0.2, 0.45]; // chance of a double harvest by fertility
export const FERTILITY_LABEL = ['exhausted', 'poor', 'good', 'rich'];

// ---- skills ----
export const SKILL_XP = [0, 40, 110, 220, 400]; // xp needed for levels 1-5
export const SKILLS = {
  farming:   { name: 'Farming',   ru: 'Земледелие', perks: ['Tilling costs 1 energy', 'Double harvests 10% more often', 'Sowing saves the seed 20% of the time', 'Fresh sowings start a day grown'] },
  husbandry: { name: 'Husbandry', ru: 'Животноводство', perks: ['Filling the troughs costs no energy', 'Animals give double from 4 affection, not 6', 'Cows leave twice the manure', 'Hives fill a day faster'] },
  fishing:   { name: 'Fishing',   ru: 'Рыбалка', perks: ['Fewer fish get away', 'Pike bite more often', 'Casting costs 2 energy', 'Sterlet twice as common'] },
  foraging:  { name: 'Foraging',  ru: 'Собирательство', perks: ['Chopping a tree gives 3 wood', 'Finds sometimes come in pairs', 'Mowing gives 2 hay', 'Luckier digs at the kurgan'] },
};

// ---- the steppe ----
export const MOW_REGROW_DAYS = 3;
export const HIVE_DAYS = 3;          // days for a hive to fill one comb
export const HIVE_MAX = 3;
export const BLOOM_RADIUS = 5;
export const STEPPE_FORAGE = { spring: ['tulip', 'tulip', 'thyme'], summer: ['thyme', 'thyme', 'berries'], autumn: ['rosehip', 'rosehip', 'thyme'], winter: [] };

// ---- requests board ----
export const REQUEST_MAX = 3;
export const FRIEND_GIFT_AT = 6; // hearts at which each villager gives a one-time gift
export const REQUEST_POOL = {
  marfa:  ['cabbage', 'potato', 'mushroom', 'berries', 'egg', 'honey', 'pumpkin', 'turnip'],
  vasily: ['wood', 'stone', 'perch', 'pike', 'fiber'],
  volkov: ['wheat', 'rye', 'barley', 'millet', 'pike'],
  anya:   ['hay', 'milk', 'sunflower', 'cucumber', 'millet', 'egg'],
  pyotr:  ['wood', 'fiber', 'perch', 'potato', 'honey'],
  lidia:  ['berries', 'tulip', 'thyme', 'egg', 'arrowhead', 'peas'],
  ilya:   ['wood', 'sunflower', 'buckwheat', 'fiber', 'stone', 'rosehip'],
};

// Every inventory item. kind: tool | seed | crop | food | material | fish | product
export const ITEMS = {
  hoe:      { name: 'Hoe',            kind: 'tool', desc: 'Till chernozem soil.' },
  can:      { name: 'Watering Can',   kind: 'tool', desc: 'Water tilled plots. Refill at the Volga.' },
  sickle:   { name: 'Sickle',         kind: 'tool', desc: 'Harvest crops and cut steppe weeds.' },
  axe:      { name: 'Axe',            kind: 'tool', desc: 'Chop stumps and trees for wood.' },
  pickaxe:  { name: 'Pickaxe',        kind: 'tool', desc: 'Break boulders for stone.' },
  rod:      { name: 'Fishing Rod',    kind: 'tool', desc: 'Cast into the Volga.' },
  wood:     { name: 'Wood',           kind: 'material', price: 4 },
  stone:    { name: 'Stone',          kind: 'material', price: 3 },
  fiber:    { name: 'Fiber',          kind: 'material', price: 1, desc: 'Cut weeds. Works as fodder in a pinch.' },
  parts:    { name: 'Tractor Parts',  kind: 'material', price: 60 },
  fuel:     { name: 'Kerosene',       kind: 'material', price: 25 },
  milk:     { name: 'Milk',           kind: 'product', price: 18 },
  egg:      { name: 'Egg',            kind: 'product', price: 8 },
  mushroom: { name: 'Birch Bolete',   kind: 'food', price: 10, energy: 8 },
  berries:  { name: 'Lingonberries',  kind: 'food', price: 6, energy: 5 },
  perch:    { name: 'Volga Perch',    kind: 'fish', price: 16 },
  pike:     { name: 'Pike',           kind: 'fish', price: 28 },
  sterlet:  { name: 'Sterlet',        kind: 'fish', price: 60 },
  shchi:    { name: 'Shchi (Cabbage Soup)', kind: 'food', price: 45, energy: 45 },
  ukha:     { name: 'Ukha (Fish Soup)',     kind: 'food', price: 50, energy: 50, speed: 90 },
  kasha:    { name: 'Kasha',          kind: 'food', price: 30, energy: 30 },
  draniki:  { name: 'Draniki',        kind: 'food', price: 35, energy: 35 },
  scarecrow:{ name: 'Scarecrow',      kind: 'material', price: 40, desc: 'Place on the field. Keeps crows off plots within 4 tiles.' },
  hay:      { name: 'Hay',            kind: 'material', price: 2, desc: 'Fodder. One per animal at the barn troughs. Mow it free on the steppe.' },
  manure:   { name: 'Manure',         kind: 'material', price: 1, desc: 'Spread on a tilled plot: +1 fertility (max 3).' },
  honey:    { name: 'Steppe Honey',   kind: 'product', price: 40, energy: 12 },
  beehive:  { name: 'Beehive',        kind: 'material', price: 120, desc: 'Place on a field tile. Makes honey; more near blooming sunflower or buckwheat.' },
  tulip:    { name: 'Steppe Tulip',   kind: 'forage', price: 12, desc: 'Schrenk\'s tulip, red on the spring steppe. A fine gift.' },
  thyme:    { name: 'Wild Thyme',     kind: 'food', price: 8, energy: 4 },
  rosehip:  { name: 'Rosehips',       kind: 'food', price: 9, energy: 6 },
  arrowhead:{ name: 'Bronze Arrowhead', kind: 'relic', price: 25, desc: 'From the kurgan. Two and a half thousand years old.' },
  relic:    { name: 'Sarmatian Mirror', kind: 'relic', price: 150, desc: 'A bronze mirror from a nomad\'s grave. Lidia would know what it is.' },
  blini:    { name: 'Blini',          kind: 'food', price: 55, energy: 50 },
  pirozhki: { name: 'Pirozhki',       kind: 'food', price: 45, energy: 40 },
  grechka:  { name: 'Buckwheat Kasha', kind: 'food', price: 40, energy: 38 },
  tykva:    { name: 'Pumpkin Porridge', kind: 'food', price: 70, energy: 65 },
  pickles:  { name: 'Salted Cucumbers', kind: 'food', price: 60, energy: 12, desc: 'A jar for the winter. Sells well; villagers love them.' },
  sbiten:   { name: 'Sbiten',         kind: 'food', price: 50, energy: 22, speed: 120, desc: 'Hot honey and herbs. Puts a spring in your step.' },
};
for (const [id, c] of Object.entries(CROPS)) {
  ITEMS[`seed_${id}`] = { name: `${c.name} Seeds`, kind: 'seed', crop: id, price: Math.round(c.sell * 0.3) };
  ITEMS[id] = { name: c.name, kind: 'crop', price: c.sell };
}

export const TOOLS_FOR_DEBRIS = { rock: 'pickaxe', stump: 'axe', weed: 'sickle', scarecrow: 'axe', hive: 'axe' };
export const DEBRIS_DROPS = { rock: 'stone', stump: 'wood', weed: 'fiber', scarecrow: 'scarecrow', hive: 'beehive' };

export const RECIPES = {
  stove: [
    { id: 'shchi',   needs: { cabbage: 1, potato: 1 }, makes: 'shchi' },
    { id: 'ukha',    needs: { perch: 1, potato: 1 },   makes: 'ukha' },
    { id: 'kasha',   needs: { barley: 2, milk: 1 },    makes: 'kasha' },
    { id: 'draniki', needs: { potato: 2, egg: 1 },     makes: 'draniki' },
    { id: 'grechka', needs: { buckwheat: 2 },          makes: 'grechka' },
    { id: 'pickles', needs: { cucumber: 3 },           makes: 'pickles' },
    { id: 'tykva',   needs: { pumpkin: 1, millet: 1, milk: 1 }, makes: 'tykva' },
    { id: 'sbiten',  needs: { honey: 1, thyme: 1 },    makes: 'sbiten' },
    { id: 'blini',   needs: { wheat: 1, egg: 1, milk: 1 }, makes: 'blini', locked: 'marfa' },
    { id: 'pirozhki', needs: { wheat: 1, cabbage: 1 }, makes: 'pirozhki', locked: 'marfa' },
  ],
  workbench: [
    { id: 'rod',       needs: { wood: 4, fiber: 3 },   makes: 'rod', unique: true },
    { id: 'scarecrow', needs: { wood: 5, fiber: 5 },   makes: 'scarecrow' },
    { id: 'parts',     needs: { stone: 6, wood: 4 },   makes: 'parts' },
    { id: 'beehive',   needs: { wood: 8, fiber: 4, honey: 1 }, makes: 'beehive', locked: 'ilya' },
  ],
};

export const SHOP_STOCK = ['seed_potato', 'seed_wheat', 'seed_barley', 'seed_flax', 'seed_beet', 'seed_sunflower', 'seed_cabbage', 'seed_rye', 'seed_peas', 'seed_buckwheat', 'seed_millet', 'seed_cucumber', 'seed_pumpkin', 'seed_turnip', 'hay', 'scarecrow', 'fuel', 'parts'];

export const NPCS = {
  marfa:   { short: 'Marfa', name: 'Babushka Marfa', title: 'Village elder',        zone: 'village',   x: 15, y: 14, shirt: '#7b3f8c', skirt: '#4a2a5a', hair: '#d8d4cc', kerchief: '#c0392b', likes: ['cabbage', 'mushroom', 'berries'], },
  vasily:  { short: 'Vasily', name: 'Vasily Petrov',  title: 'MTS mechanic',         zone: 'workshop',  x: 5, y: 4,   shirt: '#3a4a6a', pants: '#2a2a2a', hair: '#3a2a1a', cap: '#2c3e50', beard: true, likes: ['fuel', 'parts', 'pike'], },
  volkov:  { short: 'Volkov', name: 'Commissar Volkov', title: 'District plenipotentiary', zone: 'selsoviet', x: 8, y: 3, shirt: '#4b5320', pants: '#2b2f1a', hair: '#1a1a1a', cap: '#4b5320', commissar: true, likes: ['sterlet', 'wheat'], },
  anya:    { short: 'Anya', name: 'Anya Sokolova',  title: 'Milkmaid & brigade leader', zone: 'barn',  x: 9, y: 5,   shirt: '#c0392b', skirt: '#6b2a20', hair: '#c98b3a', kerchief: '#f1c40f', likes: ['milk', 'sunflower', 'shchi'], },
  pyotr:   { short: 'Pyotr', name: 'Pyotr the Ferryman', title: 'Fisherman',        zone: 'forest',    x: 22, y: 14,  shirt: '#5a6b4a', pants: '#3a3020', hair: '#8a8a8a', cap: '#5a4a3a', beard: true, likes: ['ukha', 'wood', 'perch'], },
  lidia:   { short: 'Lidia', name: 'Lidia Orlova', title: 'Likbez teacher, the reading hut', zone: 'readinghut', x: 9, y: 4, shirt: '#e8e0d0', skirt: '#2c3e50', hair: '#2a1a10', likes: ['tulip', 'relic', 'arrowhead', 'honey'], },
  ilya:    { short: 'Ilya', name: 'Ilya Gromov', title: 'Beekeeper, still farming alone', zone: 'steppe', x: 11, y: 18, shirt: '#c9b27a', pants: '#4a3a2a', hair: '#b0aaa0', cap: '#6a5a3a', beard: true, likes: ['buckwheat', 'sbiten', 'sunflower', 'pickles'], },
};


export const RESOLUTIONS = [
  { id: 'electrification', name: 'Electrification of Krasnopolye', cost: { rubles: 400, solidarity: 10 }, effect: 'Lamps glow at night; days feel longer (+60 min before pass-out).' },
  { id: 'literacy',        name: 'Literacy Circle',                 cost: { rubles: 150, solidarity: 5 },  effect: '+1 friendship with everyone each week; telegrams read clearer.' },
  { id: 'rations',         name: 'Shock-Worker Rations',            cost: { rubles: 250, solidarity: 8 },  effect: 'Max energy +30.' },
  { id: 'mtsfuel',         name: 'MTS Fuel Priority',               cost: { rubles: 200, solidarity: 6 },  effect: 'Tractor burns half as much kerosene.' },
];

export const HOTBAR_SIZE = 10;

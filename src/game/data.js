// Static game data: items, crops, NPCs, recipes, resolutions.

export const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
export const SEASON_LABEL = {
  spring: 'Spring · Весна',
  summer: 'Summer · Лето',
  autumn: 'Autumn · Осень',
  winter: 'Winter · Зима',
};
export const DAYS_PER_SEASON = 14;
export const SEASON_QUOTA = { spring: 30, summer: 45, autumn: 50, winter: 15 };

export const CROPS = {
  potato:    { name: 'Potato',     seasons: ['spring', 'summer'], days: 5, color: '#c9a66b', leaf: '#4f8a3a', sell: 14, poods: 1 },
  wheat:     { name: 'Spring Wheat', seasons: ['spring', 'summer'], days: 7, color: '#e8c547', leaf: '#7fa64a', sell: 20, poods: 1 },
  barley:    { name: 'Barley',     seasons: ['spring', 'summer'], days: 5, color: '#d9b86c', leaf: '#86a84e', sell: 16, poods: 1 },
  flax:      { name: 'Flax',       seasons: ['spring'],           days: 6, color: '#6f8fd8', leaf: '#5f9a4a', sell: 22, poods: 1 },
  beet:      { name: 'Sugar Beet', seasons: ['summer'],           days: 6, color: '#a3304a', leaf: '#3f8a3a', sell: 24, poods: 1 },
  sunflower: { name: 'Sunflower',  seasons: ['summer'],           days: 8, color: '#f1c40f', leaf: '#3f7a2a', sell: 30, poods: 1 },
  cabbage:   { name: 'Cabbage',    seasons: ['autumn', 'spring'], days: 6, color: '#9fd27a', leaf: '#5aa34a', sell: 18, poods: 1 },
  rye:       { name: 'Winter Rye', seasons: ['autumn', 'winter'], days: 8, color: '#c8a24a', leaf: '#6f9a4a', sell: 20, poods: 1 },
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
  fiber:    { name: 'Fiber',          kind: 'material', price: 1 },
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
  scarecrow:{ name: 'Scarecrow',      kind: 'material', price: 40 },
};
for (const [id, c] of Object.entries(CROPS)) {
  ITEMS[`seed_${id}`] = { name: `${c.name} Seeds`, kind: 'seed', crop: id, price: Math.round(c.sell * 0.4) };
  ITEMS[id] = { name: c.name, kind: 'crop', price: c.sell };
}

export const TOOLS_FOR_DEBRIS = { rock: 'pickaxe', stump: 'axe', weed: 'sickle' };
export const DEBRIS_DROPS = { rock: 'stone', stump: 'wood', weed: 'fiber' };

export const RECIPES = {
  stove: [
    { id: 'shchi',   needs: { cabbage: 1, potato: 1 }, makes: 'shchi' },
    { id: 'ukha',    needs: { perch: 1, potato: 1 },   makes: 'ukha' },
    { id: 'kasha',   needs: { barley: 2, milk: 1 },    makes: 'kasha' },
    { id: 'draniki', needs: { potato: 2, egg: 1 },     makes: 'draniki' },
  ],
  workbench: [
    { id: 'rod',       needs: { wood: 4, fiber: 3 },   makes: 'rod', unique: true },
    { id: 'scarecrow', needs: { wood: 5, fiber: 5 },   makes: 'scarecrow' },
    { id: 'parts',     needs: { stone: 6, wood: 4 },   makes: 'parts' },
  ],
};

export const SHOP_STOCK = ['seed_potato', 'seed_wheat', 'seed_barley', 'seed_flax', 'seed_beet', 'seed_sunflower', 'seed_cabbage', 'seed_rye', 'fuel', 'parts'];

export const NPCS = {
  marfa:   { short: 'Marfa', name: 'Babushka Marfa', title: 'Village elder',        zone: 'village',   x: 15, y: 14, shirt: '#7b3f8c', skirt: '#4a2a5a', hair: '#d8d4cc', kerchief: '#c0392b', likes: ['cabbage', 'mushroom', 'berries'],
             greeting: 'Ah, Chairman. Sit, sit. My knees know the weather before the radio does.' },
  vasily:  { short: 'Vasily', name: 'Vasily Petrov',  title: 'MTS mechanic',         zone: 'workshop',  x: 5, y: 4,   shirt: '#3a4a6a', pants: '#2a2a2a', hair: '#3a2a1a', cap: '#2c3e50', likes: ['fuel', 'parts', 'pike'],
             greeting: 'The Fordson coughs like a consumptive goat. Bring me parts and I will make her sing.' },
  volkov:  { short: 'Volkov', name: 'Commissar Volkov', title: 'District plenipotentiary', zone: 'selsoviet', x: 8, y: 3, shirt: '#4b5320', pants: '#2b2f1a', hair: '#1a1a1a', cap: '#4b5320', commissar: true, likes: ['sterlet', 'wheat'],
             greeting: 'Chairman. The Plan does not wait for the weather. How stands the quota?' },
  anya:    { short: 'Anya', name: 'Anya Sokolova',  title: 'Milkmaid & brigade leader', zone: 'barn',  x: 9, y: 5,   shirt: '#c0392b', skirt: '#6b2a20', hair: '#c98b3a', kerchief: '#f1c40f', likes: ['milk', 'sunflower', 'shchi'],
             greeting: 'Zorka gave four liters this morning! If only the new calves were half so cooperative.' },
  pyotr:   { short: 'Pyotr', name: 'Pyotr the Ferryman', title: 'Fisherman',        zone: 'forest',    x: 22, y: 14,  shirt: '#5a6b4a', pants: '#3a3020', hair: '#8a8a8a', cap: '#5a4a3a', likes: ['ukha', 'wood', 'perch'],
             greeting: 'The Volga gives, the Volga takes. Today she is in a giving mood, I think.' },
};

export const NPC_TOPICS = {
  marfa:  [['The old village', 'Before the kolkhoz, every family had its strip of land and its own quarrels. Now we quarrel together, which is at least more efficient.'],
           ['Cooking advice', 'Shchi needs cabbage and a potato, nothing more. A tired chairman eats it and works till dusk.']],
  vasily: [['The tractor', 'Bring two sets of tractor parts and some kerosene. Craft parts at my workbench from stone and wood, or buy them at the Selpo.'],
           ['Machine-Tractor Station', 'One tractor for three villages. Everyone wants her in the same week.']],
  volkov: [['The quota', 'Deliver the poods to the rail wagon on your farm before the fourteenth day. Moscow counts every sack.'],
           ['The Assembly', 'Resolutions are passed in this hall. Spend the collective\'s solidarity wisely.']],
  anya:   [['The livestock', 'Fill the troughs each day and you will find milk and eggs the next morning.'],
           ['Shock workers', 'Give the brigades a ration bonus and they will work like Stakhanov himself.']],
  pyotr:  [['Fishing', 'Craft a rod at Vasily\'s workbench: four wood, three fiber. Then click the river from the pier.'],
           ['The forest', 'Birch boletes after rain, lingonberries along the bank. Take only what you need.']],
};

export const RESOLUTIONS = [
  { id: 'electrification', name: 'Electrification of Krasnopolye', cost: { rubles: 400, solidarity: 10 }, effect: 'Lamps glow at night; days feel longer (+60 min before pass-out).' },
  { id: 'literacy',        name: 'Literacy Circle',                 cost: { rubles: 150, solidarity: 5 },  effect: '+1 friendship with everyone each week; telegrams read clearer.' },
  { id: 'rations',         name: 'Shock-Worker Rations',            cost: { rubles: 250, solidarity: 8 },  effect: 'Max energy +30.' },
  { id: 'mtsfuel',         name: 'MTS Fuel Priority',               cost: { rubles: 200, solidarity: 6 },  effect: 'Tractor burns half as much kerosene.' },
];

export const HOTBAR_SIZE = 10;

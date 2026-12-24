// Persistent game state: creation, save, and backward-compatible hydration.
import { NPCS, SEASON_QUOTA, HOTBAR_SIZE, START_GRANARY } from './data.js';
import { mulberry } from './maps.js';
import { GUIDE } from './goals.js';

export const SAVE_KEY = 'redHarvest.save.v2';
export const SAVE_VERSION = 5;

function initialDebris() {
  const rng = mulberry(1930);
  const debris = {};
  for (let i = 0; i < 70; i++) {
    const x = 4 + Math.floor(rng() * 19), y = 5 + Math.floor(rng() * 17);
    const r = rng();
    debris[`${x},${y}`] = r < 0.3 ? 'rock' : r < 0.5 ? 'stump' : 'weed';
  }
  // keep a clear starter patch near the gate
  for (let y = 12; y <= 15; y++) for (let x = 17; x <= 22; x++) delete debris[`${x},${y}`];
  return debris;
}

export function newGame() {
  const hotbar = Array(HOTBAR_SIZE).fill(null);
  ['hoe', 'can', 'sickle', 'axe', 'pickaxe'].forEach((id, i) => { hotbar[i] = { id, qty: 1 }; });
  hotbar[5] = { id: 'seed_potato', qty: 12 };
  hotbar[6] = { id: 'seed_wheat', qty: 8 };
  hotbar[7] = { id: 'hay', qty: 8 };
  return {
    version: SAVE_VERSION,
    player: { zone: 'isba', x: 7.5, y: 7.5, facing: 'down', energy: 100, maxEnergy: 100, rubles: 300, trudodni: 0, selected: 0, speedBuff: 0, onTractor: false, canWater: 20, canMax: 20 },
    hotbar,
    backpack: [],
    time: { year: 1930, season: 'spring', day: 1, minute: 6 * 60 },
    weather: 'clear',
    forecast: 'rain',
    soil: {},       // "x,y" -> { watered: bool, crop: { type, age, ready } | null }  (farm zone only)
    debris: initialDebris(),
    forage: {},     // "zone:x,y" -> itemId
    mown: {},       // "x,y" -> dayIndex a steppe meadow tile was last mown
    hives: {},      // "x,y" -> { honey, age } for beehives on the field
    skills: { farming: 0, husbandry: 0, fishing: 0, foraging: 0 }, // xp
    levelUps: [],   // queued level-up messages for the UI
    requests: [],   // villager requests on the Selsoviet board: { id, npc, item, qty, due, reward }
    requestLog: { done: 0, failed: 0 },
    unlocks: { gifts: [], recipes: [], studiedDay: 0, dugDay: 0 },
    manurePile: 0,
    chopped: {},    // "zone:x,y" -> day index a tree was last chopped
    dayIndex: 1,
    livestock: [
      { id: 'zorka', kind: 'cow', name: 'Zorka', x: 4, y: 5, fed: false, product: false, affection: 0 },
      { id: 'burka', kind: 'cow', name: 'Burka', x: 12, y: 6, fed: false, product: false, affection: 0 },
      { id: 'ryaba', kind: 'chicken', name: 'Ryaba', x: 6, y: 7, fed: false, product: false, affection: 0 },
      { id: 'pestr', kind: 'chicken', name: 'Pestrushka', x: 10, y: 7, fed: false, product: false, affection: 0 },
    ],
    tractor: { zone: 'mts', x: 25, y: 16.5, condition: 0, fuel: 0, repaired: false },
    kolkhoz: { solidarity: 20, granary: START_GRANARY, quota: SEASON_QUOTA.spring, delivered: 0, resolutions: [], seasonsMet: 0, strikes: 0, hungerDays: 0, counterPlan: false, brigadeDay: 0 },
    npcs: Object.fromEntries(Object.keys(NPCS).map(id => [id, { friendship: 0, talkedToday: false, giftedToday: false, banterDay: 0 }])),
    telegrams: [{ id: 't0', day: 'Spring 1', text: 'TO CHAIRMAN KOLKHOZ DAWN OF OCTOBER STOP SPRING SOWING QUOTA 35 POODS STOP DELIVER TO STATE WAGON BY DAY 14 STOP THREE FAILED PLANS AND YOU WILL BE REPLACED STOP THE VILLAGE EATS FROM YOUR GRANARY STOP THE PLAN IS LAW STOP', read: false }],
    lastTelegramDay: 0,
    history: { received: [], read: [], choices: {}, outcomes: {}, skipped: [] }, // see game/history.js
    visualFilter: 'crisp',
    sprintToggle: false,
    guide: { done: [], flags: {}, intro: false }, // the opening and the guided first days, see game/goals.js
    hideGoals: false,
    stats: { daysPlayed: 1, hungerDaysTotal: 0, seasonsFailed: 0, cropsLostToCrows: 0, requisitioned: 0 },
    ending: null,   // { id, final, seen } once the year is judged or the game is lost
    log: [],
  };
}

// Fill any fields missing from older saves with defaults (deep for plain objects).
function hydrate(defaults, saved) {
  if (saved === undefined || saved === null) return defaults;
  if (Array.isArray(defaults)) return Array.isArray(saved) ? saved : defaults;
  if (typeof defaults === 'object' && defaults !== null) {
    if (typeof saved !== 'object') return defaults;
    const out = { ...saved };
    for (const k of Object.keys(defaults)) {
      // map-like containers keep saved keys as-is
      if (['soil', 'debris', 'forage', 'chopped', 'mown', 'hives'].includes(k)) { out[k] = saved[k] ?? defaults[k]; continue; }
      out[k] = hydrate(defaults[k], saved[k]);
    }
    return out;
  }
  return typeof saved === typeof defaults ? saved : defaults;
}

export function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY) || localStorage.getItem('redHarvest.save');
    if (!raw) return null;
    const saved = JSON.parse(raw);
    const g = hydrate(newGame(), saved);
    // v3 added a granary the village eats from; old saves had an unused 0
    if ((saved.version || 0) < 3) g.kolkhoz.granary = Math.max(g.kolkhoz.granary || 0, START_GRANARY);
    // v5 added the guided first days; a village already up and running doesn't need them
    if ((saved.version || 0) < 5) { g.guide.intro = true; if (g.dayIndex > 2) g.guide.done = GUIDE.map(s => s.id); }
    g.version = SAVE_VERSION;
    return g;
  } catch (e) {
    console.warn('Save could not be read, starting fresh', e);
    return null;
  }
}

export function saveGame(g) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(g)); return true; } catch { return false; }
}

export function clearSave() { localStorage.removeItem(SAVE_KEY); localStorage.removeItem('redHarvest.save'); }

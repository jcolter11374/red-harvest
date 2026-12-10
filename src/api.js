// Client for the Express AI proxy. Falls back to local text if the server is unreachable.
import { NPCS, NPC_TOPICS } from './game/data.js';

async function post(url, body) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 45000);
  try {
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally { clearTimeout(timer); }
}

export function farmContext(g) {
  return {
    season: g.time.season, day: g.time.day, year: g.time.year, hour: Math.floor(g.time.minute / 60),
    weather: g.weather, forecast: g.forecast,
    quota: g.kolkhoz.quota, delivered: g.kolkhoz.delivered,
    solidarity: Math.round(g.kolkhoz.solidarity), resolutions: g.kolkhoz.resolutions,
    tilled: Object.keys(g.soil).length,
    growing: Object.values(g.soil).filter(s => s.crop).map(s => s.crop.type).slice(0, 40),
    tractorRepaired: g.tractor.repaired, rubles: g.player.rubles,
  };
}

export async function askVillager(g, npcId, question, history) {
  try {
    return await post('/api/village/dialogue', { npcId, question, history, friendship: g.npcs[npcId].friendship, context: farmContext(g) });
  } catch {
    const topics = NPC_TOPICS[npcId];
    return { text: `${topics[Math.floor(Math.random() * topics.length)][1]}`, source: 'offline', note: 'Server unreachable' };
  }
}

const LOCAL_DISPATCHES = [
  'TO CHAIRMAN STOP DISTRICT REPORTS GRAIN LAGGING STOP INCREASE TEMPO STOP',
  'TO CHAIRMAN STOP MTS TRACTOR SCHEDULE REVISED STOP PRIORITY TO FULFILLING KOLKHOZES STOP',
  'TO CHAIRMAN STOP REMEMBER WORKDAY CREDITS STOP EVERY HAND IN THE FIELD STOP',
];
export async function fetchDispatch(g) {
  try {
    return await post('/api/gosplan/dispatch', { context: farmContext(g) });
  } catch {
    return { text: LOCAL_DISPATCHES[Math.floor(Math.random() * LOCAL_DISPATCHES.length)], source: 'offline', note: 'Server unreachable' };
  }
}

export const npcName = id => NPCS[id]?.name;

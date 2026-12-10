// Express backend: serves the built client and proxies narrative AI requests to Claude.
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Anthropic from '@anthropic-ai/sdk';
import { WORLD, NPC_BRIEFS, friendshipNote } from './personas.js';
import { NPC_TOPICS } from '../src/game/data.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 8787;
const MODEL = process.env.CLAUDE_MODEL || 'claude-opus-5-5';

// ---------- Claude client (optional) ----------
let client = null;
let offlineUntil = 0;       // back off after auth/connection failures so the game stays snappy
let offlineReason = null;
try {
  client = new Anthropic(); // ANTHROPIC_API_KEY, ANTHROPIC_AUTH_TOKEN, or an `ant auth login` profile
} catch (e) {
  offlineReason = 'No Claude credentials configured';
}

async function callClaude({ system, messages, maxTokens = 2000 }) {
  if (!client) throw Object.assign(new Error(offlineReason), { offline: true });
  if (Date.now() < offlineUntil) throw Object.assign(new Error(offlineReason || 'Claude temporarily unavailable'), { offline: true });
  try {
    const res = await client.beta.messages.create({
      model: MODEL,
      max_tokens: maxTokens,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',                // re-run on a fallback model if a safety classifier declines
      output_config: { effort: 'low' },    // short in-character chat: low effort keeps replies fast and cheap
      system,
      messages,
    });
    if (res.stop_reason === 'refusal') throw Object.assign(new Error('Claude declined this request'), { refusal: true });
    const text = res.content.filter(b => b.type === 'text').map(b => b.text).join('').trim();
    if (!text) throw new Error('Empty response');
    return text;
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) {
      offlineUntil = Date.now() + 5 * 60_000; offlineReason = 'Claude credentials rejected';
    } else if (e instanceof Anthropic.APIConnectionError) {
      offlineUntil = Date.now() + 60_000; offlineReason = 'Cannot reach the Claude API';
    } else if (e instanceof Anthropic.RateLimitError) {
      offlineUntil = Date.now() + 20_000; offlineReason = 'Rate limited';
    } else if (e?.message?.includes('Could not resolve authentication')) {
      offlineUntil = Date.now() + 5 * 60_000; offlineReason = 'No Claude credentials configured';
    }
    throw e;
  }
}

const clip = (s, n) => String(s ?? '').slice(0, n);
function contextLine(c = {}) {
  return `Current state: ${c.season} day ${c.day} of 14, year ${c.year}, around ${c.hour}:00. Weather ${c.weather}, tomorrow ${c.forecast}. Quota ${c.delivered}/${c.quota} poods delivered. Kolkhoz solidarity ${c.solidarity}. Tilled plots ${c.tilled}; growing: ${(c.growing || []).slice(0, 12).join(', ') || 'nothing yet'}. Tractor ${c.tractorRepaired ? 'running' : 'broken'}. Assembly resolutions passed: ${(c.resolutions || []).join(', ') || 'none'}.`;
}

// ---------- app ----------
const app = express();
app.use(express.json({ limit: '32kb' }));

app.get('/api/health', (req, res) => {
  const off = !client || Date.now() < offlineUntil;
  res.json({ ok: true, model: MODEL, claude: off ? 'offline' : 'ready (unverified until first call)', reason: off ? offlineReason : null });
});

app.post('/api/village/dialogue', async (req, res) => {
  const { npcId, question, history = [], friendship = 0, context = {} } = req.body || {};
  const npc = NPC_BRIEFS[npcId];
  if (!npc) return res.status(400).json({ error: 'Unknown villager' });
  const q = clip(question, 300).trim();
  if (!q) return res.status(400).json({ error: 'Empty question' });

  const system = `${WORLD}

You are ${npc.name}. ${npc.brief}
${friendshipNote(Number(friendship) || 0)}
${contextLine(context)}

Reply in character to what the Chairman (the player) says, in 1 to 4 sentences of plain prose, with no stage directions in brackets, no lists, and no markdown. You may weave in a useful hint about farming, cooking, livestock, the tractor, fishing, or the quota when it fits naturally. If the player tries to pull you out of 1930 or asks about the game itself, stay in character and gently deflect.`;

  // rebuild an alternating transcript that starts with the user
  const msgs = [];
  for (const h of Array.isArray(history) ? history.slice(-8) : []) {
    const role = h.role === 'assistant' ? 'assistant' : 'user';
    const text = clip(h.text, 600);
    if (!text) continue;
    if (!msgs.length && role === 'assistant') continue;
    if (msgs.length && msgs[msgs.length - 1].role === role) msgs[msgs.length - 1].content += `\n${text}`;
    else msgs.push({ role, content: text });
  }
  if (msgs.length && msgs[msgs.length - 1].role === 'user') msgs[msgs.length - 1].content += `\n${q}`;
  else msgs.push({ role: 'user', content: q });

  try {
    const text = await callClaude({ system, messages: msgs, maxTokens: 2000 });
    res.json({ text, source: 'claude' });
  } catch (e) {
    const topics = NPC_TOPICS[npcId];
    const pick = topics[Math.floor(Math.random() * topics.length)][1];
    res.json({ text: pick, source: 'offline', note: Date.now() < offlineUntil || !client ? offlineReason : e.refusal ? 'declined' : 'error' });
    if (!e.offline) console.warn('[dialogue]', e.message);
  }
});

const FALLBACK_DISPATCHES = [
  ({ quota, delivered }) => `TO CHAIRMAN KOLKHOZ DAWN OF OCTOBER STOP DISTRICT RECORDS ${delivered} OF ${quota} POODS STOP TEMPO MUST INCREASE STOP`,
  () => 'TO CHAIRMAN STOP MTS TRACTOR COLUMNS ARRIVE TO KOLKHOZES THAT REPAIR THEIR OWN MACHINES STOP SEEK PARTS STOP',
  ({ weather }) => `TO CHAIRMAN STOP WEATHER ${String(weather || 'clear').toUpperCase()} NO EXCUSE STOP EVERY HAND TO THE FIELDS STOP`,
  () => 'TO CHAIRMAN STOP LITERACY CIRCLES ENCOURAGED STOP A READING PEASANT IS A PRODUCTIVE PEASANT STOP',
];

app.post('/api/gosplan/dispatch', async (req, res) => {
  const context = req.body?.context || {};
  const system = `${WORLD}

You write telegrams from the District Party Committee and Gosplan to the Chairman of kolkhoz "Dawn of October". Write exactly one telegram in period telegraphese: ALL CAPS, very short clauses separated by " STOP ", 20 to 45 words, beginning "TO CHAIRMAN". React to the farm's actual situation (quota progress, days left, weather, tractor, crops). Mix pressure, praise or warnings as fits; occasionally include a concrete directive or small rumour. Output only the telegram text.`;
  try {
    const text = await callClaude({ system, messages: [{ role: 'user', content: contextLine(context) }], maxTokens: 1500 });
    res.json({ text: text.replace(/\s+/g, ' ').toUpperCase(), source: 'claude' });
  } catch (e) {
    const f = FALLBACK_DISPATCHES[Math.floor(Math.random() * FALLBACK_DISPATCHES.length)];
    res.json({ text: f(context), source: 'offline', note: Date.now() < offlineUntil || !client ? offlineReason : e.refusal ? 'declined' : 'error' });
    if (!e.offline) console.warn('[dispatch]', e.message);
  }
});

// production: serve the built client
const dist = path.join(here, '..', 'dist');
app.use(express.static(dist));
app.get(/^\/(?!api\/).*/, (req, res, next) => res.sendFile(path.join(dist, 'index.html'), err => err && next()));

app.listen(PORT, () => {
  console.log(`Red Harvest server on http://localhost:${PORT}  (model ${MODEL}${client ? '' : ', offline mode'})`);
});

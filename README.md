# Red Harvest: Kolkhoz 1930

A top-down 16-bit farming and village RPG set in the Volga basin during the First Five-Year Plan. You are the new Chairman of kolkhoz "Dawn of October": clear and farm the field, care for the herd, repair the MTS tractor, keep the five villagers on side and deliver the seasonal Gosplan quota.

Villager conversations and Gosplan telegrams are written live by **Claude** through a small Express server. Without credentials the game still works with curated offline lines.

## Run it

Requires Node.js 20 or newer.

```bash
npm install
npm run dev          # Vite client on http://localhost:5173 + API server on :8787
```

Production build:

```bash
npm run build
npm start            # serves the game and the API on http://localhost:8787
```

### Turning on Claude

The server uses the official Anthropic SDK and picks up credentials automatically:

```bash
ant auth login                       # or set ANTHROPIC_API_KEY
```

PowerShell: `$env:ANTHROPIC_API_KEY="sk-ant-..."` before `npm run dev`. Check `http://localhost:8787/api/health`.

- Model: `claude-opus-5-5` by default; override with `CLAUDE_MODEL` (for example `CLAUDE_MODEL=claude-sonnet-5-5` for a cheaper Sonnet).
- Requests use low effort (fast, cheap in-character chat) and server-side refusal fallbacks (`fallbacks: "default"`), so a safety-classifier decline is retried on a fallback model instead of failing.
- If credentials are missing or rejected, the server backs off and answers from local fallback lines; the dialogue box says "Offline reply" so you can tell.

## Host it online (Render)

The repo includes a `render.yaml` blueprint for Render's free web service tier.

1. Sign in at [render.com](https://render.com) with GitHub and give Render access to this repo.
2. Open https://render.com/deploy?repo=https://github.com/jcolter11374/red-harvest and click **Apply**.
3. When asked, paste your `ANTHROPIC_API_KEY` (from https://console.anthropic.com). Optionally set `GAME_PASSWORD` to keep the game private; leave it blank to make it public.
4. Wait for the build, then open the `https://red-harvest-....onrender.com` URL Render shows.

Every push to `main` redeploys automatically. Free services sleep after a period without visitors, so the first load after a quiet spell takes about a minute.

Spending protection (all adjustable in Render's Environment tab):

- `AI_PER_IP_PER_HOUR` (default 60): Claude calls per visitor per hour.
- `AI_DAILY_LIMIT` (default 1000): Claude calls per day for the whole site.
- Past either cap, the game quietly falls back to its offline lines.
- Also set a monthly spend limit for the key in the Anthropic Console.

## Controls

| Input | Action |
| --- | --- |
| WASD / Arrows | Move (Shift sprints, R toggles sprint) |
| Click / click-and-drag | Act on the highlighted tile: till, water, sow, harvest, clear rows |
| E / Space | Act on the tile you face, talk to the nearest villager, enter doorways |
| F | Eat the selected food |
| 1-0 / mouse wheel | Choose belt slot |
| I / G / M / H | Backpack, Gosplan telegraph, map, handbook |
| V | Cycle visual filter (Crisp, 1930s Film, CRT) |
| Esc | Close any window (works while typing) |

## How the code is laid out

```
server/index.js        Express API: /api/village/dialogue, /api/gosplan/dispatch, /api/health (Claude + fallbacks)
server/personas.js     World brief and the five villager personas
src/App.jsx            Canvas, requestAnimationFrame loop, pointer events, throttled HUD sync
src/engine/input.js    Keyboard state in a plain object; cleared on window blur / tab hide
src/engine/pointer.js  Letterbox-correct client -> canvas projection
src/engine/sim.js      Movement, corner-sliding collision, portals with cooldown, camera, context actions
src/engine/render.js   Clear -> ground cache -> soil -> Y-sorted entities -> world UI -> lighting -> weather
src/engine/sprites.js  Procedural pixel art (no image assets)
src/game/*.js          Data, maps (9 zones), rules (pure transitions), save/load with hydration
src/ui/*.jsx           Constructivist HUD plaques and modal windows
```

Design choices from the implementation plan:

- High-frequency state (position, camera, keys, swing timers, particles) lives in refs; React re-renders only on discrete actions or at most every 200 ms.
- Pointer math uses the drawn 3:2 rectangle inside the `object-fit: contain` canvas, so clicks land on the right tile at any window shape.
- Every vertical thing (buildings, trees, debris, crops, villagers, animals, tractor, player) is sorted by its ground line each frame.
- Doorways auto-enter when you walk into them, but only while moving toward them, after a 0.8 s cooldown, and you arrive one tile away from the return door, so there is no bounce-back.
- Saves go to `localStorage` on sleep, every 30 s, and on tab close. Older saves are hydrated with defaults for any missing fields.

## Manual verification checklist

1. **Movement**: hold a direction and sprint; motion is smooth with no stutter. Alt-tab while holding a key, come back: the Chairman is not still walking.
2. **Collision**: walk diagonally into a fence post or tree; you slide around it instead of sticking.
3. **Pointer accuracy**: resize the window to very wide, then very tall. Hover tiles at the edges of the field; the gold corner reticle sits exactly on the tile under the cursor.
4. **Farming**: select the hoe and drag across the field to till a row; swing animations show at once. Sow seeds (slot 6), water (slot 2), sleep, and confirm the plots grew.
5. **Debris**: rocks need the pickaxe, stumps the axe, weeds the sickle or hoe; the badge says "Need ..." otherwise.
6. **Doorways**: walk out of the Isba, then stand still for two seconds just outside: you stay outside. Walk back in and out of every building.
7. **Depth**: walk behind the Isba, barn and forest trees; the player is hidden behind them and drawn in front when below them.
8. **Labels and HUD**: the calendar shows the right zone name in every interior; the top strip does not overlap the corner plaques; the hotbar tooltip shows price and energy.
9. **Villagers**: talk to Marfa (village), Volkov (Selsoviet), Anya (barn), Vasily (workshop), Pyotr (forest pier). Volkov wears his commissar uniform. Ask a free-form question; with credentials the reply is labelled "Voiced by Claude".
10. **Telegraph**: press G, "Receive today's dispatch"; a new period telegram appears (once per day).
11. **Economy loop**: buy seeds at the Selpo, sell produce, deliver crops at the red wagon and watch the quota bar fill.
12. **Tractor**: craft or buy 2 tractor parts and 1 kerosene, click the tractor at the MTS to repair, click again to drive, select the hoe and plow 3×3 on the field, press E to park.
13. **Night and seasons**: stay up past 18:00 to see lighting and window glow; at 24:00 you collapse and lose 20 ₽. Play through day 14 to see the season change and quota result.
14. **Filters**: switch Crisp, 1930s Film and CRT from the top strip or with V.

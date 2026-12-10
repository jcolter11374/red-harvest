# Red Harvest: Kolkhoz 1930

A top-down 16-bit farming and village RPG set in the Volga basin during the First Five-Year Plan. You are the new Chairman of kolkhoz "Dawn of October": clear and farm the field, care for the herd, repair the MTS tractor, keep the five villagers on side and deliver the seasonal Gosplan quota.

It is a static browser game: no server, no accounts, no API keys. Saves live in the browser.

## Play it

Online: https://jcolter11374.github.io/red-harvest/ (deployed by GitHub Actions on every push to `main`).

Locally (Node.js 20+):

```bash
npm install
npm run dev          # http://localhost:5173
npm run build        # static files in dist/
```

## Controls

| Input | Action |
| --- | --- |
| WASD / Arrows | Move (Shift sprints, R toggles sprint) |
| Click / click-and-drag | Act on the highlighted tile: till, water, sow, harvest, clear rows |
| E / Space | Act on the tile you face, talk to the nearest villager, enter doorways |
| F | Eat the selected food |
| 1-0 / mouse wheel | Choose belt slot |
| I / G / N / M / H | Backpack, Gosplan telegraph, newspaper, map, handbook |
| V | Cycle visual filter (Crisp, 1930s Film, CRT) |
| Esc | Close any window (works while typing) |

## The history in the game

Krasnopolye and its people are invented; the events around them are real. Each morning the newspaper (N) can bring an item, printed first in the official voice of the time (Pravda, the district, the Selsoviet, with a real slogan of the period) and then as it looks from the village. Items are dated to the real calendar of collectivization on the Lower Volga, from the January 1930 decree on the tempo of collectivization through "Dizzy with Success", the church bell campaigns, the Stalingrad Tractor Plant, the autumn procurement brigades, the Industrial Party trial and the 1931 drought. Some items are decisions for the Chairman (the dekulakization list, households leaving the kolkhoz, the bell, the search brigade) whose outcomes come back in later letters, greetings and conversation topics. The handbook (H) has a History tab of short background notes and further reading that unlock as the news arrives.

## How the code is laid out

```
src/App.jsx            Canvas, requestAnimationFrame loop, pointer events, throttled HUD sync
src/engine/input.js    Keyboard state in a plain object; cleared on window blur / tab hide
src/engine/pointer.js  Letterbox-correct client -> canvas projection
src/engine/sim.js      Movement, corner-sliding collision, portals with cooldown, camera, context actions
src/engine/render.js   Clear -> ground cache -> soil -> Y-sorted entities -> world UI -> lighting -> weather
src/engine/sprites.js  Procedural pixel art (no image assets)
src/game/dialogue.js   Villager greetings, topics, daily banter choices, gift reactions, telegram generator
src/game/history.js    Dated 1930-31 newspaper items and decisions, handbook history notes, history-aware dialogue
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
9. **Villagers**: talk to Marfa (village), Volkov (Selsoviet), Anya (barn), Vasily (workshop), Pyotr (forest pier). Volkov wears his commissar uniform. Each greets you differently by time, weather and quota progress, asks one question a day with answer choices, and unlocks personal stories at friendship 4 and 7.
10. **Telegraph**: press G, "Receive today's dispatch"; a telegram reacting to your quota, crops, tractor and season appears (once per day).
11. **Economy loop**: buy seeds at the Selpo, sell produce, deliver crops at the red wagon and watch the quota bar fill.
12. **Tractor**: craft or buy 2 tractor parts and 1 kerosene, click the tractor at the MTS to repair, click again to drive, select the hoe and plow 3×3 on the field, press E to park.
13. **Night and seasons**: stay up past 18:00 to see lighting and window glow; at 24:00 you collapse and lose 20 ₽. Play through day 14 to see the season change and quota result.
14. **Filters**: switch Crisp, 1930s Film and CRT from the top strip or with V.

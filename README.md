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

## Stakes

- **The Plan.** Each 14-day season has a quota in poods. Grain, flax and beet count 2 poods, sunflowers 3, potatoes and cabbage 1. The State pays only 5 ₽ a pood.
- **Inspection.** On day 8, a kolkhoz at 70% or more of its quota gets a counter-plan (+25%, with a bonus). One under 30% gets a warning.
- **Failed plans.** The first brings a requisition of half the granary and a 150 ₽ fine. The second seizes the seed fund. The third removes you from your post, and the game is over. Each fulfilled plan clears one failure.
- **The granary.** The village eats 3 rations a night from the barn granary. Food crops can go there or to the State. Seven hungry nights in a row and the families leave, and the game is over.
- **Trudodni** pay Anya's brigade to water every sown plot (6 trudodni + 2 rations, once a day).
- **Upkeep.** Animals need one hay or fiber each, and well-loved animals sometimes give double. Crows eat unprotected seedlings, and scarecrows guard a 4-tile radius. The tractor wears out as it plows and must be fixed when it breaks.
- **The year.** When winter ends, the district judges the year with one of four verdicts, and you can carry on playing.

## Depth and breadth

- **Soil:** every plot is exhausted, poor, good or rich. Re-sowing the same crop wears it down, so rotate. Peas and barn manure restore it. Rich soil doubles harvests more often.
- **Skills:** Farming, Husbandry, Fishing and Foraging level up with use (Backpack › Skills), each with four perks. Read at the reading hut to learn faster.
- **Requests board** in the Selsoviet: timed villager requests for rubles, hearts and solidarity. Expired requests cost solidarity.
- **Friendship gifts:** each villager gives a one-time gift at 6 hearts (recipes, tractor tuning, a bigger can, a requisition shield, a lure, a textbook, a beehive).
- **The Steppe** south of the village: mowable hay meadows, tulips, thyme and rosehips, a Sarmatian kurgan to dig, and Ilya the beekeeper, an individual farmer under pressure to join.
- **The reading hut** is Lidia Orlova's likbez classroom.
- **Beekeeping:** hives on the field fill with honey, faster beside blooming sunflower or buckwheat.
- 14 crops (new: peas, buckwheat, millet, cucumber, pumpkin, turnip) and 10 stove recipes.

## Controls

| Input | Action |
| --- | --- |
| WASD / Arrows | Move (Shift sprints, R toggles sprint) |
| Click / click-and-drag | Act on the highlighted tile: till, water, sow, harvest, clear rows. Out of reach, the chairman walks over first, so a drag works a whole row |
| Touch (phones, tablets) | Upright or sideways. Joystick on the left, Act / Eat / Run on the right; the Act button says what it will do. Hold Act while walking to work a row, or tap a tile to walk there and act |
| E / Space | Act on the tile you face, talk to the nearest villager, enter doorways. Hold to keep working as you walk |
| F | Eat the selected food, or the cheapest food you carry |
| 1-0 / mouse wheel | Choose belt slot |
| I / G / N / M / H | Backpack, Gosplan telegraph, newspaper, map, handbook |
| V | Cycle visual filter (Crisp, 1930s Film, CRT) |
| Esc | Close any window (works while typing) |

The right tool comes out by itself: tap a rock with the hoe selected and the pickaxe breaks it. With seeds selected, working a tile three times tills, sows and waters it.

## What to do next

A new game opens with a short briefing and a guided first few days. After that the same goal strip suggests the most useful job for the state of the farm (dry plots, ripe crops, a thin granary, a plan that will fall short). A yellow arrow points to it, and Go walks the chairman there, across areas if need be. Goals can be turned off in the menu or the Handbook.

Fishing: cast, wait for the float to dip, then act again before the bite ends.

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
src/game/goals.js      The guided first days, everyday advice, and the route to a goal
src/game/history.js    Dated 1930-31 newspaper items and decisions, handbook history notes, history-aware dialogue
src/game/*.js          Data, maps (9 zones), rules (pure transitions), save/load with hydration
src/ui/*.jsx           HUD plaques (desktop), CompactHUD and TouchControls (phones, small windows), modal windows
```

Design choices from the implementation plan:

- High-frequency state (position, camera, keys, swing timers, particles) lives in refs; React re-renders only on discrete actions or at most every 200 ms.
- The canvas fills the window at any shape (`fitView` in `src/engine/constants.js`). Large windows show about 30x20 tiles; small ones zoom in so a tile stays about 30 CSS pixels, and the camera keeps clear of the HUD.
- In-world text (name tags, action labels, floating numbers) is drawn on a second canvas at the screen's real resolution, so it stays sharp while the pixel art is upscaled.
- Click-to-walk uses a breadth-first search over the zone's tiles, so it routes around rocks and fences. Drags queue every tile the pointer crosses.
- A day runs 6:00 to midnight in about 9 real minutes (`MIN_PER_SEC` in `src/engine/constants.js`). Nights use a darkness layer with light pools cut out for windows, stoves and the chairman's lantern.
- Every vertical thing (buildings, trees, debris, crops, villagers, animals, tractor, player) is sorted by its ground line each frame.
- Doorways auto-enter when you walk into them, but only while moving toward them, after a 0.8 s cooldown, and you arrive one tile away from the return door, so there is no bounce-back.
- Saves go to `localStorage` on sleep, every 30 s, when the tab is hidden, and on close. Older saves are hydrated with defaults for any missing fields.

## Manual verification checklist

1. **Movement**: hold a direction and sprint; motion is smooth with no stutter. Alt-tab while holding a key, come back: the Chairman is not still walking.
2. **Collision**: walk diagonally into a fence post or tree; you slide around it instead of sticking.
3. **Pointer accuracy**: resize the window to very wide, then very tall. Hover tiles at the edges of the window; the gold corner reticle sits exactly on the tile under the cursor.
4. **Farming**: select the hoe and drag across the field to till a row; swing animations show at once. Sow seeds (slot 6), water (slot 2), sleep, and confirm the plots grew.
5. **Debris**: rocks need the pickaxe, stumps the axe, weeds the sickle or hoe; the right one is used whichever is selected.
6. **Doorways**: walk out of the Isba, then stand still for two seconds just outside: you stay outside. Walk back in and out of every building.
7. **Depth**: walk behind the Isba, barn and forest trees; the player is hidden behind them and drawn in front when below them.
8. **Labels and HUD**: the calendar shows the right zone name in every interior; the top strip does not overlap the corner plaques; the hotbar tooltip shows price and energy.
9. **Villagers**: talk to Marfa (village), Volkov (Selsoviet), Anya (barn), Vasily (workshop), Pyotr (forest pier). Volkov wears his commissar uniform. Each greets you differently by time, weather and quota progress, asks one question a day with answer choices, and unlocks personal stories at friendship 4 and 7.
10. **Telegraph**: press G, "Receive today's dispatch"; a telegram reacting to your quota, crops, tractor and season appears (once per day).
11. **Economy loop**: buy seeds at the Selpo, sell produce, deliver crops at the red wagon and watch the quota bar fill.
12. **Tractor**: craft or buy 2 tractor parts and 1 kerosene, click the tractor at the MTS to repair, click again to drive, select the hoe and plow 3×3 on the field, press E to park.
13. **Night and seasons**: stay up past 18:00 to see lighting and window glow; at 24:00 you collapse and lose 20 ₽. Play through day 14 to see the season change and quota result.
14. **Filters**: switch Crisp, 1930s Film and CRT from the top strip or with V.

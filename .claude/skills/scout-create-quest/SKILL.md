---
name: scout-create-quest
description: Add or change a level quest in Pixel Scott (collect, rescue, hit, catch, pacifist, chase), or invent a new quest kind or quest item. Use for any quest request.
---

# Quests

A level has `"quest": {kind, item, count, title, ...}` and `"questItems": [{x, y, item?}]`. Optional for the player: it pays bonus points when the boss falls. Code: `src/game/quests.js` (header lists the kinds), art in `src/art/questArt.js`.

| kind | what he does | needs |
|---|---|---|
| collect | picks up items | questItems; `count` (all if left out) |
| rescue | talks to / frees natives | natives with `"quest": true` (`trapped` = break out with the sword); items are only a trail |
| rescue + `needsTrail` | collects every trail item first, then reaches the native; each one turns the screen pinker (`src/ui/loveHaze.js`) | `waitingLines` on the native ({left}: how many are missing) and `talkAgain: true` |
| hit | strikes items with the sword | questItems; art may set `touch`, `still`, `robot` |
| catch | catches falling pieces | `total`, `count` (the user wants no more pieces than asked for: with `total` = `count` a missed one falls again) |
| pacifist | never defeats one monster | `creature` |
| chase | catches puffs the Pixie Queen drops in the air | `count`, `every` (seconds away); she comes only while he moves |

## Using an existing kind
1. Set `quest` (and `questItems`) on the level, or in the editor's side panel.
2. Place exactly as many items as the quest asks for, on the higher platforms (the user's rule), where he can reach them (check jump height, see `scout-create-level`).
3. Write the natives' lines that ask for it, the `title`, `speech.questDone`, and the `story-v4.md` section. Make `count` in text and data agree.
4. If an impediment should stop when it's done, set `untilQuest` on it.
5. Check the count is achievable: for timed kinds (catch, chase) work out how many chances a player really gets before the arena.

## A new kind
1. `quests.js`: add to `KIND_NAMES`, `neededCount`, `describe`, the update loop, `dispose`; document it in the header.
2. `levelEditor.js`: `QUEST_KINDS`, the settings panel and the `notes` text. Every setting the game reads gets an editor field, and every field must be read by the game.
3. New item: `ITEMS` in `questArt.js` (`name`, `plural`, `icon`, `use`, `palette`, `rows`; rows are equal length).
4. A new top-level level field also goes in `LAYOUT_KEYS` (`levels.js`).

Test with `scout-test-level` (log `t.Quests.progressText()`, complete it, screenshot), then commit and push.

---
name: scout-create-level
description: Create or rework a Pixel Scott campaign level (dome) - layout, natives, story text, quest, impediments, puzzles. Use when asked to add, change or redesign a level.
---

# Create or change a level

## Where things are
- `src/campaign/campaignLevels.js`: `Forest.CampaignLevels = { version, levels: [...] }`. Order is the play order. Written by `Forest.CampaignFormat.toFileText` (`campaignFormat.js`).
- `src/game/levels.js`: `THEMES` (one per `world` id: look, hazards, creatures, boss), `LAYOUT_KEYS` (every field a level may have; a new field must be added there or it is dropped), `fromLayout`.
- `src/game/natives.js` (`TRIBES`), `src/art/`, `src/audio/music.js`: per-world people, art, music.
- `src/editor/levelEditor.js` + `editor.html`: the editor (`tools/editor.cmd`, port 8093, SAVE writes the levels file).

## Steps
1. Read the level's current entry and its section in `story-v4.md`.
2. Back up `campaignLevels.js` to the scratchpad. The user edits it in the editor, so never restore it with git.
3. Change it with a node script that loads `campaignFormat.js` and `campaignLevels.js` into a fake `window.Forest`, edits the object and writes `toFileText(campaign)`; or make a small exact text replacement. Check `git diff` shows only what you meant.
4. Coordinates: `x` along the level, `y` height above the grass (0). `ground` is `[left, right, height]`; gaps are pits. Platforms: `{x, y, width}` (x = left edge) plus `move`, `crumble`, `bouncy`, `essential`, `island`. Also `playerStartX`, `arena.start`, `coins`, `enemies`, `signs`, `natives`, `bossSign`.
5. Keep it passable: jump height depends on gravity (double jump = 2 x 9.2^2 / (2 x 25 x gravity); moon 0.55, atlantis 0.75, rift 0.6, rising 0.8, and impediments change it). Nothing needed may sit past a pit that cannot be crossed back.
6. A boss fight has a "boss ahead" sign before it. Every level but the first has a quest (skill `scout-create-quest`). Puzzles differ from level to level (`scout-create-puzzle`). Hazards are impediments (`scout-create-impediment`).
7. Text: natives and speech never mention other domes. Natives standing together each say one saying (MORE passes down the group); own `lines` override that. `talkAgain: true` lets him talk to one continuously (else just once): set it on the first natives of the level. Their stretch of ground is a haven the game keeps monsters out of (`Natives.havenOf`), so place none there. Update `story-v4.md`. Start and end pages and interlude lines are read aloud: a changed text needs a new recording (`scout-record-voice`).

## A brand new level
The editor has no "new level" button: add the entry by script. There are 22 levels in three map planes of seven (`src/ui/worldMap.js`: `PLANE_COUNT`, `REVEAL_AFTER`, interludes), and the boss difficulty of the first two and last three depends on position (`levels.js`), so tell the user what a 23rd level or a reorder shifts. A new world id needs a theme, art, tribe, music and boss, not just a level entry.

## Finish
Editor shows every change (rule) -> test with `scout-test-level` -> commit on `main` and push. Build the APK only when asked (`node tools/buildApk.js`, via WSL).

- Because now we have the levers and buttons and gates and the fact that the the earth tile can be walk within. I need to redo the dome levels to be more fun.

## Puzzle rework (gates + crates) — DONE
Committed and pushed (2923f39): 8 puzzle types, a different set in every level. All 22 pass the playthrough bot
(with the rift time skips and the concert bass drop switched off for the bot).
Tools are kept in `wip-puzzles/` (untracked): `insert4.js` (generator, run on `campaignLevels.before-puzzles.js`), `solve4.js` + `run.sh` (bot).
Careful: rerunning the generator on the before-puzzles file would undo later level edits (e.g. the moon meteor traps removed on 2026-12-25).

### Open questions from earlier (not answered yet)
- Remove the dunes' quicksand traps too?
- Reword the dunes start text's "gust of wind" (the sandstorm wind is gone)?

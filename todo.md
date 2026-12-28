- Because now we have the levers and buttons and gates and the fact that the the earth tile can be walk within. I need to redo the dome levels to be more fun.

## Puzzle rework (gates + crates) — DONE
Committed and pushed (2923f39): 8 puzzle types, a different set in every level. All 22 pass the playthrough bot
(with the rift time skips and the concert bass drop switched off for the bot).
The puzzle bot now lives in the `scout-create-puzzle` skill (`bot.sh`, `bot.js`, `bot-plans.json`). The generator scripts were deleted.

### Open questions from earlier (not answered yet)
- Remove the dunes' quicksand traps too?
- Reword the dunes start text's "gust of wind" (the sandstorm wind is gone)?

## To check
- [ ] Level 15 (Starwizard Station): play it from the start to the boss arena and see if the 5-minute air timer still feels fair. The start moved from x = 74 back to x = 2, so there is more level to cover.

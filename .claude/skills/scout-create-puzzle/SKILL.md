---
name: scout-create-puzzle
description: Build or fix gate, lever, button and crate puzzles on a Pixel Scott level. Use for any puzzle, gate, switch or box request.
---

# Puzzles

Level fields, explained in the header of `src/game/puzzles.js`:
- `switches`: `{x, y, id, kind: "lever"|"button", color, timer}`
- `doors`: `{x, y, color, switches: [ids], anySwitch, closedBy: [ids], invert, doorHeight, closeSpeed}`. `anySwitch`: one of its switches is enough (a lever on each side). With `closedBy`, `switches` open the gate for good and any switch in `closedBy` closes it again (`invert`: it starts open)
- `blocks` (crates): `{x, y}`
All are editable in the editor (timer and close speed too).

## What the user wants
Challenging, using height as well as distance, as long as needed (add ground and ledges), and a different idea in every level.

## Design checks
- Work out his reach from the level's gravity and impediments (see `scout-create-level`); a gate must be taller than a double jump off a crate.
- A crate needs a comfortable landing on any ledge it must reach, not a hair's width, and must not drop off too easily.
- A timed gate leaves enough time to run there at this level's speed; compare timers across levels and be able to say why they differ.
- No soft lock: every state can be undone (smashed or lost crates return) and he can't be sealed behind a gate with no switch.
- Monsters, hazards and ledges above must not let him skip the puzzle (sneeze, bass drop, low gravity).
- Use fresh switch ids in the level. Cover the dark ones with lamps.

## Testing
Write a probe (`scout-test-level`) that walks, pushes and jumps with real key events through the solution, and try the obvious cheat (jumping the gate). Say if a puzzle was not solved by the probe.

### The puzzle bot
After a change to crates, gates, switches, lifts, ferries or the boy's movement, run the bot on the levels it can affect:

    .claude/skills/scout-create-puzzle/bot.sh <output folder in the scratchpad> 4 12     # Git Bash

- `bot.js` plays with real key presses. Levels 1-7: the kinds highLever, dropCrate, timedPerch, airlock, liftUp, cascade, ferry; `bot-plans.json` says which sits where.
- Levels 8-22 each have one big puzzle with an idea of its own. Its plan is a list of `steps` (`["jump", u, v]`, `["push", crate, u]`, `["lever", id, u]`, `["liftAt", mover, "top"]`...; all of them are in `does` in `bot.js`), u along from the puzzle's `o`, v above its floor `h`. A new big puzzle needs only new steps.
- Levels 8-22 have a second puzzle after it, the gate relay (one crate for all its gates, each with `anySwitch`: a button outside, a lever inside; see "Gate puzzles" in `story-v4.md`). Its plan has a `patch` of its own. `ONLY=2 bot.sh ...` plays just the relays, `ONLY=1` just the big puzzles.
- Relay levers have no timer, and a gate that shuts behind him has a lever on the inside too: that way a crate that goes back to its start can always be fetched.
- Nothing is drawn, so five levels take about half a minute (`JOBS=5`). A failed step logs where he has been lately.
- Level 1's plan is out of date (its gates were moved in the editor), and level 15's covers only the last puzzle, not the user's own first two gates.
- It prints each level's failures and `FAILS n`; the full log is `out_N.txt` in the output folder.
- To check whether a failure is new, run it again on the code from before your change (`git show <commit>^:src/game/puzzles.js`), then put your file back.
- When you move a puzzle or add a new kind, update `bot-plans.json` (and `bot.js` for a new kind) to match.

Back up `campaignLevels.js` first. Then commit and push.

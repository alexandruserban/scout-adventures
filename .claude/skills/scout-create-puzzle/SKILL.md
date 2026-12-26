---
name: scout-create-puzzle
description: Build or fix gate, lever, button and crate puzzles on a Pixel Scott level. Use for any puzzle, gate, switch or box request.
---

# Puzzles

Level fields, explained in the header of `src/game/puzzles.js`:
- `switches`: `{x, y, id, kind: "lever"|"button", color, timer}`
- `doors`: `{x, y, color, switches: [ids], invert, doorHeight, closeSpeed}`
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
Write a probe (`scout-test-level`) that walks, pushes and jumps with real key events through the solution, and try the obvious cheat (jumping the gate). `wip-puzzles/solve4.js` (untracked, may be out of date) is an older full play-through bot to copy helpers from. Say if a puzzle was not solved by the probe.

Back up `campaignLevels.js` first; never rerun `wip-puzzles/insert4.js` over the current file. Then commit and push.

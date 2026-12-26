---
name: scout-test-level
description: Play a Pixel Scott level headless to check a change in the game (quests, impediments, puzzles, natives, level layout), with logs and screenshots. Use after any change to the scout-adventures-repo game.
---

# Test a level headless

Read the level's quest and impediments first, and test only the levels the change can affect.

    node --check <each edited .js file>      # node runs only through WSL: wsl.exe -e bash -ic "cd /mnt/d/projects/scout-adventures-repo && ..."
    .claude/skills/scout-test-level/run.sh <level> <probe.js> <output folder> [budget ms]     # Git Bash

- Write the probe in the scratchpad (start from `probe-example.js`); never leave it in the repo.
- `window.probe(t, frame)` runs each game frame (33 ms of game time). `t.Player`, `t.Quests`, `t.Impediments`, `t.Natives`, `t.Puzzles` are live objects; `t.say(...)` logs, `t.shot(name)` saves a picture.
- The start card is clicked away for you. Set `t.Player.invulnerableTimer = 5` so monsters don't end the run. Move him by setting `x`, `y`, `velocityX`; press keys with `window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowRight' }))`.
- Budget 8000 is about 10 s of game time and runs in under 20 s; 30000 is about 45 s. Keep it small: long runs can hit the 540 s limit and return nothing.
- Read the screenshots. Say in the reply what was checked and what was not (a probe is not a full play-through).
- A probe that teleports him proves the mechanic, not that the level is passable.

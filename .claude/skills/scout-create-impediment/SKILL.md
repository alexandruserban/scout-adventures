---
name: scout-create-impediment
description: Add, change or remove an impediment (hazard such as darkness, heat, quakes, underwater air) on a Pixel Scott level, or invent a new kind.
---

# Impediments

`"impediments": [{"kind": "darkness", "radius": 3.2, "untilQuest": true}]`. All kinds and settings: `KINDS` in `src/game/impediments.js`. The editor builds its panel from `KINDS`, so settings show up by themselves.

Rules:
- A level with any impediment loses its world's own hazard (wind, falling bombs). `calm` does only that.
- `untilQuest` works for kinds in `STOPPABLE`; `inArena` for `ARENA_KEEPABLE`. Others stop at the arena.
- Some kinds need marked pieces: `fake`, `glitch`, `shatter` ledges, `sticky` ground, `lamps` for darkness (in the dungeon they are its braziers, and replace the automatic ones).
- The user has found stacked or relentless hazards too much (dunes: heat only; no fireballs or asteroids one after another). One main hazard per level, with a gap to breathe.
- Changing gravity or speed changes what is jumpable: recheck the level's gaps, ledges and puzzles.

## A new kind
1. Add to `KINDS`: `label`, `settings: {name: [default, step, meaning]}`, `hint` (start-card warning).
2. Write `update_<kind>(entry, deltaSeconds, player, {inArena, active})`; one-time setup in `start`, undo it in `stop` and `dispose`. Never push him into a pit unfairly (see the quake knockback).
3. Add to `STOPPABLE` / `ARENA_KEEPABLE` if it applies. Meters and styles: `updateMeters`, `style.css`.
4. Warn him: a native line or the `hint`. Update `story-v4.md`.

Removing one: take it off the level, and also drop its mentions in natives' lines, hints and story text.

Test with `scout-test-level` (the effect on the ground, in the air, at a pit edge, after the quest, in the arena), then commit and push.

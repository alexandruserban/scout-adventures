# CLAUDE.md

## Folders

- This folder (`d:\projects\scout-adventures-repo`) is the git working copy: make every edit, test and commit here.
- `d:\projects\scout-adventures` is only a synced copy of the game files (`index.html`, `soundtrack.mp3`, `src`, `style.css`, `three.min.js`) for the Flutter app's `assets/game` junction. Never edit it or run git there; the sync step overwrites it and deletes anything else (including `.git`).
- To sync on request: copy those game files from this folder to `d:\projects\scout-adventures` (mirror `src`).

## Git

- Never create branches for commits. Everything is committed directly on `main`.
- After every change, commit it and push to `origin main` straight away, without asking first.

## Levels

- The player always starts a level at its beginning, right beside the dome's name sign (just right of its board, x about -3 to -4, clear of natives) (`playerStartX` / `playerStartY` in `src/campaign/campaignLevels.js`). The start gets moved while testing in the editor, so check every level's `playerStartX` before committing level changes; if one is far into the level, move it back to the beginning and say so.

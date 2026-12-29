---
name: scout-record-voice
description: Write or change spoken text in Pixel Scott (interlude dialog such as FAT-V and the Lab, level start and end pages, the game's ending) and record it with ElevenLabs voices. Use for any request about voices, narration, emotions in the speech, or changing interlude dialog.
---

# Spoken text and its recordings

| text | where it is | recording |
|---|---|---|
| interlude line | the level's `cutscene` in `src/campaign/campaignLevels.js`: `"Name (manner): words"`, `"[stage direction]"` | `src/levels/level-<N>/interlude-<NN>.mp3`, found by the exact words through `src/audio/interludeVoices.js` |
| level start / end page | `src/levels/level-<N>/start.md`, `end.md` (what the game shows), and the same words in the level's `storyStart` / `storyEnd` | `start.mp3`, `end.mp3` beside it, with word times in `src/audio/storyVoices.js` |
| final scene (Scott under the apple tree, `src/game/finalScene.js`) | the last level's end page text: that level has no end page of its own | the last level's `end.mp3` |
| the final scene's last lines (the red portal) | the last level's `finalLines`, written like a `cutscene` | like an interlude line: `src/levels/level-22/interlude-<NN>.mp3` |
| natives' sayings | no real words: eight whispering voices with two phrases each, in turn, `src/audio/nativeVoice.js` | `src/natives/whisper-<1-8><a/b>.mp3` |
| the Crystal Queen's kiss | `NativeVoice.kiss()`, played by `quests.js` when a `needsTrail` quest is done | `src/natives/kiss.mp3` (ElevenLabs sound effect) |
| battle cries | `src/audio/heroVoice.js` | `src/hero/attack-<N>.mp3` (1-5 recorded by the user; 6-12 ElevenLabs, one more per level from level 8) |

A changed interlude line goes silent (shown as text) until it is recorded again. A changed page is silent too, showing its new words, until it is recorded again. Pages are tied to the level's number: moving levels in the editor means renaming the folders too. `level-1/start.mp3` is the user's own recording: don't replace it unless asked.

## 1. The words
1. Check `git status` first (the user edits levels in the editor); change the text by a small exact replacement. For a page change both the `.md` and the level's text.
2. Read the whole scene again: each answer must still fit the line before it, also in the lines that didn't change.
3. **Show the user the whole scene or page with the new lines marked, and wait for their OK before recording.** Commit and push the text meanwhile, and put it in `story-v4.md` too.

## 2. The cast
- Scott: David - Deep, Mature, and Smooth, `asDeXBMC8hUkhqqL7agO` (the user's choice).
- FAT-V (written "Scary glowing eyes" in the script and over the bubble): Final Boss - Evil All Powerful Villain, `d3qrd1ge6zWDvUxIeXiH`, every line starting with `[deep metallic voice]`.
- Somebody new: pick from `creative_list_voices` (one-word searches such as "villain" work, long ones find nothing) and tell the user which.

## 3. The acting
Take the mood from the text itself. Scott is self-ironic: dry and deadpan on jokes, never whining or tearful over them, and serious when the text is (fear, home, the sword, being alone). FAT-V is grand and gets thrown off balance by Scott.
- Model `eleven_v4`. Tags in square brackets go before the words they colour: `[deadpan]`, `[self-mocking]`, `[wry]`, `[serious]`, `[in awe]`, `[sighs]`, `[gulps]`, `[pause]`. Follow the line's "(manner)". Change tag where the mood turns, two to five on a page.
- The words must stay exactly as written: clips are matched by them. Capitals and `...` for stress are fine.

## 4. Recording
1. `voices.py status` lists what has no voice (free). Get the tools with ToolSearch: `creative_generate_speech`, `creative_get_flow_run_status`, `account_get_usage`.
2. A character costs about half a credit, tags included. Check the credits left, and tell the user the cost of anything big.
3. One `creative_generate_speech` call per line or page, `generations_count` 1, in the flow "Pixel Scott - story voices" (`wpxxQMxANcYiiCEyf0Qe`). Never call again to retry: it charges again.
4. `creative_get_flow_run_status` with up to 20 session ids. Few run at once, so "pending" with a concurrency message just needs another look later. A long result is saved to a file by itself: give that file to `install`. A short one comes back as text: ask for it together with some earlier sessions of lines that haven't changed, or save the JSON to the scratchpad.

## 5. Putting them in (Git Bash)
    .claude/skills/scout-record-voice/setup.sh <scratchpad>/voicevenv          # once per session
    V="<scratchpad>/voicevenv/Scripts/python .claude/skills/scout-record-voice/voices.py"
    $V status
    $V install <result.json> ...
    $V check <clip.mp3>            # every word heard, with its time
    $V trim <clip.mp3> 12.7 13.6   # cut the end off in the pause between these times
    $V fade <clip.mp3> 4.2         # die away from here to the end (once: it adds up)

`install` touches every clip in the results, so leave out sessions whose takes weren't chosen (of two takes of the same words the newest wins). It evens out the loudness (Scott comes out far quieter than FAT-V) and prints `CHECK` where the voice differs from the text. Harmless: "20" for "twenty", "gray", stutters ("I—I'm"), laughs and groans. Not harmless: a sentence said again at the end (it has happened: `trim`), or words missing (record again). `trim` also drops a page's last sentence for free: change the texts first.

## Finish
- `$V status` shows nothing silent, and the editor's level panel says "🔊 n of n lines have a voice".
- Play what changed: "THE FACTION" / "THE LAB" in the test level picker (`Forest.Game.playTestInterlude(6)` / `(14)`; a tap on the title card starts the scene). `run.sh` of `scout-test-level` uses a fake clock, so audio needs a real-time run: serve the repo over http and start Chrome with `--headless=new --autoplay-policy=no-user-gesture-required`. Run one at a time: several at once make voices start seconds late.
- You can't hear the acting: say so, and ask the user to listen.
- Commit on `main` and push. The phone app gets it only with a sync and a new APK, when asked.

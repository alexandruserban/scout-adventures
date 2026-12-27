/**
 * The recorded lines of the interludes: gives each spoken line of a level's `cutscene` its clip,
 * src/levels/level-<N>/interlude-<NN>.mp3 (NN: its place among the spoken lines of that scene, from
 * 01, [stage directions] not counted), and writes src/audio/interludeVoices.js.
 *
 *     node tools/interludeVoice.js
 *
 * Run it again after recording lines. A line changed in the level editor loses its voice (the clip
 * is found by the words) until it is recorded again: replace its clip first, then run this.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(ROOT, file), 'utf8');

global.window = global;
global.Forest = {};
['src/campaign/campaignLevels.js', 'src/game/cutscene.js'].forEach(file => (0, eval)(read(file)));

const voices = {};
Forest.CampaignLevels.levels.forEach((level, index) => {
  const spoken = (level.cutscene || []).map(Forest.Cutscene.parseLine).filter(line => line && line.kind === 'say');
  spoken.forEach((line, place) => {
    const src = `src/levels/level-${index + 1}/interlude-${String(place + 1).padStart(2, '0')}.mp3`;
    if (fs.existsSync(path.join(ROOT, src))) voices[line.text] = src;
    else console.log(`no recording: ${src}  ${line.speaker}: ${line.text}`);
  });
});

fs.writeFileSync(path.join(ROOT, 'src/audio/interludeVoices.js'), `/**
 * The recorded lines of the interludes (see Forest.Cutscene): the words of a line, as shown, and the
 * clip that says them. Made by tools/interludeVoice.js: run it again after recording lines.
 */
(function (Forest) {
  Forest.InterludeVoices = ${JSON.stringify(voices, null, 2).replace(/\n/g, '\n  ')};
})(window.Forest);
`);
console.log(`${Object.keys(voices).length} recorded lines`);

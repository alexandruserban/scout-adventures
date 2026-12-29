// Prints the campaign's spoken texts as JSON: { pages: [{level, part, paragraphs}], lines: [{level, speaker, hero, manner, text}] }
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..', '..', '..');
global.window = global;
global.Forest = {};
['src/campaign/campaignLevels.js', 'src/game/cutscene.js'].forEach(file => (0, eval)(fs.readFileSync(path.join(ROOT, file), 'utf8')));
const pages = [];
const lines = [];
Forest.CampaignLevels.levels.forEach((level, index) => {
  [['start', level.storyStart], ['end', level.storyEnd]].forEach(([part, paragraphs]) => {
    if (Array.isArray(paragraphs) && paragraphs.some(text => String(text).trim())) pages.push({ level: index + 1, part, paragraphs });
  });
  [...(level.cutscene || []), ...(level.finalLines || [])].forEach(raw => {
    const line = Forest.Cutscene.parseLine(raw);
    if (!line || line.kind !== 'say') return;
    lines.push({ level: index + 1, speaker: line.speaker, hero: line.hero, manner: (raw.match(/^[^:(]*\(([^)]*)\)\s*:/) || [])[1] || '', text: line.text });
  });
});
console.log(JSON.stringify({ pages, lines }));

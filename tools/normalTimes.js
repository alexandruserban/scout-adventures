// Takes the normal times of the levels from an exported level report (STATS > LEVELS > EXPORT) of
// someone who played them comfortably, and writes them into src/campaign/normalTimes.js.
//   node tools/normalTimes.js <report.html> [level numbers, e.g. 1,2,5]
// Only cleared levels are taken (the newest go at each); levels not in the report keep their times.
const fs = require('fs');
const path = require('path');

const FILE = process.env.NORMAL_TIMES_FILE || path.join(__dirname, '..', 'src', 'campaign', 'normalTimes.js');
const [report, only] = process.argv.slice(2);
if (!report) {
  console.error('Usage: node tools/normalTimes.js <report.html> [level numbers, e.g. 1,2,5]');
  process.exit(1);
}
const wanted = only ? new Set(only.split(',').map(Number)) : null;

const data = fs.readFileSync(report, 'utf8').match(/<script type="application\/json" id="data">(.*?)<\/script>/s);
if (!data) {
  console.error('No level report data in that file.');
  process.exit(1);
}
const source = fs.readFileSync(FILE, 'utf8');
const holder = {};
new Function('window', source)({ Forest: holder });
const times = holder.NormalTimes;

// (The report has the newest adventure first, so it's written last)
JSON.parse(data[1]).reverse().forEach(adventure => Object.values(adventure.levels).forEach(level => {
  if (!level.isCleared || !level.sectionSeconds || (wanted && !wanted.has(level.number))) return;
  const goes = level.sectionGoes || [];
  times[level.name] = level.sectionSeconds.map((seconds, section) => Math.round((seconds / Math.max(1, goes[section] || 1)) * 10) / 10);
  console.log(`${level.number}. ${level.name}: ${level.sectionSeconds.length} spots`);
}));

const lines = Object.entries(times).map(([name, spots]) => `    ${JSON.stringify(name)}: ${JSON.stringify(spots)}`);
fs.writeFileSync(FILE, source.replace(/Forest\.NormalTimes = \{[\s\S]*?\};/, () => `Forest.NormalTimes = {${lines.length ? `\n${lines.join(',\n')}\n  ` : ''}};`));

/**
 * The level report (📈 LEVELS on the stats page): how hard each level of an adventure was, green to
 * red, from Forest.PlayLog. EXPORT makes one HTML file of it (charts, a table and the raw data),
 * shared through the phone's share sheet in the app or downloaded in a browser.
 */
(function (Forest) {
  const { PlayLog } = Forest;

  /** A level's struggle: a point for every heart lost, and this many more for every defeat. */
  const DEFEAT_POINTS = 5;
  const GRADES = [
    { id: 'EASY', from: 0, color: '#22c55e', mark: '✓' },
    { id: 'MEDIUM', from: 6, color: '#e07b1a', mark: '!' },
    { id: 'HARD', from: 18, color: '#d32f45', mark: '!!' }
  ];
  const TIME_COLOR = '#5b9bd5';
  const INK = '#e2e8f0';
  const MUTED = '#94a3b8';
  const SURFACE = '#14211e';

  const SLOT = 34;
  const BAR = 20;
  const PLOT = { left: 34, right: 96, top: 20, height: 130, quest: 34 };

  const overlay = document.getElementById('report-overlay');
  const content = document.getElementById('report-content');
  const picker = document.getElementById('report-adventure');
  const exportButton = document.getElementById('btn-report-export');
  const closeButton = document.getElementById('btn-report-close');

  /** Which adventure (0 = newest) and which level number is shown. */
  let adventureIndex = 0;
  let selectedNumber = null;

  const escape = text => String(text).replace(/[&<>"']/g, letter => `&#${letter.charCodeAt(0)};`);
  const sum = values => values.reduce((total, value) => total + value, 0);
  const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

  function formatTime(seconds) {
    const total = Math.round(seconds);
    return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
  }

  /** A logged level with what the report works out from it. */
  function describe(record) {
    const hearts = sum(Object.values(record.heartsLost));
    const struggle = hearts + DEFEAT_POINTS * record.defeats.length;
    const questState = !record.quest ? 'none' : record.isQuestDone ? 'done' : record.isCleared ? 'missed' : 'open';
    const progress = record.questProgress ? ` (${record.questProgress})` : '';
    return {
      ...record,
      hearts,
      struggle,
      grade: GRADES.filter(grade => struggle >= grade.from).pop(),
      seconds: record.levelSeconds + record.bossSeconds,
      bossDefeats: record.defeats.filter(defeat => defeat.at === 'boss').length,
      causes: Object.entries(record.heartsLost).sort((a, b) => b[1] - a[1]),
      questState,
      questMark: { none: '–', done: '★', missed: '✗', open: '…' }[questState],
      questText: { none: 'No quest', done: 'Completed', missed: `Not completed${progress}`, open: `Level not finished yet${progress}` }[questState]
    };
  }

  const levelsOf = adventure => Object.values(adventure.levels).sort((a, b) => a.number - b.number).map(describe);

  const defeatSpots = level => level.defeats.map(({ at, cause }) => `${at === 'boss' ? 'boss fight' : `${at}% of the way`} (${cause})`).join(', ');

  function adventureName({ startedAt, difficulty }) {
    const date = new Date(startedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    return `${date} · ${difficulty}`;
  }

  // ------------------------------------------
  // Charts (SVG text, the same in the game and in the exported file)
  // ------------------------------------------
  /** A bar standing on the baseline, its top corners rounded. */
  function barPath(x, y, width, height) {
    const r = Math.min(4, height, width / 2);
    return `M${x} ${y + height}V${y + r}Q${x} ${y} ${x + r} ${y}H${x + width - r}Q${x + width} ${y} ${x + width} ${y + r}V${y + height}Z`;
  }

  /**
   * One bar per level.
   * @param {object[]} levels from levelsOf
   * @param {object} chart { label, value(level), color(level), top (axis end), ticks, format, limits, showQuests, tip(level) }
   */
  function columnChart(levels, { label, value, color, top, ticks, format = String, limits = [], showQuests = false, cap = () => '', tip }, selected) {
    const width = PLOT.left + Math.max(levels.length, 16) * SLOT + PLOT.right;
    const base = PLOT.top + PLOT.height;
    const height = base + 18 + (showQuests ? PLOT.quest - 12 : 4);
    const yOf = amount => base - (amount / top) * PLOT.height;
    const right = width - PLOT.right;
    const text = (x, y, words, { anchor = 'middle', ink = MUTED, size = 8 } = {}) => `<text x="${x}" y="${y}" text-anchor="${anchor}" fill="${ink}" font-size="${size}" stroke="${SURFACE}" stroke-width="3" stroke-linejoin="round" paint-order="stroke">${escape(words)}</text>`;
    const parts = ticks.map(tick => `<path d="M${PLOT.left} ${yOf(tick)}H${right}" stroke="${tick ? '#24362f' : '#4b6358'}"/>${text(PLOT.left - 5, yOf(tick) + 3, format(tick), { anchor: 'end' })}`);
    limits.forEach(limit => {
      parts.push(`<path d="M${PLOT.left} ${yOf(limit.at)}H${right}" stroke="#cbd5e1" stroke-width="1.5" stroke-dasharray="6 4"/>${text(right + 5, yOf(limit.at) + 3, limit.name, { anchor: 'start', ink: INK })}`);
    });
    levels.forEach((level, index) => {
      const x = PLOT.left + index * SLOT;
      const amount = value(level);
      const barHeight = amount > 0 ? Math.max(2, base - yOf(amount)) : 0;
      const isSelected = level.number === selected;
      parts.push(`<g class="report-column" data-level="${level.number}"><title>${escape(tip(level))}</title>`
        + `<rect x="${x}" y="${PLOT.top - 14}" width="${SLOT}" height="${height - PLOT.top + 14}" fill="${isSelected ? '#ffffff' : 'transparent'}" fill-opacity="${isSelected ? 0.08 : 0}"/>`
        + (barHeight ? `<path d="${barPath(x + (SLOT - BAR) / 2, base - barHeight, BAR, barHeight)}" fill="${color(level)}"/>` : '')
        + text(x + SLOT / 2, base - barHeight - 4, cap(level), { ink: INK })
        + text(x + SLOT / 2, base + 13, level.number, { ink: INK })
        + (showQuests ? text(x + SLOT / 2, base + 30, level.questMark, { ink: INK, size: 11 }) : '')
        + '</g>');
    });
    parts.push(text(right + 5, base + 13, 'LEVEL', { anchor: 'start' }));
    if (showQuests) parts.push(text(right + 5, base + 30, 'QUEST', { anchor: 'start' }));
    return `<svg class="report-chart" viewBox="0 0 ${width} ${height}" style="max-width:${Math.round(width * 1.5)}px" role="img" aria-label="${escape(label)}">${parts.join('')}</svg>`;
  }

  /** Round axis steps up to at least `highest`: { top, ticks }. */
  function axis(highest, steps) {
    const step = steps.find(size => highest / size <= 4) || Math.ceil(highest / 4 / steps[steps.length - 1]) * steps[steps.length - 1];
    const count = Math.max(1, Math.ceil(highest / step));
    return { top: count * step, ticks: Array.from({ length: count + 1 }, (_, i) => i * step) };
  }

  function struggleChart(levels, selected) {
    return columnChart(levels, {
      label: 'How hard each level was',
      value: level => level.struggle,
      color: level => level.grade.color,
      cap: level => level.grade.mark,
      ...axis(Math.max(24, ...levels.map(level => level.struggle)), [6, 10, 20, 50, 100]),
      limits: GRADES.slice(1).map(grade => ({ at: grade.from, name: `${grade.id} ${grade.from}+` })),
      showQuests: true,
      tip: level => `Level ${level.number}, ${level.name}: ${level.grade.id}, ${plural(level.struggle, 'struggle point')} (${plural(level.defeats.length, 'defeat')}, ${plural(level.hearts, 'heart')} lost). Quest: ${level.questText}`
    }, selected);
  }

  function timeChart(levels) {
    return columnChart(levels, {
      label: 'Minutes played in each level',
      value: level => level.seconds / 60,
      color: () => TIME_COLOR,
      ...axis(Math.max(2, ...levels.map(level => level.seconds / 60)), [1, 2, 5, 10, 15, 30, 60]),
      tip: level => `Level ${level.number}, ${level.name}: ${formatTime(level.seconds)} (boss ${formatTime(level.bossSeconds)})`
    });
  }

  const legend = () => `<div class="report-legend">${GRADES.map(grade => `<span><i style="background:${grade.color}"></i>${grade.mark} ${grade.id}</span>`).join('')}<span>★ QUEST DONE</span><span>✗ NOT DONE</span><span>… NOT FINISHED</span></div>`;

  // ------------------------------------------
  // The page in the game
  // ------------------------------------------
  function detail(level) {
    const rows = [
      ['TIME', `${formatTime(level.levelSeconds)} + BOSS ${formatTime(level.bossSeconds)}`],
      ['TRIES', level.tries],
      ['DEFEATS', level.defeats.length ? `${level.defeats.length} (${level.bossDefeats} BY THE BOSS)` : 'NONE'],
      ['HEARTS LOST', level.hearts],
      ['QUEST', level.questText.toUpperCase()],
      ['LEVEL', level.isCleared ? 'CLEARED' : 'NOT CLEARED YET']
    ];
    if (level.isCleared) rows.push(['COINS', `${level.coins}/${level.coinsTotal}`], ['MONSTERS', `${level.monsters}/${level.monstersTotal}`]);
    const lines = [];
    if (level.causes.length) lines.push(['HURT BY', level.causes.slice(0, 5).map(([cause, hearts]) => `${cause} ${hearts}`).join(', ')]);
    if (level.defeats.length) lines.push(['FELL AT', defeatSpots(level)]);
    return `<div class="report-level"><i style="background:${level.grade.color}"></i>${level.number}. ${escape(level.name)}: ${level.grade.id}</div>`
      + `<div class="stats-list">${rows.map(([name, value]) => `<div class="stats-row"><span class="stats-label">${name}</span><span class="stats-value">${escape(value)}</span></div>`).join('')}</div>`
      + lines.map(([name, value]) => `<div class="report-line"><b>${name}:</b> ${escape(value)}</div>`).join('');
  }

  function render() {
    const { adventures } = PlayLog;
    exportButton.style.display = adventures.length ? '' : 'none';
    picker.style.display = adventures.length > 1 ? '' : 'none';
    if (!adventures.length) {
      content.innerHTML = '<div class="report-line">Nothing to report yet. Play a level of the adventure first!</div>';
      return;
    }
    picker.replaceChildren(...adventures.map((adventure, index) => new Option(adventureName(adventure), index, false, index === adventureIndex)));
    const levels = levelsOf(adventures[adventureIndex]);
    // The hardest level is opened first
    const selected = levels.find(level => level.number === selectedNumber) || levels.reduce((hardest, level) => (level.struggle > hardest.struggle ? level : hardest));
    content.innerHTML = `<div class="report-line">Struggle points: 1 for every heart lost, ${DEFEAT_POINTS} for every defeat. Tap a level for more.</div>`
      + legend() + struggleChart(levels, selected.number) + detail(selected);
  }

  // ------------------------------------------
  // The exported file
  // ------------------------------------------
  function table(levels) {
    const columns = [
      ['Level', level => `${level.number}. ${level.name}`],
      ['Difficulty', level => `<i style="background:${level.grade.color}"></i>${level.grade.mark} ${level.grade.id}`],
      ['Struggle', level => level.struggle],
      ['Cleared', level => (level.isCleared ? 'Yes' : 'Not yet')],
      ['Quest', level => (level.quest ? `${level.questMark} ${level.quest}: ${level.questText}` : level.questText)],
      ['Time', level => formatTime(level.levelSeconds)],
      ['Boss time', level => formatTime(level.bossSeconds)],
      ['Tries', level => level.tries],
      ['Defeats', level => level.defeats.length],
      ['By the boss', level => level.bossDefeats],
      ['Hearts lost', level => level.hearts],
      ['Hurt by', level => level.causes.map(([cause, hearts]) => `${cause} ${hearts}`).join(', ')],
      ['Fell at', defeatSpots],
      ['Coins', level => (level.isCleared ? `${level.coins}/${level.coinsTotal}` : '')],
      ['Monsters', level => (level.isCleared ? `${level.monsters}/${level.monstersTotal}` : '')]
    ];
    const cell = ([name, value], level) => (name === 'Difficulty' ? value(level) : escape(value(level)));
    return `<div class="scroll"><table><thead><tr>${columns.map(([name]) => `<th>${name}</th>`).join('')}</tr></thead><tbody>`
      + levels.map(level => `<tr>${columns.map(column => `<td>${cell(column, level)}</td>`).join('')}</tr>`).join('') + '</tbody></table></div>';
  }

  function exportedAdventure(adventure) {
    const levels = levelsOf(adventure);
    const quests = levels.filter(level => level.quest);
    const facts = [
      ['Levels cleared', levels.filter(level => level.isCleared).length],
      ['Quests done', `${quests.filter(level => level.isQuestDone).length} of ${quests.length}`],
      ['Defeats', sum(levels.map(level => level.defeats.length))],
      ['Hearts lost', sum(levels.map(level => level.hearts))],
      ['Time played', formatTime(sum(levels.map(level => level.seconds)))]
    ];
    return `<section><h2>Adventure of ${escape(adventureName(adventure))}</h2>`
      + `<div class="facts">${facts.map(([name, value]) => `<div>${name}<b>${value}</b></div>`).join('')}</div>`
      + `<h3>How hard each level was</h3><p>Struggle points: 1 for every heart lost and ${DEFEAT_POINTS} for every defeat. ${GRADES[1].from} or more is medium, ${GRADES[2].from} or more is hard.</p>`
      + `${legend()}${struggleChart(levels)}<h3>Minutes played in each level</h3>${timeChart(levels)}<h3>Every level</h3>${table(levels)}</section>`;
  }

  function reportFile() {
    const { adventures } = PlayLog;
    const style = `body{margin:0;padding:24px;background:${SURFACE};color:${INK};font:15px/1.5 system-ui,sans-serif}h1{font-size:24px}h2{font-size:19px;margin-top:40px}h3{font-size:16px;margin:28px 0 4px}p{margin:0 0 10px;color:${MUTED}}`
      + '.facts{display:flex;flex-wrap:wrap;gap:12px}.facts div{padding:10px 14px;background:#1b2c27;border-radius:6px;font-size:13px}.facts b{display:block;font-size:22px}'
      + '.report-chart{display:block;width:100%;font-family:system-ui,sans-serif}.report-legend{display:flex;flex-wrap:wrap;gap:6px 18px;font-size:12px}i{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:6px}'
      + '.scroll{overflow-x:auto}table{border-collapse:collapse;font-size:13px}th,td{padding:7px 10px;text-align:left;vertical-align:top;border-bottom:1px solid #2b413a;font-variant-numeric:tabular-nums}th{white-space:nowrap}td:nth-child(-n+2){white-space:nowrap}td:nth-child(5),td:nth-child(12),td:nth-child(13){min-width:200px}';
    return '<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Pixel Scott level report</title>'
      + `<style>${style}</style></head><body><h1>Pixel Scott: Worlds, level report</h1>${adventures.map(exportedAdventure).join('')}`
      + `<script type="application/json" id="data">${JSON.stringify(adventures).replace(/</g, '\\u003c')}</script></body></html>`;
  }

  function exportReport() {
    PlayLog.save();
    const now = new Date();
    const two = number => String(number).padStart(2, '0');
    const name = `pixel-scott-report-${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}.html`;
    const text = reportFile();
    // The phone app opens Android's share sheet
    if (window.ForestShare && typeof window.ForestShare.postMessage === 'function') {
      window.ForestShare.postMessage(JSON.stringify({ name, text }));
      return;
    }
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([text], { type: 'text/html' }));
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  }

  // ------------------------------------------
  const isOpen = () => overlay.style.display === 'flex';

  function open() {
    PlayLog.save();
    adventureIndex = 0;
    selectedNumber = null;
    render();
    overlay.style.display = 'flex';
    closeButton.focus({ preventScroll: true });
  }

  function close() {
    overlay.style.display = 'none';
  }

  // (Over the stats page, which keeps the game paused)
  document.getElementById('btn-stats-report').addEventListener('click', open);
  closeButton.addEventListener('click', close);
  exportButton.addEventListener('click', exportReport);
  picker.addEventListener('change', () => {
    adventureIndex = Number(picker.value);
    selectedNumber = null;
    render();
  });
  content.addEventListener('click', event => {
    const column = event.target.closest('.report-column');
    if (!column) return;
    selectedNumber = Number(column.dataset.level);
    render();
  });
  overlay.addEventListener('click', event => {
    if (event.target === overlay) close();
  });
  // Esc closes only this page, not the stats page under it
  window.addEventListener('keydown', event => {
    if (event.code !== 'Escape' || !isOpen()) return;
    event.stopImmediatePropagation();
    close();
  }, true);

  Forest.PlayReport = { open, close, reportFile };
})(window.Forest);

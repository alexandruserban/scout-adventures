/**
 * The level report (📈 LEVELS on the stats page): how hard each level was, green to
 * red (and purple beyond), from Forest.PlayLog: the average of its plays, of those that reached the boss. EXPORT makes one HTML file of it (charts, a table and the raw data),
 * shared through the phone's share sheet in the app or downloaded in a browser.
 */
(function (Forest) {
  const { PlayLog, Difficulty } = Forest;

  /**
   * The scale for a whole level's struggle points and for a single spot's points.
   * A level: a point each time he lost his full health's worth of hearts (as many as the difficulty
   * starts with), one for every defeat, and LEFT_LEVEL_POINTS for every monster left behind. Tuned to a
   * playtest: the Whispering Forest with 17 hearts lost, one defeat and 4 monsters left felt easy (4.2).
   * A spot (one bar of the way, see SPOT_SECTIONS): the SPOT_POINTS below.
   */
  const GRADES = [
    { id: 'EASY', from: 0, color: '#22c55e', mark: '✓' },
    { id: 'MEDIUM', from: 5, color: '#e07b1a', mark: '!' },
    { id: 'HARD', from: 8, color: '#d32f45', mark: '!!' },
    { id: 'VERY HARD', from: 13, color: '#b455e0', mark: '!!!' }
  ];
  const LEFT_LEVEL_POINTS = 0.1;
  /** `second`: only those beyond what the spot normally takes, so ferries and signs don't count (see Forest.NormalTimes). */
  const SPOT_POINTS = { defeat: 5, second: 0.5, monster: 0.5 };
  /** Losing as many hearts as he started with, in a spot: so a heart is 2 points on NORMAL (6 hearts) and 4 on HARD (3). */
  const SPOT_FULL_HEALTH_POINTS = 12;
  /** The log's sections (3 steps) joined into one spot of the report; the log itself stays finer, so this can change. */
  const SPOT_SECTIONS = 2;
  const SPOT_STEPS = SPOT_SECTIONS * PlayLog.SECTION_STEPS;
  /** Normal seconds in a section of a level without normal times of its own (walking straight through takes under one). */
  const DEFAULT_NORMAL_SECONDS = 2;
  /** And for every further storey he climbed to there: up, a wait for a lift or a moving ledge, and down again. */
  const STOREY_SECONDS = 5;
  /** A coin hangs at least this far above the ledge it belongs to. */
  const COIN_ABOVE_LEDGE = 0.6;
  const gradeOf = points => GRADES.filter(grade => points >= grade.from).pop();
  const TIME_COLOR = '#5b9bd5';
  const INK = '#e2e8f0';
  const MUTED = '#94a3b8';
  const SURFACE = '#14211e';

  const SLOT = 34;
  const BAR = 20;
  const PLOT = { left: 34, right: 116, top: 20, height: 130, quest: 34 };

  const overlay = document.getElementById('report-overlay');
  const content = document.getElementById('report-content');
  const picker = document.getElementById('report-adventure');
  const exportButton = document.getElementById('btn-report-export');
  const closeButton = document.getElementById('btn-report-close');

  /** Which of the views (0 = all plays) and which level number is shown. */
  let viewIndex = 0;
  let selectedNumber = null;
  /** Which part of that level is described under its graph (null: the hardest). */
  let selectedSection = null;

  const escape = text => String(text).replace(/[&<>"']/g, letter => `&#${letter.charCodeAt(0)};`);
  const sum = values => values.reduce((total, value) => total + value, 0);
  const mean = values => (values.length ? sum(values) / values.length : 0);
  /** Averages over several plays have a decimal. */
  const round = value => Math.round(value * 10) / 10;
  const plural = (count, word) => `${round(count)} ${word}${round(count) === 1 ? '' : 's'}`;

  function formatTime(seconds) {
    const total = Math.round(seconds);
    return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
  }

  /** (Test levels start with more hearts than the adventure) */
  const startHeartsOf = adventure => adventure.startHearts || (Difficulty.LEVELS[adventure.difficulty] || Difficulty.LEVELS.NORMAL).startHearts;

  /**
   * How many storeys he climbed in each section, for a level logged before that was counted: those up to
   * the highest coin there, by the share of the level's coins he took (none if he didn't clear it: unknown).
   */
  function estimateStoreys({ name, startX, sectionSeconds, isCleared, coins, coinsTotal }) {
    const storeys = sectionSeconds.map(() => 0);
    const world = (Forest.Levels.themes.find(theme => theme.name === name) || {}).id;
    const layout = Forest.CampaignLevels.levels.find(level => level.world === world);
    if (!isCleared || !coinsTotal || !layout) return storeys;
    const size = PlayLog.SECTION_STEPS * Forest.Player.STEP_LENGTH;
    (layout.coins || []).forEach(({ x, y }) => {
      const section = Math.floor((x - startX) / size);
      if (section in storeys) storeys[section] = Math.max(storeys[section], Math.floor((y - COIN_ABOVE_LEDGE) / size));
    });
    return storeys.map(count => count * Math.min(1, coins / coinsTotal));
  }

  /** The logged sections of the way joined into the report's spots (nothing for a level logged without them). */
  function joinSections(record) {
    const { sectionSeconds, sectionHearts, sectionMonsters, sectionGoes } = record;
    if (!sectionSeconds) return {};
    const join = values => Array.from({ length: Math.ceil(values.length / SPOT_SECTIONS) }, (_, spot) => sum(values.slice(spot * SPOT_SECTIONS, (spot + 1) * SPOT_SECTIONS)));
    const spotOf = section => (Number.isFinite(section) ? Math.floor(section / SPOT_SECTIONS) : section);
    const times = Forest.NormalTimes && Forest.NormalTimes[record.name];
    const isKnown = times && times.length === sectionSeconds.length;
    const storeys = record.sectionStoreys || estimateStoreys(record);
    // What the sections he was in normally take, for as many goes as he came through them, and the climbing
    // (normal times of the level's own have the climbing in them)
    const normal = sectionSeconds.map((seconds, section) => {
      if (!seconds) return 0;
      const goes = sectionGoes ? Math.max(1, sectionGoes[section]) : 1;
      return isKnown ? Math.max(1, times[section]) * goes : DEFAULT_NORMAL_SECONDS * goes + storeys[section] * STOREY_SECONDS;
    });
    return {
      sectionSeconds: join(sectionSeconds),
      sectionHearts: join(sectionHearts),
      sectionNormal: join(normal),
      ...(sectionMonsters ? { sectionMonsters: join(sectionMonsters) } : {}),
      checkpointSection: spotOf(record.checkpointSection),
      defeats: record.defeats.map(defeat => ({ ...defeat, section: spotOf(defeat.section) }))
    };
  }

  /** A logged level with what the report works out from it. */
  function describe(record, startHearts) {
    const hearts = sum(Object.values(record.heartsLost));
    // (Levels logged before the monsters' places were only have their number, once cleared)
    const left = record.sectionMonsters ? sum(record.sectionMonsters) : record.isCleared ? Math.max(0, record.monstersTotal - record.monsters) : 0;
    const struggle = Math.round((hearts / startHearts + record.defeats.length + left * LEFT_LEVEL_POINTS) * 10) / 10;
    const questState = !record.quest ? 'none' : record.isQuestDone ? 'done' : record.isCleared ? 'missed' : 'open';
    const progress = record.questProgress ? ` (${record.questProgress})` : '';
    return {
      ...record,
      ...joinSections(record),
      startHearts,
      hearts,
      left,
      struggle,
      grade: gradeOf(struggle),
      seconds: record.levelSeconds + record.bossSeconds,
      defeatCount: record.defeats.length,
      bossDefeats: record.defeats.filter(defeat => defeat.at === 'boss').length,
      causes: Object.entries(record.heartsLost).sort((a, b) => b[1] - a[1]),
      questState,
      questMark: { none: '–', done: '★', missed: '✗', open: '…' }[questState],
      questText: { none: 'No quest', done: 'Completed', missed: `Not completed${progress}`, open: `Level not finished yet${progress}` }[questState]
    };
  }

  // ------------------------------------------
  // All plays of a level together, whenever they were: the averages of a play
  // ------------------------------------------
  /** Only a play that got to the boss says how hard the level was. */
  const reachedBoss = record => record.isCleared || record.bossSeconds > 0 || record.defeats.some(defeat => defeat.at === 'boss');

  /** The logged adventures and test levels a view is about, newest first. */
  const entriesOf = ({ difficulty, isTest }) => [...PlayLog.adventures, ...PlayLog.pastPlays]
    .filter(entry => entry.difficulty === difficulty && (entry.isTest || !isTest));

  /** Every play in a view that counts, newest first (see describe). */
  const playsIn = view => entriesOf(view)
    .flatMap(entry => Object.values(entry.levels).filter(reachedBoss).map(record => describe(record, startHeartsOf(entry))));

  function levelsOf(view) {
    const byName = new Map();
    playsIn(view).forEach(play => byName.set(play.name, [...(byName.get(play.name) || []), play]));
    return [...byName.values()].map(combine).sort((a, b) => a.number - b.number);
  }

  /** @param {object[]} plays of one level (see describe), newest first */
  function combine(plays) {
    const [newest] = plays;
    const average = key => mean(plays.map(play => play[key]));
    const cleared = plays.filter(play => play.isCleared);
    const averageCleared = key => round(mean(cleared.map(play => play[key])));
    const struggle = round(average('struggle'));
    const questsDone = cleared.filter(play => play.isQuestDone).length;
    const heartsLost = {};
    plays.forEach(play => play.causes.forEach(([cause, hearts]) => {
      heartsLost[cause] = (heartsLost[cause] || 0) + hearts / plays.length;
    }));
    const all = {
      ...newest,
      plays: plays.length,
      clearedPlays: cleared.length,
      isCleared: cleared.length > 0,
      struggle,
      grade: gradeOf(struggle),
      hearts: round(average('hearts')),
      left: round(average('left')),
      tries: round(average('tries')),
      defeatCount: round(average('defeatCount')),
      bossDefeats: round(average('bossDefeats')),
      defeats: plays.flatMap(play => play.defeats),
      seconds: average('seconds'),
      levelSeconds: average('levelSeconds'),
      bossSeconds: average('bossSeconds'),
      causes: Object.entries(heartsLost).sort((a, b) => b[1] - a[1]),
      coins: averageCleared('coins'),
      monsters: averageCleared('monsters')
    };
    if (newest.quest && cleared.length) {
      const isMostlyDone = questsDone >= cleared.length / 2;
      Object.assign(all, { isQuestDone: isMostlyDone, questState: isMostlyDone ? 'done' : 'missed', questMark: isMostlyDone ? '★' : '✗', questText: `Completed in ${questsDone} of ${cleared.length}` });
    }
    // Each spot: the average of the plays that got there (as long as the level had the same length)
    const walked = plays.filter(hasSections);
    if (walked.length) {
      const count = walked[0].sectionSeconds.length;
      const same = walked.filter(play => play.sectionSeconds.length === count);
      const spots = Array.from({ length: count }, (_, section) => same.filter(play => play.sectionSeconds[section] > 0));
      const perSpot = value => spots.map((there, section) => mean(there.map(play => value(play, section))));
      Object.assign(all, {
        sectionSeconds: perSpot((play, section) => play.sectionSeconds[section]),
        sectionHearts: perSpot((play, section) => play.sectionHearts[section]),
        sectionMonsters: perSpot(monstersIn),
        sectionFalls: perSpot(fallsIn),
        sectionExtra: perSpot(extraSeconds),
        sectionPoints: perSpot(spotPoints),
        checkpointSection: walked[0].checkpointSection
      });
    }
    return all;
  }

  /** What the report shows: all plays at each difficulty (the one played last first), then only the test levels' plays. */
  function views() {
    const difficulties = [...new Set([...PlayLog.adventures, ...PlayLog.pastPlays].map(entry => entry.difficulty))];
    return [false, true].flatMap(isTest => difficulties.map(difficulty => ({ difficulty, isTest })))
      .filter(view => playsIn(view).length)
      .map(view => (view.isTest ? { ...view, startHearts: entriesOf(view)[0].startHearts } : view));
  }

  function defeatSpots(level) {
    const spots = new Map();
    level.defeats.forEach(({ at, cause }) => {
      const spot = `${at === 'boss' ? 'boss fight' : `${at}% of the way`} (${cause})`;
      spots.set(spot, (spots.get(spot) || 0) + 1);
    });
    return [...spots].sort((a, b) => b[1] - a[1]).map(([spot, times]) => (times > 1 ? `${spot} x${times}` : spot)).join(', ');
  }

  const viewName = ({ difficulty, isTest }) => `${isTest ? 'ALL TEST PLAYS' : 'ALL PLAYS'} · ${difficulty}`;

  // ------------------------------------------
  // Charts (SVG text, the same in the game and in the exported file)
  // ------------------------------------------
  /** A bar standing on the baseline, its top corners rounded. */
  function barPath(x, y, width, height, radius = 4) {
    const r = Math.min(radius, height, width / 2);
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
    limits.filter(limit => limit.at <= top).filter(isRoomy(yOf)).forEach(limit => {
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

  const limitsOf = () => GRADES.slice(1).map(grade => ({ at: grade.from, name: `${grade.id} ${grade.from}+` }));

  /** On a tall scale the limits crowd together: one whose name would run into the next one's is left out. */
  const isRoomy = yOf => (limit, index, all) => index === all.length - 1 || yOf(limit.at) - yOf(all[index + 1].at) >= 9;

  function struggleChart(levels, selected) {
    return columnChart(levels, {
      label: 'How hard each level was',
      value: level => level.struggle,
      color: level => level.grade.color,
      cap: level => level.grade.mark,
      ...axis(Math.max(15, ...levels.map(level => level.struggle)), [5, 10, 20, 50, 100]),
      limits: limitsOf(),
      showQuests: true,
      tip: level => `Level ${level.number}, ${level.name}: ${level.grade.id}, struggle ${level.struggle} (${plural(level.defeatCount, 'defeat')}, ${plural(level.hearts, 'heart')} lost, ${plural(level.left, 'monster')} left behind). Quest: ${level.questText}`
    }, selected);
  }

  // ------------------------------------------
  // One level from its start to the boss, every few steps of the way: how hard it was, and the time spent
  // ------------------------------------------
  const WAY = { left: 34, right: 110, top: 14, height: 110, slot: 12, bar: 10 };

  const hasSections = level => Boolean(level.sectionSeconds && level.sectionSeconds.some(seconds => seconds > 0));
  const fallsIn = (level, section) => level.sectionFalls ? level.sectionFalls[section] : level.defeats.filter(defeat => defeat.section === section).length;
  const monstersIn = (level, section) => (level.sectionMonsters ? level.sectionMonsters[section] : 0);
  /** Seconds beyond what the spot normally takes. */
  const extraSeconds = (level, section) => (level.sectionExtra ? level.sectionExtra[section] : Math.max(0, level.sectionSeconds[section] - level.sectionNormal[section]));
  const spotPoints = (level, section) => level.sectionPoints ? level.sectionPoints[section] : fallsIn(level, section) * SPOT_POINTS.defeat + (level.sectionHearts[section] / level.startHearts) * SPOT_FULL_HEALTH_POINTS
    + extraSeconds(level, section) * SPOT_POINTS.second + monstersIn(level, section) * SPOT_POINTS.monster;
  const allSpotPoints = level => level.sectionSeconds.map((_, section) => spotPoints(level, section));
  const hardestSection = level => allSpotPoints(level).reduce((best, points, section, all) => (points > all[best] ? section : best), 0);

  function describeSection(level, section) {
    const from = section * SPOT_STEPS;
    const points = spotPoints(level, section);
    const extra = extraSeconds(level, section);
    const parts = [`${level.sectionSeconds[section].toFixed(1)} seconds${extra >= 0.05 ? `, ${extra.toFixed(1)} beyond normal` : ''}`];
    if (round(level.sectionHearts[section])) parts.push(`${plural(level.sectionHearts[section], 'heart')} lost`);
    if (round(fallsIn(level, section))) parts.push(plural(fallsIn(level, section), 'defeat'));
    if (round(monstersIn(level, section))) parts.push(`${plural(monstersIn(level, section), 'monster')} left behind`);
    return `Steps ${from} to ${from + SPOT_STEPS}: ${gradeOf(points).id}, ${points.toFixed(1)} points (${parts.join(', ')})`;
  }

  /** @param {boolean} [onlyTime] just the seconds spent, instead of how hard it was */
  function wayChart(level, selected = null, onlyTime = false) {
    const { sectionSeconds } = level;
    const base = WAY.top + WAY.height;
    const right = WAY.left + sectionSeconds.length * WAY.slot;
    const width = right + WAY.right;
    const { top, ticks } = onlyTime ? axis(Math.max(4, ...sectionSeconds), [1, 2, 5, 10, 15, 30, 60, 120])
      : axis(Math.max(15, ...allSpotPoints(level)), [5, 10, 20, 50, 100]);
    const yOf = seconds => base - (seconds / top) * WAY.height;
    const middle = section => WAY.left + (section + 0.5) * WAY.slot;
    const text = (x, y, words, anchor = 'middle', ink = MUTED) => `<text x="${x}" y="${y}" text-anchor="${anchor}" fill="${ink}" font-size="8" stroke="${SURFACE}" stroke-width="3" stroke-linejoin="round" paint-order="stroke">${escape(words)}</text>`;
    const parts = ticks.map(tick => `<path d="M${WAY.left} ${yOf(tick)}H${right}" stroke="${tick ? '#24362f' : '#4b6358'}"/>${text(WAY.left - 5, yOf(tick) + 3, onlyTime ? `${tick}s` : tick, 'end')}`);
    (onlyTime ? [] : limitsOf()).filter(isRoomy(yOf)).forEach(limit => {
      parts.push(`<path d="M${WAY.left} ${yOf(limit.at)}H${right}" stroke="#cbd5e1" stroke-width="1.5" stroke-dasharray="6 4"/>${text(right + 5, yOf(limit.at) + 3, limit.name, 'start', INK)}`);
    });
    if (level.checkpointSection !== null && level.checkpointSection !== undefined) {
      const x = middle(level.checkpointSection);
      parts.push(`<path d="M${x} ${WAY.top - 2}V${base}" stroke="${MUTED}"/>${text(x, WAY.top - 5, 'CHECKPOINT')}`);
    }
    sectionSeconds.forEach((seconds, section) => {
      const x = WAY.left + section * WAY.slot;
      const points = onlyTime ? seconds : spotPoints(level, section);
      const height = points > 0 ? Math.max(1, base - yOf(points)) : 0;
      const color = onlyTime ? TIME_COLOR : gradeOf(points).color;
      parts.push(`<g class="report-section" data-section="${section}"><title>${escape(describeSection(level, section))}</title>`
        + `<rect x="${x}" y="${WAY.top}" width="${WAY.slot}" height="${WAY.height + (onlyTime ? 14 : 44)}" fill="#ffffff" fill-opacity="${section === selected ? 0.16 : 0}"/>`
        + (height ? `<path d="${barPath(x + 1, base - height, WAY.bar, height, 2)}" fill="${color}"/>` : '')
        + (!onlyTime && level.sectionHearts[section] ? `<circle cx="${middle(section)}" cy="${base + 20}" r="2.5" fill="${INK}"/>` : '')
        + (!onlyTime && fallsIn(level, section) ? text(middle(section), base + 33, '✗', 'middle', INK) : '')
        + (!onlyTime && Math.round(monstersIn(level, section)) ? text(middle(section), base + 43, Math.round(monstersIn(level, section)), 'middle', INK) : '')
        + '</g>');
    });
    for (let section = 0; section < sectionSeconds.length - 1; section += 5) parts.push(text(WAY.left + section * WAY.slot, base + 11, section * SPOT_STEPS));
    [[11, 'STEPS'], [23, 'HURT'], [33, 'FELL'], [43, 'MONSTERS LEFT']].slice(0, onlyTime ? 1 : 4).forEach(([y, words]) => parts.push(text(right + 5, base + y, words, 'start')));
    return `<svg class="report-chart" viewBox="0 0 ${width} ${base + (onlyTime ? 18 : 48)}" style="max-width:${Math.round(width * 1.5)}px" role="img" aria-label="${onlyTime ? 'Seconds spent in' : 'How hard was'} each part of level ${level.number}">${parts.join('')}</svg>`;
  }

  const scaleLegend = () => `<div class="report-legend">${GRADES.map((grade, index) => `<span><i style="background:${grade.color}"></i>${grade.id}: ${index ? `${grade.from}+` : `UNDER ${GRADES[1].from}`}</span>`).join('')}</div>`;
  const spotRule = `${SPOT_POINTS.defeat} points for every defeat there, ${SPOT_FULL_HEALTH_POINTS} for losing as many hearts as he started the level with (fewer count in proportion), ${SPOT_POINTS.second} for every second beyond normal and ${SPOT_POINTS.monster} for every monster left behind. Climbing takes time too, so every storey he climbed to adds ${STOREY_SECONDS} seconds to what's normal.`;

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
      ['DEFEATS', level.defeatCount ? `${level.defeatCount} (${level.bossDefeats} BY THE BOSS)` : 'NONE'],
      ['HEARTS LOST', level.hearts],
      ['MONSTERS LEFT', level.left],
      ['QUEST', level.questText.toUpperCase()],
      ['LEVEL', `CLEARED IN ${level.clearedPlays} OF ${level.plays}`]
    ];
    if (level.isCleared) rows.push(['COINS', `${level.coins}/${level.coinsTotal}`], ['MONSTERS', `${level.monsters}/${level.monstersTotal}`]);
    const lines = [];
    if (level.causes.length) lines.push(['HURT BY', level.causes.slice(0, 5).map(([cause, hearts]) => `${cause} ${round(hearts)}`).join(', ')]);
    if (level.defeats.length) lines.push(['FELL AT', defeatSpots(level)]);
    const section = hasSections(level) ? selectedSection ?? hardestSection(level) : null;
    const way = section === null ? '' : `<div class="report-line">How hard each part was, the average of ${plural(level.plays, 'play')}. Each bar is ${SPOT_STEPS} of Scott's steps: ${spotRule}</div>`
      + `${scaleLegend()}${wayChart(level, section)}<div class="report-line report-picked"><b>${selectedSection === null ? 'HARDEST: ' : ''}</b>${describeSection(level, section)}</div><div class="report-line">Seconds spent in each part:</div>${wayChart(level, section, true)}`;
    return `<div class="report-level"><i style="background:${level.grade.color}"></i>${level.number}. ${escape(level.name)}: ${level.grade.id} (${plural(level.plays, 'PLAY').toUpperCase()})</div>`
      + way
      + `<div class="stats-list">${rows.map(([name, value]) => `<div class="stats-row"><span class="stats-label">${name}</span><span class="stats-value">${escape(value)}</span></div>`).join('')}</div>`
      + lines.map(([name, value]) => `<div class="report-line"><b>${name}:</b> ${escape(value)}</div>`).join('');
  }

  function render() {
    const shown = views();
    exportButton.style.display = shown.length ? '' : 'none';
    picker.style.display = shown.length > 1 ? '' : 'none';
    if (!shown.length) {
      content.innerHTML = '<div class="report-line">Nothing to report yet. A level counts once Scott reaches its boss!</div>';
      return;
    }
    picker.replaceChildren(...shown.map((view, index) => new Option(viewName(view), index, false, index === viewIndex)));
    const levels = levelsOf(shown[viewIndex]);
    // The hardest level is opened first
    const selected = levels.find(level => level.number === selectedNumber) || levels.reduce((hardest, level) => (level.struggle > hardest.struggle ? level : hardest));
    content.innerHTML = `<div class="report-line">The average of every play that reached the boss. Struggle: 1 for every ${startHeartsOf(shown[viewIndex])} hearts lost, 1 for every defeat, ${LEFT_LEVEL_POINTS} for every monster left behind. Tap a level for more.</div>`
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
      ['Cleared', level => `${level.clearedPlays} of ${plural(level.plays, 'play')}`],
      ['Quest', level => (level.quest ? `${level.questMark} ${level.quest}: ${level.questText}` : level.questText)],
      ['Time', level => formatTime(level.levelSeconds)],
      ['Boss time', level => formatTime(level.bossSeconds)],
      ['Tries', level => level.tries],
      ['Defeats', level => level.defeatCount],
      ['By the boss', level => level.bossDefeats],
      ['Hearts lost', level => level.hearts],
      ['Hurt by', level => level.causes.map(([cause, hearts]) => `${cause} ${round(hearts)}`).join(', ')],
      ['Fell at', defeatSpots],
      ['Coins', level => (level.isCleared ? `${level.coins}/${level.coinsTotal}` : '')],
      ['Monsters', level => (level.isCleared ? `${level.monsters}/${level.monstersTotal}` : '')],
      ['Monsters left behind', level => level.left]
    ];
    const cell = ([name, value], level) => (name === 'Difficulty' ? value(level) : escape(value(level)));
    return `<div class="scroll"><table><thead><tr>${columns.map(([name]) => `<th>${name}</th>`).join('')}</tr></thead><tbody>`
      + levels.map(level => `<tr>${columns.map(column => `<td>${cell(column, level)}</td>`).join('')}</tr>`).join('') + '</tbody></table></div>';
  }

  function wayCharts(levels) {
    const walked = levels.filter(hasSections);
    if (!walked.length) return '';
    return `<h3>How hard each part of a level was</h3><p>Each bar is ${SPOT_STEPS} of Scott's steps, from the start to the boss, the average of a play: ${spotRule} The blue graph is the seconds spent. Dots mark lost hearts, ✗ marks defeats.</p>${scaleLegend()}`
      + walked.map(level => `<h4><i style="background:${level.grade.color}"></i>${level.number}. ${escape(level.name)}</h4><p>Hardest: ${escape(describeSection(level, hardestSection(level)).toLowerCase())}. Boss fight: ${formatTime(level.bossSeconds)}.</p>${wayChart(level)}${wayChart(level, null, true)}`).join('');
  }

  function exportedView(view) {
    const levels = levelsOf(view);
    const facts = [
      ['Levels', levels.length],
      ['Plays', sum(levels.map(level => level.plays))],
      ['Plays cleared', sum(levels.map(level => level.clearedPlays))],
      ['Time played', formatTime(sum(levels.map(level => level.seconds * level.plays)))]
    ];
    return `<section><h2>${escape(viewName(view))}</h2><p>Every play of each level that reached the boss${view.isTest ? ', from the test levels only' : ', adventures and test levels together'}. The numbers are the average of a play.</p>`
      + `<div class="facts">${facts.map(([name, value]) => `<div>${name}<b>${value}</b></div>`).join('')}</div>`
      + `<h3>How hard each level was</h3><p>Struggle points: 1 for every ${startHeartsOf(view)} hearts lost (his full health at the start), 1 for every defeat and ${LEFT_LEVEL_POINTS} for every monster left behind. ${GRADES[1].from} or more is medium, ${GRADES[2].from} or more is hard, ${GRADES[3].from} or more is very hard.</p>`
      + `${legend()}${struggleChart(levels)}<h3>Minutes played in each level</h3>${timeChart(levels)}<h3>Every level</h3>${table(levels)}${wayCharts(levels)}</section>`;
  }

  function reportFile() {
    const style = `body{margin:0;padding:24px;background:${SURFACE};color:${INK};font:15px/1.5 system-ui,sans-serif}h1{font-size:24px}h2{font-size:19px;margin-top:40px}h3{font-size:16px;margin:28px 0 4px}h4{font-size:14px;margin:24px 0 0}p{margin:0 0 10px;color:${MUTED}}`
      + '.facts{display:flex;flex-wrap:wrap;gap:12px}.facts div{padding:10px 14px;background:#1b2c27;border-radius:6px;font-size:13px}.facts b{display:block;font-size:22px}'
      + '.report-chart{display:block;width:100%;font-family:system-ui,sans-serif}.report-legend{display:flex;flex-wrap:wrap;gap:6px 18px;font-size:12px}i{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:6px}'
      + '.scroll{overflow-x:auto}table{border-collapse:collapse;font-size:13px}th,td{padding:7px 10px;text-align:left;vertical-align:top;border-bottom:1px solid #2b413a;font-variant-numeric:tabular-nums}th{white-space:nowrap}td:nth-child(-n+2){white-space:nowrap}table :is(td:nth-child(5),td:nth-child(12),td:nth-child(13)){min-width:200px}';
    return '<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Pixel Scott level report</title>'
      + `<style>${style}</style></head><body><h1>Pixel Scott: Worlds, level report</h1>${views().map(exportedView).join('')}`
      + `<script type="application/json" id="data">${JSON.stringify([...PlayLog.adventures, ...PlayLog.pastPlays]).replace(/</g, '\\u003c')}</script></body></html>`;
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
    viewIndex = 0;
    selectedNumber = null;
    selectedSection = null;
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
    viewIndex = Number(picker.value);
    selectedNumber = null;
    selectedSection = null;
    render();
  });
  content.addEventListener('click', event => {
    const section = event.target.closest('.report-section');
    const column = event.target.closest('.report-column');
    if (section) {
      selectedSection = Number(section.dataset.section);
    } else if (column) {
      selectedNumber = Number(column.dataset.level);
      selectedSection = null;
    } else return;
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

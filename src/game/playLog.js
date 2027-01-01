/**
 * How each adventure went, level by level: time, tries, defeats (and where), hearts lost (and to
 * what) and the quest. Kept in localStorage for the last few adventures, and shown or exported by
 * Forest.PlayReport. Levels played from TEST LEVEL have a log of their own,
 * with the last go at each. Training, dry runs and the editor's play tests aren't logged
 * (main.js decides).
 */
(function (Forest) {
  const STORAGE_KEY = 'pixelScott.playLog';
  /** Plays that are over and have left the log (see archive); written only when one is added. */
  const PAST_STORAGE_KEY = 'pixelScott.playLog.past';
  const MAX_PAST_PLAYS = 400;
  const SAVE_VERSION = 1;
  /** The levels of older adventures move to the past plays. */
  const MAX_ADVENTURES = 5;
  /** Play time is written out at most this often (everything else straight away). */
  const SAVE_EVERY_MS = 5000;
  const MAX_DEFEAT_SPOTS = 40;
  /** The way to the boss is split into sections this many of Scott's steps long. */
  const SECTION_STEPS = 3;
  const sectionLength = () => SECTION_STEPS * Forest.Player.STEP_LENGTH;

  function load(key) {
    try {
      const saved = JSON.parse(localStorage.getItem(key));
      if (saved && saved.version === SAVE_VERSION && Array.isArray(saved.adventures)) {
        return saved.adventures.filter(entry => entry && entry.levels && typeof entry.levels === 'object');
      }
    } catch (error) {
      // Unreadable: start a new log
    }
    return [];
  }

  /** Oldest first; the last one is being played (an adventure, or the test levels: `isTest`). */
  const adventures = load(STORAGE_KEY);
  /** One entry like an adventure, with a single level, for each past play. Oldest first. */
  const past = load(PAST_STORAGE_KEY);
  /** The level being played (null: nothing is logged). */
  let current = null;
  let isDirty = false;
  /** The sections he has been in on this go, and the storeys he has stood on in each. */
  let visited = new Set();
  let storeys = new Map();

  /** Seconds are kept to the hundredth, so the log stays small. */
  const shorten = (key, value) => (typeof value === 'number' && !Number.isInteger(value) ? Math.round(value * 100) / 100 : value);

  /** Which section of the way to the boss `x` is in. */
  function sectionAt(x) {
    return Math.max(0, Math.min(current.sectionSeconds.length - 1, Math.floor((x - current.startX) / sectionLength())));
  }

  /** He stands at `height`: every storey (as high as a section is long) but his first one in a section, once a go. */
  function climb(section, height) {
    const storey = Math.floor(height / sectionLength());
    const seen = storeys.get(section);
    if (!seen) {
      storeys.set(section, new Set([storey]));
    } else if (!seen.has(storey)) {
      seen.add(storey);
      current.sectionStoreys[section]++;
    }
  }

  function save() {
    if (!isDirty) return;
    isDirty = false;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: SAVE_VERSION, adventures }, shorten));
    } catch (error) {
      // Storage unavailable: the log just isn't kept
    }
  }

  function saveNow() {
    isDirty = true;
    save();
  }

  setInterval(save, SAVE_EVERY_MS);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) save();
  });
  window.addEventListener('pagehide', save);

  /** Keep a play that is about to leave the log, so it still counts in the report on all plays. */
  function archive({ startedAt, difficulty, startHearts, isTest }, records) {
    if (!records.length) return;
    past.push(...records.map(record => ({ startedAt, difficulty, startHearts, isTest, levels: { [record.number]: record } })));
    past.splice(0, past.length - MAX_PAST_PLAYS);
    try {
      localStorage.setItem(PAST_STORAGE_KEY, JSON.stringify({ version: SAVE_VERSION, adventures: past }, shorten));
    } catch (error) {
      // Storage unavailable: past plays just aren't kept
    }
  }

  function startAdventure(difficultyId) {
    current = null;
    adventures.push({ startedAt: Date.now(), difficulty: difficultyId, levels: {} });
    const real = adventures.filter(entry => !entry.isTest);
    real.slice(0, Math.max(0, real.length - MAX_ADVENTURES)).forEach(entry => {
      archive(entry, Object.values(entry.levels));
      adventures.splice(adventures.indexOf(entry), 1);
    });
    saveNow();
  }

  /**
   * The log a level goes in: the latest adventure, or the test levels. It becomes the newest. (Logs from
   * when EASY and HARD could be picked have another `difficulty`: nothing is added to those any more.)
   */
  function logFor(difficulty, isTest, startHearts) {
    let log = adventures.filter(entry => Boolean(entry.isTest) === isTest).pop();
    if (isTest) log = adventures.find(entry => entry.isTest && entry.difficulty === difficulty);
    if (isTest && !log) {
      log = { isTest, startedAt: Date.now(), difficulty, startHearts, levels: {} };
      adventures.push(log);
    }
    // (An adventure saved before there was a log is picked up from here on)
    if (!log || log.difficulty !== difficulty) {
      startAdventure(difficulty);
      return adventures[adventures.length - 1];
    }
    adventures.push(...adventures.splice(adventures.indexOf(log), 1));
    return log;
  }

  Forest.PlayLog = {
    SECTION_STEPS,
    startAdventure,

    /**
     * A level starts, or is started again after a defeat.
     * @param {{number:number, name:string, icon:string, difficulty:string, quest:string, coins:number, monsters:number, startX:number, bossX:number, checkpointX:number|null,
     *   isTest:boolean, isNewGo:boolean, startHearts:number}} level `isNewGo`: a test level picked afresh, so its last go becomes a past play
     */
    startLevel({ number, name, icon, difficulty, quest, coins, monsters, startX, bossX, checkpointX, isTest = false, isNewGo = false, startHearts }) {
      const adventure = logFor(difficulty, isTest, startHearts);
      const last = adventure.levels[number];
      if (isTest && last && (isNewGo || last.isCleared)) {
        archive(adventure, [last]);
        delete adventure.levels[number];
      }
      const record = adventure.levels[number] || {
        startedAt: Date.now(), tries: 0, levelSeconds: 0, bossSeconds: 0, defeats: [], heartsLost: {}, isCleared: false, isQuestDone: false, questProgress: ''
      };
      adventure.levels[number] = Object.assign(record, { number, name, icon, quest, coinsTotal: coins, monstersTotal: monsters, startX });
      const count = Math.max(1, Math.ceil((bossX - startX) / sectionLength()));
      // (A level whose length was changed since starts its sections again)
      if (!record.sectionSeconds || record.sectionSeconds.length !== count) {
        record.sectionSeconds = Array(count).fill(0);
        record.sectionHearts = Array(count).fill(0);
        record.sectionGoes = Array(count).fill(0);
        // (Only here: a log from before storeys were counted goes on without, so the report estimates them)
        record.sectionStoreys = Array(count).fill(0);
        delete record.sectionMonsters;
      }
      record.tries++;
      visited = new Set();
      storeys = new Map();
      current = record;
      record.checkpointSection = Number.isFinite(checkpointX) ? sectionAt(checkpointX) : null;
      saveNow();
    },

    /** Nothing more is logged until the next level starts (training, a dry run, a test straight at the boss). */
    stop() {
      current = null;
      save();
    },

    /**
     * Time goes by, on the way (at `x`) or in the boss fight.
     * @param {number|null} footing how high he stands (null in the air)
     */
    tick(seconds, inArena, x, footing = null) {
      if (!current || current.isCleared) return;
      current[inArena ? 'bossSeconds' : 'levelSeconds'] += seconds;
      if (!inArena) {
        const section = sectionAt(x);
        current.sectionSeconds[section] += seconds;
        // On how many goes he came through here (a log from before this was counted does without)
        if (current.sectionGoes && !visited.has(section)) {
          visited.add(section);
          current.sectionGoes[section]++;
        }
        if (current.sectionStoreys && footing !== null) climb(section, footing);
      }
      isDirty = true;
    },

    /** Hearts lost, and what to, on the way (at `x`) or in the boss fight. */
    hurt(hearts, cause, inArena, x) {
      if (!current || current.isCleared) return;
      current.heartsLost[cause] = (current.heartsLost[cause] || 0) + hearts;
      if (!inArena) current.sectionHearts[sectionAt(x)] += hearts;
      isDirty = true;
    },

    /**
     * The level's monsters he passed without beating them, on this go.
     * @param {number[]} spots where they were placed
     */
    leaveBehind(spots) {
      if (!current || current.isCleared) return;
      current.sectionMonsters = Array(current.sectionSeconds.length).fill(0);
      spots.forEach(x => current.sectionMonsters[sectionAt(x)]++);
      isDirty = true;
    },

    /** The boss fight again after losing it. */
    retryBoss() {
      if (!current) return;
      current.tries++;
      saveNow();
    },

    /**
     * He's beaten.
     * @param {{x:number, percent:number, inBossFight:boolean, cause:string, questProgress:string}} defeat
     *   `percent`: how far along the way to the boss
     */
    defeat({ x, percent, inBossFight, cause, questProgress }) {
      if (!current || current.isCleared) return;
      if (current.defeats.length < MAX_DEFEAT_SPOTS) {
        current.defeats.push(inBossFight ? { at: 'boss', cause } : { at: percent, cause, section: sectionAt(x) });
      }
      current.questProgress = questProgress;
      saveNow();
    },

    /** The boss is beaten: how the level ended. */
    clear({ isQuestDone, questProgress, coins, monsters }) {
      if (!current || current.isCleared) return;
      Object.assign(current, { isCleared: true, isQuestDone, questProgress, coins, monsters });
      saveNow();
    },

    /** The logged adventures with a level played, newest first. */
    get adventures() {
      return adventures.filter(entry => Object.keys(entry.levels).length > 0).reverse();
    },

    /** Plays no longer among the adventures, one level each, newest first. */
    get pastPlays() {
      return past.slice().reverse();
    },

    save
  };
})(window.Forest);

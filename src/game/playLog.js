/**
 * How each adventure went, level by level: time, tries, defeats (and where), hearts lost (and to
 * what) and the quest. Kept in localStorage for the last few adventures, and shown or exported by
 * Forest.PlayReport. Training, dry runs and test levels aren't logged (main.js decides).
 */
(function (Forest) {
  const STORAGE_KEY = 'pixelScott.playLog';
  const SAVE_VERSION = 1;
  /** Older adventures are dropped. */
  const MAX_ADVENTURES = 5;
  /** Play time is written out at most this often (everything else straight away). */
  const SAVE_EVERY_MS = 5000;
  const MAX_DEFEAT_SPOTS = 40;

  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (saved && saved.version === SAVE_VERSION && Array.isArray(saved.adventures)) {
        return saved.adventures.filter(entry => entry && entry.levels && typeof entry.levels === 'object');
      }
    } catch (error) {
      // Unreadable: start a new log
    }
    return [];
  }

  /** Oldest first; the last one is the adventure being played. */
  const adventures = load();
  /** The level being played (null: nothing is logged). */
  let current = null;
  let isDirty = false;

  function save() {
    if (!isDirty) return;
    isDirty = false;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: SAVE_VERSION, adventures }));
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

  function startAdventure(difficultyId) {
    current = null;
    adventures.push({ startedAt: Date.now(), difficulty: difficultyId, levels: {} });
    adventures.splice(0, adventures.length - MAX_ADVENTURES);
    saveNow();
  }

  Forest.PlayLog = {
    startAdventure,

    /**
     * A level starts, or is started again after a defeat.
     * @param {{number:number, name:string, icon:string, difficulty:string, quest:string, coins:number, monsters:number}} level
     */
    startLevel({ number, name, icon, difficulty, quest, coins, monsters }) {
      let adventure = adventures[adventures.length - 1];
      // (An adventure saved before there was a log is picked up from here on)
      if (!adventure || adventure.difficulty !== difficulty) {
        startAdventure(difficulty);
        adventure = adventures[adventures.length - 1];
      }
      const record = adventure.levels[number] || {
        tries: 0, levelSeconds: 0, bossSeconds: 0, defeats: [], heartsLost: {}, isCleared: false, isQuestDone: false, questProgress: ''
      };
      adventure.levels[number] = Object.assign(record, { number, name, icon, quest, coinsTotal: coins, monstersTotal: monsters });
      record.tries++;
      current = record;
      saveNow();
    },

    /** Nothing more is logged until the next level starts (training, a dry run, a test level). */
    stop() {
      current = null;
      save();
    },

    /** Time goes by, on the way or in the boss fight. */
    tick(seconds, inArena) {
      if (!current || current.isCleared) return;
      current[inArena ? 'bossSeconds' : 'levelSeconds'] += seconds;
      isDirty = true;
    },

    /** Hearts lost, and what to. */
    hurt(hearts, cause) {
      if (!current || current.isCleared) return;
      current.heartsLost[cause] = (current.heartsLost[cause] || 0) + hearts;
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
     * @param {{percent:number, inBossFight:boolean, cause:string, questProgress:string}} defeat
     *   `percent`: how far along the way to the boss
     */
    defeat({ percent, inBossFight, cause, questProgress }) {
      if (!current || current.isCleared) return;
      if (current.defeats.length < MAX_DEFEAT_SPOTS) current.defeats.push({ at: inBossFight ? 'boss' : percent, cause });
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

    save
  };
})(window.Forest);

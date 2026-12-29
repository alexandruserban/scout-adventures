/**
 * The boy's scrapbook: every species he has beaten, kept between visits. A species (a dome's own
 * creature or a mutant) gets its page the first time he defeats one: seeing it is not enough.
 *
 * For each species it remembers how many he has seen and defeated, the level he first beat one in,
 * and a "specimen" (the genome of the first random monster of that species) for its portrait.
 * Names and field notes come from Forest.MonsterSpecies, so they're not stored.
 */
(function (Forest) {
  const { MonsterSpecies, Rewards } = Forest;

  const STORAGE_KEY = 'forest-pixel-adventure.scrapbook';
  const SAVE_VERSION = 1;

  /** @type {Object<string, {seen:number, defeated:number, firstWave:number, specimen:object|null}>} */
  let entries = load();
  const listeners = [];

  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (saved && saved.version === SAVE_VERSION && saved.entries) {
        // Forget anything that no longer matches a known species, and anything that was only ever seen
        return Object.fromEntries(Object.entries(saved.entries)
          .filter(([id, entry]) => MonsterSpecies.get(id) && entry.defeated > 0));
      }
    } catch (error) {
      // Unreadable or blocked storage: start with an empty scrapbook
    }
    return {};
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: SAVE_VERSION, entries }));
    } catch (error) {
      // Storage unavailable: the scrapbook just lasts until the page closes
    }
    listeners.forEach(listener => listener());
  }

  /** Copy of a genome without the bits that only make sense in one run. */
  function specimenOf(genome) {
    return genome ? { ...genome, isMini: false } : null;
  }

  Forest.Scrapbook = {
    /** Total number of species there are to find. */
    get totalSpecies() {
      return MonsterSpecies.ALL.length;
    },

    get discoveredCount() {
      return Object.keys(entries).length;
    },

    /** @returns {{seen:number, defeated:number, firstWave:number, specimen:object|null}|undefined} */
    entryFor(speciesId) {
      return entries[speciesId];
    },

    /**
     * Note that the boy has met `enemy`: counted only for a species that already has its page.
     * @param {object} enemy any foe
     */
    recordEncounter(enemy) {
      const species = Rewards.speciesOf(enemy);
      // Scott's clone is no species
      const entry = species && entries[species.id];
      if (!entry) return;
      entry.seen++;
      save();
    },

    /**
     * Note that the boy has defeated `enemy`: its species gets its page the first time one falls.
     * @param {object} enemy any foe
     * @param {number|string} wave where that was: a level name (older saves hold a wave number)
     * @returns {{species:object, isNew:boolean}}
     */
    recordDefeat(enemy, wave) {
      const species = Rewards.speciesOf(enemy);
      const isNew = Boolean(species && !entries[species.id]);
      if (isNew) entries[species.id] = { seen: 1, defeated: 0, firstWave: wave, specimen: specimenOf(enemy.genome) };
      const entry = species && entries[species.id];
      if (!entry) return { species: species || null, isNew: false };
      entry.defeated++;
      save();
      return { species, isNew };
    },

    /** Tear out every page (start the collection over). */
    clear() {
      entries = {};
      save();
    },

    /** @param {() => void} listener called whenever the scrapbook changes */
    onChange(listener) {
      listeners.push(listener);
    }
  };
})(window.Forest);

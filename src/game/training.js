/**
 * Training: practise against creatures picked from the scrapbook.
 *
 * For each species the boy has beaten, the player can tick it for training and choose how many
 * to fight and at which difficulty (Easy / Normal / Hard). The picks are remembered between
 * visits. buildSession() turns them into one custom wave for Forest.WaveDirector.startCustom.
 * The player also picks the map: a world he has reached in the adventure (its look and rules), or a
 * random one of those.
 *
 * Training never changes the scrapbook's counts or the high scores.
 */
(function (Forest) {
  const { MonsterSpecies, Difficulty } = Forest;

  const STORAGE_KEY = 'forest-pixel-adventure.training';
  const SAVE_VERSION = 1;

  const MIN_COUNT = 1;
  const MAX_COUNT = 10;
  const DEFAULT_COUNT = 3;
  const LEVEL_IDS = ['EASY', 'NORMAL', 'HARD'];

  /** Seconds between creatures falling during training. */
  const SPAWN_INTERVAL = 1.4;
  /** How strong freshly generated monsters of a random species are, by difficulty. */
  const MONSTER_POWER = { EASY: 2, NORMAL: 4, HARD: 7 };
  /** Evil mushrooms normally fall to one blow; training can make them tougher. */
  const MUSHROOM_HP = { EASY: 1, NORMAL: 2, HARD: 3 };
  const MUSHROOM_DAMAGE = 1;
  /** Tries at rolling a monster of the wanted species (each try hits it about 1 time in 20). */
  const MAX_SPECIES_ROLLS = 400;

  /** Map choice meaning "a different random world each session". */
  const RANDOM_MAP = 'random';

  /** @type {Object<string, {selected:boolean, count:number, level:string}>} */
  let picks = load();
  /** Which world training takes place in (an id of Forest.Levels.themes, or RANDOM_MAP). */
  let mapId = loadMap();

  function isKnownMap(id) {
    return id === RANDOM_MAP || Forest.Levels.themes.some(theme => theme.id === id);
  }

  /** Training is a reward: hidden until the whole adventure has been finished once. */
  function isUnlocked() {
    return Forest.Stats.all.adventuresFinished > 0;
  }

  /** The worlds of the adventure he has reached so far, in the adventure's order (always the first). */
  function reachedMaps() {
    const themeIds = Forest.Levels.themes.map(theme => theme.id);
    const campaign = ((Forest.CampaignLevels && Forest.CampaignLevels.levels) || [])
      .map(level => level && level.world)
      .filter(id => themeIds.includes(id));
    const order = campaign.length ? campaign : themeIds;
    const furthest = Forest.Stats ? Forest.Stats.all.furthestLevel : 0;
    return [...new Set(order.slice(0, Math.max(1, furthest)))];
  }

  /** The chosen map, or the first world when that one hasn't been reached. */
  function currentMap() {
    const reached = reachedMaps();
    if (mapId === RANDOM_MAP && reached.length > 1) return RANDOM_MAP;
    return reached.includes(mapId) ? mapId : reached[0];
  }

  function loadMap() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (saved && isKnownMap(saved.map)) return saved.map;
    } catch (error) {
      // Unreadable or blocked storage: train in the forest
    }
    return 'forest';
  }
  const listeners = [];

  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (saved && saved.version === SAVE_VERSION && saved.picks) {
        return Object.fromEntries(Object.entries(saved.picks)
          .filter(([id, pick]) => MonsterSpecies.get(id) && pick && LEVEL_IDS.includes(pick.level))
          .map(([id, pick]) => [id, { selected: Boolean(pick.selected), count: clampCount(pick.count), level: pick.level }]));
      }
    } catch (error) {
      // Unreadable or blocked storage: start with nothing picked
    }
    return {};
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: SAVE_VERSION, picks, map: mapId }));
    } catch (error) {
      // Storage unavailable: the picks just last until the page closes
    }
    listeners.forEach(listener => listener());
  }

  function clampCount(count) {
    const number = Math.round(Number(count));
    return Number.isFinite(number) ? Math.max(MIN_COUNT, Math.min(MAX_COUNT, number)) : DEFAULT_COUNT;
  }

  /** Only species already in the scrapbook can be trained against. */
  function isDiscovered(speciesId) {
    return !Forest.Scrapbook || Boolean(Forest.Scrapbook.entryFor(speciesId));
  }

  /** The pick for a species, created with defaults (not selected) the first time it's touched. */
  function pickFor(speciesId) {
    if (!picks[speciesId]) {
      picks[speciesId] = { selected: false, count: DEFAULT_COUNT, level: Difficulty.current.id };
    }
    return picks[speciesId];
  }

  /** Selected species that can actually be trained against, in scrapbook order. */
  function selectedPicks() {
    return MonsterSpecies.ALL
      .filter(species => picks[species.id] && picks[species.id].selected && isDiscovered(species.id))
      .map(species => ({ species, ...picks[species.id] }));
  }

  // ==========================================
  // Building the session
  // ==========================================
  function shuffle(items) {
    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [items[i], items[j]] = [items[j], items[i]];
    }
    return items;
  }

  /** A fresh random monster of exactly this species (body shape and headgear decide the species). */
  function genomeOfSpecies(speciesId, power) {
    const [movement, shape, headgear, cyberTag] = speciesId.split('-');
    const cyber = cyberTag === 'cyber';
    let genome = null;
    for (let i = 0; i < MAX_SPECIES_ROLLS; i++) {
      genome = Forest.MonsterForge.generate({ power, movement, cyber });
      if (genome.species === speciesId) return genome;
    }
    // Astronomically unlikely: just reshape the last roll into the right species
    genome = { ...genome, appearance: { ...genome.appearance, shape, headgear }, species: speciesId };
    return { ...genome, name: MonsterSpecies.individualName(genome) };
  }

  /** One wave-queue entry for a creature of `species` at difficulty `level`. */
  function entryFor(species, level) {
    if (species.id === 'mushroom') {
      return { kind: 'mushroom', stats: { hp: MUSHROOM_HP[level.id], damage: MUSHROOM_DAMAGE, speed: level.creatureSpeed } };
    }
    if (species.isNative) {
      return { kind: species.id, stats: Forest.WaveDirector.creatureStats(species.id, level) };
    }
    const genome = genomeOfSpecies(species.id, MONSTER_POWER[level.id]);
    return { kind: 'mutant', genome, stats: Forest.MonsterForge.statsFor(genome, level) };
  }

  /**
   * The selected creatures as one custom wave, or null when nothing is selected.
   * @returns {{name:string, flavor:string, spawnInterval:number, queue:object[], total:number}|null}
   */
  function buildSession() {
    const selected = selectedPicks();
    if (selected.length === 0) return null;

    const queue = shuffle(selected.flatMap(({ species, count, level }) =>
      Array.from({ length: count }, () => entryFor(species, Difficulty.LEVELS[level]))));
    const flavor = selected
      .map(({ species, count, level }) => `${count}x ${species.common} (${Difficulty.LEVELS[level].label})`)
      .join(', ');
    return { name: 'TRAINING', flavor, spawnInterval: SPAWN_INTERVAL, queue, total: queue.length };
  }

  Forest.Training = {
    get isUnlocked() {
      return isUnlocked();
    },

    MIN_COUNT,
    MAX_COUNT,
    LEVEL_IDS,
    RANDOM_MAP,

    /** The world training takes place in: one of `reachedMaps`, or RANDOM_MAP. */
    get mapId() {
      return currentMap();
    },

    /** Ids of the worlds he can train in: the ones he has reached in the adventure. */
    get reachedMaps() {
      return reachedMaps();
    },

    setMap(id) {
      if (!isKnownMap(id) || (id !== RANDOM_MAP && !reachedMaps().includes(id))) return;
      mapId = id;
      save();
    },

    /** @returns {{selected:boolean, count:number, level:string}} a copy of the species' pick */
    pickFor(speciesId) {
      return { ...pickFor(speciesId) };
    },

    setSelected(speciesId, selected) {
      if (!isDiscovered(speciesId)) return;
      pickFor(speciesId).selected = Boolean(selected);
      save();
    },

    setCount(speciesId, count) {
      pickFor(speciesId).count = clampCount(count);
      save();
    },

    setLevel(speciesId, levelId) {
      if (!LEVEL_IDS.includes(levelId)) return;
      pickFor(speciesId).level = levelId;
      save();
    },

    /** Untick everything (counts and difficulties are kept for next time). */
    clearSelection() {
      Object.values(picks).forEach(pick => { pick.selected = false; });
      save();
    },

    /** Number of species ticked for training. */
    get selectedSpeciesCount() {
      return selectedPicks().length;
    },

    /** Number of creatures a session would contain. */
    get selectedCreatureCount() {
      return selectedPicks().reduce((total, pick) => total + pick.count, 0);
    },

    buildSession,

    /** @param {() => void} listener called whenever the picks change */
    onChange(listener) {
      listeners.push(listener);
    }
  };
})(window.Forest);

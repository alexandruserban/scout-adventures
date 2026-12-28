/**
 * The twenty-two side-scrolling worlds (plus a flat training ground), and the generator that lays a
 * fresh course out for each of them every time it is played.
 *
 * A world (an entry of Forest.Levels.themes) only fixes the look, the rules and the boss: `theme`
 * picks the art, `physics` can make it slippery or lower the gravity, `hazard` adds sandstorm wind
 * or falling bombs (`bombStyle` recolours them), `layout.bouncy` scatters bounce pads,
 * `layout.rising` makes the ledges float up, `layout.beat` makes them bob to the music, `natives`
 * fills the world with its own creatures and `screen` gives the whole screen a look (black and white). Forest.Levels.generate() then rolls
 * the course itself: where the ground breaks into pits, the ledges, stairs and stepping stones, the
 * high route, the enemies and the coins. An adventure visits every world once: the forest first,
 * then the fantasy, sci-fi and strange worlds in a fixed order (Forest.Levels.createRun), and the monsters and bosses get tougher with each world visited.
 *
 * Positions are in world units: x along the level, y up from the grass line (0).
 *  - ground:    [left, right, height] solid segments; the spaces between them are bottomless pits.
 *               Segments that touch at different heights are hills (their sides are walls)
 *  - platforms: one-way ledges { x: left edge, y: top, width } (bouncy ones launch the boy, moving
 *               ones ferry him across, crumbling ones fall away soon after he lands)
 *  - traps:     spikes { x: left edge, width, period, phase } that pop up out of the ground
 *  - islands:   huge platforms high in the sky (platforms with `island`), a second ground level
 *               reached by the trampoline under their near end, with monsters of their own
 *  - coins:     { x, y } centre of each coin
 *  - specialTraps: where the world's own trap goes (`trap`, see Forest.WorldTraps): { x, height,
 *               left, right } with the ends of the ground it stands on, and `platform` (its index
 *               in platforms) when that is a moving ledge it rides along on
 *  - eggs:      alien eggs { x, height } on the ground that hatch little crawlers as the boy comes
 *               near (only in worlds with `eggs`, see Forest.AlienEggs)
 *  - heartSpots: where hearts wait to be picked up (on the sky islands, at the end of the high
 *               route and along the ground); how many of them are used depends on the difficulty
 *  - enemies:   { kind, x } each drops in when the boy gets close. kind is 'mushroom', a sky creature
 *               (nutling, thornback, gloomwing, jelly) or 'mutant': a freshly rolled Monster Forge monster
 *               of `power`, so every run can turn up scrapbook species not met before
 *  - routes:    high routes reached by a tower of ledges or a lift (see buildHighRoute)
 *  - arena:     the boss fight at the end. Walking in locks the camera and drops the boss
 *
 * Jump reach, for laying out gaps and ledges: a single jump peaks ~1.7 high and clears ~3.4 across,
 * a double jump peaks ~3.4 high and clears ~5.5 across.
 */
(function (Forest) {
  const { createSeededRandom } = Forest.MathUtils;

  // ==========================================
  // Coin helpers
  // ==========================================
  /** `count` coins in a line starting at x. */
  function coinRow(x, y, count, spacing = 0.7) {
    return Array.from({ length: count }, (_, i) => ({ x: x + i * spacing, y }));
  }

  /** `count` coins spread along an arch from fromX to toX, `height` above baseY at the top (a single one sits at the top). */
  function coinArc(fromX, toX, baseY, height, count) {
    return Array.from({ length: count }, (_, i) => {
      const t = (i + 0.5) / count;
      return { x: fromX + (toX - fromX) * t, y: baseY + height * 4 * t * (1 - t) };
    });
  }

  /** Coins sitting just above a platform, spread along its middle. */
  function coinsOn(platform, count) {
    const spacing = 0.7;
    const startX = platform.x + platform.width / 2 - ((count - 1) * spacing) / 2;
    return coinRow(startX, platform.y + 0.6, count, spacing);
  }

  const GROUND_COIN_Y = 0.6;
  /** Ledges at least this wide get two coins, narrower ones a single coin. */
  const WIDE_LEDGE = 3.5;

  /**
   * Coins laid out automatically, sparingly: one on every platform (two on wide ones, high above
   * bouncy pads), a few in an arc over every pit, and a short row on long stretches of ground
   * before the arena.
   * @param {number} jumpScale how much higher he jumps here (low gravity), for arc heights
   */
  function autoCoins({ ground, platforms, arena }, jumpScale) {
    const coins = [];
    platforms.forEach(platform => {
      // Moving stones over a pit leave their coins to the arc over it; the boss arena's ledges have none
      if ((platform.move && platform.essential) || platform.arenaLedge) return;
      if (platform.island && platform.width < 4.5) {
        coins.push(...coinsOn(platform, 1));
        return;
      }
      if (platform.island) {
        for (let x = platform.x + 1.85; x < platform.x + platform.width - 1.15; x += 3) coins.push({ x, y: platform.y + GROUND_COIN_Y });
        return;
      }
      if (platform.leadsTo) {
        // The trampoline up to a sky island: a trail of coins up and across onto it
        const x = platform.x + platform.width / 2;
        const island = platform.leadsTo;
        coins.push({ x, y: platform.y + 1.3 }, { x: x + 0.7, y: (platform.y + island.y) / 2 + 0.9 }, { x: island.x + 0.7, y: island.y + 1.2 });
        return;
      }
      if (platform.bouncy) {
        coins.push({ x: platform.x + platform.width / 2, y: platform.y + 3.4 });
        return;
      }
      coins.push(...coinsOn(platform, platform.width >= WIDE_LEDGE ? 2 : 1));
    });
    const sorted = [...ground].sort((a, b) => a[0] - b[0]);
    for (let i = 0; i < sorted.length - 1; i++) {
      const [, left, leftHeight = 0] = sorted[i];
      const [right, , rightHeight = 0] = sorted[i + 1];
      const gap = right - left;
      if (gap < 0.5) continue; // the foot of a hill, not a pit
      const count = Math.max(1, Math.min(3, Math.round(gap / 2.4)));
      const baseY = Math.max(leftHeight, rightHeight) + 0.8;
      coins.push(...coinArc(left - 0.5, right + 0.5, baseY, Math.min(2.6, 0.8 + gap * 0.35) * jumpScale, count));
    }
    sorted.forEach(([left, right, height = 0]) => {
      const end = Math.min(right, arena.start) - 2;
      if (end - (left + 2) > 10) coins.push(...coinRow((left + end) / 2 - 0.7, height + GROUND_COIN_Y, 3));
      // A little prize on top of every hill
      else if (height > 0 && right - left >= 2.5) coins.push({ x: (left + right) / 2, y: height + GROUND_COIN_Y });
    });
    return coins;
  }

  // ==========================================
  // High routes
  // ==========================================
  // High route towers: steps start this high, rise about this much each, in two columns this far apart
  const TOWER_FIRST_STEP_Y = 1.5;
  const TOWER_STEP_RISE = 1.4;
  const TOWER_COLUMN_OFFSET = 2.4;
  /** Platforms closer than this across, and this in height, look stacked: the original one is dropped. */
  const CROWDING_MARGIN = 0.4;
  const CROWDING_HEIGHT = 1.8;
  /** Share of the plain ledges on a high route that crumble. */
  const ROUTE_CRUMBLE_CHANCE = 0.3;

  /**
   * A route high above the level: a way up (a zig-zag tower of ledges, or a lift), then a tricky run
   * of narrow ledges at uneven heights, ferries gliding back and forth and ledges bobbing up and down,
   * ending in a stash of coins. Fall off and you drop back down into whatever is below.
   * @param {{x:number, height:number, length:number, climb:'tower'|'lift'}} route
   * @param {number} jumpScale how much higher and further he jumps here (low gravity)
   * @param {number} limitX the route must end before this x (the boss arena)
   * @param {() => number} random the level's random numbers
   * @returns {{platforms:object[], coins:object[]}}
   */
  function buildHighRoute({ x, height, length, climb }, jumpScale, limitX, random) {
    const platforms = [];
    const coins = [];

    // The way up
    let cursor;
    if (climb === 'lift') {
      platforms.push({ x, y: 0.6, width: 2.4, move: { dx: 0, dy: height - 0.6, period: 7 } });
      coins.push({ x: x + 1.2, y: height + 1.4 });
      cursor = x + 2.4;
    } else {
      // Evenly spaced steps in two columns; the top one is the start of the route
      const steps = Math.max(1, Math.ceil((height - TOWER_FIRST_STEP_Y) / (TOWER_STEP_RISE * jumpScale)));
      const rise = (height - TOWER_FIRST_STEP_Y) / steps;
      for (let step = 0; step <= steps; step++) {
        platforms.push({ x: x + (step % 2) * TOWER_COLUMN_OFFSET, y: TOWER_FIRST_STEP_Y + step * rise, width: 2.0 });
      }
      // Start clear of both columns, so no ledge hangs right above a step
      cursor = x + TOWER_COLUMN_OFFSET + 2.0;
    }

    // The route across
    let previousY = height;
    const endX = Math.min(cursor + length, limitX - 4);
    while (true) {
      const gap = (1.6 + random() * 1.0) * jumpScale;
      cursor += gap;
      if (cursor >= endX) break;
      // Long gaps never climb much, so every hop stays possible (with a double jump at worst)
      const maxRise = gap > 2.2 * jumpScale ? 0.5 : 1.0;
      const y = Math.min(previousY + maxRise, Math.max(height - 1.4, Math.min(height + 1.4, previousY + (random() - 0.5) * 2.2)));
      const roll = random();
      if (roll < 0.3) {
        // Ferry: rides back and forth across the next stretch
        const travel = 3.0 * jumpScale;
        platforms.push({ x: cursor, y, width: 1.8, move: { dx: travel, dy: 0, period: 3.2 } });
        coins.push({ x: cursor + 0.9 + travel / 2, y: y + 1.2 });
        cursor += 1.8 + travel;
      } else if (roll < 0.5) {
        // Bobber: rises and sinks, so time the landing
        platforms.push({ x: cursor, y: y - 0.7, width: 1.8, move: { dx: 0, dy: 1.4, period: 3.0 } });
        coins.push({ x: cursor + 0.9, y: y + 1.6 });
        cursor += 1.8;
      } else {
        const width = 1.2 + random() * 1.0;
        // Some fall away under him: keep moving!
        const ledge = { x: cursor, y, width, crumble: random() < ROUTE_CRUMBLE_CHANCE };
        platforms.push(ledge);
        coins.push(...coinsOn(ledge, 1));
        cursor += width;
      }
      previousY = y;
    }

    // The stash at the end
    const stash = { x: cursor, y: previousY, width: 3.6 };
    platforms.push(stash);
    coins.push(...coinsOn(stash, 2), ...coinRow(stash.x + 1.45, stash.y + 1.35, 2));
    return { platforms, coins };
  }

  /** The box a platform sweeps through (moving ones cover their whole path). */
  function platformSpan({ x, y, width, move }) {
    const dx = move ? move.dx : 0;
    const dy = move ? move.dy : 0;
    return { left: x + Math.min(0, dx), right: x + width + Math.max(0, dx), bottom: y + Math.min(0, dy), top: y + Math.max(0, dy) };
  }

  /** True when two platforms would look stacked or crowded (overlapping across, close in height). */
  function isCrowding(a, b) {
    const spanA = platformSpan(a);
    const spanB = platformSpan(b);
    const overlapX = Math.min(spanA.right, spanB.right) - Math.max(spanA.left, spanB.left);
    const gapY = Math.max(spanA.bottom, spanB.bottom) - Math.min(spanA.top, spanB.top);
    return overlapX > -CROWDING_MARGIN && gapY < CROWDING_HEIGHT;
  }

  // ==========================================
  // The course generator
  // ==========================================
  /** The boss arena starts somewhere in this range (the level's length). */
  const ARENA_START_RANGE = [300, 334];
  /** One screen wide (the view is 23 units), so the camera holds still and the boss can never get out of sight. */
  const ARENA_WIDTH = 22;
  /** The boss drops in this far into the arena. */
  const BOSS_OFFSET = 15;
  /**
   * The ledges of a boss arena, to dodge the boss's floor attacks and get above a giant boss. Each
   * arena picks one of these layouts (x from the arena's start, height before the low-gravity lift,
   * width), maybe mirrored, and shifts and stretches every ledge a little (see rollArenaLedges).
   * In every layout each higher ledge can be reached from a lower one (or the floor) with a jump.
   */
  const ARENA_LAYOUTS = [
    // A pyramid: one low on each side, two higher, one on top in the middle
    [[2, 1.6, 2.2], [17.8, 1.6, 2.2], [6.2, 3.2, 2], [13.8, 3.2, 2], [10, 4.8, 2]],
    // A staircase up to a peak, and back down
    [[1.5, 1.5, 2.6], [5.4, 2.9, 2], [9.4, 4.3, 1.8], [13.6, 3.0, 2.6], [18.2, 1.6, 2.4]],
    // Two towers, one at each end, and a low step in the middle
    [[1.4, 1.6, 2.4], [4.4, 3.1, 1.8], [18.2, 1.6, 2.4], [15.8, 3.1, 1.8], [9.6, 2.0, 2.8]],
    // A long bridge across the middle, reached from low steps at the ends
    [[1.8, 1.5, 1.9], [18.3, 1.5, 1.9], [5.6, 3.0, 10.8]],
    // Lots of little ledges, scattered high and low
    [[2.6, 1.4, 1.6], [6.6, 2.6, 1.6], [10.6, 1.8, 1.6], [14.6, 2.8, 1.6], [18.6, 1.5, 1.6], [10.4, 4.1, 1.7]],
    // Two wide low shelves and a wide one above them in the middle
    [[1.4, 1.7, 4.2], [16.4, 1.7, 4.2], [8.2, 3.3, 5.6]]
  ];
  /** Every ledge moves up to this far either way (x, height), and gets this much wider or narrower. */
  const ARENA_JITTER_X = 0.4;
  const ARENA_JITTER_Y = 0.2;
  const ARENA_WIDTH_SCALE = [0.85, 1.15];
  /** Arena ledges stay this far inside its ends. */
  const ARENA_EDGE_MARGIN = 0.8;
  /** Ordinary pits, and the wide ones with a stepping stone in the middle (before reach scaling). */
  const PIT_WIDTH = [1.7, 3.2];
  const WIDE_PIT_WIDTH = [4.6, 6.0];
  const SEGMENT_LENGTH = [5, 16];
  /** Ledges and stairs only go on stretches of ground at least this long (not on hill tops). */
  const MIN_LEDGE_SEGMENT = 6;
  /** The tricky obstacles and the spikes reach their most common after this many worlds. */
  const CHALLENGE_RAMP_WORLDS = 12;
  /** Each tier of a hill (or cliff) is this much higher: always within a single jump. */
  const HILL_STEP = [0.9, 1.3];
  /** Ground never rises more than this above the grass line. */
  const MAX_GROUND_HEIGHT = 2.6;
  /** Ground lower than this above the grass line is just flat. */
  const MIN_STEP = 0.6;
  /** The pit in front of a cliff going up is narrower, as he has to jump up as well as across. */
  const CLIFF_UP_PIT = [1.4, 2.1];
  /** Pits crossed on a ferry, on two bobbing stones, or on two crumbling stones. */
  const FERRY_PIT_WIDTH = [7, 9];
  const FERRY_WIDTH = 2.4;
  /** The ferry stops this far short of each edge (a step across). */
  const FERRY_EDGE_GAP = 0.3;
  const BOBBING_PIT_WIDTH = [5.5, 7];
  const CRUMBLING_PIT_WIDTH = [5, 6.5];
  /** Spikes: how often a spot on the ground gets them (first world, later worlds), and how wide. */
  const SPIKE_CHANCE = [0.22, 0.5];
  const SPIKE_WIDTH = [1.4, 2.2];
  const SPIKES_FROM_X = 14;
  /** Sky islands: how many (rounded), how wide, how far apart, and never before this x. */
  const ISLAND_COUNT = [4, 6.8];
  /**
   * Each island is built in one of these styles, never the same one twice in a row:
   *  - solid:   one big island
   *  - chain:   a row of small islands with hops between them, at slightly different heights
   *  - pattern: lots of tiny ledges in a shape (stairs up and down, a zigzag, an arch, a wave)
   * Each style has its own range of overall widths.
   */
  const ISLAND_STYLE_WIDTH = { solid: [7, 28], chain: [13, 26], pattern: [10, 18] };
  /** Chains: each small island this wide, this far apart (times the jump scale), and up to this much higher. */
  const CHAIN_PIECE_WIDTH = [2.6, 4.6];
  const CHAIN_GAP = [1.3, 2.0];
  const CHAIN_RISE = 1.0;
  /** Patterns: each tiny ledge this wide, this far apart (times the jump scale), and the shapes. */
  const PATTERN_LEDGE_WIDTH = [0.9, 1.5];
  const PATTERN_GAP = [1.0, 1.6];
  const PATTERN_SHAPES = ['stairs', 'zigzag', 'arch', 'wave'];
  /**
   * How high (above the island's height) each shape's ledges go, for t from 0 (first) to 1 (last).
   * Every shape starts at 0, where the trampoline drops the boy.
   */
  const PATTERN_HEIGHT = {
    stairs: t => 2.2 * (1 - Math.abs(t * 2 - 1)),
    zigzag: (t, index) => (index % 2) * 1.1,
    arch: t => 1.8 * Math.sin(t * Math.PI),
    wave: t => 0.6 - 0.6 * Math.cos(t * Math.PI * 3)
  };
  const ISLAND_SPACING = 10;
  const ISLANDS_FROM_X = 20;
  /**
   * They float this far above their trampoline (times the jump scale). A bounce alone goes ~4.5,
   * and a double jump at the top of it ~1.7 more, so the highest ones need both.
   */
  const ISLAND_RISE = [2.6, 5.0];
  /**
   * How thick the slab under the surface is (the tapering steps below add 80% more), never so
   * thick that the underside comes closer than ISLAND_HEADROOM to the ground below.
   */
  const ISLAND_THICKNESS = [0.3, 2.2];
  const ISLAND_HEADROOM = 1.7;
  /** Room taken by the surface tiles on top, and the share of the slab the tapering steps add. */
  const ISLAND_SURFACE_DEPTH = 0.5;
  const ISLAND_TAPER_SHARE = 0.8;
  /**
   * And at least this far above any ground under them, so he can walk underneath, and an ordinary
   * jump from below can't bump his head into the monsters up there.
   */
  const ISLAND_CLEARANCE = 3.2;
  const TRAMPOLINE_WIDTH = 2.2;
  /**
   * The trampoline stands this far in front of the island's near end (not under it), so he bounces
   * up beside it and drifts across onto it, instead of coming up through the monsters on top.
   */
  const TRAMPOLINE_GAP = 0.5;
  /** Share of the spots along the ground that get a trampoline (with a high ledge), outside the bouncy worlds. */
  const TRAMPOLINE_CHANCE = 0.14;
  /** The ice world's thin ice: every this-many-th obstacle is thin ice, over a pit this wide. */
  const THIN_ICE_EVERY = 3;
  const THIN_ICE_WIDTH = [2.4, 3.2];
  /** Each world's own trap: how many in a level (first world, later worlds), and how far apart at least. */
  const SPECIAL_TRAP_COUNT = [8, 14];
  const SPECIAL_TRAP_SPACING = 8;
  const SPECIAL_TRAPS_FROM_X = 16;
  /** How much clear ground each trap needs behind (to the left) and ahead (to the right) of its spot. */
  const SPECIAL_TRAP_SPACE = {
    flytrap: [1, 1], pendulum: [2, 2], thundercloud: [1.2, 1.2], quicksand: [0.3, 3.3],
    geyser: [1, 1], jawbreaker: [2.5, 2.5], meteor: [1.5, 1.5], laserGate: [0.8, 0.8],
    crystalArc: [0.6, 3.4], crusher: [1.4, 1.4], seaMine: [1, 1], spider: [1, 1], puffball: [1, 1],
    flamethrower: [3.5, 1], rift: [1, 1], airlockVent: [4, 1], bananaPeel: [0.6, 0.6], boulder: [1, 1],
    stoveBurner: [0.3, 2.5], speaker: [5.5, 1], tractorBeam: [1.2, 1.2]
  };
  /** Traps that are tall or come from above, kept out from under the sky islands (the rest may sit beneath them). */
  const TALL_TRAPS = new Set(['pendulum', 'thundercloud', 'geyser', 'laserGate', 'meteor', 'crusher', 'seaMine', 'spider', 'tractorBeam', 'boulder']);
  /** Monsters on each sky island: one per this many units of it (at least one, two on the bigger ones). */
  const ISLAND_UNITS_PER_MONSTER = 7;
  /** Monster Forge power at the first world, and how much it grows with each world visited. */
  const FIRST_POWER = 1;
  const POWER_PER_LEVEL = 0.55;
  const MAX_POWER = 10;
  const BOSS_FIRST_HP = 24;
  const BOSS_HP_PER_LEVEL = 1.2;
  const SKY_KINDS = ['nutling', 'thornback', 'gloomwing', 'jelly'];

  /**
   * Monsters that belong to no one world, so they may turn up anywhere: the mushroom, the Monster
   * Forge's mutants and the nutling. Every other monster is brought by a world, as its own creature
   * or its boss, and never turns up in a level before that world's (see metMonsters).
   */
  const EVERYWHERE_MONSTERS = Object.freeze(['mushroom', 'mutant', 'nutling']);
  /**
   * The first this-many levels' monsters stay behind there: from the next level on, none of them (nor
   * the mushroom and the nutling, there from the start) turn up again. Only the mutants, always new, go on.
   */
  const EARLY_LEVELS = 7;
  const EARLY_MONSTERS = Object.freeze(['mushroom', 'nutling']);
  /** A world's own monsters: its creatures and its boss. */
  const monstersOf = theme => [...((theme.natives && theme.natives.kinds) || []), ...(theme.boss ? [theme.boss.kind] : [])];

  /**
   * The monsters that may appear in a level, given the worlds played up to it (ids, in order, its own
   * last): the ones belonging to no world, those worlds' creatures and bosses, and any monster no
   * world claims. After EARLY_LEVELS worlds, those first worlds' monsters are out again (but never the
   * level's own).
   * @param {string[]} worldIds
   * @returns {(kind: string) => boolean}
   */
  function metMonsters(worldIds) {
    const met = new Set(EVERYWHERE_MONSTERS);
    worldIds.forEach(id => {
      const theme = THEMES.find(other => other.id === id);
      if (theme) monstersOf(theme).forEach(kind => met.add(kind));
    });
    if (worldIds.length > EARLY_LEVELS) {
      const kindsOf = ids => THEMES.filter(theme => ids.includes(theme.id)).flatMap(monstersOf);
      const later = kindsOf(worldIds.slice(EARLY_LEVELS));
      [...EARLY_MONSTERS, ...kindsOf(worldIds.slice(0, EARLY_LEVELS))]
        .filter(kind => !later.includes(kind))
        .forEach(kind => met.delete(kind));
    }
    const claimed = new Set([...EVERYWHERE_MONSTERS, ...THEMES.flatMap(monstersOf)]);
    return kind => met.has(kind) || !claimed.has(kind);
  }

  /**
   * Mutant tricks that a world brings: no mutant has them before that world's level. Neon Spell City
   * brings the laser beam, the Quantum Rift the blink (vanishing and popping up somewhere else).
   */
  const ABILITY_WORLDS = Object.freeze({ laser: 'neon', blink: 'rift' });

  /** The mutant abilities still locked after the worlds `worldIds` (in order, the level's own last). */
  function lockedAbilities(worldIds) {
    return Object.keys(ABILITY_WORLDS).filter(id => !worldIds.includes(ABILITY_WORLDS[id]));
  }

  /**
   * A level's monsters with any not met yet (see metMonsters) swapped for its world's own creature,
   * where they stood (or a mutant, in a world without one).
   */
  function withMetMonsters(enemies, theme, worldIds) {
    const isMet = metMonsters(worldIds);
    const stand = (theme.natives && theme.natives.kinds[0]) || 'mutant';
    return enemies.map(enemy => {
      if (isMet(enemy.kind)) return enemy;
      const { power, genome, ...rest } = enemy;
      return { ...rest, kind: stand };
    });
  }
  /** Share of a world's enemies that are its own creature (see `natives`). */
  const NATIVE_SHARE = 0.45;
  /**
   * The first levels are calmer: share of the full number of monsters in the 1st, 2nd, 3rd and 4th
   * level of an adventure. From the 5th level on, every level gets them all.
   */
  const EARLY_MONSTER_SHARE = [0.4, 0.55, 0.7, 0.85];


  /** How much higher and further the boy jumps in a world (low gravity). */
  function jumpScaleOf(theme) {
    const gravityScale = (theme.physics && theme.physics.gravityScale) || 1;
    return Math.min(1.8, 1 / gravityScale);
  }

  /**
   * The ground up to `until`: flat stretches broken up by obstacles. Plain pits, wide ones with a
   * stepping stone, cliffs (a pit with higher or lower ground across it), hills of one or two tiers
   * (raised islands where the ground isn't solid), and pits crossed only on a ferry, on bobbing
   * stones or on stones that crumble away under him. The tricky ones turn up more in later worlds.
   * @returns {{ground:Array<[number, number, number]>, platforms:object[], right:number}} right: where the ground ends
   */
  function rollGround({ random, between, reach, lift, challenge, solidSides, thinIce, until }) {
    const ground = [];
    const platforms = [];
    let height = 0;
    let right = between(13, 18);
    ground.push([-8, right, 0]);
    /** A segment of ground from `left`, `length` long. */
    const addGround = (left, length, segmentHeight) => {
      ground.push([left, left + length, segmentHeight]);
      right = left + length;
      height = segmentHeight;
    };
    const run = () => between(...SEGMENT_LENGTH);
    const rise = () => between(...HILL_STEP) * lift;
    const weights = {
      pit: 30,
      widePit: 12,
      cliff: 12,
      hill: 18,
      ferry: 7 + 7 * challenge,
      bobbing: 6 + 6 * challenge,
      crumbling: 6 + 8 * challenge
    };
    const total = Object.values(weights).reduce((sum, weight) => sum + weight, 0);
    const pickObstacle = () => {
      let roll = random() * total;
      for (const [kind, weight] of Object.entries(weights)) {
        roll -= weight;
        if (roll < 0) return kind;
      }
      return 'pit';
    };

    const ceiling = MAX_GROUND_HEIGHT * lift;
    let obstacleCount = 0;
    const tallestStep = HILL_STEP[1] * lift;
    while (right < until) {
      obstacleCount++;
      let kind = thinIce && obstacleCount % THIN_ICE_EVERY === 2 ? 'thinIce' : pickObstacle();
      // No room for a hill this high up: step back down instead
      if (kind === 'hill' && height + tallestStep > ceiling) kind = 'cliff';
      if (kind === 'widePit') {
        const pit = between(...WIDE_PIT_WIDTH) * reach;
        platforms.push({ x: right + pit / 2 - 1, y: height + between(1.0, 1.4) * lift, width: 2, essential: true });
        addGround(right + pit, run(), height);
      } else if (kind === 'cliff') {
        // Up when low, down when already high
        const goesUp = height + tallestStep <= ceiling && (height === 0 || random() < 0.5);
        if (goesUp) {
          addGround(right + between(...CLIFF_UP_PIT) * reach, run(), height + rise());
        } else {
          // A step too small to see is levelled off
          const lower = height - rise();
          addGround(right + between(...PIT_WIDTH) * reach, run(), lower < MIN_STEP ? 0 : lower);
        }
      } else if (kind === 'hill') {
        const base = height;
        const twoTiers = base + 2 * tallestStep <= ceiling && random() < 0.35 + 0.3 * challenge;
        const firstRise = rise();
        if (solidSides) {
          // Climb up a tier or two, then down the far side (or leap off it across a pit)
          addGround(right, between(3, 5), base + firstRise);
          if (twoTiers) {
            addGround(right, between(2.5, 4), base + firstRise + rise());
            addGround(right, between(2.5, 4), base + firstRise);
          }
          if (random() < 0.3) addGround(right + between(...PIT_WIDTH) * reach, run(), base);
          else addGround(right, run(), base);
        } else {
          // A raised island with a hop up onto it and a drop off the far side
          addGround(right + between(...CLIFF_UP_PIT) * reach, between(4, 6), base + firstRise);
          addGround(right + between(...PIT_WIDTH) * reach, run(), base);
        }
      } else if (kind === 'ferry') {
        // Too wide to jump: wait for the ferry and ride it over
        const pit = between(...FERRY_PIT_WIDTH) * reach;
        const travel = pit - 2 * FERRY_EDGE_GAP - FERRY_WIDTH;
        platforms.push({
          x: right + FERRY_EDGE_GAP, y: height, width: FERRY_WIDTH, essential: true,
          move: { dx: travel, dy: 0, period: 2.6 + travel * 0.35, phase: random() }
        });
        addGround(right + pit, run(), height);
      } else if (kind === 'bobbing') {
        // Two stones rising and sinking in turn: time each hop
        const pit = between(...BOBBING_PIT_WIDTH) * reach;
        const period = between(2.6, 3.2);
        [1, 2].forEach(step => platforms.push({
          x: right + (pit * step) / 3 - 0.9, y: height - 0.4, width: 1.8, essential: true,
          move: { dx: 0, dy: 1.6 * lift, period, phase: step === 1 ? 0 : 0.5 }
        }));
        addGround(right + pit, run(), height);
      } else if (kind === 'thinIce') {
        // Looks like solid ice, but it cracks and drops away under him: a pit is hiding beneath
        const pit = between(...THIN_ICE_WIDTH) * reach;
        platforms.push({ x: right, y: height, width: pit, essential: true, crumble: true, thinIce: true });
        addGround(right + pit, run(), height);
      } else if (kind === 'crumbling') {
        // Two stones that fall away soon after he lands: keep going!
        const pit = between(...CRUMBLING_PIT_WIDTH) * reach;
        [1, 2].forEach(step => platforms.push({
          x: right + (pit * step) / 3 - 0.75, y: height + 0.7, width: 1.5, essential: true, crumble: true
        }));
        addGround(right + pit, run(), height);
      } else {
        addGround(right + between(...PIT_WIDTH) * reach, run(), height);
      }
    }
    return { ground, platforms, right };
  }

  /**
   * Huge islands floating high above the course, so it feels like a second ground level up there.
   * Each one has a trampoline on the ground just in front of its near end to bounce up onto it, and solid
   * ground under its far end to drop back down to. They keep clear of the high route.
   * @returns {{islands:object[], trampolines:object[]}}
   */
  function rollSkyIslands({ ground, routes, arena, random, between, jumpScale }) {
    const islands = [];
    const pieces = [];
    const trampolines = [];
    const segmentAt = x => ground.find(([l, r]) => x >= l && x <= r);
    const keepClear = routes.map(route => [route.x - 4, route.x + 34]);
    const count = Math.round(between(...ISLAND_COUNT));
    let lastStyle = null;
    for (let attempt = 0; attempt < 60 && islands.length < count; attempt++) {
      const styles = Object.keys(ISLAND_STYLE_WIDTH).filter(style => style !== lastStyle);
      const style = styles[Math.floor(random() * styles.length)];
      const width = between(...ISLAND_STYLE_WIDTH[style]);
      const x = between(ISLANDS_FROM_X, arena.start - 8 - width);
      const end = x + width;
      if (keepClear.some(([clearLeft, clearRight]) => end > clearLeft && x < clearRight)) continue;
      if (islands.some(other => end > other.x - ISLAND_SPACING && x < other.x + other.width + ISLAND_SPACING)) continue;
      // Solid ground under the trampoline, and under the drop off the far end
      const padX = x - TRAMPOLINE_GAP - TRAMPOLINE_WIDTH;
      const padGround = segmentAt(padX - 0.3);
      if (!padGround || padGround[1] < padX + TRAMPOLINE_WIDTH + 0.3) continue;
      if (!ground.some(([l, r]) => l <= end - 0.5 && r >= end + 2.5)) continue;
      const padTop = (padGround[2] || 0) + 0.6;
      const y = padTop + between(...ISLAND_RISE) * jumpScale;
      const highestBelow = Math.max(0, ...ground.filter(([l, r]) => r > x && l < end).map(([, , h = 0]) => h));
      if (y - highestBelow < ISLAND_CLEARANCE) continue;
      // Thin decks and chunky slabs, as thick as the room underneath allows
      const roomForSlab = (y - highestBelow - ISLAND_SURFACE_DEPTH - ISLAND_HEADROOM) / (1 + ISLAND_TAPER_SHARE);
      const thickness = Math.max(ISLAND_THICKNESS[0], Math.min(roomForSlab, between(...ISLAND_THICKNESS)));
      const island = { x, y, width, style };
      island.pieces = buildIsland(island, thickness, random, between, jumpScale);
      islands.push(island);
      pieces.push(...island.pieces);
      trampolines.push({ x: padX, y: padTop, width: TRAMPOLINE_WIDTH, bouncy: true, essential: true, leadsTo: { x, y } });
      lastStyle = style;
    }
    return { islands, pieces, trampolines };
  }

  /**
   * The platforms of one sky island in its style (see ISLAND_STYLE_WIDTH). The first piece always
   * starts at the island's near end and height, where the trampoline drops the boy. Exactly one
   * piece is marked `heart` (a heart waits there).
   */
  function buildIsland({ x, y, width, style }, thickness, random, between, jumpScale) {
    if (style === 'solid') return [{ x, y, width, thickness, island: true, essential: true, heart: true }];
    const end = x + width;
    const pieces = [];
    if (style === 'chain') {
      let cursor = x;
      let pieceY = y;
      while (cursor < end - CHAIN_PIECE_WIDTH[0]) {
        const pieceWidth = Math.min(end - cursor, between(...CHAIN_PIECE_WIDTH));
        pieces.push({ x: cursor, y: pieceY, width: pieceWidth, thickness: Math.min(thickness, 0.9), island: true, essential: true });
        cursor += pieceWidth + between(...CHAIN_GAP) * jumpScale;
        // Up a little or back down, never lower than the island's height
        pieceY = y + random() * CHAIN_RISE;
      }
      pieces[Math.floor(pieces.length / 2)].heart = true;
      return pieces;
    }
    // A pattern of tiny ledges
    const shape = PATTERN_SHAPES[Math.floor(random() * PATTERN_SHAPES.length)];
    const ledges = [];
    let cursor = x;
    while (cursor < end) {
      const ledgeWidth = between(...PATTERN_LEDGE_WIDTH);
      ledges.push({ x: cursor, width: ledgeWidth });
      cursor += ledgeWidth + between(...PATTERN_GAP) * jumpScale;
    }
    ledges.forEach((ledge, index) => {
      const t = ledges.length === 1 ? 0 : index / (ledges.length - 1);
      pieces.push({ x: ledge.x, y: y + PATTERN_HEIGHT[shape](t, index), width: ledge.width, essential: true });
    });
    // The heart waits on the highest ledge
    pieces.reduce((best, piece) => (piece.y > best.y ? piece : best)).heart = true;
    return pieces;
  }

  /**
   * Where the world's own trap goes: spots on the ground with room around them, well apart, never
   * at the start, in the arena or by the high route's way up (nor under a sky island, if it's tall). Banana peels lie
   * a few steps before the edge of a pit (that's where slipping hurts).
   * @returns {Array<{x:number, height:number, left:number, right:number, phase:number}>}
   */
  function rollSpecialTraps({ kind, ground, routes, islands, trampolines, arena, random, between, challenge }) {
    const space = SPECIAL_TRAP_SPACE[kind];
    if (!space) return [];
    const [before, after] = space;
    const keepClear = [
      ...routes.map(route => [route.x - 4, route.x + 8]),
      ...(TALL_TRAPS.has(kind) ? islands.map(island => [island.x - 2, island.x + island.width + 2]) : []),
      ...trampolines.map(pad => [pad.x - 1.5, pad.x + pad.width + 1.5])
    ];
    const isClear = (from, to) => !keepClear.some(([clearLeft, clearRight]) => to > clearLeft && from < clearRight);
    const candidates = [];
    ground.forEach(([left, right, height = 0], index) => {
      const next = ground[index + 1];
      if (kind === 'bananaPeel') {
        const pitAhead = next && next[0] - right > 0.5;
        const x = right - between(2.5, 3.5);
        if (pitAhead && x - before > left && x > SPECIAL_TRAPS_FROM_X && x < arena.start - 6 && isClear(x - before, x + after)) {
          candidates.push({ x, height, left, right });
        }
        return;
      }
      const from = Math.max(left + before + 0.5, SPECIAL_TRAPS_FROM_X);
      const to = Math.min(right - after - 0.5, arena.start - 6);
      for (let x = from + random() * 2; x < to; x += between(3, 5)) {
        if (isClear(x - before, x + after)) candidates.push({ x, height, left, right });
      }
    });
    // Shuffle, then keep as many as wanted that are far enough apart
    for (let i = candidates.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
    }
    const wanted = Math.round(SPECIAL_TRAP_COUNT[0] + (SPECIAL_TRAP_COUNT[1] - SPECIAL_TRAP_COUNT[0]) * challenge);
    const chosen = [];
    candidates.forEach(spot => {
      if (chosen.length >= wanted) return;
      if (chosen.some(other => Math.abs(other.x - spot.x) < SPECIAL_TRAP_SPACING)) return;
      chosen.push({ ...spot, phase: random() });
    });
    return chosen.sort((a, b) => a.x - b.x);
  }

  /**
   * Spikes that pop out of the ground, on the longer flat stretches (never at the very start, by
   * the high route's way up or in the arena). Later worlds have more of them.
   */
  function rollSpikeTraps({ ground, routes, arena, random, between, challenge, keepClear: alsoClear = [] }) {
    const traps = [];
    const chance = SPIKE_CHANCE[0] + (SPIKE_CHANCE[1] - SPIKE_CHANCE[0]) * challenge;
    const keepClear = [...routes.map(route => [route.x - 1.5, route.x + 7]), ...alsoClear];
    ground.forEach(([left, right, height = 0]) => {
      const from = Math.max(left + 2.5, SPIKES_FROM_X);
      const to = Math.min(right - 2.5, arena.start - 4);
      for (let x = from + random() * 3; x + SPIKE_WIDTH[1] < to; x += between(5, 8)) {
        if (random() > chance) continue;
        const width = between(...SPIKE_WIDTH);
        if (keepClear.some(([clearLeft, clearRight]) => x + width > clearLeft && x < clearRight)) continue;
        traps.push({ x, width, height, period: between(2.8, 3.6), phase: random() });
      }
    });
    return traps;
  }

  /** Alien eggs (see Forest.AlienEggs) start this far into the level and stay this far from the arena. */
  const EGGS_FROM_X = 18;
  const EGGS_ARENA_GAP = 8;
  /** Eggs need this much flat ground either side of them. */
  const EGG_GROUND_MARGIN = 1.5;

  /**
   * Where a world's alien eggs sit (theme.eggs): on the ground every `every` units or so, sometimes
   * a pair side by side, never on a trap. They have their own random numbers (from the level's
   * seed), so the rest of a saved course comes out just as before.
   * @returns {Array<{x:number, height:number}>}
   */
  function rollEggs({ eggs, ground, arena, keepClear, seed }) {
    if (!eggs) return [];
    const random = createSeededRandom((seed ^ 0xe66e66) >>> 0);
    const between = (low, high) => low + random() * (high - low);
    const spots = [];
    const groundAt = x => ground.find(([left, right]) => x > left + EGG_GROUND_MARGIN && x < right - EGG_GROUND_MARGIN);
    const isClear = x => !keepClear.some(([left, right]) => x > left - 1 && x < right + 1);
    const end = arena.start - EGGS_ARENA_GAP;
    let x = EGGS_FROM_X + between(0, 6);
    while (x < end) {
      // A spot over a pit or on a trap moves on to the next clear bit of ground
      let spot = x;
      while (spot < end && (!groundAt(spot) || !isClear(spot))) spot += 0.5;
      if (spot >= end) break;
      const segment = groundAt(spot);
      spots.push({ x: spot, height: segment[2] || 0 });
      x = spot + between(...eggs.every);
      // Now and then a second one right next to it
      const twin = spot + between(1.1, 1.5);
      if (random() < eggs.pairChance && groundAt(twin) === segment && isClear(twin)) spots.push({ x: twin, height: segment[2] || 0 });
    }
    return spots;
  }

  /**
   * Roll a course: ground with pits, ledges and stairs, a high route, and the enemies.
   * @param {object} theme an entry of THEMES
   * @param {() => number} random
   * @param {number} jumpScale
   * @param {number} position how many worlds came before this one in the adventure
   * @param {boolean} solidSides the ground is solid earth all the way down (false: floating
   *   branches, clouds or rainbows, which only get raised islands, never hills)
   * @param {number} seed the level's seed (for the parts with random numbers of their own)
   */
  function rollCourse(theme, random, jumpScale, position, solidSides, seed) {
    const between = (low, high) => low + random() * (high - low);
    const pick = list => list[Math.floor(random() * list.length)];
    // Pits widen with the boy's reach (low gravity) and shrink against a headwind
    const reach = theme.hazard === 'wind' ? 0.85 : Math.min(1.35, Math.sqrt(jumpScale));
    // Ledges sit higher where he jumps higher
    const lift = Math.min(1.4, Math.sqrt(jumpScale));
    const arenaTarget = Math.round(between(...ARENA_START_RANGE));

    const challenge = Math.min(1, position / CHALLENGE_RAMP_WORLDS);
    const { ground, platforms, right } = rollGround({
      random, between, reach, lift, challenge, solidSides, thinIce: theme.trap === 'thinIce',
      until: arenaTarget - SEGMENT_LENGTH[1]
    });
    // One more pit, then the flat ground of the arena
    const lastLeft = right + between(PIT_WIDTH[0], 3.0) * reach;
    const arenaStart = Math.max(arenaTarget, lastLeft + 6);
    const arena = { start: arenaStart, end: arenaStart + ARENA_WIDTH };
    ground.push([lastLeft, arena.end + 8, 0]);

    // Ledges, stairs and bounce pads along the longer stretches of ground
    const bouncy = Boolean(theme.layout && theme.layout.bouncy);
    ground.forEach(([segmentLeft, segmentRight, height = 0], index) => {
      if (segmentRight - segmentLeft < MIN_LEDGE_SEGMENT) return;
      // Nothing may hang over the hill rising at the end of this stretch
      const next = ground[index + 1];
      const risesAfter = next && Math.abs(next[0] - segmentRight) < 0.01 && (next[2] || 0) > height;
      const to = Math.min(segmentRight - (risesAfter ? 3 : 0), arena.start - 3);
      let x = Math.max(segmentLeft + 1.2, 7) + random() * 2;
      while (x < to - 3) {
        const roll = random();
        if (roll < (bouncy ? 0.25 : TRAMPOLINE_CHANCE) && x + 7 < to) {
          platforms.push({ x, y: height + 0.6, width: 2.2, bouncy: true });
          platforms.push({ x: x + 3.4, y: height + 4.4 * lift, width: 3 });
          x += 6.4 + between(3, 5);
        } else if (roll < 0.5) {
          const width = between(2.5, 3.5);
          platforms.push({ x, y: height + between(1.4, 1.8) * lift, width });
          x += width + between(3, 6);
        } else if (roll < 0.72 && x + 9 < to + 2) {
          const steps = random() < 0.5 ? 2 : 3;
          for (let step = 0; step < steps; step++) platforms.push({ x: x + step * 3.6, y: height + (1.5 + step * 1.5) * lift, width: 2.5 });
          x += steps * 3.6 + between(3, 5);
        } else {
          x += between(3, 6);
        }
      }
    });

    // A high route in each half of the level, starting from solid ground (well apart, so they never overlap)
    const routes = [];
    const half = arena.start / 2;
    const halves = [[8, half - 10], [half + 12, arena.start - 24]];
    halves.forEach(([from, to]) => {
      const routeGround = ground.filter(([l, r, h = 0]) => h === 0 && r - l >= 7 && l > from && r < to);
      if (routeGround.length === 0) return;
      const [l, r] = pick(routeGround);
      const climb = random() < 0.5 ? 'tower' : 'lift';
      routes.push({
        x: l + 1 + random() * (r - l - 6.4),
        height: climb === 'lift' ? Math.round(between(9, 11) * lift) : between(6, 7.5) * lift,
        length: 16,
        climb
      });
    });

    // Huge islands in the sky; ledges that would crowd them make way
    const { islands, pieces, trampolines } = rollSkyIslands({ ground, routes, arena, random, between, jumpScale });
    const skyPlatforms = [...pieces, ...trampolines];
    const roomyPlatforms = platforms.filter(platform => platform.essential || !islands.some(island => isCrowding(platform, island)));
    platforms.length = 0;
    platforms.push(...roomyPlatforms, ...skyPlatforms);

    const specialTraps = rollSpecialTraps({ kind: theme.trap, ground, routes, islands, trampolines, arena, random, between, challenge });
    const keepClear = [
      ...trampolines.map(pad => [pad.x - 1, pad.x + pad.width + 1]),
      ...specialTraps.map(spot => {
        const [before, after] = SPECIAL_TRAP_SPACE[theme.trap];
        return [spot.x - before - 1, spot.x + after + 1];
      })
    ];
    const traps = rollSpikeTraps({ ground, routes, arena, random, between, challenge, keepClear });
    const eggs = rollEggs({
      eggs: theme.eggs, ground, arena, seed,
      keepClear: [...keepClear, ...traps.map(trap => [trap.x, trap.x + trap.width])]
    });

    // Enemies, only over solid ground, getting stronger towards the arena and with every world
    const enemies = [];
    const basePower = FIRST_POWER + Math.floor(position * POWER_PER_LEVEL);
    const monsterShare = position < EARLY_MONSTER_SHARE.length ? EARLY_MONSTER_SHARE[position] : 1;
    // Some worlds are crawling with their own creatures (spiders on the rainbow, crawlers on the ship)
    const natives = theme.natives || null;
    // Only monsters already met by this world (its place in the usual run order)
    const isMet = metMonsters([...RUN_ORDER.slice(0, position), theme.id]);
    // (after the early levels, whose monsters stay behind: the creatures of the worlds since then)
    const earlyKinds = SKY_KINDS.filter(isMet);
    const sinceThen = THEMES.filter(other => RUN_ORDER.slice(EARLY_LEVELS, position).includes(other.id));
    const skyKinds = earlyKinds.length ? earlyKinds : sinceThen.flatMap(other => (other.natives ? other.natives.kinds : []));
    const hasMushrooms = isMet('mushroom');
    const rollEnemy = x => {
      const roll = random();
      if (roll < 0.08 && hasMushrooms) return { kind: 'mushroom', x };
      if (roll < 0.36 && skyKinds.length) return { kind: pick(skyKinds), x };
      return { kind: 'mutant', x, power: Math.min(MAX_POWER, basePower + Math.floor((x / arena.start) * 2.5)) };
    };
    // Fewer monsters in the first levels: they stand further apart
    for (let x = between(12, 16); x < arena.start - 4; x += between(6, 9) / monsterShare) {
      if (!ground.some(([l, r]) => x > l + 1 && x < r - 1)) continue;
      const entry = rollEnemy(x);
      // The ones under a sky island stay down on the ground
      if (islands.some(island => x > island.x - 1 && x < island.x + island.width + 1)) entry.allowLedges = false;
      enemies.push(entry);
    }
    // Every sky island has monsters of its own (fewer in the first levels, but always at least one).
    // A chain's monsters stand on its small islands; the tiny ledges of a pattern have none.
    islands.forEach(island => {
      if (island.style === 'pattern') return;
      const fullCount = Math.max(island.width >= 12 ? 2 : 1, Math.round(island.width / ISLAND_UNITS_PER_MONSTER));
      const count = Math.max(1, Math.round(fullCount * monsterShare));
      if (island.style === 'chain') {
        // Never on the first small island, where the boy lands
        const spots = island.pieces.slice(1);
        const used = Math.min(count, spots.length);
        for (let i = 0; i < used; i++) {
          const piece = spots[Math.floor(((i + 0.5) * spots.length) / used)];
          enemies.push({ ...rollEnemy(piece.x + piece.width / 2), allowLedges: true });
        }
        return;
      }
      for (let i = 0; i < count; i++) {
        const x = island.x + 2 + ((island.width - 4) * (i + 0.5)) / count;
        enemies.push({ ...rollEnemy(x), allowLedges: true });
      }
    });
    // Then a fixed share of them, picked at random, become the world's own creatures (so a level
    // never ends up with just one or two of them by bad luck)
    if (natives) {
      const order = enemies.map((_, index) => index);
      for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
      }
      order.slice(0, Math.round(enemies.length * natives.share)).forEach(index => {
        const { x, allowLedges } = enemies[index];
        enemies[index] = { kind: pick(natives.kinds), x, ...(allowLedges !== undefined ? { allowLedges } : {}) };
      });
    }
    enemies.sort((a, b) => a.x - b.x);

    return { ground, platforms, routes, traps, specialTraps, eggs, enemies, arena };
  }

  /** How high the boy gets with one plain jump (no double jump), at normal gravity. */
  const SINGLE_JUMP_HEIGHT = 1.6;
  /** A trampoline keeps this far out from under any ledge it can't share. */
  const TRAMPOLINE_CLEARANCE = 0.4;

  /**
   * Trampolines never sit under a ledge the boy can't reach with a single jump (it gets in the way
   * of bouncing): each one moves sideways, just clear of it, staying on its own stretch of ground.
   * One that can't move is dropped; if the level needs it, the ledges over it are dropped instead.
   */
  function clearTrampolines(platforms, ground, jumpScale) {
    const reach = SINGLE_JUMP_HEIGHT * jumpScale;
    const blockersOver = (pad, x) => platforms.filter(other => !other.bouncy && other !== pad
      && other.y > pad.y && other.y - (pad.y - 0.6) > reach
      && other.x < x + pad.width + TRAMPOLINE_CLEARANCE && other.x + other.width > x - TRAMPOLINE_CLEARANCE);
    const onSameGround = (pad, x) => ground.some(([left, right, height = 0]) => Math.abs(height + 0.6 - pad.y) < 0.01
      && left <= x - 0.3 && right >= x + pad.width + 0.3);
    const dropped = new Set();
    platforms.forEach(pad => {
      if (!pad.bouncy) return;
      const blockers = blockersOver(pad, pad.x);
      if (blockers.length === 0) return;
      // Just past either end of what's above it, the nearer that works
      const candidates = blockers.flatMap(other => [other.x - TRAMPOLINE_CLEARANCE - pad.width - 0.01, other.x + other.width + TRAMPOLINE_CLEARANCE + 0.01])
        .filter(x => onSameGround(pad, x) && blockersOver(pad, x).length === 0)
        .sort((a, b) => Math.abs(a - pad.x) - Math.abs(b - pad.x));
      if (candidates.length > 0) pad.x = candidates[0];
      else if (!pad.essential) dropped.add(pad);
      // A trampoline the level needs stays: the ledges over it make way instead (if they can)
      else blockers.filter(other => !other.essential).forEach(other => dropped.add(other));
    });
    return platforms.filter(platform => !dropped.has(platform));
  }

  /**
   * Add the high routes (dropping any ledge that would crowd them, never a stepping stone) and lay
   * out the coins.
   */
  function finishLevel(level, random) {
    const jumpScale = jumpScaleOf(level);
    const routePlatforms = [];
    const routeCoins = [];
    const routeStashes = [];
    level.routes.forEach(route => {
      const built = buildHighRoute(route, jumpScale, level.arena.start, random);
      routePlatforms.push(...built.platforms);
      routeStashes.push(built.platforms[built.platforms.length - 1]);
      routeCoins.push(...built.coins);
    });
    const kept = level.platforms.filter(platform => platform.essential || !routePlatforms.some(other => isCrowding(platform, other)))
      .map(platform => (platform.bouncy ? { ...platform } : platform));
    const cleared = new Set(clearTrampolines([...kept, ...routePlatforms], level.ground, jumpScale));
    const keptClear = kept.filter(platform => cleared.has(platform));
    const coins = [...autoCoins({ ...level, platforms: keptClear }, jumpScale), ...routeCoins];
    const allPlatforms = [...keptClear, ...routePlatforms].map(platform => animatePlatform(platform, level.layout, random));
    const heartSpots = placeHearts(level, routeStashes);
    return Object.freeze({ ...level, platforms: allPlatforms, coins, heartSpots });
  }

  /** Hearts along the ground: one in each of this many stretches of the course. */
  const GROUND_HEARTS = 8;

  /**
   * Where hearts wait to be picked up: one on every sky island, the stash at the end of the
   * high routes, and a few spread out along safe ground. Sorted from the start of the level.
   */
  function placeHearts(level, routeStashes) {
    const spots = level.platforms.filter(platform => platform.heart)
      .map(island => ({ x: island.x + island.width / 2, y: island.y }));
    routeStashes.forEach(stash => spots.push({ x: stash.x + stash.width / 2, y: stash.y }));
    const groundSegments = [...level.ground].sort((a, b) => a[0] - b[0]);
    for (let i = 1; i <= GROUND_HEARTS; i++) {
      const wanted = (level.arena.start * i) / (GROUND_HEARTS + 1);
      const segment = groundSegments.find(([, right]) => right - 1.5 > wanted) || groundSegments[0];
      const x = Math.max(segment[0] + 1.5, wanted);
      spots.push({ x, y: segment[2] || 0 });
    }
    return spots.sort((a, b) => a.x - b.x);
  }

  /** Still ledges in the rising world float up (and pop back down); on the concert stage they bob to the beat. */
  const RISE_DISTANCE = 1.4;
  const RISE_PERIOD = [3.5, 5.5];
  const BEAT_BOB_HEIGHT = 0.22;

  function animatePlatform(platform, layout, random) {
    if (!layout || platform.move || platform.bouncy || platform.crumble || platform.island || platform.arenaLedge) return platform;
    if (layout.rising) {
      return { ...platform, move: { rise: RISE_DISTANCE, period: RISE_PERIOD[0] + random() * (RISE_PERIOD[1] - RISE_PERIOD[0]), phase: random() } };
    }
    if (layout.beat) {
      // One bob every two beats, alternating ledges moving in opposite directions
      const period = (60 / layout.beat) * 2;
      return { ...platform, y: platform.y - BEAT_BOB_HEIGHT / 2, move: { dx: 0, dy: BEAT_BOB_HEIGHT, period, phase: random() < 0.5 ? 0 : 0.5 } };
    }
    return platform;
  }

  /** A fresh random seed for a level. */
  function randomSeed() {
    return Math.floor(Math.random() * 0x7fffffff);
  }

  /**
   * The ledges of a boss arena, as [x, height, width]: one of ARENA_LAYOUTS, maybe mirrored, every
   * ledge nudged and stretched a little. It has its own random numbers (from the level's seed), so
   * the rest of a saved course comes out just as before.
   */
  function rollArenaLedges(seed) {
    const random = createSeededRandom((seed ^ 0x5eed1e) >>> 0);
    const between = (low, high) => low + random() * (high - low);
    const layout = ARENA_LAYOUTS[Math.floor(random() * ARENA_LAYOUTS.length)];
    const mirrored = random() < 0.5;
    return layout.map(([x, y, width]) => {
      const newWidth = width * between(...ARENA_WIDTH_SCALE);
      // Stretch around the ledge's middle, then nudge it
      let left = x + (width - newWidth) / 2 + between(-ARENA_JITTER_X, ARENA_JITTER_X);
      if (mirrored) left = ARENA_WIDTH - left - newWidth;
      left = Math.max(ARENA_EDGE_MARGIN, Math.min(ARENA_WIDTH - ARENA_EDGE_MARGIN - newWidth, left));
      return [left, y + between(-ARENA_JITTER_Y, ARENA_JITTER_Y), newWidth];
    });
  }

  /**
   * Lay out a world as a playable level.
   * @param {object} theme an entry of Forest.Levels.themes
   * @param {object} [options]
   * @param {number} [options.position] how many worlds came before it in this adventure (0 = first)
   * @param {number} [options.seed] the same seed always gives the same course
   */
  function generate(theme, { position = 0, seed = randomSeed() } = {}) {
    const random = createSeededRandom(seed);
    const solidSides = !Forest.LevelScenery || Forest.LevelScenery.hasSolidGround(theme.theme);
    const course = rollCourse(theme, random, jumpScaleOf(theme), position, solidSides, seed);
    // Every world is guarded by its own boss, with its own signature power (see Forest.BossPowers)
    const boss = theme.boss && {
      ...theme.boss,
      hp: Math.round(BOSS_FIRST_HP + position * BOSS_HP_PER_LEVEL),
      x: course.arena.start + BOSS_OFFSET
    };
    const arenaLift = Math.min(1.4, Math.sqrt(jumpScaleOf(theme)));
    const arenaLedges = rollArenaLedges(seed).map(([x, y, width]) => ({ x: course.arena.start + x, y: y * arenaLift, width, essential: true, arenaLedge: true }));
    return finishLevel({
      ...theme, ...course, platforms: [...course.platforms, ...arenaLedges], number: position + 1, seed, playerStartX: 2, boss,
      // Mutant abilities a world still to come (in the usual run order) brings
      lockedAbilities: lockedAbilities([...RUN_ORDER.slice(0, position), theme.id])
    }, random);
  }

  /**
   * The order of an adventure: the forest first, then the fantasy worlds, the sci-fi ones and the
   * strange ones. Each family goes from gentle to tough: plain ground before slippery ground, low
   * gravity and lava, and it ends on its strongest boss. A world missing from this list goes at the end.
   */
  const RUN_ORDER = [
    'forest',
    // Fantasy
    'candy', 'treetops', 'dungeon', 'desert', 'ice', 'volcano', 'moon',
    // Sci-fi
    'fae', 'crystal', 'atlantis', 'neon', 'clockwork', 'mechKeep', 'rift', 'station',
    // Strange
    'noir', 'rainbow', 'kitchen', 'mothership', 'rising', 'concert'
  ];

  function shuffle(list) {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }

  /** The worlds in order (as indices into themes) for a new adventure: see RUN_ORDER. */
  function createRun() {
    const indexOf = id => THEMES.findIndex(theme => theme.id === id);
    const order = RUN_ORDER.map(indexOf).filter(index => index >= 0);
    const rest = THEMES.map((_, index) => index).filter(index => !order.includes(index));
    return [...order, ...shuffle(rest)];
  }

  // ==========================================
  // The worlds
  // ==========================================
  const THEMES = [
    {
      id: 'forest',
      natives: { kinds: ['mossling'], share: NATIVE_SHARE },
      trap: 'flytrap',
      trapHint: 'Snapping flytraps bite anyone who walks into them. Jump over!',
      name: 'THE WHISPERING FOREST',
      icon: '🌲',
      flavor: 'Hop the gaps, grab the coins, and find out what rules these woods!',
      theme: 'forest',
      boss: { kind: 'jelly', signature: 'lightning', name: 'KING THUNDER JELLY', flavor: 'A giant jelly crackling with lightning!', tip: 'Jump when it lands!', sizeScale: 1.4 }
    },
    {
      id: 'dungeon',
      natives: { kinds: ['bonerattler'], share: NATIVE_SHARE },
      trap: 'pendulum',
      trapHint: 'Giant axes swing from the ceiling. Walk under them, but time your jumps!',
      name: 'THE SUNKEN DUNGEON',
      icon: '🏰',
      flavor: 'Torchlit halls and bottomless pits. Something big is smouldering below...',
      theme: 'dungeon',
      boss: { kind: 'golem', signature: 'meteorRain', name: 'THE CINDER GOLEM', flavor: 'A blazing giant crashes down!', tip: 'Smash its fireballs!', sizeScale: 0.98 }
    },
    {
      id: 'treetops',
      natives: { kinds: ['puffwing'], share: NATIVE_SHARE },
      trap: 'thundercloud',
      trapHint: 'Thunderclouds flicker before lightning strikes.',
      name: 'THE CLOUD CANOPY',
      icon: '☁️',
      flavor: 'High above the forest, branch to branch and cloud to cloud. Don\'t look down!',
      theme: 'treetops',
      boss: { kind: 'gloomwing', signature: 'sleepDust', name: 'THE GLOOMWING QUEEN', flavor: 'The mother of all moths rules the sky!', tip: 'Strike as she dives!', sizeScale: 2.15 }
    },
    {
      id: 'desert',
      natives: { kinds: ['tumblecritter'], share: NATIVE_SHARE },
      trap: 'quicksand',
      trapHint: 'Quicksand slows you down, and pulls you under if you don\'t get out!',
      name: 'THE SCORCHING DUNES',
      icon: '🏜️',
      flavor: 'Blazing sun and endless dunes. Find some shade before the heat gets you!',
      theme: 'desert',
      hazard: 'wind',
      boss: { kind: 'thornback', signature: 'burrowSpikes', name: 'THE DUNE THORNBACK', flavor: 'A colossal beetle bursts from the sand!', tip: 'Jump its charge!', sizeScale: 1.95 }
    },
    {
      id: 'ice',
      natives: { kinds: ['penguin'], share: NATIVE_SHARE },
      trap: 'thinIce',
      trapHint: 'Thin ice cracks under your feet and drops you into the pit below.',
      name: 'THE FROZEN PEAKS',
      icon: '❄️',
      flavor: 'A silent night under the aurora. The ice is slippery: you can\'t stop on a dime!',
      theme: 'ice',
      physics: { slippery: true },
      boss: { kind: 'penguin', signature: 'icicles', name: 'THE FROST BEHEMOTH', flavor: 'Something enormous wakes beneath the snow!', sizeScale: 2.86 }
    },
    {
      id: 'volcano',
      natives: { kinds: ['emberimp'], share: NATIVE_SHARE },
      trap: 'geyser',
      trapHint: 'Lava geysers bubble, then blast up out of the rock.',
      name: 'THE MOLTEN CORE',
      icon: '🌋',
      flavor: 'Rivers of lava and fire raining from the sky. Smash the lava bombs!',
      theme: 'volcano',
      hazard: 'lavaBombs',
      boss: { kind: 'emberimp', signature: 'eruption', name: 'THE EMBER IMP OVERLORD', flavor: 'The biggest imp of the volcano rains fire from above!', tip: 'Keep moving!', sizeScale: 2.44 }
    },
    {
      id: 'candy',
      natives: { kinds: ['gummy'], share: NATIVE_SHARE },
      trap: 'jawbreaker',
      trapHint: 'Giant jawbreakers roll back and forth. Jump over them!',
      name: 'THE CANDY KINGDOM',
      icon: '🍭',
      flavor: 'Sweet as can be... and full of teeth. Bounce on the marshmallows!',
      theme: 'candy',
      layout: { bouncy: true },
      boss: { kind: 'teddy', signature: 'shockwave', name: 'THE GIANT TEDDY', flavor: 'A teddy bear the size of a house... and it stomps!', tip: 'Jump its cupcakes!', sizeScale: 3.12 }
    },
    {
      id: 'moon',
      natives: { kinds: ['craterbunny'], share: NATIVE_SHARE },
      trap: 'meteor',
      trapHint: 'Meteors fall where the red marks flash. Step aside!',
      name: 'THE SILENT MOON',
      icon: '🌙',
      flavor: 'The Earth hangs overhead. Gravity is weak here: float across the craters!',
      theme: 'moon',
      physics: { gravityScale: 0.55 },
      boss: { kind: 'craterbunny', signature: 'blackHole', name: 'THE STAR DEVOURER', flavor: 'A monster from beyond the stars!', sizeScale: 2.86 }
    },
    // --- Future meets fantasy ---
    {
      id: 'neon',
      natives: { kinds: ['glitchcat'], share: NATIVE_SHARE },
      trap: 'laserGate',
      trapHint: 'Laser gates blink before they switch on.',
      name: 'NEON SPELL CITY',
      icon: '🌃',
      flavor: 'Wizard towers and hover-lights under a synthwave sun. The streets hum with magic!',
      theme: 'neon',
      future: true,
      boss: { kind: 'glitchcat', signature: 'laserSweep', name: 'THE NEON WYRM', flavor: 'A glowing dragon made of pure electric spellfire!', sizeScale: 2.86 }
    },
    {
      id: 'crystal',
      natives: { kinds: ['shardback'], share: NATIVE_SHARE },
      trap: 'crystalArc',
      trapHint: 'Electric arcs crackle between the crystals. Hop over them!',
      name: 'THE CIRCUIT CRYSTAL CAVES',
      icon: '💎',
      flavor: 'Enchanted crystals wired with ancient circuits. They hum and glow in the dark.',
      theme: 'crystal',
      future: true,
      boss: { kind: 'shardback', signature: 'crystalFan', name: 'THE SHARDBACK COLOSSUS', flavor: 'A giant armadillo of living crystal uncurls!', tip: 'Dodge its shards!', sizeScale: 2.54 }
    },
    {
      id: 'clockwork',
      natives: { kinds: ['windupmouse'], share: NATIVE_SHARE },
      trap: 'crusher',
      trapHint: 'Pistons shake, then slam down. Run under while they rise!',
      name: 'THE CLOCKWORK SKY CITADEL',
      icon: '⚙️',
      flavor: 'A brass citadel floating on steam and sorcery. Mind the steam gusts!',
      theme: 'clockwork',
      future: true,
      hazard: 'wind',
      boss: { kind: 'windupmouse', signature: 'gearBombs', name: 'THE CLOCKWORK MOUSE KING', flavor: 'A wind-up mouse the size of a house!', tip: 'Jump its charge!', sizeScale: 2.54 }
    },
    {
      id: 'atlantis',
      natives: { kinds: ['jetsquid'], share: NATIVE_SHARE },
      trap: 'seaMine',
      trapHint: 'Sea mines bob up and down on their chains. Boom!',
      name: 'TECHNO-ATLANTIS',
      icon: '🔱',
      flavor: 'A sunken city of glass domes and sea magic. Down here you float with every jump!',
      theme: 'atlantis',
      future: true,
      physics: { gravityScale: 0.75 },
      boss: { kind: 'jetsquid', signature: 'tidalWave', name: 'THE ABYSSAL JET SQUID', flavor: 'The city\'s guardian jets out of the deep!', tip: 'Duck its dives!', sizeScale: 2.34 }
    },
    {
      id: 'fae',
      natives: { kinds: ['pixie'], share: NATIVE_SHARE },
      trap: 'puffball',
      trapHint: 'Spore puffballs make you dizzy: left and right swap round!',
      name: 'THE HOLO FAE GARDEN',
      icon: '🍄',
      flavor: 'Glowing mushrooms and hologram fairies. Bounce on the springy caps!',
      theme: 'fae',
      future: true,
      layout: { bouncy: true },
      boss: { kind: 'pixie', signature: 'starfall', name: 'THE HOLO PIXIE QUEEN', flavor: 'Wings of light and a temper to match!', tip: 'Dodge her stars!', sizeScale: 2.34 }
    },
    {
      id: 'mechKeep',
      natives: { kinds: ['drakeling'], share: NATIVE_SHARE },
      trap: 'flamethrower',
      trapHint: 'Flamethrowers fire back along the floor. Jump the flames!',
      name: 'THE MECH DRAGON KEEP',
      icon: '🐉',
      flavor: 'A steel castle guarded by dragon drones and thieving robot birds. Guard your coins!',
      theme: 'mechKeep',
      future: true,
      hazard: 'lavaBombs',
      boss: { kind: 'drakeling', signature: 'flameBreath', keepDistance: 3.5, name: 'THE DRAKELING WARLORD', flavor: 'The keep\'s biggest dragon drone, all steel and fire!', sizeScale: 2.54 }
    },
    {
      id: 'rift',
      natives: { kinds: ['blinkwisp'], share: NATIVE_SHARE },
      trap: 'rift',
      trapHint: 'Step into a rift and it throws you back the way you came.',
      name: 'THE QUANTUM RIFT',
      icon: '🌀',
      flavor: 'Floating islands torn from time. Gravity glitches here: soar across the void!',
      theme: 'rift',
      future: true,
      physics: { gravityScale: 0.6 },
      boss: { kind: 'blinkwisp', signature: 'voidStep', flyingMinionShare: 0.5, name: 'THE VOID KNIGHT', flavor: 'A warrior from between the worlds steps through the portal!', sizeScale: 2.86 }
    },
    {
      id: 'station',
      natives: { kinds: ['drone'], share: NATIVE_SHARE },
      trap: 'airlockVent',
      trapHint: 'Airlock vents blast you backwards when the lamp flashes.',
      name: 'THE STARWIZARD STATION',
      icon: '🛸',
      flavor: 'An orbital tower of rune engines. The decks are polished slick: careful how you stop!',
      theme: 'station',
      future: true,
      physics: { slippery: true },
      boss: { kind: 'drone', signature: 'spellCircles', name: 'THE COSMIC ARCHMAGE', flavor: 'The station\'s mad wizard-machine wakes!', tip: 'Dodge its spells!', sizeScale: 2.86 }
    },
    // --- The strange worlds ---
    {
      id: 'noir',
      natives: { kinds: ['piebandit'], share: NATIVE_SHARE },
      trap: 'bananaPeel',
      trapHint: 'Watch out for banana peels!',
      name: 'THE SILENT FILM',
      icon: '🎞️',
      flavor: 'You fell into an old cartoon. Everything is black and white... even you!',
      theme: 'noir',
      screen: 'noir',
      boss: { kind: 'piebandit', signature: 'inkFlood', name: 'THE PIE BANDIT KING', flavor: 'The biggest villain in the picture!', tip: 'Dodge the pies and the ink!', sizeScale: 2.73 }
    },
    {
      id: 'mothership',
      trap: 'tractorBeam',
      trapHint: 'Tractor beams lift you up to a zapping saucer. Get out of the light!',
      name: 'THE ALIEN MOTHERSHIP',
      icon: '👽',
      flavor: 'Beamed aboard! The corridors are crawling with acid-spitting crawlers. Mind the eggs!',
      theme: 'mothership',
      future: true,
      natives: { kinds: ['crawler'], share: 0.55 },
      // Alien eggs on the deck hatch little crawlers as the boy comes near (see Forest.AlienEggs)
      eggs: { every: [14, 22], pairChance: 0.35 },
      boss: { kind: 'crawler', signature: 'broodEggs', name: 'THE HIVE QUEEN', flavor: 'The mother of all crawlers skitters out of the dark!', tip: 'Jump her dash!', sizeScale: 2.54 }
    },
    {
      id: 'rainbow',
      trap: 'spider',
      trapHint: 'Spiders drop down on their threads.',
      name: 'THE RAINBOW OF WEBS',
      icon: '🌈',
      flavor: 'Run along a rainbow above the clouds. Spiders drop in on silk threads!',
      theme: 'rainbow',
      layout: { bouncy: true },
      natives: { kinds: ['spider'], share: 0.55 },
      boss: { kind: 'spider', signature: 'prismBeams', name: 'THE PRISM WIDOW', flavor: 'A colossal spider spins down from the rainbow!', tip: 'Dodge her pounce!', sizeScale: 2.47 }
    },
    {
      id: 'rising',
      natives: { kinds: ['puffer'], share: NATIVE_SHARE },
      trap: 'boulder',
      trapHint: 'Boulders shoot up out of the cracks in the ground.',
      name: 'THE WORLD THAT FALLS UP',
      icon: '🎈',
      flavor: 'Houses, cows, ledges... everything here is floating up into the sky!',
      theme: 'rising',
      physics: { gravityScale: 0.8 },
      layout: { rising: true },
      boss: { kind: 'puffer', signature: 'gravitySteal', name: 'THE GRAVITY THIEF', flavor: 'It stole the world\'s gravity, and now it wants yours!', sizeScale: 2.86 }
    },
    {
      id: 'kitchen',
      natives: { kinds: ['pepper'], share: NATIVE_SHARE },
      trap: 'stoveBurner',
      trapHint: 'Stove burners glow orange, then red hot. Off you hop!',
      name: 'THE GIANT\'S KITCHEN',
      icon: '🍪',
      flavor: 'You\'ve shrunk to the size of a crumb! Duck the giant\'s spatula!',
      theme: 'kitchen',
      hazard: 'lavaBombs',
      bombStyle: { colorIndex: 2 },
      layout: { bouncy: true },
      boss: { kind: 'pepper', signature: 'sizzle', name: 'THE GREAT HOT PEPPER', flavor: 'The spiciest thing in the kitchen! It hops, it scorches, it sizzles!', sizeScale: 2.54 }
    },
    {
      id: 'concert',
      trap: 'speaker',
      trapHint: 'Speakers blast shockwaves along the floor. Jump the beat!',
      name: 'THE OCTOPUS ROCK CONCERT',
      icon: '🐙',
      flavor: 'An octopus band is rocking the stage! Bounce on the speakers and ride the beat!',
      theme: 'concert',
      layout: { bouncy: true, beat: 140 },
      natives: { kinds: ['octorocker'], share: 0.45 },
      boss: { kind: 'octorocker', signature: 'soundBlast', name: 'THE TENTACLE KING OF ROCK', flavor: 'The lead singer crowd-surfs right at you!', tip: 'Dodge the notes!', sizeScale: 2.15 }
    }
  ].map(theme => Object.freeze(theme));

  // ==========================================
  // The training ground
  // ==========================================
  const TRAINING_WIDTH = 44;
  /** Ledges are scattered between these x positions (the player starts in the middle). */
  const TRAINING_LEDGES_FROM = 2;
  const TRAINING_LEDGES_TO = 41;
  /** Staircases: steps this far apart across and this much higher each. */
  const STAIR_STEP_ACROSS = 2.8;
  const STAIR_STEP_RISE = 1.2;

  /**
   * Pit-free ground for training sessions against scrapbook picks, in the look and with the rules
   * of a chosen world, dotted with fresh random ledges and staircases (and bounce pads where the
   * world has them) every session.
   * @param {object} theme an entry of Forest.Levels.themes
   * @param {object} [options]
   * @param {number} [options.seed] the same seed always gives the same ledges
   */
  function trainingGround(theme, { seed = randomSeed() } = {}) {
    const random = createSeededRandom(seed);
    const between = (low, high) => low + random() * (high - low);
    const lift = Math.min(1.4, Math.sqrt(jumpScaleOf(theme)));
    const bouncy = Boolean(theme.layout && theme.layout.bouncy);
    const platforms = [];
    let x = between(TRAINING_LEDGES_FROM, TRAINING_LEDGES_FROM + 2);
    while (x < TRAINING_LEDGES_TO - 3) {
      const roll = random();
      if (roll < 0.3 && x + 3 * STAIR_STEP_ACROSS < TRAINING_LEDGES_TO) {
        // A staircase climbing to the right or to the left
        const steps = random() < 0.5 ? 2 : 3;
        const climbsRight = random() < 0.5;
        for (let step = 0; step < steps; step++) {
          const level = climbsRight ? step : steps - 1 - step;
          platforms.push({ x: x + step * STAIR_STEP_ACROSS, y: (1.3 + level * STAIR_STEP_RISE) * lift, width: 2.4 });
        }
        x += steps * STAIR_STEP_ACROSS + between(2, 4);
      } else if (bouncy && roll < 0.45 && x + 7 < TRAINING_LEDGES_TO) {
        platforms.push({ x, y: 0.6, width: 2.2, bouncy: true });
        platforms.push({ x: x + 3.4, y: 4.2 * lift, width: 3 });
        x += 6.4 + between(2, 4);
      } else if (roll < 0.8) {
        const width = between(2.5, 4);
        platforms.push({ x, y: between(1.4, 3.2) * lift, width });
        x += width + between(2, 5);
      } else {
        x += between(2, 4);
      }
    }
    return Object.freeze({
      ...theme,
      id: 'training',
      worldId: theme.id,
      number: 0,
      name: 'TRAINING GROUND',
      icon: '🎯',
      seed,
      playerStartX: TRAINING_WIDTH / 2 - 2,
      ground: [[-8, TRAINING_WIDTH + 8]],
      platforms,
      coins: [],
      traps: [],
      specialTraps: [],
      heartSpots: [],
      enemies: [],
      routes: [],
      arena: { start: 0, end: TRAINING_WIDTH },
      boss: null
    });
  }

  // ==========================================
  // Hand-edited levels (the campaign, see Forest.CampaignLevels and editor.html)
  // ==========================================
  /** What a stored layout keeps of a level: everything else comes from its world and its place in the run. */
  const LAYOUT_KEYS = ['ground', 'platforms', 'traps', 'specialTraps', 'eggs', 'signs', 'natives', 'switches', 'doors', 'blocks', 'enemies', 'coins', 'heartSpots', 'arena', 'playerStartX', 'playerStartY', 'bossSize', 'bossDifficulty', 'speech', 'quest', 'questItems', 'lamps', 'impediments', 'look', 'cutscene', 'cutsceneTitle', 'cutsceneSubtitle', 'cutsceneSetting', 'cutsceneLeadsIn', 'domeSign', 'bossSign'];

  /** How hard a boss fight can be, easiest first (what each means: BOSS_SETTINGS in main.js). */
  const BOSS_DIFFICULTIES = ['easiest', 'easy', 'normal', 'hard', 'hardest'];
  /** The first bosses of an adventure go easier on a new player (level 1, level 2); then normal. */
  const FIRST_BOSSES = ['easiest', 'easy'];
  /** The adventure's final bosses go harder: the third-to-last, second-to-last and last level. */
  const LAST_BOSSES = ['hard', 'hard', 'hardest'];

  /**
   * How hard a level's boss fight is unless its level says otherwise (a campaign level's
   * `bossDifficulty`, set in the level editor).
   * @param {number} number the level's number (1 = first)
   * @param {number} total how many levels the adventure has
   */
  function bossDifficultyFor(number, total) {
    const fromEnd = LAST_BOSSES.length - (total - number + 1);
    if (fromEnd >= 0 && fromEnd < LAST_BOSSES.length) return LAST_BOSSES[fromEnd];
    return FIRST_BOSSES[number - 1] || 'normal';
  }

  /** A level's layout, ready to store (plain data, a deep copy). */
  function layoutOf(level) {
    const layout = {};
    LAYOUT_KEYS.forEach(key => {
      if (level[key] !== undefined) layout[key] = JSON.parse(JSON.stringify(level[key]));
    });
    return layout;
  }

  /**
   * The dungeon's swinging axe: its pivot is `pivotHeight` above its spot's height and the chain
   * `length` long, so at the bottom of its swing the blade's middle is pivotHeight - length up.
   */
  const PENDULUM = Object.freeze({ pivotHeight: 7.1, length: 4.9, swing: 1.0 });
  /**
   * Traps that hang from above rather than standing on something: they stay wherever they were put,
   * in the air too (their height is the floor under the blade, as if they stood there).
   */
  const HANGING_TRAPS = Object.freeze(['pendulum']);
  /**
   * Traps that float over the floor (the Mothership's UFO): set higher than their usual height
   * above the floor under them (`height`, in world units), they stay up there (`saucerY`), and
   * their beam reaches all the way down. Lower than that, they float at the usual height.
   */
  const FLOATING_TRAPS = Object.freeze({ tractorBeam: 6.0 });

  /**
   * Which trap a spot is: its own `kind` (any world's trap, picked in the level editor) or else its
   * world's. Every world brings a new trap, and a level may borrow any of them.
   */
  const trapKindOf = (theme, spot) => (spot && spot.kind) || theme.trap;
  /** Every trap a spot can be, with the world that brings it, in the order the worlds come. */
  const TRAP_KINDS = Object.freeze(RUN_ORDER
    .map(id => THEMES.find(theme => theme.id === id))
    .filter(theme => theme && SPECIAL_TRAP_SPACE[theme.trap])
    .map(theme => Object.freeze({ kind: theme.trap, world: theme.id })));

  // ==========================================
  // Stacking: which piece is in front of which
  // ==========================================
  /**
   * Ledges, message boards, levers and gates stack: one put in the level later (a higher `layer`,
   * given by the level editor) covers the older ones it overlaps, in the editor and in the game.
   * Pieces from before layers were kept have none: they stay under every piece that has one, in
   * the old order (boards, then ledges, then levers, then gates). The ground is always at the
   * back; floor buttons and spikes go with the ledge or ground they're set into; coins, hearts,
   * crates, traps, eggs, monsters and the boy are always in front. The treetops' sky islands stay
   * branches far behind the rest, as they always were.
   */
  const STACK_LISTS = ['signs', 'platforms', 'switches', 'doors'];
  /** In the game each step back is this deep: more than all of one piece's own layers (a sky island's trees to its grass). */
  const STACK_STEP = 1;
  /** And all the steps fit in this depth (the scrolling background is further back). */
  const STACK_ROOM = 25;

  /** Whether a piece of this list stacks (floor buttons and the treetops' islands don't). */
  function stacks(list, piece, themeName) {
    if (list === 'switches') return piece.kind !== 'button';
    if (list === 'platforms') return !(piece.island && themeName === 'treetops');
    return true;
  }

  function stackKey(list, piece, index) {
    return Number.isFinite(piece.layer) ? piece.layer : -1e6 + STACK_LISTS.indexOf(list) * 1e4 + index;
  }

  /** Every stacking piece of a layout, the one at the back first: { list, index, piece, key }. */
  function stackOrder(layout, themeName) {
    const pieces = [];
    STACK_LISTS.forEach(list => (layout[list] || []).forEach((piece, index) => {
      if (piece && stacks(list, piece, themeName)) pieces.push({ list, index, piece, key: stackKey(list, piece, index) });
    }));
    return pieces.sort((a, b) => a.key - b.key);
  }

  /** A `layer` in front of every stacking piece of the layout (`back`: behind them all). */
  function freeLayer(layout, back = false) {
    const keys = stackOrder(layout, null).map(entry => entry.key);
    return back ? Math.min(0, ...keys) - 1 : Math.max(0, ...keys) + 1;
  }

  /** About where a stacking piece reaches (generous: trees on islands, a board's width...). */
  function stackBox(list, piece) {
    const y = Number.isFinite(piece.y) ? piece.y : 0;
    let box;
    if (list === 'platforms') {
      box = piece.island
        ? { left: piece.x - 1, right: piece.x + piece.width + 1, bottom: y - 3 * (piece.thickness || 0.8) - 1, top: y + 8 }
        : { left: piece.x, right: piece.x + piece.width, bottom: y - 1.5, top: y + 0.6 };
      if (piece.move) {
        // A moving ledge covers its whole way
        const dx = piece.move.dx || 0;
        const dy = piece.move.rise !== undefined ? piece.move.rise : (piece.move.dy || 0);
        box = { left: box.left + Math.min(0, dx), right: box.right + Math.max(0, dx), bottom: box.bottom + Math.min(0, dy), top: box.top + Math.max(0, dy) };
      }
    } else if (list === 'signs') {
      box = { left: piece.x - 5, right: piece.x + 5, bottom: y, top: y + 6 };
    } else if (list === 'doors') {
      box = { left: piece.x - 1, right: piece.x + 1, bottom: y, top: y + (Number(piece.doorHeight) || 5) + 0.5 };
    } else {
      box = { left: piece.x - 1, right: piece.x + 1, bottom: y, top: y + 2 };
    }
    return box;
  }

  /**
   * How far back (z) the game draws each stacking piece: { shifts: { list: [shift or null] },
   * groundShift }. A piece goes one step in front of the frontmost older piece it overlaps, so
   * the steps only add up where pieces pile up; the ground is behind them all.
   */
  function stackDepths(layout, themeName) {
    const order = stackOrder(layout, themeName);
    const boxes = order.map(entry => stackBox(entry.list, entry.piece));
    const overlap = (a, b) => a.left < b.right && b.left < a.right && a.bottom < b.top && b.bottom < a.top;
    const steps = [];
    order.forEach((entry, i) => {
      let step = 0;
      for (let j = 0; j < i; j++) if (steps[j] >= step && overlap(boxes[i], boxes[j])) step = steps[j] + 1;
      steps.push(step);
    });
    const count = Math.max(0, ...steps) + 1;
    const depth = Math.min(STACK_STEP, STACK_ROOM / (count + 1));
    const shifts = {};
    STACK_LISTS.forEach(list => { shifts[list] = (layout[list] || []).map(() => null); });
    order.forEach((entry, i) => { shifts[entry.list][entry.index] = -(count - steps[i]) * depth; });
    return { shifts, groundShift: -(count + 1) * depth };
  }

  /**
   * How far forward (z) the game draws each kind of piece, before stacking: bigger is in front.
   * (The values each system uses; a piece's own `depth`, set in the level editor, replaces them.)
   */
  const BASE_DEPTHS = Object.freeze({
    ground: 0.1, platform: 0.12, coin: 0.28, heart: 0.3, enemy: 0.26, mushroom: 0.25, spike: 0.09, special: 0.2,
    egg: 0.3, sign: -0.05, switch: 0.13, button: 0.09, door: 0.14, block: 0.29, native: 0.2
  });
  /** The treetops' sky islands are built this far behind everything (see LevelScenery). */
  const BACK_BRANCH_DEPTH = -0.5;
  const LIST_TYPES = Object.freeze({ signs: 'sign', platforms: 'platform', switches: 'switch', doors: 'door' });

  /** A piece's usual depth for its kind (a floor button is set into the ground, a mushroom monster a little behind the rest). */
  function baseDepth(type, piece = {}, themeName = null) {
    if (type === 'switch' && piece.kind === 'button') return BASE_DEPTHS.button;
    if (type === 'enemy' && piece.kind === 'mushroom') return BASE_DEPTHS.mushroom;
    if (type === 'platform' && piece.island && themeName === 'treetops') return BASE_DEPTHS.platform + BACK_BRANCH_DEPTH;
    return BASE_DEPTHS[type] ?? 0;
  }

  /** A ground stretch's own depth (in its options, the 4th entry), if the editor gave it one. */
  const groundDepthOf = segment => (segment[3] && Number.isFinite(segment[3].depth) ? segment[3].depth : null);

  /**
   * Where the game draws every piece of a layout (z, bigger is in front), by list: { ground: [...],
   * platforms: [...], coins: [...] ... }. A piece's own `depth` if it has one, else its kind's
   * usual depth moved back as far as stacking puts it (see stackDepths). For the level editor.
   */
  function drawnDepths(layout, themeName) {
    const { shifts, groundShift } = stackDepths(layout, themeName);
    const own = piece => (piece && Number.isFinite(piece.depth) ? piece.depth : null);
    const result = {};
    result.ground = (layout.ground || []).map(segment => groundDepthOf(segment) ?? BASE_DEPTHS.ground + groundShift);
    STACK_LISTS.forEach(list => {
      result[list] = (layout[list] || []).map((piece, index) => {
        if (own(piece) !== null) return own(piece);
        const shift = shifts[list][index] === null ? groundShift : shifts[list][index];
        return baseDepth(LIST_TYPES[list], piece, themeName) + shift;
      });
    });
    const flat = { coins: 'coin', heartSpots: 'heart', enemies: 'enemy', traps: 'spike', specialTraps: 'special', eggs: 'egg', blocks: 'block', natives: 'native' };
    Object.entries(flat).forEach(([list, type]) => {
      // Spikes go with the ground they're set into
      const shift = type === 'spike' ? groundShift : 0;
      result[list] = (layout[list] || []).map(piece => own(piece) ?? baseDepth(type, piece, themeName) + shift);
    });
    return result;
  }

  /** A trap or egg put at height y stands on a surface this far below it at most (it's snapped there in the editor). */
  const STAND_TOLERANCE = 0.3;

  /** The highest stretch of ground under x, or null over a pit. */
  function groundUnder(ground, x) {
    let best = null;
    ground.forEach(segment => {
      const [left, right, height = 0] = segment;
      if (x >= left && x <= right && (!best || height > (best[2] || 0))) best = segment;
    });
    return best;
  }

  /**
   * A playable level from a stored layout (see layoutOf). Traps and eggs stand on the ground under
   * them, wherever they were moved to; the boss is the world's own, as tough as the level's place.
   * @param {object} theme an entry of themes
   * @param {object} layout
   * @param {number} position how many levels come before it (0 = first)
   * @param {string[]} [worldIds] the worlds played up to it (its own last): any monster from a
   *   world still to come is swapped for this world's own creature (see withMetMonsters)
   */
  function fromLayout(theme, layout, position = 0, worldIds = null) {
    const copy = layoutOf(layout);
    // What traps and eggs can stand on: the ground and every still, solid ledge
    // (moving ledges, where they start, only for the world's own traps: those ride along on them)
    const surfaces = [
      ...copy.ground.map(([left, right, height = 0]) => ({ left, right, top: height })),
      ...(copy.platforms || []).map((platform, index) => ({ platform, index }))
        .filter(({ platform }) => !platform.bouncy && !platform.crumble)
        .map(({ platform, index }) => ({
          left: platform.x, right: platform.x + platform.width, top: platform.y,
          ...(platform.move ? { platform: index } : {})
        }))
    ];
    /** The surface under x at (or just below) height y; with no y, the ground (as older layouts had it). */
    const surfaceAt = (x, y, allowMoving = false) => {
      if (!Number.isFinite(y)) {
        const segment = groundUnder(copy.ground, x);
        return segment ? { left: segment[0], right: segment[1], top: segment[2] || 0 } : null;
      }
      let best = null;
      surfaces.forEach(surface => {
        if (surface.platform !== undefined && !allowMoving) return;
        if (x >= surface.left && x <= surface.right && surface.top <= y + STAND_TOLERANCE && (!best || surface.top > best.top)) best = surface;
      });
      return best || surfaceAt(x);
    };
    const standOn = (spot, allowMoving = false) => {
      const surface = surfaceAt(spot.x, spot.y, allowMoving);
      if (!surface) return spot;
      const { platform, ...rest } = spot;
      return { ...rest, height: surface.top, left: surface.left, right: surface.right, ...(surface.platform !== undefined ? { platform: surface.platform } : {}) };
    };
    const hangs = spot => HANGING_TRAPS.includes(trapKindOf(theme, spot));
    const hangFree = spot => {
      const { platform, ...rest } = spot;
      return { ...rest, height: spot.y, left: spot.x, right: spot.x };
    };
    const floatHeight = spot => FLOATING_TRAPS[trapKindOf(theme, spot)];
    /** A floating trap set higher than its usual height over the floor stays up there (see FLOATING_TRAPS). */
    const floatOver = spot => {
      const stood = standOn(spot, true);
      const floor = Number.isFinite(stood.height) ? stood.height : 0;
      return spot.y > floor + floatHeight(spot) + 0.01 ? { ...stood, saucerY: spot.y } : stood;
    };
    const specialTraps = (copy.specialTraps || [])
      .map(spot => {
        if (hangs(spot) && Number.isFinite(spot.y)) return hangFree(spot);
        if (floatHeight(spot) && Number.isFinite(spot.y)) return floatOver(spot);
        return standOn(spot, true);
      })
      .sort((a, b) => a.x - b.x);
    const traps = (copy.traps || []).map(trap => {
      const surface = surfaceAt(trap.x + trap.width / 2, trap.y);
      return surface ? { ...trap, height: surface.top } : trap;
    });
    const eggs = (copy.eggs || []).map(egg => ({ x: egg.x, height: standOn(egg).height || 0, ...(Number.isFinite(egg.depth) ? { depth: egg.depth } : {}) }));
    // Message boards stand on the ground or ledge they were put on (see Forest.MessageSigns)
    // How far back each ledge, board, lever and gate is drawn, so later ones cover older ones (see stackDepths);
    // a piece given its own depth in the editor is drawn exactly there instead
    const { shifts, groundShift } = stackDepths(copy, theme.theme);
    const stacked = (list, pieces) => pieces.map((piece, index) => {
      if (Number.isFinite(piece.depth)) return { ...piece, stackShift: piece.depth - baseDepth(LIST_TYPES[list], piece, theme.theme) };
      return shifts[list][index] === null ? piece : { ...piece, stackShift: shifts[list][index] };
    });
    const platforms = stacked('platforms', copy.platforms || []);
    const signs = stacked('signs', (copy.signs || []).map(sign => ({ ...sign, height: standOn(sign).height || 0 })));
    // Puzzle pieces too: switches, the gates they open, and crates (see Forest.Puzzles)
    const standsOn = list => (list || []).map(piece => ({ ...piece, height: standOn(piece).height || 0 }));
    const switches = stacked('switches', standsOn(copy.switches));
    const doors = stacked('doors', standsOn(copy.doors));
    const blocks = standsOn(copy.blocks);
    const placed = (copy.enemies || []).slice().sort((a, b) => a.x - b.x);
    const enemies = worldIds ? withMetMonsters(placed, theme, worldIds) : placed;
    // Mutant abilities no mutant may have here yet (without the campaign's order: none)
    const locked = worldIds ? lockedAbilities(worldIds) : [];
    const boss = theme.boss && {
      ...theme.boss,
      hp: Math.round(BOSS_FIRST_HP + position * BOSS_HP_PER_LEVEL),
      x: copy.arena.start + BOSS_OFFSET,
      // The level editor may make it bigger or smaller
      ...(Number.isFinite(copy.bossSize) && copy.bossSize > 0 ? { sizeScale: copy.bossSize } : {})
    };
    return Object.freeze({
      ...theme,
      ...copy,
      platforms, groundShift,
      traps, specialTraps, eggs, signs, switches, doors, blocks, enemies,
      lockedAbilities: locked,
      coins: copy.coins || [],
      heartSpots: (copy.heartSpots || []).slice().sort((a, b) => a.x - b.x),
      playerStartX: copy.playerStartX !== undefined ? copy.playerStartX : 2,
      number: position + 1,
      seed: layout.seed || 0,
      boss
    });
  }

  /** Coins laid out automatically for a layout (as a generated level gets them, without the high routes'). */
  function autoCoinsFor(theme, layout) {
    return autoCoins(layout, jumpScaleOf(theme));
  }

  /**
   * The sign with the dome's name near the far left of a level: on the first stretch of ground
   * wider than 2.5, 1.4 in from its left end. Null when the level turns it off (domeSign false) or
   * has no name or ground. The game puts it up; the level editor shows it.
   * @param {object} level a level or layout (its ground and domeSign)
   * @param {string} name the dome's name
   * @returns {{x:number, height:number, text:string, effect:string}|null}
   */
  function domeSign(level, name) {
    if (!level || level.domeSign === false || !name) return null;
    const ground = (level.ground || []).slice().sort((a, b) => a[0] - b[0]);
    const first = ground.find(segment => segment[1] - segment[0] > 2.5) || ground[0];
    if (!first) return null;
    return { x: first[0] + 1.4, height: first[2] || 0, text: name, effect: 'still' };
  }

  /** The boss warning sign stands this far before the arena's start (its middle), and its text. */
  const BOSS_SIGN_GAP = 3;
  const BOSS_SIGN_TEXT = 'BOSS AHEAD!';
  /** Its board's half-width, and the room it needs over the ground (no ledge lower than that over it). */
  const BOSS_SIGN_HALF = 1.6;
  const BOSS_SIGN_ROOM = 2.3;
  /** Spots tried, this far apart, from BOSS_SIGN_GAP before the arena back towards the start. */
  const BOSS_SIGN_STEP = 0.5;
  const BOSS_SIGN_SEARCH = 12;

  /**
   * The "BOSS AHEAD!" sign just before the boss arena: on the ground about BOSS_SIGN_GAP before the
   * arena's start, at the nearest spot (never in a pit, never under a low ledge, never in the
   * arena). Null when the level turns it off (bossSign false) or has no arena or ground. The game
   * puts it up; the level editor shows it. Its text stands still, in the world's own ink, so it can
   * always be read.
   * @param {object} level a level or layout (its ground, platforms, arena and bossSign)
   * @returns {{x:number, height:number, text:string, effect:string}|null}
   */
  function bossSign(level) {
    if (!level || level.bossSign === false || !level.arena || !Number.isFinite(level.arena.start)) return null;
    const ground = level.ground || [];
    const platforms = level.platforms || [];
    const latest = level.arena.start - BOSS_SIGN_HALF - 0.2;
    const want = Math.min(latest, level.arena.start - BOSS_SIGN_GAP);
    const groundAt = x => ground.find(segment => x - BOSS_SIGN_HALF >= segment[0] && x + BOSS_SIGN_HALF <= segment[1]);
    const isClear = (x, height) => !platforms.some(platform => platform.x < x + BOSS_SIGN_HALF
      && platform.x + (platform.width || 0) > x - BOSS_SIGN_HALF
      && platform.y > height && platform.y - height < BOSS_SIGN_ROOM);
    // Nearest first: just before the arena, then a little further on (still outside it), then further back
    const spots = [];
    for (let d = 0; d <= BOSS_SIGN_SEARCH; d += BOSS_SIGN_STEP) {
      spots.push(want - d);
      if (d > 0 && want + d <= latest) spots.push(want + d);
    }
    for (const x of spots) {
      const under = groundAt(x);
      if (under && isClear(x, under[2] || 0)) return { x, height: under[2] || 0, text: BOSS_SIGN_TEXT, effect: 'still' };
    }
    return null;
  }

  /** The checkpoint needs this much ground either side, keeps this far from traps, and this far from everything else. */
  const CHECKPOINT_HALF = 1.2;
  const CHECKPOINT_TRAP_ROOM = 2.5;
  const CHECKPOINT_ROOM = 1.5;
  const CHECKPOINT_STEP = 0.5;

  /**
   * The checkpoint flag (see Forest.Checkpoint): on the ground halfway between the boy's start and
   * the arena, at the nearest spot clear of pits, low ledges, traps, gates, crates and natives. Null
   * when the level turns it off (checkpoint false) or has no arena or ground. The game puts it up;
   * the level editor shows it.
   * @param {object} level a level or layout
   * @returns {{x:number, height:number}|null}
   */
  function checkpoint(level) {
    if (!level || level.checkpoint === false || !level.arena || !Number.isFinite(level.arena.start)) return null;
    const start = Number.isFinite(level.playerStartX) ? level.playerStartX : 0;
    const middle = (start + level.arena.start) / 2;
    const reach = (level.arena.start - start) / 4;
    const things = [...(level.switches || []), ...(level.doors || []), ...(level.blocks || []), ...(level.natives || []), ...(level.signs || [])];
    const spotAt = x => {
      const under = (level.ground || []).find(([left, right]) => x - CHECKPOINT_HALF >= left && x + CHECKPOINT_HALF <= right);
      if (!under) return null;
      const height = under[2] || 0;
      const isBlocked = (level.platforms || []).some(platform => platform.x < x + CHECKPOINT_HALF
          && platform.x + (platform.width || 0) > x - CHECKPOINT_HALF
          && platform.y > height && platform.y - height < BOSS_SIGN_ROOM)
        || [...(level.specialTraps || []), ...(level.eggs || [])].some(trap => Math.abs(trap.x - x) < CHECKPOINT_TRAP_ROOM)
        || (level.traps || []).some(trap => x > trap.x - CHECKPOINT_TRAP_ROOM && x < trap.x + (trap.width || 0) + CHECKPOINT_TRAP_ROOM)
        || things.some(thing => Math.abs(thing.x - x) < CHECKPOINT_ROOM);
      return isBlocked ? null : { x, height };
    };
    for (let d = 0; d <= reach; d += CHECKPOINT_STEP) {
      const spot = spotAt(middle + d) || spotAt(middle - d);
      if (spot) return spot;
    }
    return null;
  }

  /**
   * Which switch opens which gate. A gate with a `switches` list (switch ids) is opened by exactly
   * those switches (all of them on). One without goes by colour: every switch of its colour except
   * those another gate lists by id (so a puzzle wired by id never holds a colour gate shut).
   * The game and the level editor both go by this.
   * @param {object} entry a switch
   * @param {object} door a gate (its `switches` list, if any, and colour)
   * @param {object[]} [doors] all the level's gates
   */
  function switchOpensDoor(entry, door, doors = []) {
    if (Array.isArray(door.switches)) return entry.id != null && door.switches.includes(entry.id);
    if (entry.color !== door.color) return false;
    return entry.id == null || !doors.some(other => other !== door && Array.isArray(other.switches) && other.switches.includes(entry.id));
  }

  Forest.Levels = Object.freeze({
    themes: Object.freeze(THEMES),
    domeSign,
    bossSign,
    checkpoint,
    switchOpensDoor,
    generate,
    createRun,
    trainingGround,
    LAYOUT_KEYS,
    BOSS_DIFFICULTIES,
    bossDifficultyFor,
    layoutOf,
    fromLayout,
    autoCoinsFor,
    /** Stacking: the lists that stack, a layout's stacking pieces back to front, a layer in front of (or behind) them all. */
    STACK_LISTS: Object.freeze(STACK_LISTS.slice()),
    stackOrder,
    freeLayer,
    /** Depths: each kind's usual one, a ground stretch's own, and where every piece of a layout is drawn. */
    BASE_DEPTHS,
    baseDepth,
    groundDepthOf,
    drawnDepths,
    /** The order the worlds come in (ids), the campaign's too. */
    runOrder: Object.freeze(RUN_ORDER.slice()),
    /** The boss arena's width, and how far into it the boss lands. */
    ARENA_WIDTH,
    BOSS_OFFSET,
    PENDULUM,
    HANGING_TRAPS,
    FLOATING_TRAPS,
    EVERYWHERE_MONSTERS,
    metMonsters,
    ABILITY_WORLDS,
    lockedAbilities,
    TRAP_KINDS,
    trapKindOf
  });
})(window.Forest);

/**
 * Entry point: builds the world, wires the systems together, and runs the game loop.
 *
 * The adventure visits all sixteen worlds (see Forest.Levels) in a random order, each with a freshly
 * generated course. The boy runs right, jumping pits and climbing platforms, collecting coins and fighting the
 * monsters that drop in as he goes. Each level ends in an arena with a boss; beat it to move on.
 *
 * Training (picked in the scrapbook) instead runs one custom wave on a flat training ground.
 */
(function (Forest) {
  const { Config, Levels } = Forest;
  const Sfx = Forest.SoundEffects;
  const { Difficulty, Rewards, Scrapbook, Training } = Forest;

  /** Training mushrooms patrol this far either side of where they appear. */
  const TRAINING_PATROL_DISTANCE = 3.5;
  /** Mushrooms placed in a level patrol this far either side of where they appear. */
  const LEVEL_PATROL_DISTANCE = 5;
  /** Chance that an enemy with a ledge above its spot lands on the ledge instead of the ground. */
  const LEDGE_LANDING_CHANCE = 0.5;
  /**
   * Monsters placed in a level roam no further than this either side of where they came down: when
   * the boy gets past, they wait at the edge of their patch and patrol it instead of following him.
   */
  const LEVEL_ROAM_DISTANCE = 8;
  /**
   * Chance (0 to 1) that a level monster is one that steps off the end of its ledge and patrols the
   * ground below. It's rolled once per monster: the rest never leave their ledge and patrol it.
   * 0 = none ever drop, 1 = all of them do.
   */
  const LEDGE_DROP_CHANCE = 0.3;
  /** Share of mutants that come with cybernetic implants in the future-tech worlds (elsewhere it depends on power). */
  const FUTURE_CYBER_CHANCE = 0.6;

  // --- Boss fights ---
  /**
   * Every boss fight has three stages: the boss drops to the next one at these shares of its health
   * (the last one is its rage). Each stage brings more mutant minions: this many at a time (plus the
   * difficulty's bossMinionBonus), topped up one by one every MINION_TRICKLE_SECONDS while there are fewer.
   */
  const BOSS_STAGE_HEALTH = [2 / 3, 1 / 3];
  const STAGE_MINIONS = [2, 3, 4];
  const MINION_TRICKLE_SECONDS = [10, 8, 6.5];
  /**
   * How hard a boss fight is: its health, how many fewer minions every stage keeps (but always at
   * least one; negative is more, up to MAX_MINIONS), how much longer minions take to trickle in and
   * how much longer between casts of its power.
   */
  const BOSS_SETTINGS = {
    easiest: { hpScale: 0.65, fewerMinions: 1, trickleScale: 1.5, castIntervalScale: 1.4 },
    easy: { hpScale: 0.8, fewerMinions: 1, trickleScale: 1.25, castIntervalScale: 1.2 },
    normal: { hpScale: 1, fewerMinions: 0, trickleScale: 1, castIntervalScale: 1 },
    hard: { hpScale: 1.25, fewerMinions: -1, trickleScale: 0.85, castIntervalScale: 0.85 },
    hardest: { hpScale: 1.5, fewerMinions: -1, trickleScale: 0.7, castIntervalScale: 0.7 }
  };
  /** Never more minions than this at once (egg hatchlings included). */
  const MAX_MINIONS = 4;
  /**
   * Minions keep dropping in for as long as the boss stands, so to stop points being farmed off
   * them, each stage only pays (points and hearts) for its own minions plus this many more.
   */
  const PAID_MINION_REFILLS = 3;
  /**
   * Sidekicks are this much stronger than the level's own monsters at its start, but never stronger
   * than MAX_COMPANION_POWER (so the late bosses' gangs don't get overwhelming).
   */
  const COMPANION_POWER_BONUS = 1;
  const MAX_COMPANION_POWER = 6;
  /** Sidekicks never land closer to the boy than this. */
  const COMPANION_MIN_DISTANCE = 3.5;
  /** The boss drops in this long after the boy walks into its arena. */
  const BOSS_INTRO_SECONDS = 2.4;
  /** Helpers are this much smaller than ordinary mutants, with this share of their health. */
  const HELPER_SIZE = 0.7;
  const HELPER_HP_SHARE = 0.6;
  /** Crawlers hatched from alien eggs: this much smaller, with this share of the health, hopping out like this. */
  const HATCHLING_SIZE = 0.6;
  const HATCHLING_HP_SHARE = 0.5;
  const HATCHLING_HOP_SPEED_X = 2.5;
  const HATCHLING_HOP_SPEED_Y = 6;
  /** The Monster Forge ability most like each hand-made boss's attack (its helpers won't get it). */
  const NATIVE_BOSS_ABILITIES = {
    golem: ['spit'], // hurls fireballs
    thornback: ['charge'],
    gloomwing: ['swoop'],
    jelly: ['leap', 'splitter'], // jumps down with a shockwave, splits in two
    nutling: ['leap'],
    teddy: ['leap'], // hops down with a stomp
    spider: ['leap'],
    crawler: ['spit', 'charge'],
    octorocker: ['spit', 'leap']
  };
  const BEST_POINTS_STORAGE_KEY = 'forest-pixel-adventure.bestPoints';
  /** The adventure in progress, saved at the start of every level so it can be continued after the game is closed. */
  const SAVED_RUN_STORAGE_KEY = 'forest-pixel-adventure.savedRun';
  const SAVED_RUN_VERSION = 1;
  /** The campaign in progress (saved like the adventure, separately). */
  const SAVED_CAMPAIGN_STORAGE_KEY = 'forest-pixel-adventure.savedCampaign';
  /**
   * The level editor's unsaved levels (editor.html): its PLAY TEST opens the game with
   * ?campaignTest=<level number> (and &toBoss=1), which plays that level from here.
   */
  const CAMPAIGN_DRAFT_STORAGE_KEY = 'forest-pixel-adventure.campaignDraft';

  /** Each coin is cashed in for this many points once the level's boss is beaten. */
  const COIN_POINTS = 20;
  /** Pause after the "cleared" fanfare before the coins start turning into points. */
  const COIN_TALLY_DELAY_SECONDS = 2.4;
  /** Seconds between coin-to-points ticks; long hauls cash in several coins per tick. */
  const COIN_TALLY_TICK_SECONDS = 0.05;
  const COIN_TALLY_MAX_TICKS = 60;
  /** Beating a level's boss is worth this many points times the level number. */
  const LEVEL_CLEAR_POINTS = 250;
  /**
   * Bonuses at the end of a level for picking up every coin in it, and for defeating every
   * monster placed in it (the boss, its helpers and anything that splits off or hatches don't
   * count). Harder difficulties pay more (see pointsMultiplier).
   */
  const ALL_COINS_BONUS = 1000;
  const ALL_MONSTERS_BONUS = 1500;
  const PERFECT_BONUS_SECONDS = 3;
  /** Falling below this height means the boy dropped into a pit. */
  const PIT_Y = -3.5;
  /**
   * How close (in x) the boy gets before an enemy appears: mushrooms walk in from off-screen,
   * sky creatures drop down where he can see them coming.
   */
  const MUSHROOM_SPAWN_DISTANCE = 16;
  const SKY_SPAWN_DISTANCE = 10;
  /**
   * A monster that has just appeared can't hurt the boy by touching him while it drops in, nor for
   * this long after it lands, so nothing bumps into him the moment it shows up. And it never comes
   * down closer to him than this.
   */
  const SPAWN_GRACE_SECONDS = 0.8;
  /** What a monster (never a boss) loses when the boy bumps into it (he loses a heart for it too). */
  const BUMP_DAMAGE = 1;
  const SPAWN_MIN_DISTANCE = 4;
  /** Enemies left this far behind are quietly removed. */
  const DESPAWN_DISTANCE = 30;
  /** The boss fight starts once the boy is this far into the arena. */
  const ARENA_TRIGGER_INSET = 1.5;
  /** A beaten boss's portal always opens at least this far inside the arena walls. */
  const PORTAL_ARENA_MARGIN = 1.5;
  /** Being pulled through the portal takes this long before the map comes up. */
  const PORTAL_ENTER_SECONDS = 0.8;
  const NEXT_LEVEL_DELAY_SECONDS = 3.2;
  /** The loading screen stays up at least this long before a new level (and before a retry). */
  const LEVEL_LOADING_SECONDS = 1.6;
  const RETRY_LOADING_SECONDS = 0.8;
  /** How much tougher each later level's creatures are, as a fraction of the difficulty's cycle ramp. */
  const RAMP_PER_LEVEL = 0.16;

  // --- Level hazards ---
  /**
   * Sandstorm (and steam gusts): the wind swings back and forth. Over every WIND_GUST_PERIOD seconds
   * it builds to a strong gust one way, dies down to a calm, then gusts the other way.
   */
  const WIND_BASE_SPEED = 0.3;
  const WIND_GUST_SPEED = 1.7;
  const WIND_GUST_PERIOD = 9;
  /** Lava bombs fall from the sky this often (seconds, random in the range). */
  const LAVA_BOMB_INTERVAL = [1.8, 3.2];
  const LAVA_BOMB_FLIGHT_SECONDS = 1.5;
  /**
   * Most bombs come down at least this far from the boy (where he is, and where he's heading); only
   * the difficulty's lavaBombAimedChance of them land close to him. Each one's landing spot flashes.
   */
  const LAVA_BOMB_SAFE_DISTANCE = 1.6;
  /**
   * Climbing back out of a pit, the boy comes back at least this far (sideways) from any monster at
   * about his height, looking along the ground in steps this long for such a spot.
   */
  const RESPAWN_CLEAR_DISTANCE = 3;
  const RESPAWN_CLEAR_HEIGHT = 2.5;
  const RESPAWN_SEARCH_STEP = 0.5;
  /** Nor this close (sideways, past either end) to a trap on the same floor, give or take this much height. */
  const RESPAWN_TRAP_DISTANCE = 0.8;
  const RESPAWN_TRAP_HEIGHT = 0.5;
  const LAVA_BOMB_MARKER_COLOR = '#ff3b3b';
  /**
   * Walking through a sticky web on the ground (the rainbow) slows the boy to this share of his
   * speed, and he stays stuck this long after getting out of it. Jumping over it is fine.
   */
  const GROUND_WEB_SPEED_FACTOR = 0.35;
  const GROUND_WEB_STUCK_SECONDS = 0.5;

  const THEME_LEAF_COLORS = {
    forest: ['#86d66e', '#ffd166', '#86d66e'],
    dungeon: ['#6b6475', '#8a8294'],
    treetops: ['#86d66e', '#b5e48c', '#ffd166'],
    desert: ['#f6d89a', '#e8be7c', '#fff1c8'],
    ice: ['#ffffff', '#e6f2ff'],
    volcano: ['#6b5b58', '#8a7672', '#ff8a2a'],
    candy: ['#ff6fae', '#7fd6ff', '#ffe066', '#9af08f'],
    moon: [],
    neon: ['#ff4fd8', '#4ff0ff'],
    crystal: ['#7fffd4', '#c79bff'],
    clockwork: ['#f2c96b', '#e8e0d8', '#c8913a'],
    atlantis: ['#bff3ff', '#ffffff'],
    fae: ['#ff9cf0', '#b4ffef', '#9af08f'],
    mechKeep: ['#6b5b58', '#ff6a1f', '#8a92a3'],
    rift: ['#00f0ff', '#c86bff'],
    station: [],
    noir: ['#ffffff', '#9a9a9a'],
    mothership: [],
    rainbow: ['#ff4d4d', '#ffe14d', '#5fe07a', '#4fb6ff', '#9a6bff'],
    rising: [],
    kitchen: ['#f4c27a', '#ffffff'],
    concert: ['#ff4fd8', '#4fe8ff', '#ffe14d', '#7dff6a']
  };

  const ArenaState = Object.freeze({
    /** The boy hasn't reached the arena yet. */
    CLOSED: 'CLOSED',
    /** The arena is shut; the boss drops in a moment later. */
    INTRO: 'INTRO',
    FIGHTING: 'FIGHTING',
    /** The boss is beaten; waiting for its leftovers (e.g. jelly halves) to go. */
    BOSS_DOWN: 'BOSS_DOWN',
    /** Fanfare playing (the portal is opening where the boss fell); the coin tally starts soon. */
    CLEARED: 'CLEARED',
    /** The level's coins are being turned into points. */
    COIN_TALLY: 'COIN_TALLY',
    /** Rewards done: the portal opens fully when the timer runs out. */
    ADVANCING: 'ADVANCING',
    /** The portal is open; walking into it ends the level. */
    PORTAL: 'PORTAL',
    /** Pulled in through the portal; the level's end page (if it has one) and the map come next. */
    ENTERING: 'ENTERING',
    /** The level's end page or the map of the void is up; choosing the next dome starts it. */
    STORY: 'STORY'
  });

  // ==========================================
  // World setup
  // ==========================================
  const stage = new Forest.Stage(document.getElementById('game-container'));
  const sprites = Forest.loadGameSprites();

  const background = new Forest.ParallaxBackground(stage.scene, {
    pixelScale: Config.PIXEL_SCALE,
    viewWidthUnits: stage.viewWidthUnits,
    cameraRestY: Config.CAMERA_REST_Y
  });

  const hud = new Forest.Hud();
  const hitStop = new Forest.HitStop();
  const particles = new Forest.ParticleSystem(stage.scene);
  const ambientLeaves = new Forest.AmbientLeaves(stage.scene);
  const effects = new Forest.EffectsSystem(stage.scene);
  const cameraController = new Forest.CameraController(stage.camera, stage.viewWidthUnits, () => stage.viewHeightUnits);

  const input = new Forest.InputController({
    onPress: {
      jump: () => { if (!isPaused) player.tryJump(); },
      attack: () => {
        if (isPaused) return;
        // A swing right next to a native talks to them instead (see Forest.Natives)
        if (natives && !player.isBuried && natives.handleSwing(player, isMonsterNear(player.x, player.y))) return;
        // With a cold he may sneeze instead (see Forest.HeroLook)
        if (heroLook.trySneeze(player)) return;
        player.startAttack();
      },
      restart: restartGame,
      toggleSound: Forest.AudioControls.toggleSound,
      toggleMusic: Forest.AudioControls.toggleMusic
    },
    onRelease: {
      jump: () => player.releaseJump()
    }
  });
  Forest.TouchControls.bind(input);
  // A click or tap on one of the natives opens their pop-up instead of swinging the sword
  input.clickFilter = event => Boolean(natives && hasStarted && (!isPaused || natives.isTalking) && natives.handleClick(event));

  /** Gap in CSS pixels kept between the top of the soil and the top of the touch buttons. */
  const TOUCH_BUTTON_SOIL_MARGIN = 8;

  /**
   * On touch screens, keep the camera low enough that the buttons always sit over the soil
   * below the grass, never over the playfield.
   */
  function keepTouchButtonsOverSoil() {
    const coveredPixels = Forest.TouchControls.coveredBottomPixels();
    if (coveredPixels <= 0) {
      cameraController.setMaxY(Infinity);
      return;
    }
    const pixelsPerUnit = window.innerHeight / stage.viewHeightUnits;
    const soilTopY = Config.GROUND_Y - Forest.EnvironmentSprites.GRASS_DEPTH_PIXELS * Config.PIXEL_SCALE;
    // Camera height that puts the soil top exactly the margin above the buttons
    const soilTopScreenPixels = window.innerHeight - coveredPixels - TOUCH_BUTTON_SOIL_MARGIN;
    cameraController.setMaxY(soilTopY - stage.viewHeightUnits / 2 + soilTopScreenPixels / pixelsPerUnit);
  }
  keepTouchButtonsOverSoil();
  window.addEventListener('resize', keepTouchButtonsOverSoil);

  /** Systems that the player and enemies use to affect the world. */
  const world = {
    scene: stage.scene,
    sprites,
    input,
    particles,
    effects,
    hitStop,
    cameraController,
    /** The current level's ground and platforms (see Forest.Terrain). */
    terrain: null,
    /** Adds an enemy created mid-fight (e.g. the halves of a split Thunder Jelly). */
    spawnEnemy: enemy => addEnemy(enemy),
    /**
     * Seconds until any monster may start another fireball, laser or rocket attack, so two of them
     * never land on the boy at the same moment (see the `ranged` attacks in monsterAbilities.js).
     */
    rangedLull: 0
  };
  world.projectiles = new Forest.ProjectileSystem(world);
  /** Each boss's own signature power (see Forest.BossPowers). */
  const bossPowers = new Forest.BossPowers({
    scene: stage.scene,
    effects,
    particles,
    projectiles: world.projectiles,
    cameraController,
    sprites,
    getPhysics: () => world.levelPhysics,
    floorBelow: (x, y) => (world.terrain ? world.terrain.floorBelow(x, y) : -Infinity),
    skyY: () => stage.camera.position.y + stage.viewHeightUnits / 2 + 1,
    spawnMinion: x => summonMinion(x),
    say: (text, x, y, color) => floatingText.spawn(text, x, y, color),
    // Its weakness (see Forest.BossWeakness) hears about every cast, and about the boss getting caught in its own hazards
    onCast: stage => bossWeakness.onCast(stage),
    onBossCaught: source => bossWeakness.onCaught(source)
  });
  /** Each boss's weakness: caught out, it's stunned and takes double damage (see Forest.BossWeakness). */
  const bossWeakness = new Forest.BossWeakness({
    particles,
    projectiles: world.projectiles,
    say: (text, x, y, color) => floatingText.spawn(text, x, y, color)
  });
  // With full health he leaves hearts where they are, for later
  const hearts = new Forest.HeartPickups(world, collectHeart, () => player.hp < player.maxHp);
  const coins = new Forest.Coins(world, collectCoin);
  const floatingText = new Forest.FloatingText(stage.scene);

  const player = new Forest.Player(world, {
    onHealthChanged: hp => {
      refreshHealth();
    },
    onHurt: (hearts, cause) => {
      lastHurtBy = nameOfCause(cause);
      Forest.PlayLog.hurt(hearts, lastHurtBy, arenaState !== ArenaState.CLOSED, player.x);
    },
    onDefeated: showGameOver,
    onSlamLanded: hitEnemiesInArea,
    onEntangled: () => floatingText.spawn('STUCK!', player.x, player.y + player.height + 0.4, '#f4f0ff'),
    onStuckInPlace: () => floatingText.spawn('STUCK!', player.x, player.y + player.height + 0.4, '#ffb347')
  });

  // ==========================================
  // The story told while playing: speech bubbles, quests, impediments and how the boy looks
  // ==========================================
  /** Speech bubbles over whoever talks (see Forest.SpeechBubbles). */
  const speech = new Forest.SpeechBubbles({ camera: stage.camera, canvas: stage.renderer.domElement });
  /** The boy's look in this level: skin, cold, helmet, kisses (see Forest.HeroLook). */
  const heroLook = new Forest.HeroLook({
    scene: stage.scene, sprites: world.sprites.boy, particles,
    say: (text, x, y, color) => floatingText.spawn(text, x, y, color)
  });
  /** The level's quest (see Forest.Quests) and impediments (see Forest.Impediments). */
  let quests = null;
  let impediments = null;
  /** His health as last seen (to notice him being hurt). */
  /** Story moments already played in this level (each speech once), and the last native a quest counted. */
  let storyMoments = {};
  let lastQuestNative = null;
  /** Bonus for a level's quest done by the time its boss falls: this many points times the level number. */
  const QUEST_BONUS_POINTS = 300;
  /** How long the quest bonus banner stays up (between the "cleared" banner and the coin count). */
  const QUEST_BONUS_SECONDS = 3;
  /** The quest bonus still to be shown in its own banner once the "cleared" banner is gone (0: none). */
  let pendingQuestBonus = 0;
  /** Walking against the left edge at the start: he says so again after this many seconds. */
  const GO_BACK_REPEAT_SECONDS = 8;

  // ==========================================
  // Run state
  // ==========================================
  /** Every enemy in play. */
  let enemies = [];
  let points = 0;
  /** Coins picked up over the whole adventure (for the victory screen). */
  let coinsCollected = 0;
  /** Coins picked up in this level, not yet turned into points. */
  let levelCoins = 0;
  /** Coins picked up and level monsters defeated in the current level (for the perfect-level bonuses). */
  let levelCoinsPicked = 0;
  let levelMonstersDefeated = 0;
  /** True once the perfect-level bonuses (if any) have been shown at the end of the level. */
  let perfectBonusesShown = false;
  let coinTally = { timer: 0, perTick: 1, cashed: 0 };
  /** High score for this difficulty, read once per run (not every frame). */
  let bestPointsBeforeRun = 0;
  /** True while a menu (scrapbook, gallery) covers the game. */
  let isPaused = false;
  /** Names of the menus currently pausing the game (see Forest.Game.setPaused). */
  const pauseReasons = new Set();
  /**
   * True while practising against creatures picked in the scrapbook (see Forest.Training)
   * instead of playing the adventure. Training doesn't touch the scrapbook or the high scores.
   */
  let isTraining = false;
  /** How many creatures the current training session started with. */
  let trainingTotal = 0;
  /** True once every level is beaten (the victory screen is up). */
  let hasWon = false;
  /** False while the title screen is up and nothing has been played yet. */
  let hasStarted = false;
  /** The difficulty of the game under the pause menu (picking another one there starts a fresh game). */
  let pausedDifficultyId = null;

  // --- The current level ---
  let level = null;
  /** Position in the adventure (0 = first world visited). */
  let levelIndex = 0;
  /** The worlds of this adventure in the order they are played (indices into Levels.themes). */
  let runOrder = Levels.createRun();
  /**
   * Playing the campaign: the hand-made levels of Forest.CampaignLevels (see editor.html) instead of
   * freshly rolled courses. `campaignLevels` are its levels (the editor's draft when test-playing).
   */
  let isCampaign = false;
  let campaignLevels = [];
  /** Test-playing one campaign level from the editor: nothing is saved, and winning it goes back to the title screen. */
  let isCampaignTest = false;
  /** Coins laid out in every level played so far this adventure (for the victory screen). */
  let coinsOffered = 0;
  let scenery = null;
  /** The current level's pop-up spikes (see Forest.SpikeTraps). */
  let spikeTraps = null;
  /** The current world's own special trap (see Forest.WorldTraps). */
  let worldTraps = null;
  /** The alien eggs on the deck, in worlds that have them (see Forest.AlienEggs). */
  let alienEggs = null;
  /** Message boards in the background, with messages set in the level editor (see Forest.MessageSigns). */
  let messageSigns = null;
  /** Monsters stay this far off the first natives' ground, and ones placed on it start this far past it. */
  const HAVEN_MONSTER_GAP = 0.2;
  const HAVEN_SPAWN_GAP = 2;
  /** The world's native folk near the level's start, to click on and talk to (see Forest.Natives). */
  let natives = null;
  /** However far left a level's ground starts, the view and the boy go no further left than this. */
  const LEFT_EDGE_LIMIT = -40;
  let puzzles = null;
  /** Enemies not dropped in yet, in the order the boy will reach them. */
  let pendingEnemies = [];
  /** Every monster placed in the level, and which of them he has beaten (for the level report). */
  let levelEntries = [];
  let defeatedEntries = new Set();
  let boss = null;
  /** The boss's display name (a randomly picked mutant boss is only named once it's generated). */
  let bossName = '';
  let arenaState = ArenaState.CLOSED;
  /** Which of the boss fight's three stages it's in (1-3), and the time until another minion drops in. */
  let bossStage = 1;
  let minionTimer = 0;
  /** How many more minions this stage of the boss fight pays for (see PAID_MINION_REFILLS). */
  let paidMinionsLeft = 0;
  let introTimer = 0;
  /** Where the boss fell (its portal opens there), and the portal itself once it's open. */
  let bossFallSpot = null;
  let portal = null;
  let nextLevelTimer = 0;
  /** Seconds since the level started (drives the sandstorm gusts). */
  let levelTime = 0;
  /** Which way the first gust of a windy level blows (-1 = towards the left). */
  let windDirection = -1;
  let lavaBombTimer = 0;
  /**
   * Visiting a cleared dome again (chosen on the map): a dry run. The monsters and coins are there,
   * but nothing counts (no points, no coins, no stats), there's no boss fight, and the portal stands
   * open in the arena. Holds what to go back to through it: how many domes are
   * cleared, and the points, coins and hearts from before the visit. Null when not visiting.
   */
  let revisit = null;
  /**
   * Whether the interlude world after the dome just freed (a campaign level's `cutscene`) has been
   * visited on the map: no level of its own and no number, but the next dome opens only after it.
   */
  let interludeWatched = false;
  /** Restored when the level is retried after a defeat. */
  let levelStart = { points: 0, coins: 0, coinsOffered: 0, maxHp: 0 };
  /**
   * Losing the boss fight brings the boy back at the start of the fight (not the level), with the
   * points he had when it started, less this share of them. Each further defeat takes this share
   * again from what's left (150,000 -> 135,000 -> 121,500 ...). That's never saved: leaving the game
   * and resuming still goes back to the start of the level, with the points from back then.
   */
  const BOSS_RETRY_PENALTY = 0.1;
  /** Points, coins and max hearts when the boss fight started (null outside the fight). */
  let bossFightStart = null;
  /** The flag halfway along the level (see Forest.Checkpoint), and everything as it was when he got past it (null before that). */
  let checkpoint = null;
  let checkpointSave = null;
  /** What trying again does after a defeat: the whole level, from its checkpoint, or just the boss fight. */
  let retryAfterDefeat = null;

  const waves = new Forest.WaveDirector({
    spawnCreature: ({ kind, stats, genome }, x) => {
      if (kind === 'mushroom') {
        addEnemy(new Forest.EvilMushroom(world, { x, patrolDistance: TRAINING_PATROL_DISTANCE, stats }, onEnemyDefeated));
        return;
      }
      const options = { x, stats, onDefeated: onEnemyDefeated };
      addEnemy(genome
        ? Forest.MonsterForge.create(world, { ...options, genome })
        : new Forest.SkyCreatures[kind](world, options));
    },
    countLivingCreatures: () => enemies.filter(enemy => !enemy.isGone).length,
    getPlayerX: () => player.x,
    onWaveAnnounced: announceWave,
    onWaveCleared: rewardWaveCleared
  });

  /** A level tried out (the test picker or the level editor): nothing in it counts for the stats or the scrapbook. */
  function isTestPlay() {
    return isTestLevel || isCampaignTest;
  }

  /** Add to a lifetime stat, unless a level is only being tried out. */
  function countStat(key, amount = 1) {
    if (!isTestPlay()) Forest.Stats.add(key, amount);
  }

  // --- The level report (see Forest.PlayLog) ---
  /** What cost him his last heart, in words. */
  let lastHurtBy = '';

  /** What hurt him (see Player.takeDamage), in words for the level report. */
  function nameOfCause(cause) {
    if (!cause) return 'Something else';
    if (typeof cause === 'string') return cause;
    if (cause.isBoss) return 'The boss';
    if (cause instanceof Forest.ScottClone) return "Scott's clone";
    if (cause.genome) return 'Mutants';
    const species = Rewards.speciesOf(cause);
    return species ? species.common : 'Monsters';
  }

  /** How far the quest got, e.g. "7/10" ('' when there's nothing to count). */
  function questProgress() {
    return quests && quests.hasQuest && quests.quest.kind !== 'pacifist' ? `${Math.min(quests.got, quests.need)}/${quests.need}` : '';
  }

  /**
   * A level of the adventure starts (again): it goes in the level report. So does a test level (`isNewGo`: just picked), unless it starts at the boss.
   * Training, dry runs and the editor's play tests don't.
   */
  function logLevelStart({ isNewGo, toBoss }) {
    if (isTraining || isCampaignTest || revisit || (isTestLevel && toBoss)) {
      Forest.PlayLog.stop();
      return;
    }
    Forest.PlayLog.startLevel({
      number: levelIndex + 1,
      name: level.name,
      icon: level.icon,
      difficulty: Difficulty.current.id,
      quest: quests && quests.hasQuest ? quests.describe() : '',
      coins: level.coins.length,
      monsters: level.enemies.length,
      startX: level.playerStartX,
      bossX: level.arena.start,
      checkpointX: checkpoint ? checkpoint.x : null,
      isTest: isTestLevel,
      isNewGo,
      startHearts: player.maxHp
    });
  }

  /** The monsters he has passed without beating them go in the level report (in a "harm none" level that's no failing). */
  function logLeftBehind() {
    const isPacifist = quests && quests.hasQuest && quests.quest.kind === 'pacifist';
    Forest.PlayLog.leaveBehind(isPacifist ? [] : levelEntries.filter(entry => entry.x < player.x && !defeatedEntries.has(entry)).map(entry => entry.x));
  }

  /** Every enemy enters play through here, so the scrapbook hears about it. */
  function addEnemy(enemy) {
    enemies.push(enemy);
    enemy.spawnGrace = SPAWN_GRACE_SECONDS;
    // Anything appearing once the boss fight starts (the boss, sidekicks, split jellies, broodlings) stays on screen
    if (!isTraining && !revisit && level && level.boss && arenaState !== ArenaState.CLOSED) confineToArena(enemy);
    if (isTraining || isTestPlay()) return;
    Scrapbook.recordEncounter(enemy);
  }

  /** A new page in the scrapbook: a toast, and points for it. */
  function announceNewSpecies(species) {
    points += Rewards.NEW_SPECIES_POINTS;
    Sfx.newSpecies();
    hud.showToast(
      '📖 NEW SPECIES FOR THE SCRAPBOOK!',
      `<i>${species.latin}</i><br>${species.common.toUpperCase()} &middot; +${Rewards.NEW_SPECIES_POINTS} POINTS`,
      3.5
    );
  }

  // ==========================================
  // Levels
  // ==========================================
  /** The boss fight is on (for a defeat: the boy lost to the boss) from the intro until the boss and its leftovers are gone. */
  const BOSS_FIGHT_STATES = [ArenaState.INTRO, ArenaState.FIGHTING, ArenaState.BOSS_DOWN];

  /** Wipe everything left over from the last level or attempt. */
  function clearWorld() {
    bossFightStart = null;
    retryAfterDefeat = null;
    hud.hideOverlay();
    hud.hideBanner();
    hud.hideToast();
    effects.clear();
    world.projectiles.clear();
    hearts.clear();
    coins.clear();
    floatingText.clear();
    hitStop.reset();
    cameraController.stopShake();
    enemies.forEach(enemy => enemy.remove());
    enemies = [];
    waves.reset();
    if (portal) portal.remove();
    portal = null;
    bossFallSpot = null;
    bossPowers.clear();
    bossWeakness.clear();
    hud.hideBossBar();
    if (speech) speech.stop();
  }

  /** Lay out the hearts waiting in the level: all of its heart spots on Easy, fewer on harder settings (spread evenly). */
  function placeHearts() {
    const spots = level.heartSpots || [];
    const count = Math.min(spots.length, Difficulty.current.placedHearts || 0);
    for (let i = 0; i < count; i++) {
      const spot = spots[Math.floor(((i + 0.5) * spots.length) / count)];
      hearts.place(spot.x, spot.y, spot.depth);
    }
  }

  /** Build a level's terrain, scenery and background, and put the boy at its start. */
  function buildLevel(levelData, { hp, maxHp }) {
    clearWorld();
    level = levelData;
    // The boss arena is at least one screen wide, so the boy can walk right up to the edge of the
    // locked view (levels are laid out with 22 units of arena and 8 more of ground past it)
    if (level.boss && level.arena && level.arena.end - level.arena.start < stage.viewWidthUnits) {
      // (the level is frozen, so this is a copy with the wider arena)
      level = Object.freeze({ ...level, arena: { ...level.arena, end: level.arena.start + stage.viewWidthUnits } });
    }
    Forest.Music.setLevel(level.theme); // each world has its own soundtrack
    world.terrain = new Forest.Terrain(level);
    world.terrain.onCrumble = ledge => {
      Sfx.crumble();
      particles.burst((ledge.left + ledge.right) / 2, ledge.top - 0.1, 10, '#8a6a4a', 1.4, 0.5);
    };
    world.levelPhysics = { gravityScale: 1, slippery: false, windSpeed: 0, ...(level.physics || {}) };
    levelTime = 0;
    // Each windy level's first gust comes from a random side
    windDirection = Math.random() < 0.5 ? -1 : 1;
    lavaBombTimer = LAVA_BOMB_INTERVAL[1];
    effects.terrain = world.terrain;
    if (scenery) scenery.dispose();
    scenery = new Forest.LevelScenery(stage.scene, sprites, level, world.terrain);
    if (spikeTraps) spikeTraps.dispose();
    spikeTraps = new Forest.SpikeTraps(stage.scene, level.traps, { depthShiftAt: (x, top) => scenery.depthShiftAt(x, top) });
    if (worldTraps) worldTraps.dispose();
    worldTraps = new Forest.WorldTraps({
      scene: stage.scene,
      particles,
      effects,
      terrain: world.terrain,
      say: (text, x, y, color) => floatingText.spawn(text, x, y, color),
      snapCamera: () => cameraController.snapTo(player)
    }, level.trap, level.specialTraps);
    if (alienEggs) alienEggs.dispose();
    alienEggs = new Forest.AlienEggs({
      scene: stage.scene,
      particles,
      effects,
      terrain: world.terrain,
      say: (text, x, y, color) => floatingText.spawn(text, x, y, color),
      hatch: hatchAlien
    }, level.eggs);
    if (messageSigns) messageSigns.dispose();
    messageSigns = new Forest.MessageSigns(stage.scene, [...domeSignFor(level), ...bossSignFor(level), ...(level.signs || [])], {
      world: level.id, depthShiftAt: (x, top) => scenery.depthShiftAt(x, top)
    });
    if (checkpoint) checkpoint.dispose();
    const checkpointSpot = isTraining || revisit ? null : Levels.checkpoint(level);
    checkpoint = checkpointSpot && new Forest.Checkpoint(stage.scene, checkpointSpot, { particles, depthShiftAt: (x, top) => scenery.depthShiftAt(x, top) });
    if (natives) natives.dispose();
    natives = new Forest.Natives({
      scene: stage.scene, camera: stage.camera, canvas: stage.renderer.domElement,
      terrain: world.terrain, level: isTraining ? { ...level, id: 'training' } : level,
      depthShiftAt: (x, top) => scenery.depthShiftAt(x, top),
      onTalking: talking => Forest.Game.setPaused(talking, 'native'),
      // A native the quest needs has been talked to, or freed from the earth
      onTalk: reachQuestNative,
      onFreed: native => {
        floatingText.spawn('FREED!', native.x, native.top + 2, '#9aff9a');
        reachQuestNative(native);
      },
      airLeft: () => (impediments && (impediments.has('airTimer') || impediments.has('underwater')) ? impediments.state.air : null),
      particles, effects
    });
    if (puzzles) puzzles.dispose();
    puzzles = new Forest.Puzzles({
      scene: stage.scene, particles, terrain: world.terrain, world: level.id,
      depthShiftAt: (x, top) => scenery.depthShiftAt(x, top)
    }, level);
    // The story's side of the level: its quest, its impediments and the boy's look in it
    speech.stop();
    lastQuestNative = null;
    storyMoments = {};
    world.levelPhysics.baseGravityScale = world.levelPhysics.gravityScale;
    if (quests) quests.dispose();
    quests = new Forest.Quests({
      scene: stage.scene, particles, effects, terrain: world.terrain, level: isTraining ? { ...level, quest: null } : level, natives,
      viewTop: () => stage.camera.position.y + stage.viewHeightUnits / 2,
      onProgress: refreshScore,
      onDone: onQuestDone
    });
    if (impediments) impediments.dispose();
    impediments = new Forest.Impediments({
      level: isTraining ? { ...level, impediments: [], lamps: [] } : level,
      scene: stage.scene, camera: stage.camera, canvas: stage.renderer.domElement,
      world, particles, effects, player,
      say: (text, x, y, color) => floatingText.spawn(text, x, y, color),
      isBoySafe, isMonsterNear, depthShiftAt: (x, top) => scenery.depthShiftAt(x, top),
      spawnGhost, steal: stealFromBoy, giveBack: giveBackToBoy,
      shake: (magnitude, seconds) => cameraController.shake(magnitude, seconds)
    });
    heroLook.apply(isTraining ? null : level.look);
    background.setTheme(level.theme);
    stage.setGrade(level.theme);
    stage.scene.background = new THREE.Color(background.topColor);
    // The silent film turns the whole picture black and white, with flickering old-film grain
    document.body.classList.toggle('screen-noir', level.screen === 'noir');
    ambientLeaves.setColors(THEME_LEAF_COLORS[level.theme]);
    ambientLeaves.setWind(0);
    background.setWind(0);
    coins.place(level.coins);
    placeHearts();

    pendingEnemies = level.enemies
      .map(entry => ({ ...entry, triggerX: entry.x - spawnDistanceFor(entry) }))
      .sort((a, b) => a.triggerX - b.triggerX);
    levelEntries = pendingEnemies.slice();
    defeatedEntries = new Set();
    boss = null;
    arenaState = ArenaState.CLOSED;
    nextLevelTimer = 0;

    player.reset(level.playerStartX, maxHp);
    // A start set higher up (a campaign level): he drops in from there onto whatever is below
    if (Number.isFinite(level.playerStartY)) {
      player.y = Config.GROUND_Y + level.playerStartY;
      player.isGrounded = false;
    }
    player.hp = Math.min(hp, maxHp);
    // The level reaches as far left as its ground does (a campaign level's ground can start before 0),
    // so the view at the start shows that side too and the boy can walk over there
    const leftEdge = Math.max(LEFT_EDGE_LIMIT, Math.min(0, ...world.terrain.ground.map(segment => segment.left)));
    player.setBounds(leftEdge === 0 ? 0 : leftEdge + 0.4, level.arena.end);
    cameraController.setBounds(leftEdge, level.arena.end);
    cameraController.snapTo(player);
    refreshHealth();
  }

  // ==========================================
  // The story while playing
  // ==========================================
  /**
   * The sign with the dome's name at the far left of every level (a campaign level can turn it
   * off in the level editor: domeSign false).
   */
  function domeSignFor(levelData) {
    if (isTraining) return [];
    const sign = Levels.domeSign(levelData, levelData.name);
    return sign ? [sign] : [];
  }

  /** The "BOSS AHEAD!" sign just before the arena (a campaign level can turn it off: bossSign false). */
  function bossSignFor(levelData) {
    if (isTraining) return [];
    const sign = Levels.bossSign(levelData);
    return sign ? [sign] : [];
  }

  /** The level's lines for a story moment (written in the level editor), as a list. */
  function speechLinesFor(key) {
    const all = level && level.speech;
    const value = all ? all[key] : null;
    const list = Array.isArray(value) ? value : value ? [value] : [];
    return list.map(text => String(text || '').trim()).filter(Boolean);
  }

  const heroAnchor = () => ({ x: player.x, y: player.y + player.height + 0.2 });

  /** A native's head, for a speech bubble over it. */
  const nativeAnchor = native => () => ({ x: native.x, y: native.top + 1.75 });

  /**
   * One line of a story moment as a speech bubble: "Name: text" is said by that native (or, if no
   * native has that name, by the native the quest counted last, else the nearest one); a line
   * with no name (or "Scott:") is the boy's. *(How it's said)* in it isn't shown.
   */
  function bubbleLine(raw, defaultAnchor) {
    let text = raw;
    let anchor = defaultAnchor;
    const match = raw.match(/^([^:*()]{1,30}?)\s*(\([^)]*\))?\s*:\s*(.+)$/);
    if (match && !/^scott$/i.test(match[1].trim())) {
      const name = match[1].trim().toUpperCase();
      const people = natives ? natives.natives : [];
      const named = people.find(native => native.name.toUpperCase() === name || name.includes(native.name.toUpperCase()));
      const nearest = people.slice().sort((a, b) => Math.abs(a.x - player.x) - Math.abs(b.x - player.x))[0];
      const speaker = named || lastQuestNative || nearest;
      const runner = quests && quests.runnerSpot();
      if (speaker) anchor = nativeAnchor(speaker);
      else if (runner) anchor = () => quests.runnerSpot() || heroAnchor();
      text = match[3];
    } else if (match) {
      text = match[3];
    }
    text = text.replace(/\*?\([^)]*\)\*?/g, ' ').replace(/[*_]/g, '').replace(/^["“]|["”]$/g, '').replace(/\s+/g, ' ').trim();
    return { text, anchor };
  }

  /** Play a story moment's lines (once per level unless `again`); `from` is who says the unnamed lines. */
  function playStoryMoment(key, { from = heroAnchor, delay = 0, again = false } = {}) {
    if (isTraining || (storyMoments[key] && !again)) return 0;
    const lines = speechLinesFor(key);
    if (!lines.length) return 0;
    storyMoments[key] = true;
    const bubbles = lines.map(raw => bubbleLine(raw, from)).filter(line => line.text);
    if (bubbles.length && delay) bubbles[0].delay = delay;
    if (key === 'portal') bubbles.forEach(line => { line.style = 'echo'; });
    speech.play(bubbles);
    return bubbles.reduce((total, line) => total + Forest.SpeechBubbles.secondsFor(line.text), delay);
  }

  /** Walking into the left edge at the start: "I can't go back." */
  function checkGoingBack(deltaSeconds) {
    storyMoments.goBackTimer = Math.max(0, (storyMoments.goBackTimer || 0) - deltaSeconds);
    if (storyMoments.goBackTimer > 0 || player.isDefeated || arenaState !== ArenaState.CLOSED) return;
    if (player.x > player.minX + 0.3 || input.horizontalDirection() >= 0) return;
    if (!speechLinesFor('goBack').length) return;
    storyMoments.goBackTimer = GO_BACK_REPEAT_SECONDS;
    playStoryMoment('goBack', { again: true });
  }

  /** A native the quest needs was talked to or freed. */
  function reachQuestNative(native) {
    if (!quests) return;
    const before = quests.got;
    quests.onNativeReached(native);
    if (quests.got > before) lastQuestNative = native;
  }

  /** The quest is done: its line, and the impediments and looks that wait for it. */
  function onQuestDone() {
    if (revisit || isTraining) return;
    floatingText.spawn('QUEST COMPLETE!', player.x, player.y + player.height + 0.9, '#ffd84a');
    hud.showToast('⭐ QUEST COMPLETE', `${quests.describe()}: bonus points when the guardian falls!`, 4);
    impediments.onQuestDone();
    playStoryMoment('questDone', { delay: 0.4 });
    refreshScore();
  }

  /** A camera caught him: it prints a clone of him (see Forest.ScottClone) that drops in to fight him. */
  function spawnGhost(x) {
    const cloneX = Forest.MathUtils.clamp(x, player.minX + 1, level.arena.start - 1);
    // A clone doesn't count towards (or against) the "every monster" bonus
    addEnemy(new Forest.ScottClone(world, { x: cloneX, onDefeated: onEnemyDefeated, allowLedges: false }));
  }

  /** A robot bird mugs him: a quest thing he collected, or else a coin. @returns {string|null} what it took */
  function stealFromBoy() {
    if (revisit) return null;
    const quest = quests && quests.quest;
    if (quest && quest.kind === 'collect' && quests.got > 0 && !quests.isDone) {
      quests.got--;
      refreshScore();
      const art = Forest.QuestArt.ITEMS[quest.item];
      return art ? art.name.toLowerCase() : 'part';
    }
    if (levelCoins > 0) {
      levelCoins--;
      levelCoinsPicked--;
      coinsCollected--;
      refreshScore();
      return 'coin';
    }
    return null;
  }

  function giveBackToBoy(loot) {
    if (loot === 'coin') {
      levelCoins++;
      levelCoinsPicked++;
      coinsCollected++;
    } else if (quests) {
      quests.count(1);
    }
    refreshScore();
  }

  /** The story's pieces, every frame: quest, impediments, the boy's look, speech bubbles. */
  function updateStory(deltaSeconds) {
    const inArena = revisit ? player.x >= level.arena.start : arenaState !== ArenaState.CLOSED;
    if (quests) quests.update(deltaSeconds, player, { inArena });
    if (impediments && !isTraining) {
      impediments.update(deltaSeconds, player, { inArena });
      if (quests) quests.setHammer(impediments.hammerLift);
      if (impediments.controlsWind) {
        ambientLeaves.setWind(world.levelPhysics.windSpeed);
        background.setWind(world.levelPhysics.windSpeed);
      }
    }
    heroLook.update(deltaSeconds, player);
    speech.update(deltaSeconds);
    if (!isTraining) checkGoingBack(deltaSeconds);
  }

  /**
   * Start the adventure's level `index` (0-based) with the boy's current health carried over.
   * Its world comes from the shuffled run order and gets a freshly rolled course, unless
   * `course` (an already generated level, e.g. on a retry) is given.
   */
  function startLevel(index, hp, maxHp, { course = null, note = '', seed, toBoss = false, revisiting = false, fromCheckpoint = null } = {}) {
    isTraining = false;
    checkpointSave = fromCheckpoint;
    hasWon = false;
    // A retry of a visited dome is still a visit; anything else isn't
    if (!course && !revisiting) revisit = null;
    const isRevisit = Boolean(revisit);
    levelIndex = index;
    if (Forest.HeroVoice) Forest.HeroVoice.setLevel(index + 1);
    if (!isRevisit) interludeWatched = false;
    if (!course) levelStart = { points, coins: coinsCollected, coinsOffered, maxHp };
    if (!isRevisit && !isTestPlay()) Forest.Stats.raise('furthestLevel', index + 1);
    levelCoins = 0;
    levelCoinsPicked = 0;
    levelMonstersDefeated = 0;
    perfectBonusesShown = false;
    pendingQuestBonus = 0;
    const worldTheme = course || Levels.themes[runOrder[index]];
    // A new level opens with its part of the story (a retry goes straight back in); a narrated
    // page shows the words its voice speaks
    // (After an interlude that leads straight into it, the interlude was its start: no page)
    const ledIn = isCampaign && index > 0 && leadsIn(campaignLevels[index - 1]);
    const voice = course || isRevisit || ledIn ? null : storyVoice('start', index);
    const story = course || isRevisit || ledIn ? null : voice ? voice.paragraphs : Forest.Story.levelStart({
      position: index,
      total: runOrder.length,
      worldId: worldTheme.id,
      previousWorldId: index > 0 ? Levels.themes[runOrder[index - 1]].id : null,
      // A campaign level's own text from the level editor, if it has some
      custom: isCampaign && campaignLevels[index] ? campaignLevels[index].storyStart : null
    });
    loadBehindScreen({
      icon: worldTheme.icon,
      heading: isRevisit ? `DOME ${index + 1} · DRY RUN` : fromCheckpoint ? `LEVEL ${index + 1} · BACK TO THE CHECKPOINT` : course ? `LEVEL ${index + 1} · TRY AGAIN!` : `LEVEL ${index + 1}`,
      title: worldTheme.name,
      subtitle: worldTheme.flavor,
      story,
      voice,
      note: isRevisit
        ? 'This dome is already free: a dry run. Monsters and coins are here, but nothing counts. The portal waits where the guardian fell.'
        : note,
      minSeconds: course || isRevisit ? RETRY_LOADING_SECONDS : LEVEL_LOADING_SECONDS,
      build: () => {
        // A continued adventure rebuilds the very same course from its saved seed
        const levelData = course || (isCampaign
          ? Levels.fromLayout(worldTheme, campaignLevels[index], index, campaignLevels.slice(0, index + 1).map(entry => entry.world))
          : Levels.generate(worldTheme, { position: index, seed }));
        buildLevel(levelData, { hp, maxHp });
        logLevelStart({ isNewGo: !course && seed === undefined, toBoss });
        if (isRevisit) {
          // (Nothing saved: the adventure stays saved at the map)
          setUpRevisit();
          refreshScore();
          refreshPoints();
          return;
        }
        if (toBoss) skipToArena();
        if (fromCheckpoint) restoreCheckpoint(fromCheckpoint);
        // A test level has its own save, so it never overwrites the saved adventure
        if (isTestLevel) saveTestLevel();
        else if (!isCampaignTest) saveRun(Math.min(hp, maxHp), maxHp);
        coinsOffered = levelStart.coinsOffered + level.coins.length;
        refreshScore();
        refreshPoints();
      },
      onReady: () => {
        // Straight to the boss, or back at the checkpoint: no arrival words
        if (toBoss || fromCheckpoint) return;
        // His first words in the dome (set in the level editor), again on every restart of the level
        playStoryMoment('arrival', { delay: 0.8, again: true });
        Sfx.waveStart();
        hud.showBanner({
          title: `LEVEL ${level.number}: ${level.name}`,
          subtitle: isRevisit ? 'A dry run: nothing counts.' : level.flavor,
          variant: 'wave',
          seconds: 3.4
        });
      }
    });
  }

  /** Past the checkpoint, on the ground or over it at any height: the flag goes up and everything is saved as it is. */
  function checkCheckpoint(deltaSeconds) {
    if (!checkpoint) return;
    checkpoint.update(deltaSeconds);
    if (checkpointSave || player.isDefeated || player.x < checkpoint.x || arenaState !== ArenaState.CLOSED) return;
    // He always comes back at the flag: it stands on solid ground, clear of pits and traps
    checkpointSave = saveCheckpoint({ x: checkpoint.x, y: checkpoint.top });
    // A pit after passing over it brings him back to the flag too, not to before it
    if (player.safeX < checkpoint.x) {
      player.safeX = checkpoint.x;
      player.safeY = checkpoint.top;
    }
    checkpoint.raise();
    Sfx.puzzleSolved();
    hud.showToast('🚩 CHECKPOINT!', 'If you fall, you start again from here, with everything you have now.', 3.5);
  }

  /** Everything he has and has done in the level so far. */
  function saveCheckpoint(spot) {
    const save = {
      spot, points, coinsCollected, levelCoins, levelCoinsPicked, levelMonstersDefeated, levelEntries,
      defeatedEntries: [...defeatedEntries],
      maxHp: player.maxHp,
      coins: coins.coins.map(({ x, y, mesh }) => ({ x, y, depth: mesh.position.z })),
      hearts: hearts.hearts.filter(heart => heart.stays).map(({ x, y, depth }) => ({ x, y, depth })),
      // The monsters still to come, and those about now (they come down again where they started)
      enemies: [...pendingEnemies, ...enemies.filter(enemy => enemy.isLevelMonster && enemy.isHittable).map(enemy => enemy.levelEntry)]
        .sort((a, b) => a.triggerX - b.triggerX),
      storyMoments: { ...storyMoments },
      quests: quests.snapshot(), natives: natives.snapshot(), puzzles: puzzles.snapshot(), eggs: alienEggs.snapshot(), impediments: impediments.snapshot()
    };
    // What a robot bird is off with (or dropped) is his again
    save.impediments.loot.forEach(loot => {
      if (loot === 'coin') {
        save.coinsCollected++;
        save.levelCoins++;
        save.levelCoinsPicked++;
      } else save.quests.got++;
    });
    return save;
  }

  /** The level has just been built afresh: make it as it was at the checkpoint, with him standing there. */
  function restoreCheckpoint(save) {
    ({ points, coinsCollected, levelCoins, levelCoinsPicked, levelMonstersDefeated } = save);
    coins.place(save.coins);
    hearts.clear();
    save.hearts.forEach(({ x, y, depth }) => hearts.place(x, y, depth));
    pendingEnemies = save.enemies.slice();
    levelEntries = save.levelEntries;
    defeatedEntries = new Set(save.defeatedEntries);
    storyMoments = { ...save.storyMoments };
    natives.restore(save.natives);
    quests.restore(save.quests);
    puzzles.restore(save.puzzles);
    alienEggs.restore(save.eggs);
    impediments.restore(save.impediments);
    if (save.quests.isDone) {
      impediments.onQuestDone({ quiet: true });
    }
    if (checkpoint) checkpoint.raise({ quiet: true });
    player.reset(save.spot.x, save.maxHp);
    player.y = save.spot.y;
    player.safeY = save.spot.y;
    refreshHealth();
    cameraController.snapTo(player);
  }

  /** After a defeat past the checkpoint: back to it, with full hearts and all he had there. */
  function retryFromCheckpoint() {
    const save = checkpointSave;
    startLevel(levelIndex, save.maxHp, save.maxHp, { course: level, fromCheckpoint: save });
  }

  /** TESTING ONLY: put the boy at the arena's entrance (nothing on the way is left), so the boss fight starts right away. */
  function skipToArena() {
    pendingEnemies = [];
    const { hp, maxHp } = player;
    player.reset(level.arena.start + ARENA_TRIGGER_INSET + 0.5, maxHp);
    player.hp = hp;
    refreshHealth();
    cameraController.snapTo(player);
  }

  /**
   * A cleared dome visited again (a dry run): its monsters and coins are all there, but the
   * guardian's arena is empty, with the portal already open where the fight took place.
   */
  function setUpRevisit() {
    const { arena } = level;
    const x = (arena.start + arena.end) / 2;
    arenaState = ArenaState.PORTAL;
    portal = new Forest.BossPortal(world, { x, floorY: world.terrain.groundTopAt(x), color: level.portal }, enterPortal);
    portal.open();
  }

  /**
   * Visit cleared dome `index` again (chosen on the map). `cleared` domes are done; the points,
   * coins and hearts he has now are what he goes back to the map with, whatever happens inside.
   */
  function startRevisit(index, { cleared, hp, maxHp }) {
    revisit = { cleared, hp, maxHp, points, coins: coinsCollected, coinsOffered };
    startLevel(index, hp, maxHp, { revisiting: true });
  }

  /** Through the portal of a visited dome: back to the map, just as he left it. */
  function endRevisit() {
    leaveRevisit();
    showWorldMap({ save: false });
  }

  /** The pause menu's map during a dry run: the next dome chosen, so out of the dry run and into it. */
  function leaveRevisitForNextDome() {
    leaveRevisit();
    advanceToNextLevel();
    closeMainMenu();
  }

  /** Out of the dry run: the adventure as it was before it (points, coins, hearts, the dome reached). */
  function leaveRevisit() {
    const back = revisit;
    revisit = null;
    levelIndex = back.cleared - 1;
    points = back.points;
    coinsCollected = back.coins;
    coinsOffered = back.coinsOffered;
    player.maxHp = back.maxHp;
    player.hp = Math.min(back.hp, back.maxHp);
    refreshHealth();
    refreshPoints();
  }

  /**
   * Build a level (or training ground) behind the loading screen, with the game paused until it's
   * ready. `onReady` runs as the screen fades out.
   */
  function loadBehindScreen({ build, onReady, ...screen }) {
    Forest.Game.setPaused(true, 'loading');
    Forest.LoadingScreen.run({
      ...screen,
      build,
      onReady: () => {
        Forest.Game.setPaused(false, 'loading');
        if (onReady) onReady();
      },
      // The level couldn't be built (the card shows why): back to the title screen, not stuck there
      onFail: () => {
        Forest.Game.setPaused(false, 'loading');
        isTestLevel = false;
        isCampaignTest = false;
        Forest.Game.exitToTitle();
      }
    });
  }

  /**
   * A brand new adventure: every world once, in a new random order, each with a new course.
   * @param {string} [note] an extra line for the loading screen
   */
  function startAdventure(note = '') {
    isTestLevel = false;
    isCampaignTest = false;
    // The levels made in the level editor (see editor.html); freshly rolled ones only if there are none
    if (!enterCampaign(loadCampaignLevels())) {
      isCampaign = false;
      runOrder = Levels.createRun();
    }
    points = 0;
    coinsCollected = 0;
    coinsOffered = 0;
    bestPointsBeforeRun = loadBest(BEST_POINTS_STORAGE_KEY);
    countStat('adventuresStarted');
    Forest.PlayLog.startAdventure(Difficulty.current.id);
    const { startHearts } = Difficulty.current;
    startLevel(0, startHearts, startHearts, { note });
  }

  // --- Continuing an adventure after the game was closed ---
  /** Remember where the adventure is: the level just started, with the score, coins and hearts it started with. */
  /**
   * Save the adventure: as a level starts (Continue plays it again from its start), or with
   * `atMap` as the map of the void opens after a level is won (Continue opens the map again, to
   * choose the next dome, with the points, coins and hearts he had then).
   */
  function saveRun(hp, maxHp, { atMap = false } = {}) {
    try {
      localStorage.setItem(isCampaign ? SAVED_CAMPAIGN_STORAGE_KEY : SAVED_RUN_STORAGE_KEY, JSON.stringify({
        version: SAVED_RUN_VERSION,
        difficultyId: Difficulty.current.id,
        runOrder,
        levelIndex: atMap ? levelIndex + 1 : levelIndex,
        // The next level's course is rolled when it starts (a campaign level has its own layout)
        seed: atMap ? 0 : level.seed,
        points: atMap ? points : levelStart.points,
        coins: atMap ? coinsCollected : levelStart.coins,
        coinsOffered: atMap ? coinsOffered : levelStart.coinsOffered,
        hp,
        maxHp,
        atMap,
        interludeWatched: atMap && interludeWatched
      }));
    } catch (error) {
      // Storage unavailable: the adventure just can't be continued later
    }
  }

  /**
   * The saved adventure (or with `campaign`, the saved campaign), or null if there isn't one (or
   * it's from an older version of the game, or the campaign's worlds have changed since).
   */
  function loadSavedRun({ campaign = hasCampaignLevels() } = {}) {
    try {
      const saved = JSON.parse(localStorage.getItem(campaign ? SAVED_CAMPAIGN_STORAGE_KEY : SAVED_RUN_STORAGE_KEY));
      const themeCount = Levels.themes.length;
      const expectedOrder = campaign ? campaignRunOrder(loadCampaignLevels()) : null;
      const length = campaign ? expectedOrder.length : themeCount;
      const isValid = saved && saved.version === SAVED_RUN_VERSION
        && Difficulty.LEVELS[saved.difficultyId]
        && Array.isArray(saved.runOrder) && saved.runOrder.length === length && length > 0
        && (campaign ? saved.runOrder.every((index, i) => index === expectedOrder[i]) : new Set(saved.runOrder).size === themeCount)
        && saved.runOrder.every(index => Number.isInteger(index) && index >= 0 && index < themeCount)
        && Number.isInteger(saved.levelIndex) && saved.levelIndex >= 0 && saved.levelIndex < length
        && ['seed', 'points', 'coins', 'coinsOffered', 'hp', 'maxHp'].every(key => Number.isFinite(saved[key]))
        && saved.hp > 0 && saved.maxHp > 0;
      return isValid ? saved : null;
    } catch (error) {
      return null;
    }
  }

  function clearSavedRun() {
    try {
      localStorage.removeItem(isCampaign ? SAVED_CAMPAIGN_STORAGE_KEY : SAVED_RUN_STORAGE_KEY);
    } catch (error) {
      // Nothing to clear
    }
  }

  /** A saved adventure (or campaign) that can be continued at the current difficulty (picking another one means a new game). */
  function continuableRun({ campaign = hasCampaignLevels() } = {}) {
    const saved = loadSavedRun({ campaign });
    return saved && saved.difficultyId === Difficulty.current.id ? saved : null;
  }

  /**
   * Pick the saved adventure up again: at the start of the level it was on, or (saved at the map)
   * back on the map of the void, to choose that level's dome (`fromMap`: it was just chosen on the
   * menu's map, so straight into it).
   */
  function continueAdventure(saved, { fromMap = false } = {}) {
    takeUpSavedRun(saved);
    const note = '▶ WELCOME BACK! CONTINUING YOUR ADVENTURE';
    if (saved.atMap && !fromMap) {
      levelIndex = saved.levelIndex - 1;
      // (Already saved there: nothing to save again)
      showWorldMap({ save: false, hp: saved.hp, maxHp: saved.maxHp, onPick: () => startLevel(saved.levelIndex, saved.hp, saved.maxHp, { note }) });
      return;
    }
    startLevel(saved.levelIndex, saved.hp, saved.maxHp, { seed: saved.atMap ? undefined : saved.seed, note });
  }

  /** The saved adventure's worlds, points and coins, ready to play on. */
  function takeUpSavedRun(saved) {
    isTestLevel = false;
    isCampaignTest = false;
    if (!enterCampaign(loadCampaignLevels())) {
      isCampaign = false;
      runOrder = saved.runOrder.slice();
    }
    points = saved.points;
    coinsCollected = saved.coins;
    coinsOffered = saved.coinsOffered;
    // (Saved in a level: the interlude before it was watched, or that level wouldn't have opened)
    interludeWatched = !saved.atMap || Boolean(saved.interludeWatched);
    bestPointsBeforeRun = loadBest(BEST_POINTS_STORAGE_KEY);
  }

  /**
   * The menu's map (title screen or pause menu): visit a cleared dome of the saved adventure again.
   * Afterwards it carries on from where it's saved (mid-level: that level starts over).
   */
  function revisitSaved(index) {
    reloadCampaignLevels(() => {
      const saved = continuableRun();
      if (!saved || index >= saved.levelIndex) return;
      takeUpSavedRun(saved);
      startRevisit(index, { cleared: saved.levelIndex, hp: saved.hp, maxHp: saved.maxHp });
      closeMainMenu();
    });
  }

  // --- The campaign: the hand-made levels (see editor.html) ---
  /** The campaign's levels (Forest.CampaignLevels), leaving out any of a world the game doesn't have. */
  function loadCampaignLevels() {
    const levels = (Forest.CampaignLevels && Forest.CampaignLevels.levels) || [];
    return levels.filter(entry => entry && Levels.themes.some(theme => theme.id === entry.world) && Array.isArray(entry.ground) && entry.arena);
  }

  /** True when there are campaign levels to play (the adventure is made of them). */
  function hasCampaignLevels() {
    return loadCampaignLevels().length > 0;
  }

  /** How long to wait for the campaign file to load again before carrying on with what's loaded. */
  const CAMPAIGN_RELOAD_TIMEOUT_MS = 4000;
  let isReloadingCampaign = false;

  /**
   * Read src/campaign/campaignLevels.js again (it may have been saved by the level editor since the
   * game started), then carry on. If it can't be loaded, the levels already loaded are used.
   */
  function reloadCampaignLevels(then) {
    if (isReloadingCampaign) return;
    isReloadingCampaign = true;
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      isReloadingCampaign = false;
      script.remove();
      then();
    };
    const script = document.createElement('script');
    script.src = `src/campaign/campaignLevels.js?t=${Date.now()}`;
    script.onload = finish;
    script.onerror = finish;
    setTimeout(finish, CAMPAIGN_RELOAD_TIMEOUT_MS);
    document.head.appendChild(script);
  }

  /**
   * The editor's draft levels (for a test play), or null. A draft with no edits is only a copy of
   * the file as it was then: the file itself is played instead (it may have changed since).
   */
  function loadCampaignDraft() {
    try {
      const draft = JSON.parse(localStorage.getItem(CAMPAIGN_DRAFT_STORAGE_KEY));
      if (!draft || !Array.isArray(draft.levels)) return null;
      const format = Forest.CampaignFormat;
      return !format || format.draftHasEdits(draft) ? draft.levels : null;
    } catch (error) {
      return null;
    }
  }

  /** The worlds of the campaign's levels, as indices into Levels.themes. */
  function campaignRunOrder(levels) {
    return levels.map(entry => Levels.themes.findIndex(theme => theme.id === entry.world));
  }

  /** Get ready to play these campaign levels. Returns false when there are none. */
  function enterCampaign(levels) {
    campaignLevels = levels;
    if (campaignLevels.length === 0) return false;
    isTestLevel = false;
    isCampaign = true;
    runOrder = campaignRunOrder(campaignLevels);
    return true;
  }

  /**
   * Test-play one campaign level from the editor (its draft if it has one): full hearts, nothing
   * saved; winning it goes back to the title screen.
   * @param {number} number the level's number (1 = first)
   */
  function playCampaignTest(number, { toBoss = false } = {}) {
    const levels = loadCampaignDraft() || loadCampaignLevels();
    if (!enterCampaign(levels)) return false;
    isCampaignTest = true;
    const index = Math.max(0, Math.min(levels.length - 1, number - 1));
    points = 0;
    coinsCollected = 0;
    coinsOffered = 0;
    bestPointsBeforeRun = loadBest(BEST_POINTS_STORAGE_KEY);
    const { maxHearts } = Difficulty.current;
    startLevel(index, maxHearts, maxHearts, { note: `\u270F\uFE0F EDITOR TEST \u00B7 LEVEL ${index + 1}${toBoss ? ' \u00B7 AT THE BOSS' : ''}`, toBoss });
    return true;
  }

  /** A fresh adventure (also after an editor test level). */
  function startNewRun(note = '') {
    startAdventure(note);
  }

  /** The title screen's big button: CONTINUE when there's a saved adventure at this difficulty, otherwise PLAY. */
  function titlePlayAction() {
    const saved = continuableRun();
    if (!saved) return { action: 'title' };
    return { action: 'continue', detail: saved.atMap ? `MAP · DOME ${saved.levelIndex + 1}` : `LEVEL ${saved.levelIndex + 1}` };
  }

  /** What starting a new adventure from the menu would wipe out, for its "are you sure?" ('' for nothing). */
  function newAdventureLoss() {
    const saved = loadSavedRun();
    // (Leaving training goes on with the saved adventure, unless another difficulty was picked)
    if (!saved || (isTraining && continuableRun())) return '';
    return `Your ${Difficulty.LEVELS[saved.difficultyId].label} adventure is at level ${saved.levelIndex + 1}. A new one starts at level 1, and you can't go back to this one.`;
  }

  /** The same for the menu's big button: with another difficulty picked, it starts a new adventure. */
  function playLoss(carriesOn) {
    const saved = loadSavedRun();
    if (!saved || carriesOn) return '';
    const { label } = Difficulty.LEVELS[saved.difficultyId];
    return saved.difficultyId === Difficulty.current.id ? newAdventureLoss()
      : `You picked ${Difficulty.current.label}, so a new adventure starts at level 1. Your ${label} adventure is at level ${saved.levelIndex + 1}, and you can't go back to it. To keep it, change back to ${label}.`;
  }

  /** Take the main menu away (PLAY, RESUME or Esc) and let the game run again. */
  function closeMainMenu() {
    hasStarted = true;
    Forest.MainMenu.hide();
    Forest.Game.setPaused(false, 'main-menu');
    Forest.Music.setMenu(false); // from the menu's theme to the world's (RESUME: carries on in place)
    Forest.Music.setPaused(false);
  }

  /** The note on the loading screen when a game starts over at a new difficulty. */
  function difficultyNote() {
    const { label, startHearts } = Difficulty.current;
    return `DIFFICULTY: ${label} · ${startHearts} HEARTS`;
  }

  /**
   * The pause menu's big button (or Esc): back to the game, or, if a different difficulty was
   * picked meanwhile, a fresh game at that difficulty.
   */
  function playFromPauseMenu() {
    if (Difficulty.current.id !== pausedDifficultyId) {
      if (isTraining) startTrainingSession(difficultyNote());
      else startNewRun(difficultyNote());
    }
    closeMainMenu();
  }

  /** Esc (or ☰ on phones) during a game: pause and bring up the main menu, with its theme song. */
  function openPauseMenu() {
    if (!hasStarted || Forest.LoadingScreen.isBusy || Forest.MainMenu.isOpen || Forest.WorldMap.isOpen) return;
    Forest.Game.setPaused(true, 'main-menu');
    Forest.Music.setMenu(true, true); // the world's music waits for RESUME
    pausedDifficultyId = Difficulty.current.id;
    Forest.MainMenu.show({
      mode: 'pause',
      onPlay: playFromPauseMenu,
      // The adventure's map (not in training or an editor test; in a test level, the saved adventure's)
      onMap: isTraining || isCampaignTest ? null : () => openMenuMap(isTestLevel ? 'test' : 'pause'),
      onNewGame: () => {
        if (isTraining) Forest.Game.endTraining();
        else startNewRun(); // pauses for its loading screen before the menu lets go
        closeMainMenu();
      },
      getNewGameLoss: newAdventureLoss,
      getPlayLoss: () => playLoss(isTraining || Difficulty.current.id === pausedDifficultyId),
      getBestPoints: () => loadBest(BEST_POINTS_STORAGE_KEY)
    });
  }

  // Esc opens the pause menu, and closes it again. (The scrapbook and the gallery close
  // themselves on Esc, so it's left to them while one of them is open.)
  window.addEventListener('keydown', event => {
    if (event.code !== 'Escape' || event.repeat || Forest.MainMenu.isCoveredByOverlay()) return;
    if (Forest.ExitButton && Forest.ExitButton.isOpen) return; // the exit dialog takes Esc itself
    if (!Forest.MainMenu.isOpen) openPauseMenu();
    else if (hasStarted) Forest.MainMenu.play();
  }, true);

  /** Try the current level again from its start, with full health (same course as before). */
  function retryLevel() {
    points = levelStart.points;
    coinsCollected = levelStart.coins;
    bestPointsBeforeRun = loadBest(BEST_POINTS_STORAGE_KEY);
    startLevel(levelIndex, levelStart.maxHp, levelStart.maxHp, { course: level });
  }

  function spawnDistanceFor(entry) {
    return entry.kind === 'mushroom' ? MUSHROOM_SPAWN_DISTANCE : SKY_SPAWN_DISTANCE;
  }

  /** Drop in every enemy the boy has come close enough to. */
  function spawnApproachingEnemies() {
    while (pendingEnemies.length > 0 && player.x >= pendingEnemies[0].triggerX) {
      spawnLevelEnemy(pendingEnemies.shift());
    }
  }

  function spawnLevelEnemy(entry) {
    const levelEntry = entry; // as the level has it (a checkpoint puts it back)
    // One placed on the first natives' ground comes down on the next stretch instead
    if (natives && natives.isInHaven(entry.x)) {
      const { y, ...rest } = entry;
      entry = { ...rest, x: world.terrain.safeGroundFrom(natives.haven.right + HAVEN_SPAWN_GAP) };
    }
    const difficulty = Difficulty.current;
    // About half of them may come down on a ledge above, the rest land on the ground
    // The level may say where it lands (on a sky island, or under one); otherwise it's a coin toss
    const allowLedges = entry.allowLedges !== undefined ? entry.allowLedges : Math.random() < LEDGE_LANDING_CHANCE;
    // Never right on top of the boy (he may have run ahead): a few steps further on (but one put
    // on a ledge by hand stays on it)
    if (Math.abs(entry.x - player.x) < SPAWN_MIN_DISTANCE && !Number.isFinite(entry.y)) entry = { ...entry, x: player.x + SPAWN_MIN_DISTANCE };
    // A monster placed by hand (a campaign level) lands on the very ledge or ground it was put on,
    // unless it isn't allowed on ledges: then it drops to the ground
    const standOnY = Number.isFinite(entry.y) && entry.allowLedges !== false ? Config.GROUND_Y + entry.y : undefined;
    const options = { x: entry.x, onDefeated: onEnemyDefeated, allowLedges, standOnY };
    let enemy;
    if (entry.kind === 'mushroom') {
      enemy = new Forest.EvilMushroom(world, { x: entry.x, patrolDistance: LEVEL_PATROL_DISTANCE, allowLedges, standOnY }, onEnemyDefeated);
    } else if (entry.kind === 'mutant') {
      // A new random monster every time, so the scrapbook keeps filling up
      // The future-tech worlds are crawling with cybernetic mutants
      const cyber = level.future && Math.random() < FUTURE_CYBER_CHANCE ? true : undefined;
      // Easier difficulties meet weaker (fewer abilities, less health) monsters in the later worlds
      const power = Math.max(1, Math.round(entry.power * difficulty.monsterPowerScale));
      const genome = Forest.MonsterForge.generate({ power, cyber, ...pickedAbilities(entry), excludeAbilities: lockedMutantAbilities() });
      enemy = Forest.MonsterForge.create(world, { ...options, genome, stats: Forest.MonsterForge.statsFor(genome, difficulty) });
    } else {
      const ramp = levelIndex * RAMP_PER_LEVEL * difficulty.cycleRamp;
      const stats = Forest.WaveDirector.creatureStats(entry.kind, difficulty, ramp);
      enemy = new Forest.SkyCreatures[entry.kind](world, { ...options, stats });
    }
    // Drawn at its own depth if the level editor gave it one (see SkyCreature / EvilMushroom meshZ)
    if (Number.isFinite(entry.depth)) enemy.meshZ = entry.depth;
    // It guards its own patch (flyers already keep to their stretch of sky)
    if (enemy.leashTo) enemy.leashTo(enemy.x, LEVEL_ROAM_DISTANCE);
    // Some walk off the end of their ledge and carry on down on the ground
    // (A campaign monster may have its own chance, in percent, see the level editor)
    const dropChance = Number.isFinite(entry.dropOffChance) ? entry.dropOffChance / 100 : LEDGE_DROP_CHANCE;
    // One riding a moving ledge never steps off it
    enemy.canDropOffLedges = !(enemy.surface && enemy.surface.move) && Math.random() < dropChance;
    // Counts towards the "every monster defeated" bonus
    enemy.isLevelMonster = true;
    enemy.levelEntry = levelEntry;
    // Which kind it was placed as (a "harm none" quest asks after one kind)
    enemy.spawnKind = entry.kind;
    addEnemy(enemy);
  }

  /**
   * A little crawler hops out of a hatched alien egg (see Forest.AlienEggs) at the boy: smaller
   * than the world's own crawlers, with less health.
   */
  function hatchAlien(x, y, direction) {
    const ramp = levelIndex * RAMP_PER_LEVEL * Difficulty.current.cycleRamp;
    const stats = Forest.WaveDirector.creatureStats('crawler', Difficulty.current, ramp);
    const hatchling = new Forest.SkyCreatures.crawler(world, {
      x, allowLedges: false, onDefeated: onEnemyDefeated, sizeScale: HATCHLING_SIZE,
      stats: { ...stats, hp: Math.max(1, Math.ceil(stats.hp * HATCHLING_HP_SHARE)) },
      launch: { y, velocityX: direction * HATCHLING_HOP_SPEED_X, velocityY: HATCHLING_HOP_SPEED_Y }
    });
    if (hatchling.leashTo) hatchling.leashTo(hatchling.x, LEVEL_ROAM_DISTANCE);
    addEnemy(hatchling);
  }

  /** Enemies left far behind are removed (no reward), so long levels stay light. */
  function despawnDistantEnemies() {
    enemies.forEach(enemy => {
      if (enemy !== boss && !enemy.isGone && enemy.x < player.x - DESPAWN_DISTANCE) enemy.remove();
    });
  }

  /** Walking into the arena shuts it behind the boy and brings down the boss. */
  function updateArena(deltaSeconds) {
    if (isTraining || !level.boss) return;
    // Beaten together with the boss: nothing moves on (no portal) while the DEFEATED card is up
    if (player.isDefeated && arenaState === ArenaState.BOSS_DOWN) return;
    if (portal) portal.update(deltaSeconds, player);

    if (arenaState === ArenaState.CLOSED && player.x >= level.arena.start + ARENA_TRIGGER_INSET && !player.isDefeated) {
      enterArena();
    } else if (arenaState === ArenaState.INTRO) {
      introTimer -= deltaSeconds;
      if (introTimer <= 0) spawnBoss();
    } else if (arenaState === ArenaState.FIGHTING) {
      updateBossFight(deltaSeconds);
    } else if (arenaState === ArenaState.BOSS_DOWN) {
      // Minions still dropping in when the boss fell go up as soon as they can be hit
      enemies.forEach(enemy => {
        if (enemy.isBossCompanion && enemy.isHittable) collapse(enemy);
      });
      // The bar stays up for whatever the boss split into: their health together, out of the boss's own
      const leftoverHp = enemies.reduce((total, enemy) => total + (enemy.isGone || enemy.isBossCompanion ? 0 : Math.max(0, enemy.hp)), 0);
      hud.showBossBar(bossName, boss ? leftoverHp / boss.maxHp : 0, bossStage);
      if (enemies.every(enemy => enemy.isGone)) openPortal();
    } else if (arenaState === ArenaState.CLEARED) {
      nextLevelTimer -= deltaSeconds;
      if (nextLevelTimer > 0) return;
      // The quest done: its bonus in a banner of its own, then the coins are counted
      if (pendingQuestBonus) awardQuestBonus();
      else startCoinTally();
    } else if (arenaState === ArenaState.COIN_TALLY) {
      updateCoinTally(deltaSeconds);
    } else if (arenaState === ArenaState.ADVANCING) {
      nextLevelTimer -= deltaSeconds;
      if (nextLevelTimer > 0) return;
      // Every coin or every monster: a bonus banner first, then the portal is ready
      if (!perfectBonusesShown && awardPerfectBonuses()) return;
      readyPortal();
    } else if (arenaState === ArenaState.ENTERING) {
      nextLevelTimer -= deltaSeconds;
      if (nextLevelTimer <= 0) showLevelEndStory();
    }
  }

  /** Walking in shuts the arena behind the boy; the boss drops in a moment later. */
  function enterArena() {
    const { arena } = level;
    if (!bossFightStart) bossFightStart = { points, coins: coinsCollected, maxHp: player.maxHp };
    playStoryMoment('arena', { delay: 0.3 });
    logLeftBehind();
    arenaState = ArenaState.INTRO;
    introTimer = BOSS_INTRO_SECONDS;
    player.setBounds(arena.start + 0.5, arena.end - 0.3);
    cameraController.lockTo(arena.start, arena.end);
    // Stragglers outside the arena can't reach the fight any more; the rest stay on screen
    enemies.forEach(enemy => {
      if (enemy.x < arena.start) enemy.remove();
      else confineToArena(enemy);
    });
    pendingEnemies = [];
    hud.hideBanner();
    Forest.Music.setBossFight(true); // this boss's own fight theme
    Sfx.golemRoar();
    cameraController.shake(0.2, 0.6);
  }

  /** The boss drops in with its first minions, and its powers wake up. */
  function spawnBoss() {
    const { boss: bossData } = level;
    arenaState = ArenaState.FIGHTING;
    bossStage = 1;
    const difficulty = Difficulty.current;
    const { hpScale } = bossEase();
    const stats = {
      hp: Math.max(8, Math.round((bossData.hp + difficulty.creatureHpBonus * 6) * hpScale)),
      damage: 1,
      speed: difficulty.creatureSpeed
    };
    // Bosses always land on the arena floor, never on its ledges
    const bossOptions = {
      x: bossData.x, stats, sizeScale: bossData.sizeScale, onDefeated: onBossDefeated, allowLedges: false,
      // Some bosses fight their own way (see the boss entries in Forest.Levels)
      keepDistance: bossData.keepDistance
    };
    bossName = bossData.name;
    if (bossData.kind === 'mutant') {
      // Seeded, so the same world always has the very same monster
      const genome = Forest.MonsterForge.generate({
        power: bossData.power, movement: bossData.movement, seed: bossData.seed, cyber: Boolean(bossData.cyber), excludeAbilities: lockedMutantAbilities()
      });
      boss = Forest.MonsterForge.create(world, { ...bossOptions, genome });
      boss.lockedAbilities = lockedMutantAbilities(); // its rage doesn't unlock them either
    } else {
      boss = new Forest.SkyCreatures[bossData.kind](world, bossOptions);
    }
    // Super armour: hits make it flinch, but never knock it back or stun it
    boss.isBoss = true;
    boss.knockbackResistance = 1;
    addEnemy(boss);
    summonCompanions(stageMinions());
    minionTimer = minionTrickleSeconds();
    paidMinionsLeft = stageMinions() + PAID_MINION_REFILLS;
    bossPowers.start({
      signature: bossData.signature, arena: level.arena, boss, player,
      ledges: level.platforms.filter(platform => platform.arenaLedge),
      intervalScale: bossEase().castIntervalScale
    });
    bossWeakness.start({ signature: bossData.signature, boss, player });
    Sfx.waveStart();
    hud.showBossBar(bossName, 1, 1);
    // The banner tells its tip and weakness too (in the campaign only on EASY: on the harder ones the player finds them out)
    const tellsSecrets = !isCampaign || Difficulty.current === Difficulty.LEVELS.EASY;
    const weaknessHint = tellsSecrets ? Forest.BossWeakness.hintFor(bossData.signature) : '';
    const weaknessLine = weaknessHint ? `<br>⭐ WEAKNESS: ${weaknessHint}` : '';
    const tip = tellsSecrets && bossData.tip ? ` ${bossData.tip}` : '';
    hud.showBanner({ title: `BOSS: ${bossName}`, subtitle: `${bossData.flavor}${tip}<br>STAGE 1 OF 3 &middot; It brought little helpers!${weaknessLine}`, variant: 'boss', seconds: weaknessHint ? 5 : 3.4 });
  }

  /**
   * Which of BOSS_SETTINGS a level's boss gets: its own (a campaign level's bossDifficulty), or
   * the adventure's usual one for its place (see Levels.bossDifficultyFor).
   * @param {number} number the level's number (1 = first)
   * @param {number} total how many levels the adventure has
   */
  function bossSettingFor(number, total) {
    // A campaign level may set its own (in the level editor)
    const own = isCampaign && campaignLevels[number - 1] && campaignLevels[number - 1].bossDifficulty;
    if (BOSS_SETTINGS[own]) return own;
    return Levels.bossDifficultyFor(number, total);
  }

  /** How much easier (or harder) this level's boss goes (see BOSS_SETTINGS). */
  function bossEase() {
    // TESTING ONLY: a test level may pick its own
    if (isTestLevel && testBossSetting) return BOSS_SETTINGS[testBossSetting];
    return BOSS_SETTINGS[bossSettingFor(level.number, runOrder.length)];
  }

  /** How many minions the current stage keeps in the arena. */
  function stageMinions() {
    const fewer = bossEase().fewerMinions;
    return Math.max(1, STAGE_MINIONS[bossStage - 1] - fewer + (Difficulty.current.bossMinionBonus || 0));
  }

  /** Time between minions trickling in during the current stage. */
  function minionTrickleSeconds() {
    return MINION_TRICKLE_SECONDS[bossStage - 1] * bossEase().trickleScale;
  }

  function livingMinions() {
    return enemies.filter(enemy => enemy.isBossCompanion && !enemy.isGone).length;
  }

  /** Arena enemies keep their whole body on screen (the arena is exactly one screen wide). */
  function confineToArena(enemy) {
    if (enemy.confineTo) enemy.confineTo(level.arena.start, level.arena.end);
  }

  /**
   * Every trick the boss has, as Monster Forge ability ids, so its helpers can be given different
   * ones: a mutant boss's own abilities plus the weapons its rage unlocks, or for the hand-made
   * bosses the ability closest to their signature attack.
   */
  function bossAbilityIds() {
    if (!boss) return [];
    if (boss.genome) {
      const rageWeapons = boss.genome.appearance.cyber ? ['laser', 'rockets'] : ['spit', 'nova'];
      return [...new Set([...boss.genome.abilities, ...rageWeapons])];
    }
    return NATIVE_BOSS_ABILITIES[boss.kind] || [];
  }

  /**
   * Small helper mutants that drop in to fight beside the boss, spread over the arena away from the
   * boy. A mutant boss brings little look-alikes of its own species; the other bosses bring small
   * random mutants (often cybernetic in the future-tech worlds). Helpers never share the boss's abilities.
   */
  function summonCompanions(count) {
    const { arena } = level;
    for (let i = 0; i < count; i++) {
      let x = arena.start + 3 + ((i + Math.random()) / count) * (arena.end - arena.start - 6);
      if (Math.abs(x - player.x) < COMPANION_MIN_DISTANCE) x = player.x + (x >= player.x ? 1 : -1) * COMPANION_MIN_DISTANCE;
      summonMinion(Forest.MathUtils.clamp(x, arena.start + 1.5, arena.end - 1.5));
    }
  }

  /**
   * Mutant abilities a later world brings (the laser, Neon Spell City; the blink, the Quantum Rift),
   * so no mutant in this level has them: the level's own list, or else worked out from the run.
   */
  /**
   * A mutant given its abilities (and/or how it moves) in the level editor: exactly those (still none from a world not
   * reached yet), a way of moving they all fit (Charge walks, Dive Bomb flies), and implants when
   * one needs them (the laser). {} when none were picked: then it rolls its own.
   */
  function pickedAbilities(entry) {
    const { ABILITIES, ALL_MOVEMENTS } = Forest.AbilityCatalog;
    const locked = lockedMutantAbilities();
    // Walker, hopper or flyer, if the editor chose one
    const chosenMovement = ALL_MOVEMENTS.includes(entry.movement) ? entry.movement : null;
    const abilities = (entry.abilities || []).filter(id => ABILITIES[id] && !locked.includes(id)
      && (!chosenMovement || ABILITIES[id].movements.includes(chosenMovement)));
    if (!abilities.length) return chosenMovement ? { movement: chosenMovement } : {};
    const movements = ALL_MOVEMENTS.filter(movement => abilities.every(id => ABILITIES[id].movements.includes(movement)));
    const options = movements.length ? movements : ALL_MOVEMENTS;
    const picked = { abilities, movement: chosenMovement || options[Math.floor(Math.random() * options.length)] };
    if (abilities.some(id => ABILITIES[id].cyberOnly)) picked.cyber = true;
    return picked;
  }

  function lockedMutantAbilities() {
    if (level && level.lockedAbilities) return level.lockedAbilities;
    const worldIds = runOrder.slice(0, levelIndex + 1).map(index => Levels.themes[index] && Levels.themes[index].id);
    return Levels.lockedAbilities(worldIds);
  }

  /** One helper mutant at x. Returns false when the arena already holds as many as allowed. */
  function summonMinion(x) {
    if (!boss || boss.isGone || boss.hp <= 0 || livingMinions() >= MAX_MINIONS) return false;
    const power = Math.min(MAX_COMPANION_POWER, 1 + Math.floor((level.number - 1) * 0.55) + COMPANION_POWER_BONUS + (bossStage - 1));
    const bossLook = boss.genome
      ? { movement: boss.genome.movement, shape: boss.genome.appearance.shape, headgear: boss.genome.appearance.headgear, cyber: Boolean(boss.genome.appearance.cyber) }
      : null;
    let look = bossLook || { cyber: level.future && Math.random() < FUTURE_CYBER_CHANCE ? true : undefined };
    // Some bosses bring flyers along with their walkers (see flyingMinionShare in Forest.Levels)
    if (level.boss.flyingMinionShare && Math.random() < level.boss.flyingMinionShare) look = { ...look, movement: 'flyer' };
    const genome = Forest.MonsterForge.generate({ power, ...look, excludeAbilities: [...bossAbilityIds(), ...lockedMutantAbilities()] });
    const stats = Forest.MonsterForge.statsFor(genome, Difficulty.current);
    const companion = Forest.MonsterForge.create(world, {
      genome, x, allowLedges: false, onDefeated: onEnemyDefeated, sizeScale: HELPER_SIZE,
      stats: { ...stats, hp: Math.max(1, Math.ceil(stats.hp * HELPER_HP_SHARE)) }
    });
    companion.isBossCompanion = true;
    addEnemy(companion);
    return true;
  }

  /**
   * During the fight: at two thirds and one third of its health the boss moves on to its next
   * stage (the last one is its rage), with more minions and its power cast
   * more often. Between stages, minions keep trickling in while there are fewer than the stage wants.
   */
  function updateBossFight(deltaSeconds) {
    if (!boss || boss.isGone || boss.hp <= 0) return;
    hud.showBossBar(bossName, boss.hp / boss.maxHp, bossStage);
    if (bossStage < 3 && boss.hp <= boss.maxHp * BOSS_STAGE_HEALTH[bossStage - 1]) enterBossStage(bossStage + 1);

    minionTimer -= deltaSeconds;
    if (minionTimer <= 0) {
      minionTimer = minionTrickleSeconds();
      if (livingMinions() < stageMinions()) summonCompanions(1);
    }
    // Angry red embers rising off it in the last stage
    if (boss.isRaging && Math.random() < 0.35) {
      particles.burst(boss.x + (Math.random() - 0.5) * boss.width, boss.y + Math.random() * boss.height, 1, Math.random() < 0.5 ? '#ff3b3b' : '#ffb347', 0.6, 0.5);
    }
  }

  function enterBossStage(newStage) {
    bossStage = newStage;
    bossPowers.setStage(newStage);
    rewardBossStage();
    summonCompanions(Math.max(0, stageMinions() - livingMinions()));
    minionTimer = minionTrickleSeconds();
    paidMinionsLeft = stageMinions() + PAID_MINION_REFILLS;
    Sfx.golemRoar();
    cameraController.shake(0.25, 0.5);
    hitStop.trigger(0.12);
    particles.burst(boss.x, boss.centerY, 26, '#ff5a1f', 2.6, 0.7);
    if (newStage === 3) {
      boss.enterRage();
      effects.spawnRing({ color: '#ff3b3b', x: boss.x, y: boss.centerY, fromScale: 0.5, toScale: 9, lifetime: 0.5, z: 0.62 });
      hud.showBanner({ title: `FINAL STAGE: ${bossName} IS ENRAGED!`, subtitle: 'Faster, meaner... and the whole gang is here!', variant: 'boss', seconds: 2.8 });
    } else {
      effects.spawnRing({ color: '#ffb347', x: boss.x, y: boss.centerY, fromScale: 0.5, toScale: 7, lifetime: 0.45, z: 0.62 });
      hud.showBanner({ title: `STAGE ${newStage} OF 3`, subtitle: `${bossName} gets angry, and more minions are coming!`, variant: 'boss', seconds: 2.6 });
    }
  }

  /** Every boss stage the boy gets through sends a heart floating down from the sky into the middle of the arena. */
  function rewardBossStage() {
    const middleX = (level.arena.start + level.arena.end) / 2;
    hearts.dropFromSky(middleX, stage.camera.position.y + stage.viewHeightUnits / 2 + 1);
  }

  function onBossDefeated(enemy) {
    onEnemyDefeated(enemy);
    arenaState = ArenaState.BOSS_DOWN;
    // Its powers stop with it
    bossPowers.clear();
    bossWeakness.clear();
    bossFallSpot = { x: enemy.x, y: enemy.centerY };
    // With their leader gone, the sidekicks blow up too
    enemies.forEach(other => {
      if (other.isBossCompanion && other.isHittable) collapse(other);
    });
  }

  /** A sidekick goes up with its boss: the boy didn't beat it, so it earns no scrapbook page. */
  function collapse(companion) {
    companion.fellWithBoss = true;
    companion.defeat();
  }

  /**
   * Boss and leftovers gone: a portal swirls open where it fell (kept inside the arena) while the
   * level's rewards are counted; it can be walked into once they're done (readyPortal).
   */
  function openPortal() {
    const { arena } = level;
    const spot = bossFallSpot || { x: (arena.start + arena.end) / 2 };
    const x = Forest.MathUtils.clamp(spot.x, arena.start + PORTAL_ARENA_MARGIN, arena.end - PORTAL_ARENA_MARGIN);
    // Only now is the boss really beaten: anything it split into is gone too
    hud.hideBossBar();
    Forest.Music.setBossFight(false); // back to the world's own music
    countStat('bossesDefeated');
    playStoryMoment('bossDefeated', { delay: 0.4 });
    portal = new Forest.BossPortal(world, { x, floorY: world.terrain.groundTopAt(x), color: level.portal }, enterPortal);
    clearLevel();
  }

  /** The rewards are counted: the portal is ready to step into. */
  function readyPortal() {
    arenaState = ArenaState.PORTAL;
    if (portal) portal.open();
    Sfx.newSpecies();
    // (Where it leads is for him to find out)
    hud.showBanner({
      title: '🌀 STEP INTO THE PORTAL 🌀',
      variant: 'cleared',
      seconds: 3
    });
  }

  /** Walked into the portal: he's pulled through, then the level's end page (if any) and the map. */
  function enterPortal() {
    arenaState = ArenaState.ENTERING;
    nextLevelTimer = PORTAL_ENTER_SECONDS;
    player.isInPortal = true;
    Sfx.levelCleared();
    // Something said from inside the portal ("It's dark in here...") holds the map back until it's said
    const portalSpot = portal ? { x: portal.x, y: portal.centerY + portal.height / 2 + 0.2 } : heroAnchor();
    const seconds = playStoryMoment('portal', { from: () => portalSpot, delay: 0.4 });
    if (seconds) nextLevelTimer = Math.max(PORTAL_ENTER_SECONDS, seconds + 0.3);
  }

  /** The boss is beaten: fanfare, bonus points and an extra heart, then the coins are cashed in. */
  function clearLevel() {
    arenaState = ArenaState.CLEARED;
    nextLevelTimer = COIN_TALLY_DELAY_SECONDS;
    Sfx.levelCleared();
    countStat('levelsCleared');
    const bonus = LEVEL_CLEAR_POINTS * level.number;
    points += bonus;
    // The level's quest, done by now: extra points
    pendingQuestBonus = !revisit && quests && quests.isComplete
      ? Math.round(QUEST_BONUS_POINTS * level.number * Difficulty.current.pointsMultiplier) : 0;
    logLeftBehind();
    Forest.PlayLog.clear({
      isQuestDone: Boolean(quests && quests.isComplete),
      questProgress: questProgress(),
      coins: levelCoinsPicked,
      monsters: levelMonstersDefeated
    });
    player.raiseMaxHp(1, Difficulty.current.maxHearts);
    const isLast = levelIndex === runOrder.length - 1;
    hud.showBanner({
      title: `${level.name} CLEARED!`,
      subtitle: `+${bonus} POINTS &middot; FULLY HEALED! ${isLast ? 'The world is saved...' : 'Now to count your coins...'}`,
      variant: 'cleared',
      seconds: COIN_TALLY_DELAY_SECONDS
    });
  }

  /** The level's quest was done by the time the guardian fell: its points, with a banner of its own. */
  function awardQuestBonus() {
    countStat('questsCompleted');
    const bonus = pendingQuestBonus;
    pendingQuestBonus = 0;
    points += bonus;
    refreshScore();
    Sfx.bonusPoints();
    particles.burst(player.x, player.y + player.height + 0.4, 18, '#ffd84a', 1.6, 0.6);
    floatingText.spawn(`+${bonus.toLocaleString()}`, player.x, player.y + player.height + 0.9, '#ffd84a');
    hud.showBanner({
      title: '⭐ QUEST COMPLETE! ⭐',
      subtitle: `${quests.describe()} &middot; +${bonus.toLocaleString()} POINTS`,
      variant: 'cleared',
      seconds: QUEST_BONUS_SECONDS - 0.3
    });
    nextLevelTimer = QUEST_BONUS_SECONDS;
  }

  /** Turn the level's coins into points, a few at a time, with a ping for each tick. */
  function startCoinTally() {
    arenaState = ArenaState.COIN_TALLY;
    coinTally = { timer: 0, perTick: Math.max(1, Math.ceil(levelCoins / COIN_TALLY_MAX_TICKS)), cashed: 0 };
    if (levelCoins === 0) finishCoinTally();
  }

  function updateCoinTally(deltaSeconds) {
    coinTally.timer -= deltaSeconds;
    if (coinTally.timer > 0) return;
    coinTally.timer = COIN_TALLY_TICK_SECONDS;
    const coinsThisTick = Math.min(coinTally.perTick, levelCoins);
    levelCoins -= coinsThisTick;
    coinTally.cashed += coinsThisTick;
    points += coinsThisTick * COIN_POINTS;
    Sfx.coin();
    particles.burst(player.x, player.y + player.height + 0.3, 3, '#ffd84a', 0.8, 0.3);
    if (levelCoins === 0) finishCoinTally();
  }

  function finishCoinTally() {
    arenaState = ArenaState.ADVANCING;
    nextLevelTimer = NEXT_LEVEL_DELAY_SECONDS;
    const { cashed } = coinTally;
    Sfx.bonusPoints();
    hud.showBanner({
      title: cashed > 0 ? `🪙 ${cashed} COINS = +${(cashed * COIN_POINTS).toLocaleString()} POINTS` : 'NO COINS THIS TIME',
      subtitle: levelIndex === runOrder.length - 1 ? 'What a journey!' : 'The portal is almost open...',
      variant: 'cleared',
      seconds: NEXT_LEVEL_DELAY_SECONDS - 0.3
    });
  }

  /**
   * Bonuses for a perfect level: every coin picked up, and every monster placed in it defeated.
   * Shows them in a banner and returns true, or returns false if there are none.
   */
  function awardPerfectBonuses() {
    perfectBonusesShown = true;
    const multiplier = Difficulty.current.pointsMultiplier;
    const lines = [];
    let total = 0;
    if (level.coins.length > 0 && levelCoinsPicked >= level.coins.length) {
      const bonus = Math.round(ALL_COINS_BONUS * multiplier);
      lines.push(`🪙 EVERY COIN +${bonus.toLocaleString()}`);
      total += bonus;
    }
    if (level.enemies.length > 0 && levelMonstersDefeated >= level.enemies.length) {
      const bonus = Math.round(ALL_MONSTERS_BONUS * multiplier);
      lines.push(`⚔ EVERY MONSTER +${bonus.toLocaleString()}`);
      total += bonus;
    }
    if (total === 0) return false;
    if (lines.length === 2) countStat('perfectLevels');
    points += total;
    Sfx.newSpecies();
    particles.burst(player.x, player.y + player.height + 0.4, 18, '#ffd84a', 1.6, 0.6);
    hud.showBanner({
      title: lines.length === 2 ? '🌟 PERFECT LEVEL! 🌟' : '🌟 BONUS! 🌟',
      subtitle: lines.join(' &middot; '),
      variant: 'cleared',
      seconds: PERFECT_BONUS_SECONDS - 0.3
    });
    nextLevelTimer = PERFECT_BONUS_SECONDS;
    return true;
  }

  /**
   * The recorded voice for a campaign level's start or end page (see Forest.StoryVoices and
   * tools/storyVoice.py), or null.
   * @param {'start'|'end'} part
   * @param {number} index the level's place (0 = first)
   */
  function storyVoice(part, index) {
    const voices = Forest.StoryVoices || {};
    const voice = isCampaign ? voices[`${part}-${index + 1}`] : null;
    if (!voice || !Array.isArray(voice.paragraphs) || !voice.paragraphs.length) return null;
    // Words rewritten since they were recorded: the new text shows, silent until it's recorded again
    const own = campaignLevels[index] && campaignLevels[index][part === 'start' ? 'storyStart' : 'storyEnd'];
    const plain = text => [].concat(text || []).join(' ').replace(/[*_]/g, '').replace(/\s+/g, ' ').trim();
    return plain(own) && plain(own) !== plain(voice.paragraphs) ? null : voice;
  }

  /**
   * The level's own end text (written in the level editor, or its end recording), or null: only a
   * level that has one gets an end page.
   */
  function ownLevelEnd(index) {
    const voice = storyVoice('end', index);
    if (voice) return { story: voice.paragraphs, voice };
    const custom = isCampaign && campaignLevels[index] ? campaignLevels[index].storyEnd : null;
    if (!Array.isArray(custom) || !custom.some(text => typeof text === 'string' && text.trim())) return null;
    return { story: Forest.Story.levelEnd({ position: index, total: runOrder.length, worldId: level.id, bossName, custom }), voice: null };
  }

  /** Does this campaign level have an interlude (its `cutscene`, set in the level editor) after it? */
  function hasInterlude(levelData) {
    return Boolean(levelData) && Array.isArray(levelData.cutscene) && levelData.cutscene.some(line => String(line || '').trim());
  }

  /** Does the interlude after this level lead straight into the next one (it is that level's start)? */
  function leadsIn(levelData) {
    return hasInterlude(levelData) && Boolean(levelData.cutsceneLeadsIn);
  }

  /** The interlude's icon, on its title card and its world on the map: by its setting. */
  function interludeIcon(levelData) {
    return levelData && levelData.cutsceneSetting === 'table' ? '🛸' : '👁';
  }

  /**
   * The interlude after a dome (its `cutscene`, set in the level editor): a world of its own on the
   * map, not a level and not counted as one. A title card (INTERLUDE, and the level's
   * `cutsceneTitle`) comes first, then the scene plays; no level numbers change. None: straight on.
   * `isDryRun`: watched before, and chosen on the map again (the card says so).
   */
  function playInterlude(levelData, then, { isDryRun = false } = {}) {
    const script = levelData.cutscene;
    if (!Array.isArray(script) || !script.some(line => String(line || '').trim())) {
      then();
      return;
    }
    Forest.Game.setPaused(true, 'loading');
    Forest.LoadingScreen.showStory({
      icon: interludeIcon(levelData),
      heading: isDryRun ? 'INTERLUDE · DRY RUN' : 'INTERLUDE',
      // (No gameplay tip on an interlude's card)
      tip: false,
      title: levelData.cutsceneTitle || 'INTERLUDE',
      subtitle: levelData.cutsceneSubtitle || '',
      story: null,
      buttonLabel: 'BEGIN ▶',
      onContinue: () => {
        Forest.LoadingScreen.hide();
        Forest.Game.setPaused(false, 'loading');
        playCutscene(script, then, levelData.cutsceneSetting);
      }
    });
  }

  /** Play a cutscene script (see Forest.Cutscene) over the paused game, then carry on; none: straight on. */
  function playCutscene(script, then, setting) {
    if (!Array.isArray(script) || !script.some(line => String(line || '').trim())) {
      then();
      return;
    }
    Forest.Game.setPaused(true, 'cutscene');
    Forest.Cutscene.play(script, {
      heroCanvas: world.sprites.boy.idle[0].canvas,
      heroRaisedCanvas: world.sprites.boy.swordRaised.canvas,
      setting,
      onDone: () => {
        Forest.Game.setPaused(false, 'cutscene');
        then();
      }
    });
  }

  /**
   * The final scene, through the last level's portal (see Forest.FinalScene): Scott under an apple
   * tree on what he takes for a planet like Earth (it's a dome too: a sphere). The last level's end text opens it, so that level has no end page.
   */
  function playFinalScene(then) {
    const opening = ownLevelEnd(runOrder.length - 1) || { story: [], voice: null };
    Forest.Game.setPaused(true, 'cutscene');
    Forest.FinalScene.play({
      ...opening,
      lines: isCampaign && campaignLevels[runOrder.length - 1] ? campaignLevels[runOrder.length - 1].finalLines : [],
      onDone: () => {
        Forest.Game.setPaused(false, 'cutscene');
        then();
      }
    });
  }

  /**
   * Through the portal: the level's own end page if it has one, then the map of the void to choose
   * the next dome. After the last level comes the final scene instead, then the victory screen.
   */
  function showLevelEndStory() {
    arenaState = ArenaState.STORY;
    speech.stop();
    const isLast = levelIndex === runOrder.length - 1;
    if (isTestLevel || isCampaignTest) {
      const finish = isLast ? () => playFinalScene(finishTestLevel) : finishTestLevel;
      // A play test from the level editor shows the level's cutscene too
      if (isCampaignTest) playInterlude(level, finish);
      else finish();
      return;
    }
    if (revisit) {
      endRevisit();
      return;
    }
    // The interlude after this dome (set in the level editor) is a world on the map, chosen there;
    // after the last dome there's no map, so it plays straight away, before the final scene
    if (isLast) {
      playInterlude(level, () => playFinalScene(advanceToNextLevel));
      return;
    }
    const end = ownLevelEnd(levelIndex);
    if (!end) {
      showWorldMap();
      return;
    }
    Forest.Game.setPaused(true, 'loading');
    Forest.LoadingScreen.showStory({
      icon: '🌀',
      heading: `DOME ${levelIndex + 1} FREED!`,
      title: level.name,
      story: end.story,
      voice: end.voice,
      buttonLabel: 'TO THE MAP ▶',
      onContinue: () => {
        Forest.LoadingScreen.hide();
        Forest.Game.setPaused(false, 'loading');
        showWorldMap();
      }
    });
  }

  /** The domes of an adventure played in this order (indices into Levels.themes), for the map. */
  function domesOf(order, levels = isCampaign ? campaignLevels : null) {
    return order.map((themeIndex, i) => {
      const theme = Levels.themes[themeIndex];
      const dome = { name: theme.name, icon: theme.icon, skyColors: Forest.ParallaxBackground.skyColorsOf(theme.theme) };
      // The interlude after it is a world of its own on the map (not after the last dome: no map then)
      const own = levels && levels[i];
      if (hasInterlude(own) && i < order.length - 1) dome.interlude = { name: own.cutsceneTitle || 'INTERLUDE', icon: interludeIcon(own) };
      return dome;
    });
  }

  /**
   * The interlude world after dome `index`, chosen on the map: its scene plays, then the map comes
   * back (the next dome open now), with `onPick` and the hearts as they were. One that leads
   * straight into the next level (watched for the first time) starts that level instead.
   */
  function watchInterlude(index, { onPick, hp, maxHp }) {
    const levelData = campaignLevels[index] || {};
    const isFirstTime = index === levelIndex && !interludeWatched;
    playInterlude(levelData, () => {
      if (index === levelIndex) interludeWatched = true;
      if (isFirstTime && leadsIn(levelData)) onPick();
      // (Watched again, the domes after it have risen already)
      else showWorldMap({ onPick, hp, maxHp, settled: !isFirstTime });
    }, { isDryRun: !isFirstTime });
  }

  /**
   * An interlude watched before, chosen on a menu's map (`mode`, see openMenuMap): a dry run. It
   * only plays its scene: the game behind the menu stays just as it was (a level being played isn't
   * started over), and that menu's map comes back afterwards.
   */
  function replayInterludeFromMenu(index, mode) {
    reloadCampaignLevels(() => {
      const levelData = loadCampaignLevels()[index];
      if (!hasInterlude(levelData)) return;
      const difficultyBefore = pausedDifficultyId;
      closeMainMenu();
      playInterlude(levelData, () => {
        if (mode === 'title') {
          Forest.Game.exitToTitle();
        } else {
          openPauseMenu();
          // (A difficulty picked on the menu before the scene still starts a new game on RESUME)
          pausedDifficultyId = difficultyBefore;
        }
        openMenuMap(mode);
      }, { isDryRun: true });
    });
  }

  /** The pause menu's map during a dry run: the interlude the next dome waits for, so out of the dry run and into it. */
  function leaveRevisitForInterlude(index) {
    leaveRevisit();
    closeMainMenu();
    watchInterlude(index, { onPick: advanceToNextLevel, hp: player.hp, maxHp: player.maxHp });
  }

  /**
   * The map from the main menu. On the title screen it shows the saved adventure's progress, and
   * choosing the next dome plays it (as PLAY / CONTINUE does); on the pause menu it shows where he
   * is, and choosing that dome goes back to it. In a test level ('test') it is the title screen's
   * map, asking first before leaving the test level. BACK returns to the menu.
   */
  function openMenuMap(mode) {
    const back = () => {};
    if (mode === 'pause') {
      Forest.WorldMap.show({
        domes: domesOf(runOrder),
        cleared: revisit ? revisit.cleared : levelIndex,
        // The dome being played (the dry run's, in one) is selected, and RESUME carries on with it
        current: levelIndex,
        onResume: playFromPauseMenu,
        // (With another difficulty picked, that's a new adventure)
        confirmResume: playLoss(Difficulty.current.id === pausedDifficultyId),
        currentIsDryRun: Boolean(revisit),
        // In a dry run, the adventure's next dome leaves it for that dome
        onPick: revisit ? leaveRevisitForNextDome : playFromPauseMenu,
        // A cleared dome as a dry run: the level he's in starts again from its beginning afterwards
        onVisit: revisitSaved,
        // (Leaving a dry run loses nothing, so no question then)
        confirmVisit: revisit ? '' : `You are in the middle of level ${levelIndex + 1}. If you go on a dry run now, you will have to play level ${levelIndex + 1} again from its beginning when you come back.`,
        // (In a level, the interlude before it was watched; in a dry run, maybe not yet)
        interludeWatched: revisit ? interludeWatched : true,
        onInterlude: index => {
          if (revisit && index === revisit.cleared - 1 && !interludeWatched) leaveRevisitForInterlude(index);
          else replayInterludeFromMenu(index, mode);
        },
        onBack: back
      });
      return;
    }
    const saved = continuableRun();
    const order = saved ? saved.runOrder : (hasCampaignLevels() ? campaignRunOrder(loadCampaignLevels()) : runOrder);
    const leaveTest = mode === 'test' ? `You are playing test level ${levelIndex + 1}. If you go now, you leave it and go back to your adventure.` : '';
    const levels = hasCampaignLevels() ? loadCampaignLevels() : null;
    const atMap = Boolean(saved && saved.atMap);
    Forest.WorldMap.show({
      domes: domesOf(order, levels),
      cleared: saved ? saved.levelIndex : 0,
      interludeWatched: !atMap || Boolean(saved.interludeWatched),
      // One watched before is a dry run; the one the next dome waits for goes on with the adventure
      onInterlude: saved ? index => {
        if (!atMap || saved.interludeWatched || index < saved.levelIndex - 1) {
          replayInterludeFromMenu(index, mode);
          return;
        }
        reloadCampaignLevels(() => {
          const again = continuableRun();
          if (!again || !again.atMap) return;
          takeUpSavedRun(again);
          levelIndex = again.levelIndex - 1;
          closeMainMenu();
          watchInterlude(index, { hp: again.hp, maxHp: again.maxHp, onPick: () => startLevel(again.levelIndex, again.hp, again.maxHp) });
        });
      } : null,
      // (At another difficulty than the saved adventure's, the first dome starts a new one)
      confirmPick: playLoss(Boolean(saved)) || leaveTest,
      confirmVisit: leaveTest,
      onPick: () => {
        reloadCampaignLevels(() => {
          const again = continuableRun();
          if (again) continueAdventure(again, { fromMap: true });
          else startAdventure();
          closeMainMenu();
        });
      },
      onVisit: saved ? revisitSaved : null,
      onBack: back
    });
  }

  /**
   * The map of the void: every dome so far, only the next one to choose; choosing it starts it
   * (`onPick` instead, for a continued adventure), and a cleared one can be visited again. The
   * progress is saved as it opens, so leaving the game here and continuing later comes back to the
   * map, not to the level just won. `hp` / `maxHp`: the hearts he goes on with (and is saved with).
   */
  function showWorldMap({ onPick = advanceToNextLevel, save = true, hp = Math.min(player.hp, player.maxHp), maxHp = player.maxHp, settled = false } = {}) {
    Forest.Game.setPaused(true, 'map');
    if (save && !isTestLevel && !isCampaignTest) saveRun(hp, maxHp, { atMap: true });
    const cleared = levelIndex + 1;
    Forest.WorldMap.show({
      domes: domesOf(runOrder),
      cleared,
      interludeWatched,
      settled,
      onPick: () => {
        Forest.Game.setPaused(false, 'map');
        onPick();
      },
      onInterlude: index => {
        Forest.Game.setPaused(false, 'map');
        watchInterlude(index, { onPick, hp, maxHp });
      },
      onVisit: index => {
        Forest.Game.setPaused(false, 'map');
        startRevisit(index, { cleared, hp, maxHp });
      }
    });
  }

  // --- TESTING ONLY (to be removed): play any one level (see src/ui/testLevelPicker.js) ---
  /**
   * Playing a single level picked on the menu. It has its own save (separate from the adventure's),
   * and winning it goes back to the title screen.
   */
  let isTestLevel = false;
  /** A test level's own boss difficulty: one of BOSS_SETTINGS, or null for the level's own. */
  let testBossSetting = null;
  const TEST_LEVEL_STORAGE_KEY = 'forest-pixel-adventure.testLevel';
  /** The world last played as a test level (kept after it's won, so the picker can preselect it). */
  const LAST_TEST_WORLD_STORAGE_KEY = 'forest-pixel-adventure.lastTestWorld';

  function loadLastTestWorld() {
    try {
      return localStorage.getItem(LAST_TEST_WORLD_STORAGE_KEY);
    } catch (error) {
      return null;
    }
  }

  /**
   * Play just one world. It plays as the level it has in the adventure's order (the worlds are listed
   * in that order: the forest is level 1), which sets how tough it is.
   * @param {string} worldId
   * @param {number} [seed] the course to play again (a resumed test level); a new one otherwise
   * @param {object} [options]
   * @param {boolean} [options.toBoss] start at the boss arena
   * @param {string|null} [options.boss] one of BOSS_SETTINGS for its boss instead
   */
  function playTestLevel(worldId, seed, { toBoss = false, boss = null } = {}) {
    // The world's level as saved in the level editor (or a fresh random course if there are none),
    // as the level it is in the adventure's order (which sets how tough it is)
    const themeIndex = Levels.themes.findIndex(theme => theme.id === worldId);
    isCampaignTest = false;
    if (!enterCampaign(loadCampaignLevels())) {
      isCampaign = false;
      runOrder = Levels.createRun();
    }
    const order = runOrder;
    const index = order.indexOf(themeIndex);
    if (index < 0) return;
    isTestLevel = true;
    testBossSetting = BOSS_SETTINGS[boss] ? boss : null;
    points = 0;
    coinsCollected = 0;
    coinsOffered = 0;
    bestPointsBeforeRun = loadBest(BEST_POINTS_STORAGE_KEY);
    // A test level starts with as many hearts as the difficulty ever allows, to try any world in full
    const { maxHearts } = Difficulty.current;
    const note = toBoss ? `🧪 TEST LEVEL ${index + 1} · AT THE BOSS`
      : seed === undefined ? `🧪 TEST LEVEL ${index + 1}` : `🧪 RESUMING TEST LEVEL ${index + 1}`;
    startLevel(index, maxHearts, maxHearts, { note, seed, toBoss });
    closeMainMenu();
  }

  function saveTestLevel() {
    try {
      localStorage.setItem(TEST_LEVEL_STORAGE_KEY, JSON.stringify({ worldId: level.id, seed: level.seed }));
      localStorage.setItem(LAST_TEST_WORLD_STORAGE_KEY, level.id);
    } catch (error) {
      // Storage unavailable: the test level just can't be resumed later
    }
  }

  /** The test level left unfinished, or null. */
  function loadTestLevel() {
    try {
      const saved = JSON.parse(localStorage.getItem(TEST_LEVEL_STORAGE_KEY));
      const theme = saved && Levels.themes.find(candidate => candidate.id === saved.worldId);
      return theme && Number.isFinite(saved.seed) ? { worldId: theme.id, seed: saved.seed, name: theme.name, icon: theme.icon } : null;
    } catch (error) {
      return null;
    }
  }

  function clearTestLevel() {
    try {
      localStorage.removeItem(TEST_LEVEL_STORAGE_KEY);
    } catch (error) {
      // Nothing to clear
    }
  }

  /** A test level is won: say so, then back to the title screen. */
  function finishTestLevel() {
    clearTestLevel();
    Forest.Game.setPaused(true, 'loading');
    Forest.LoadingScreen.showStory({
      icon: '🧪',
      heading: 'TEST LEVEL CLEARED!',
      title: level.name,
      story: [`Level ${levelIndex + 1} done. Points: ${points.toLocaleString()}.`],
      buttonLabel: 'BACK TO MENU ▶',
      onContinue: () => {
        Forest.LoadingScreen.hide();
        Forest.Game.setPaused(false, 'loading');
        isTestLevel = false;
        Forest.Game.exitToTitle();
      }
    });
  }

  function advanceToNextLevel() {
    if (levelIndex < runOrder.length - 1) {
      startLevel(levelIndex + 1, player.hp, player.maxHp);
      return;
    }
    hasWon = true;
    countStat('adventuresFinished'); // (this unlocks training in the scrapbook)
    Forest.Stats.save();
    clearSavedRun(); // the adventure is over: nothing left to continue
    const totalCoins = coinsOffered;
    const previousBest = loadBest(BEST_POINTS_STORAGE_KEY);
    const isNewBestPoints = points > previousBest;
    if (isNewBestPoints) saveBest(BEST_POINTS_STORAGE_KEY, points);
    hud.showVictory(() => startNewRun(), {
      points,
      coins: coinsCollected,
      totalCoins,
      bestPoints: Math.max(previousBest, points),
      isNewBestPoints
    });
  }

  /**
   * The level's own hazard: sandstorm gusts or lava bombs raining down. Both stop once the boy is in
   * the boss arena: the boss fight is just the ledges, the boss and its minions.
   */
  function updateHazards(deltaSeconds) {
    levelTime += deltaSeconds;
    const inArena = revisit ? player.x >= level.arena.start : arenaState !== ArenaState.CLOSED;
    // A level with impediments (level editor) has those in place of the world's own wind or bombs
    if (impediments && impediments.replacesWorldHazard) return;
    if (level.hazard === 'wind') {
      // -1..1: which way it blows and how hard, easing through a calm each time it turns round
      const swing = windDirection * Math.sin((levelTime / WIND_GUST_PERIOD) * Math.PI * 2);
      world.levelPhysics.windSpeed = player.isDefeated || inArena ? 0 : WIND_BASE_SPEED * swing + WIND_GUST_SPEED * swing * Math.abs(swing);
      ambientLeaves.setWind(world.levelPhysics.windSpeed);
      background.setWind(world.levelPhysics.windSpeed);
    } else if (level.hazard === 'lavaBombs' && !inArena && !player.isDefeated) {
      lavaBombTimer -= deltaSeconds;
      if (lavaBombTimer <= 0) {
        lavaBombTimer = Forest.MathUtils.randomBetween(...LAVA_BOMB_INTERVAL) * Difficulty.current.spawnIntervalScale;
        const targetX = pickLavaBombTarget();
        const fromX = targetX + Forest.MathUtils.randomBetween(-3, 3);
        world.projectiles.launchFireball(fromX, stage.camera.position.y + stage.viewHeightUnits / 2 + 1, targetX, Config.GROUND_Y + 0.3,
          LAVA_BOMB_FLIGHT_SECONDS, 1, { ...level.bombStyle, marker: LAVA_BOMB_MARKER_COLOR });
        Sfx.skyWhistle();
      }
    }
  }

  /** Where the next falling bomb comes down: usually clear of the boy and of where he's heading, now and then close by. */
  function pickLavaBombTarget() {
    const { randomBetween } = Forest.MathUtils;
    const headingX = player.x + player.velocityX * LAVA_BOMB_FLIGHT_SECONDS;
    if (Math.random() < Difficulty.current.lavaBombAimedChance) return headingX + randomBetween(-1, 1);
    for (let attempt = 0; attempt < 12; attempt++) {
      const x = player.x + randomBetween(-4, 8);
      if (Math.abs(x - player.x) > LAVA_BOMB_SAFE_DISTANCE && Math.abs(x - headingX) > LAVA_BOMB_SAFE_DISTANCE) return x;
    }
    return headingX + (Math.random() < 0.5 ? -1 : 1) * (LAVA_BOMB_SAFE_DISTANCE + 1);
  }

  /** Walking (not jumping) through a sticky web on the ground slows the boy down. */
  function checkStickyWebs() {
    if (!scenery || player.isDefeated) return;
    const isInWeb = scenery.stickyWebs.some(web => player.x > web.left && player.x < web.right
      && player.y < web.top - 0.4 && player.y > web.bottom);
    if (isInWeb) player.entangle(GROUND_WEB_STUCK_SECONDS, GROUND_WEB_SPEED_FACTOR);
  }

  /** Dropped into a pit: a heart lost and back to solid ground (or defeat on the last heart). */
  function checkPitFall() {
    if (player.isDefeated || player.y >= PIT_Y) return;
    player.fallIntoPit();
    // Never respawn past the left edge of what he can reach (e.g. the arena wall): use solid ground ahead
    if (!player.isDefeated && player.x < player.minX + 0.5) {
      player.x = world.terrain.safeGroundFrom(player.minX + 0.5);
      player.y = world.terrain.groundTopAt(player.x);
    }
    // Never right next to a monster (it would knock him straight back into the pit, again and again)
    // nor on a trap (his last safe spot may have been on spikes that were down at the time)
    if (!player.isDefeated && isRespawnSpotUnsafe(player.x, player.y)) {
      const spot = clearRespawnSpot(player.x, player.y);
      if (spot) {
        player.x = spot.x;
        player.y = spot.y;
        player.safeX = spot.x;
        player.safeY = spot.y;
      }
    }
    cameraController.snapTo(player);
  }

  /** A monster that could hurt the boy is within RESPAWN_CLEAR_DISTANCE of (x, y) (his feet). */
  function isMonsterNear(x, y) {
    return enemies.some(enemy => !enemy.isGone && enemy.canHurtPlayer
      && Math.abs(enemy.x - x) < RESPAWN_CLEAR_DISTANCE && Math.abs(enemy.centerY - (y + 0.6)) < RESPAWN_CLEAR_HEIGHT);
  }

  /** A spike trap or a world trap (flytrap, axe, geyser...) at or right beside (x, y) (his feet). */
  function isTrapNear(x, y) {
    const spikes = spikeTraps ? spikeTraps.traps : [];
    if (spikes.some(trap => x > trap.left - RESPAWN_TRAP_DISTANCE && x < trap.right + RESPAWN_TRAP_DISTANCE && Math.abs(trap.top - y) < RESPAWN_TRAP_HEIGHT)) return true;
    const traps = worldTraps ? worldTraps.traps : [];
    return traps.some(trap => Math.abs(trap.x - x) < RESPAWN_TRAP_DISTANCE + 0.6 && Math.abs(Config.GROUND_Y + trap.top - y) < RESPAWN_TRAP_HEIGHT);
  }

  const isRespawnSpotUnsafe = (x, y) => isMonsterNear(x, y) || isTrapNear(x, y);

  /**
   * The nearest spot on solid ground (well onto it, inside his bounds) with no monster or trap close by,
   * searching out from x either way; null if there's none.
   */
  function clearRespawnSpot(x) {
    const margin = 1.0;
    let best = null;
    world.terrain.ground.forEach(segment => {
      const left = Math.max(segment.left + margin, player.minX + 0.5);
      const right = Math.min(segment.right - margin, player.maxX - 0.5);
      for (let spotX = left; spotX <= right; spotX += RESPAWN_SEARCH_STEP) {
        const distance = Math.abs(spotX - x);
        if (best && distance >= best.distance) continue;
        if (!isRespawnSpotUnsafe(spotX, segment.top)) best = { x: spotX, y: segment.top, distance };
      }
    });
    return best;
  }

  // ==========================================
  // Game rules
  // ==========================================
  /** Points, a possible heart, and a tick in the scrapbook. */
  function onEnemyDefeated(enemy) {
    // A dry run (a cleared dome visited again): nothing counts
    if (revisit) return;
    if (isPaidDefeat(enemy)) {
      // Harder difficulties pay more for every foe
      const reward = Math.round(Rewards.pointsFor(enemy) * Difficulty.current.pointsMultiplier);
      points += reward;
      floatingText.spawn(`+${reward}`, enemy.x, enemy.centerY + 0.5);
      if (Math.random() < Rewards.heartDropChance(enemy)) hearts.spawn(enemy.x, enemy.centerY);
    }
    if (isTraining) return;
    countStat('monstersDefeated');
    if (enemy.isLevelMonster) {
      levelMonstersDefeated++;
      defeatedEntries.add(enemy.levelEntry);
    }
    // A "harm none" quest minds which creatures fall
    if (quests) quests.onEnemyDefeated(enemy);
    if (enemy.fellWithBoss || isTestPlay()) return;
    const { species, isNew } = Scrapbook.recordDefeat(enemy, level.name);
    if (isNew) announceNewSpecies(species);
  }

  /**
   * Whether defeating this foe pays (points, a chance of a heart). During the boss fight only the
   * first few minions of each stage do (see PAID_MINION_REFILLS); the rest still come, but for free.
   */
  function isPaidDefeat(enemy) {
    if (isTraining || arenaState !== ArenaState.FIGHTING || enemy === boss || enemy.isLevelMonster) return true;
    if (paidMinionsLeft <= 0) return false;
    paidMinionsLeft--;
    return true;
  }

  function collectCoin(coin) {
    // A dry run (a cleared dome visited again): picked up, but not counted
    if (revisit) {
      Sfx.coin();
      return;
    }
    // Coins are cashed in for points at the end of the level (see startCoinTally)
    coinsCollected++;
    levelCoins++;
    levelCoinsPicked++;
    if (!isTraining) countStat('coinsCollected');
    Sfx.coin();
  }

  function announceWave(wave) {
    Sfx.waveStart();
    hud.showBanner({ title: '🎯 TRAINING', subtitle: wave.flavor, variant: 'cleared', seconds: 3.2 });
  }

  /** Only training uses waves now: its one wave is over. */
  function rewardWaveCleared() {
    Sfx.waveCleared();
    showTrainingResult(true);
  }

  /** A heart heals one heart (only picked up when he's missing some, see HeartPickups' canCollect). */
  function collectHeart(heart) {
    player.heal(1);
    floatingText.spawn('+1 HEART', heart.x, heart.y + 0.8, '#ff6b6b');
  }

  function refreshHealth() {
    hud.showHealth(player.hp, player.maxHp);
  }

  function refreshPoints() {
    hud.showPoints(points, Math.max(points, bestPointsBeforeRun));
  }

  function refreshScore() {
    if (isTraining) {
      hud.showScore(`🎯 TRAINING: ${waves.remainingFoes} LEFT`);
      hud.showQuest('');
      return;
    }
    // Coins and monsters out of the level's total (for the perfect-level bonuses), on the main
    // line so they show even on narrow screens (which hide the detail line)
    if (revisit) {
      hud.showScore(`${level.icon} LEVEL ${level.number} &middot; DRY RUN (NOTHING COUNTS)`);
      hud.showQuest('');
      return;
    }
    hud.showScore(`${level.icon} LEVEL ${level.number} &middot; 🪙 ${levelCoinsPicked}/${level.coins.length} &middot; ⚔ ${levelMonstersDefeated}/${level.enemies.length}`);
    // The level's quest, if it has one, on its own line below (on the stats line it pushed the
    // points off the screen on phones)
    hud.showQuest(quests && quests.hasQuest ? `⭐ ${quests.describe().toUpperCase()} &middot; ${quests.progressText()}` : '');
  }

  /** End of a training session, won (everything defeated) or lost (the boy fell). */
  function showTrainingResult(won) {
    const defeated = trainingTotal - waves.remainingFoes;
    hud.showTrainingResult({
      won,
      defeated: won ? trainingTotal : defeated,
      total: trainingTotal,
      points,
      onRetry: restartGame,
      onLeave: () => Forest.Game.endTraining()
    });
  }

  function showGameOver() {
    if (isTraining) {
      showTrainingResult(false);
      return;
    }
    countStat('gameOvers');
    // Beaten by the boss: he picks. Either try the fight again, with its starting points less the
    // penalty, or play the whole level again with the points he had when he first entered it.
    // Past the checkpoint, he picks too: back to it with the points he had there, or the whole level again.
    // Before it, everything earned in this level is lost: the retry starts from the points it began with.
    // Going down together with the boss (or to its leftovers before the portal opens) is still losing the fight
    const inBossFight = Boolean(bossFightStart) && BOSS_FIGHT_STATES.includes(arenaState);
    logLeftBehind();
    Forest.PlayLog.defeat({
      x: player.x,
      percent: Math.round(Forest.MathUtils.clamp(player.x / level.arena.start, 0, 1) * 100),
      inBossFight,
      cause: lastHurtBy,
      questProgress: questProgress()
    });
    const bossRetryPoints = inBossFight ? Math.round(bossFightStart.points * (1 - BOSS_RETRY_PENALTY)) : 0;
    const atCheckpoint = !inBossFight && !revisit && Boolean(checkpointSave);
    const levelRetryPoints = atCheckpoint ? checkpointSave.points : levelStart.points;
    // [R] tries the boss again (the button on the card for it); the other button restarts the level
    retryAfterDefeat = inBossFight ? retryBossAfterDefeat : atCheckpoint ? retryFromCheckpoint : retryLevel;
    bossPowers.clear();
    bossWeakness.clear();
    hud.hideBossBar();
    // Shown (and kept as a high score) is what the better of the choices leaves him
    const keptPoints = inBossFight ? Math.max(bossRetryPoints, levelRetryPoints) : levelRetryPoints;
    const previousBestPoints = loadBest(BEST_POINTS_STORAGE_KEY);
    const isNewBestPoints = !isTestPlay() && keptPoints > previousBestPoints;
    if (isNewBestPoints) saveBest(BEST_POINTS_STORAGE_KEY, keptPoints);

    const run = {
      levelLabel: `LEVEL ${level.number}: ${level.name}`,
      points,
      bestPoints: Math.max(previousBestPoints, keptPoints),
      isNewBestPoints
    };
    if (inBossFight) {
      hud.showBossDefeat({ ...run, bossRetryPoints, levelRetryPoints, onRetryBoss: retryBossAfterDefeat, onRestartLevel: retryLevel });
      return;
    }
    points = levelRetryPoints;
    refreshPoints();
    hud.showGameOver(retryAfterDefeat, {
      ...run, points, lostPoints: Math.max(0, run.points - levelRetryPoints), onRestartLevel: atCheckpoint ? retryLevel : null
    });
  }

  /**
   * Lost to the boss and chose to fight it again: the fight's starting points less the penalty.
   * The next defeat in this fight takes its share from what's left then (150,000 -> 135,000 -> 121,500 ...).
   */
  function retryBossAfterDefeat() {
    points = Math.round(bossFightStart.points * (1 - BOSS_RETRY_PENALTY));
    bossFightStart.points = points;
    Forest.PlayLog.retryBoss();
    retryBossFight();
  }

  /** Bests are tracked separately for each difficulty. */
  function bestKey(baseKey) {
    return `${baseKey}.${Difficulty.current.id}`;
  }

  function loadBest(baseKey) {
    try {
      return Number(localStorage.getItem(bestKey(baseKey))) || 0;
    } catch (error) {
      return 0;
    }
  }

  function saveBest(baseKey, value) {
    try {
      localStorage.setItem(bestKey(baseKey), String(value));
    } catch (error) {
      // Storage unavailable (private mode, blocked): the best score just isn't remembered
    }
  }

  /** The sword slam damages every enemy inside its hit area and swats fireballs out of the air. */
  function hitEnemiesInArea(hitArea) {
    enemies.forEach(enemy => {
      if (!enemy.isHittable || !enemy.isInsideArea(hitArea)) return;

      enemy.takeHit(1, player.x);
      hitStop.trigger(0.06);
      // Metallic hit sparks
      particles.burst(enemy.x, enemy.centerY, 9, '#ffeaa7', 1.4, 0.38);
      particles.burst(enemy.x, enemy.centerY, 5, '#ffffff', 1.0, 0.25);
    });

    if (alienEggs && alienEggs.smashInArea(hitArea) > 0) hitStop.trigger(0.05);
    if (puzzles && puzzles.hitInArea(hitArea, player) > 0) hitStop.trigger(0.04);
    if (quests && quests.hitInArea(hitArea) > 0) hitStop.trigger(0.04);
    if (impediments && impediments.hitInArea(hitArea) > 0) hitStop.trigger(0.05);
    if (natives && natives.hitInArea(hitArea) > 0) hitStop.trigger(0.04);

    if (world.projectiles.destroyInArea(hitArea) > 0) {
      hitStop.trigger(0.05);
      // Some bosses can be hit with their own fireballs, swatted back
      bossWeakness.onSwatted(world.projectiles.lastDestroyed);
    }
  }

  /**
   * The boy as monsters see him on the first natives' ground (see Natives.havenOf): as good as
   * defeated, so they leave him be, and nothing they do reaches him.
   */
  const safeBoy = Object.create(player, {
    isDefeated: { value: true },
    takeDamage: { value: () => {} },
    knockDown: { value: () => {} },
    entangle: { value: () => {} },
    shoveBy: { value: () => {} }
  });
  function isBoySafe() {
    return !isTraining && Boolean(natives) && natives.isInHaven(player.x);
  }

  /** No monster comes onto the first natives' ground: it stops at the end of it and turns back. */
  function keepOutOfHaven(enemy, xBefore) {
    const haven = natives && !isTraining && enemy !== boss ? natives.haven : null;
    if (!haven) return;
    const margin = (enemy.width || 1) / 2 + HAVEN_MONSTER_GAP;
    const left = haven.left - margin;
    const right = haven.right + margin;
    if (enemy.x <= left || enemy.x >= right) return;
    // Back out on the side it came from (never off the level's own left end)
    const toLeft = left > player.minX && xBefore < (left + right) / 2;
    enemy.x = toLeft ? left : right;
    if (toLeft) {
      enemy.maxX = Math.min(enemy.maxX, left);
      enemy.minX = Math.min(enemy.minX, enemy.maxX);
    } else {
      enemy.minX = Math.max(enemy.minX, right);
      enemy.maxX = Math.max(enemy.maxX, enemy.minX);
    }
    if (enemy.velocityX && enemy.velocityX > 0 === toLeft) enemy.velocityX = 0;
    if (enemy.syncMesh) enemy.syncMesh();
  }

  function updateEnemies(deltaSeconds) {
    const boySafe = isBoySafe();
    enemies.forEach(enemy => {
      const xBefore = enemy.x;
      enemy.update(deltaSeconds, boySafe ? safeBoy : player);
      // Closed gates and crates keep it on its own side
      puzzles.stopMonster(enemy, xBefore);
      if (!enemy.isGone) keepOutOfHaven(enemy, xBefore);
      // Harmless to touch while it drops in and just after (see SPAWN_GRACE_SECONDS); never the boss
      if (enemy.spawnGrace > 0 && enemy !== boss) {
        if (enemy.state !== Forest.CreatureState.FALLING) enemy.spawnGrace -= deltaSeconds;
        return;
      }
      if (!boySafe && enemy.canHurtPlayer && enemy.isTouching(player)) {
        const hpBefore = player.hp;
        player.takeDamage(enemy.damage || 1, enemy.x, enemy);
        // Bumping into it hurts both of them: when the boy loses a heart, the monster loses one hit too
        // (only then, so touching it while he blinks after a hit doesn't wear it down every frame).
        // Not a boss, though: bumping into a boss only hurts the boy.
        if (player.hp < hpBefore && enemy.isHittable && enemy !== boss) enemy.takeHit(BUMP_DAMAGE, player.x);
      }
    });
    enemies = enemies.filter(enemy => !enemy.isGone);
  }

  /** [R] or a "try again" button: retry the level (or the training, or a new adventure after winning). */
  function restartGame() {
    // Nothing to restart on the title screen, and a level that is still loading can't be retried yet
    if (!hasStarted || Forest.LoadingScreen.isBusy) return;
    if (isTraining) {
      startTrainingSession();
      return;
    }
    if (hasWon) {
      startAdventure();
      return;
    }
    // After a defeat, R does what the DEFEATED card's button does (the boss fight or the whole level)
    if (player.isDefeated && retryAfterDefeat) {
      retryAfterDefeat();
      return;
    }
    retryLevel();
  }

  /**
   * Try the boss fight again (see BOSS_RETRY_PENALTY): the arena is cleared, the boy is back at its
   * entrance with full hearts, and the boss comes down again.
   */
  function retryBossFight() {
    retryAfterDefeat = null;
    hud.hideOverlay();
    hud.hideBanner();
    hud.hideBossBar();
    effects.clear();
    world.projectiles.clear();
    floatingText.clear();
    hitStop.reset();
    cameraController.stopShake();
    enemies.forEach(enemy => enemy.remove());
    enemies = [];
    boss = null;
    // A portal opened by a boss that went down together with the boy goes too: the boss comes back
    if (portal) portal.remove();
    portal = null;
    bossPowers.clear();
    bossWeakness.clear();
    coinsCollected = bossFightStart.coins;
    player.reset(level.arena.start + ARENA_TRIGGER_INSET + 0.5, bossFightStart.maxHp);
    refreshHealth();
    refreshPoints();
    cameraController.snapTo(player);
    arenaState = ArenaState.CLOSED;
    enterArena();
  }

  function startTrainingSession(note = '') {
    Forest.PlayLog.stop();
    revisit = null;
    const session = Training.buildSession();
    // Nothing left to train against (e.g. every pick was unticked): back to the adventure
    if (!session) {
      isTraining = false;
      startAdventure();
      return;
    }
    isTraining = true;
    if (Forest.HeroVoice) Forest.HeroVoice.setLevel(1);
    points = 0;
    const { startHearts } = Difficulty.current;
    // The chosen world's look and rules, with fresh random ledges every session
    const themes = Levels.themes;
    const reached = Training.reachedMaps;
    const mapId = Training.mapId === Training.RANDOM_MAP ? reached[Math.floor(Math.random() * reached.length)] : Training.mapId;
    const theme = themes.find(entry => entry.id === mapId) || themes[0];
    trainingTotal = session.total;
    loadBehindScreen({
      icon: '🎯',
      heading: 'TRAINING',
      title: theme.name,
      subtitle: `${session.total} ${session.total === 1 ? 'foe' : 'foes'} to defeat. Training doesn't count towards high scores.`,
      note,
      minSeconds: RETRY_LOADING_SECONDS,
      build: () => {
        buildLevel(Levels.trainingGround(theme), { hp: startHearts, maxHp: startHearts });
        refreshPoints();
      },
      onReady: () => {
        waves.startCustom(session);
        refreshScore();
      }
    });
  }

  // On the title screen a difficulty is just picked. On the pause menu nothing restarts yet: the
  // big button turns into START GAME (and back into RESUME if the game's own difficulty is picked
  // again). Changed anywhere else during a game, a fresh run starts with that many hearts.
  Difficulty.onChange(changedLevel => {
    if (!hasStarted) {
      // Title screen: CONTINUE only at the saved adventure's own difficulty
      const { action, detail } = titlePlayAction();
      Forest.MainMenu.setPlayAction(action, detail);
      return;
    }
    if (Forest.MainMenu.isOpen) {
      Forest.MainMenu.setPlayAction(changedLevel.id === pausedDifficultyId ? 'resume' : 'restart');
      return;
    }
    if (isTraining) startTrainingSession(difficultyNote());
    else startAdventure(difficultyNote());
  });

  // ==========================================
  // Game loop
  // ==========================================
  let lastTimestamp = performance.now();

  function runFrame(timestamp) {
    requestAnimationFrame(runFrame);

    // Browsers can hand the first frame a timestamp slightly before the start clock: never step backwards
    const realDeltaSeconds = Math.max(0, Math.min((timestamp - lastTimestamp) / 1000, Config.MAX_FRAME_SECONDS));
    lastTimestamp = timestamp;
    if (isPaused) {
      stage.render();
      return;
    }
    if (hasStarted) countStat('playSeconds', realDeltaSeconds);
    if (!player.isDefeated) Forest.PlayLog.tick(realDeltaSeconds, arenaState !== ArenaState.CLOSED, player.x, player.isGrounded ? player.y : null);
    // Gameplay freezes during hit-stop, but the camera keeps shaking
    const gameDeltaSeconds = hitStop.consume(realDeltaSeconds);

    world.terrain.update(gameDeltaSeconds, player);
    scenery.update(gameDeltaSeconds);
    player.update(gameDeltaSeconds);
    spikeTraps.update(gameDeltaSeconds, player, puzzles ? puzzles.crateBoxes() : []);
    bossPowers.update(gameDeltaSeconds);
    bossWeakness.update(gameDeltaSeconds);
    worldTraps.update(gameDeltaSeconds, player);
    alienEggs.update(gameDeltaSeconds, player);
    messageSigns.update(gameDeltaSeconds, player);
    natives.update(gameDeltaSeconds, player);
    updateStory(gameDeltaSeconds);
    puzzles.update(gameDeltaSeconds, player, enemies);
    checkPitFall();
    checkCheckpoint(gameDeltaSeconds);
    checkStickyWebs();
    if (!player.isDefeated) {
      if (isTraining) waves.update(gameDeltaSeconds);
      else spawnApproachingEnemies();
    }
    updateEnemies(gameDeltaSeconds);
    world.rangedLull = Math.max(0, world.rangedLull - gameDeltaSeconds);
    if (!isTraining) {
      despawnDistantEnemies();
      updateArena(gameDeltaSeconds);
      updateHazards(gameDeltaSeconds);
    }
    world.projectiles.update(gameDeltaSeconds, isBoySafe() ? safeBoy : player);
    hearts.update(gameDeltaSeconds, player);
    coins.update(gameDeltaSeconds, player);
    floatingText.update(gameDeltaSeconds);
    particles.update(gameDeltaSeconds);
    effects.update(gameDeltaSeconds);

    cameraController.update(player, realDeltaSeconds);
    ambientLeaves.update(gameDeltaSeconds, stage.camera.position.x);
    background.update(stage.camera.position.x, stage.camera.position.y, realDeltaSeconds);
    refreshScore();
    refreshPoints();

    stage.render();
  }

  // ==========================================
  // Hooks for the sprite gallery and the browser console
  // ==========================================
  const SUMMON_DISTANCE = [2.5, 4];
  const modeListeners = [];

  function notifyModeChanged() {
    modeListeners.forEach(listener => listener(isTraining));
  }

  Forest.Game = {
    /**
     * Drop a Monster Forge monster near the boy, e.g. from the browser console:
     *   Forest.Game.summonMonster({ power: 6 })
     *   Forest.Game.summonMonster({ seed: 1234, power: 3, movement: 'flyer' })
     * @param {object} [genomeOrOptions] a ready genome, or options for Forest.MonsterForge.generate
     * @returns {object} the monster (its .genome can be saved and summoned again)
     */
    summonMonster(genomeOrOptions = {}) {
      const { MonsterForge, MathUtils } = Forest;
      const genome = genomeOrOptions.appearance ? genomeOrOptions : MonsterForge.generate(genomeOrOptions);
      const offset = MathUtils.randomDirection() * MathUtils.randomBetween(...SUMMON_DISTANCE);
      const x = MathUtils.clamp(player.x + offset, player.minX + 1, player.maxX - 1);
      const monster = MonsterForge.create(world, { genome, x, onDefeated: onEnemyDefeated });
      addEnemy(monster);
      return monster;
    },

    /**
     * Freeze gameplay while a menu (e.g. the scrapbook) covers the game. Each menu pauses
     * under its own reason, so the game only resumes once every one of them has closed
     * (e.g. closing the scrapbook while the ☰ menu is still open keeps it paused).
     */
    setPaused(paused, reason = 'default') {
      if (paused) pauseReasons.add(reason);
      else pauseReasons.delete(reason);
      isPaused = pauseReasons.size > 0;
      // Don't let a key held when the menu opened stay "held" after it closes
      if (isPaused) ['left', 'right'].forEach(action => input.release(action));
    },

    get isPaused() {
      return isPaused;
    },

    /**
     * Leave the game for the title screen (the exit door button, when the browser won't close the tab).
     * The adventure was saved when its level started, so CONTINUE picks it up from there.
     */
    exitToTitle() {
      if (Forest.LoadingScreen.isBusy) return;
      if (Forest.WorldMap.isOpen) {
        Forest.WorldMap.hide();
        this.setPaused(false, 'map');
      }
      hasStarted = false;
      this.setPaused(true, 'main-menu');
      Forest.Music.setPaused(true);
      showTitleScreen();
    },

    /** Pause the game on the main menu (the ☰ button on phones). Does nothing before the game starts or while loading. */
    openMenu() {
      openPauseMenu();
    },

    /**
     * The app left the screen (true: home button, app switcher, exit) or came back (false).
     * Freezes the game and every sound until it returns. Called by the Flutter app, and by the
     * browser itself when the tab is hidden.
     */
    setBackgrounded(backgrounded) {
      this.setPaused(backgrounded, 'background');
      Forest.Music.setBackgrounded(backgrounded);
      // Coming back finds the game waiting on the pause menu, not already running
      if (backgrounded) openPauseMenu();
    },

    /**
     * Start (or restart) a training session with the creatures picked in the scrapbook.
     * @returns {boolean} false when nothing is picked (the game carries on as before)
     */
    startTraining() {
      if (Training.selectedCreatureCount === 0) return false;
      startTrainingSession();
      // Training can be started from the scrapbook on the main menu
      if (Forest.MainMenu.isOpen) closeMainMenu();
      notifyModeChanged();
      return true;
    },

    /** Leave training: back to the saved adventure if there is one, otherwise a fresh adventure. */
    endTraining() {
      isTraining = false;
      const saved = continuableRun();
      if (saved) continueAdventure(saved);
      else startAdventure();
      notifyModeChanged();
    },

    get isTraining() {
      return isTraining;
    },

    /** @param {(isTraining: boolean) => void} listener called when training starts or ends */
    onModeChange(listener) {
      modeListeners.push(listener);
    },

    /**
     * Jump straight to a level of this adventure (1-22), e.g. from the console: Forest.Game.goToLevel(3)
     * @param {number} number
     */
    /**
     * TESTING ONLY (to be removed): play just one world (see playTestLevel). Its unfinished course
     * is picked up again if it has one; with `toBoss` the boy starts at the boss arena.
     */
    playTestLevel(worldId, { toBoss = false, boss = null } = {}) {
      const saved = loadTestLevel();
      playTestLevel(worldId, saved && saved.worldId === worldId ? saved.seed : undefined, { toBoss, boss });
    },

    get isCampaign() {
      return isCampaign;
    },

    /** TESTING ONLY: the boss settings a test level can pick, easiest first. */
    get bossSettingIds() {
      return Object.keys(BOSS_SETTINGS);
    },

    /** TESTING ONLY: which boss setting a level number gets in an adventure of `total` levels. */
    bossSettingFor(number, total) {
      // The level's own (set in the level editor), read from the level file
      const own = (loadCampaignLevels()[number - 1] || {}).bossDifficulty;
      return BOSS_SETTINGS[own] ? own : Levels.bossDifficultyFor(number, total);
    },

    /** TESTING ONLY: the world last played as a test level (its id), or null. */
    get lastTestWorld() {
      return loadLastTestWorld();
    },


    /** The adventure's worlds in the order they're played (the campaign's, if there is one), as indices into Levels.themes. */
    get adventureOrder() {
      return hasCampaignLevels() ? campaignRunOrder(loadCampaignLevels()) : Levels.createRun();
    },

    /**
     * TESTING ONLY: the interlude worlds (not levels) of the campaign, as { after, name }: `after`
     * is the position (0-based) of the dome each follows.
     */
    get testInterludes() {
      const levels = hasCampaignLevels() ? loadCampaignLevels() : [];
      return levels.map((entry, after) => ({ after, name: entry.cutsceneTitle || 'INTERLUDE', has: hasInterlude(entry) }))
        .filter(item => item.has)
        .map(({ after, name }) => ({ after, name }));
    },

    /** TESTING ONLY: watch the interlude after dome `after` (its title card and scene), then back to the title screen. */
    playTestInterlude(after) {
      const levels = loadCampaignLevels();
      if (!hasInterlude(levels[after])) return;
      closeMainMenu();
      playInterlude(levels[after], () => this.exitToTitle());
    },

    /** TESTING ONLY: watch the final scene (after the last dome), then back to the title screen. */
    playTestFinalScene() {
      if (!enterCampaign(loadCampaignLevels())) return;
      closeMainMenu();
      playFinalScene(() => this.exitToTitle());
    },

    /** TESTING ONLY: the unfinished test level ({worldId, seed, name, icon}), or null. */
    get savedTestLevel() {
      return loadTestLevel();
    },

    goToLevel(number) {
      startLevel(Math.max(0, Math.min(runOrder.length - 1, number - 1)), player.maxHp, player.maxHp);
    },

    /**
     * Play a world by id (e.g. 'neon', 'rift') as the current level, with a new course:
     * Forest.Game.goToWorld('fae')
     * @param {string} id
     */
    goToWorld(id) {
      const themeIndex = Levels.themes.findIndex(theme => theme.id === id);
      if (themeIndex < 0) return;
      // The campaign's levels keep their order: just go to that world's level
      if (isCampaign) {
        const index = runOrder.indexOf(themeIndex);
        if (index >= 0) startLevel(index, player.maxHp, player.maxHp);
        return;
      }
      const swapWith = runOrder.indexOf(themeIndex);
      [runOrder[levelIndex], runOrder[swapWith]] = [runOrder[swapWith], runOrder[levelIndex]];
      startLevel(levelIndex, player.maxHp, player.maxHp);
    },

    /** The current level's ground and platforms (read-only, for the console and tests). */
    get terrain() {
      return world.terrain;
    },

    /** The current level's sticky ground webs, as { left, right, top } (read-only, for the console and tests). */
    get stickyWebs() {
      return scenery ? scenery.stickyWebs : [];
    },

    /** The current level's data (read-only). */
    get level() {
      return level;
    },

    /** The boy (read-only access for the console and tests). */
    get player() {
      return player;
    },

    get points() {
      return points;
    },

    get coins() {
      return coinsCollected;
    },

    get enemies() {
      return enemies;
    }
  };

  // Hidden tab, minimised browser or (on phones) a WebView that reports it: go quiet until it's back
  document.addEventListener('visibilitychange', () => Forest.Game.setBackgrounded(document.hidden));
  window.addEventListener('pagehide', () => Forest.Game.setBackgrounded(true));
  window.addEventListener('pageshow', () => Forest.Game.setBackgrounded(document.hidden));

  Forest.Game.setPaused(true, 'main-menu');
  /**
   * The title screen, with the game waiting behind it. With an adventure saved from last time,
   * the big button continues it and NEW ADVENTURE starts over.
   */
  function showTitleScreen() {
    // The title menu has its own theme, also when coming back to it from a game
    Forest.Music.setMenu(true);
    Forest.Music.setPaused(false);
    const { action, detail } = titlePlayAction();
    Forest.MainMenu.show({
      playAction: action,
      playDetail: detail,
      onPlay: () => {
        // The level file is read again first, so what the editor saved last is what gets played
        // (pauses for its loading screen before the menu lets go)
        reloadCampaignLevels(() => {
          const saved = continuableRun();
          if (saved) continueAdventure(saved);
          else startAdventure();
          closeMainMenu();
        });
      },
      onNewGame: loadSavedRun() ? () => {
        reloadCampaignLevels(() => {
          startAdventure();
          closeMainMenu();
        });
      } : null,
      getNewGameLoss: newAdventureLoss,
      getPlayLoss: () => playLoss(Boolean(continuableRun())),
      onMap: () => openMenuMap('title'),
      getBestPoints: () => loadBest(BEST_POINTS_STORAGE_KEY)
    });
  }

  /** Opened by the level editor's PLAY TEST (?campaignTest=<level>[&toBoss=1]): straight into that level. */
  function startFromAddress() {
    const params = new URLSearchParams(window.location.search);
    const number = Number(params.get('campaignTest'));
    if (!number) return false;
    if (!playCampaignTest(number, { toBoss: params.get('toBoss') === '1' })) return false;
    closeMainMenu();
    return true;
  }

  // Everything has loaded: up comes the title screen (or the editor's test level)
  Forest.LoadingScreen.finishBoot(() => {
    showTitleScreen();
    startFromAddress();
    Forest.AudioControls.startMusic();
  });
  requestAnimationFrame(runFrame);
})(window.Forest);

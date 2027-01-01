/**
 * How hard the game is: one setting for everyone (there is nothing to choose).
 */
(function (Forest) {
  const NORMAL = Object.freeze({
    /** Adventures, their log and the high scores are stored under this name. */
    id: 'NORMAL',
    startHearts: 6,
    /** Boss rewards can raise the hearts up to this many. */
    maxHearts: 8,
    /** How many hearts wait in each level, on its heart spots (see Forest.Levels; a level has 12-17). */
    placedHearts: 15,
    /** Share of the falling lava bombs that come down close to the boy (the rest land clear of him). */
    lavaBombAimedChance: 0.2,
    /** Multiplies the chance of a defeated foe dropping a heart. */
    heartDropScale: 1.8,
    /** Multiplies how fast sky creatures move and attack. */
    creatureSpeed: 1,
    /** Added to every sky creature's health (never below 1). */
    creatureHpBonus: 0,
    /** Multiplies the time between creatures falling. */
    spawnIntervalScale: 1,
    /**
     * How much tougher each repeat of the five waves gets (1 = full ramp). Scales the extra
     * health, speed, numbers and mutant strength that later cycles add.
     */
    cycleRamp: 0.5,
    /** Multiplies the points for every defeated foe. */
    pointsMultiplier: 1.5,
    /** Multiplies the boss wave's fixed escorts (the nutlings and gloomwing beside the golem). */
    bossEscortScale: 0.67,
    /** This many fewer mutants join each boss wave. */
    bossMutantReduction: 1,
    /** Added to how many minions each stage of a boss fight brings. */
    bossMinionBonus: 0,
    /** Multiplies the strength of a level's random monsters (fewer abilities and less health in later worlds). */
    monsterPowerScale: 0.8
  });

  Forest.Difficulty = { current: NORMAL };
})(window.Forest);

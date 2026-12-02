/**
 * Monster Forge: how monsters move and every ability one can roll, with its cost and label.
 * Plain data, with no other dependencies, so the level editor can offer the abilities as
 * checkboxes too. The genome (monsterGenome.js) rolls from it; the behaviour of each ability
 * lives in monsterAbilities.js under the same id.
 */
(function (Forest) {
  const Movement = Object.freeze({
    /** Walks along the grass towards the boy. */
    WALKER: 'walker',
    /** Bounces at the boy in little hops. */
    HOPPER: 'hopper',
    /** Hovers beside the boy, out of reach of a normal jump. */
    FLYER: 'flyer'
  });

  const ALL_MOVEMENTS = Object.values(Movement);
  const GROUND_MOVEMENTS = [Movement.WALKER, Movement.HOPPER];

  /**
   * Every ability a monster can roll. The behaviour lives in monsterAbilities.js under the same id.
   * `cost` is paid from the monster's power budget, `minPower` keeps nasty ones out of early waves.
   */
  const ABILITIES = Object.freeze({
    // --- Attacks (used one at a time, with a cooldown in between) ---
    charge: { id: 'charge', label: 'Charge', type: 'attack', cost: 2, minPower: 1, movements: [Movement.WALKER] },
    swoop: { id: 'swoop', label: 'Dive Bomb', type: 'attack', cost: 2, minPower: 1, movements: [Movement.FLYER] },
    leap: { id: 'leap', label: 'Quake Leap', type: 'attack', cost: 3, minPower: 2, movements: GROUND_MOVEMENTS },
    spit: { id: 'spit', label: 'Fire Spit', type: 'attack', cost: 3, minPower: 2, movements: ALL_MOVEMENTS },
    nova: { id: 'nova', label: 'Spore Nova', type: 'attack', cost: 3, minPower: 3, movements: ALL_MOVEMENTS },
    brood: { id: 'brood', label: 'Brood', type: 'attack', cost: 4, minPower: 5, movements: ALL_MOVEMENTS },

    // --- Passives (always on) ---
    swift: { id: 'swift', label: 'Swift', type: 'passive', cost: 1, minPower: 1, movements: ALL_MOVEMENTS },
    enrage: { id: 'enrage', label: 'Enrage', type: 'passive', cost: 1, minPower: 2, movements: ALL_MOVEMENTS },
    regenerate: { id: 'regenerate', label: 'Regenerate', type: 'passive', cost: 2, minPower: 3, movements: ALL_MOVEMENTS },
    blink: { id: 'blink', label: 'Blink', type: 'passive', cost: 2, minPower: 3, movements: ALL_MOVEMENTS },
    armored: { id: 'armored', label: 'Armored', type: 'passive', cost: 3, minPower: 4, movements: ALL_MOVEMENTS },
    splitter: { id: 'splitter', label: 'Splitter', type: 'passive', cost: 3, minPower: 4, movements: ALL_MOVEMENTS },

    // --- Cybernetic upgrades (only cyber monsters can roll these) ---
    laser: { id: 'laser', label: 'Laser Beam', type: 'attack', cost: 3, minPower: 2, movements: ALL_MOVEMENTS, cyberOnly: true },
    rockets: { id: 'rockets', label: 'Rocket Salvo', type: 'attack', cost: 3, minPower: 3, movements: ALL_MOVEMENTS, cyberOnly: true },
    shield: { id: 'shield', label: 'Energy Shield', type: 'passive', cost: 2, minPower: 2, movements: ALL_MOVEMENTS, cyberOnly: true }
  });

  /**
   * Fireball, laser and rocket attacks: a monster rolls at most one of them (a laser with fireballs
   * on top was too much to dodge). A boss's rage can still add the others.
   */
  const RANGED_ATTACKS = ['spit', 'laser', 'rockets'];

  Forest.AbilityCatalog = Object.freeze({ Movement, ALL_MOVEMENTS, GROUND_MOVEMENTS, ABILITIES, RANGED_ATTACKS });
})(window.Forest);

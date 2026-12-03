/**
 * Monster Forge: how monsters move and every ability one can roll, with its cost and label.
 * Plain data, with no other dependencies, so the level editor can offer the abilities as
 * checkboxes too (with each one's `description`). The genome (monsterGenome.js) rolls from it; the behaviour of each ability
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
    charge: { id: 'charge', label: 'Charge', description: 'Growls and paws the ground, then dashes across the grass at the boy.', type: 'attack', cost: 2, minPower: 1, movements: [Movement.WALKER] },
    swoop: { id: 'swoop', label: 'Dive Bomb', description: 'Dives in a U-shaped arc through where the boy is, then back up the other side.', type: 'attack', cost: 2, minPower: 1, movements: [Movement.FLYER] },
    leap: { id: 'leap', label: 'Quake Leap', description: 'Crouches, leaps at the boy and slams down: a shockwave along the ground he has to jump over.', type: 'attack', cost: 3, minPower: 2, movements: GROUND_MOVEMENTS },
    spit: { id: 'spit', label: 'Fire Spit', description: 'Puffs up with a glowing mouth, then lobs fireballs that come down on the boy.', type: 'attack', cost: 3, minPower: 2, movements: ALL_MOVEMENTS },
    nova: { id: 'nova', label: 'Spore Nova', description: 'Swells up while a ring shows the danger zone, then bursts: step outside the ring in time.', type: 'attack', cost: 3, minPower: 3, movements: ALL_MOVEMENTS },
    brood: { id: 'brood', label: 'Brood', description: 'Shudders and spits out a mini copy of itself (at most two alive at once).', type: 'attack', cost: 4, minPower: 5, movements: ALL_MOVEMENTS },

    // --- Passives (always on) ---
    swift: { id: 'swift', label: 'Swift', description: 'Moves about 30% faster.', type: 'passive', cost: 1, minPower: 1, movements: ALL_MOVEMENTS },
    enrage: { id: 'enrage', label: 'Enrage', description: 'At half health it roars, glows red and speeds up.', type: 'passive', cost: 1, minPower: 2, movements: ALL_MOVEMENTS },
    regenerate: { id: 'regenerate', label: 'Regenerate', description: 'Heals one heart every couple of seconds once it has not been hit for a while.', type: 'passive', cost: 2, minPower: 3, movements: ALL_MOVEMENTS },
    blink: { id: 'blink', label: 'Blink', description: 'Half the time it vanishes after being hit and pops up somewhere else near the boy.', type: 'passive', cost: 2, minPower: 3, movements: ALL_MOVEMENTS },
    armored: { id: 'armored', label: 'Armored', description: 'Extra health, and it flinches but is never knocked back or interrupted.', type: 'passive', cost: 3, minPower: 4, movements: ALL_MOVEMENTS },
    splitter: { id: 'splitter', label: 'Splitter', description: 'Bursts into two mini copies of itself when defeated.', type: 'passive', cost: 3, minPower: 4, movements: ALL_MOVEMENTS },

    // --- Cybernetic upgrades (only cyber monsters can roll these) ---
    laser: { id: 'laser', label: 'Laser Beam', description: 'Locks on with a flickering targeting line, then fires a laser along it: jump over or get out of the way.', type: 'attack', cost: 3, minPower: 2, movements: ALL_MOVEMENTS, cyberOnly: true },
    rockets: { id: 'rockets', label: 'Rocket Salvo', description: 'Rocket pods pop open and a salvo of rockets arcs down on the boy. They can be smashed.', type: 'attack', cost: 3, minPower: 3, movements: ALL_MOVEMENTS, cyberOnly: true },
    shield: { id: 'shield', label: 'Energy Shield', description: 'An energy bubble soaks up one hit, then takes a few seconds to recharge: pop it, then strike again quickly.', type: 'passive', cost: 2, minPower: 2, movements: ALL_MOVEMENTS, cyberOnly: true }
  });

  /**
   * Fireball, laser and rocket attacks: a monster rolls at most one of them (a laser with fireballs
   * on top was too much to dodge). A boss's rage can still add the others.
   */
  const RANGED_ATTACKS = ['spit', 'laser', 'rockets'];

  Forest.AbilityCatalog = Object.freeze({ Movement, ALL_MOVEMENTS, GROUND_MOVEMENTS, ABILITIES, RANGED_ATTACKS });
})(window.Forest);

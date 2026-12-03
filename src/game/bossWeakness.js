/**
 * Every boss has a weakness, tied to its own attack: dodge or turn that attack the right way and
 * the boss is caught out. "WEAK!" flashes up, it's stunned for a moment (it drops to the floor,
 * can't hurt the boy and can't cast) and takes double damage from every hit until it gets back up.
 * Each rule is keyed by the `signature` of the world's boss (see Forest.Levels), and its `hint`
 * goes on the boss's banner when the fight starts.
 *
 * How a weakness can be found (a rule uses one or more):
 *   - onHit(rule, hit):     a hit landing a certain way (from above, from behind, during a window);
 *                           may also return 0 to block the hit (armour)
 *   - afterCast:            the boss is worn out a moment after casting its power (seconds, by stage)
 *   - openWhileCasting:     its power leaves it open: hits for this long after a cast find the weakness
 *   - events:               moves the boss reports itself (bossEvent: 'wallCrash', 'swoopStart', ...)
 *   - caught:               the boss caught in its own hazard ('icicle', 'spell', 'ink') or an egg broken
 *   - deflect:              fireballs swatted by the boy fly back and knock it out when they land on it
 *
 * A rule's `shakeOffAfterHits` lets the boss shake off its stun early, after that many hits while it's down.
 *
 *   const weakness = new Forest.BossWeakness({ say, projectiles, particles });
 *   weakness.start({ signature, boss, player });
 *   weakness.update(deltaSeconds);        // every frame
 *   weakness.onCast(stage);               // the boss cast its power
 *   weakness.onCaught(source);            // the boss got caught in its own hazard
 *   weakness.onSwatted(fireballs);        // the boy swatted these fireballs out of the air
 *   weakness.clear();
 */
(function (Forest) {
  const Sfx = Forest.SoundEffects;

  /** How long a boss caught by its weakness stays stunned (taking double damage). */
  const STUN_SECONDS = 2.2;
  /** After getting back up it can't be caught out again for this long. */
  const WEAK_COOLDOWN_SECONDS = 3.5;
  /** Seconds a swatted fireball takes to fly back to the boss. */
  const SWAT_BACK_SECONDS = 0.6;

  const above = hit => !hit.player.isGrounded && hit.player.y > hit.boss.y + hit.boss.height * 0.45;
  /** The boy is behind it: on the side it isn't facing. */
  const behind = hit => Math.sign(hit.player.x - hit.boss.x) === -hit.boss.facing;

  /** By `signature`. stunTint recolours the stunned boss (e.g. the pepper cooling down). */
  const RULES = {
    // King Thunder Jelly
    lightning: {
      hint: 'Hit it from above while it rests after a jump!',
      onHit: hit => (hit.boss.state === Forest.CreatureState.IDLE && above(hit) ? 'weak' : hit.damage)
    },
    // The Cinder Golem
    meteorRain: { hint: 'Swat its fireballs back at it!', deflect: true },
    // The Gloomwing Queen
    sleepDust: {
      hint: 'Dodge her dive and she crashes, dazed!',
      events: {
        swoopStart: (weakness) => { weakness.memory.hpAtSwoop = weakness.player.hp; },
        swoopEnd: (weakness) => {
          if (weakness.memory.hpAtSwoop !== undefined && weakness.player.hp >= weakness.memory.hpAtSwoop) weakness.expose('MISSED!');
          weakness.memory.hpAtSwoop = undefined;
        }
      }
    },
    // The Dune Thornback
    burrowSpikes: {
      hint: 'Dodge its charge so it crashes into the wall!',
      events: { wallCrash: weakness => weakness.expose('CRASH!') }
    },
    // The Frost Behemoth
    icicles: { hint: 'Lure it under its own falling icicles!', caught: ['icicle'] },
    // The Ember Imp Overlord
    eruption: { hint: 'After its eruption it sinks low to recharge. Strike!', afterCast: [2.6, 3.0, 3.0] },
    // The Giant Teddy
    shockwave: {
      hint: 'Bop it on the head: jump or slam onto it from above!',
      onHit: hit => (above(hit) ? 'weak' : hit.damage)
    },
    // The Star Devourer
    blackHole: { hint: 'Hit it while its black hole pulls: its core is open!', openWhileCasting: [2.5, 3.0, 3.5] },
    // The Neon Wyrm
    laserSweep: { hint: 'After a laser sweep it overheats. Strike!', afterCast: [1.8, 1.8, 3.4] },
    // The Shardback Colossus
    crystalFan: {
      hint: 'Armoured in front! Hit it from behind, or while it rears up to throw.',
      onHit: hit => {
        if (behind(hit)) return 'weak';
        return hit.boss.state === Forest.CreatureState.TELEGRAPH ? hit.damage : 0;
      }
    },
    // The Clockwork Mouse King
    gearBombs: {
      hint: 'Hit the wind-up key on its back: jump over it and strike from behind!',
      onHit: hit => (behind(hit) ? 'weak' : hit.damage),
      // Too easy to keep it wound down otherwise
      shakeOffAfterHits: 3
    },
    // The Abyssal Jet Squid
    tidalWave: { hint: 'After its tidal wave it\'s stranded on the floor. Strike!', afterCast: [1.6, 1.6, 3.4] },
    // The Holo Pixie Queen
    starfall: {
      hint: 'She\'s a hologram! Only solid while she casts her starfall.',
      openWhileCasting: [2.8, 2.8, 2.8],
      // Outside her starfall, hits pass right through her
      onHit: (hit, weakness) => (weakness.isOpen ? 'weak' : 0)
    },
    // The Drakeling Warlord
    flameBreath: {
      hint: 'It can\'t turn while breathing fire: get behind it!',
      openWhileCasting: [2.2, 2.4, 2.6],
      onCast: weakness => { weakness.memory.flameSide = Math.sign(weakness.player.x - weakness.boss.x) || 1; },
      onHit: (hit, weakness) => (weakness.isOpen && Math.sign(hit.player.x - hit.boss.x) === -weakness.memory.flameSide ? 'weak' : hit.damage)
    },
    // The Void Knight: caught the moment it steps out of a portal (it jumps across the arena)
    voidStep: {
      hint: 'Hit it the moment it steps out of its portal!',
      onHit: (hit, weakness) => (weakness.memory.steppedOutSeconds > 0 ? 'weak' : hit.damage)
    },
    // The Cosmic Archmage
    spellCircles: { hint: 'Lure it over its own spell circles!', caught: ['spell'] },
    // The Pie Bandit King
    inkFlood: { hint: 'It slips in its own ink: lure it through a puddle!', caught: ['ink'] },
    // The Hive Queen
    broodEggs: { hint: 'Smash her eggs before they hatch!', caught: ['egg'] },
    // The Prism Widow
    prismBeams: { hint: 'After firing her rays she has to rest. Strike!', afterCast: [2.0, 2.0, 2.6] },
    // The Gravity Thief
    gravitySteal: {
      hint: 'While gravity is stolen, jump high and hit it in the air!',
      openWhileCasting: [4.5, 5.5, 6.5],
      onHit: (hit, weakness) => (weakness.isOpen && !hit.player.isGrounded ? 'weak' : hit.damage)
    },
    // The Great Hot Pepper
    sizzle: { hint: 'After its stove sizzles it cools down: hit it while it\'s green!', afterCast: [1.9, 1.9, 3.8], stunTint: 0x86efac },
    // The Tentacle King of Rock
    soundBlast: { hint: 'After the power chord it bows to the crowd. Strike!', afterCast: [2.2, 2.4, 2.6] }
  };

  class BossWeakness {
    /**
     * @param {object} context
     * @param {(text: string, x: number, y: number, color?: string) => void} context.say floating text
     * @param {object} context.projectiles Forest.ProjectileSystem (for fireballs swatted back)
     * @param {object} context.particles
     */
    constructor(context) {
      this.context = context;
      this.rule = null;
      this.timers = [];
    }

    /** The weakness of a boss (by its signature) as a line for its banner, or ''. */
    static hintFor(signature) {
      const rule = RULES[signature];
      return rule ? rule.hint : '';
    }

    start({ signature, boss, player }) {
      this.clear();
      this.rule = RULES[signature] || null;
      this.boss = boss;
      this.player = player;
      this.memory = { steppedOutSeconds: 0, lastX: boss.x };
      this.cooldown = 0;
      this.openSeconds = 0;
      this.stunHits = 0;
      if (!this.rule) return;
      boss.hitFilter = (damage, attackerX) => this.filterHit(damage, attackerX);
      boss.onBossEvent = name => {
        const handler = this.rule.events && this.rule.events[name];
        if (handler) handler(this);
      };
    }

    clear() {
      if (this.boss) {
        this.boss.hitFilter = null;
        this.boss.onBossEvent = null;
      }
      this.rule = null;
      this.boss = null;
      this.timers = [];
    }

    get isActive() {
      return Boolean(this.rule && this.boss && !this.boss.isGone && this.boss.hp > 0);
    }

    /** Inside the window its power leaves open (see openWhileCasting). */
    get isOpen() {
      return this.openSeconds > 0;
    }

    update(deltaSeconds) {
      if (!this.isActive) return;
      const { boss } = this;
      if (this.cooldown > 0 && !boss.isStunned) this.cooldown -= deltaSeconds;
      if (this.openSeconds > 0) {
        this.openSeconds -= deltaSeconds;
        // Glowing while it's open
        if (Math.random() < 0.3) this.context.particles.burst(boss.x, boss.centerY, 1, '#ffe14d', 0.8, 0.4);
      }
      // The Void Knight jumping across the arena through its portal
      if (Math.abs(boss.x - this.memory.lastX) > 1.5) this.memory.steppedOutSeconds = 0.9;
      else if (this.memory.steppedOutSeconds > 0) this.memory.steppedOutSeconds -= deltaSeconds;
      this.memory.lastX = boss.x;

      for (let i = this.timers.length - 1; i >= 0; i--) {
        const timer = this.timers[i];
        timer.seconds -= deltaSeconds;
        if (timer.seconds > 0) continue;
        this.timers.splice(i, 1);
        timer.action();
      }
    }

    /** Run `action` after `seconds` (only while the fight lasts). */
    later(seconds, action) {
      this.timers.push({ seconds, action });
    }

    /** Caught out: WEAK!, stunned, double damage. Ignored if it's already stunned or just was. */
    expose(label = 'WEAK!') {
      if (!this.isActive) return;
      const { boss } = this;
      if (boss.isStunned || this.cooldown > 0) return;
      boss.stun(STUN_SECONDS, this.rule.stunTint);
      this.cooldown = WEAK_COOLDOWN_SECONDS;
      this.openSeconds = 0;
      this.stunHits = 0;
      this.context.say(label === 'WEAK!' ? 'WEAK! x2' : `${label} WEAK! x2`, boss.x, boss.y + boss.height + 0.8, '#ffe14d');
      Sfx.bonusPoints();
    }

    /** A hit on the boss: the rule may find the weakness with it, or block it. Returns the damage. */
    filterHit(damage, attackerX) {
      if (!this.isActive) return damage;
      if (this.boss.isStunned) {
        this.countStunHit();
        return damage;
      }
      if (!this.rule.onHit) return damage;
      const result = this.rule.onHit({ damage, attackerX, boss: this.boss, player: this.player }, this);
      if (result === 'weak') {
        // The hit that finds the weakness counts once; the double damage comes after
        this.expose();
        return damage;
      }
      return result;
    }

    /** A hit while it's down: with `shakeOffAfterHits`, enough of them and it shakes the stun off. */
    countStunHit() {
      const { boss, rule } = this;
      if (!rule.shakeOffAfterHits || boss.stunSeconds <= 0) return;
      this.stunHits++;
      if (this.stunHits < rule.shakeOffAfterHits) return;
      // This hit still lands double; then it gets back up
      boss.shakeOffStun();
      this.context.say('SHOOK IT OFF!', boss.x, boss.y + boss.height + 0.8, '#ff8a3d');
    }

    onCast(stage) {
      if (!this.isActive) return;
      const { rule } = this;
      if (rule.onCast) rule.onCast(this);
      if (rule.afterCast) this.later(rule.afterCast[stage - 1], () => this.expose());
      if (rule.openWhileCasting) this.openSeconds = rule.openWhileCasting[stage - 1];
    }

    onCaught(source) {
      if (!this.isActive || !this.rule.caught || !this.rule.caught.includes(source)) return;
      this.expose(source === 'egg' ? 'SHRIEK!' : 'CAUGHT!');
    }

    /** Fireballs the boy swatted: with a `deflect` rule each one flies back and knocks the boss out. */
    onSwatted(fireballs) {
      if (!this.isActive || !this.rule.deflect || !fireballs || !fireballs.length) return;
      const { boss } = this;
      const { x, y } = fireballs[0];
      this.context.projectiles.launchFireball(x, y, boss.x, boss.centerY, SWAT_BACK_SECONDS, 0, { harmless: true, exactTarget: true, trail: ['#ffffff', '#ffe066', '#ffb347'] });
      this.later(SWAT_BACK_SECONDS, () => this.expose('BACK AT YOU!'));
    }
  }

  BossWeakness.RULES = RULES;
  Forest.BossWeakness = BossWeakness;
})(window.Forest);

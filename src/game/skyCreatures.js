/**
 * Creatures that drop down from the sky as the boy makes his way through a level, in five tiers:
 *   1. Nutling       - an acorn that cracks open and hops at the boy
 *   2. Thornback     - an armoured beetle that growls, then charges across the grass
 *   3. Gloomwing     - a spore moth that circles overhead and dive-bombs
 *   4. Thunder Jelly - leaps at the boy; every landing sends lightning along the grass; splits in two
 *   5. Cinder Golem  - crashes down like a meteor, stomps, hurls fireballs, and enrages at half health
 *
 * Every creature falls from high above. A reddish shadow on the grass grows as it gets closer,
 * so the player can see where it will land.
 */
(function (Forest) {
  const { PIXEL_SCALE, GROUND_Y, LEVEL_START_X, LEVEL_END_X } = Forest.Config;
  const { createSpriteMesh, setMeshSprite, removeMesh, createPixelTexture } = Forest.Graphics;
  const { clamp, randomBetween, randomDirection, isBodyTouching } = Forest.MathUtils;
  const { createPixelCanvas } = Forest.PixelCanvas;
  const Sfx = Forest.SoundEffects;

  const CreatureState = Object.freeze({
    FALLING: 'FALLING',
    HOP: 'HOP',
    WALK: 'WALK',
    TELEGRAPH: 'TELEGRAPH',
    CHARGE: 'CHARGE',
    HOVER: 'HOVER',
    SWOOP: 'SWOOP',
    IDLE: 'IDLE',
    JUMP: 'JUMP',
    THROW: 'THROW',
    HURT: 'HURT',
    DEFEATED: 'DEFEATED'
  });

  // --- Falling from the sky ---
  const SPAWN_HEIGHT = 13;
  const FALL_START_SPEED = -1.5;
  /** Lighter than normal gravity, so the player has time to read the shadow. */
  const FALL_GRAVITY = 14;

  // --- Physics ---
  const GRAVITY = 22;
  const GROUND_FRICTION = 0.82;
  /** Flying creatures lose this fraction of their knockback speed per second. */
  const AIR_DAMPING_PER_SECOND = 0.985;
  const LEVEL_MARGIN = 0.6;
  /**
   * A creature that may step off its ledge (canDropOffLedges) patrols it for this long first (a
   * random time in this range, seconds), then walks right to its edge (EDGE_STEP_MARGIN from it)
   * and steps off there, dropping to the next ledge or the ground.
   */
  const LEDGE_PATROL_SECONDS = [3, 6];
  const EDGE_STEP_MARGIN = 0.15;
  /**
   * When the boy is somewhere a creature can't follow (past the end of its ground or ledge), it
   * waits at the edge this long, then patrols its stretch back and forth for a while (a random
   * time in this range) before coming after him again.
   */
  const EDGE_WAIT_SECONDS = 2;
  const PATROL_SECONDS = [4, 7];
  /**
   * A creature that walks into a crate or a closed gate turns round and heads for the other end
   * of its stretch for this long (a random time in this range, seconds), even with the boy just
   * behind it, instead of pressing on into it.
   */
  const TURN_BACK_SECONDS = [2.5, 4];
  /** He counts as within reach this far past either end, and when no more than this far above or below. */
  const REACH_MARGIN = 0.3;
  const REACH_HEIGHT = 1.5;
  /**
   * Flying creatures patrol back and forth this far either side of where they came down, at this
   * speed, instead of hanging beside the boy (where he'd jump straight into them). They only attack
   * when he's within this distance.
   */
  const FLY_PATROL_RANGE = 6;
  const FLY_PATROL_SPEED = 1.6;
  const FLY_ATTACK_RANGE = 7;
  /**
   * A dive (swoop) never sweeps sideways faster than this (units per second, before the creature's
   * own speed): from far away it takes longer, so the boy has time to see it coming and dodge.
   */
  const SWOOP_MAX_SPEED = 5;

  // --- Drawing ---
  const MESH_Z = 0.26;
  const SHADOW_Z = 0.2;
  /** A flyer's ground shadow shrinks to this while a platform is between it and the ground... */
  const BLOCKED_SHADOW_SCALE = 0.5;
  /** ...and eases to the new size at this rate (per second, exponential). */
  const SHADOW_SHRINK_RATE = 10;
  const HP_BAR_Z = 0.27;
  const SQUASH_RECOVERY_RATE = 10;

  // --- Getting hit ---
  const HURT_SECONDS = 0.28;
  const HIT_FLASH_SECONDS = 0.1;
  const KNOCKBACK_SPEED = 4.5;
  const KNOCKBACK_LIFT = 3.5;
  const DEATH_FLASH_SECONDS = 0.08;
  const DEATH_SWELL_RATE = 3;

  // --- Collision with the player (fractions of the combined sizes) ---
  const CONTACT_WIDTH_RATIO = 0.36;
  const CONTACT_HEIGHT_RATIO = 0.42;
  /** Snug body box for small ground creatures: a normal jump clears them (see isBodyTouching). */
  const SMALL_CREATURE_BODY_BOX = { enemyHalfWidthRatio: 0.35, playerHalfWidthRatio: 0.25, topRatio: 0.85 };

  const WHITE = 0xffffff;
  /** A raging boss moves and attacks this much faster, and glows this colour. */
  const RAGE_SPEED = 1.2;
  /** How a stunned boss flashes, and how long it takes to get back up afterwards. */
  const STUN_TINT = 0xfff2a0;
  const STUN_RECOVER_SECONDS = 0.5;
  const RAGE_TINT = 0xff9a8a;

  // ==========================================
  // Shared meshes
  // ==========================================
  const unitPlane = new THREE.PlaneGeometry(1, 1);
  let shadowTexture = null;

  /** Soft pixel ellipse used for every creature's ground shadow. */
  function getShadowTexture() {
    if (shadowTexture) return shadowTexture;
    const width = 16;
    const height = 6;
    const { canvas, ctx } = createPixelCanvas(width, height);
    ctx.fillStyle = '#ffffff';
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const dx = (x + 0.5 - width / 2) / (width / 2);
        const dy = (y + 0.5 - height / 2) / (height / 2);
        if (dx * dx + dy * dy <= 1) ctx.fillRect(x, y, 1, 1);
      }
    }
    shadowTexture = createPixelTexture(canvas);
    return shadowTexture;
  }

  function directionTowards(fromX, toX) {
    return toX >= fromX ? 1 : -1;
  }

  // ==========================================
  // Base class: falling, physics, getting hit, exploding
  // ==========================================
  class SkyCreature {
    /**
     * @param {object} world shared game systems (scene, sprites, particles, effects, hitStop,
     *   cameraController, projectiles, spawnEnemy)
     * @param {object} options
     * @param {string} options.kind key into world.sprites.skyCreatures
     * @param {Object<string, {normal: object, flash: object}>} [options.frames]
     *   ready-made frames to use instead of looking `kind` up (e.g. generated monsters)
     * @param {number} options.x where it lands
     * @param {{hp:number, speed:number, damage:number}} options.stats
     * @param {number} options.spriteScale on-screen size relative to the boy's pixel size
     * @param {string} options.fallFrame frame shown while falling
     * @param {{main:string, accent:string}} options.colors used for sparks and explosions
     * @param {(creature: SkyCreature) => void} options.onDefeated called the moment its health hits zero
     * @param {{y:number, velocityX:number, velocityY:number}} [options.launch]
     *   start mid-air with this motion instead of dropping from the sky
     * @param {number} [options.sizeScale] makes it bigger (bosses)
     * @param {boolean} [options.allowLedges] false: it always lands on the ground, never on a ledge
     * @param {number} [options.standOnY] lands on the surface (a ledge or the ground) at this height
     *   instead (a monster placed by hand in a campaign level)
     */
    constructor(world, { kind, frames, x, stats, spriteScale, fallFrame, colors, onDefeated, launch, sizeScale = 1, allowLedges = true, standOnY }) {
      this.world = world;
      this.scene = world.scene;
      this.particles = world.particles;
      this.effects = world.effects;
      this.hitStop = world.hitStop;
      this.cameraController = world.cameraController;
      this.onDefeated = onDefeated;
      this.colors = colors;

      /** Which creature this is (nutling, thornback, ...); also its species id in the scrapbook. */
      this.kind = kind;
      this.frames = frames || world.sprites.skyCreatures[kind];
      this.unitsPerPixel = PIXEL_SCALE * spriteScale * sizeScale;
      this.sizeScale = sizeScale;
      const firstSprite = this.frames[fallFrame].normal;
      this.width = firstSprite.width * this.unitsPerPixel;
      this.height = firstSprite.height * this.unitsPerPixel;

      this.mesh = createSpriteMesh(firstSprite, this.unitsPerPixel);
      this.displayedSprite = firstSprite;
      this.frameName = fallFrame;
      this.scene.add(this.mesh);

      this.shadow = new THREE.Mesh(unitPlane, new THREE.MeshBasicMaterial({
        map: getShadowTexture(), color: 0x000000, transparent: true, opacity: 0, depthWrite: false
      }));
      this.scene.add(this.shadow);

      this.maxHp = stats.hp;
      this.hp = stats.hp;
      this.speed = stats.speed;
      this.damage = stats.damage;
      this.hpBar = this.maxHp >= 3 ? this.createHpBar() : null;

      // It lands on whatever is under it (the ground or a ledge) and roams only that stretch,
      // so it never wanders into a pit or off a ledge
      const surface = world.terrain
        ? (standOnY !== undefined && !launch ? world.terrain.standingSurfaceAt(x, standOnY) : world.terrain.landingSurfaceAt(x, launch ? launch.y : Infinity, allowLedges))
          || world.terrain.nearestGround(x)
        : { left: LEVEL_START_X, right: LEVEL_END_X, top: GROUND_Y };
      /** Height of the ground or ledge it stands on. */
      this.floorY = surface.top;
      /** The ground or ledge it stands on (it may step off a ledge, see canDropOffLedges). */
      this.surface = surface;
      /** Set by the game for some level monsters: after a patrol, at the edge of a ledge they drop to what's below. */
      this.canDropOffLedges = false;
      /** How long it has patrolled the ledge it's on, and how long it patrols before stepping off. */
      this.ledgeSeconds = 0;
      this.ledgePatrolSeconds = randomBetween(...LEDGE_PATROL_SECONDS);
      /** Done patrolling: it may now walk right to the edge and step off. */
      this.isReadyToStepOff = false;
      this.minX = surface.left + LEVEL_MARGIN;
      this.maxX = Math.max(this.minX, surface.right - LEVEL_MARGIN);
      // Put on a moving ledge: the same spot along it, wherever the ledge has got to by now
      if (surface.move && surface.start) x = surface.left + (x - surface.start.x);
      this.x = clamp(x, this.minX, this.maxX);
      this.facing = randomDirection();
      this.scaleX = 1;
      this.scaleY = 1;
      /** Temporary sway added to the drawn position (shudders, footstep bobbing). */
      this.offsetX = 0;
      this.offsetY = 0;
      this.tint = WHITE;
      this.flashSeconds = 0;
      this.stateTimer = 0;
      this.isFlying = false;
      /** 0 = knocked back and stunned by every hit, 1 = shrugs hits off entirely. */
      this.knockbackResistance = 0;
      /** Shrinks (below 1) the box in which touching it hurts the boy. Hitting it is unaffected. */
      this.contactScale = 1;
      /** Stunned for this long (see stun), then getting back up for stunRecoverSeconds. */
      this.stunSeconds = 0;
      this.stunRecoverSeconds = 0;
      /** The player, remembered from the last update (for landing shockwaves). */
      this.target = null;
      /** True once it has exploded and left the scene. */
      this.isGone = false;

      if (launch) {
        this.y = launch.y;
        this.velocityX = launch.velocityX;
        this.velocityY = launch.velocityY;
        this.state = CreatureState.JUMP;
      } else {
        this.y = this.floorY + SPAWN_HEIGHT;
        this.velocityX = 0;
        this.velocityY = FALL_START_SPEED;
        this.state = CreatureState.FALLING;
        Sfx.skyWhistle();
      }
      this.syncMesh();
    }

    // ==========================================
    // Queries used by the game for collisions
    // ==========================================
    get isHittable() {
      return !this.isGone && this.state !== CreatureState.DEFEATED;
    }

    get canHurtPlayer() {
      return !this.isGone && this.state !== CreatureState.DEFEATED && this.state !== CreatureState.HURT && !this.isStunned;
    }

    /** Stunned (a boss caught out by its weakness, see Forest.BossWeakness), or still getting back up. */
    get isStunned() {
      return this.stunSeconds > 0 || this.stunRecoverSeconds > 0;
    }

    get isOnGround() {
      return this.y <= this.floorY;
    }

    get centerY() {
      return this.y + this.height / 2;
    }

    isTouching(player) {
      const dx = Math.abs(player.x - this.x);
      const dy = Math.abs((player.y + player.height / 2) - this.centerY);
      return dx < (player.width + this.width) * CONTACT_WIDTH_RATIO * this.contactScale
        && dy < (player.height + this.height) * CONTACT_HEIGHT_RATIO * this.contactScale;
    }

    isInsideArea({ centerX, centerY, halfWidth, halfHeight }) {
      return Math.abs(centerX - this.x) < halfWidth + this.width * 0.3
        && Math.abs(centerY - this.centerY) < halfHeight + this.height * 0.3;
    }

    // ==========================================
    // Taking damage
    // ==========================================
    takeHit(damage, attackerX) {
      if (!this.isHittable) return;
      // A stunned boss takes double damage; a boss's weakness rules (see Forest.BossWeakness) may
      // also block a hit (armour) or catch it out and stun it
      const wasStunned = this.stunSeconds > 0;
      if (this.isBoss && this.hitFilter) damage = this.hitFilter(damage, attackerX);
      if (damage <= 0) {
        this.setSquash(1.04, 0.96);
        this.particles.burst(this.x, this.centerY, 6, '#d8e4ff', 1.0, 0.25);
        Sfx.swordWood();
        return;
      }
      if (wasStunned) damage *= 2;

      this.hp -= damage;
      /** The way the last blow sent it (1 right, -1 left). */
      this.hitDirection = this.x >= attackerX ? 1 : -1;
      this.flashSeconds = HIT_FLASH_SECONDS;
      this.particles.burst(this.x, this.centerY, 10, this.colors.main, 1.4, 0.5);
      this.particles.burst(this.x, this.centerY, 6, this.colors.accent, 1.1, 0.4);

      Sfx.creatureHit();
      if (this.hp <= 0) {
        this.defeat();
        return;
      }
      // Bosses have super armour: they flinch but are never knocked back or stunned
      if (this.isBoss) {
        this.setSquash(1.08, 0.92);
        this.particles.burst(this.x, this.centerY, 5, '#ffffff', 1.0, 0.25);
        return;
      }
      this.onHurt(this.x >= attackerX ? 1 : -1);
    }

    /** Default reaction: knocked back and briefly stunned. */
    onHurt(knockbackDirection) {
      const push = 1 - this.knockbackResistance;
      this.state = CreatureState.HURT;
      this.stateTimer = HURT_SECONDS;
      this.velocityX = knockbackDirection * KNOCKBACK_SPEED * push;
      this.velocityY = KNOCKBACK_LIFT * push;
      this.facing = -knockbackDirection;
      this.tint = WHITE;
      this.setSquash(1.25, 0.75);
    }

    /** Called when the stun from a hit wears off. */
    recover() {}

    defeat() {
      this.state = CreatureState.DEFEATED;
      this.stateTimer = DEATH_FLASH_SECONDS;
      this.velocityX = 0;
      this.velocityY = 0;
      this.tint = WHITE;
      this.hitStop.trigger(0.1);
      this.cameraController.shake(0.12, 0.22);
      this.onDefeated(this);
    }

    // ==========================================
    // Per-frame update
    // ==========================================
    update(deltaSeconds, player) {
      if (this.isGone) return;
      this.target = player;

      this.stateTimer -= deltaSeconds;
      this.lastDeltaSeconds = deltaSeconds;
      this.flashSeconds = Math.max(0, this.flashSeconds - deltaSeconds);
      this.offsetX = 0;
      this.rideSurface();
      this.patrolLedge(deltaSeconds);

      if (this.isStunned && this.state !== CreatureState.DEFEATED) {
        this.updateStun(deltaSeconds);
        this.relaxSquash(deltaSeconds);
        if (!this.isGone) this.syncMesh();
        return;
      }

      switch (this.state) {
        case CreatureState.FALLING: this.updateFalling(deltaSeconds); break;
        case CreatureState.HURT: this.updateHurt(deltaSeconds); break;
        case CreatureState.DEFEATED: this.updateDefeated(deltaSeconds); break;
        default:
          this.updatePursuit(deltaSeconds, player);
          this.think(deltaSeconds, player);
      }

      this.relaxSquash(deltaSeconds);
      if (!this.isGone) this.syncMesh();
    }

    /**
     * Knocked out for `seconds` (a boss caught by its weakness): it drops to the floor, even from
     * the air, wobbling under a ring of stars, and can't hurt the boy. Then it gets back up (back to
     * the height it flew at) and carries on where it left off.
     */
    stun(seconds, tint = STUN_TINT) {
      if (this.isGone || this.state === CreatureState.DEFEATED) return;
      if (this.stunSeconds <= 0 && this.stunRecoverSeconds <= 0) {
        this.stunHomeY = this.y;
        this.stunWasFlying = this.isFlying;
      }
      this.stunSeconds = seconds;
      this.stunRecoverSeconds = 0;
      this.stunTint = tint;
      this.isFlying = false;
      this.velocityX = 0;
      this.setSquash(1.3, 0.7);
    }

    /** Cut a stun short: it starts getting back up straight away. */
    shakeOffStun() {
      if (this.stunSeconds > 0) this.stunSeconds = 0.001;
    }

    updateStun(deltaSeconds) {
      if (this.stunSeconds > 0) {
        this.stunSeconds -= deltaSeconds;
        this.applyPhysics(deltaSeconds);
        this.offsetX = Math.sin(this.stunSeconds * 18) * 0.05;
        this.tint = Math.floor(this.stunSeconds * 6) % 2 ? this.stunTint : WHITE;
        // Stars circling its head
        if (Math.random() < 0.4) {
          const angle = this.stunSeconds * 6 + Math.random();
          this.particles.burst(this.x + Math.cos(angle) * this.width * 0.4, this.y + this.height + 0.2 + Math.sin(angle) * 0.15, 1, '#ffe14d', 0.2, 0.35);
        }
        if (this.stunSeconds <= 0) {
          this.stunSeconds = 0;
          this.stunRecoverSeconds = STUN_RECOVER_SECONDS;
          this.tint = WHITE;
        }
        return;
      }
      // Getting back up: a flyer rises back to where it flew
      this.stunRecoverSeconds -= deltaSeconds;
      if (this.stunWasFlying) {
        this.y += (this.stunHomeY - this.y) * Math.min(1, 6 * deltaSeconds);
      }
      if (this.stunRecoverSeconds <= 0) {
        this.stunRecoverSeconds = 0;
        if (this.stunWasFlying) {
          this.y = this.stunHomeY;
          this.isFlying = true;
        }
        this.velocityY = 0;
      }
    }

    /** Tell the boss fight about a move (e.g. 'wallCrash', 'swoopStart'), for its weakness rules. */
    bossEvent(name) {
      if (this.onBossEvent) this.onBossEvent(name);
    }

    /** Behaviour once it has landed; each creature implements its own. */
    think() {}

    /**
     * Decide where it's heading this frame (`chaseX`): the boy, unless he's out of reach and it has
     * been standing at the edge of its ground for EDGE_WAIT_SECONDS. Then it patrols from end to end
     * for a while instead, and goes back to chasing once the time is up or he comes within reach.
     */
    updatePursuit(deltaSeconds, player) {
      // Turned back by a crate or gate: off the other way for a while, whatever the boy does
      if (this.turnBackSeconds > 0) {
        this.turnBackSeconds -= deltaSeconds;
        if (Math.abs(this.x - this.turnBackX) < 0.3) this.turnBackSeconds = 0;
        if (this.turnBackSeconds > 0) {
          this.chaseX = this.turnBackX;
          return;
        }
      }
      const hasRoom = this.maxX - this.minX > 1;
      const inReach = player.x > this.minX - REACH_MARGIN && player.x < this.maxX + REACH_MARGIN;
      if (this.patrolSeconds > 0) {
        this.patrolSeconds -= deltaSeconds;
        if (inReach && Math.abs(player.y - this.floorY) < REACH_HEIGHT) this.patrolSeconds = 0;
      }
      if (this.patrolSeconds > 0) {
        if (Math.abs(this.x - this.patrolX) < 0.3) this.patrolX = this.patrolX <= this.minX ? this.maxX : this.minX;
        this.chaseX = this.patrolX;
        return;
      }
      this.chaseX = player.x;
      const isWaitingAtEdge = !player.isDefeated && !inReach && hasRoom
        && Math.abs(this.x - clamp(player.x, this.minX, this.maxX)) < 0.25;
      this.edgeSeconds = isWaitingAtEdge ? (this.edgeSeconds || 0) + deltaSeconds : 0;
      if (this.edgeSeconds < EDGE_WAIT_SECONDS) return;
      // Give up for now: off to the far end and back
      this.edgeSeconds = 0;
      this.patrolSeconds = randomBetween(...PATROL_SECONDS);
      this.patrolX = player.x < this.minX ? this.maxX : this.minX;
      this.chaseX = this.patrolX;
    }

    /**
     * It just walked into a crate or a closed gate heading `direction` (see Puzzles.stopMonster):
     * it turns round and walks to the other end of its stretch for a while.
     */
    turnBack(direction) {
      this.turnBackX = direction > 0 ? this.minX : this.maxX;
      this.turnBackSeconds = randomBetween(...TURN_BACK_SECONDS);
      this.chaseX = this.turnBackX;
      this.edgeSeconds = 0;
    }

    /** Patrolling its stretch (having given up on reaching the boy for now, or turned back by a crate). */
    get isPatrolling() {
      return this.patrolSeconds > 0 || this.turnBackSeconds > 0;
    }

    updateFalling(deltaSeconds) {
      this.velocityY -= FALL_GRAVITY * deltaSeconds;
      this.y += this.velocityY * deltaSeconds;
      this.emitFallTrail();

      const stopHeight = this.fallStopHeight();
      if (this.y <= stopHeight) {
        this.y = stopHeight;
        this.velocityY = 0;
        this.land();
      }
    }

    /** Height at which the fall ends (flying creatures stop in mid-air). */
    fallStopHeight() {
      return this.floorY;
    }

    emitFallTrail() {
      if (Math.random() < 0.3) {
        this.particles.burst(this.x, this.y + this.height, 1, this.colors.accent, 0.3, 0.3);
      }
    }

    /** Touchdown at the end of the fall from the sky. */
    land() {
      this.setSquash(1.35, 0.65);
      this.particles.burst(this.x, this.floorY + 0.1, 8, '#8d6849', 1.2, 0.4);
      this.effects.spawnRing({
        color: '#ffeaa7', x: this.x, y: this.floorY + 0.1,
        fromScale: 0.3, toScale: this.width * 1.6, lifetime: 0.25
      });
      Sfx.creatureLand();
      this.onLanded();
    }

    /** Pick the first real state after landing. */
    onLanded() {}

    /** Called by applyPhysics when an airborne creature reaches the grass. */
    onTouchGround(impactSpeed) {
      if (impactSpeed > 3) this.setSquash(1.2, 0.8);
    }

    updateHurt(deltaSeconds) {
      this.applyPhysics(deltaSeconds);
      if (this.stateTimer <= 0) this.recover();
    }

    /** Swell slightly while flashing white, then explode. */
    updateDefeated(deltaSeconds) {
      const swell = 1 + (DEATH_FLASH_SECONDS - Math.max(0, this.stateTimer)) * DEATH_SWELL_RATE;
      this.mesh.scale.set(this.facing * swell, swell, 1);
      if (this.stateTimer <= 0) this.explode();
    }

    /** Gravity, ground contact and level edges, driven by velocityX / velocityY. */
    applyPhysics(deltaSeconds) {
      if (this.isFlying) {
        const damping = Math.pow(1 - AIR_DAMPING_PER_SECOND, deltaSeconds);
        this.velocityX *= damping;
        this.velocityY *= damping;
        this.x += this.velocityX * deltaSeconds;
        this.y = Math.max(this.floorY + 0.2, this.y + this.velocityY * deltaSeconds);
      } else {
        const wasAirborne = this.y > this.floorY;
        this.velocityY -= GRAVITY * deltaSeconds;
        this.x += this.velocityX * deltaSeconds;
        this.y += this.velocityY * deltaSeconds;

        if (this.y <= this.floorY) {
          const impactSpeed = -this.velocityY;
          this.y = this.floorY;
          this.velocityY = 0;
          this.velocityX *= GROUND_FRICTION;
          if (wasAirborne) this.onTouchGround(impactSpeed);
        }
      }
      this.keepInsideLevel();
    }

    /** Walk / fly sideways by `distance`. Returns true if it bumped into the edge of the level. */
    moveHorizontally(distance) {
      this.x += distance;
      const hitEdge = this.keepInsideLevel();
      if (hitEdge && distance !== 0 && this.dropOffLedge(Math.sign(distance))) return false;
      return hitEdge;
    }

    /**
     * Walking into the end of its ledge, a creature that may (canDropOffLedges) steps off it, falls
     * to the next ledge or the ground below and patrols that instead. Never into a pit, and never
     * when it was its patch (leashTo) rather than the ledge that stopped it. Returns true if it stepped off.
     */
    dropOffLedge(direction) {
      const { surface, world } = this;
      if (!this.isReadyToStepOff || this.isFlying || this.isConfined || !surface || surface.isGround || !world.terrain || !this.isOnGround) return false;
      const ledgeEnd = direction > 0 ? surface.right - EDGE_STEP_MARGIN : surface.left + EDGE_STEP_MARGIN;
      if (Math.abs(this.x - ledgeEnd) > 0.05) return false;
      // Just over the edge: it walks off and drops from there
      const stepX = direction > 0 ? surface.right + 0.25 : surface.left - 0.25;
      // The first still, solid surface below (a lower ledge or the ground); nothing there is a pit
      const below = world.terrain.standingSurfaceAt(stepX, surface.top - 0.15, false);
      if (!below || below === surface) return false;
      if (this.leash && Math.abs(stepX - this.leash.homeX) > this.leash.range) return false;
      this.surface = below;
      this.floorY = below.top;
      this.minX = below.left + LEVEL_MARGIN;
      this.maxX = Math.max(this.minX, below.right - LEVEL_MARGIN);
      if (this.leash) {
        this.minX = Math.max(this.minX, this.leash.homeX - this.leash.range);
        this.maxX = Math.max(this.minX, Math.min(this.maxX, this.leash.homeX + this.leash.range));
      }
      this.x = clamp(stepX, this.minX, this.maxX);
      // A fresh patrol on whatever it lands on (it may step off that one too, if it's a ledge)
      this.ledgeSeconds = 0;
      this.ledgePatrolSeconds = randomBetween(...LEDGE_PATROL_SECONDS);
      this.isReadyToStepOff = false;
      // Gravity (applyPhysics) takes it down from here
      return true;
    }

    /**
     * Carried along by the moving ledge it's on (or dropping onto): moved with it, its roaming
     * bounds and patch going along too, and kept standing on it as it rises or sinks.
     */
    rideSurface() {
      const { surface } = this;
      if (!surface || !surface.move || this.isFlying || this.isConfined || this.state === CreatureState.DEFEATED) return;
      const dx = surface.deltaX || 0;
      const standing = Math.abs(this.y - this.floorY) < 0.08;
      this.x += dx;
      if (this.leash) this.leash.homeX += dx;
      this.floorY = surface.top;
      if (standing) this.y = surface.top;
      const margin = this.isReadyToStepOff ? EDGE_STEP_MARGIN : LEVEL_MARGIN;
      this.minX = surface.left + margin;
      this.maxX = Math.max(this.minX, surface.right - margin);
      if (this.leash) {
        this.minX = Math.max(this.minX, this.leash.homeX - this.leash.range);
        this.maxX = Math.max(this.minX, Math.min(this.maxX, this.leash.homeX + this.leash.range));
      }
    }

    /**
     * Patrolling a ledge before stepping off it (see LEDGE_PATROL_SECONDS): once it has been on it
     * long enough, it's let walk right up to the edge, where dropOffLedge steps it off.
     */
    patrolLedge(deltaSeconds) {
      const { surface } = this;
      if (!this.canDropOffLedges || this.isReadyToStepOff || !surface || surface.isGround || this.isFlying || this.isConfined || !this.isOnGround) return;
      this.ledgeSeconds += deltaSeconds;
      if (this.ledgeSeconds < this.ledgePatrolSeconds) return;
      this.isReadyToStepOff = true;
      this.minX = surface.left + EDGE_STEP_MARGIN;
      this.maxX = Math.max(this.minX, surface.right - EDGE_STEP_MARGIN);
      if (this.leash) {
        this.minX = Math.max(this.minX, this.leash.homeX - this.leash.range);
        this.maxX = Math.max(this.minX, Math.min(this.maxX, this.leash.homeX + this.leash.range));
      }
    }

    /**
     * A flyer's patrol: back and forth around where it came down (see FLY_PATROL_RANGE), turning at
     * the ends and at the edges of where it may go. It looks at the boy when he's close.
     */
    patrolFlight(deltaSeconds, player) {
      if (this.flyHomeX === undefined) {
        this.flyHomeX = this.x;
        this.flyDirection = randomDirection();
        // In the air it isn't held to the ground or ledge under it (that kept flyers waiting at the
        // edge of it), just to its stretch of sky; a boss arena still keeps it on screen
        if (!this.isConfined) {
          this.minX = Math.max(LEVEL_START_X + LEVEL_MARGIN, this.flyHomeX - FLY_PATROL_RANGE - 0.5);
          this.maxX = Math.min(LEVEL_END_X - LEVEL_MARGIN, this.flyHomeX + FLY_PATROL_RANGE + 0.5);
        }
      }
      this.x += this.flyDirection * FLY_PATROL_SPEED * this.speed * deltaSeconds;
      if (this.x > this.flyHomeX + FLY_PATROL_RANGE) this.flyDirection = -1;
      else if (this.x < this.flyHomeX - FLY_PATROL_RANGE) this.flyDirection = 1;
      if (this.keepInsideLevel()) this.flyDirection = this.x <= this.minX ? 1 : -1;
      this.facing = this.isWithinAttackRange(player) && !player.isDefeated ? directionTowards(this.x, player.x) : this.flyDirection;
    }

    /**
     * How long a dive that crosses `distanceX` sideways lasts: at least `baseSeconds`, longer when
     * it would otherwise be faster than SWOOP_MAX_SPEED, and quicker for faster creatures.
     */
    /**
     * How low a dive at the boy goes: its own floor, or the floor under the boy when that's lower
     * (him down in a dip below a plateau), so the dive can't pass over his head.
     */
    diveFloorFor(player) {
      const terrain = this.world.terrain;
      if (!player || player.isDefeated || !terrain || !terrain.surfaceBelow) return this.floorY;
      const under = terrain.surfaceBelow(player.x, player.y);
      return under ? Math.min(this.floorY, under.top) : this.floorY;
    }

    swoopDuration(baseSeconds, distanceX) {
      return Math.max(baseSeconds, Math.abs(distanceX) / SWOOP_MAX_SPEED) / this.speed;
    }

    /** The boy is close enough for a flyer to attack him (droppers pass `range` for "right below"). */
    isWithinAttackRange(player, range = FLY_ATTACK_RANGE) {
      return Math.abs(player.x - this.x) < range;
    }

    keepInsideLevel() {
      const clampedX = clamp(this.x, this.minX, this.maxX);
      const hitEdge = clampedX !== this.x;
      this.x = clampedX;
      return hitEdge;
    }

    /**
     * Keep it on its own patch: no further than `range` either side of `homeX` (on top of the
     * ground or ledge it stands on), so a level's monsters guard their spot instead of following
     * the boy all the way along the level and piling up behind him.
     */
    leashTo(homeX, range) {
      this.leash = { homeX, range };
      this.minX = Math.max(this.minX, homeX - range);
      this.maxX = Math.max(this.minX, Math.min(this.maxX, homeX + range));
      this.keepInsideLevel();
    }

    /**
     * Keep its whole body inside [left, right], e.g. a boss arena that fills the screen, so it can
     * never wander out of sight.
     */
    confineTo(left, right) {
      const halfWidth = Math.min(this.width * 0.5, (right - left) / 2);
      this.isConfined = true;
      this.minX = Math.max(this.minX, left + halfWidth);
      this.maxX = Math.min(this.maxX, right - halfWidth);
      if (this.maxX < this.minX) this.minX = this.maxX = (left + right) / 2;
      this.keepInsideLevel();
    }

    // ==========================================
    // Boss rage
    // ==========================================
    /**
     * A boss's second stage: it glows red, speeds up, and (see onRage) fights dirtier.
     * Called by the game when its health drops to half.
     */
    enterRage() {
      if (this.isRaging) return;
      this.isRaging = true;
      this.speed *= RAGE_SPEED;
      this.rageTint = RAGE_TINT;
      this.onRage();
    }

    /** Each kind adds its own nastier moves here. */
    onRage() {}

    /** Lob a coloured projectile (acorns, spores, sparks) that comes down at `targetX`. */
    lobAt(targetX, { tint, trail, sprite, fromY = this.y + this.height * 0.8, seconds = 1.0 }) {
      // `sprite` names something other than a fireball to throw (e.g. 'star', see gameSprites.js)
      this.world.projectiles.launchFireball(this.x, fromY, targetX, this.floorY + 0.3, seconds, this.damage,
        { tint, trail, sprite: sprite ? this.world.sprites[sprite] : undefined, passesPlatforms: Boolean(this.isBoss) });
    }

    /** Blow up into its own pixels, one way or another (see Forest.Explosions). */
    explode() {
      const { canvas } = this.frames[this.frameName].normal;
      const { x, centerY: y, width, colors, unitsPerPixel, kind, effects, particles, cameraController } = this;
      this.remove();
      Forest.Explosions.explode({ effects, particles, cameraController, kind, canvas, unitsPerPixel, x, y, width, colors, away: this.hitDirection, isBoss: Boolean(this.isBoss) });
      this.onExploded();
    }

    /** Extra effects or offspring after exploding. */
    onExploded() {}

    /** Remove from the scene without any effects (also used on restart). */
    remove() {
      if (this.isGone) return;
      this.isGone = true;
      removeMesh(this.scene, this.mesh, { disposeGeometry: true });
      removeMesh(this.scene, this.shadow);
      if (this.hpBar) {
        removeMesh(this.scene, this.hpBar.back);
        removeMesh(this.scene, this.hpBar.fill);
      }
    }

    // ==========================================
    // Drawing helpers
    // ==========================================
    showFrame(frameName) {
      this.frameName = frameName;
    }

    setSquash(scaleX, scaleY) {
      this.scaleX = scaleX;
      this.scaleY = scaleY;
    }

    relaxSquash(deltaSeconds) {
      const blend = Math.min(1, SQUASH_RECOVERY_RATE * deltaSeconds);
      this.scaleX += (1 - this.scaleX) * blend;
      this.scaleY += (1 - this.scaleY) * blend;
    }

    createHpBar() {
      const back = new THREE.Mesh(unitPlane, new THREE.MeshBasicMaterial({ color: 0x1a0b0b, transparent: true, opacity: 0.85, depthWrite: false }));
      // Also transparent, so it's depth-sorted with (and drawn in front of) the backing
      const fill = new THREE.Mesh(unitPlane, new THREE.MeshBasicMaterial({ color: 0xff4d4d, transparent: true, depthWrite: false }));
      this.scene.add(back);
      this.scene.add(fill);
      return { back, fill };
    }

    syncMesh() {
      const frame = this.frames[this.frameName];
      const isFlashing = this.flashSeconds > 0 || this.state === CreatureState.DEFEATED;
      const sprite = isFlashing ? frame.flash : frame.normal;
      if (sprite !== this.displayedSprite) {
        setMeshSprite(this.mesh, sprite);
        this.displayedSprite = sprite;
      }

      // While defeated, updateDefeated controls the scale (swelling)
      if (this.state !== CreatureState.DEFEATED) {
        this.mesh.scale.set(this.facing * this.scaleX, this.scaleY, 1);
      }
      // A raging boss keeps a red glow whenever nothing else is tinting it
      this.mesh.material.color.setHex(this.tint === WHITE && this.rageTint ? this.rageTint : this.tint);
      const z = Number.isFinite(this.meshZ) ? this.meshZ : MESH_Z;
      this.mesh.position.set(this.x + this.offsetX, this.y + (this.height * this.scaleY) / 2 + this.offsetY, z);

      this.syncShadow();
      if (this.hpBar) this.syncHpBar();
    }

    /** The shadow grows and darkens as the creature approaches the grass; it glows red while falling. */
    syncShadow() {
      const { shadowY, isBlocked } = this.shadowPlacement();
      this.shadow.visible = shadowY !== null;
      if (shadowY === null) return;
      // A platform between a flyer and the ground shrinks its shadow, smoothly as it passes over
      const targetShrink = isBlocked ? BLOCKED_SHADOW_SCALE : 1;
      const blend = Number.isFinite(this.shadowShrink) ? 1 - Math.exp(-SHADOW_SHRINK_RATE * (this.lastDeltaSeconds || 0)) : 1;
      this.shadowShrink = Number.isFinite(this.shadowShrink) ? this.shadowShrink + (targetShrink - this.shadowShrink) * blend : targetShrink;
      const altitude = Math.max(0, this.y - shadowY);
      const closeness = clamp(1 - altitude / SPAWN_HEIGHT, 0, 1);
      const size = this.width * (0.5 + 0.7 * closeness) * this.shadowShrink;
      this.shadow.scale.set(size, size * 0.3, 1);
      this.shadow.position.set(this.x, shadowY + 0.04,Number.isFinite(this.meshZ) ? this.meshZ - (MESH_Z - SHADOW_Z) : SHADOW_Z);
      this.shadow.material.opacity = 0.18 + 0.35 * closeness;
      this.shadow.material.color.setHex(this.state === CreatureState.FALLING ? 0x9a0000 : 0x000000);
    }

    /**
     * Where the shadow lies: shadowY null for none. Walkers and fallers use their own floor (where
     * they stand or will land). A flyer's shadow stays on the ground under it (none over a pit);
     * isBlocked when a platform is in between.
     */
    shadowPlacement() {
      const { terrain } = this.world;
      if (!this.isFlying || this.state === CreatureState.FALLING || !terrain || !terrain.groundAt) {
        return { shadowY: this.floorY, isBlocked: false };
      }
      let ground = terrain.groundAt(this.x);
      // A dive can dip below the top of a raised step it is over (into the dip beside it): the
      // shadow must not sit up on that step, so use the highest ground under its body instead
      if (ground && ground.top > this.y + 0.05) ground = this.groundBeneathBody(terrain);
      if (!ground) return { shadowY: null, isBlocked: false };
      const under = terrain.surfaceBelow ? terrain.surfaceBelow(this.x, this.y) : null;
      return { shadowY: ground.top, isBlocked: !!under && !under.isGround && under.top > ground.top };
    }

    /** The highest ground segment under the creature's width whose top is not above its feet. */
    groundBeneathBody(terrain) {
      const halfWidth = this.width / 2;
      let best = null;
      for (const segment of terrain.ground || []) {
        if (this.x + halfWidth <= segment.left || this.x - halfWidth >= segment.right) continue;
        if (segment.top > this.y + 0.05) continue;
        if (!best || segment.top > best.top) best = segment;
      }
      return best;
    }

    syncHpBar() {
      const barWidth = Math.max(0.8, this.width * 0.75);
      const barY = this.y + this.height * this.scaleY + 0.22 + this.offsetY;
      const ratio = clamp(this.hp / this.maxHp, 0, 1);
      this.hpBar.back.scale.set(barWidth + 0.08, 0.16, 1);
      const barZ = Number.isFinite(this.meshZ) ? this.meshZ + (HP_BAR_Z - MESH_Z) : HP_BAR_Z;
      this.hpBar.back.position.set(this.x, barY, barZ);
      this.hpBar.fill.scale.set(Math.max(0.001, barWidth * ratio), 0.08, 1);
      this.hpBar.fill.position.set(this.x - (barWidth * (1 - ratio)) / 2, barY, barZ + 0.005);
    }
  }

  // ==========================================
  // Tier 1: Nutling
  // ==========================================
  const NUTLING_HOP_SPEED_X = 3.0;
  const NUTLING_HOP_SPEED_Y = [5.5, 7.0];
  const NUTLING_HOP_INTERVAL = 0.75;

  class Nutling extends SkyCreature {
    constructor(world, options) {
      super(world, {
        ...options,
        kind: 'nutling',
        spriteScale: 0.9,
        fallFrame: 'acorn',
        colors: { main: '#c98a3e', accent: '#7bc043' }
      });
    }

    /** Small enough to jump over. */
    isTouching(player) {
      return isBodyTouching(player, this, SMALL_CREATURE_BODY_BOX);
    }

    onLanded() {
      Sfx.acornCrack();
      this.particles.burst(this.x, this.y + 0.5, 6, '#5e3b1c', 1.0, 0.4);
      this.showFrame('hop1');
      this.state = CreatureState.HOP;
      this.stateTimer = randomBetween(0.25, 0.6);
    }

    think(deltaSeconds, player) {
      this.applyPhysics(deltaSeconds);
      if (!this.isOnGround) {
        this.showFrame('hop2');
        return;
      }

      this.showFrame('hop1');
      if (this.stateTimer <= 0) {
        // Hop at the boy (or somewhere random once he's down)
        this.facing = player.isDefeated ? randomDirection() : directionTowards(this.x, this.chaseX);
        this.velocityX = this.facing * NUTLING_HOP_SPEED_X * this.speed;
        this.velocityY = randomBetween(...NUTLING_HOP_SPEED_Y);
        this.stateTimer = (NUTLING_HOP_INTERVAL + randomBetween(-0.15, 0.2)) / this.speed;
        this.setSquash(0.8, 1.25);
      }
    }

    onTouchGround() {
      this.setSquash(1.25, 0.75);
      // Raging: spits a sharp acorn shell at the boy on most landings
      if (this.isRaging && this.target && !this.target.isDefeated && Math.random() < 0.6) {
        this.lobAt(this.target.x + randomBetween(-0.6, 0.6), { tint: 0xd9a066, trail: ['#c98a3e', '#7bc043'] });
        Sfx.acornCrack();
      }
    }

    recover() {
      this.state = CreatureState.HOP;
      this.stateTimer = 0.4;
    }
  }

  // ==========================================
  // Tier 2: Thornback
  // ==========================================
  const BEETLE_WALK_SPEED = 1.5;
  const BEETLE_CHARGE_RANGE = 6.5;
  const BEETLE_TELEGRAPH_SECONDS = 0.65;
  const BEETLE_CHARGE_SPEED = 8.5;
  const BEETLE_CHARGE_SECONDS = 1.0;
  const BEETLE_COOLDOWN_SECONDS = 1.4;
  const BEETLE_WALK_FRAME_SECONDS = 0.14;
  const BEETLE_CHARGE_FRAME_SECONDS = 0.05;
  const BEETLE_ANGRY_TINT = 0xff7070;
  const BEETLE_CHARGE_TINT = 0xffb0b0;

  class Thornback extends SkyCreature {
    constructor(world, options) {
      super(world, {
        ...options,
        kind: 'thornback',
        spriteScale: 0.85,
        fallFrame: 'walk1',
        colors: { main: '#55307a', accent: '#c7f464' }
      });
      this.cooldown = 1.0;
      this.animationTimer = 0;
    }

    /** Low enough to jump over, even mid-charge. */
    isTouching(player) {
      return isBodyTouching(player, this, SMALL_CREATURE_BODY_BOX);
    }

    onLanded() {
      this.state = CreatureState.WALK;
      this.cameraController.shake(0.05, 0.1);
    }

    think(deltaSeconds, player) {
      this.applyPhysics(deltaSeconds);
      this.cooldown -= deltaSeconds;

      switch (this.state) {
        case CreatureState.WALK: this.updateWalk(deltaSeconds, player); break;
        case CreatureState.TELEGRAPH: this.updateTelegraph(); break;
        case CreatureState.CHARGE: this.updateCharge(deltaSeconds); break;
      }
    }

    updateWalk(deltaSeconds, player) {
      const dx = player.x - this.x;
      this.facing = directionTowards(this.x, this.chaseX);
      this.moveHorizontally(this.facing * BEETLE_WALK_SPEED * this.speed * deltaSeconds);
      this.animateLegs(deltaSeconds, BEETLE_WALK_FRAME_SECONDS);

      const canCharge = this.cooldown <= 0 && this.isOnGround && !player.isDefeated && !this.isPatrolling;
      if (canCharge && Math.abs(dx) < BEETLE_CHARGE_RANGE) {
        this.state = CreatureState.TELEGRAPH;
        this.stateTimer = BEETLE_TELEGRAPH_SECONDS / Math.sqrt(this.speed);
        Sfx.beetleGrowl();
      }
    }

    /** Shudder, flash red and paw the ground before charging. */
    updateTelegraph() {
      this.offsetX = Math.sin(this.stateTimer * 70) * 0.05;
      this.tint = Math.sin(this.stateTimer * 30) > 0 ? BEETLE_ANGRY_TINT : WHITE;
      if (Math.random() < 0.3) {
        this.particles.burst(this.x - this.facing * this.width * 0.4, this.floorY + 0.05, 1, '#8d6849', 0.6, 0.3);
      }
      if (this.stateTimer <= 0) {
        this.state = CreatureState.CHARGE;
        this.stateTimer = BEETLE_CHARGE_SECONDS;
        this.tint = BEETLE_CHARGE_TINT;
        Sfx.beetleCharge();
      }
    }

    updateCharge(deltaSeconds) {
      const hitEdge = this.moveHorizontally(this.facing * BEETLE_CHARGE_SPEED * this.speed * deltaSeconds);
      this.animateLegs(deltaSeconds, BEETLE_CHARGE_FRAME_SECONDS);
      if (Math.random() < 0.5) {
        this.particles.burst(this.x - this.facing * this.width * 0.5, this.floorY + 0.05, 1, '#8d6849', 0.5, 0.3);
      }

      if (hitEdge) {
        // Bonk into the edge of the forest
        this.bossEvent('wallCrash');
        Sfx.creatureLand();
        this.cameraController.shake(0.08, 0.15);
        this.setSquash(0.7, 1.2);
      }
      if (hitEdge || this.stateTimer <= 0) this.endCharge();
    }

    endCharge() {
      // Raging: skids round and charges straight back once more
      if (this.isRaging && !this.isSecondCharge && this.target && !this.target.isDefeated) {
        this.isSecondCharge = true;
        this.facing = directionTowards(this.x, this.target.x);
        this.state = CreatureState.TELEGRAPH;
        this.stateTimer = BEETLE_TELEGRAPH_SECONDS * 0.4;
        Sfx.beetleGrowl();
        return;
      }
      this.isSecondCharge = false;
      this.state = CreatureState.WALK;
      this.cooldown = BEETLE_COOLDOWN_SECONDS * (this.isRaging ? 0.5 : 1);
      this.tint = WHITE;
    }

    animateLegs(deltaSeconds, frameSeconds) {
      this.animationTimer += deltaSeconds;
      if (this.animationTimer > frameSeconds) {
        this.animationTimer = 0;
        this.showFrame(this.frameName === 'walk1' ? 'walk2' : 'walk1');
      }
    }

    recover() {
      this.state = CreatureState.WALK;
      this.tint = WHITE;
      this.cooldown = Math.max(this.cooldown, 0.6);
    }
  }

  // ==========================================
  // Tier 3: Gloomwing
  // ==========================================
  const MOTH_HOVER_HEIGHT = 2.5;
  const MOTH_HOVER_SECONDS = [2.2, 3.4];
  const MOTH_SWOOP_SECONDS = 1.8;
  /** Before diving it stops and glows for this long, so the boy can see the dive coming. */
  const MOTH_WARNING_SECONDS = 0.8;
  /** If another moth is already diving, wait this long and check again: only one dives at a time. */
  const MOTH_DIVE_RETRY_SECONDS = 0.6;
  /** Moths that have started a dive (finished ones are filtered out by state). */
  const divingMoths = new Set();
  const MOTH_FLAP_SECONDS = 0.11;
  /** Lowest point of a dive (its feet), just above the grass. */
  const MOTH_DIVE_BOTTOM = 0.3;
  const MOTH_DIVE_TINT = 0xffc0ff;
  /** Its hurt box is this fraction of the usual size: only its body hurts, not its wingtips. */
  const MOTH_CONTACT_SCALE = 0.6;

  class Gloomwing extends SkyCreature {
    constructor(world, options) {
      super(world, {
        ...options,
        kind: 'gloomwing',
        spriteScale: 0.8,
        fallFrame: 'down',
        colors: { main: '#6a35a0', accent: '#ff9de2' }
      });
      this.contactScale = MOTH_CONTACT_SCALE;
      this.hoverY = this.floorY + MOTH_HOVER_HEIGHT + randomBetween(-0.2, 0.5);
      this.side = randomDirection();
      this.flapTimer = 0;
      this.time = Math.random() * 10;
    }

    fallStopHeight() {
      return this.hoverY;
    }

    /** No landing: it unfurls its wings and stays in the air. */
    land() {
      this.isFlying = true;
      this.state = CreatureState.HOVER;
      this.stateTimer = randomBetween(...MOTH_HOVER_SECONDS);
      this.particles.burst(this.x, this.centerY, 8, '#ffe066', 1.0, 0.5);
      Sfx.wingFlutter();
    }

    think(deltaSeconds, player) {
      this.time += deltaSeconds;
      if (this.state === CreatureState.HOVER) {
        this.updateHover(deltaSeconds, player);
      } else if (this.state === CreatureState.SWOOP) {
        this.updateSwoop();
      }
    }

    /** Patrol its stretch of sky, bobbing up and down, and dive at the boy when he comes close. */
    updateHover(deltaSeconds, player) {
      this.flapWings(deltaSeconds);

      // Warning: hold still and glow just before diving
      if (this.stateTimer <= MOTH_WARNING_SECONDS && (this.isWarning || (this.isWithinAttackRange(player) && !this.anotherMothIsDiving()))) {
        if (!this.isWarning) {
          this.isWarning = true;
          divingMoths.add(this);
          this.tint = MOTH_DIVE_TINT;
        }
        if (this.stateTimer <= 0 && !player.isDefeated) this.startSwoop(player);
        return;
      }

      // Patrols its stretch of sky (it doesn't hang beside the boy), bobbing up and down
      this.patrolFlight(deltaSeconds, player);
      const targetY = this.hoverY + Math.sin(this.time * 3) * 0.3;
      this.y += (targetY - this.y) * Math.min(1, 3 * deltaSeconds);

      // Drifting spores
      if (Math.random() < 0.06) {
        this.particles.burst(this.x, this.y, 1, '#ffe066', 0.3, 0.8);
      }

      // Its turn came while another moth was diving: wait a little and try again
      if (this.stateTimer <= 0) this.stateTimer = MOTH_WARNING_SECONDS + MOTH_DIVE_RETRY_SECONDS;
    }

    anotherMothIsDiving() {
      for (const moth of divingMoths) {
        const stillDiving = !moth.isGone
          && (moth.state === CreatureState.SWOOP || (moth.state === CreatureState.HOVER && moth.isWarning));
        if (!stillDiving) divingMoths.delete(moth);
        else if (moth !== this) return true;
      }
      return false;
    }

    /** Dive in a U-shaped arc through the boy's position and back up on the other side. */
    startSwoop(player) {
      this.bossEvent('swoopStart');
      this.state = CreatureState.SWOOP;
      this.isWarning = false;
      divingMoths.add(this);
      this.swoopDistanceX = (player.x - this.x) * 2;
      this.swoopSeconds = this.swoopDuration(MOTH_SWOOP_SECONDS, this.swoopDistanceX);
      this.stateTimer = this.swoopSeconds;
      this.swoopStartX = this.x;
      this.swoopStartY = this.y;
      this.swoopDepth = Math.max(0.5, this.y - (this.diveFloorFor(player) + MOTH_DIVE_BOTTOM));
      this.tint = MOTH_DIVE_TINT;
      this.showFrame('up');
      Sfx.swoopScreech();
    }

    updateSwoop() {
      const progress = 1 - this.stateTimer / this.swoopSeconds; // 0 -> 1
      if (progress >= 1) {
        this.finishSwoop();
        return;
      }
      this.x = this.swoopStartX + this.swoopDistanceX * progress;
      this.y = this.swoopStartY - this.swoopDepth * Math.sin(Math.PI * progress);
      this.facing = Math.sign(this.swoopDistanceX) || this.facing;
      if (this.keepInsideLevel()) this.finishSwoop();
    }

    finishSwoop() {
      this.bossEvent('swoopEnd');
      divingMoths.delete(this);
      this.state = CreatureState.HOVER;
      this.stateTimer = randomBetween(...MOTH_HOVER_SECONDS) / this.speed;
      this.side = -this.side;
      this.tint = WHITE;
      // Raging: showers the boy with spore bombs as it pulls out of each dive
      if (this.isRaging && this.target && !this.target.isDefeated) {
        [-1.6, 0, 1.6].forEach(offset => this.lobAt(this.target.x + offset, { tint: 0xff9de2, trail: ['#ff9de2', '#ffe066'], fromY: this.centerY, seconds: 0.9 }));
        Sfx.wingFlutter();
      }
    }

    flapWings(deltaSeconds) {
      this.flapTimer += deltaSeconds;
      if (this.flapTimer > MOTH_FLAP_SECONDS) {
        this.flapTimer = 0;
        this.showFrame(this.frameName === 'up' ? 'down' : 'up');
      }
    }

    recover() {
      // Also takes off again if it was knocked down before it finished falling
      this.isWarning = false;
      this.isFlying = true;
      this.state = CreatureState.HOVER;
      this.stateTimer = 1.0;
      this.tint = WHITE;
    }
  }

  // ==========================================
  // Tier 4: Thunder Jelly
  // ==========================================
  const JELLY_REST_SECONDS = 1.6;
  const JELLY_WINDUP_SECONDS = 0.3;
  const JELLY_JUMP_SPEED = 8.5;
  const JELLY_MAX_JUMP_SPEED_X = 5;
  /** The lightning hurts a boy standing on the grass this close to the landing spot. */
  const JELLY_SHOCK_RADIUS = 1.9;
  const MINI_JELLY_SCALE = 0.6;
  /**
   * King Thunder Jelly (the boss) and the halves he splits into don't sit still to be hit: they rest
   * less, and this many blows during one rest make him jump at the boy there and then (a half: every
   * blow), after a slightly longer wind-up (glowing yellow), so the boy has time to get away.
   */
  const KING_JELLY_REST_SECONDS = 1.1;
  const KING_JELLY_PATIENCE = 2;
  const KING_JELLY_PROVOKED_WINDUP_SECONDS = 0.45;
  const KING_JELLY_PROVOKED_TINT = 0xfff2a0;
  /**
   * A big jelly's lightning crackles above its bell: the boy's feet must clear 1.4x its height
   * (~1.47 units). A normal jump peaks at ~1.69, so a well-timed single jump gets over (a double jump
   * gives room to spare). Small ones are easily hoppable.
   */
  const BIG_JELLY_BODY_BOX = { enemyHalfWidthRatio: 0.35, playerHalfWidthRatio: 0.25, topRatio: 1.4 };
  /** Chance per frame of a spark flickering in the big jelly's lightning field. */
  const JELLY_FIELD_SPARK_CHANCE = 0.25;

  class ThunderJelly extends SkyCreature {
    /** @param {object} options as for SkyCreature, plus `isMini` for the halves of a split jelly (`isKingHalf`: the boss's) */
    constructor(world, options) {
      const isMini = Boolean(options.isMini);
      super(world, {
        ...options,
        kind: 'jelly',
        spriteScale: isMini ? 0.6 : 1.05,
        fallFrame: 'idle',
        colors: { main: '#35b6d6', accent: '#ffe14d' }
      });
      this.isMini = isMini;
      this.isKingHalf = Boolean(options.isKingHalf);
      this.hitsThisRest = 0;
      this.time = Math.random() * 10;
    }

    /** The boss, or one of his halves. */
    get isKing() {
      return Boolean(this.isBoss) || this.isKingHalf;
    }

    isTouching(player) {
      return isBodyTouching(player, this, this.isMini ? SMALL_CREATURE_BODY_BOX : BIG_JELLY_BODY_BOX);
    }

    /** Sparks flicker above a big jelly's bell, showing how high its lightning reaches. */
    emitFieldSparks() {
      if (this.isMini || Math.random() > JELLY_FIELD_SPARK_CHANCE) return;
      const sparkX = this.x + randomBetween(-0.35, 0.35) * this.width;
      const sparkY = this.y + this.height * randomBetween(1.0, BIG_JELLY_BODY_BOX.topRatio);
      this.particles.burst(sparkX, sparkY, 1, Math.random() < 0.5 ? '#ffe14d' : '#8ff0ff', 0.3, 0.18);
    }

    /** Smaller jellies have proportionally smaller jumps and shockwaves. */
    get sizeFactor() {
      return this.isMini ? MINI_JELLY_SCALE : 1;
    }

    onLanded() {
      this.shockwave();
      this.rest();
    }

    rest() {
      this.state = CreatureState.IDLE;
      this.hitsThisRest = 0;
      this.tint = WHITE;
      this.stateTimer = ((this.isKing ? KING_JELLY_REST_SECONDS : JELLY_REST_SECONDS) * (this.isMini ? 0.6 : 1)) / this.speed;
      this.showFrame('idle');
    }

    think(deltaSeconds, player) {
      this.time += deltaSeconds;
      this.applyPhysics(deltaSeconds);
      this.emitFieldSparks();

      switch (this.state) {
        case CreatureState.IDLE:
          // Jiggle while resting
          this.scaleY *= 1 + Math.sin(this.time * 9) * 0.01;
          if (this.stateTimer <= 0) this.windUp(JELLY_WINDUP_SECONDS);
          break;

        case CreatureState.TELEGRAPH:
          this.offsetX = Math.sin(this.stateTimer * 80) * 0.04;
          if (this.stateTimer <= 0) this.jumpAt(player);
          break;

        case CreatureState.JUMP:
          // Landing is handled in onTouchGround
          break;
      }
    }

    windUp(seconds) {
      this.state = CreatureState.TELEGRAPH;
      this.stateTimer = seconds;
      this.showFrame('squash');
      this.particles.burst(this.x, this.centerY, 4, '#ffe14d', 0.8, 0.3);
    }

    /** Hit once too often: no more resting, he's coming. */
    lashOut() {
      this.windUp(KING_JELLY_PROVOKED_WINDUP_SECONDS);
      this.tint = KING_JELLY_PROVOKED_TINT;
      this.particles.burst(this.x, this.centerY, 10, '#8ff0ff', 1.6, 0.4);
    }

    takeHit(damage, attackerX) {
      const hpBefore = this.hp;
      super.takeHit(damage, attackerX);
      // (The boss isn't knocked back by a hit, so he is still resting; a stunned one can't lash out)
      if (!this.isBoss || this.hp <= 0 || this.hp >= hpBefore || this.isStunned || this.state !== CreatureState.IDLE) return;
      if (++this.hitsThisRest >= KING_JELLY_PATIENCE) this.lashOut();
    }

    jumpAt(player) {
      this.state = CreatureState.JUMP;
      this.tint = WHITE;
      this.showFrame('idle');
      const jumpSpeed = JELLY_JUMP_SPEED * (this.isMini ? 0.75 : 1);
      const airSeconds = (2 * jumpSpeed) / GRAVITY;
      const targetX = player.isDefeated ? this.x + randomBetween(-3, 3) : this.chaseX;
      const maxSpeedX = JELLY_MAX_JUMP_SPEED_X * this.speed;
      this.velocityX = clamp((targetX - this.x) / airSeconds, -maxSpeedX, maxSpeedX);
      this.velocityY = jumpSpeed;
      this.facing = directionTowards(this.x, targetX);
      this.setSquash(0.7, 1.35);
      Sfx.jellyBoing();
    }

    onTouchGround(impactSpeed) {
      if (this.state === CreatureState.JUMP) {
        this.shockwave();
        this.rest();
      } else {
        super.onTouchGround(impactSpeed);
      }
    }

    /** Lightning crackles along the grass; it only hurts the boy if he's standing on it nearby. */
    shockwave() {
      // Raging: a wider shock, plus two sparks flung out to either side
      const radius = JELLY_SHOCK_RADIUS * this.sizeFactor * (this.isRaging ? 1.35 : 1);
      if (this.isRaging && !this.isMini) {
        [-1, 1].forEach(direction => this.lobAt(this.x + direction * 3.5, { tint: 0xfff07a, trail: ['#ffe14d', '#8ff0ff', '#ffffff'], fromY: this.y + 0.4, seconds: 0.7 }));
      }
      this.setSquash(1.4, 0.6);
      this.effects.spawnRing({ color: '#ffe14d', x: this.x, y: this.floorY + 0.15, fromScale: 0.4, toScale: radius * 2, lifetime: 0.3 });
      this.effects.spawnRing({ color: '#8ff0ff', x: this.x, y: this.floorY + 0.15, fromScale: 0.3, toScale: radius * 1.4, lifetime: 0.4 });
      for (let i = 0; i < 6; i++) {
        const sparkX = this.x + randomBetween(-radius, radius);
        this.particles.burst(sparkX, this.floorY + 0.1, 2, i % 2 ? '#ffe14d' : '#ffffff', 1.0, 0.3);
      }
      Sfx.jellyZap();
      this.cameraController.shake(0.07 * this.sizeFactor, 0.15);

      const player = this.target;
      const playerIsOnGrass = player && Math.abs(player.y - this.floorY) < 0.25;
      if (playerIsOnGrass && Math.abs(player.x - this.x) < radius) {
        player.takeDamage(this.damage, this.x, this);
      }
    }

    /** A big jelly splits into two small ones. */
    onExploded() {
      if (this.isMini) return;
      [-1, 1].forEach(direction => {
        this.world.spawnEnemy(new ThunderJelly(this.world, {
          x: this.x + direction * 0.3,
          stats: { hp: Math.max(1, Math.ceil(this.maxHp / 3)), speed: this.speed, damage: this.damage },
          onDefeated: this.onDefeated,
          isMini: true,
          isKingHalf: this.isKing,
          launch: { y: this.y + 0.3, velocityX: direction * 3, velocityY: 6 }
        }));
      });
    }

    /** A half of the king's that is about to jump, or jumping, flinches but isn't stopped. */
    onHurt(knockbackDirection) {
      if (this.isKingHalf && (this.state === CreatureState.TELEGRAPH || this.state === CreatureState.JUMP)) this.setSquash(1.15, 0.85);
      else super.onHurt(knockbackDirection);
    }

    recover() {
      if (this.isKingHalf) this.lashOut();
      else this.rest();
    }
  }

  // ==========================================
  // Tier 5: Cinder Golem
  // ==========================================
  const GOLEM_WALK_SPEED = 0.9;
  const GOLEM_STEP_SECONDS = 0.55;
  const GOLEM_THROW_INTERVAL = 2.8;
  const GOLEM_THROW_WINDUP_SECONDS = 0.6;
  const GOLEM_THROW_RECOVER_SECONDS = 0.4;
  /** Its meteor landing hurts a boy standing on the grass this close. */
  const GOLEM_LANDING_RADIUS = 3.6;
  /** Doesn't bother walking when it's already this close (inside its touch range, so it still walks into the boy). */
  const GOLEM_STOP_DISTANCE = 0.6;
  /**
   * Touch box hugging the rock body, as fractions of each one's width. Vertically the boy's feet must
   * clear the top of its head (~1.87 units): a normal jump peaks at ~1.69, so only a double jump gets over.
   */
  const GOLEM_BODY_BOX = { enemyHalfWidthRatio: 0.3, playerHalfWidthRatio: 0.25, topRatio: 1 };
  const GOLEM_ENRAGED_PACE = 1.6;
  const GOLEM_ENRAGED_TINT = 0xffb0a0;
  const GOLEM_GLOW_TINT = 0xffc080;
  const FIREBALL_FLIGHT_SECONDS = 1.05;
  const FIREBALL_SPREAD = 1.6;
  const FLAME_COLORS = ['#ff5a1f', '#ffb347', '#fff3a0'];

  class CinderGolem extends SkyCreature {
    constructor(world, options) {
      super(world, {
        ...options,
        kind: 'golem',
        spriteScale: 1.3,
        fallFrame: 'stand',
        colors: { main: '#5c3d33', accent: '#ff5a1f' }
      });
      this.knockbackResistance = 1;
      this.isEnraged = false;
      this.throwTimer = GOLEM_THROW_INTERVAL;
      this.stepTimer = 0;
      this.hasThrown = false;
    }

    /** Too tall to hop over: touching unless the boy's feet are above its head (a double jump). */
    isTouching(player) {
      return isBodyTouching(player, this, GOLEM_BODY_BOX);
    }

    /** Burns through the sky like a meteor. */
    emitFallTrail() {
      const color = FLAME_COLORS[Math.floor(Math.random() * FLAME_COLORS.length)];
      this.particles.burst(this.x + randomBetween(-0.4, 0.4), this.y + this.height * 0.4, 2, color, 0.5, 0.45);
      if (Math.random() < 0.15) {
        this.effects.spawnDisc({
          color: '#3a2620', x: this.x, y: this.y + this.height,
          fromScale: 0.4, toScale: 1.2, lifetime: 0.6, z: 0.4, riseSpeed: 1.0, opacity: 0.5
        });
      }
    }

    onLanded() {
      this.cameraController.shake(0.3, 0.5);
      this.hitStop.trigger(0.08);
      Sfx.golemLand();
      this.effects.spawnRing({ color: '#ff5a1f', x: this.x, y: this.floorY + 0.2, fromScale: 0.5, toScale: GOLEM_LANDING_RADIUS * 2, lifetime: 0.4 });
      this.effects.spawnRing({ color: '#ffb347', x: this.x, y: this.floorY + 0.2, fromScale: 0.4, toScale: GOLEM_LANDING_RADIUS * 1.4, lifetime: 0.55 });
      this.particles.burst(this.x, this.floorY + 0.2, 18, '#ff5a1f', 2.4, 0.6);
      this.particles.burst(this.x, this.floorY + 0.2, 14, '#8d6849', 2.0, 0.6);

      const player = this.target;
      const playerIsOnGrass = player && Math.abs(player.y - this.floorY) < 0.25;
      if (playerIsOnGrass && Math.abs(player.x - this.x) < GOLEM_LANDING_RADIUS) {
        player.takeDamage(this.damage, this.x, this);
      }
      this.state = CreatureState.WALK;
    }

    think(deltaSeconds, player) {
      this.applyPhysics(deltaSeconds);
      if (!this.isEnraged && this.hp <= this.maxHp / 2) this.enrage();
      const pace = this.isEnraged ? GOLEM_ENRAGED_PACE : 1;

      if (this.state === CreatureState.WALK) {
        this.updateWalk(deltaSeconds, player, pace);
      } else if (this.state === CreatureState.THROW) {
        this.updateThrow(player, pace);
      }
    }

    updateWalk(deltaSeconds, player, pace) {
      this.facing = directionTowards(this.x, this.chaseX);
      if (Math.abs(this.chaseX - this.x) > GOLEM_STOP_DISTANCE) {
        this.moveHorizontally(this.facing * GOLEM_WALK_SPEED * this.speed * pace * deltaSeconds);
      }

      // Heavy, bobbing footsteps
      this.stepTimer += deltaSeconds * pace;
      this.offsetY = Math.abs(Math.sin((this.stepTimer / GOLEM_STEP_SECONDS) * Math.PI)) * 0.06;
      if (this.stepTimer >= GOLEM_STEP_SECONDS) {
        this.stepTimer -= GOLEM_STEP_SECONDS;
        Sfx.golemStep();
        this.cameraController.shake(0.03, 0.08);
        this.particles.burst(this.x, this.floorY + 0.05, 3, '#8d6849', 0.7, 0.3);
      }

      this.throwTimer -= deltaSeconds * pace;
      if (this.throwTimer <= 0 && !player.isDefeated) {
        this.state = CreatureState.THROW;
        this.stateTimer = GOLEM_THROW_WINDUP_SECONDS / pace;
        this.hasThrown = false;
        this.offsetY = 0;
        this.showFrame('throw');
        Sfx.golemRoar();
      }
    }

    /** Raise glowing fists, hurl fireballs, then go back to stomping. */
    updateThrow(player, pace) {
      if (!this.hasThrown) {
        this.tint = Math.random() < 0.5 ? GOLEM_GLOW_TINT : WHITE;
        if (Math.random() < 0.5) {
          const fistX = this.x + randomDirection() * this.width * 0.4;
          this.particles.burst(fistX, this.y + this.height, 1, '#ffb347', 0.6, 0.4);
        }
        if (this.stateTimer <= 0) {
          this.throwFireballs(player);
          this.hasThrown = true;
          this.stateTimer = GOLEM_THROW_RECOVER_SECONDS / pace;
          this.tint = this.restingTint;
        }
      } else if (this.stateTimer <= 0) {
        this.state = CreatureState.WALK;
        this.showFrame('stand');
        this.throwTimer = GOLEM_THROW_INTERVAL;
      }
    }

    throwFireballs(player) {
      // Three at most, even raging, so there are gaps to dodge through
      const count = this.isEnraged || this.isRaging ? 3 : 1;
      const handY = this.y + this.height * 0.95;
      for (let i = 0; i < count; i++) {
        const targetX = player.x + (i - (count - 1) / 2) * FIREBALL_SPREAD;
        this.world.projectiles.launchFireball(this.x, handY, targetX, this.floorY + 0.3, FIREBALL_FLIGHT_SECONDS, this.damage,
          { passesPlatforms: Boolean(this.isBoss) });
      }
      Sfx.fireballLaunch();
    }

    get restingTint() {
      return this.isEnraged ? GOLEM_ENRAGED_TINT : WHITE;
    }

    /** As a boss, its rage stage is its blazing enraged form, throwing even more fire. */
    onRage() {
      if (!this.isEnraged) this.enrage();
    }

    /** At half health its cracks blaze and it moves and throws faster. */
    enrage() {
      this.isEnraged = true;
      this.tint = GOLEM_ENRAGED_TINT;
      Sfx.golemRoar();
      this.cameraController.shake(0.15, 0.4);
      this.particles.burst(this.x, this.centerY, 20, '#ff5a1f', 2.0, 0.7);
    }

    /** Super armour: it flinches but is never knocked back or stunned. */
    onHurt() {
      this.setSquash(1.08, 0.92);
    }

    onExploded() {
      this.cameraController.shake(0.35, 0.6);
      this.effects.spawnRing({ color: '#fff3a0', x: this.x, y: this.centerY, fromScale: 0.5, toScale: 9, lifetime: 0.6, z: 0.62 });
      this.particles.burst(this.x, this.centerY, 24, '#ffb347', 3.0, 0.9);
    }
  }

  // ==========================================
  // Fireballs
  // ==========================================
  const FIREBALL_GRAVITY = 12;
  /** A fireball aimed at a floor comes down this far above it (as the throwers aim: floorY + 0.3). */
  const FLOOR_AIM_LIFT = 0.3;
  /** Such a lower throw that would clip high ground on the way flies a higher arc: this much slower each try. */
  const FLOOR_AIM_SLOWER = 1.2;
  const FLOOR_AIM_MAX_TRIES = 4;
  /** A fireball that fell into a pit is gone this far below the grass line. */
  const FIREBALL_LOWEST = -5;
  /** Points along a lob checked against the ground. */
  const ARC_CHECK_STEPS = 16;
  const FIREBALL_HIT_RADIUS = 0.35;
  const FIREBALL_SPIN_SPEED = 10;
  const FIREBALL_Z = 0.45;

  class ProjectileSystem {
    /** @param {object} world shared game systems (scene, sprites, particles, effects) */
    constructor(world) {
      this.world = world;
      this.scene = world.scene;
      this.particles = world.particles;
      this.effects = world.effects;
      this.sprite = world.sprites.fireball;
      this.variants = world.sprites.fireballVariants || [];
      this.fireballs = [];
    }

    /** Where a fireball hits the ground (hills stop them higher up). */
    groundTopAt(x) {
      const terrain = this.world.terrain;
      return terrain ? terrain.groundTopAt(x) : GROUND_Y;
    }

    /**
     * Lob a fireball in an arc so it comes down on (toX, toY) after `flightSeconds`.
     * @param {{tint?:number, trail?:string[], randomColor?:boolean, colorIndex?:number, sprite?:object}} [style]
     *   recolour it (e.g. a cyber monster's rockets); `randomColor` picks one of the coloured fireball
     *   variants at random and `colorIndex` a given one; `sprite` throws something else entirely
     *   (music notes, web balls), bursting in its trail colours
     * @param {{seconds:number, speedFactor:number}} [style.entangle] sticky (web balls): a hit slows the boy
     *   down like this (see Player.entangle). With `damage` 0 it only slows him, without hurting.
     * @param {boolean} [style.passesPlatforms] flies up through ledges and sky islands (everything a
     *   boss throws), though coming down it lands on them like any other (see isHittingPlatform)
     */
    launchFireball(fromX, fromY, toX, toY, flightSeconds, damage, { tint, trail = FLAME_COLORS, randomColor = false, colorIndex, sprite: customSprite, entangle = null, marker = null, harmless = false, passesPlatforms = false, spin = true, exactTarget = false } = {}) {
      // Most throws aim at the thrower's own floor. Where the ground there is lower (the boy down
      // in a dip, or below a high plateau) it comes down on that lower floor instead, so it can't sail
      // over his head. `exactTarget`: aimed at a point (a web at the boy, a swatted-back fireball).
      if (!exactTarget) {
        const floor = this.world.terrain && this.world.terrain.surfaceBelow ? this.world.terrain.surfaceBelow(toX, toY) : null;
        if (floor && floor.top + FLOOR_AIM_LIFT < toY) {
          toY = floor.top + FLOOR_AIM_LIFT;
          // Coming down that far it could clip the edge of the high ground on the way: a higher,
          // slower arc then, until it clears it
          for (let tries = 0; tries < FLOOR_AIM_MAX_TRIES && this.arcIsBlocked(fromX, fromY, toX, toY, flightSeconds, passesPlatforms); tries++) {
            flightSeconds *= FLOOR_AIM_SLOWER;
          }
        }
      }
      let sprite = customSprite || this.sprite;
      let burstColors = customSprite ? [trail[0], trail[trail.length - 1]] : ['#ffb347', '#ff5a1f'];
      const pickedIndex = colorIndex !== undefined ? colorIndex : (randomColor ? Math.floor(Math.random() * this.variants.length) : -1);
      if (!customSprite && pickedIndex >= 0 && this.variants[pickedIndex]) {
        const variant = this.variants[pickedIndex];
        sprite = variant.sprite;
        trail = variant.colors;
        burstColors = [variant.colors[1], variant.colors[0]];
      }
      const mesh = createSpriteMesh(sprite, PIXEL_SCALE * 1.2);
      if (tint !== undefined) mesh.material.color.setHex(tint);
      mesh.position.set(fromX, fromY, FIREBALL_Z);
      this.scene.add(mesh);
      // A flashing mark on the ground where it will come down, so there's time to get out of the way
      let markerMesh = null;
      // (none over a pit: there's no ground there for it to lie on)
      const overGround = !this.world.terrain || Boolean(this.world.terrain.groundAt(toX));
      if (marker && overGround) {
        markerMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.09), new THREE.MeshBasicMaterial({ color: marker, transparent: true, opacity: 0.8 }));
        markerMesh.position.set(toX, this.groundTopAt(toX) + 0.045, FIREBALL_Z - 0.01);
        this.scene.add(markerMesh);
      }
      this.fireballs.push({
        mesh,
        marker: markerMesh,
        age: 0,
        x: fromX,
        y: fromY,
        fromX,
        fromY,
        velocityX: (toX - fromX) / flightSeconds,
        velocityY: (toY - fromY + 0.5 * FIREBALL_GRAVITY * flightSeconds * flightSeconds) / flightSeconds,
        damage,
        entangle,
        /** Passes through the boy (e.g. one he swatted back at the boss). */
        harmless,
        passesPlatforms,
        /** It tumbles as it flies (false: it keeps pointing the way it was drawn, e.g. an icicle). */
        spin,
        trail,
        burstColors
      });
    }

    /**
     * Whether the ground stops a fireball at (x, y). Never over a pit, so it can fall into one (onto a
     * ledge down there, or past it), nor inside walk-through ground (only its top crust is solid).
     */
    groundStops(x, y) {
      const terrain = this.world.terrain;
      if (!terrain) return y <= GROUND_Y + 0.1;
      if (terrain.groundBlocksProjectile) return terrain.groundBlocksProjectile(x, y);
      return y <= terrain.groundTopAt(x) + 0.1;
    }

    /** Whether a fireball lobbed like this would hit the ground (or a ledge) before it comes down at (toX, toY). */
    arcIsBlocked(fromX, fromY, toX, toY, flightSeconds, passesPlatforms) {
      const terrain = this.world.terrain;
      const velocityY = (toY - fromY + 0.5 * FIREBALL_GRAVITY * flightSeconds * flightSeconds) / flightSeconds;
      for (let step = 1; step < ARC_CHECK_STEPS; step++) {
        const t = (flightSeconds * step) / ARC_CHECK_STEPS;
        const x = fromX + ((toX - fromX) * step) / ARC_CHECK_STEPS;
        const y = fromY + velocityY * t - 0.5 * FIREBALL_GRAVITY * t * t;
        if (this.groundStops(x, y)) return true;
        const nearStart = Math.abs(x - fromX) < 0.4 && Math.abs(y - fromY) < 0.4;
        if (!passesPlatforms && !nearStart && terrain && terrain.blocksProjectile && terrain.blocksProjectile(x, y)) return true;
      }
      return false;
    }

    update(deltaSeconds, player) {
      for (let i = this.fireballs.length - 1; i >= 0; i--) {
        const fireball = this.fireballs[i];
        // Cleared while this loop was running (e.g. a hit that ended the fight)
        if (!fireball) continue;
        fireball.velocityY -= FIREBALL_GRAVITY * deltaSeconds;
        fireball.x += fireball.velocityX * deltaSeconds;
        fireball.y += fireball.velocityY * deltaSeconds;
        fireball.mesh.position.set(fireball.x, fireball.y, FIREBALL_Z);
        if (fireball.spin) fireball.mesh.rotation.z += FIREBALL_SPIN_SPEED * deltaSeconds;
        fireball.age += deltaSeconds;
        if (fireball.marker) fireball.marker.material.opacity = Math.floor(fireball.age * 8) % 2 ? 0.9 : 0.35;

        if (Math.random() < 0.6) {
          const color = fireball.trail[Math.floor(Math.random() * fireball.trail.length)];
          this.particles.burst(fireball.x, fireball.y, 1, color, 0.3, 0.25);
        }

        if (!fireball.harmless && this.isHittingPlayer(fireball, player)) {
          if (fireball.damage > 0) player.takeDamage(fireball.damage, fireball.x, 'Shots and bombs');
          if (fireball.entangle) player.entangle(fireball.entangle.seconds, fireball.entangle.speedFactor);
          this.burst(fireball);
          this.removeAt(i);
        } else if (this.groundStops(fireball.x, fireball.y) || fireball.y < GROUND_Y + FIREBALL_LOWEST || this.isHittingPlatform(fireball)
          || fireball.x < LEVEL_START_X - 2 || fireball.x > LEVEL_END_X + 2) {
          this.burst(fireball);
          this.removeAt(i);
        }
      }
    }

    /**
     * Ledges and sky islands stop fireballs too, but only once they've left where they were thrown
     * from, so a monster standing on a ledge can still throw. A boss's (`passesPlatforms`) go up
     * through ledges, so the boy can't hide from below on one, but anything coming down (what it
     * rains from the sky, its lobs falling) lands on the ledge: there he can take cover.
     */
    isHittingPlatform(fireball) {
      const terrain = this.world.terrain;
      if (!terrain || !terrain.blocksProjectile) return false;
      if (fireball.passesPlatforms && fireball.velocityY >= 0) return false;
      if (Math.abs(fireball.x - fireball.fromX) < 0.4 && Math.abs(fireball.y - fireball.fromY) < 0.4) return false;
      return terrain.blocksProjectile(fireball.x, fireball.y);
    }

    isHittingPlayer(fireball, player) {
      if (player.isDefeated) return false;
      return Math.abs(player.x - fireball.x) < player.width * 0.3 + FIREBALL_HIT_RADIUS
        && Math.abs(player.y + player.height / 2 - fireball.y) < player.height * 0.45 + FIREBALL_HIT_RADIUS;
    }

    /**
     * The sword slam knocks fireballs out of the air. Returns how many were destroyed; where they
     * were is left in `lastDestroyed` (for swatting them back at a boss).
     */
    destroyInArea({ centerX, centerY, halfWidth, halfHeight }) {
      let destroyed = 0;
      this.lastDestroyed = [];
      for (let i = this.fireballs.length - 1; i >= 0; i--) {
        const fireball = this.fireballs[i];
        if (fireball.harmless) continue;
        if (Math.abs(fireball.x - centerX) < halfWidth && Math.abs(fireball.y - centerY) < halfHeight) {
          this.lastDestroyed.push({ x: fireball.x, y: fireball.y });
          this.particles.burst(fireball.x, fireball.y, 8, '#ffffff', 1.4, 0.3);
          this.burst(fireball);
          this.removeAt(i);
          destroyed++;
        }
      }
      return destroyed;
    }

    burst(fireball) {
      const [discColor, sparkColor] = fireball.burstColors;
      this.effects.spawnDisc({ color: discColor, x: fireball.x, y: fireball.y, fromScale: 0.3, toScale: 1.1, lifetime: 0.18 });
      this.particles.burst(fireball.x, fireball.y, 8, sparkColor, 1.2, 0.4);
      Sfx.fireballImpact();
    }

    removeAt(index) {
      if (!this.fireballs[index]) return;
      removeMesh(this.scene, this.fireballs[index].mesh, { disposeGeometry: true });
      if (this.fireballs[index].marker) removeMesh(this.scene, this.fireballs[index].marker, { disposeGeometry: true });
      this.fireballs.splice(index, 1);
    }

    clear() {
      for (let i = this.fireballs.length - 1; i >= 0; i--) this.removeAt(i);
    }
  }

  Forest.CreatureState = CreatureState;
  /** Base class, also used by the random monsters of the Monster Forge (src/monsters). */
  Forest.SkyCreature = SkyCreature;
  Forest.ProjectileSystem = ProjectileSystem;
  /** Creature classes by kind, in the order the waves introduce them (strangeCreatures.js adds more). */
  Forest.SkyCreatures = ({
    nutling: Nutling,
    thornback: Thornback,
    gloomwing: Gloomwing,
    jelly: ThunderJelly,
    golem: CinderGolem
  });
})(window.Forest);

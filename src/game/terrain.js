/**
 * The solid parts of a level: ground segments (with pits between them) and floating platforms.
 *
 * Ground segments are solid blocks whose top is the grass line (GROUND_Y), or higher for hills and
 * cliffs: the boy can't walk into the side of one taller than his feet. Platforms are one-way:
 * you can jump up through them from below and land on top. Some platforms move back and forth
 * (ferries) or up and down (lifts), carrying whoever stands on them, and crumbling ones shake and
 * drop away soon after he lands on them, coming back a little later. Everything the boy stands on,
 * and the stretch of ground each enemy is allowed to roam, is answered from here.
 */
(function (Forest) {
  const { GROUND_Y } = Forest.Config;

  /** Tops within this distance below the feet still count as "under" them (avoids jitter). */
  const SURFACE_TOLERANCE = 0.001;
  /** Monsters only land on ledges at least this wide, and no higher than this. */
  const LANDING_MIN_WIDTH = 2.4;
  const LANDING_MAX_HEIGHT = 5;
  /** A hand-placed monster's height may be this far off the top of the surface it was put on. */
  const STANDING_TOLERANCE = 0.3;
  /** A crumbling ledge shakes this long under the boy before it falls, and is back this long after. */
  const CRUMBLE_SHAKE_SECONDS = 0.5;
  const CRUMBLE_RETURN_SECONDS = 3.2;
  /** Ground counts as a wall when its top is this much above his feet. */
  const WALL_STEP = 0.02;
  /**
   * How deep a platform is below its top, for stopping thrown things: a ledge, and a sky island on
   * top of its slab (the tapering underside is left out). A little room above the top counts too.
   */
  const LEDGE_DEPTH = 0.45;
  const ISLAND_SURFACE_DEPTH = 0.5;
  const PROJECTILE_MARGIN = 0.1;
  /** Walk-through ground stops thrown things only this far down from its top (it is open inside). */
  const WALK_THROUGH_CRUST = 0.4;
  /** How tall a body is for bumping into solid pieces from the side (the boy's height, about). */
  const BODY_HEIGHT = 1.4;

  /** Like a moving ledge's usual way there and back (in `period`), but standing `wait` seconds at each end. */
  function travelWithWaits(time, period, phase, wait) {
    const cycle = period + 2 * wait;
    const half = period / 2;
    const eased = part => 0.5 - 0.5 * Math.cos(part * Math.PI);
    let t = ((time + phase * cycle) % cycle + cycle) % cycle;
    if (t < wait) return 0;
    t -= wait;
    if (t < half) return eased(t / half);
    t -= half;
    if (t < wait) return 1;
    return 1 - eased((t - wait) / half);
  }

  /** A platform's surface, from its level data. */
  function createPlatform({ x, y, width, bouncy = false, bounce = 1, move = null, crumble = false, island = false, thickness = 0, fake = false, glitch = false, shatter = false, shade = false }) {
    return {
      left: x,
      right: x + width,
      top: y,
      isGround: false,
      isBouncy: bouncy,
      /** How high a trampoline flings the boy: 1 (the usual), 2 or 3. */
      bounceLevel: bounce,
      move,
      isCrumbly: crumble,
      /** A huge island in the sky: monsters may live on it however high it is. */
      isIsland: island,
      /** How far below the top it's solid to thrown things (see blocksProjectile). */
      depth: island ? ISLAND_SURFACE_DEPTH + thickness : LEDGE_DEPTH,
      /** Crumbling ledges: 'solid', 'shaking' (stood on) or 'fallen' (not there), for `stateSeconds`. */
      crumbleState: 'solid',
      stateSeconds: Infinity, // long settled: no fade-in at the start
      /** A fake ledge (a hallucination) is drawn but never there to stand on. */
      isFake: fake,
      isGone: fake,
      /** Its shade cools the boy down (the heat impediment; see Forest.Impediments). */
      isShade: shade,
      /** Comes and goes while its level's impediment runs (see setFlicker): 'glitch' or 'shatter'. */
      flicker: glitch ? 'glitch' : shatter ? 'shatter' : null,
      flickerPhase: ((x * 0.37) % 1 + 1) % 1,
      start: { x, y },
      width,
      /** How far it moved during the last update (to carry riders along). */
      deltaX: 0,
      deltaY: 0
    };
  }

  class Terrain {
    /**
     * @param {object} level
     * @param {Array<[number, number, number?, object?]>} level.ground [left, right, height, options] of
     *   every ground segment (height above the grass line, 0 when left out). options.walkThrough: only
     *   its top is solid (to stand on); its sides and inside let the boy and monsters through
     * @param {Array<{x:number, y:number, width:number, bouncy?:boolean, crumble?:boolean,
     *   move?:{dx?:number, dy?:number, period:number, phase?:number, rise?:number, wait?:number}}>} [level.platforms]
     *   x is the left edge, y the top. Bouncy ones launch whoever lands on them; moving ones travel
     *   (dx, dy) away from their start and back again every `period` seconds (starting `phase` of
     *   the way through), or with `rise` float up through that height and pop back down
     */
    constructor({ ground, platforms = [] }) {
      this.ground = ground
        // A piece with no width would only be an invisible wall where two pieces meet
        .filter(([left, right]) => right - left > 0.01)
        .map(([left, right, height = 0, options]) => ({
          left, right, top: GROUND_Y + height, isGround: true, walkThrough: Boolean(options && options.walkThrough),
          /** Sticky (caramel): he can't jump while standing on it. */
          isSticky: Boolean(options && options.sticky)
        }))
        .sort((a, b) => a.left - b.left);
      this.platforms = platforms.map(createPlatform);
      this.movingPlatforms = this.platforms.filter(platform => platform.move);
      this.crumblyPlatforms = this.platforms.filter(platform => platform.isCrumbly);
      this.flickerPlatforms = this.platforms.filter(platform => platform.flicker);
      /** Which flickering ledges come and go, and how fast (see setFlicker); null: they all stay. */
      this.flickering = null;
      this.surfaces = [...this.ground, ...this.platforms];
      /** Puzzle pieces that come and go or move (gates, crates): see addSolid. */
      this.solids = [];
      this.elapsed = 0;
      /** Called with a crumbling ledge as it gives way (for its sound and dust). */
      this.onCrumble = null;
    }

    /**
     * Add a still ledge after the level was built (e.g. footholds over a boss too big to jump).
     * @param {{x:number, y:number, width:number}} platform
     * @returns {object} its surface
     */
    addPlatform(platform) {
      const surface = createPlatform(platform);
      this.platforms.push(surface);
      this.surfaces.push(surface);
      return surface;
    }

    /**
     * Add a solid box that something else moves or removes (a gate's bars, a crate): it's a wall
     * to whatever bumps into its side, stops thrown things, and (when `standable`) can be stood on.
     * Change its left/right/bottom/top or isGone as it moves; with `carries`, whoever stands on it
     * moves along by its deltaX.
     * @param {{left:number, right:number, bottom:number, top:number, standable?:boolean, carries?:boolean}} solid
     * @returns {object} the same box
     */
    addSolid(solid) {
      Object.assign(solid, { isGround: false, isGone: Boolean(solid.isGone), deltaX: solid.deltaX || 0 });
      this.solids.push(solid);
      return solid;
    }

    /** The solid box (see addSolid) with (x, y) inside it, if any. */
    solidAt(x, y) {
      return this.solids.find(solid => !solid.isGone && x > solid.left && x < solid.right && y > solid.bottom && y < solid.top) || null;
    }

    /**
     * Move the ferries and lifts along their paths, and crumble the ledges the boy stands on.
     * @param {number} deltaSeconds
     * @param {object} [player] whoever might be standing on a crumbling ledge
     */
    update(deltaSeconds, player = null) {
      this.elapsed += deltaSeconds;
      this.updateCrumbling(deltaSeconds, player);
      this.updateFlicker(deltaSeconds);
      this.movingPlatforms.forEach(platform => {
        const { dx = 0, dy = 0, period, phase = 0, rise, wait = 0 } = platform.move;
        if (rise) {
          // Floats steadily up through `rise` around its spot, then pops back to the bottom.
          // The drop isn't carried over to a rider (see justWrapped): he drops and lands on it again.
          const cycle = ((this.elapsed / period + phase) % 1 + 1) % 1;
          const top = platform.start.y - rise / 2 + rise * cycle;
          platform.deltaX = 0;
          platform.justWrapped = top < platform.top;
          platform.deltaY = platform.justWrapped ? 0 : top - platform.top;
          platform.top = top;
          return;
        }
        // 0 at the start of the path, 1 at the far end, easing in and out at both ends
        const travel = wait > 0
          ? travelWithWaits(this.elapsed, period, phase, wait)
          : 0.5 - 0.5 * Math.cos((this.elapsed / period + phase) * Math.PI * 2);
        const left = platform.start.x + dx * travel;
        const top = platform.start.y + dy * travel;
        platform.deltaX = left - platform.left;
        platform.deltaY = top - platform.top;
        platform.left = left;
        platform.right = left + platform.width;
        platform.top = top;
      });
    }

    updateCrumbling(deltaSeconds, player) {
      const standingOn = player && player.isGrounded && !player.isDefeated ? player.groundSurface : null;
      this.crumblyPlatforms.forEach(platform => {
        platform.stateSeconds += deltaSeconds;
        if (platform.crumbleState === 'solid') {
          if (standingOn === platform) this.setCrumbleState(platform, 'shaking');
        } else if (platform.crumbleState === 'shaking') {
          if (platform.stateSeconds >= CRUMBLE_SHAKE_SECONDS) this.setCrumbleState(platform, 'fallen');
        } else if (platform.stateSeconds >= CRUMBLE_RETURN_SECONDS) {
          this.setCrumbleState(platform, 'solid');
        }
      });
    }

    /**
     * Make the ledges ticked 'glitch' (they blink in and out, each in its own time) or 'shatter'
     * (they all break and grow back together, on the beat) come and go every `period` seconds; null
     * stops them (they stay solid).
     */
    setFlicker(kind, period = 3) {
      this.flickering = kind ? { kind, period: Math.max(0.5, period) } : null;
      if (kind) return;
      this.flickerPlatforms.forEach(platform => {
        platform.crumbleState = 'solid';
        platform.isGone = false;
      });
    }

    updateFlicker(deltaSeconds) {
      this.flickerPlatforms.forEach(platform => { platform.stateSeconds += deltaSeconds; });
      const flickering = this.flickering;
      if (!flickering) return;
      this.flickerPlatforms.forEach(platform => {
        if (platform.flicker !== flickering.kind) return;
        const phase = flickering.kind === 'shatter' ? 0 : platform.flickerPhase;
        const cycle = ((this.elapsed / flickering.period + phase) % 1 + 1) % 1;
        const gone = flickering.kind === 'glitch' ? 'blink' : 'fallen';
        const state = cycle < 0.6 ? 'solid' : cycle < 0.78 ? 'shaking' : gone;
        if (state === platform.crumbleState) return;
        platform.crumbleState = state;
        platform.stateSeconds = 0;
        platform.isGone = state === gone;
        if (state === 'fallen' && this.onCrumble) this.onCrumble(platform);
      });
    }

    setCrumbleState(platform, state) {
      platform.crumbleState = state;
      platform.stateSeconds = 0;
      platform.isGone = state === 'fallen';
      if (platform.isGone && this.onCrumble) this.onCrumble(platform);
    }

    /**
     * Stop something moving sideways from fromX to toX (feet at y, x ± halfWidth wide) at the side
     * of any ground taller than its feet: hills and cliff faces are walls (not walk-through ground).
     * Solid pieces (gates, crates) in the way of its body (`height` tall) stop it too.
     * @param {object} [ignore] a solid box that doesn't count (the one moving)
     * @returns {number} where it ends up
     */
    blockSideways(fromX, toX, y, halfWidth, height = BODY_HEIGHT, ignore = null) {
      let x = toX;
      for (const solid of this.solids) {
        if (solid === ignore || solid.isGone || solid.top <= y + WALL_STEP || solid.bottom >= y + height) continue;
        if (x > fromX && fromX + halfWidth <= solid.left + WALL_STEP && x + halfWidth > solid.left) {
          x = solid.left - halfWidth;
        } else if (x < fromX && fromX - halfWidth >= solid.right - WALL_STEP && x - halfWidth < solid.right) {
          x = solid.right + halfWidth;
        }
      }
      for (const segment of this.ground) {
        if (segment.walkThrough || segment.top <= y + WALL_STEP) continue;
        if (x > fromX && fromX + halfWidth <= segment.left + WALL_STEP && x + halfWidth > segment.left) {
          x = segment.left - halfWidth;
        } else if (x < fromX && fromX - halfWidth >= segment.right - WALL_STEP && x - halfWidth < segment.right) {
          x = segment.right + halfWidth;
        }
      }
      return x;
    }

    /**
     * Whether a thrown thing (a fireball, a web ball) at (x, y) has hit a ledge or a sky island.
     * The ground itself is checked with groundTopAt.
     */
    blocksProjectile(x, y) {
      if (this.solidAt(x, y)) return true;
      return this.platforms.some(platform => !platform.isGone
        && x > platform.left && x < platform.right
        && y <= platform.top + PROJECTILE_MARGIN && y >= platform.top - platform.depth);
    }

    /**
     * Whether the ground stops a thrown thing at (x, y): it hit the top or went into the earth.
     * Walk-through ground is only solid in a thin crust at its top. Over a pit: never.
     */
    groundBlocksProjectile(x, y) {
      return this.ground.some(segment => x >= segment.left && x <= segment.right && y <= segment.top + PROJECTILE_MARGIN
        && (!segment.walkThrough || y >= segment.top - WALK_THROUGH_CRUST));
    }

    /** Height of the ground at x (the grass line over a pit). */
    groundTopAt(x) {
      const segment = this.groundAt(x);
      return segment ? segment.top : GROUND_Y;
    }

    /**
     * The highest surface under something at (x, fromY) whose feet span x ± halfWidth.
     * @returns {{top:number, isGround:boolean, left:number, right:number}|null} null over a pit
     */
    surfaceBelow(x, fromY, halfWidth = 0) {
      let best = null;
      for (const surface of this.surfaces) {
        if (surface.isGone) continue;
        if (x + halfWidth <= surface.left || x - halfWidth >= surface.right) continue;
        if (surface.top > fromY + SURFACE_TOLERANCE) continue;
        if (!best || surface.top > best.top) best = surface;
      }
      for (const solid of this.solids) {
        if (solid.isGone || !solid.standable) continue;
        if (x + halfWidth <= solid.left || x - halfWidth >= solid.right) continue;
        if (solid.top > fromY + SURFACE_TOLERANCE) continue;
        if (!best || solid.top > best.top) best = solid;
      }
      return best;
    }

    /**
     * Where something dropping down at x (from below fromY) comes to rest: the highest ground or
     * still, roomy ledge under it, up to LANDING_MAX_HEIGHT (narrow sky-route ledges are left alone).
     * @param {boolean} [allowLedges] false: only the ground counts
     * @returns {object|null} null over a pit
     */
    landingSurfaceAt(x, fromY = Infinity, allowLedges = true) {
      let best = null;
      for (const surface of this.surfaces) {
        if (x < surface.left || x > surface.right || surface.top > fromY) continue;
        const isRoomyLedge = !surface.isGround && !surface.move && !surface.isBouncy && !surface.isCrumbly
          && surface.width >= LANDING_MIN_WIDTH && surface.top <= LANDING_MAX_HEIGHT;
        if (!surface.isGround && !(allowLedges && (isRoomyLedge || surface.isIsland))) continue;
        if (!best || surface.top > best.top) best = surface;
      }
      return best;
    }

    /**
     * Where a monster placed by hand (a campaign level, see editor.html) stands: the highest solid
     * surface at x whose top is at or a little below `top` (the ground counts as one too). A moving
     * ledge counts where the level puts it (its starting spot), and carries the monster along
     * (`allowMoving` false leaves those out). Bouncy and crumbling ledges never carry one. Null over a pit.
     */
    standingSurfaceAt(x, top, allowMoving = true) {
      let best = null;
      let bestTop = -Infinity;
      for (const surface of this.surfaces) {
        if (surface.isBouncy || surface.isCrumbly || (surface.move && !allowMoving)) continue;
        const left = surface.move ? surface.start.x : surface.left;
        const surfaceTop = surface.move ? surface.start.y : surface.top;
        if (x < left || x > left + (surface.right - surface.left) || surfaceTop > top + STANDING_TOLERANCE) continue;
        if (surfaceTop > bestTop) {
          best = surface;
          bestTop = surfaceTop;
        }
      }
      return best;
    }

    /** The top of the ground or ledge under (x, fromY), crates and gates left out; null over a pit. */
    fixedTopBelow(x, fromY) {
      const tops = this.surfaces.filter(surface => !surface.isGone && x > surface.left && x < surface.right
        && surface.top <= fromY + SURFACE_TOLERANCE).map(surface => surface.top);
      return tops.length ? Math.max(...tops) : null;
    }

    /** Height of the surface under (x, fromY), or -Infinity over a pit. */
    floorBelow(x, fromY, halfWidth = 0) {
      const surface = this.surfaceBelow(x, fromY, halfWidth);
      return surface ? surface.top : -Infinity;
    }

    /** The height y at x, or the top of the ground if that is inside the earth (walk-through ground is open inside, unless there's no floor in it). */
    liftOutOfGround(x, y) {
      const solidTops = this.ground.filter(segment => !segment.walkThrough && x >= segment.left && x <= segment.right).map(segment => segment.top);
      const height = Math.max(y, ...solidTops);
      return this.surfaceBelow(x, height) ? height : Math.max(height, this.groundTopAt(x));
    }

    /** The ground segment containing x, if any (the taller one where two meet). */
    groundAt(x) {
      let best = null;
      for (const segment of this.ground) {
        if (x >= segment.left && x <= segment.right && (!best || segment.top > best.top)) best = segment;
      }
      return best;
    }

    /** The ground segment containing x, or the closest one when x is over a pit. */
    nearestGround(x) {
      let best = this.ground[0];
      let bestDistance = Infinity;
      for (const segment of this.ground) {
        const distance = x < segment.left ? segment.left - x : (x > segment.right ? x - segment.right : 0);
        if (distance < bestDistance) {
          best = segment;
          bestDistance = distance;
        }
      }
      return best;
    }

    /** The first spot at least `margin` onto solid ground at or after x (for respawning). */
    safeGroundFrom(x, margin = 1) {
      for (const segment of this.ground) {
        if (segment.right - margin < x) continue;
        if (segment.right - segment.left < margin * 2) continue;
        return Math.max(x, segment.left + margin);
      }
      return x;
    }

    /** Where a ground creature near x may roam: the ends of its ground segment. */
    walkableRange(x) {
      const segment = this.nearestGround(x);
      return { minX: segment.left, maxX: segment.right };
    }
  }

  Forest.Terrain = Terrain;
})(window.Forest);

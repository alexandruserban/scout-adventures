/**
 * A level's puzzle pieces (set up in the level editor): switches, the gates they open, and crates.
 *
 * - Switches come in four colours. A lever is thrown with the sword (hit it again to throw it
 *   back); a floor button is down while the boy or a crate stands on it. With a `timer`, a lever
 *   springs back that many seconds after it's thrown, and a button stays down that long after
 *   it's let go of, ticking as it goes.
 * - A gate (`doors`) opens while every switch linked to it is on, its bars going up into its
 *   beam, and closes again when one goes off (never onto anyone standing under it). A gate with
 *   a `switches` list (switch `id`s) is linked to exactly those switches, so one switch can work
 *   several gates and one gate can need several switches; a gate without one is linked to every
 *   switch of its colour that no other gate lists by id (Levels.switchOpensDoor).
 *   An inverted gate (`invert`) works the other way round: it stays open until its switches are
 *   all on, then shuts (one lever can open one gate and shut another).
 *   With `anySwitch`, one of its switches is enough (a lever on each side of it, say), instead of all.
 *   A gate with a `closedBy` list (switch `id`s) is opened by some switches and closed by others: it
 *   opens the moment its own switches are all on (`anySwitch`: one of them) and stays open, whatever they do next, until any of
 *   the closing ones is thrown or pressed; then it stays shut until it's opened again. Its levers
 *   spring back as the other side is used, so one throw always does it. `invert`: it starts open.
 * - Crates (`blocks`) are pushed along by walking into them. They can be stood on, hold buttons
 *   down, stop thrown things and fall off edges. One lost down a pit, or smashed with the sword
 *   (a way out when one gets stuck), comes back where it started.
 *
 * Gates and crates are solid boxes in the terrain (see Terrain.addSolid), so the boy, crates and
 * thrown things bump into them like walls, and monsters are kept on their own side (stopMonster). Whatever is solved stays solved when the boy falls
 * down a pit and climbs back out.
 *
 *   const puzzles = new Forest.Puzzles({ scene, particles, terrain, world, depthShiftAt }, level);
 *   puzzles.update(deltaSeconds, player, enemies);   // every frame, after the boy has moved
 *   puzzles.stopMonster(enemy, xBeforeItMoved);      // after each monster has moved
 *   puzzles.hitInArea(hitArea);             // the sword
 *   puzzles.dispose();
 */
(function (Forest) {
  const { PIXEL_SCALE, GROUND_Y } = Forest.Config;
  const { createSprite, createSpriteMesh, setMeshSprite, removeMesh } = Forest.Graphics;
  const Art = Forest.PuzzleArt;
  const Sfx = Forest.SoundEffects;

  /** In front of the ledges, behind the monsters and the boy. */
  const SWITCH_Z = 0.13;
  /** Levers are drawn this much bigger than the game's pixels, to be easy to spot. */
  const SWITCH_SCALE = 1.5;
  /**
   * Floor buttons are at the game's own pixel size (smaller than a crate) and set into the ground:
   * drawn just behind the ground, like pop-up spikes, so only the cap shows above the grass, with a
   * dark slot in the grass around it.
   */
  const BUTTON_SCALE = 1;
  const BUTTON_Z = 0.09;
  const BUTTON_SLOT_Z = 0.115;
  const BUTTON_SLOT_COLOR = '#14110f';
  const DOOR_Z = 0.14;
  /** Crates are in the boy's own plane (his is 0.3), just behind him, wherever they are: never set back with the surface under them. */
  const BLOCK_Z = 0.29;

  /** A crate is this wide and tall (world units). */
  const BLOCK_SIZE = Art.BLOCK_PIXELS * PIXEL_SCALE;
  const BLOCK_HALF = BLOCK_SIZE / 2;
  /** How fast the boy pushes a crate (slower than he walks). */
  const PUSH_SPEED = 2.4;
  /** He's pushing when his front is this close to the crate's side. */
  const PUSH_REACH = 0.04;
  /** The boy this far into a crate's side (more than a touch) is moved out of it. */
  const CRATE_OVERLAP = 0.04;
  /** He keeps his hands on the crate this long after the last push (so the pose doesn't flicker). */
  const PUSH_POSE_SECONDS = 0.15;
  const BLOCK_GRAVITY = 25;
  const BLOCK_MAX_FALL_SPEED = 16;
  /** A crate that drops this far below the grass line is lost down a pit and comes back. */
  const BLOCK_LOST_Y = GROUND_Y - 4;
  /**
   * A ferry or lift takes a crate that is nearly on it: overlapping it by a quarter of its width or
   * more, with the deck a little above the crate's bottom or a little below it.
   */
  const CATCH_REACH = BLOCK_HALF * 0.5;
  const CATCH_ABOVE = 0.45;
  const CATCH_BELOW = 0.35;
  /** How far inside the deck's ends a caught crate's middle is set. */
  const CATCH_INSET = BLOCK_HALF * 0.6;
  /** A smashed or lost crate is back at its start this long after (once the spot is clear). */
  const RETURN_SECONDS = 0.5;
  /** The splinters a smashed crate breaks into, by what it's made of. */
  /** Seconds between the scraping sounds of a crate being pushed. */
  const PUSH_SOUND_SECONDS = 0.22;

  /** How tall a gate is unless the level says (taller than the boy reaches with a double jump off a crate). */
  const DEFAULT_DOOR_HEIGHT = 5;
  const DOOR_HALF = (Art.BARS_WIDTH * PIXEL_SCALE) / 2;
  const BEAM_HALF = (Art.BEAM_SIZE.width * PIXEL_SCALE) / 2;
  const BEAM_HEIGHT = Art.BEAM_SIZE.height * PIXEL_SCALE;
  const BEAM_ROOTS_HEIGHT = Art.BEAM_ROOTS * PIXEL_SCALE;
  /** How fast a gate's bars go up, and come down (units a second): quick, so it can't be dashed under. */
  const DOOR_OPEN_SPEED = 7;
  const DOOR_CLOSE_SPEED = 11;

  /** Closing bars this close above a crate shove it out from under them, this fast (units a second). */
  const SHOVE_REACH = 0.3;
  const SHOVE_SPEED = 6;
  /** The boy (and a crate) can press a button this far from its middle. */
  const BUTTON_REACH = 0.45;
  /** Counts as standing on the button's surface within this height. */
  const STAND_TOLERANCE = 0.12;
  /** A sword hit throws a lever at most this often. */
  const LEVER_COOLDOWN = 0.35;
  const LEVER_HALF = (Art.LEVER_SIZE.width * PIXEL_SCALE * SWITCH_SCALE) / 2;
  const LEVER_HEIGHT = Art.LEVER_SIZE.height * PIXEL_SCALE * SWITCH_SCALE;

  /** How much of a monster's picture width counts as its body, each side, against gates and crates. */
  const MONSTER_HALF_SHARE = 0.3;
  /** A wall's top this little above the feet doesn't stop them. */
  const WALL_STEP = 0.02;
  /** The boy's half-width at his feet (as the game's walls see him). */
  const PLAYER_HALF = 0.22;
  /** A crate popping back in on the boy puts him this far clear of its side. */
  const SHOVE_GAP = 0.03;

  /** Where a piece stands: the height fromLayout worked out, else its own y, else the ground. */
  function standTop(piece, terrain) {
    if (Number.isFinite(piece.height)) return GROUND_Y + piece.height;
    if (Number.isFinite(piece.y)) return GROUND_Y + piece.y;
    return terrain ? terrain.groundTopAt(piece.x) : GROUND_Y;
  }

  /** Sprites painted once and shared (levers and buttons by colour and state, crates by world). */
  const spriteCache = new Map();
  function cachedSprite(key, paint) {
    if (!spriteCache.has(key)) spriteCache.set(key, createSprite(paint()));
    return spriteCache.get(key);
  }

  class Puzzles {
    /**
     * @param {object} context
     * @param {THREE.Scene} context.scene
     * @param {object} context.particles
     * @param {object} context.terrain the level's terrain (gates and crates become solid in it)
     * @param {string} context.world the level's world id (how crates and beams look)
     * @param {function(number, number): number} [context.depthShiftAt] how far back the surface at
     *   (x, top) was built (the treetops' canopies)
     * @param {{switches?:Array, doors?:Array, blocks?:Array}} level
     */
    constructor(context, { switches = [], doors = [], blocks = [] } = {}) {
      this.context = context;
      this.scene = context.scene;
      this.terrain = context.terrain;
      this.world = context.world;
      this.depthShiftAt = context.depthShiftAt || (() => 0);
      this.switches = switches.map(spot => this.buildSwitch(spot));
      this.doors = doors.map(spot => this.buildDoor(spot));
      this.blocks = blocks.map(spot => this.buildBlock(spot));
      this.pushSoundSeconds = 0;
    }

    // ==========================================
    // Building the pieces
    // ==========================================
    buildSwitch(spot) {
      const kind = spot.kind === 'button' ? 'button' : 'lever';
      const color = Art.COLORS[spot.color] ? spot.color : 'red';
      const y = standTop(spot, this.terrain);
      const entry = {
        kind, color, x: spot.x, y, id: spot.id,
        timer: Math.max(0, Number(spot.timer) || 0),
        isOn: false, timeLeft: 0, cooldown: 0, lastTick: 0
      };
      const sprite = this.switchSprite(entry);
      // A lever has its own place in the level's stack (see Levels.stackDepths); a button goes with what it's set into
      const depthShift = Number.isFinite(spot.stackShift) ? spot.stackShift : this.depthShiftAt(spot.x, y);
      if (kind === 'button') {
        // Its housing goes under the grass line, so the cap comes up out of the ground
        const scale = PIXEL_SCALE * BUTTON_SCALE;
        entry.mesh = createSpriteMesh(sprite, scale);
        entry.mesh.position.set(spot.x, y - Art.BUTTON_BURIED * scale + (sprite.height * scale) / 2, BUTTON_Z + depthShift);
        entry.slot = new THREE.Mesh(
          new THREE.PlaneGeometry(Art.BUTTON_SIZE.width * scale + 0.06, 0.06),
          new THREE.MeshBasicMaterial({ color: BUTTON_SLOT_COLOR, transparent: true, opacity: 0.7 })
        );
        entry.slot.position.set(spot.x, y - 0.03, BUTTON_SLOT_Z + depthShift);
        this.scene.add(entry.slot);
      } else {
        entry.mesh = createSpriteMesh(sprite, PIXEL_SCALE * SWITCH_SCALE);
        entry.mesh.position.set(spot.x, y + (sprite.height * PIXEL_SCALE * SWITCH_SCALE) / 2, SWITCH_Z + depthShift);
      }
      this.scene.add(entry.mesh);
      return entry;
    }

    switchSprite({ kind, color, isOn }) {
      return kind === 'button'
        ? cachedSprite(`button:${this.world}:${color}:${isOn}`, () => Art.paintButton(color, isOn, this.world))
        : cachedSprite(`lever:${this.world}:${color}:${isOn}`, () => Art.paintLever(color, isOn, this.world));
    }

    buildDoor(spot) {
      const color = Art.COLORS[spot.color] ? spot.color : 'red';
      const floor = standTop(spot, this.terrain);
      const height = Math.max(BEAM_HEIGHT + 0.5, Number(spot.doorHeight) || DEFAULT_DOOR_HEIGHT);
      const top = floor + height;
      const beamBottom = top - BEAM_HEIGHT;
      const barsHeight = beamBottom - floor;
      const z = DOOR_Z + (Number.isFinite(spot.stackShift) ? spot.stackShift : this.depthShiftAt(spot.x, floor));
      const barsPixels = Math.max(1, Math.round(barsHeight / PIXEL_SCALE));
      const barsCanvas = Art.paintBars(barsPixels, barsPixels, color, this.world);
      const barsSprite = createSprite(barsCanvas);
      const bars = createSpriteMesh(barsSprite, PIXEL_SCALE);
      bars.position.set(spot.x, beamBottom - (barsPixels * PIXEL_SCALE) / 2, z);
      this.scene.add(bars);
      // An inverted gate (`invert`) is the other way round: open while its switches are off, shut once they're
      // all on (with `closedBy`, it only starts open)
      const invert = Boolean(spot.invert);
      const closeSpeed = Math.max(0.5, Math.min(40, Number(spot.closeSpeed) || DOOR_CLOSE_SPEED));
      const beam = createSpriteMesh(this.beamSprite(color, invert), PIXEL_SCALE);
      // Its picture is the slab with the machinery hanging under it (in front of the bars' tops)
      beam.position.set(spot.x, top - (BEAM_HEIGHT + BEAM_ROOTS_HEIGHT) / 2, z + 0.001);
      this.scene.add(beam);
      const door = {
        color, x: spot.x, floor, top,
        /** Its colour and switch list, as Levels.switchOpensDoor reads them. */
        link: {
          color, switches: Array.isArray(spot.switches) ? spot.switches : null,
          closedBy: Array.isArray(spot.closedBy) && spot.closedBy.length ? spot.closedBy : null
        },
        beamBottom, barsHeight, barsPixels,
        invert,
        /** One of its switches is enough (else it takes all of them). */
        anySwitch: Boolean(spot.anySwitch),
        /** How much of the bars is down (0 open, barsHeight closed). An inverted gate starts open. */
        shown: invert ? 0 : barsHeight,
        shownPixels: barsPixels,
        isOpen: invert, closeSpeed, wasEverOpened: invert,
        bars, barsSprite, beam
      };
      // The beam can be stood on; the bars are a wall while they're down
      door.beamSolid = this.terrain.addSolid({ left: spot.x - BEAM_HALF, right: spot.x + BEAM_HALF, bottom: beamBottom, top, standable: true });
      door.barsSolid = this.terrain.addSolid({ left: spot.x - DOOR_HALF, right: spot.x + DOOR_HALF, bottom: floor, top: beamBottom });
      return door;
    }

    beamSprite(color, isOpen) {
      return cachedSprite(`beam:${this.world}:${color}:${isOpen}`, () => Art.paintBeam(color, this.world, isOpen));
    }

    buildBlock(spot) {
      const y = standTop(spot, this.terrain);
      const mesh = createSpriteMesh(cachedSprite(`block:${this.world}`, () => Art.paintBlock(this.world)), PIXEL_SCALE);
      this.scene.add(mesh);
      const block = {
        x: spot.x, y, startX: spot.x, startY: y, z: Number.isFinite(spot.depth) ? spot.depth : BLOCK_Z,
        velocityY: 0, isGrounded: true, support: null, mesh,
        solid: this.terrain.addSolid({ left: 0, right: 0, bottom: 0, top: 0, standable: true, carries: true, isCrate: true })
      };
      this.syncBlock(block, 0);
      return block;
    }

    // ==========================================
    // Every frame
    // ==========================================
    update(deltaSeconds, player, enemies = []) {
      this.pushBlocks(deltaSeconds, player, enemies);
      this.blocks.forEach(block => this.updateBlock(block, deltaSeconds, player));
      this.keepClearOfCrates(player);
      this.switches.forEach(entry => this.updateSwitch(entry, deltaSeconds, player));
      this.doors.forEach(door => this.updateDoor(door, deltaSeconds, player, enemies));
      this.switches.forEach(entry => { entry.wasJustUsed = false; });
    }

    /** The crates in play, as solid boxes ({left, right, bottom, top}): they hold pop-up spikes down. */
    crateBoxes() {
      return this.blocks.filter(block => !block.isAway).map(block => block.solid);
    }

    /** Every solid piece a monster can't walk or fly through: gates (bars and beam) and crates. */
    walls() {
      const walls = [];
      this.doors.forEach(door => walls.push(door.beamSolid, door.barsSolid));
      this.blocks.forEach(block => walls.push(block.solid));
      return walls.filter(wall => !wall.isGone);
    }

    /**
     * A monster that just moved from fromX into a closed gate or a crate stops at its side and
     * turns round (its patrol heads back the other way). Flyers above a gate pass over it.
     */
    stopMonster(enemy, fromX) {
      if (!enemy || enemy.isGone || !Number.isFinite(enemy.x)) return;
      const toX = enemy.x;
      const halfWidth = (enemy.width || 1) * MONSTER_HALF_SHARE;
      const height = enemy.height || 1;
      const feet = enemy.y;
      let x = toX;
      this.walls().forEach(wall => {
        if (wall.top <= feet + WALL_STEP || wall.bottom >= feet + height) return;
        if (x > fromX && fromX + halfWidth <= wall.left + WALL_STEP && x + halfWidth > wall.left) x = wall.left - halfWidth;
        else if (x < fromX && fromX - halfWidth >= wall.right - WALL_STEP && x - halfWidth < wall.right) x = wall.right + halfWidth;
      });
      // One that ended up overlapping a gate or crate (dropped in on it) is put out on the side its middle is on
      this.walls().forEach(wall => {
        if (wall.top <= feet + WALL_STEP || wall.bottom >= feet + height) return;
        if (x + halfWidth <= wall.left || x - halfWidth >= wall.right) return;
        x = x < (wall.left + wall.right) / 2 ? wall.left - halfWidth : wall.right + halfWidth;
      });
      if (x === toX) return;
      const direction = Math.sign(toX - fromX) || Math.sign(toX - x);
      enemy.x = x;
      if (enemy.mesh) enemy.mesh.position.x += x - toX;
      if (Number.isFinite(enemy.velocityX)) enemy.velocityX = 0;
      if (Number.isFinite(enemy.facing)) enemy.facing = -direction;
      if (Number.isFinite(enemy.flyDirection)) enemy.flyDirection = -direction;
      // A patrol heading through the gate turns back to the near end of its stretch
      if (Number.isFinite(enemy.patrolX) && Math.sign(enemy.patrolX - x) === direction) {
        enemy.patrolX = direction > 0 ? enemy.minX : enemy.maxX;
      }
      // And it walks away for a while, instead of heading straight back in after the boy
      if (direction && typeof enemy.turnBack === 'function') enemy.turnBack(direction);
    }

    /**
     * Walking into the side of a crate on the ground pushes it along, and him with it. A monster
     * right in front of it stops it (it can't be shoved along by the crate).
     */
    pushBlocks(deltaSeconds, player, enemies = []) {
      if (this.pushSoundSeconds > 0) this.pushSoundSeconds -= deltaSeconds;
      if (!player || player.isDefeated || player.isIncapacitated || !player.isGrounded) return;
      const direction = player.steerDirection ? player.steerDirection() : 0;
      if (!direction) return;
      const front = player.x + direction * PLAYER_HALF;
      const block = this.blocks.find(candidate => {
        if (!candidate.isGrounded) return false;
        const side = direction > 0 ? candidate.x - BLOCK_HALF : candidate.x + BLOCK_HALF;
        return Math.abs(front - side) <= PUSH_REACH
          && player.y < candidate.y + BLOCK_SIZE - 0.05 && player.y + player.height > candidate.y + 0.05;
      });
      if (!block) return;
      // His hands go on the crate, whether it moves or not (see Player.updateWalk)
      player.pushSeconds = PUSH_POSE_SECONDS;
      const moved = this.slideBlock(block, this.clearOfMonsters(block, direction * PUSH_SPEED * deltaSeconds, enemies));
      if (Math.abs(moved) < 1e-4) return;
      player.x += moved;
      player.facing = direction;
      if (this.pushSoundSeconds <= 0) {
        this.pushSoundSeconds = PUSH_SOUND_SECONDS;
        Sfx.cratePush();
      }
    }

    /**
     * The boy is never left inside a crate standing beside him (one that landed on him, or that he
     * dropped down against): he's moved out to its side. Jumping up past a crate on a ledge is left alone.
     */
    keepClearOfCrates(player) {
      if (!player || player.isDefeated || player.velocityY > 0.1) return;
      this.blocks.forEach(block => {
        if (block.isAway || !block.isGrounded || player.groundSurface === block.solid) return;
        const { solid } = block;
        if (Math.abs(player.x - block.x) > BLOCK_HALF + PLAYER_HALF - CRATE_OVERLAP) return;
        if (player.y < solid.bottom - 0.15 || player.y > solid.top - 0.1) return;
        this.shoveOut(player, solid.left, solid.right, solid.top);
      });
    }

    /** How far of dx a crate can be pushed before it runs into a monster's body. */
    clearOfMonsters(block, dx, enemies) {
      let allowed = dx;
      enemies.forEach(enemy => {
        if (!enemy || enemy.isGone || !Number.isFinite(enemy.x)) return;
        const halfWidth = (enemy.width || 1) * MONSTER_HALF_SHARE;
        const height = enemy.height || 1;
        if (enemy.y >= block.y + BLOCK_SIZE - WALL_STEP || enemy.y + height <= block.y + WALL_STEP) return;
        if (dx > 0) {
          const gap = (enemy.x - halfWidth) - (block.x + BLOCK_HALF);
          if (gap > -BLOCK_HALF) allowed = Math.min(allowed, Math.max(0, gap));
        } else {
          const gap = (block.x - BLOCK_HALF) - (enemy.x + halfWidth);
          if (gap > -BLOCK_HALF) allowed = Math.max(allowed, -Math.max(0, gap));
        }
      });
      return allowed;
    }

    /** Move a crate sideways as far as it can go (ground walls, gates and other crates stop it). */
    slideBlock(block, dx) {
      const from = block.x;
      const to = this.terrain.blockSideways(from, from + dx, block.y, BLOCK_HALF, BLOCK_SIZE - 0.02, block.solid);
      block.x = to;
      this.syncBlock(block, to - from);
      return to - from;
    }

    updateBlock(block, deltaSeconds, player) {
      if (block.isAway) {
        this.tryBringBack(block, deltaSeconds, player);
        return;
      }
      // On a rising lift, look for it where it has risen to (a slow frame mustn't leave the crate behind)
      const riding = block.isGrounded && block.support && block.support.move ? Math.max(0, block.support.deltaY || 0) : 0;
      // A ferry carries it first: looking for support before that could find the deck already gone
      const under = block.isGrounded ? block.support : null;
      const ride = under && under.move && !under.justWrapped ? under.deltaX : 0;
      if (ride) this.slideBlock(block, ride);
      const support = this.terrain.surfaceBelow(block.x, block.y + 0.05 + riding, 0);
      if (block.isGrounded) {
        if (support && block.y - support.top < 0.06) {
          block.y = support.top;
          block.support = support;
          this.syncBlock(block, ride);
          return;
        }
        // Pushed off the ferry or lift it rode: that one lets it go
        block.leftDeck = block.support && block.support.move ? block.support : null;
        if (this.catchOnMover(block)) return;
        // Pushed past an edge: it tips off clear of it, and drops
        const last = block.support;
        if (last) {
          if (block.x > last.right) block.x = Math.max(block.x, last.right + BLOCK_HALF);
          else if (block.x < last.left) block.x = Math.min(block.x, last.left - BLOCK_HALF);
        }
        block.isGrounded = false;
        block.velocityY = 0;
      }
      if (this.catchOnMover(block)) return;
      block.velocityY = Math.max(-BLOCK_MAX_FALL_SPEED, block.velocityY - BLOCK_GRAVITY * deltaSeconds);
      const nextY = block.y + block.velocityY * deltaSeconds;
      const landing = this.terrain.surfaceBelow(block.x, block.y + 0.05, 0);
      if (landing && nextY <= landing.top) {
        block.y = landing.top;
        block.isGrounded = true;
        block.support = landing;
        block.leftDeck = null;
        block.velocityY = 0;
        Sfx.crateLand();
        this.context.particles.burst(block.x, block.y + 0.05, 8, '#c8b89a', 1.0, 0.35);
      } else {
        block.y = nextY;
      }
      if (block.y < BLOCK_LOST_Y) this.returnBlock(block);
      this.syncBlock(block, 0);
    }

    /**
     * Set the crate on a ferry or lift it is nearly on (see CATCH_REACH), but not back on the one it
     * was just pushed off (block.leftDeck). True if one took it.
     */
    catchOnMover(block) {
      const deck = (this.terrain.movingPlatforms || []).find(platform => !platform.isGone && platform !== block.leftDeck
        && block.x > platform.left - CATCH_REACH && block.x < platform.right + CATCH_REACH
        && platform.top - block.y <= CATCH_ABOVE && block.y - platform.top <= CATCH_BELOW);
      if (!deck) return false;
      // Solid ground at least as high under it keeps it there
      const ground = this.terrain.surfaceBelow(block.x, block.y + 0.05, 0);
      if (ground && ground !== deck && !ground.move && ground.top >= deck.top - 0.05 && block.y - ground.top < 0.06) return false;
      const wasFalling = !block.isGrounded && block.velocityY < -2;
      block.x = Math.min(Math.max(block.x, deck.left + CATCH_INSET), deck.right - CATCH_INSET);
      block.y = deck.top;
      block.velocityY = 0;
      block.isGrounded = true;
      block.support = deck;
      block.leftDeck = null;
      if (wasFalling) Sfx.crateLand();
      this.syncBlock(block, 0);
      return true;
    }

    /** Smashed to splinters by the sword: it comes back where it started. */
    smashBlock(block) {
      const { particles } = this.context;
      const centerY = block.y + BLOCK_HALF;
      const chips = Art.chipColorsOf(this.world);
      particles.burst(block.x, centerY, 14, chips[0], 1.6, 0.6);
      particles.burst(block.x, centerY, 10, chips[1], 1.3, 0.5);
      particles.burst(block.x, centerY, 6, '#ffffff', 0.9, 0.3);
      Sfx.crateBreak();
      this.returnBlock(block);
    }

    /** A crate lost down a pit (or smashed) pops back where it started. */
    returnBlock(block) {
      block.isAway = true;
      block.awaySeconds = RETURN_SECONDS;
      block.isGrounded = false;
      block.velocityY = 0;
      block.support = null;
      block.leftDeck = null;
      block.mesh.visible = false;
      block.solid.isGone = true;
    }

    /**
     * Back at its start after a moment. The boy standing there is pushed out to the side (a monster
     * there is put out by stopMonster); another crate in the way holds it up until it's moved.
     */
    tryBringBack(block, deltaSeconds, player) {
      block.awaySeconds -= deltaSeconds;
      if (block.awaySeconds > 0) return;
      const left = block.startX - BLOCK_HALF;
      const right = block.startX + BLOCK_HALF;
      const bottom = block.startY;
      const top = block.startY + BLOCK_SIZE;
      const boyInWay = player && !player.isDefeated
        && player.x + PLAYER_HALF > left && player.x - PLAYER_HALF < right
        && player.y < top && player.y + player.height > bottom;
      const crateInWay = this.blocks.some(other => other !== block && !other.isAway
        && other.x + BLOCK_HALF > left && other.x - BLOCK_HALF < right && other.y < top && other.y + BLOCK_SIZE > bottom);
      if (crateInWay) return;
      if (boyInWay) this.shoveOut(player, left, right, top);
      block.isAway = false;
      block.x = block.startX;
      block.y = block.startY;
      block.isGrounded = true;
      block.mesh.visible = true;
      block.solid.isGone = false;
      this.syncBlock(block, 0);
      this.context.particles.burst(block.x, block.y + BLOCK_HALF, 14, '#ffffff', 1.2, 0.5);
      this.context.particles.burst(block.x, block.y + BLOCK_HALF, 8, '#ffd84a', 1.0, 0.4);
    }

    /**
     * Push the boy out of a crate popping back in: to the side he's nearer, or the other side if a
     * wall is in the way there, or (no room either side) up onto its top.
     */
    shoveOut(player, left, right, top) {
      const nearer = player.x < (left + right) / 2 ? -1 : 1;
      for (const side of [nearer, -nearer]) {
        const target = side < 0 ? left - PLAYER_HALF - SHOVE_GAP : right + PLAYER_HALF + SHOVE_GAP;
        const reached = this.terrain.blockSideways(player.x, target, player.y, PLAYER_HALF);
        if (Math.abs(reached - target) < 0.01) {
          player.x = target;
          if (Number.isFinite(player.velocityX)) player.velocityX = 0;
          this.context.particles.burst(target, player.y + 0.3, 6, '#ffffff', 0.8, 0.3);
          return;
        }
      }
      player.y = top;
      if (Number.isFinite(player.velocityY)) player.velocityY = Math.max(0, player.velocityY);
    }

    syncBlock(block, deltaX) {
      const { solid } = block;
      solid.left = block.x - BLOCK_HALF;
      solid.right = block.x + BLOCK_HALF;
      solid.bottom = block.y;
      solid.top = block.y + BLOCK_SIZE;
      solid.deltaX = deltaX;
      block.mesh.position.set(block.x, block.y + BLOCK_HALF, block.z);
    }

    updateSwitch(entry, deltaSeconds, player) {
      if (entry.cooldown > 0) entry.cooldown -= deltaSeconds;
      if (entry.kind === 'button') {
        if (this.isButtonPressed(entry, player)) {
          if (!entry.isOn) this.setSwitch(entry, true);
          entry.timeLeft = entry.timer;
          return;
        }
        if (!entry.isOn) return;
        if (entry.timer <= 0) {
          this.setSwitch(entry, false);
          return;
        }
      } else if (!entry.isOn || entry.timer <= 0) {
        return;
      }
      // Counting down to switching off, ticking each second
      entry.timeLeft -= deltaSeconds;
      const second = Math.ceil(entry.timeLeft);
      if (second !== entry.lastTick && entry.timeLeft > 0) {
        entry.lastTick = second;
        Sfx.timerTick(second <= 1);
      }
      if (entry.timeLeft <= 0) this.setSwitch(entry, false);
    }

    /** The boy, or a crate, standing on a button. */
    isButtonPressed(entry, player) {
      const onIt = (x, y, halfWidth) => Math.abs(x - entry.x) <= BUTTON_REACH + halfWidth - 0.2 && Math.abs(y - entry.y) <= STAND_TOLERANCE;
      if (player && !player.isDefeated && player.isGrounded && onIt(player.x, player.y, PLAYER_HALF)) return true;
      return this.blocks.some(block => block.isGrounded && onIt(block.x, block.y, BLOCK_HALF));
    }

    setSwitch(entry, isOn) {
      entry.isOn = isOn;
      /** Thrown or pressed since the gates were last looked at. */
      entry.wasJustUsed = isOn;
      entry.timeLeft = isOn ? entry.timer : 0;
      entry.lastTick = Math.ceil(entry.timeLeft);
      setMeshSprite(entry.mesh, this.switchSprite(entry));
      if (entry.kind === 'button') Sfx.buttonClick(isOn);
      else Sfx.leverFlip();
      const { main } = Art.colorOf(entry.color);
      if (isOn) this.context.particles.burst(entry.x, entry.y + 0.4, 6, main, 0.8, 0.3);
    }

    /**
     * The sword throws any lever it hits, and smashes any crate (it comes back where it started),
     * except the one the boy stands on. A swing that hits a monster smashes a crate it reaches
     * too, so a crate can't be an unbreakable shield to fight from behind.
     * @param {object} hitArea
     * @param {object} [player] the boy (the crate under his feet isn't hit)
     */
    hitInArea({ centerX, centerY, halfWidth, halfHeight }, player = null) {
      let count = 0;
      const standingOn = player && player.isGrounded ? player.groundSurface : null;
      this.blocks.forEach(block => {
        if (block.isAway || block.solid === standingOn) return;
        const overlaps = Math.abs(block.x - centerX) <= halfWidth + BLOCK_HALF
          && Math.abs(block.y + BLOCK_HALF - centerY) <= halfHeight + BLOCK_HALF;
        if (!overlaps) return;
        this.smashBlock(block);
        count++;
      });
      this.switches.forEach(entry => {
        if (entry.kind !== 'lever' || entry.cooldown > 0) return;
        const overlaps = Math.abs(entry.x - centerX) <= halfWidth + LEVER_HALF
          && Math.abs(entry.y + LEVER_HEIGHT / 2 - centerY) <= halfHeight + LEVER_HEIGHT / 2;
        if (!overlaps) return;
        Sfx.swordWood(0.4);
        entry.cooldown = LEVER_COOLDOWN;
        this.setSwitch(entry, !entry.isOn);
        count++;
      });
      return count;
    }

    /** The switches that open a gate. */
    openersOf(door) {
      const links = this.doors.map(other => other.link);
      return this.switches.filter(entry => Forest.Levels.switchOpensDoor(entry, door.link, links));
    }

    /** The switches that close a gate (see `closedBy` above). */
    closersOf(door) {
      const links = this.doors.map(other => other.link);
      return this.switches.filter(entry => Forest.Levels.switchClosesDoor(entry, door.link, links));
    }

    /** Every switch linked to this gate is on (and there is at least one), or with `anySwitch` any of them. */
    isDoorOn(door) {
      const own = this.openersOf(door);
      return door.anySwitch ? own.some(entry => entry.isOn) : own.length > 0 && own.every(entry => entry.isOn);
    }

    /** Whether a gate with closing switches should be open now: as it is, until either side is used. */
    isLatchOpen(door) {
      const openers = this.openersOf(door);
      const closers = this.closersOf(door);
      if (this.isDoorOn(door) && openers.some(entry => entry.wasJustUsed)) {
        this.springBack(closers);
        return true;
      }
      if (closers.some(entry => entry.wasJustUsed)) {
        this.springBack(openers);
        return false;
      }
      return door.isOpen;
    }

    /** Levers go back to off, ready for the next throw (not one that an ordinary gate goes by too). */
    springBack(entries) {
      entries.filter(entry => entry.kind === 'lever' && entry.isOn
        && this.doors.every(door => door.link.closedBy || !this.openersOf(door).includes(entry)))
        .forEach(entry => this.setSwitch(entry, false));
    }

    updateDoor(door, deltaSeconds, player, enemies = []) {
      const shouldOpen = door.link.closedBy ? this.isLatchOpen(door) : this.isDoorOn(door) !== door.invert;
      if (shouldOpen !== door.isOpen) {
        door.isOpen = shouldOpen;
        setMeshSprite(door.beam, this.beamSprite(door.color, shouldOpen));
        if (shouldOpen && !door.wasEverOpened) Sfx.puzzleSolved();
        door.wasEverOpened = door.wasEverOpened || shouldOpen;
        Sfx.gateMove(shouldOpen);
      }
      // Coming down, the bars stop above whoever (or whatever) is under them
      let lowest = door.floor;
      const under = (left, right) => right > door.x - DOOR_HALF && left < door.x + DOOR_HALF;
      if (player && !player.isDefeated && under(player.x - PLAYER_HALF, player.x + PLAYER_HALF)
        && player.y < door.beamBottom && player.y + player.height > door.floor) {
        lowest = Math.max(lowest, player.y + player.height);
      }
      enemies.forEach(enemy => {
        if (!enemy || enemy.isGone || !Number.isFinite(enemy.x)) return;
        const half = (enemy.width || 1) * MONSTER_HALF_SHARE;
        const height = enemy.height || 1;
        if (under(enemy.x - half, enemy.x + half) && enemy.y < door.beamBottom && enemy.y + height > door.floor) {
          lowest = Math.max(lowest, enemy.y + height);
        }
      });
      this.blocks.forEach(block => {
        const isUnder = () => !block.isAway && under(block.x - BLOCK_HALF, block.x + BLOCK_HALF)
          && block.y < door.beamBottom && block.y + BLOCK_SIZE > door.floor;
        if (!isUnder()) return;
        // Closing bars that reach a crate shove it out to the side its middle is on (so it can't jam the gate)
        const barsBottom = door.beamBottom - door.shown;
        if (!door.isOpen && block.isGrounded && barsBottom <= block.y + BLOCK_SIZE + SHOVE_REACH) {
          const side = block.x < door.x ? -1 : 1;
          const clearX = door.x + side * (DOOR_HALF + BLOCK_HALF + 0.01);
          const step = Math.max(-SHOVE_SPEED * deltaSeconds, Math.min(SHOVE_SPEED * deltaSeconds, clearX - block.x));
          this.slideBlock(block, step);
        }
        // Only one that couldn't be shoved out holds the bars up
        if (isUnder()) lowest = Math.max(lowest, block.y + BLOCK_SIZE);
      });
      // (That only holds them up on the way down: bars already down never lift for someone pressing against them)
      const roomLeft = Math.max(0, Math.min(door.barsHeight, door.beamBottom - lowest));
      const target = door.isOpen ? 0 : Math.max(roomLeft, Math.min(door.shown, door.barsHeight));
      if (door.shown < target) door.shown = Math.min(target, door.shown + door.closeSpeed * deltaSeconds);
      else if (door.shown > target) door.shown = Math.max(target, door.shown - DOOR_OPEN_SPEED * deltaSeconds);

      door.barsSolid.bottom = door.beamBottom - door.shown;
      door.barsSolid.isGone = door.shown < 0.05;
      const pixels = Math.round(door.shown / PIXEL_SCALE);
      if (pixels !== door.shownPixels) {
        door.shownPixels = pixels;
        const fresh = Art.paintBars(door.barsPixels, pixels, door.color, this.world);
        const context = door.barsSprite.canvas.getContext('2d');
        context.clearRect(0, 0, fresh.width, fresh.height);
        context.drawImage(fresh, 0, 0);
        door.barsSprite.texture.needsUpdate = true;
      }
    }

    /** The puzzles as they are now (levers, gates, crates), for a checkpoint. */
    snapshot() {
      return {
        switches: this.switches.map(({ isOn, timeLeft }) => ({ isOn, timeLeft })),
        doors: this.doors.map(({ isOpen, shown, wasEverOpened }) => ({ isOpen, shown, wasEverOpened })),
        // (one that's away, smashed or lost, is on its way back to its start)
        blocks: this.blocks.map(block => (block.isAway ? { x: block.startX, y: block.startY } : { x: block.x, y: block.y }))
      };
    }

    /** Put back what snapshot() saved, quietly, in a freshly built level. */
    restore(saved) {
      this.switches.forEach((entry, i) => {
        const { isOn, timeLeft } = saved.switches[i];
        entry.isOn = isOn;
        entry.timeLeft = timeLeft;
        entry.lastTick = Math.ceil(timeLeft);
        setMeshSprite(entry.mesh, this.switchSprite(entry));
      });
      this.doors.forEach((door, i) => {
        Object.assign(door, saved.doors[i]);
        setMeshSprite(door.beam, this.beamSprite(door.color, door.isOpen));
        door.barsSolid.bottom = door.beamBottom - door.shown;
        door.barsSolid.isGone = door.shown < 0.05;
      });
      this.blocks.forEach((block, i) => {
        Object.assign(block, saved.blocks[i]);
        this.syncBlock(block, 0);
      });
    }

    dispose() {
      this.switches.forEach(entry => {
        removeMesh(this.scene, entry.mesh, { disposeGeometry: true });
        if (entry.slot) removeMesh(this.scene, entry.slot, { disposeGeometry: true });
      });
      this.doors.forEach(door => {
        removeMesh(this.scene, door.bars, { disposeGeometry: true });
        removeMesh(this.scene, door.beam, { disposeGeometry: true });
        door.barsSprite.texture.dispose();
      });
      this.blocks.forEach(block => removeMesh(this.scene, block.mesh, { disposeGeometry: true }));
      this.switches = [];
      this.doors = [];
      this.blocks = [];
    }
  }

  Puzzles.DEFAULT_DOOR_HEIGHT = DEFAULT_DOOR_HEIGHT;
  Puzzles.DOOR_CLOSE_SPEED = DOOR_CLOSE_SPEED;
  Puzzles.BLOCK_SIZE = BLOCK_SIZE;
  Forest.Puzzles = Puzzles;
})(window.Forest);

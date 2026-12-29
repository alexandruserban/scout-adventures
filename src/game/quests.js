/**
 * A level's quest: the optional task its natives ask for. Finishing it before the boss falls pays
 * bonus points (see QUEST_BONUS_POINTS in main.js). Every dome but the first has one, set in the
 * level editor:
 *
 *   "quest": { "kind": "collect", "item": "spice", "count": 8 },
 *   "questItems": [{ "x": 12.5, "y": 1.2 }, ...]
 *
 * Kinds of quest:
 *   - collect: pick up `count` of the level's quest items (all of them when count is left out)
 *   - rescue:  reach (talk to) every native marked as a quest native, or `count` of them; a native
 *              trapped in earth is freed by smashing the earth with the sword. Quest items in a
 *              rescue are just a trail to follow, unless the quest says `needsTrail`: then nobody
 *              counts as rescued until every one of them is collected (the Crystal Queen's kisses:
 *              each one turns the screen pinker, see Forest.LoveHaze). Talked to before that, a
 *              native says its `waitingLines` ({left}: how many are still missing)
 *   - hit:     strike `count` quest items with the sword (machines, beacons, anchors)
 *   - catch:   `total` pieces fall from the sky one after another; catch `count` of them before
 *              they hit the ground (when no more fall than are needed, a missed one falls again)
 *   - pacifist: don't defeat a single `creature` (a monster kind) of the level
 *   - chase:   the Pixie Queen flies in from off the screen now and then, hovers over the boy and
 *              lets a pixie dust puff (the quest's item) fall from high up, then flies off again; catch `count`
 *              of them in the air (10 when left out): one that hits the ground bursts. Every third
 *              visit she zaps the colours wild. She stops coming near the arena
 *
 * Every quest item may name its own picture (`item`), else the quest's. See Forest.QuestArt.
 */
(function (Forest) {
  const { PIXEL_SCALE, GROUND_Y } = Forest.Config;
  const { createSprite, createSpriteMesh, removeMesh } = Forest.Graphics;
  const Art = Forest.QuestArt;
  const Sfx = Forest.SoundEffects;
  /** All the queen's kisses brought back: she gives him a real one this long after (past the quest's jingle, with her bubble up). */
  const KISS_DELAY_SECONDS = 1.5;

  const ITEM_Z = 0.27;
  /** Quest items bob up and down this much, this fast. */
  const BOB_HEIGHT = 0.08;
  const BOB_SPEED = 2.6;
  /** How close (from the middle of his body) the boy has to come to pick one up. */
  const PICKUP_REACH_X = 0.55;
  const PICKUP_REACH_Y = 0.9;
  /**
   * Falling pieces (catch): they're spread evenly along the level, each one falling as the boy
   * reaches its stretch (but never closer together than CATCH_MIN_GAP seconds), at a speed
   * somewhere in CATCH_FALL_SPEED.
   */
  const CATCH_MIN_GAP = 1.1;
  const CATCH_FALL_SPEED = [2.2, 3.1];
  /**
   * The chase: the Pixie Queen's visits. The first comes this long into the level, then she stays
   * away (and never comes while he stays put, see RUNNER_MOVE_NEEDED) for the quest's `every` seconds (RUNNER_VISIT_SECONDS when left out), a bit more or less. She sweeps in from this far off to the side, hovers this far under the
   * top of the screen (never lower than RUNNER_MIN_HEIGHT over his head) for this long, and lets a
   * pixie dust puff fall.
   */
  const RUNNER_FIRST_VISIT_SECONDS = 4;
  const RUNNER_VISIT_SECONDS = 13;
  const RUNNER_VISIT_SPREAD = 0.2;
  const RUNNER_OFFSCREEN_X = 13;
  const RUNNER_BELOW_TOP = 1.4;
  const RUNNER_MIN_HEIGHT = 3;
  /** She only comes once he has gone this far from where he was at her last visit (no waiting on one spot for puffs). */
  const RUNNER_MOVE_NEEDED = 6;
  const RUNNER_HOVER_SECONDS = 1.1;
  const RUNNER_SCALE = 1.5;
  const RUNNER_VIVID_SECONDS = 3;
  /** Seconds per wing beat (she flaps between two pictures). */
  const RUNNER_FLAP_SECONDS = 0.11;
  /** She stops coming this far before the boss arena. */
  const RUNNER_EXIT_MARGIN = 3;
  /** Her pixie dust puffs drift down this fast. */
  const PUFF_FALL_SPEED = 2.3;
  const randomSpread = amount => (Math.random() * 2 - 1) * amount;
  /** A trail marker (a kiss) fades as he passes this close. */
  const TRAIL_REACH = 1.1;

  /** Words for the progress line, by kind of quest. */
  const KIND_NAMES = {
    collect: 'Collect', rescue: 'Rescue', hit: 'Strike', catch: 'Catch', pacifist: 'Harm none', chase: 'Chase'
  };

  /** A quest as the game uses it: its kind, its picture and how many are needed (or null if the level has none). */
  function normalise(quest) {
    if (!quest || !KIND_NAMES[quest.kind]) return null;
    const item = Art.ITEMS[quest.item] ? quest.item : null;
    return { ...quest, item };
  }

  class Quests {
    /**
     * @param {object} options
     * @param {THREE.Scene} options.scene
     * @param {object} options.particles
     * @param {object} options.effects
     * @param {object} options.terrain
     * @param {object} options.level the level (its quest, questItems, arena)
     * @param {object} [options.natives] the level's natives (Forest.Natives)
     * @param {function(): number} [options.viewTop] the height of the top of the screen
     * @param {function()} [options.onProgress] something counted
     * @param {function()} [options.onDone] the quest was just finished
     */
    constructor({ scene, particles, effects, terrain, level, natives = null, viewTop = null, onProgress = () => {}, onDone = () => {} }) {
      this.scene = scene;
      this.particles = particles;
      this.effects = effects;
      this.terrain = terrain;
      this.level = level;
      this.natives = natives;
      this.viewTop = viewTop;
      this.onProgress = onProgress;
      this.onDone = onDone;
      this.quest = normalise(level.quest);
      this.items = [];
      this.falling = [];
      this.time = 0;
      this.got = 0;
      this.harmed = 0;
      this.isDone = false;
      this.stars = [];
      this.runner = null;
      // (Set before the no-quest return: dispose() goes through them all)
      this.puffs = [];
      if (!this.quest) return;
      const kind = this.quest.kind;
      // The level's quest items (a rescue's are a trail to follow)
      // (In a chase she brings her puffs herself: placed ones aren't used)
      (kind === 'chase' ? [] : level.questItems || []).forEach((spot, index) => {
        if (!Number.isFinite(spot.x) || !Number.isFinite(spot.y)) return;
        const key = Art.ITEMS[spot.item] ? spot.item : this.quest.item || (kind === 'rescue' ? 'kiss' : 'spice');
        this.items.push(this.makeItem(key, spot.x, GROUND_Y + spot.y, index));
      });
      if (kind === 'chase') this.runner = this.makeRunner();
      this.need = this.neededCount();
      if (kind === 'catch') {
        this.spawned = 0;
        this.missed = 0;
        this.total = Math.max(1, Math.round(this.quest.total || 20));
        this.catchTimer = 2;
        // One stretch of the level per piece, from the start to just before the arena
        const from = Number.isFinite(level.playerStartX) ? level.playerStartX : 0;
        const to = level.arena ? level.arena.start - 4 : from + this.total * 10;
        this.catchMarks = Array.from({ length: this.total }, (_, i) => from + 3 + ((to - from - 3) * i) / this.total);
      }
      if (kind === 'rescue') this.markQuestNatives();
    }

    /** How many it takes. */
    neededCount() {
      const { kind, count } = this.quest;
      const asked = Number.isFinite(count) && count > 0 ? Math.round(count) : null;
      if (kind === 'pacifist') return 0;
      if (kind === 'catch') return asked || 10;
      if (kind === 'chase') return asked || 10;
      if (kind === 'rescue') {
        const marked = this.questNatives().length;
        return asked ? Math.min(asked, Math.max(marked, 1)) : Math.max(marked, 1);
      }
      const things = this.items.filter(item => item.use !== 'trail').length;
      return asked ? Math.min(asked, Math.max(things, 1)) : Math.max(things, 1);
    }

    get hasQuest() {
      return Boolean(this.quest);
    }

    /** Finished (a pacifist quest is finished as long as nothing was harmed). */
    get isComplete() {
      if (!this.quest) return false;
      if (this.quest.kind === 'pacifist') return this.harmed === 0;
      return this.isDone;
    }

    /** What the quest is about, for the screen: its picture and its counter. */
    get icon() {
      if (!this.quest) return '';
      if (this.quest.icon) return this.quest.icon;
      if (this.quest.kind === 'rescue') return '⭐';
      if (this.quest.kind === 'pacifist') return '🕊';
      return Art.ITEMS[this.quest.item] ? Art.ITEMS[this.quest.item].icon : '⭐';
    }

    /** The counter on the score line, e.g. "🌶 3/8" (or "🕊 0 HARMED"). */
    progressText() {
      if (!this.quest) return '';
      if (this.quest.kind === 'pacifist') return `${this.icon} ${this.harmed === 0 ? 'NONE HARMED' : `${this.harmed} HARMED`}`;
      if (this.quest.kind === 'catch' && this.total > this.need) return `${this.icon} ${this.got}/${this.need} (${this.total - this.spawned} TO COME)`;
      if (this.quest.needsTrail && !this.isDone) {
        const trail = this.trail();
        return `${Art.ITEMS[trail[0] ? trail[0].key : 'kiss'].icon} ${trail.length - this.trailLeft()}/${trail.length} &middot; ${this.icon} ${this.got}/${this.need}`;
      }
      return `${this.icon} ${Math.min(this.got, this.need)}/${this.need}${this.isDone ? ' ✔' : ''}`;
    }

    /** What the quest asks, in words (the level editor's title, else one made up from the kind). */
    describe() {
      if (!this.quest) return '';
      if (this.quest.title) return this.quest.title;
      const art = Art.ITEMS[this.quest.item];
      switch (this.quest.kind) {
        case 'collect': return `Collect ${this.need} ${art ? art.plural.toLowerCase() : 'things'}`;
        case 'rescue': return this.need === 1 ? 'Rescue the one they need' : `Rescue ${this.need} natives`;
        case 'hit': return `Strike ${this.need === 1 && art ? `the ${art.name.toLowerCase()}` : `${this.need} ${art ? art.plural.toLowerCase() : 'targets'}`}`;
        case 'catch': return `Catch ${this.need} of ${this.total} falling ${art ? art.name.toLowerCase() : 'pieces'}`;
        case 'pacifist': return `Don't defeat a single ${this.quest.creature || 'creature'}`;
        case 'chase': return `Catch ${this.need} ${art ? art.plural.toLowerCase() : 'drops'} she lets fall`;
        default: return '';
      }
    }

    // ==========================================
    // Pieces
    // ==========================================
    makeItem(key, x, y, index) {
      const art = Art.ITEMS[key];
      // Garbage and robot parts come in many shapes; robot parts glow and are drawn bigger
      const robot = art.robot ? Forest.RobotArt : null;
      const sprite = createSprite(robot ? robot.body() : Art.pieceCanvas(key, index));
      const mesh = createSpriteMesh(sprite, PIXEL_SCALE * (art.scale || 1));
      mesh.userData.artScale = art.scale || 1;
      mesh.position.set(x, y, ITEM_Z);
      this.scene.add(mesh);
      return {
        key, use: art.use, mesh, sprite, scale: art.scale || 1, still: Boolean(art.still), arm: robot ? this.makeArm(mesh) : null,
        x, y, baseY: y, phase: index * 0.7, taken: false, hidden: false, glows: Boolean(art.glow)
      };
    }

    /** The hammer robot's arm, turning about its shoulder (see Forest.RobotArt). */
    makeArm(body) {
      const { BODY, SHOULDER, PIVOT, IDLE_LIFT, armAngle, arm } = Forest.RobotArt;
      const unit = PIXEL_SCALE * body.userData.artScale;
      const sprite = createSprite(arm());
      const mesh = createSpriteMesh(sprite, unit);
      mesh.position.set((sprite.width / 2 - PIVOT.x) * unit, (PIVOT.y - sprite.height / 2) * unit, 0);
      const shoulder = new THREE.Group();
      shoulder.position.set((SHOULDER.x - BODY.width / 2) * unit, (BODY.height / 2 - SHOULDER.y) * unit, 0.005);
      shoulder.rotation.z = armAngle(IDLE_LIFT);
      shoulder.add(mesh);
      body.add(shoulder);
      return { sprite, mesh, shoulder, lift: IDLE_LIFT };
    }

    /**
     * How high the hammer robot holds its hammer (0: on the ground, 1: raised). Stopped, its arm
     * hangs with the hammer resting on the ground.
     */
    setHammer(lift) {
      this.items.forEach(item => {
        if (!item.arm) return;
        const target = item.taken ? 0 : lift;
        // The blow lands: sparks and dust where the hammer head hits
        if (!item.taken && item.arm.lift > 0.05 && target <= 0.05) {
          this.particles.burst(item.x + 1.4, item.y - 1.2, 14, '#ffd84a', 1.6, 0.4);
          this.particles.burst(item.x + 1.4, item.y - 1.25, 10, '#c8c4bc', 1.2, 0.6);
        }
        item.arm.lift = target;
        item.arm.shoulder.rotation.z = Forest.RobotArt.armAngle(target);
      });
    }

    makeRunner() {
      const sprite = createSprite(Art.canvas('pixie'));
      const flapSprite = createSprite(Art.canvas('pixieFlap'));
      const mesh = createSpriteMesh(sprite, PIXEL_SCALE * RUNNER_SCALE);
      mesh.visible = false;
      mesh.position.z = ITEM_Z + 0.01;
      this.scene.add(mesh);
      return {
        mesh, sprite, flapSprite, x: 0, y: 0, facing: -1, flapTimer: 0, flapUp: true,
        state: 'away', timer: RUNNER_FIRST_VISIT_SECONDS, visits: 0, gone: false, vividTimer: 0, fade: 0
      };
    }

    surfaceTopAt(x) {
      const top = this.terrain.groundTopAt(x);
      return Number.isFinite(top) ? top : GROUND_Y;
    }

    questNatives() {
      if (!this.natives) return [];
      return this.natives.natives.filter(native => native.spot && native.spot.quest);
    }

    /** The pieces of the trail (the kisses). */
    trail() {
      return this.items.filter(item => item.use === 'trail');
    }

    /** How many of them are still out there. */
    trailLeft() {
      return this.trail().filter(item => !item.taken).length;
    }

    /** The more kisses he has collected, the pinker the screen. */
    refreshLove(isNewKiss = false) {
      if (!this.quest || !this.quest.needsTrail || !Forest.LoveHaze) return;
      const total = this.trail().length;
      Forest.LoveHaze.set(total ? (total - this.trailLeft()) / total : 0, isNewKiss);
    }

    /** A star over every native the quest needs, until they're seen to. */
    markQuestNatives() {
      const sprite = createSprite(Art.canvas('star'));
      this.starSprite = sprite;
      this.questNatives().forEach(native => {
        const mesh = createSpriteMesh(sprite, PIXEL_SCALE);
        mesh.position.set(native.x, native.top + 2.05, ITEM_Z);
        this.scene.add(mesh);
        this.stars.push({ native, mesh });
      });
    }

    // ==========================================
    // Progress
    // ==========================================
    count(amount = 1) {
      if (!this.quest || this.isDone) return;
      this.got += amount;
      this.onProgress();
      if (this.quest.kind !== 'pacifist' && this.got >= this.need) {
        this.isDone = true;
        Sfx.puzzleSolved();
        if (this.quest.needsTrail) this.kissIn = KISS_DELAY_SECONDS;
        this.onDone();
      }
    }

    /** A native was talked to (or freed from the earth): one more rescued, signed... */
    onNativeReached(native) {
      if (!this.quest || this.quest.kind !== 'rescue' || !native.spot || !native.spot.quest || native.questCounted) return;
      if (native.isTrapped) return;
      if (this.quest.needsTrail) {
        // Not before he has the whole trail: until then they only say what's missing
        const left = this.trailLeft();
        native.usualLines = native.usualLines || native.lines;
        const waiting = native.spot.waitingLines;
        native.lines = left && Array.isArray(waiting) && waiting.length
          ? waiting.map(line => line.replace(/\{left\}/g, left)) : native.usualLines;
        if (left) return;
      }
      this.markReached(native);
      this.particles.burst(native.x, native.top + 1.2, 14, '#ffd84a', 1.2, 0.6);
      this.count();
    }

    /** The quest as it is now, for a checkpoint. */
    snapshot() {
      return {
        got: this.got,
        harmed: this.harmed,
        isDone: this.isDone,
        taken: this.items.map(item => item.taken),
        counted: this.questNatives().map(native => Boolean(native.questCounted)),
        // (pieces still in the air fall again)
        spawned: (this.spawned || 0) - this.falling.length,
        missed: this.missed || 0
      };
    }

    /** Put back what snapshot() saved, quietly, in a freshly built level. */
    restore(saved) {
      if (!this.quest) return;
      this.got = saved.got;
      this.harmed = saved.harmed;
      this.isDone = saved.isDone;
      if (this.quest.kind === 'catch') {
        this.spawned = saved.spawned;
        this.missed = saved.missed || 0;
      }
      this.items.forEach((item, i) => {
        if (!saved.taken[i]) return;
        item.taken = true;
        if (item.use === 'hit') this.darken(item);
        else item.mesh.visible = false;
      });
      this.questNatives().forEach((native, i) => {
        if (saved.counted[i]) this.markReached(native);
      });
      this.refreshLove();
    }

    /** A native the quest has counted: no more star over them. */
    markReached(native) {
      native.questCounted = true;
      const star = this.stars.find(entry => entry.native === native);
      if (!star) return;
      removeMesh(this.scene, star.mesh, { disposeGeometry: true });
      this.stars = this.stars.filter(entry => entry !== star);
    }

    /** A struck machine goes dark. */
    darken(item) {
      item.mesh.material.color.setRGB(0.4, 0.4, 0.45);
      if (item.arm) item.arm.mesh.material.color.setRGB(0.4, 0.4, 0.45);
    }

    /** A monster was defeated: a pacifist quest minds which kind. */
    onEnemyDefeated(enemy) {
      if (!this.quest || this.quest.kind !== 'pacifist') return;
      const kind = enemy.spawnKind || enemy.kind;
      if (kind !== this.quest.creature) return;
      this.harmed++;
      this.onProgress();
    }

    /** The sword: quest items that are struck (machines, beacons, anchors). @returns {number} how many it hit */
    hitInArea(area) {
      if (!this.quest) return 0;
      let hits = 0;
      this.items.forEach(item => {
        if (item.use !== 'hit' || item.taken || item.hidden) return;
        const half = (item.sprite.width * PIXEL_SCALE * item.scale) / 2;
        const overlaps = Math.abs(item.x - area.centerX) < area.halfWidth + half
          && Math.abs(item.y - area.centerY) < area.halfHeight + (item.sprite.height * PIXEL_SCALE * item.scale) / 2;
        if (!overlaps) return;
        hits++;
        this.strike(item, true);
      });
      return hits;
    }

    /** A quest item struck (or, for one marked `touch`, touched) is done: it goes dark and stops bobbing. */
    strike(item, bySword = false) {
      item.taken = true;
      this.darken(item);
      this.particles.burst(item.x, item.y, 16, '#ffeaa7', 1.4, 0.5);
      this.particles.burst(item.x, item.y, 8, '#9ad0ff', 1, 0.4);
      Sfx.leverFlip();
      // (One that's only touched isn't struck by the sword)
      if (bySword) Sfx.swordClang(0.35);
      this.count();
    }

    // ==========================================
    // Every frame
    // ==========================================
    update(deltaSeconds, player, { inArena = false } = {}) {
      if (!this.quest) return;
      this.time += deltaSeconds;
      if (this.kissIn > 0) {
        this.kissIn -= deltaSeconds;
        if (this.kissIn <= 0 && Forest.NativeVoice) Forest.NativeVoice.kiss();
      }
      const bodyY = player.y + player.height / 2;
      this.items.forEach(item => {
        if (item.hidden) return;
        if (item.dropping) {
          item.dropping.age += deltaSeconds;
          const t = Math.min(1, item.dropping.age / item.dropping.seconds);
          item.y = item.dropping.fromY + (item.baseY - item.dropping.fromY) * t * t;
          if (t >= 1) item.dropping = null;
        } else if (!item.taken || item.use === 'hit') {
          item.y = item.baseY + (item.taken || item.still ? 0 : Math.sin(this.time * BOB_SPEED + item.phase) * BOB_HEIGHT);
        }
        item.mesh.position.y = item.y;
        // Glowing pieces (robot parts) pulse, so they catch the eye
        if (item.glows && !item.taken) {
          const pulse = 1 + Math.sin(this.time * 5 + item.phase) * 0.07;
          item.mesh.scale.set(pulse, pulse, 1);
          if (!item.hidden && Math.random() < deltaSeconds * 1.5) this.particles.burst(item.x, item.y, 1, '#fff27a', 0.5, 0.5);
        }
        if (item.taken || player.isDefeated) return;
        if (item.use === 'collect' && Math.abs(item.x - player.x) < PICKUP_REACH_X && Math.abs(item.y - bodyY) < PICKUP_REACH_Y) {
          this.take(item);
        } else if (item.use === 'hit' && Art.ITEMS[item.key] && Art.ITEMS[item.key].touch
          && Math.abs(item.x - player.x) < PICKUP_REACH_X && Math.abs(item.y - bodyY) < PICKUP_REACH_Y) {
          // (Gravity anchors are tethered just by touching them, as well as by the sword)
          this.strike(item);
        } else if (item.use === 'trail' && Math.abs(item.x - player.x) < TRAIL_REACH && Math.abs(item.y - bodyY) < TRAIL_REACH + 0.6) {
          item.taken = true;
          item.fade = 1;
          this.particles.burst(item.x, item.y, 10, '#ff5a8a', 1, 0.5);
          Sfx.heal();
          this.refreshLove(true);
          this.onProgress();
        }
      });
      // Taken things float up and fade away
      this.items.forEach(item => {
        if (!item.fade) return;
        item.fade -= deltaSeconds * 2;
        item.baseY += deltaSeconds * 1.2;
        item.mesh.position.y = item.baseY;
        item.mesh.material.opacity = Math.max(0, item.fade);
        if (item.fade <= 0) {
          item.fade = 0;
          item.mesh.visible = false;
        }
      });
      if (this.quest.needsTrail && Forest.LoveHaze) Forest.LoveHaze.setCalm(inArena);
      this.stars.forEach(({ native, mesh }) => {
        mesh.position.y = native.top + 2.05 + Math.sin(this.time * 3 + native.x) * 0.08;
      });
      if (this.quest.kind === 'catch') this.updateCatch(deltaSeconds, player, inArena);
      if (this.runner) this.updateRunner(deltaSeconds, player, inArena);
    }

    take(item) {
      item.taken = true;
      item.fade = 1;
      this.particles.burst(item.x, item.y, 12, '#ffe066', 1.1, 0.5);
      Sfx.coin();
      this.count();
    }

    /**
     * Garbage raining down (catch): spread over the whole level, one piece for each stretch of it,
     * falling just ahead of him as he reaches that stretch.
     */
    updateCatch(deltaSeconds, player, inArena) {
      const { randomBetween } = Forest.MathUtils;
      this.catchTimer -= deltaSeconds;
      const nextMark = this.catchMarks[this.spawned];
      if (!inArena && !player.isDefeated && this.spawned < this.total && this.catchTimer <= 0 && player.x >= nextMark) {
        this.catchTimer = CATCH_MIN_GAP * randomBetween(1, 1.6);
        const ahead = Math.max(0, Math.min(5, player.velocityX * 1.2));
        const x = player.x + ahead + randomBetween(0.5, 4.5);
        const piece = this.makeItem(this.quest.item || 'garbage', x, player.y + randomBetween(6.5, 8), this.spawned);
        piece.use = 'catch';
        piece.fallSpeed = randomBetween(...CATCH_FALL_SPEED);
        piece.spin = randomBetween(-3.5, 3.5);
        piece.drift = randomBetween(-0.5, 0.5);
        this.falling.push(piece);
        this.spawned++;
        Sfx.skyWhistle();
        this.onProgress();
      }
      for (let i = this.falling.length - 1; i >= 0; i--) {
        const piece = this.falling[i];
        piece.y -= piece.fallSpeed * deltaSeconds;
        piece.x += Math.sin(this.time * 2 + piece.phase) * piece.drift * deltaSeconds;
        piece.mesh.position.set(piece.x, piece.y, piece.mesh.position.z);
        piece.mesh.rotation.z += deltaSeconds * piece.spin;
        const bodyY = player.y + player.height / 2;
        if (!player.isDefeated && Math.abs(piece.x - player.x) < PICKUP_REACH_X + 0.2 && Math.abs(piece.y - bodyY) < PICKUP_REACH_Y) {
          this.particles.burst(piece.x, piece.y, 12, '#9ad0ff', 1.1, 0.5);
          Sfx.coin();
          this.removePiece(i);
          this.count();
          continue;
        }
        const surface = this.terrain.surfaceBelow(piece.x, piece.y + 0.3, 0);
        const floor = surface ? surface.top : GROUND_Y - 6;
        if (piece.y <= floor + 0.2) {
          // It bursts into bits all over the street
          this.effects.shatterCanvas(piece.sprite.canvas, piece.x, piece.y, PIXEL_SCALE);
          Sfx.crateBreak();
          this.removePiece(i);
          // None to spare: this one falls again further on
          if (this.total - this.missed <= this.need) this.spawned--;
          else this.missed++;
          this.onProgress();
        }
      }
    }

    removePiece(index) {
      removeMesh(this.scene, this.falling[index].mesh, { disposeGeometry: true });
      this.falling[index].sprite.texture.dispose();
      this.falling.splice(index, 1);
    }

    /**
     * The Pixie Queen pays visits: now and then she sweeps in from off the screen, hovers over the
     * boy for a moment, lets a pixie dust puff fall from high up for him to catch, and flies off the screen
     * again. Every few visits she zaps the colours wild on her way. Once the quest is done, or he
     * nears the arena, she stops coming.
     */
    updateRunner(deltaSeconds, player, inArena) {
      const runner = this.runner;
      if (runner.vividTimer > 0) {
        runner.vividTimer -= deltaSeconds;
        if (runner.vividTimer <= 0) document.body.classList.remove('pixie-zap');
      }
      this.updatePuffs(deltaSeconds, player);
      if (runner.gone) return;
      const exitX = this.level.arena.start - RUNNER_EXIT_MARGIN;
      const finished = this.isDone || inArena || player.x > exitX;
      // High above him, just under the top of the screen
      const lowest = player.y + player.height + RUNNER_MIN_HEIGHT;
      const high = this.viewTop ? Math.max(lowest, this.viewTop() - RUNNER_BELOW_TOP) : lowest + 2;
      if (runner.state === 'away') {
        if (finished) return;
        runner.timer -= deltaSeconds;
        if (runner.lastSpot === undefined) runner.lastSpot = player.x;
        if (runner.timer > 0 || player.isDefeated || Math.abs(player.x - runner.lastSpot) < RUNNER_MOVE_NEEDED) return;
        runner.lastSpot = player.x;
        // In she comes, from high up off one side of the screen
        runner.visits++;
        runner.side = Math.random() < 0.7 ? 1 : -1;
        runner.x = player.x + runner.side * RUNNER_OFFSCREEN_X;
        runner.y = high + 2;
        runner.state = 'enter';
        runner.timer = 0;
        runner.fade = 0;
        runner.mesh.visible = true;
        runner.mesh.material.opacity = 0;
        Sfx.wingFlutter();
      }
      runner.timer += deltaSeconds;
      let targetX;
      let targetY;
      let speed;
      if (runner.state === 'enter' || runner.state === 'hover') {
        // A little ahead of him and well over his head, keeping up as he runs
        targetX = Math.min(exitX, player.x + Math.max(-1, Math.min(4, player.velocityX * 0.5)) + 2.4 + Math.sin(runner.timer * 2.4) * 0.6);
        targetY = high + Math.sin(runner.timer * 3.1) * 0.25;
        speed = runner.state === 'enter' ? 5 : 8;
        if (runner.state === 'enter' && Math.hypot(targetX - runner.x, targetY - runner.y) < 0.5) {
          runner.state = 'hover';
          runner.timer = 0;
        }
        if (runner.state === 'hover' && runner.timer >= RUNNER_HOVER_SECONDS) {
          this.dropPuff(runner.x, runner.y - 0.6);
          if (runner.visits % 3 === 0) this.zap(player);
          runner.state = 'leave';
          runner.timer = 0;
          runner.leaveSide = Math.random() < 0.5 ? 1 : -1;
        }
        if (finished && runner.state !== 'leave') {
          runner.state = 'leave';
          runner.timer = 0;
          runner.leaveSide = 1;
        }
      } else {
        // Off she goes, up and away off the screen
        targetX = runner.x + runner.leaveSide * 6;
        targetY = runner.y + 4;
        speed = 1.6;
        if (runner.timer > 1.8) {
          runner.mesh.visible = false;
          runner.state = 'away';
          runner.timer = (this.quest.every || RUNNER_VISIT_SECONDS) * (1 + randomSpread(RUNNER_VISIT_SPREAD));
          if (finished) runner.gone = true;
          return;
        }
      }
      const lastX = runner.x;
      runner.x += (targetX - runner.x) * Math.min(1, deltaSeconds * speed);
      runner.y += (targetY - runner.y) * Math.min(1, deltaSeconds * speed);
      const velocityX = deltaSeconds > 0 ? (runner.x - lastX) / deltaSeconds : 0;
      if (Math.abs(velocityX) > 0.5) runner.facing = Math.sign(velocityX);
      // Fades in as she arrives, out as she leaves
      runner.fade = runner.state === 'leave' ? Math.max(0, 1 - runner.timer / 1.8) : Math.min(1, runner.fade + deltaSeconds * 2.5);
      runner.mesh.material.opacity = runner.fade;
      // Wings beating, leaning into where she's going
      runner.flapTimer -= deltaSeconds;
      if (runner.flapTimer <= 0) {
        runner.flapTimer = RUNNER_FLAP_SECONDS;
        runner.flapUp = !runner.flapUp;
        runner.mesh.material.map = (runner.flapUp ? runner.sprite : runner.flapSprite).texture;
        runner.mesh.material.needsUpdate = true;
      }
      runner.mesh.position.set(runner.x, runner.y, runner.mesh.position.z);
      runner.mesh.scale.x = runner.facing;
      runner.mesh.rotation.z = -Math.max(-0.3, Math.min(0.3, velocityX * 0.04));
      if (Math.random() < deltaSeconds * 16 * runner.fade) {
        this.particles.burst(runner.x + randomSpread(0.5), runner.y - 0.4, 1, Math.random() < 0.5 ? '#ffd2f4' : '#ffe14d', 0.5, 0.7);
      }
    }

    /** Zap! The colours go wild for a moment (his controls stay as they are). */
    zap(player) {
      const runner = this.runner;
      this.effects.spawnBeam({ color: '#ff7ad9', fromX: runner.x, fromY: runner.y, toX: player.x, toY: player.y + player.height / 2, thickness: 0.08, lifetime: 0.35 });
      this.particles.burst(player.x, player.y + player.height / 2, 18, '#ff7ad9', 1.3, 0.6);
      document.body.classList.add('pixie-zap');
      runner.vividTimer = RUNNER_VIVID_SECONDS;
      Sfx.jellyZap();
    }

    /** A pixie dust puff falls from her hands. */
    dropPuff(x, y) {
      const puff = this.makeItem(this.quest.item || 'dust', x, y, this.puffs.length);
      puff.use = 'puff';
      puff.age = 0;
      this.puffs.push(puff);
      this.particles.burst(x, y, 10, '#ffffff', 0.8, 0.5);
      Sfx.skyWhistle();
    }

    /** Her falling puffs: caught in the air, or burst on whatever they land on (or lost down a pit). */
    updatePuffs(deltaSeconds, player) {
      const bodyY = player.y + player.height / 2;
      for (let i = this.puffs.length - 1; i >= 0; i--) {
        const puff = this.puffs[i];
        puff.age += deltaSeconds;
        puff.y -= PUFF_FALL_SPEED * deltaSeconds;
        puff.x += Math.sin(puff.age * 3 + puff.phase) * 0.4 * deltaSeconds;
        puff.mesh.position.set(puff.x, puff.y, puff.mesh.position.z);
        if (!player.isDefeated && Math.abs(puff.x - player.x) < PICKUP_REACH_X + 0.2 && Math.abs(puff.y - bodyY) < PICKUP_REACH_Y + 0.1) {
          this.particles.burst(puff.x, puff.y, 14, '#ffe066', 1.1, 0.5);
          Sfx.coin();
          this.removePuff(i);
          this.count();
          continue;
        }
        const below = this.terrain.surfaceBelow(puff.x, puff.y + 0.4, 0);
        if (below && puff.y <= below.top + 0.3) {
          // Too late: it bursts into wisps of dust
          this.effects.shatterCanvas(puff.sprite.canvas, puff.x, puff.y, PIXEL_SCALE);
          this.particles.burst(puff.x, below.top + 0.2, 16, '#ffffff', 1.1, 0.6);
          Sfx.trapPuff();
          this.removePuff(i);
        } else if (!below && puff.y < GROUND_Y - 6) {
          this.removePuff(i);
        }
      }
    }

    removePuff(index) {
      removeMesh(this.scene, this.puffs[index].mesh, { disposeGeometry: true });
      this.puffs[index].sprite.texture.dispose();
      this.puffs.splice(index, 1);
    }

    /** Where the runner is (for her speech bubble), or null. */
    runnerSpot() {
      return this.runner && this.runner.mesh.visible ? { x: this.runner.x, y: this.runner.y + 0.8 } : null;
    }

    dispose() {
      [...this.items, ...this.falling, ...this.puffs].forEach(item => {
        removeMesh(this.scene, item.mesh, { disposeGeometry: true });
        item.sprite.texture.dispose();
        if (item.arm) {
          item.arm.mesh.geometry.dispose();
          item.arm.mesh.material.dispose();
          item.arm.sprite.texture.dispose();
        }
      });
      this.stars.forEach(({ mesh }) => removeMesh(this.scene, mesh, { disposeGeometry: true }));
      if (this.starSprite) this.starSprite.texture.dispose();
      if (this.runner) {
        removeMesh(this.scene, this.runner.mesh, { disposeGeometry: true });
        this.runner.sprite.texture.dispose();
        this.runner.flapSprite.texture.dispose();
      }
      document.body.classList.remove('pixie-zap');
      if (Forest.LoveHaze) Forest.LoveHaze.clear();
      this.items = [];
      this.falling = [];
      this.puffs = [];
      this.stars = [];
      this.runner = null;
    }
  }

  Quests.KINDS = Object.freeze(Object.keys(KIND_NAMES));
  Forest.Quests = Quests;
})(window.Forest);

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
 *              rescue are just a trail to follow (the Crystal Queen's kisses)
 *   - hit:     strike `count` quest items with the sword (machines, beacons, anchors)
 *   - catch:   `total` pieces fall from the sky one after another; catch `count` of them before
 *              they hit the ground
 *   - pacifist: don't defeat a single `creature` (a monster kind) of the level
 *   - chase:   a runner (the Pixie Queen) flies round the boy, dropping the quest items as she
 *              goes; pick up `count` of them. She zaps him now and then (`zap` seconds apart:
 *              the colours go wild), flits round his head the whole way, and vanishes before the arena
 *
 * Every quest item may name its own picture (`item`), else the quest's. See Forest.QuestArt.
 */
(function (Forest) {
  const { PIXEL_SCALE, GROUND_Y } = Forest.Config;
  const { createSprite, createSpriteMesh, removeMesh } = Forest.Graphics;
  const Art = Forest.QuestArt;
  const Sfx = Forest.SoundEffects;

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
  /** The chase: where she starts, how fast she can fly, when she zaps. */
  const RUNNER_LEAD = 4;
  const RUNNER_MAX_SPEED = 13;
  const RUNNER_ZAP_RANGE = 11;
  const RUNNER_VIVID_SECONDS = 3;
  /** Seconds per wing beat (she flaps between two pictures). */
  const RUNNER_FLAP_SECONDS = 0.09;
  /** She's gone this far before the boss arena. */
  const RUNNER_EXIT_MARGIN = 3;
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
     * @param {function()} [options.onProgress] something counted
     * @param {function()} [options.onDone] the quest was just finished
     */
    constructor({ scene, particles, effects, terrain, level, natives = null, onProgress = () => {}, onDone = () => {} }) {
      this.scene = scene;
      this.particles = particles;
      this.effects = effects;
      this.terrain = terrain;
      this.level = level;
      this.natives = natives;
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
      if (!this.quest) return;
      const kind = this.quest.kind;
      // The level's quest items (a rescue's are a trail to follow)
      (level.questItems || []).forEach((spot, index) => {
        if (!Number.isFinite(spot.x) || !Number.isFinite(spot.y)) return;
        const key = Art.ITEMS[spot.item] ? spot.item : this.quest.item || (kind === 'rescue' ? 'kiss' : 'spice');
        this.items.push(this.makeItem(key, spot.x, GROUND_Y + spot.y, index));
      });
      if (kind === 'chase') {
        // Her stash isn't there until she drops it
        this.items.forEach(item => { item.mesh.visible = false; item.hidden = true; });
        this.runner = this.makeRunner();
      }
      this.need = this.neededCount();
      if (kind === 'catch') {
        this.spawned = 0;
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
      if (this.quest.kind === 'catch') return `${this.icon} ${this.got}/${this.need} (${this.total - this.spawned} TO COME)`;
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
        case 'chase': return `Chase her down and pick up ${this.need} ${art ? art.plural.toLowerCase() : 'drops'}`;
        default: return '';
      }
    }

    // ==========================================
    // Pieces
    // ==========================================
    makeItem(key, x, y, index) {
      const art = Art.ITEMS[key];
      // Garbage and robot parts come in many shapes; robot parts glow and are drawn bigger
      const sprite = createSprite(Art.pieceCanvas(key, index));
      const mesh = createSpriteMesh(sprite, PIXEL_SCALE * (art.scale || 1));
      mesh.position.set(x, y, ITEM_Z);
      this.scene.add(mesh);
      return { key, use: art.use, mesh, sprite, x, y, baseY: y, phase: index * 0.7, taken: false, hidden: false, glows: Boolean(art.glow) };
    }

    makeRunner() {
      const sprite = createSprite(Art.canvas('pixie'));
      const flapSprite = createSprite(Art.canvas('pixieFlap'));
      const mesh = createSpriteMesh(sprite, PIXEL_SCALE * 1.4);
      const startX = (this.level.playerStartX || 2) + RUNNER_LEAD;
      const y = this.surfaceTopAt(startX) + 2.4;
      mesh.position.set(startX, y, ITEM_Z + 0.01);
      this.scene.add(mesh);
      return {
        mesh, sprite, flapSprite, x: startX, y, velocityX: 0, facing: 1, flapTimer: 0, flapUp: true,
        flight: Math.random() * 10, zapTimer: Math.max(3, this.quest.zap || 8), gone: false, vividTimer: 0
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
        this.onDone();
      }
    }

    /** A native was talked to (or freed from the earth): one more rescued, signed... */
    onNativeReached(native) {
      if (!this.quest || this.quest.kind !== 'rescue' || !native.spot || !native.spot.quest || native.questCounted) return;
      if (native.isTrapped) return;
      native.questCounted = true;
      const star = this.stars.find(entry => entry.native === native);
      if (star) {
        removeMesh(this.scene, star.mesh, { disposeGeometry: true });
        this.stars = this.stars.filter(entry => entry !== star);
      }
      this.particles.burst(native.x, native.top + 1.2, 14, '#ffd84a', 1.2, 0.6);
      this.count();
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
        const half = (item.sprite.width * PIXEL_SCALE) / 2;
        const overlaps = Math.abs(item.x - area.centerX) < area.halfWidth + half
          && Math.abs(item.y - area.centerY) < area.halfHeight + (item.sprite.height * PIXEL_SCALE) / 2;
        if (!overlaps) return;
        item.taken = true;
        hits++;
        // Switched off: it goes dark and stops bobbing
        item.mesh.material.color.setRGB(0.4, 0.4, 0.45);
        this.particles.burst(item.x, item.y, 16, '#ffeaa7', 1.4, 0.5);
        this.particles.burst(item.x, item.y, 8, '#9ad0ff', 1, 0.4);
        Sfx.leverFlip();
        this.count();
      });
      return hits;
    }

    // ==========================================
    // Every frame
    // ==========================================
    update(deltaSeconds, player, { inArena = false } = {}) {
      if (!this.quest) return;
      this.time += deltaSeconds;
      const bodyY = player.y + player.height / 2;
      this.items.forEach(item => {
        if (item.hidden) return;
        if (item.dropping) {
          item.dropping.age += deltaSeconds;
          const t = Math.min(1, item.dropping.age / item.dropping.seconds);
          item.y = item.dropping.fromY + (item.baseY - item.dropping.fromY) * t * t;
          if (t >= 1) item.dropping = null;
        } else if (!item.taken || item.use === 'hit') {
          item.y = item.baseY + (item.taken ? 0 : Math.sin(this.time * BOB_SPEED + item.phase) * BOB_HEIGHT);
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
        } else if (item.use === 'trail' && Math.abs(item.x - player.x) < TRAIL_REACH && Math.abs(item.y - bodyY) < TRAIL_REACH + 0.6) {
          item.taken = true;
          item.fade = 1;
          this.particles.burst(item.x, item.y, 10, '#ff5a8a', 1, 0.5);
          Sfx.heal();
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
      this.stars.forEach(({ native, mesh }) => {
        mesh.position.y = native.top + 2.05 + Math.sin(this.time * 3 + native.x) * 0.08;
      });
      if (this.quest.kind === 'catch') this.updateCatch(deltaSeconds, player, inArena);
      if (this.runner) this.updateRunner(deltaSeconds, player);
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
     * The Pixie Queen buzzes round his head the whole way, teasing him: darting ahead and doubling
     * back, swooping up and down, flapping her wings and leaning into her turns. She drops her stash
     * as she flies over each spot, zaps the colours wild now and then, and is gone before the arena.
     */
    updateRunner(deltaSeconds, player) {
      const runner = this.runner;
      if (runner.gone) {
        if (runner.vividTimer > 0) {
          runner.vividTimer -= deltaSeconds;
          if (runner.vividTimer <= 0) document.body.classList.remove('pixie-zap');
        }
        return;
      }
      const exitX = this.level.arena.start - RUNNER_EXIT_MARGIN;
      // A looping path round his head (two waves each way, so it never quite repeats): mostly a
      // little ahead of him, now and then right behind him, from his shoulders to well over his head
      runner.flight += deltaSeconds;
      const t = runner.flight;
      const aroundX = 1.4 + Math.sin(t * 1.7) * 2.4 + Math.sin(t * 0.53 + 1) * 1.3;
      const aroundY = 0.7 + Math.cos(t * 2.3) * 0.75 + Math.sin(t * 0.81) * 0.55;
      const wantX = Math.min(exitX, player.x + aroundX);
      const wantY = player.y + player.height + aroundY;
      const lastX = runner.x;
      const pullX = (wantX - runner.x) * Math.min(1, deltaSeconds * 6);
      runner.x += Math.max(-RUNNER_MAX_SPEED * deltaSeconds, Math.min(RUNNER_MAX_SPEED * deltaSeconds, pullX));
      runner.y += (wantY - runner.y) * Math.min(1, deltaSeconds * 6);
      runner.velocityX = deltaSeconds > 0 ? (runner.x - lastX) / deltaSeconds : 0;
      if (Math.abs(runner.velocityX) > 0.6) runner.facing = Math.sign(runner.velocityX);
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
      runner.mesh.rotation.z = -Math.max(-0.4, Math.min(0.4, runner.velocityX * 0.05));
      if (Math.random() < deltaSeconds * 14) this.particles.burst(runner.x - runner.facing * 0.3, runner.y, 1, Math.random() < 0.5 ? '#ffd2f4' : '#ffe14d', 0.5, 0.6);
      // Her stash falls out as she flies over each spot (or just ahead of him, if she stays behind)
      this.items.forEach(item => {
        if (!item.hidden || (runner.x < item.x && player.x + 2 < item.x)) return;
        item.hidden = false;
        item.mesh.visible = true;
        item.dropping = { fromY: runner.y, age: 0, seconds: 0.6 };
        Sfx.wingFlutter();
      });
      // Zap! The colours go wild for a moment (his controls stay as they are)
      if (runner.vividTimer > 0) {
        runner.vividTimer -= deltaSeconds;
        if (runner.vividTimer <= 0) document.body.classList.remove('pixie-zap');
      }
      runner.zapTimer -= deltaSeconds;
      if (runner.zapTimer <= 0 && Math.abs(runner.x - player.x) < RUNNER_ZAP_RANGE && !player.isDefeated) {
        runner.zapTimer = Math.max(3, this.quest.zap || 8);
        this.effects.spawnBeam({ color: '#ff7ad9', fromX: runner.x, fromY: runner.y, toX: player.x, toY: player.y + player.height / 2, thickness: 0.08, lifetime: 0.35 });
        this.particles.burst(player.x, player.y + player.height / 2, 18, '#ff7ad9', 1.3, 0.6);
        document.body.classList.add('pixie-zap');
        runner.vividTimer = RUNNER_VIVID_SECONDS;
        Sfx.jellyZap();
        if (this.onZap) this.onZap();
      }
      // Gone, just before the arena, in a puff of glitter
      if (player.x > exitX - 2) {
        runner.gone = true;
        runner.mesh.visible = false;
        this.particles.burst(runner.x, runner.y, 30, '#ff7ad9', 1.6, 0.8);
        this.particles.burst(runner.x, runner.y, 20, '#ffe14d', 1.2, 0.7);
        this.items.filter(item => item.hidden).forEach(item => {
          item.hidden = false;
          item.mesh.visible = true;
          item.dropping = { fromY: runner.y, age: 0, seconds: 0.6 };
        });
      }
    }

    /** Where the runner is (for her speech bubble), or null. */
    runnerSpot() {
      return this.runner && !this.runner.gone ? { x: this.runner.x, y: this.runner.y + 0.6 } : null;
    }

    dispose() {
      [...this.items, ...this.falling].forEach(item => {
        removeMesh(this.scene, item.mesh, { disposeGeometry: true });
        item.sprite.texture.dispose();
      });
      this.stars.forEach(({ mesh }) => removeMesh(this.scene, mesh, { disposeGeometry: true }));
      if (this.starSprite) this.starSprite.texture.dispose();
      if (this.runner) {
        removeMesh(this.scene, this.runner.mesh, { disposeGeometry: true });
        this.runner.sprite.texture.dispose();
        this.runner.flapSprite.texture.dispose();
      }
      document.body.classList.remove('pixie-zap');
      this.items = [];
      this.falling = [];
      this.stars = [];
      this.runner = null;
    }
  }

  Quests.KINDS = Object.freeze(Object.keys(KIND_NAMES));
  Forest.Quests = Quests;
})(window.Forest);

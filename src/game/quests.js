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
 *   - chase:   a runner (the Pixie Queen) stays ahead of the boy, dropping the quest items as she
 *              goes; pick up `count` of them. She zaps him now and then (`zap` seconds apart:
 *              colours go wild and left and right swap round), and vanishes before the arena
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
  /** Falling pieces (catch): seconds between them, and how fast they fall. */
  const CATCH_INTERVAL = [2.2, 3.6];
  const CATCH_FALL_SPEED = 2.6;
  /** The chase: how far ahead the runner keeps, how fast she can go, when she zaps. */
  const RUNNER_LEAD = 6;
  const RUNNER_MAX_SPEED = 7.5;
  const RUNNER_ZAP_RANGE = 11;
  const RUNNER_ZAP_DIZZY_SECONDS = 5;
  const RUNNER_VIVID_SECONDS = 3;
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
        this.catchTimer = 3;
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
      const sprite = createSprite(Art.canvas(key));
      const mesh = createSpriteMesh(sprite, PIXEL_SCALE);
      mesh.position.set(x, y, ITEM_Z);
      this.scene.add(mesh);
      return { key, use: art.use, mesh, sprite, x, y, baseY: y, phase: index * 0.7, taken: false, hidden: false };
    }

    makeRunner() {
      const sprite = createSprite(Art.canvas('pixie'));
      const mesh = createSpriteMesh(sprite, PIXEL_SCALE * 1.4);
      const startX = (this.level.playerStartX || 2) + RUNNER_LEAD;
      const y = this.surfaceTopAt(startX) + 1.4;
      mesh.position.set(startX, y, ITEM_Z + 0.01);
      this.scene.add(mesh);
      return { mesh, sprite, x: startX, y, zapTimer: Math.max(3, this.quest.zap || 8), gone: false, vividTimer: 0 };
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

    /** Garbage raining down ahead of him (catch). */
    updateCatch(deltaSeconds, player, inArena) {
      if (!inArena && !player.isDefeated && this.spawned < this.total) {
        this.catchTimer -= deltaSeconds;
        if (this.catchTimer <= 0) {
          this.catchTimer = Forest.MathUtils.randomBetween(...CATCH_INTERVAL);
          const x = player.x + Forest.MathUtils.randomBetween(1.5, 6);
          const piece = this.makeItem(this.quest.item || 'garbage', x, player.y + 7, this.spawned);
          piece.use = 'catch';
          this.falling.push(piece);
          this.spawned++;
          Sfx.skyWhistle();
          this.onProgress();
        }
      }
      for (let i = this.falling.length - 1; i >= 0; i--) {
        const piece = this.falling[i];
        piece.y -= CATCH_FALL_SPEED * deltaSeconds;
        piece.mesh.position.y = piece.y;
        piece.mesh.rotation.z += deltaSeconds * 2;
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

    /** The Pixie Queen keeps ahead of him, drops her stash, zaps him, and is gone before the arena. */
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
      const wantX = Math.min(exitX, Math.max(runner.x, player.x + RUNNER_LEAD));
      const step = Math.min(RUNNER_MAX_SPEED * deltaSeconds, Math.abs(wantX - runner.x));
      runner.x += Math.sign(wantX - runner.x) * step;
      const hover = this.surfaceTopAt(runner.x) + 1.4 + Math.sin(this.time * 4) * 0.25;
      runner.y += (hover - runner.y) * Math.min(1, deltaSeconds * 4);
      runner.mesh.position.set(runner.x, runner.y, runner.mesh.position.z);
      runner.mesh.scale.x = wantX >= runner.x ? 1 : -1;
      if (Math.random() < deltaSeconds * 8) this.particles.burst(runner.x, runner.y, 1, '#ffd2f4', 0.6, 0.5);
      // Her stash falls out as she flies over each spot
      this.items.forEach(item => {
        if (!item.hidden || runner.x < item.x) return;
        item.hidden = false;
        item.mesh.visible = true;
        item.dropping = { fromY: runner.y, age: 0, seconds: 0.6 };
        Sfx.wingFlutter();
      });
      // Zap!
      if (runner.vividTimer > 0) {
        runner.vividTimer -= deltaSeconds;
        if (runner.vividTimer <= 0) document.body.classList.remove('pixie-zap');
      }
      runner.zapTimer -= deltaSeconds;
      if (runner.zapTimer <= 0 && Math.abs(runner.x - player.x) < RUNNER_ZAP_RANGE && !player.isDefeated) {
        runner.zapTimer = Math.max(3, this.quest.zap || 8);
        this.effects.spawnBeam({ color: '#ff7ad9', fromX: runner.x, fromY: runner.y, toX: player.x, toY: player.y + player.height / 2, thickness: 0.08, lifetime: 0.35 });
        this.particles.burst(player.x, player.y + player.height / 2, 18, '#ff7ad9', 1.3, 0.6);
        player.makeDizzy(RUNNER_ZAP_DIZZY_SECONDS);
        document.body.classList.add('pixie-zap');
        runner.vividTimer = RUNNER_VIVID_SECONDS;
        Sfx.jellyZap();
        if (this.onZap) this.onZap();
      }
      // Gone, just before the arena, in a puff of glitter
      if (runner.x >= exitX - 0.05 && player.x > exitX - RUNNER_LEAD - 2) {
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

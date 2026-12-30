/**
 * What makes a dome harder: its impediments, picked per level in the level editor, each with a
 * setting or two:
 *
 *   "impediments": [{ "kind": "darkness", "radius": 3.2 }, { "kind": "airTimer", "seconds": 300 }]
 *
 * They come on top of the world's own rules (the desert's sandstorm, the ice, the moon's gravity).
 * One marked `untilQuest` stops once the level's quest is done (the Silent Moon's asteroid machine,
 * the Clockwork Citadel's wind machine). None of them follow the boy into the boss arena, except
 * darkness (dimmer there) and the cracked bowl's air.
 *
 * See KINDS for every kind and its settings (the level editor builds its panel from it).
 */
(function (Forest) {
  const { PIXEL_SCALE, GROUND_Y } = Forest.Config;
  const { createSprite, createSpriteMesh, removeMesh } = Forest.Graphics;
  const { randomBetween, clamp } = Forest.MathUtils;
  const Sfx = Forest.SoundEffects;

  /**
   * Every impediment: its name in the editor, its settings ([default, step, what it means]) and
   * whether it can stop with the quest.
   */
  const KINDS = {
    gusts: { label: 'Gusts of wind', settings: { strength: [1, 0.1, 'how hard they push'], interval: [5, 0.5, 'seconds between gusts'] } },
    headwind: { label: 'Headwind + grit storm', settings: { strength: [1, 0.1, 'how hard it pushes back'], bothWays: [0, 1, '1: turns round after every blast (0: always against him)'] } },
    darkness: { label: 'Darkness (lamps light it up; in the dungeon, braziers)', settings: { radius: [3.2, 0.1, 'light around Scott'] } },
    heat: { label: 'Heat (stand in the shade of ledges)', settings: { seconds: [14, 1, 'seconds in the sun until he slows'] } },
    sinkingSand: { label: 'Sinking sand (keep moving)', settings: { seconds: [2.5, 0.1, 'seconds standing still until he sinks'] } },
    ice: { label: 'Slippery floors', settings: {} },
    lowGravity: { label: 'Low gravity', settings: { gravity: [0.55, 0.05, 'share of normal gravity'] } },
    fireballs: { label: 'Fireball rain', settings: { interval: [2.6, 0.1, 'seconds between fireballs'] } },
    asteroids: { label: 'Asteroid rain', settings: { interval: [2.2, 0.1, 'seconds between asteroids'] } },
    underwater: { label: 'Underwater + air bubbles', settings: { seconds: [30, 5, 'seconds of air in a full tank'], bubble: [10, 1, 'seconds of air per bubble'], every: [4, 0.5, 'seconds between bubbles'] } },
    airTimer: { label: 'Air runs out', settings: { seconds: [300, 10, 'seconds of air'], heartEvery: [60, 5, 'then a heart lost every N seconds'] } },
    hallucination: { label: 'Hallucinations (tick "fake" on ledges)', settings: { strength: [1, 0.1, 'how wobbly'], cycle: [24, 1, 'seconds from one colour drift to the next'] } },
    glitch: { label: 'Glitching ledges (tick "glitch") + time skips', settings: { period: [3.2, 0.1, 'seconds per flicker'], skip: [16, 1, 'seconds between time skips (0: none)'], high: [0.45, 0.05, 'share of them that drop him from high up, where there is room (0 to 1)'], buried: [0.3, 0.05, 'share of them that leave him stuck in the ground (0 to 1)'] } },
    resonance: { label: 'Shattering ledges on the beat (tick "shatter")', settings: { period: [4, 0.1, 'seconds per beat'] } },
    reversed: { label: 'Reversed controls now and then', settings: { interval: [18, 1, 'seconds between'], seconds: [5, 0.5, 'seconds reversed'] } },
    thieves: { label: 'Thieving robot birds', settings: { interval: [14, 1, 'seconds between thieves'] } },
    spotlights: { label: 'Camera spotlights (a clone of Scott attacks)', settings: { interval: [10, 1, 'seconds between sweeps'] } },
    silentFilm: { label: 'Silent film (no sound, flicker)', settings: { interval: [6, 0.5, 'seconds between flickers'] } },
    spatula: { label: 'Giant spatula sweeps', settings: { interval: [12, 1, 'seconds between sweeps'] } },
    caramel: { label: 'Sticky floors (tick "sticky" on ground)', settings: {} },
    bassDrop: { label: 'Bass drops throw you back or forward', settings: { interval: [8, 0.5, 'seconds between drops'] } },
    quakes: { label: 'Earthquakes (the hammer robot pounds the ground)', settings: { interval: [12, 0.5, 'seconds between hammer blows'], stumble: [0.8, 0.1, 'seconds he staggers when on his feet'] } },
    calm: { label: 'Just no world hazard (any impediment turns off its own wind / bombs)', settings: {} }
  };

  /** The headwind blows in blasts this long, with lulls this long between them. */
  const HEADWIND_BLAST_SECONDS = 4.5;
  const HEADWIND_LULL_SECONDS = 4;

  /**
   * Underwater air: big bubbles rise from the floor near him, this far off, this fast, and pop after
   * this long. Out of air, he loses a heart every AIR_HEART_SECONDS.
   */
  const BUBBLE_DISTANCE = [1.5, 5];
  const BUBBLE_RISE_SPEED = 0.6;
  const BUBBLE_LIFE_SECONDS = 7;
  const AIR_HEART_SECONDS = 8;

  /**
   * A robot bird makes two passes at him, each a big arc: down from high up, level at his chest, and
   * back up on the other side, where it turns over for the second pass. It follows him until this long
   * before the lowest point, then keeps its course: a jump or a change of pace dodges it. After the
   * second pass it fades away as it climbs.
   */
  const THIEF_SWOOPS = 2;
  const THIEF_REACH = 8;
  const THIEF_TURN_RADIUS = 0.8;
  const THIEF_ARC_RATE = 1.3;
  const THIEF_COMMIT_ANGLE = Math.PI / 2 - THIEF_ARC_RATE * 0.5;
  const THIEF_GRAB_END_ANGLE = Math.PI / 2 + 0.2;

  /** The giant spatula: how big its picture is drawn, and how high his feet must be to clear it. */
  const SPATULA_SCALE = 1.05;
  const SPATULA_HIT_HEIGHT = 0.6;

  /**
   * An earthquake rumbles this long before the hammer lands. The blow itself takes this long to come
   * down, the hammer stays on the ground a moment, then is heaved up again.
   */
  const QUAKE_WARNING_SECONDS = 1.1;
  const HAMMER_FALL_SECONDS = 0.12;
  const HAMMER_DOWN_SECONDS = 0.6;
  const HAMMER_HEAVE_SECONDS = 1.4;
  /** A hammer blow knocks him back about this far, wherever he is. */
  const QUAKE_KNOCKBACK = 1;
  /** A camera's light reaches him when his feet are no more than this below the first surface it falls on (standing on it). */
  const LIT_FEET = 0.15;

  /** Kinds that can stop once the quest is done (a tick in the editor). */
  /** Impediments that send a creature after him. */
  const CREATURE_KINDS = ['thieves', 'spotlights'];
  const STOPPABLE = ['quakes', 'gusts', 'headwind', 'darkness', 'fireballs', 'asteroids', 'thieves', 'spotlights', 'spatula', 'bassDrop', 'reversed', 'glitch', 'resonance', 'hallucination', 'silentFilm'];
  /** These can stay on in the boss fight too (`inArena`, ticked in the level editor); the rest stop there. */
  const ARENA_KEEPABLE = ['heat'];

  /** A big pixel bubble of air. */
  function paintAirBubble() {
    const size = 12;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext('2d');
    const center = (size - 1) / 2;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const distance = Math.hypot(x - center, y - center);
        if (distance > 5.8) continue;
        context.fillStyle = distance > 4.4 ? '#e6faff' : 'rgba(150,220,255,0.45)';
        context.fillRect(x, y, 1, 1);
      }
    }
    context.fillStyle = '#ffffff';
    [[3, 3], [4, 3], [3, 4]].forEach(([x, y]) => context.fillRect(x, y, 1, 1));
    return canvas;
  }

  /** Of every hallucination cycle, this share shows the dome's real colours, untouched. */
  const REAL_COLORS_SHARE = 0.5;

  /** A time skip that goes wrong lets him out this high above the ground... */
  const SKIP_DROP_HEIGHT = 8;
  /** ...but never this close to a gate, which he could sail over from up there. */
  const SKIP_GATE_DISTANCE = 22;

  /** Or it leaves him stuck in the ground, for this many blows of the sword. */
  const SKIP_BURIED_HITS = 3;
  /** Not where a trap, a gate or the edge of a pit is this close, as he can't get away. */
  const BURIED_CLEARANCE = 2.5;
  const BURIED_EDGE = 0.9;

  /** The loose earth heaped up round him when he's stuck in the ground. */
  function makeMoundCanvas() {
    const rows = [
      '......dd............dd......',
      '...ddllldd..dd...ddlllddd...',
      '.ddllmmmlldddlddddlmmmmllldd',
      'dlmmmdmmmmmllmmmmmmmdmmmmmld',
      'dmmkmmmmdmmmmmmdmmmmmmkmmmmd'
    ];
    const colors = { d: '#5a3a22', l: '#9a6a42', m: '#7a5232', k: '#2a1a0e' };
    const canvas = document.createElement('canvas');
    canvas.width = rows[0].length;
    canvas.height = rows.length;
    const context = canvas.getContext('2d');
    rows.forEach((row, y) => [...row].forEach((key, x) => {
      if (!colors[key]) return;
      context.fillStyle = colors[key];
      context.fillRect(x, y, 1, 1);
    }));
    return canvas;
  }

  /** How far a lamp and a brazier light up a dark dome (world units). */
  const LAMP_LIGHT = 3;
  const BRAZIER_LIGHT = 5;

  /** An impediment with every setting filled in. */
  function withDefaults(entry) {
    const kind = KINDS[entry.kind];
    const full = { ...entry };
    Object.entries(kind.settings).forEach(([key, [fallback]]) => {
      if (!Number.isFinite(full[key])) full[key] = fallback;
    });
    return full;
  }

  /** Where a point of the level is on the screen (CSS pixels), through the game's camera. */
  function toScreen(camera, canvas, point) {
    const rect = canvas.getBoundingClientRect();
    const width = camera.right - camera.left;
    const height = camera.top - camera.bottom;
    return {
      x: rect.left + ((point.x - (camera.position.x + camera.left)) / width) * rect.width,
      y: rect.top + (((camera.position.y + camera.top) - point.y) / height) * rect.height,
      unit: rect.width / width
    };
  }

  class Impediments {
    /**
     * @param {object} c everything they need
     * @param {object} c.level the level (its impediments, lamps, arena, id)
     * @param {THREE.Scene} c.scene
     * @param {THREE.OrthographicCamera} c.camera
     * @param {HTMLCanvasElement} c.canvas
     * @param {object} c.world the game world (terrain, levelPhysics, projectiles)
     * @param {object} c.particles
     * @param {object} c.effects
     * @param {function(string, number, number, string=)} c.say floating text
     * @param {function(number, number)} c.shake shake the screen (magnitude, seconds)
     * @param {function(): boolean} [c.isBoySafe] he's where no monster attacks (see Natives.havenOf)
     * @param {function(number, number): boolean} [c.isMonsterNear] is a monster close to this spot?
     * @param {function(number, number): number} [c.depthShiftAt] see LevelScenery
     * @param {function(number)} c.spawnGhost a clone of the boy drops in near x
     * @param {function(): (string|null)} c.steal a robot bird takes something; returns what (or null)
     * @param {function(string)} c.giveBack and he gets it back
     */
    constructor(c) {
      this.c = c;
      this.level = c.level;
      this.list = (Array.isArray(c.level.impediments) ? c.level.impediments : [])
        .filter(entry => entry && KINDS[entry.kind])
        .map(withDefaults);
      this.time = 0;
      this.questDone = false;
      this.shove = 0;
      this.state = {};
      this.meshes = [];
      this.lamps = [];
      this.makeLamps();
      this.list.forEach(entry => this.start(entry));
    }

    has(kind) {
      return this.list.some(entry => entry.kind === kind && this.isOn(entry));
    }

    get(kind) {
      return this.list.find(entry => entry.kind === kind);
    }

    /** Still going (one that stops with the quest stops once it's done). */
    isOn(entry) {
      return !(entry.untilQuest && this.questDone);
    }

    /** These set the wind themselves (the leaves and background follow it). */
    get controlsWind() {
      return Boolean(this.get('gusts') || this.get('headwind') || this.get('calm'));
    }

    /**
     * A level with impediments of its own has those instead of the world's own hazard (its wind or
     * falling bombs), so the two never pile up. Wind they stopped (the wind machine switched off)
     * stays stopped: the world's own wind doesn't start up instead.
     */
    get replacesWorldHazard() {
      return this.list.length > 0;
    }

    /** The quest is done: impediments that wait for it stop. */
    onQuestDone({ quiet = false } = {}) {
      this.questDone = true;
      this.list.forEach(entry => {
        if (!entry.untilQuest) return;
        this.stop(entry);
        if (quiet) return;
        this.c.say('IT STOPPED!', this.c.player.x, this.c.player.y + 2.2, '#9ad0ff');
      });
    }

    /** The air left in the dome (it goes on running out from there) and what the birds hold or dropped, for a checkpoint. */
    snapshot() {
      const { air, heartTimer, thieves = [], drops = [] } = this.state;
      return { air: this.has('airTimer') ? air : undefined, heartTimer, loot: [...thieves, ...drops].map(({ loot }) => loot).filter(Boolean) };
    }

    restore({ air, heartTimer }) {
      if (air === undefined) return;
      this.state.air = air;
      this.state.heartTimer = heartTimer;
    }

    // ==========================================
    // Start and stop
    // ==========================================
    start(entry) {
      const { world, canvas } = this.c;
      const s = this.state;
      switch (entry.kind) {
        case 'darkness':
          s.dark = this.makeOverlayCanvas('impediment-dark');
          break;
        case 'headwind':
          s.grit = this.makeGrit();
          break;
        case 'heat':
          s.heat = 0;
          this.makeShade();
          break;
        case 'sinkingSand':
          s.sinkSeconds = 0;
          break;
        case 'underwater':
          s.air = entry.seconds;
          s.bubbleTimer = 0;
          s.bubbles = [];
          s.airBubbleTimer = 1.5;
          break;
        case 'airTimer':
          s.air = entry.seconds;
          s.heartTimer = entry.heartEvery;
          break;
        case 'hallucination':
          document.body.classList.add('hallucinating');
          document.body.style.setProperty('--wobble', String(entry.strength));
          break;
        case 'glitch':
          world.terrain.setFlicker('glitch', entry.period);
          s.trail = [];
          s.skipTimer = entry.skip;
          break;
        case 'resonance':
          world.terrain.setFlicker('shatter', entry.period);
          break;
        case 'silentFilm':
          if (Forest.Music && Forest.Music.setQuiet) Forest.Music.setQuiet('silentFilm', true);
          s.flickerTimer = entry.interval;
          s.flicker = this.makeOverlayCanvas('impediment-flicker');
          break;
        case 'thieves':
          s.thiefTimer = entry.interval / 2;
          s.thieves = [];
          break;
        case 'spotlights':
          s.spotTimer = entry.interval / 2;
          s.spots = [];
          break;
        case 'quakes':
          s.quakeTimer = entry.interval;
          s.sinceBlow = 99;
          break;
        case 'spatula':
          s.spatulaTimer = entry.interval;
          s.spatulas = [];
          break;
        case 'bassDrop':
          s.bassTimer = entry.interval;
          break;
        case 'reversed':
          s.reverseTimer = entry.interval;
          break;
        case 'fireballs':
        case 'asteroids':
          s[`${entry.kind}Timer`] = entry.interval;
          break;
        default:
          break;
      }
      void canvas;
    }

    stop(entry) {
      const s = this.state;
      switch (entry.kind) {
        case 'darkness':
          if (s.dark) s.dark.element.remove();
          s.dark = null;
          break;
        case 'headwind':
        case 'gusts':
          if (s.grit) s.grit.remove();
          s.grit = null;
          // Stopped (the wind machine is off): still air from now on
          this.c.world.levelPhysics.windSpeed = 0;
          break;
        case 'heat':
          (s.shadeMarks || []).forEach(mark => {
            removeMesh(this.c.scene, mark.awningMesh, { disposeGeometry: true });
            removeMesh(this.c.scene, mark.shadowMesh, { disposeGeometry: true });
            mark.awningSprite.texture.dispose();
            mark.shadowSprite.texture.dispose();
          });
          s.shadeMarks = [];
          break;
        case 'hallucination':
          document.body.classList.remove('hallucinating');
          break;
        case 'glitch':
        case 'resonance':
          this.dropMesh(s.mound);
          s.mound = null;
          this.c.world.terrain.setFlicker(null);
          break;
        case 'silentFilm':
          if (Forest.Music && Forest.Music.setQuiet) Forest.Music.setQuiet('silentFilm', false);
          if (s.flicker) s.flicker.element.remove();
          s.flicker = null;
          break;
        case 'thieves':
          (s.thieves || []).forEach(thief => { this.dropMesh(thief.mesh); this.dropMesh(thief.lootMesh); });
          (s.drops || []).forEach(drop => this.dropMesh(drop.mesh));
          s.thieves = [];
          s.drops = [];
          break;
        case 'spotlights':
          (s.spots || []).forEach(spot => { this.dropMesh(spot.mesh); this.dropMesh(spot.beam); });
          s.spots = [];
          break;
        case 'underwater':
          (s.bubbles || []).forEach(bubble => this.dropMesh(bubble.mesh));
          s.bubbles = [];
          break;
        case 'spatula':
          (s.spatulas || []).forEach(spatula => this.dropMesh(spatula.mesh));
          s.spatulas = [];
          break;
        default:
          break;
      }
    }

    makeOverlayCanvas(className) {
      const element = document.createElement('canvas');
      element.className = `impediment-overlay ${className}`;
      document.body.append(element);
      return { element, context: element.getContext('2d') };
    }

    makeGrit() {
      const element = document.createElement('div');
      element.className = 'impediment-grit';
      document.body.append(element);
      return element;
    }

    /** The lights of a dark dome (placed in the level editor), standing where they were put: lamps, or in the dungeon its braziers. */
    makeLamps() {
      const lamps = Array.isArray(this.level.lamps) ? this.level.lamps : [];
      if (!lamps.length) return;
      const Art = Forest.LevelSprites;
      const isBrazier = this.level.theme === 'dungeon';
      this.lampFrames = isBrazier
        ? Array.from({ length: Art.BRAZIER_FRAME_COUNT }, (_, frame) => createSprite(Art.createBrazier(frame)))
        : [createSprite(Forest.QuestArt.canvas('lamp'))];
      this.lampRadius = isBrazier ? BRAZIER_LIGHT : LAMP_LIGHT;
      const scale = PIXEL_SCALE * (isBrazier ? 1.4 : 1.3);
      const height = this.lampFrames[0].height * scale;
      lamps.forEach((spot, index) => {
        if (!Number.isFinite(spot.x)) return;
        const y = GROUND_Y + (Number.isFinite(spot.y) ? spot.y : 0);
        const mesh = createSpriteMesh(this.lampFrames[index % this.lampFrames.length], scale);
        mesh.position.set(spot.x, y + height / 2, 0.19);
        this.c.scene.add(mesh);
        this.lamps.push({ x: spot.x, y: y + height * 0.85, mesh, frame: index % this.lampFrames.length, timer: 0 });
      });
    }

    /** The braziers' fires flicker, each on its own clock, never the same frame twice. */
    flickerLamps(deltaSeconds) {
      const count = this.lampFrames ? this.lampFrames.length : 0;
      if (count < 2) return;
      this.lamps.forEach(lamp => {
        lamp.timer -= deltaSeconds;
        if (lamp.timer > 0) return;
        lamp.timer = randomBetween(0.08, 0.16);
        lamp.frame = (lamp.frame + 1 + Math.floor(Math.random() * (count - 1))) % count;
        lamp.mesh.material.map = this.lampFrames[lamp.frame].texture;
      });
    }

    addMesh(canvasKey, scale, z = 0.4) {
      return this.addCanvasMesh(Forest.QuestArt.canvas(canvasKey), scale, z);
    }

    addCanvasMesh(canvas, scale, z = 0.4) {
      const sprite = createSprite(canvas);
      const mesh = createSpriteMesh(sprite, PIXEL_SCALE * scale);
      mesh.position.z = z;
      mesh.userData.sprite = sprite;
      this.c.scene.add(mesh);
      return mesh;
    }

    dropMesh(mesh) {
      if (!mesh) return;
      removeMesh(this.c.scene, mesh, { disposeGeometry: true });
      if (mesh.userData.sprite) mesh.userData.sprite.texture.dispose();
    }

    // ==========================================
    // Every frame
    // ==========================================
    /**
     * @param {number} deltaSeconds
     * @param {object} player
     * @param {{inArena:boolean, paused?:boolean}} where
     */
    update(deltaSeconds, player, { inArena = false } = {}) {
      this.time += deltaSeconds;
      this.flickerLamps(deltaSeconds);
      const { world } = this.c;
      const physics = world.levelPhysics;
      const active = !player.isDefeated && !player.isInPortal;
      // Rules that last: gravity, ice, how fast he can go
      physics.speedScale = 1;
      if (this.has('lowGravity')) physics.gravityScale = Math.min(physics.baseGravityScale ?? 1, this.get('lowGravity').gravity);
      if (this.has('ice')) physics.slippery = true;
      if (this.has('underwater')) {
        physics.gravityScale = (physics.baseGravityScale ?? 1) * 0.6;
        physics.speedScale *= 0.75;
      }
      this.list.forEach(entry => {
        if (!this.isOn(entry)) return;
        const handler = this[`update_${entry.kind}`];
        // Robot birds and cloning cameras leave him alone on the first natives' ground, like any monster
        const letBe = CREATURE_KINDS.includes(entry.kind) && this.c.isBoySafe && this.c.isBoySafe();
        if (handler) handler.call(this, entry, deltaSeconds, player, { inArena, active: active && !letBe });
      });
      // A shove (gust, bass drop) carries him along, dying away
      if (this.shove && active) {
        player.shoveBy(this.shove * deltaSeconds);
        this.shove *= Math.pow(0.08, deltaSeconds);
        if (Math.abs(this.shove) < 0.05) this.shove = 0;
      }
      this.updateMeters(player);
    }

    update_gusts(entry, deltaSeconds, player, { inArena, active }) {
      const s = this.state;
      const physics = this.c.world.levelPhysics;
      s.gustDirection = s.gustDirection || (Math.random() < 0.5 ? -1 : 1);
      const cycle = (this.time % entry.interval) / entry.interval;
      // A gust builds and dies away in the middle of every interval
      const strength = inArena || !active ? 0 : Math.max(0, Math.sin(cycle * Math.PI * 2)) ** 2;
      if (cycle < 0.02) s.gustDirection = Math.random() < 0.5 ? -1 : 1;
      physics.windSpeed = s.gustDirection * strength * 3.2 * entry.strength;
      // On the ground a gust only slows him when he walks into it: it never moves him while he stands
      // still (that looked like a stuck button). In the air it carries him (see Player, windSpeed).
      if (player.isGrounded && player.velocityX * physics.windSpeed < 0 && Math.abs(player.velocityX) > 0.2) {
        player.shoveBy(physics.windSpeed * 0.35 * deltaSeconds);
      }
      if (strength > 0.6 && Math.random() < deltaSeconds * 10) {
        this.c.particles.burst(player.x - s.gustDirection * 3, player.y + randomBetween(0.3, 2.5), 1, '#e8f4ff', 1.2, 0.5);
      }
    }

    /**
     * The wind machine's headwind comes in blasts: a few seconds of hard wind that builds and dies
     * away (HEADWIND_BLAST_SECONDS), then a lull with just a breeze (HEADWIND_LULL_SECONDS) to make
     * some ground in.
     */
    update_headwind(entry, deltaSeconds, player, { inArena, active }) {
      const physics = this.c.world.levelPhysics;
      const blowing = !inArena && active;
      const period = HEADWIND_BLAST_SECONDS + HEADWIND_LULL_SECONDS;
      const cycle = this.time % period;
      // Against him (to the left), or with `bothWays` every other blast to the right
      const direction = entry.bothWays && Math.floor(this.time / period) % 2 ? 1 : -1;
      const blast = cycle < HEADWIND_BLAST_SECONDS ? Math.sin((cycle / HEADWIND_BLAST_SECONDS) * Math.PI) : 0;
      const force = blowing ? (0.15 + 0.85 * Math.min(1, blast * 1.4)) * entry.strength : 0;
      physics.windSpeed = direction * 2 * force;
      // Walking into it is slow going; walking with one that blows both ways is quick
      // (only while he walks into it: standing still he stays put, so it never looks like a stuck button)
      if (blowing && Math.abs(player.velocityX) > 0.2 && (entry.bothWays || player.velocityX > 0)) {
        player.shoveBy(direction * 1.1 * force * deltaSeconds);
      }
      if (this.state.grit) {
        this.state.grit.style.opacity = String(Math.min(0.85, 0.6 * force));
        this.state.grit.style.animationDirection = direction > 0 ? 'reverse' : 'normal';
      }
    }

    update_darkness(entry, deltaSeconds, player, { inArena }) {
      const dark = this.state.dark;
      if (!dark) return;
      const { camera, canvas } = this.c;
      const { element, context } = dark;
      if (element.width !== window.innerWidth || element.height !== window.innerHeight) {
        element.width = window.innerWidth;
        element.height = window.innerHeight;
      }
      context.globalCompositeOperation = 'source-over';
      context.clearRect(0, 0, element.width, element.height);
      context.fillStyle = `rgba(4, 3, 10, ${inArena ? 0.55 : 0.93})`;
      context.fillRect(0, 0, element.width, element.height);
      context.globalCompositeOperation = 'destination-out';
      const light = (point, radius, flicker = 0) => {
        const spot = toScreen(camera, canvas, point);
        const r = radius * spot.unit * (1 + flicker);
        const gradient = context.createRadialGradient(spot.x, spot.y, r * 0.15, spot.x, spot.y, r);
        gradient.addColorStop(0, 'rgba(0,0,0,1)');
        gradient.addColorStop(0.6, 'rgba(0,0,0,0.8)');
        gradient.addColorStop(1, 'rgba(0,0,0,0)');
        context.fillStyle = gradient;
        context.beginPath();
        context.arc(spot.x, spot.y, r, 0, Math.PI * 2);
        context.fill();
      };
      light({ x: player.x, y: player.y + player.height * 0.6 }, entry.radius);
      this.lamps.forEach(lamp => light(lamp, this.lampRadius, Math.sin(this.time * 9 + lamp.x) * 0.04));
      // A warm glow over the lamps
      context.globalCompositeOperation = 'source-over';
      this.lamps.forEach(lamp => {
        const spot = toScreen(camera, canvas, lamp);
        const r = this.lampRadius * 0.73 * spot.unit;
        const gradient = context.createRadialGradient(spot.x, spot.y, 0, spot.x, spot.y, r);
        gradient.addColorStop(0, 'rgba(255, 216, 74, 0.22)');
        gradient.addColorStop(1, 'rgba(255, 216, 74, 0)');
        context.fillStyle = gradient;
        context.fillRect(spot.x - r, spot.y - r, r * 2, r * 2);
      });
    }

    /**
     * The ledges that give shade from the heat: those ticked "shade" in the level editor, each
     * with an awning and a patch of shadow under it so it's plain where the cool spots are. A level
     * that ticks none keeps the old rule: every ledge gives shade (and none is marked).
     */
    makeShade() {
      const s = this.state;
      const platforms = this.c.world.terrain.platforms;
      const ticked = platforms.filter(platform => platform.isShade && !platform.isFake);
      s.shadeLedges = ticked.length ? ticked : platforms.filter(platform => !platform.isFake);
      s.shadeMarks = ticked.map(platform => this.makeShadeMark(platform));
    }

    /** A striped awning hanging under a shade ledge and the shadow it throws down to the floor. */
    makeShadeMark(platform) {
      const { scene } = this.c;
      // The awning: red and cream stripes with a scalloped edge
      const columns = Math.max(8, Math.round(platform.width / PIXEL_SCALE));
      const awningCanvas = document.createElement('canvas');
      awningCanvas.width = columns;
      awningCanvas.height = 5;
      const awning = awningCanvas.getContext('2d');
      for (let x = 0; x < columns; x++) {
        const stripe = Math.floor(x / 3) % 2 === 0 ? '#d8463a' : '#f6e7c4';
        awning.fillStyle = '#5a2a12';
        awning.fillRect(x, 0, 1, 1);
        awning.fillStyle = stripe;
        awning.fillRect(x, 1, 1, 3);
        if (x % 4 !== 3) awning.fillRect(x, 4, 1, 1);
      }
      const awningSprite = createSprite(awningCanvas);
      const awningMesh = createSpriteMesh(awningSprite, PIXEL_SCALE);
      scene.add(awningMesh);
      // The shadow: see-through brown, deeper towards the floor, darkest where it lies on the floor
      const shadowCanvas = document.createElement('canvas');
      shadowCanvas.width = 16;
      shadowCanvas.height = 32;
      const shadow = shadowCanvas.getContext('2d');
      for (let y = 0; y < 32; y++) {
        for (let x = 0; x < 16; x++) {
          const edge = x === 0 || x === 15 ? 0.45 : x === 1 || x === 14 ? 0.75 : 1;
          const alpha = (y >= 30 ? 0.5 : 0.12 + 0.2 * (y / 30)) * edge;
          shadow.fillStyle = `rgba(48, 20, 6, ${alpha.toFixed(3)})`;
          shadow.fillRect(x, y, 1, 1);
        }
      }
      const shadowSprite = createSprite(shadowCanvas);
      const shadowMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
        map: shadowSprite.texture, transparent: true, depthWrite: false
      }));
      scene.add(shadowMesh);
      const mark = { platform, awningMesh, awningSprite, shadowMesh, shadowSprite };
      this.placeShadeMark(mark);
      return mark;
    }

    /** Keep a shade mark under its ledge (moving ledges carry theirs along). */
    placeShadeMark(mark) {
      const { platform, awningMesh, awningSprite, shadowMesh } = mark;
      const visible = !platform.isGone;
      const centerX = (platform.left + platform.right) / 2;
      const underside = platform.top - 0.45;
      const awningHeight = awningSprite.height * PIXEL_SCALE;
      awningMesh.position.set(centerX, underside - awningHeight / 2 + 0.06, 0.16);
      awningMesh.visible = visible;
      // The shade reaches this far down (see update_heat), and no further than the floor below (a
      // crate standing in it doesn't cut it short: it falls behind the crate)
      const floor = Math.max(this.c.world.terrain.fixedTopBelow(centerX, underside) ?? -Infinity, platform.top - 7);
      const height = Math.max(0.1, underside - floor);
      shadowMesh.scale.set(platform.right - platform.left + 0.2, height, 1);
      shadowMesh.position.set(centerX, floor + height / 2, 0.15);
      shadowMesh.visible = visible;
    }

    /** Out in the sun the heat builds up; in the shade of a ledge it cools off. Too hot: he slows down. */
    update_heat(entry, deltaSeconds, player, { inArena, active }) {
      const s = this.state;
      (s.shadeMarks || []).forEach(mark => this.placeShadeMark(mark));
      // (In the boss fight only when it's set to stay on there)
      if (!active || (inArena && !entry.inArena)) {
        s.heat = Math.max(0, s.heat - deltaSeconds / 3);
        return;
      }
      const shaded = s.shadeLedges.some(platform => !platform.isGone
        && player.x > platform.left - 0.1 && player.x < platform.right + 0.1
        && platform.top > player.y + 1.4 && platform.top < player.y + 7);
      s.heat = clamp(s.heat + (shaded ? -deltaSeconds / 2.5 : deltaSeconds / entry.seconds), 0, 1);
      if (s.heat >= 1) {
        this.c.world.levelPhysics.speedScale *= 0.55;
        if (Math.random() < deltaSeconds * 4) this.c.particles.burst(player.x, player.y + player.height, 1, '#ffb347', 0.4, 0.6);
        if (!s.warned) {
          s.warned = true;
          this.c.say('TOO HOT! FIND SHADE!', player.x, player.y + 2.2, '#ffb347');
        }
      } else if (s.heat < 0.6) {
        s.warned = false;
      }
    }

    /** Standing still on soft ground: he sinks, then loses a heart and scrambles out. */
    update_sinkingSand(entry, deltaSeconds, player, { inArena, active }) {
      const s = this.state;
      const surface = player.groundSurface;
      const still = active && !inArena && player.isGrounded && surface && surface.isGround && Math.abs(player.velocityX) < 0.4;
      if (!still) {
        s.sinkSeconds = Math.max(0, s.sinkSeconds - deltaSeconds * 2);
        return;
      }
      s.sinkSeconds += deltaSeconds;
      if (Math.random() < deltaSeconds * 12) this.c.particles.burst(player.x + randomBetween(-0.3, 0.3), player.y + 0.05, 1, '#e3c16f', 0.5, 0.4);
      if (s.sinkSeconds > entry.seconds * 0.5 && !s.sinkWarned) {
        s.sinkWarned = true;
        this.c.say('SINKING!', player.x, player.y + 2, '#e3c16f');
      }
      if (s.sinkSeconds >= entry.seconds) {
        s.sinkSeconds = 0;
        s.sinkWarned = false;
        player.takeDamage(1, player.x - player.facing, 'Sinking sand');
        this.c.particles.burst(player.x, player.y, 18, '#e3c16f', 1.4, 0.6);
      }
    }

    update_fireballs(entry, deltaSeconds, player, where) {
      this.rain(entry, deltaSeconds, player, where, 'fireballsTimer', {});
    }

    update_asteroids(entry, deltaSeconds, player, where) {
      this.rain(entry, deltaSeconds, player, where, 'asteroidsTimer', { trail: ['#d8d0c8', '#9a948c', '#6a645c'], tint: 0xb0a898 });
    }

    /**
     * The hammer robot's earthquakes: a rumble to warn him, then the blow shakes the world and
     * knocks him back, whether he's on the ground, up on a ledge or in the air. On his feet he
     * staggers too (not on a crumbling ledge, which would drop away under him).
     */
    update_quakes(entry, deltaSeconds, player, { inArena, active }) {
      const s = this.state;
      s.sinceBlow += deltaSeconds;
      if (!active || inArena) return;
      s.quakeTimer -= deltaSeconds;
      if (s.quakeTimer <= QUAKE_WARNING_SECONDS) {
        if (!s.quakeWarned) {
          s.quakeWarned = true;
          this.c.say('RUMBLE...', player.x, player.y + 2.4, '#ffd84a');
          Sfx.crumble();
        }
        this.c.shake(0.05, 0.1);
      }
      if (s.quakeTimer > 0) return;
      s.quakeTimer = entry.interval * randomBetween(0.85, 1.15);
      s.quakeWarned = false;
      s.sinceBlow = 0;
      this.c.shake(0.35, 0.8);
      Sfx.slamImpact();
      // Dust jumps off the ground all around him
      for (let offset = -8; offset <= 9; offset += 1.4) {
        const x = player.x + offset + randomBetween(-0.5, 0.5);
        const floor = this.c.world.terrain.floorBelow(x, player.y + 1);
        if (Number.isFinite(floor)) this.c.particles.burst(x, floor + 0.1, 4, '#c8c4bc', 1, 0.6);
      }
      this.quakeKnockback(entry, player);
    }

    quakeKnockback(entry, player) {
      const surface = player.groundSurface;
      const onFeet = player.isGrounded && surface;
      let distance = QUAKE_KNOCKBACK;
      if (onFeet) {
        if (!surface.isCrumbly) player.stumble(entry.stumble);
        // From his feet he's never thrown into a pit: only as far as there's something under him
        const floor = x => this.c.world.terrain.floorBelow(x, player.y + 0.3);
        while (distance > 0 && !Number.isFinite(floor(player.x - player.facing * (distance + 0.3)))) distance -= 0.1;
      }
      this.c.say('WHOA!', player.x, player.y + 2.2, '#ff5a5a');
      // (A shove fades at 0.08 a second: this speed carries him `distance` in all)
      if (distance > 0) this.shove = -player.facing * distance * -Math.log(0.08);
    }

    /** How high the robot holds its hammer (0 to 1, see Forest.Quests.setHammer). */
    get hammerLift() {
      const s = this.state;
      const idle = Forest.RobotArt.IDLE_LIFT;
      if (!this.has('quakes')) return idle;
      if (s.sinceBlow < HAMMER_FALL_SECONDS) return 1 - s.sinceBlow / HAMMER_FALL_SECONDS;
      if (s.sinceBlow < HAMMER_DOWN_SECONDS) return 0;
      // Winding up for the next blow: all the way back
      if (s.quakeTimer < QUAKE_WARNING_SECONDS) return idle + (1 - idle) * clamp(1 - s.quakeTimer / QUAKE_WARNING_SECONDS, 0, 1);
      return idle * clamp((s.sinceBlow - HAMMER_DOWN_SECONDS) / HAMMER_HEAVE_SECONDS, 0, 1);
    }

    /** Fireballs or asteroids raining down near him, with a mark where each one lands. */
    rain(entry, deltaSeconds, player, { inArena, active }, timerKey, style) {
      if (!active || inArena) return;
      this.state[timerKey] -= deltaSeconds;
      if (this.state[timerKey] > 0) return;
      this.state[timerKey] = entry.interval * randomBetween(0.7, 1.3) * Forest.Difficulty.current.spawnIntervalScale;
      const headingX = player.x + player.velocityX * 1.5;
      const targetX = Math.random() < 0.35 ? headingX + randomBetween(-1, 1) : player.x + randomBetween(-4, 8);
      const { camera } = this.c;
      this.c.world.projectiles.launchFireball(targetX + randomBetween(-3, 3), camera.position.y + camera.top + 1, targetX, GROUND_Y + 0.3,
        1.5, 1, { marker: '#ff3b3b', ...style });
      Sfx.skyWhistle();
    }

    /** Underwater: slow and floaty, and his air runs out unless he keeps catching the big bubbles. */
    update_underwater(entry, deltaSeconds, player, { active }) {
      const s = this.state;
      if (!active) return;
      s.bubbleTimer -= deltaSeconds;
      if (s.bubbleTimer <= 0) {
        s.bubbleTimer = randomBetween(0.3, 0.9);
        this.c.particles.burst(player.x + player.facing * 0.2, player.y + player.height * 0.95, 1, '#bfeaff', 0.3, 1.2);
      }
      s.airBubbleTimer -= deltaSeconds;
      if (s.airBubbleTimer <= 0) {
        s.airBubbleTimer = entry.every * randomBetween(0.8, 1.2);
        this.releaseBubble(player);
      }
      this.updateBubbles(entry, deltaSeconds, player);
      const wasLow = s.air <= entry.seconds * 0.25;
      this.loseAir(entry, deltaSeconds, player, { heartEvery: AIR_HEART_SECONDS });
      if (!wasLow && s.air > 0 && s.air <= entry.seconds * 0.25) this.c.say('LOW AIR!', player.x, player.y + 2.2, '#ff5a5a');
    }

    /** A bubble of air comes up from the floor near him, mostly on the side he's facing. */
    releaseBubble(player) {
      const s = this.state;
      const side = Math.random() < 0.75 ? player.facing : -player.facing;
      const x = player.x + side * randomBetween(...BUBBLE_DISTANCE);
      const floor = this.c.world.terrain.floorBelow(x, player.y + 4);
      // (Over a pit, or a long way down, it comes by at his own height so he can still reach it)
      const y = (Number.isFinite(floor) ? Math.max(floor, player.y - 1) : player.y - 0.5) + 0.5;
      this.airBubbleCanvas = this.airBubbleCanvas || paintAirBubble();
      const mesh = this.addCanvasMesh(this.airBubbleCanvas, 1.25, 0.42);
      mesh.position.set(x, y, 0.42);
      s.bubbles.push({ x, y, age: 0, phase: Math.random() * 6, mesh });
      if (!s.toldAboutBubbles) {
        s.toldAboutBubbles = true;
        this.c.say('CATCH THE BUBBLES FOR AIR!', player.x, player.y + 2.6, '#bfeaff');
      }
    }

    updateBubbles(entry, deltaSeconds, player) {
      const s = this.state;
      const bodyY = player.y + player.height / 2;
      for (let i = s.bubbles.length - 1; i >= 0; i--) {
        const bubble = s.bubbles[i];
        bubble.age += deltaSeconds;
        bubble.y += BUBBLE_RISE_SPEED * deltaSeconds;
        const x = bubble.x + Math.sin(this.time * 2.4 + bubble.phase) * 0.12;
        bubble.mesh.position.set(x, bubble.y, bubble.mesh.position.z);
        const caught = Math.abs(x - player.x) < 0.65 && Math.abs(bubble.y - bodyY) < 0.95;
        if (!caught && bubble.age < BUBBLE_LIFE_SECONDS) continue;
        this.c.particles.burst(x, bubble.y, caught ? 14 : 5, '#bfeaff', caught ? 1.2 : 0.6, 0.5);
        if (caught) {
          const gained = Math.round(Math.min(entry.seconds - s.air, entry.bubble));
          s.air = Math.min(entry.seconds, s.air + entry.bubble);
          if (gained > 0) this.c.say(`+${gained}s AIR`, player.x, player.y + 2.2, '#9ad0ff');
          Sfx.coin();
        }
        this.dropMesh(bubble.mesh);
        s.bubbles.splice(i, 1);
      }
    }

    update_airTimer(entry, deltaSeconds, player, { inArena, active }) {
      // Reaching the boss in time is what counts: the clock stops in the arena
      if (inArena || !active) return;
      this.loseAir(entry, deltaSeconds, player, entry);
    }

    loseAir(entry, deltaSeconds, player, { heartEvery }) {
      const s = this.state;
      if (s.air > 0) {
        s.air = Math.max(0, s.air - deltaSeconds);
        if (s.air === 0) {
          s.heartTimer = heartEvery;
          this.c.say('OUT OF AIR!', player.x, player.y + 2.2, '#9ad0ff');
          player.takeDamage(1, player.x - player.facing, 'No air');
        }
        return;
      }
      s.heartTimer = (s.heartTimer ?? heartEvery) - deltaSeconds;
      if (s.heartTimer <= 0) {
        s.heartTimer = heartEvery;
        player.takeDamage(1, player.x - player.facing, 'No air');
      }
    }

    /**
     * The picture sways all the time; the colours are the real ones for half of each cycle, then
     * drift slowly away and back, one way round the colour wheel and the next time the other.
     */
    update_hallucination(entry) {
      const cycles = this.time / Math.max(4, entry.cycle);
      const drifted = Math.max(0, (cycles % 1) - REAL_COLORS_SHARE) / (1 - REAL_COLORS_SHARE);
      const drift = Math.sin(drifted * Math.PI) ** 2;
      const way = Math.floor(cycles) % 2 ? -1 : 1;
      document.body.style.setProperty('--color-drift', (drift * entry.strength).toFixed(4));
      document.body.style.setProperty('--color-way', String(way));
      document.body.style.setProperty('--wobble-phase', String(Math.sin(this.time * 1.3) * entry.strength));
    }

    /** Is there still something to stand on at this spot (its ledge may have blinked out or moved on)? */
    isFirm({ x, y }) {
      const below = this.c.world.terrain.surfaceBelow(x, y + 0.1, 0.1);
      return Boolean(below) && Math.abs(below.top - y) < 0.3;
    }

    /** Can he drop onto this spot from high up: open air above solid ground, no gate near? */
    canDropOnto({ x, y }) {
      const below = this.c.world.terrain.surfaceBelow(x, y + SKIP_DROP_HEIGHT, 0.4);
      return Boolean(below) && Boolean(below.isGround) && Math.abs(below.top - y) < 0.3
        && !(this.level.doors || []).some(door => Math.abs(door.x - x) < SKIP_GATE_DISTANCE);
    }

    /** Can he be left stuck in the ground here: solid earth, and nothing about that would hurt him? */
    canBuryAt({ x, y }) {
      const below = this.c.world.terrain.surfaceBelow(x, y + 0.1, 0.1);
      if (!below || !below.isGround || below.isSticky) return false;
      if (x - below.left < BURIED_EDGE || below.right - x < BURIED_EDGE) return false;
      const isClear = ({ x: left, width = 0 }) => x < left - BURIED_CLEARANCE || x > left + width + BURIED_CLEARANCE;
      const { traps = [], specialTraps = [], doors = [] } = this.level;
      return [...traps, ...specialTraps, ...doors].every(isClear) && !(this.c.isMonsterNear && this.c.isMonsterNear(x, y));
    }

    /** The heap of earth round him while he's stuck in it, smaller with every blow. */
    updateMound(player) {
      const s = this.state;
      if (!player.isBuried) {
        this.dropMesh(s.mound);
        s.mound = null;
        return;
      }
      if (!s.mound) s.mound = this.addCanvasMesh(makeMoundCanvas(), 1.1, 0.31);
      const size = 0.55 + 0.45 * (player.buriedHits / player.buriedMaxHits);
      s.mound.scale.set(size, size, 1);
      s.mound.position.set(player.x, player.y + (5 * PIXEL_SCALE * 1.1 * size) / 2 - 0.04, 0.31);
    }

    /**
     * Every now and then he's snapped back to where he stood a couple of seconds ago. Sometimes the
     * rift gets the height wrong: he drops onto that spot from way up, or is stuck in the ground
     * there until he digs himself out with the sword.
     */
    update_glitch(entry, deltaSeconds, player, { inArena, active }) {
      const s = this.state;
      this.updateMound(player);
      if (!entry.skip || !active || inArena || player.isBuried) return;
      s.trail.push({ time: this.time, x: player.x, y: player.y, grounded: player.isGrounded });
      while (s.trail.length && s.trail[0].time < this.time - 3) s.trail.shift();
      s.skipTimer -= deltaSeconds;
      if (s.skipTimer > 0) return;
      const spots = s.trail.filter(point => point.grounded && this.time - point.time >= 2 && this.isFirm(point));
      if (!spots.length) return; // nowhere firm to put him just now: as soon as there is
      s.skipTimer = entry.skip * randomBetween(0.8, 1.2);
      const chance = Math.random();
      const highSpot = chance < entry.high ? spots.find(point => this.canDropOnto(point)) : null;
      const isBurying = chance >= entry.high && chance < entry.high + entry.buried;
      const earthSpot = isBurying ? spots.find(point => this.canBuryAt(point)) : null;
      const back = highSpot || earthSpot || spots[0];
      this.c.particles.burst(player.x, player.y + 0.7, 16, '#b38bff', 1.3, 0.5);
      player.x = back.x;
      player.y = back.y;
      player.velocityX = 0;
      player.velocityY = 0;
      if (highSpot) {
        player.y += SKIP_DROP_HEIGHT;
        player.dropFromAir();
      }
      if (earthSpot) player.bury(SKIP_BURIED_HITS, this.c.depthShiftAt ? this.c.depthShiftAt(back.x, back.y) : 0);
      this.c.particles.burst(player.x, player.y + 0.7, 16, '#6af0ff', 1.3, 0.5);
      this.c.say(highSpot ? 'WHY AM I UP HERE?!' : earthSpot ? 'STUCK! DIG WITH THE SWORD!' : '...WAIT, AGAIN?', player.x, player.y + 2.2, '#b38bff');
      document.body.classList.remove('time-skip');
      void document.body.offsetWidth;
      document.body.classList.add('time-skip');
      s.trail = [];
    }

    update_reversed(entry, deltaSeconds, player, { inArena, active }) {
      if (!active || inArena) return;
      this.state.reverseTimer -= deltaSeconds;
      if (this.state.reverseTimer > 0) return;
      this.state.reverseTimer = entry.interval;
      player.makeDizzy(entry.seconds);
      this.c.say('LEFT IS RIGHT!', player.x, player.y + 2.2, '#ff7ad9');
    }

    /**
     * Robot birds dive at him and fly off with something; hit one before it's gone to get it back.
     * Each gets two swoops: dodge both and it's gone.
     */
    update_thieves(entry, deltaSeconds, player, { inArena, active }) {
      const s = this.state;
      if (active && !inArena) {
        s.thiefTimer -= deltaSeconds;
        if (s.thiefTimer <= 0) {
          s.thiefTimer = entry.interval * randomBetween(0.8, 1.2);
          const { camera } = this.c;
          const mesh = this.addMesh('robobird', 1.3, 0.45);
          const bodyY = player.y + player.height * 0.6;
          const reach = Math.min(camera.position.x + camera.right + 1 - player.x, THIEF_REACH);
          const fromY = camera.position.y + camera.top + 1;
          mesh.position.set(player.x + reach, fromY, 0.45);
          s.thieves.push({
            mesh, x: player.x + reach, y: fromY, phase: 'swoop', loot: null, age: 0, swoop: 1,
            angle: 0, side: 1, reach, height: fromY - bodyY, aimX: player.x, aimY: bodyY
          });
          Sfx.swoopScreech();
        }
      }
      for (let i = s.thieves.length - 1; i >= 0; i--) {
        const thief = s.thieves[i];
        thief.age += deltaSeconds;
        const lastX = thief.x;
        if (thief.phase === 'swoop' || thief.phase === 'turn') {
          if (this.flyThief(thief, deltaSeconds, player)) {
            this.dropMesh(thief.mesh);
            s.thieves.splice(i, 1);
            continue;
          }
          const distance = Math.hypot(player.x - thief.x, player.y + player.height * 0.6 - thief.y);
          if (thief.phase === 'swoop' && thief.angle < THIEF_GRAB_END_ANGLE && distance < 0.6 && active) {
            thief.loot = this.c.steal();
            thief.phase = 'flee';
            // It flies off with the thing dangling from its claws
            if (thief.loot) thief.lootMesh = this.addCanvasMesh(this.lootCanvas(thief.loot), 1, 0.44);
            this.c.say(thief.loot ? `STOLEN: ${thief.loot.toUpperCase()}!` : 'NOTHING TO STEAL!', player.x, player.y + 2.2, '#ff5a5a');
            Sfx.wingFlutter();
          }
        } else {
          thief.x += 4 * deltaSeconds;
          thief.y += 3.5 * deltaSeconds;
        }
        thief.mesh.position.set(thief.x, thief.y, 0.45);
        // (The picture faces right)
        if (thief.x !== lastX) thief.mesh.scale.x = thief.x < lastX ? -1 : 1;
        if (thief.lootMesh) thief.lootMesh.position.set(thief.x - 0.1, thief.y - 0.45 + Math.sin(thief.age * 12) * 0.04, 0.44);
        if (thief.phase === 'flee' && thief.y > this.c.camera.position.y + this.c.camera.top + 2) {
          this.dropMesh(thief.mesh);
          this.dropMesh(thief.lootMesh);
          s.thieves.splice(i, 1);
        }
      }
      this.updateDroppedLoot(deltaSeconds, player);
    }

    /**
     * Moves a robot bird along its arcs, which are drawn around the point it's aiming at.
     * Returns true once it has flown its last one.
     */
    flyThief(thief, deltaSeconds, player) {
      const isLocked = thief.phase === 'swoop' && thief.angle > THIEF_COMMIT_ANGLE && thief.angle < THIEF_GRAB_END_ANGLE;
      if (!isLocked) {
        thief.aimSpeed = player.velocityX;
        const follow = 1 - Math.exp(-6 * deltaSeconds);
        thief.aimX += (player.x - thief.aimX) * follow;
        thief.aimY += (player.y + player.height * 0.6 - thief.aimY) * follow;
      }
      // (The aim keeps his pace, so running straight on isn't enough to dodge it)
      thief.aimX += thief.aimSpeed * deltaSeconds;

      if (thief.phase === 'turn') {
        // Over the top and back down, towards him
        thief.angle += (THIEF_ARC_RATE * thief.height / THIEF_TURN_RADIUS) * deltaSeconds;
        if (thief.angle < Math.PI) {
          thief.x = thief.aimX + thief.side * (thief.reach + THIEF_TURN_RADIUS * (1 + Math.cos(thief.angle)));
          thief.y = thief.aimY + thief.height + THIEF_TURN_RADIUS * Math.sin(thief.angle);
          return false;
        }
        thief.phase = 'swoop';
        thief.angle = 0;
        Sfx.swoopScreech();
      } else {
        thief.angle += THIEF_ARC_RATE * deltaSeconds;
      }

      const isLast = thief.swoop >= THIEF_SWOOPS;
      if (thief.angle >= Math.PI) {
        if (isLast) return true;
        thief.swoop++;
        thief.phase = 'turn';
        thief.angle = 0;
        thief.side *= -1;
        thief.reach -= THIEF_TURN_RADIUS * 2;
        thief.x = thief.aimX + thief.side * (thief.reach + THIEF_TURN_RADIUS * 2);
        thief.y = thief.aimY + thief.height;
        return false;
      }
      // The way up ends inside the picture, so he sees it turn
      if (thief.angle > Math.PI / 2 && !thief.isClimbSet) {
        thief.isClimbSet = true;
        thief.height = Math.max(3, thief.height - 2.5);
      }
      thief.x = thief.aimX + thief.side * thief.reach * Math.cos(thief.angle);
      thief.y = thief.aimY + thief.height * (1 - Math.sin(thief.angle));
      if (isLast) thief.mesh.material.opacity = clamp((Math.PI - thief.angle) / 0.7, 0, 1);
      return false;
    }

    /** What a robot bird carries off: a piece of the quest (a robot part) or a coin. */
    lootCanvas(loot) {
      const quest = this.level.quest;
      if (loot !== 'coin' && quest && Forest.QuestArt.ITEMS[quest.item]) {
        return Forest.QuestArt.pieceCanvas(quest.item, Math.floor(Math.random() * 9));
      }
      if (!this.coinCanvas) {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 8;
        const context = canvas.getContext('2d');
        ['..kkkk..', '.kyyyyk.', 'kyylyyyk', 'kylyyyok', 'kyyyyyok', 'kyyyyook', '.kyoook.', '..kkkk..'].forEach((row, y) => {
          [...row].forEach((code, x) => {
            const color = { k: '#6b3d00', y: '#ffcc2e', l: '#fff4b0', o: '#e0901a' }[code];
            if (!color) return;
            context.fillStyle = color;
            context.fillRect(x, y, 1, 1);
          });
        });
        this.coinCanvas = canvas;
      }
      return this.coinCanvas;
    }

    /**
     * Things knocked out of a robot bird's claws: they fall to the floor and wait there, bobbing,
     * until he picks them up again (one that falls into a pit is gone).
     */
    updateDroppedLoot(deltaSeconds, player) {
      const drops = this.state.drops || [];
      for (let i = drops.length - 1; i >= 0; i--) {
        const drop = drops[i];
        drop.age += deltaSeconds;
        if (!drop.landed) {
          drop.velocityY -= 18 * deltaSeconds;
          drop.y += drop.velocityY * deltaSeconds;
          const below = this.c.world.terrain.surfaceBelow(drop.x, drop.y + 0.4, 0);
          if (below && drop.y - 0.25 <= below.top && drop.velocityY < 0) {
            drop.landed = true;
            drop.floorY = below.top + 0.3;
            this.c.particles.burst(drop.x, below.top, 6, '#fff27a', 0.6, 0.4);
          } else if (!below && drop.y < GROUND_Y - 6) {
            this.dropMesh(drop.mesh);
            drops.splice(i, 1);
            continue;
          }
        }
        if (drop.landed) drop.y = drop.floorY + Math.sin(drop.age * 3) * 0.06;
        drop.mesh.position.set(drop.x, drop.y, 0.27);
        const bodyY = player.y + player.height / 2;
        if (drop.age > 0.3 && !player.isDefeated && Math.abs(drop.x - player.x) < 0.7 && Math.abs(drop.y - bodyY) < 1) {
          this.c.giveBack(drop.loot);
          this.c.say('GOT IT BACK!', drop.x, drop.y + 0.8, '#9aff9a');
          this.c.particles.burst(drop.x, drop.y, 12, '#9aff9a', 1, 0.5);
          Sfx.coin();
          this.dropMesh(drop.mesh);
          drops.splice(i, 1);
        }
      }
    }

    /**
     * The sword: a robot bird struck lets go of what it took, which falls to the floor for him to
     * pick up again. @returns {number} how many were hit
     */
    hitInArea(area) {
      const thieves = this.state.thieves || [];
      let hits = 0;
      for (let i = thieves.length - 1; i >= 0; i--) {
        const thief = thieves[i];
        if (Math.abs(thief.x - area.centerX) > area.halfWidth + 0.4 || Math.abs(thief.y - area.centerY) > area.halfHeight + 0.4) continue;
        hits++;
        this.c.particles.burst(thief.x, thief.y, 16, '#c8d2e0', 1.4, 0.5);
        this.c.effects.shatterCanvas(Forest.QuestArt.canvas('robobird'), thief.x, thief.y, PIXEL_SCALE * 1.3);
        Sfx.crateBreak();
        if (thief.loot) {
          this.state.drops = this.state.drops || [];
          const mesh = thief.lootMesh || this.addCanvasMesh(this.lootCanvas(thief.loot), 1, 0.27);
          this.state.drops.push({ mesh, loot: thief.loot, x: thief.x, y: thief.y - 0.4, velocityY: 3, age: 0, landed: false });
          this.c.say('IT DROPPED IT!', thief.x, thief.y + 0.8, '#9aff9a');
        }
        this.dropMesh(thief.mesh);
        thieves.splice(i, 1);
      }
      return hits;
    }

    /** Spotlights sweep the deck; caught in one, a clone of him (Forest.ScottClone) drops in to fight him. */
    update_spotlights(entry, deltaSeconds, player, { inArena, active }) {
      const s = this.state;
      const { camera } = this.c;
      if (active && !inArena) {
        s.spotTimer -= deltaSeconds;
        if (s.spotTimer <= 0) {
          s.spotTimer = entry.interval * randomBetween(0.8, 1.2);
          const direction = Math.random() < 0.5 ? -1 : 1;
          const mesh = this.addMesh('camera', 1.4, 0.46);
          const beam = this.makeBeamMesh();
          const x = player.x + direction * -4;
          s.spots.push({ mesh, beam, x, direction, age: 0, caught: false, topY: camera.position.y + camera.top - 0.8 });
          Sfx.timerTick();
        }
      }
      // The light stops at the first ledge, ground or gate top under the camera: what's below it is in the dark
      const { terrain } = this.c.world;
      for (let i = s.spots.length - 1; i >= 0; i--) {
        const spot = s.spots[i];
        spot.age += deltaSeconds;
        spot.x += spot.direction * 2.6 * deltaSeconds;
        const stop = terrain.surfaceBelow(spot.x, spot.topY);
        const floorY = stop ? stop.top : Math.min(player.y, spot.topY - 0.5);
        spot.mesh.position.set(spot.x, spot.topY, 0.46);
        spot.mesh.scale.x = spot.direction;
        const height = spot.topY - floorY;
        spot.beam.position.set(spot.x, floorY + height / 2, 0.44);
        spot.beam.scale.set(1.6, Math.max(0.5, height), 1);
        spot.beam.material.opacity = 0.18 + Math.sin(this.time * 20) * 0.04;
        // He's filmed only with nothing between him and the camera (not sheltering under a ledge)
        const overHim = terrain.surfaceBelow(player.x, spot.topY);
        const inLight = !overHim || player.y >= overHim.top - LIT_FEET;
        if (!spot.caught && active && Math.abs(player.x - spot.x) < 0.8 && inLight) {
          spot.caught = true;
          spot.beam.material.color.setHex(0xff3b3b);
          this.c.say('REPLAY!', player.x, player.y + 2.2, '#ff3b3b');
          this.c.spawnGhost(player.x + spot.direction * 3);
          Sfx.newSpecies();
        }
        if (spot.age > 6) {
          this.dropMesh(spot.mesh);
          this.dropMesh(spot.beam);
          s.spots.splice(i, 1);
        }
      }
    }

    makeBeamMesh() {
      const geometry = new THREE.PlaneGeometry(1, 1);
      const material = new THREE.MeshBasicMaterial({ color: 0xfff6b0, transparent: true, opacity: 0.2, depthWrite: false });
      const mesh = new THREE.Mesh(geometry, material);
      this.c.scene.add(mesh);
      return mesh;
    }

    /** The old film blinks to black now and then. */
    update_silentFilm(entry, deltaSeconds) {
      const s = this.state;
      s.flickerTimer -= deltaSeconds;
      if (!s.flicker) return;
      const { element, context } = s.flicker;
      if (element.width !== window.innerWidth || element.height !== window.innerHeight) {
        element.width = window.innerWidth;
        element.height = window.innerHeight;
      }
      context.clearRect(0, 0, element.width, element.height);
      if (s.flickerTimer <= 0) {
        s.flickerTimer = entry.interval * randomBetween(0.7, 1.3);
        s.blackout = 0.35;
      }
      if (s.blackout > 0) {
        s.blackout -= deltaSeconds;
        context.fillStyle = 'rgba(0,0,0,0.92)';
        context.fillRect(0, 0, element.width, element.height);
      }
    }

    /** A giant spatula sweeps along just above the floor: jump it! */
    update_spatula(entry, deltaSeconds, player, { inArena, active }) {
      const s = this.state;
      const { camera } = this.c;
      if (active && !inArena) {
        s.spatulaTimer -= deltaSeconds;
        if (s.spatulaTimer <= 0) {
          s.spatulaTimer = entry.interval * randomBetween(0.8, 1.2);
          const mesh = this.addMesh('spatula', SPATULA_SCALE, 0.47);
          const x = camera.position.x + camera.right + 4;
          const ground = player.isGrounded ? player.y : this.c.world.terrain.groundTopAt(player.x);
          const floor = Number.isFinite(ground) ? ground : player.y;
          const { width, height } = mesh.userData.sprite.canvas;
          mesh.position.set(x, floor + (height * PIXEL_SCALE * SPATULA_SCALE) / 2, 0.47);
          s.spatulas.push({ mesh, x, floor, halfLength: (width * PIXEL_SCALE * SPATULA_SCALE) / 2, warn: 0.9, hit: false });
          this.c.say('SPATULA! JUMP!', player.x, player.y + 2.4, '#ffd84a');
          Sfx.trapWhoosh();
        }
      }
      for (let i = s.spatulas.length - 1; i >= 0; i--) {
        const spatula = s.spatulas[i];
        if (spatula.warn > 0) {
          spatula.warn -= deltaSeconds;
          continue;
        }
        spatula.x -= 14 * deltaSeconds;
        spatula.mesh.position.x = spatula.x;
        const { halfLength } = spatula;
        if (!spatula.hit && active && Math.abs(player.x - spatula.x) < halfLength && player.y < spatula.floor + SPATULA_HIT_HEIGHT) {
          spatula.hit = true;
          player.takeDamage(1, spatula.x + halfLength, 'Giant spatula');
        }
        if (spatula.x < camera.position.x + camera.left - 6) {
          this.dropMesh(spatula.mesh);
          s.spatulas.splice(i, 1);
        }
      }
    }

    /**
     * The bass drops: a shockwave throws him backwards or forwards, he can't tell which (unless he's
     * in the air). Never forwards into a pit: backwards then.
     */
    update_bassDrop(entry, deltaSeconds, player, { inArena, active }) {
      const s = this.state;
      if (!active || inArena) return;
      s.bassTimer -= deltaSeconds;
      if (s.bassTimer <= 1.2 && !s.bassWarned) {
        s.bassWarned = true;
        this.c.say('BASS DROP INCOMING!', player.x, player.y + 2.4, '#ff7ad9');
      }
      if (s.bassTimer > 0) return;
      s.bassTimer = entry.interval * randomBetween(0.85, 1.15);
      s.bassWarned = false;
      this.c.effects.spawnRing({ color: '#ff7ad9', x: player.x, y: player.y + 0.4, fromScale: 0.5, toScale: 9, lifetime: 0.5 });
      Sfx.slamImpact();
      if (!player.isGrounded) return;
      const speed = 9;
      const reach = speed / -Math.log(0.08) + 0.3; // (as far as a shove of this speed carries him)
      const isSafeAhead = [0.25, 0.5, 0.75, 1].every(share => Number.isFinite(
        this.c.world.terrain.floorBelow(player.x + player.facing * reach * share, player.y + 0.3)));
      const isForward = isSafeAhead && Math.random() < 0.5;
      this.shove = (isForward ? 1 : -1) * player.facing * speed;
    }

    // ==========================================
    // The meters on screen (heat, air)
    // ==========================================
    updateMeters(player) {
      const s = this.state;
      const rows = [];
      if (this.get('heat') && s.heat > 0.02) rows.push({ label: '🔥', value: s.heat, color: s.heat >= 1 ? '#ff4a2a' : '#ffb347' });
      const air = this.get('airTimer') || this.get('underwater');
      if (air) rows.push({ label: air.kind === 'underwater' ? 'AIR' : '🫧', value: s.air / air.seconds, color: s.air > air.seconds * 0.25 ? '#9ad0ff' : '#ff5a5a', text: `${Math.ceil(s.air)}s` });
      if (!rows.length) {
        if (this.meterElement) this.meterElement.hidden = true;
        return;
      }
      if (!this.meterElement) {
        this.meterElement = document.createElement('div');
        this.meterElement.className = 'impediment-meters';
        document.body.append(this.meterElement);
      }
      this.meterElement.hidden = false;
      const html = rows.map(row => `<div class="meter"><span>${row.label}</span><b style="width:${Math.round(clamp(row.value, 0, 1) * 110)}px;background:${row.color}"></b>${row.text ? `<i>${row.text}</i>` : ''}</div>`).join('');
      if (html !== this.lastMeters) {
        this.lastMeters = html;
        this.meterElement.innerHTML = html;
      }
      void player;
    }

    dispose() {
      this.list.forEach(entry => this.stop(entry));
      this.lamps.forEach(lamp => removeMesh(this.c.scene, lamp.mesh, { disposeGeometry: true }));
      if (this.lampFrames) this.lampFrames.forEach(sprite => sprite.texture.dispose());
      this.lamps = [];
      if (this.meterElement) this.meterElement.remove();
      document.body.classList.remove('hallucinating', 'time-skip');
      const physics = this.c.world.levelPhysics;
      if (physics) physics.speedScale = 1;
    }
  }

  Impediments.KINDS = KINDS;
  Impediments.STOPPABLE = STOPPABLE;
  Impediments.ARENA_KEEPABLE = ARENA_KEEPABLE;
  Impediments.toScreen = toScreen;
  Forest.Impediments = Impediments;
})(window.Forest);

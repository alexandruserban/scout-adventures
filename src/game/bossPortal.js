/**
 * The portal a beaten guardian leaves behind. It swirls open where the boss fell while the level's
 * rewards are counted (forming), then stands ready (open); walking into it pulls the boy in and
 * takes him to the map of the void, to choose the next dome (see main.js and Forest.WorldMap).
 *
 *   const portal = new Forest.BossPortal(world, { x, floorY }, onEntered);
 *   portal.update(deltaSeconds, player);   // every frame
 *   portal.open();                         // the rewards are done: it can be walked into now
 */
(function (Forest) {
  const { PIXEL_SCALE } = Forest.Config;
  const { createSprite, createSpriteMesh, setMeshSprite, removeMesh } = Forest.Graphics;

  /** The portal's picture, in pixels: an upright oval of swirling rings. */
  const WIDTH = 22;
  const HEIGHT = 30;
  /** Drawn this much bigger than the game's pixels (about 2 units tall: taller than the boy). */
  const SPRITE_SCALE = 1.15;
  const FRAME_COUNT = 8;
  const FRAME_SECONDS = 0.07;
  /**
   * The colours a portal comes in (a world's `portal`, see Forest.Levels; purple unless it says):
   * the rings from the rim inwards, the dark heart of the swirl, and its light (`main`), sparkles
   * (`pale`) and the glint in it (`glint`).
   */
  const PALETTES = {
    purple: {
      rings: ['#3b0f63', '#7b2fd0', '#b05cff', '#e7a8ff', '#ffffff', '#7ff6ff', '#3fb8ff', '#7b2fd0'],
      heart: '#12051f', main: '#b05cff', pale: '#e7a8ff', glint: '#7ff6ff'
    },
    green: {
      rings: ['#0c3d16', '#1f8a34', '#4fe05a', '#b6ff9a', '#ffffff', '#eaff6a', '#a8d820', '#1f8a34'],
      heart: '#031208', main: '#4fe05a', pale: '#b6ff9a', glint: '#eaff6a'
    }
  };
  /** It grows from nothing to full size over this long. */
  const FORM_SECONDS = 1.1;
  /** How close the boy's middle has to come to step in. */
  const ENTER_HALF_WIDTH = 0.45;
  const RING_SECONDS = 0.8;
  const SPARKLE_CHANCE = 0.45;
  const PORTAL_Z = 0.27;

  /** The painted swirls, by palette name. */
  const painted = {};

  /** The swirl, painted once per palette: each frame turns the rings a little further. */
  function portalFrames(name) {
    if (painted[name]) return painted[name];
    const { rings: RING_COLORS, heart: HEART_COLOR } = PALETTES[name];
    const frames = painted[name] = [];
    const cx = (WIDTH - 1) / 2;
    const cy = (HEIGHT - 1) / 2;
    for (let f = 0; f < FRAME_COUNT; f++) {
      const canvas = document.createElement('canvas');
      canvas.width = WIDTH;
      canvas.height = HEIGHT;
      const context = canvas.getContext('2d');
      const turn = (f / FRAME_COUNT) * Math.PI * 2;
      for (let y = 0; y < HEIGHT; y++) {
        for (let x = 0; x < WIDTH; x++) {
          const dx = (x - cx) / (WIDTH / 2);
          const dy = (y - cy) / (HEIGHT / 2);
          const r = Math.hypot(dx, dy);
          if (r > 1) continue;
          let color;
          if (r < 0.28) {
            color = HEART_COLOR;
          } else {
            // A spiral: the ring index shifts with the angle and with the frame
            const angle = Math.atan2(dy, dx);
            const band = r * 5 + angle / (Math.PI * 2) * 2 - turn / (Math.PI * 2) * 2;
            color = RING_COLORS[((Math.floor(band) % RING_COLORS.length) + RING_COLORS.length) % RING_COLORS.length];
            if (r > 0.9) color = RING_COLORS[0];
          }
          context.fillStyle = color;
          context.fillRect(x, y, 1, 1);
        }
      }
      frames.push(createSprite(canvas));
    }
    return frames;
  }

  class BossPortal {
    /**
     * @param {object} world shared game systems (scene, particles, effects)
     * @param {{x:number, floorY:number, color?:string}} spot where it stands: its foot on the floor
     *   at x; and its colours (a name in PALETTES)
     * @param {() => void} onEntered called once when the boy steps in (only once it's open)
     */
    constructor(world, { x, floorY, color }, onEntered) {
      this.paletteName = PALETTES[color] ? color : 'purple';
      this.palette = PALETTES[this.paletteName];
      this.scene = world.scene;
      this.particles = world.particles;
      this.effects = world.effects;
      this.onEntered = onEntered;
      this.x = x;
      this.height = HEIGHT * PIXEL_SCALE * SPRITE_SCALE;
      this.centerY = floorY + this.height / 2 + 0.05;
      this.time = 0;
      this.frameTimer = 0;
      this.frame = 0;
      this.ringTimer = 0;
      /** True once the rewards are counted: only then can he step in. */
      this.isOpen = false;
      this.isEntered = false;
      this.mesh = createSpriteMesh(portalFrames(this.paletteName)[0], PIXEL_SCALE * SPRITE_SCALE);
      this.scene.add(this.mesh);
      this.particles.burst(x, this.centerY, 24, this.palette.pale, 2.4, 0.6);
      this.effects.spawnRing({ color: this.palette.main, x, y: this.centerY, fromScale: 0.3, toScale: 6, lifetime: 0.6, z: PORTAL_Z + 0.1 });
      this.sync();
    }

    /** The rewards are done: from now on walking into it takes him through. */
    open() {
      this.isOpen = true;
      this.effects.spawnRing({ color: '#ffffff', x: this.x, y: this.centerY, fromScale: 0.5, toScale: 4, lifetime: 0.5, z: PORTAL_Z + 0.1 });
    }

    update(deltaSeconds, player) {
      if (!this.mesh) return;
      this.time += deltaSeconds;
      this.frameTimer += deltaSeconds;
      if (this.frameTimer >= FRAME_SECONDS) {
        this.frameTimer = 0;
        this.frame = (this.frame + 1) % FRAME_COUNT;
        setMeshSprite(this.mesh, portalFrames(this.paletteName)[this.frame]);
      }
      if (Math.random() < SPARKLE_CHANCE) {
        const { pale, main, glint } = this.palette;
        const color = [pale, main, glint, '#ffffff'][Math.floor(Math.random() * 4)];
        const angle = Math.random() * Math.PI * 2;
        this.particles.burst(this.x + Math.cos(angle) * 0.6, this.centerY + Math.sin(angle) * this.height * 0.45, 1, color, 0.5, 0.5);
      }
      this.ringTimer -= deltaSeconds;
      if (this.isOpen && this.ringTimer <= 0) {
        this.ringTimer = RING_SECONDS;
        this.effects.spawnRing({ color: this.palette.glint, x: this.x, y: this.centerY, fromScale: 2.2, toScale: 0.4, lifetime: 0.7, z: PORTAL_Z - 0.01 });
      }
      this.sync();
      if (this.isOpen && !this.isEntered && player && !player.isDefeated && this.isTouching(player)) this.enter();
    }

    isTouching(player) {
      return Math.abs(player.x - this.x) < ENTER_HALF_WIDTH
        && player.y < this.centerY + this.height / 2 && player.y + player.height > this.centerY - this.height / 2;
    }

    enter() {
      this.isEntered = true;
      this.particles.burst(this.x, this.centerY, 30, this.palette.pale, 3, 0.8);
      this.particles.burst(this.x, this.centerY, 16, this.palette.glint, 2.2, 0.6);
      this.effects.spawnRing({ color: '#ffffff', x: this.x, y: this.centerY, fromScale: 0.5, toScale: 10, lifetime: 0.6, z: PORTAL_Z + 0.1 });
      this.onEntered();
    }

    sync() {
      // Grows open, then breathes a little
      const grown = Math.min(1, this.time / FORM_SECONDS);
      const eased = 1 - (1 - grown) * (1 - grown);
      const breathe = grown >= 1 ? 1 + Math.sin(this.time * 3) * 0.04 : 1;
      this.mesh.scale.set(eased * breathe, eased * breathe, 1);
      this.mesh.position.set(this.x, this.centerY, PORTAL_Z);
    }

    remove() {
      if (!this.mesh) return;
      removeMesh(this.scene, this.mesh, { disposeGeometry: true });
      this.mesh = null;
    }
  }

  Forest.BossPortal = BossPortal;
})(window.Forest);

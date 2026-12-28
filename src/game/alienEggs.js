/**
 * Alien eggs on the mothership's deck (a level's `eggs`, see Forest.Levels). When the boy comes
 * near one it starts to wobble and glow, then cracks open and a little crawler hops out at him.
 * A sword hit smashes an egg before it hatches: nothing comes out.
 *
 *   const eggs = new Forest.AlienEggs({ scene, particles, effects, terrain, say, hatch }, level.eggs);
 *   eggs.update(deltaSeconds, player);   // every frame
 *   eggs.smashInArea(hitArea);           // the sword slam
 *   eggs.dispose();
 */
(function (Forest) {
  const { PIXEL_SCALE } = Forest.Config;
  const { createSprite, createSpriteMesh, removeMesh } = Forest.Graphics;
  const Sfx = Forest.SoundEffects;

  /** The egg is drawn this much bigger than the game's normal pixel size. */
  const SPRITE_SCALE = 1.6;
  /** In front of the scenery, behind the creatures. */
  const EGG_Z = 0.3;
  /** It starts to hatch when the boy is this close... */
  const HATCH_DISTANCE = 4.5;
  /** ...wobbling this long before it cracks open. */
  const WOBBLE_SECONDS = 1.1;
  const SHELL = '#0a1a10';

  /** A whole egg (`whole`) or its broken bottom half, painted once and shared. */
  const sprites = {};
  function eggSprite(whole) {
    const key = whole ? 'whole' : 'broken';
    if (sprites[key]) return sprites[key];
    const width = 10;
    const height = 13;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        // y counts down from the top of the canvas
        const d = Math.hypot((x - 4.5) / 4.5, (y - 7) / 6);
        if (d > 1) continue;
        // The broken one is only its jagged bottom half
        if (!whole && y < 7 + ((x * 3) % 4)) continue;
        let color;
        if (d > 0.85) color = SHELL;
        else if (whole && y < 3 && (x === 4 || x === 5)) color = '#d4ff5a';
        else if (y < 6) color = '#8adf6a';
        else color = (x * 7 + y * 13) % 10 < 3 ? '#3f8a2a' : '#5fae38';
        context.fillStyle = color;
        context.fillRect(x, y, 1, 1);
      }
    }
    sprites[key] = createSprite(canvas);
    return sprites[key];
  }

  class AlienEggs {
    /**
     * @param {object} context
     * @param {THREE.Scene} context.scene
     * @param {object} context.particles
     * @param {object} context.effects
     * @param {object} context.terrain the level's ground (eggs sit on top of it)
     * @param {(text: string, x: number, y: number, color?: string) => void} context.say floating text
     * @param {(x: number, y: number, direction: number) => void} context.hatch let a hatchling out at
     *   (x, y), hopping that way (1 right, -1 left)
     * @param {Array<{x:number}>} eggs from the level
     */
    constructor(context, eggs = []) {
      this.context = context;
      this.eggs = eggs.map(({ x, height: standHeight, depth }) => {
        const sprite = eggSprite(true);
        const mesh = createSpriteMesh(sprite, PIXEL_SCALE * SPRITE_SCALE);
        const width = sprite.width * PIXEL_SCALE * SPRITE_SCALE;
        const height = sprite.height * PIXEL_SCALE * SPRITE_SCALE;
        // On the ledge or ground the level puts it on (or the ground under it)
        const y = Number.isFinite(standHeight) ? Forest.Config.GROUND_Y + standHeight
          : (context.terrain ? context.terrain.groundTopAt(x) : Forest.Config.GROUND_Y);
        context.scene.add(mesh);
        const egg = { x, y, width, height, mesh, state: 'waiting', timer: 0, time: Math.random() * 10, z: Number.isFinite(depth) ? depth : EGG_Z };
        this.place(egg);
        return egg;
      });
    }

    update(deltaSeconds, player) {
      this.eggs.forEach(egg => {
        egg.time += deltaSeconds;
        if (egg.state === 'waiting') {
          if (!player.isDefeated && Math.abs(player.x - egg.x) < HATCH_DISTANCE && Math.abs(player.y - egg.y) < 3) {
            egg.state = 'wobbling';
            egg.timer = WOBBLE_SECONDS;
            Sfx.creatureLand();
          }
        } else if (egg.state === 'wobbling') {
          egg.timer -= deltaSeconds;
          // Its glow throbs faster and faster
          if (Math.random() < 0.35) this.context.particles.burst(egg.x, egg.y + egg.height * 0.8, 1, '#d4ff5a', 0.6, 0.4);
          if (egg.timer <= 0) this.hatch(egg, player);
        }
        this.place(egg);
      });
    }

    place(egg) {
      let wobble = 0;
      if (egg.state === 'wobbling') {
        const shake = 1 - egg.timer / WOBBLE_SECONDS;
        wobble = Math.sin(egg.time * (18 + shake * 30)) * (0.08 + shake * 0.12);
      } else if (egg.state === 'waiting') {
        // A slow breathing glow
        wobble = Math.sin(egg.time * 1.7) * 0.015;
      }
      egg.mesh.rotation.z = wobble;
      egg.mesh.position.set(egg.x, egg.y + egg.height / 2, egg.z);
    }

    hatch(egg, player) {
      egg.state = 'hatched';
      this.breakOpen(egg, '#d4ff5a');
      Sfx.fireballImpact();
      const direction = player.x >= egg.x ? 1 : -1;
      this.context.hatch(egg.x, egg.y + egg.height * 0.5, direction);
    }

    /** The sword slam: smashes every egg in the hit area that hasn't hatched yet. Returns how many. */
    smashInArea({ centerX, centerY, halfWidth, halfHeight }) {
      let smashed = 0;
      this.eggs.forEach(egg => {
        if (egg.state !== 'waiting' && egg.state !== 'wobbling') return;
        if (Math.abs(egg.x - centerX) > halfWidth + egg.width / 2) return;
        if (Math.abs(egg.y + egg.height / 2 - centerY) > halfHeight + egg.height / 2) return;
        egg.state = 'smashed';
        this.breakOpen(egg, '#8adf6a');
        this.context.say('SPLAT!', egg.x, egg.y + egg.height + 0.3, '#a3e635');
        Sfx.creatureHit();
        smashed++;
      });
      return smashed;
    }

    /** Swap the egg for its broken shell, with a splash of goo. */
    breakOpen(egg, color) {
      this.swapSprite(egg, eggSprite(false));
      const { particles, effects } = this.context;
      particles.burst(egg.x, egg.y + egg.height * 0.6, 14, color, 1.8, 0.5);
      particles.burst(egg.x, egg.y + egg.height * 0.6, 6, '#ecfccb', 1.2, 0.4);
      effects.spawnDisc({ color: '#ecfccb', x: egg.x, y: egg.y + egg.height * 0.6, fromScale: 0.3, toScale: 1.4, lifetime: 0.18 });
    }

    swapSprite(egg, sprite) {
      removeMesh(this.context.scene, egg.mesh, { disposeGeometry: true });
      egg.mesh = createSpriteMesh(sprite, PIXEL_SCALE * SPRITE_SCALE);
      this.context.scene.add(egg.mesh);
    }

    /** Which eggs are still whole, for a checkpoint; restore() breaks the others again, quietly. */
    snapshot() {
      return this.eggs.map(egg => egg.state === 'waiting');
    }

    restore(saved) {
      this.eggs.forEach((egg, i) => {
        if (saved[i]) return;
        egg.state = 'hatched';
        this.swapSprite(egg, eggSprite(false));
        this.place(egg);
      });
    }

    dispose() {
      this.eggs.forEach(egg => removeMesh(this.context.scene, egg.mesh, { disposeGeometry: true }));
      this.eggs = [];
    }
  }

  Forest.AlienEggs = AlienEggs;
})(window.Forest);

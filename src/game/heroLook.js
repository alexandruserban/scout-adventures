/**
 * How the boy looks (and what ails him) in a level, set in the level editor:
 *
 *   "look": { "skin": "#c68a5e", "cold": true, "sneeze": 40, "helmet": "space", "kisses": "quest" }
 *
 *   - skin:   his skin tone (every frame of him is recoloured)
 *   - cold:   a runny nose, and a chance (`sneeze`, in percent, 20 if left out) that swinging the
 *             sword makes him sneeze instead: he's blown a step backwards and doesn't attack
 *   - helmet: 'space' (a glass fishbowl over his head), 'bubble' (the Tidefolk's air bowl) or
 *             'moto' (a full-face motorcycle-style space helmet with a dark visor)
 *   - kisses: lipstick marks on his face: true (all level long) or 'quest' (once the quest is done)
 */
(function (Forest) {
  const { PIXEL_SCALE } = Forest.Config;
  const { createSprite, createSpriteMesh, removeMesh } = Forest.Graphics;
  const { PALETTE } = Forest;

  /** The boy is drawn at this many world units per pixel (see Player). */
  const UNITS_PER_PIXEL = PIXEL_SCALE * 0.85;
  const OVERLAY_Z = 0.31;
  const DEFAULT_SNEEZE_PERCENT = 20;
  /** A sneeze blows him back about one tile. */
  const SNEEZE_SHOVE_SPEED = 7;
  /** He never sneezes more than this many swings in a row: the next one is a real attack. */
  const MAX_SNEEZES_IN_A_ROW = 2;
  /** His own skin colours (light, shadow) as painted, swapped for the level's. */
  const OWN_SKIN = [PALETTE.s, PALETTE.S];
  const HELMETS = ['space', 'bubble', 'moto'];

  const hexToRgb = hex => {
    const value = parseInt(String(hex).replace('#', ''), 16);
    return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
  };
  const shade = (rgb, factor) => rgb.map(channel => Math.max(0, Math.min(255, Math.round(channel * factor))));

  /** Every picture of the boy (frames, slam frames...) in his sprite set. */
  function spritesOf(set) {
    const found = [];
    const visit = value => {
      if (!value) return;
      if (Array.isArray(value)) value.forEach(visit);
      else if (value.canvas && value.texture) found.push(value);
      else if (typeof value === 'object') Object.values(value).forEach(visit);
    };
    visit(set);
    return found;
  }

  /** A glass bowl over his head: clear for space, sea-blue for the Tidefolk's. */
  function paintBowl(kind) {
    const size = 20;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext('2d');
    const center = (size - 1) / 2;
    const radius = 9.3;
    const tint = kind === 'bubble' ? [120, 210, 255] : [200, 235, 255];
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const distance = Math.hypot(x - center, y - center);
        if (distance > radius) continue;
        const rim = distance > radius - 1.2;
        context.fillStyle = rim ? `rgba(${tint.join(',')},0.95)` : `rgba(${tint.join(',')},0.2)`;
        context.fillRect(x, y, 1, 1);
      }
    }
    // A shine, and the collar it sits in
    context.fillStyle = 'rgba(255,255,255,0.85)';
    [[5, 5], [6, 4], [5, 6], [7, 4]].forEach(([x, y]) => context.fillRect(x, y, 1, 1));
    context.fillStyle = kind === 'bubble' ? '#3a7a9a' : '#8a96a8';
    context.fillRect(3, 17, 14, 2);
    return canvas;
  }

  /**
   * A full-face helmet like a motorcyclist's, drawn facing right: a white shell with a red racing
   * stripe down the back, a dark visor in front with a shine on it, a vented chin bar and the
   * seal round his neck.
   */
  const MOTO_ROWS = [
    '....OOOOOOO.....',
    '..OOWWWWWWWOO...',
    '.OWWWWRRWWWWWO..',
    '.OWWWRRWWWWWWWO.',
    'OWWWRRWWWWWWWWWO',
    'OWWWRRWWOOOOOOOO',
    'OWWRRWWOVVVVVvsO',
    'OwWRRWWOVVVVvssO',
    'OwwRWWWOVVVvvsVO',
    'OwwWWWWOVVvvVVVO',
    'OwwwWWWOOOOOOOOO',
    'OwwwwWWWWWGWGWWO',
    '.OwwwwWWWWWGWGWO',
    '.OOwwwwwwwwwwwO.',
    '..BBBBBBBBBBBB..'
  ];
  const MOTO_COLORS = {
    O: '#1d2433', W: '#eef2f8', w: '#aeb8c8', R: '#e83a3a', V: '#14213d', v: '#2f5f9a', s: '#cdeeff', G: '#5a6578', B: '#3a4252'
  };

  function paintMoto() {
    const canvas = document.createElement('canvas');
    canvas.width = MOTO_ROWS[0].length;
    canvas.height = MOTO_ROWS.length;
    const context = canvas.getContext('2d');
    MOTO_ROWS.forEach((row, y) => [...row].forEach((key, x) => {
      if (!MOTO_COLORS[key]) return;
      context.fillStyle = MOTO_COLORS[key];
      context.fillRect(x, y, 1, 1);
    }));
    return canvas;
  }

  function paintDrip() {
    const canvas = document.createElement('canvas');
    canvas.width = 3;
    canvas.height = 5;
    const context = canvas.getContext('2d');
    context.fillStyle = '#b8f0a8';
    [[1, 0], [1, 1], [0, 2], [1, 2], [2, 2], [0, 3], [1, 3], [2, 3], [1, 4]].forEach(([x, y]) => context.fillRect(x, y, 1, 1));
    context.fillStyle = '#ffffff';
    context.fillRect(1, 2, 1, 1);
    return canvas;
  }

  function paintKisses() {
    const canvas = document.createElement('canvas');
    canvas.width = 9;
    canvas.height = 7;
    const context = canvas.getContext('2d');
    context.fillStyle = '#ff2a5a';
    const lips = (ox, oy) => [[0, 0], [1, 0], [3, 0], [4, 0], [0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [1, 2], [2, 2], [3, 2]]
      .forEach(([x, y]) => context.fillRect(ox + x, oy + y, 1, 1));
    lips(0, 0);
    lips(4, 4);
    return canvas;
  }

  class HeroLook {
    /**
     * @param {object} options
     * @param {THREE.Scene} options.scene
     * @param {object} options.sprites the boy's sprite set (world.sprites.boy), recoloured in place
     * @param {object} options.particles
     * @param {function(string, number, number, string=)} options.say floating text
     */
    constructor({ scene, sprites, particles, say }) {
      this.scene = scene;
      this.sprites = spritesOf(sprites);
      this.particles = particles;
      this.say = say;
      this.look = {};
      this.skin = null;
      this.meshes = {};
      this.time = 0;
      this.shove = 0;
      this.questDone = false;
    }

    /** Dress him for a level (or plain, with no look). */
    apply(look) {
      this.clearMeshes();
      this.look = look && typeof look === 'object' ? look : {};
      this.questDone = false;
      this.shove = 0;
      this.setSkin(this.look.skin || null);
      if (HELMETS.includes(this.look.helmet)) {
        const isMoto = this.look.helmet === 'moto';
        this.bowlSprite = createSprite(isMoto ? paintMoto() : paintBowl(this.look.helmet));
        this.meshes.helmet = this.addMesh(this.bowlSprite, UNITS_PER_PIXEL * (isMoto ? 1 : 1.05));
        // The bowls are round; the motorcycle helmet has a front, so it turns with him
        this.helmetFaces = isMoto;
      }
      if (this.look.cold) {
        this.dripSprite = createSprite(paintDrip());
        this.meshes.drip = this.addMesh(this.dripSprite, UNITS_PER_PIXEL);
      }
      if (this.look.kisses) {
        this.kissSprite = createSprite(paintKisses());
        this.meshes.kisses = this.addMesh(this.kissSprite, UNITS_PER_PIXEL);
      }
    }

    addMesh(sprite, unitsPerPixel) {
      const mesh = createSpriteMesh(sprite, unitsPerPixel);
      mesh.position.z = OVERLAY_Z;
      this.scene.add(mesh);
      return mesh;
    }

    clearMeshes() {
      Object.values(this.meshes).forEach(mesh => removeMesh(this.scene, mesh, { disposeGeometry: true }));
      this.meshes = {};
      [this.dripSprite, this.kissSprite, this.bowlSprite].forEach(sprite => { if (sprite) sprite.texture.dispose(); });
      this.dripSprite = null;
      this.kissSprite = null;
      this.bowlSprite = null;
    }

    /** Recolour every picture of him to this skin tone (null: his own). */
    setSkin(hex) {
      if (hex === this.skin) return;
      this.skin = hex;
      const from = OWN_SKIN.map(hexToRgb);
      const light = hex ? hexToRgb(hex) : from[0];
      const to = [light, hex ? shade(light, 0.8) : from[1]];
      this.sprites.forEach(sprite => {
        const context = sprite.canvas.getContext('2d');
        // The pixels that are skin are found once, on his own colours, and kept
        if (!sprite.skinPixels) {
          const image = context.getImageData(0, 0, sprite.canvas.width, sprite.canvas.height);
          sprite.skinPixels = [];
          for (let i = 0; i < image.data.length; i += 4) {
            if (image.data[i + 3] === 0) continue;
            const which = from.findIndex(rgb => rgb[0] === image.data[i] && rgb[1] === image.data[i + 1] && rgb[2] === image.data[i + 2]);
            if (which >= 0) sprite.skinPixels.push(i, which);
          }
        }
        if (!sprite.skinPixels.length) return;
        const image = context.getImageData(0, 0, sprite.canvas.width, sprite.canvas.height);
        for (let p = 0; p < sprite.skinPixels.length; p += 2) {
          const i = sprite.skinPixels[p];
          const rgb = to[sprite.skinPixels[p + 1]];
          image.data[i] = rgb[0];
          image.data[i + 1] = rgb[1];
          image.data[i + 2] = rgb[2];
        }
        context.putImageData(image, 0, 0);
        sprite.texture.needsUpdate = true;
      });
    }

    /**
     * He swings his sword: with a cold, he may sneeze instead.
     * @returns {boolean} true when he sneezed (no attack)
     */
    trySneeze(player) {
      if (!this.look.cold || player.isDefeated || player.isIncapacitated || player.isAttacking) return false;
      const percent = Number.isFinite(this.look.sneeze) ? this.look.sneeze : DEFAULT_SNEEZE_PERCENT;
      if (this.sneezesInARow >= MAX_SNEEZES_IN_A_ROW || Math.random() * 100 >= percent) {
        this.sneezesInARow = 0;
        return false;
      }
      this.sneezesInARow = (this.sneezesInARow || 0) + 1;
      this.shove = -player.facing * SNEEZE_SHOVE_SPEED;
      const noseX = player.x + player.facing * 0.35;
      const noseY = player.y + player.height * 0.66;
      this.particles.burst(noseX, noseY, 14, '#e8f8ff', 1.4, 0.45);
      this.particles.burst(noseX, noseY, 6, '#b8f0a8', 1.0, 0.4);
      this.say('ACHOO!', player.x, player.y + player.height + 0.4, '#e8f8ff');
      if (Forest.SoundEffects.trapWhoosh) Forest.SoundEffects.trapWhoosh();
      return true;
    }

    onQuestDone() {
      this.questDone = true;
    }

    /** Keep his helmet, drip and kisses on his head, and carry out a sneeze. */
    update(deltaSeconds, player) {
      this.time += deltaSeconds;
      if (this.shove) {
        player.shoveBy(this.shove * deltaSeconds);
        this.shove *= Math.pow(0.02, deltaSeconds);
        if (Math.abs(this.shove) < 0.1) this.shove = 0;
      }
      const facing = player.facing;
      const visible = !player.isInPortal;
      // He turns about the middle of his body (a somersault, a slip): whatever sits on his head
      // turns with him, round the same point
      const turn = player.bodyMesh ? player.bodyMesh.rotation.z : 0;
      const pivotY = player.y + (player.height * player.scaleY) / 2;
      const cos = Math.cos(turn);
      const sin = Math.sin(turn);
      const place = (mesh, x, y) => {
        const dx = x - player.x;
        const dy = y - pivotY;
        mesh.position.set(player.x + dx * cos - dy * sin, pivotY + dx * sin + dy * cos, OVERLAY_Z);
        mesh.rotation.z = turn;
      };
      const headX = player.x + facing * 0.06;
      const headY = player.y + player.height * 0.76 + (player.scaleY - 1) * player.height * 0.6;
      const { helmet, drip, kisses } = this.meshes;
      if (helmet) {
        helmet.visible = visible;
        place(helmet, headX, headY);
        helmet.scale.x = this.helmetFaces ? facing : 1;
      }
      if (drip) {
        drip.visible = visible;
        const swing = (this.time * 0.6) % 1;
        place(drip, player.x + facing * 0.33, player.y + player.height * 0.62 - swing * 0.12);
        drip.scale.set(1, 0.7 + swing * 0.6, 1);
      }
      if (kisses) {
        kisses.visible = visible && (this.look.kisses !== 'quest' || this.questDone);
        place(kisses, player.x + facing * 0.12, player.y + player.height * 0.7);
        kisses.scale.x = facing;
      }
    }

    dispose() {
      this.clearMeshes();
      this.setSkin(null);
    }
  }

  HeroLook.HELMETS = HELMETS;
  HeroLook.DEFAULT_SNEEZE_PERCENT = DEFAULT_SNEEZE_PERCENT;
  Forest.HeroLook = HeroLook;
})(window.Forest);

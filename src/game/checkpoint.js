/**
 * The checkpoint: a flag halfway along every level (see Forest.Levels.checkpoint for where). Once
 * the boy gets past it (at any height) the flag goes up, and a defeat before the boss brings him back here, with
 * everything as it was at that moment (see saveCheckpoint in main.js).
 *
 *   const checkpoint = new Forest.Checkpoint(scene, spot, { particles, depthShiftAt });
 *   checkpoint.raise();              // he got here: the flag goes up
 *   checkpoint.update(deltaSeconds); // every frame
 *   checkpoint.dispose();
 */
(function (Forest) {
  const { PIXEL_SCALE, GROUND_Y } = Forest.Config;
  const { createSprite, createSpriteMesh, setMeshSprite, removeMesh } = Forest.Graphics;

  /** Behind the boy and the monsters, in front of the message boards. */
  const FLAG_Z = -0.04;
  /** Seconds between the two pictures of the waving flag. */
  const WAVE_SECONDS = 0.35;
  const COLORS = {
    k: '#1c2027', p: '#c9ced8', s: '#7d8594', b: '#6a4a2c', d: '#4a3220',
    // The flag: grey while it's down, green once it's up, with a white star
    g: '#8d94a1', h: '#666d7a', f: '#2fd06a', l: '#7df0a4', e: '#169048', w: '#ffffff'
  };
  const FOOT = ['....p...........', '..kbbk..........', '.kbbddk.........'];
  const POLE = '....p...........';
  const DOWN = [
    '....k...........', '....p...........', '....pgk.........', '....pggk........', '....pggk........', '....phgk........',
    '....pggk........', '....phgk........', '....phk.........', '....pk..........', ...Array(8).fill(POLE), ...FOOT
  ];
  const UP = [
    [
      '....k...........', '....pkkkkk......', '....pllllfkkkk..', '....pfffwfffffk.', '....pffwwwffffk.', '....pfffwfffffk.',
      '....pffwfwffefk.', '....peefffeeek..', '....pkkeeekk....', '....p..kkk......', ...Array(8).fill(POLE), ...FOOT
    ],
    [
      '....k...........', '....p...kkkkkk..', '....pkkkllllffk.', '....pfffwfffffk.', '....pffwwwffffk.', '....pfffwfffffk.',
      '....pffwfwffefk.', '....peffffeeeek.', '....pkeeekkkkk..', '....p.kkk.......', ...Array(8).fill(POLE), ...FOOT
    ]
  ];

  function paint(rows) {
    const canvas = document.createElement('canvas');
    canvas.width = rows[0].length;
    canvas.height = rows.length;
    const context = canvas.getContext('2d');
    rows.forEach((row, y) => [...row].forEach((code, x) => {
      if (!COLORS[code]) return;
      context.fillStyle = COLORS[code];
      context.fillRect(x, y, 1, 1);
    }));
    return canvas;
  }

  class Checkpoint {
    /**
     * @param {THREE.Scene} scene
     * @param {{x: number, height: number}} spot
     * @param {{particles?: object, depthShiftAt?: function(number, number): number}} [options]
     */
    constructor(scene, spot, { particles = null, depthShiftAt = null } = {}) {
      this.scene = scene;
      this.particles = particles;
      this.x = spot.x;
      this.top = GROUND_Y + spot.height;
      this.isUp = false;
      this.time = 0;
      this.frame = -1;
      this.down = createSprite(paint(DOWN));
      this.up = UP.map(rows => createSprite(paint(rows)));
      const scale = PIXEL_SCALE * Checkpoint.SCALE;
      this.mesh = createSpriteMesh(this.down, scale);
      // The pole, not the middle of the picture, stands on the spot
      this.mesh.position.set(this.x + (this.down.width / 2 - 4) * scale, this.top + (this.down.height * scale) / 2,
        FLAG_Z + (depthShiftAt ? depthShiftAt(spot.x, this.top) : 0));
      scene.add(this.mesh);
    }

    /** The flag goes up. `quiet`: it was up already (he's back here after a defeat). */
    raise({ quiet = false } = {}) {
      this.isUp = true;
      if (quiet || !this.particles) return;
      this.particles.burst(this.x + 0.27, this.top + 1.07, 16, '#7df0a4', 1.5, 0.6);
      this.particles.burst(this.x + 0.27, this.top + 1.07, 8, '#ffffff', 1.1, 0.4);
    }

    update(deltaSeconds) {
      if (!this.isUp) return;
      this.time += deltaSeconds;
      const frame = Math.floor(this.time / WAVE_SECONDS) % this.up.length;
      if (frame === this.frame) return;
      this.frame = frame;
      setMeshSprite(this.mesh, this.up[frame]);
    }

    dispose() {
      removeMesh(this.scene, this.mesh, { disposeGeometry: true });
      [this.down, ...this.up].forEach(sprite => sprite.texture.dispose());
    }
  }

  /** Its size against the game's pixels: 1 is the same as everything else. */
  Checkpoint.SCALE = 1;
  /** The raised flag's picture, for the level editor. */
  Checkpoint.picture = () => paint(UP[0]);
  Forest.Checkpoint = Checkpoint;
})(window.Forest);

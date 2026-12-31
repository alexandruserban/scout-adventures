/**
 * "Game feel" effects for heavy impacts:
 *  - HitStop: freezes gameplay for a few frames
 *  - EffectsSystem: expanding flashes / shockwave rings / smoke puffs, and physical debris
 *    from sprites that shatter into their own pixels
 */
(function (Forest) {
  const { GROUND_Y } = Forest.Config;
  const { removeMesh, createPixelTexture } = Forest.Graphics;
  const { createPixelCanvas, paletteColor } = Forest.PixelCanvas;
  const { easeOutCubic, randomBetween } = Forest.MathUtils;

  // ==========================================
  // Hit-stop
  // ==========================================
  class HitStop {
    constructor() {
      this.remainingSeconds = 0;
    }

    /** Freeze for at least `seconds` (overlapping requests don't stack). */
    trigger(seconds) {
      this.remainingSeconds = Math.max(this.remainingSeconds, seconds);
    }

    /**
     * Convert real elapsed time into game time: 0 while frozen.
     * @param {number} realDeltaSeconds
     */
    consume(realDeltaSeconds) {
      if (this.remainingSeconds > 0) {
        this.remainingSeconds -= realDeltaSeconds;
        return 0;
      }
      return realDeltaSeconds;
    }

    reset() {
      this.remainingSeconds = 0;
    }
  }

  // ==========================================
  // Flashes, rings, smoke and debris
  // ==========================================
  const ROUND_TEXTURE_SIZE = 24;
  const DEBRIS_GRAVITY = 20;
  const DEBRIS_Z = 0.55;
  /** Debris is built from square chunks of this many sprite pixels per side. */
  const DEBRIS_CHUNK = 2;
  const DEBRIS_FADE_SECONDS = 0.4;
  const DEBRIS_BOUNCE = 0.35;
  const DEBRIS_SWAY_RATE = 5;
  /** Ground this much above a piece is a wall it bounces off. */
  const DEBRIS_WALL_HEIGHT = 0.2;

  /** The usual way debris flies: outward from the centre and up. */
  function burstApart({ dirX, dirY }) {
    const power = randomBetween(3.5, 8.0);
    return {
      velocityX: dirX * power + (Math.random() - 0.5) * 1.5,
      velocityY: dirY * power * 0.6 + randomBetween(3.5, 7.0),
      spinSpeed: (Math.random() - 0.5) * 20,
      remainingLife: randomBetween(1.1, 2.0)
    };
  }

  /** Small pixel-art disc (or ring) texture used for flashes and shockwaves. */
  function createRoundTexture(isRing) {
    const size = ROUND_TEXTURE_SIZE;
    const { canvas, ctx } = createPixelCanvas(size, size);
    ctx.fillStyle = '#ffffff';
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const distance = Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2);
        const isInside = isRing ? distance > 9.5 && distance < 11.5 : distance < 11.5;
        if (isInside) ctx.fillRect(x, y, 1, 1);
      }
    }
    return createPixelTexture(canvas);
  }

  /** First opaque palette colour inside a square block of ASCII art, or null if it's all transparent. */
  function firstColorInBlock(rows, left, top, blockSize) {
    for (let y = top; y < top + blockSize; y++) {
      for (let x = left; x < left + blockSize; x++) {
        const color = paletteColor((rows[y] || '')[x]);
        if (color) return color;
      }
    }
    return null;
  }

  /** CSS colour of the first opaque pixel inside a square block of RGBA canvas data, or null. */
  function firstOpaquePixelInBlock(pixels, width, height, left, top, blockSize) {
    for (let y = top; y < Math.min(top + blockSize, height); y++) {
      for (let x = left; x < Math.min(left + blockSize, width); x++) {
        const i = (y * width + x) * 4;
        if (pixels[i + 3] > 128) return `rgb(${pixels[i]}, ${pixels[i + 1]}, ${pixels[i + 2]})`;
      }
    }
    return null;
  }

  class EffectsSystem {
    constructor(scene) {
      this.scene = scene;
      this.discTexture = createRoundTexture(false);
      this.ringTexture = createRoundTexture(true);
      this.debrisGeometry = new THREE.PlaneGeometry(1, 1);
      this.fadingSprites = [];
      this.debris = [];
      this.beams = [];
    }

    /** Solid disc that grows and fades: flashes and smoke puffs. */
    spawnDisc(options) {
      this.spawnFadingSprite(this.discTexture, options);
    }

    /** Hollow ring that grows and fades: shockwaves. */
    spawnRing(options) {
      this.spawnFadingSprite(this.ringTexture, options);
    }

    /**
     * @param {THREE.Texture} texture
     * @param {object} options
     * @param {string} options.color
     * @param {number} options.x
     * @param {number} options.y
     * @param {number} options.fromScale size in world units at spawn
     * @param {number} options.toScale size in world units when it vanishes
     * @param {number} options.lifetime seconds
     * @param {number} [options.z]
     * @param {number} [options.riseSpeed] upward drift in units per second
     * @param {number} [options.opacity] starting opacity
     */
    spawnFadingSprite(texture, { color, x, y, fromScale, toScale, lifetime, z = 0.6, riseSpeed = 0, opacity = 1 }) {
      const material = new THREE.MeshBasicMaterial({ map: texture, color, transparent: true, alphaTest: 0.05, depthWrite: false });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
      mesh.position.set(x, y, z);
      mesh.scale.setScalar(fromScale);
      this.scene.add(mesh);
      this.fadingSprites.push({ mesh, remainingLife: lifetime, lifetime, fromScale, toScale, riseSpeed, startOpacity: opacity });
    }

    /** Break ASCII sprite art into chunks of its own pixels (see shatter). */
    shatterSprite(rows, centerX, centerY, worldUnitsPerPixel, options) {
      const colorAt = (left, top, size) => firstColorInBlock(rows, left, top, size);
      this.shatter(rows[0].length, rows.length, colorAt, centerX, centerY, worldUnitsPerPixel, options);
    }

    /**
     * Like shatterSprite, but for art that's only available as a painted canvas
     * (e.g. sprites drawn with their own palette).
     */
    shatterCanvas(canvas, centerX, centerY, worldUnitsPerPixel, options) {
      const { width, height } = canvas;
      const pixels = canvas.getContext('2d').getImageData(0, 0, width, height).data;
      const colorAt = (left, top, size) => firstOpaquePixelInBlock(pixels, width, height, left, top, size);
      this.shatter(width, height, colorAt, centerX, centerY, worldUnitsPerPixel, options);
    }

    /**
     * Break a picture into square chunks of its own colours and send them flying.
     * @param {number} width of the picture, in its pixels
     * @param {number} height
     * @param {(left:number, top:number, size:number) => string|null} colorAt a block's colour (null: nothing there)
     * @param {number} centerX world position of the picture's centre
     * @param {number} centerY
     * @param {number} worldUnitsPerPixel how big one of its pixels is on screen
     * @param {object} [options]
     * @param {(piece: {dirX:number, dirY:number, across:number, up:number}) => object} [options.motion] how a
     *   chunk flies: velocityX, velocityY and any of the fields of a piece of debris (see addDebris). dirX, dirY:
     *   its direction from the centre; across, up: where it was in the picture (-1 to 1)
     * @param {number} [options.chunk] sprite pixels per side of a chunk
     */
    shatter(width, height, colorAt, centerX, centerY, worldUnitsPerPixel, { motion = burstApart, chunk = DEBRIS_CHUNK } = {}) {
      for (let top = 0; top < height; top += chunk) {
        for (let left = 0; left < width; left += chunk) {
          const color = colorAt(left, top, chunk);
          if (!color) continue;
          const offsetX = left + chunk / 2 - width / 2;
          const offsetY = height / 2 - top - chunk / 2;
          const distance = Math.hypot(offsetX, offsetY) || 1;
          this.addDebris({
            color,
            x: centerX + offsetX * worldUnitsPerPixel,
            y: centerY + offsetY * worldUnitsPerPixel,
            size: worldUnitsPerPixel * chunk * randomBetween(0.8, 1.3),
            ...motion({ dirX: offsetX / distance, dirY: offsetY / distance, across: offsetX / (width / 2), up: offsetY / (height / 2) })
          });
        }
      }
    }

    /**
     * One flying piece.
     * @param {object} piece
     * @param {number} piece.velocityX
     * @param {number} piece.velocityY
     * @param {number} piece.remainingLife seconds
     * @param {number} [piece.spinSpeed]
     * @param {number} [piece.gravity] below 0 it rises
     * @param {number} [piece.drag] speed lost to the air, per second
     * @param {number} [piece.bounce] share of its speed it keeps when it hits the ground
     * @param {number} [piece.sway] how strongly it drifts from side to side
     * @param {boolean} [piece.isSticky] it stays where it lands, squashed flat
     * @param {number} [piece.holdSeconds] stays in place this long first
     */
    addDebris({ color, x, y, size, velocityX, velocityY, remainingLife, spinSpeed = 0, gravity = DEBRIS_GRAVITY, drag = 0, bounce = DEBRIS_BOUNCE, sway = 0, isSticky = false, holdSeconds = 0 }) {
      const mesh = new THREE.Mesh(this.debrisGeometry, new THREE.MeshBasicMaterial({ color, transparent: true }));
      mesh.scale.set(size, size, 1);
      mesh.position.set(x, y, DEBRIS_Z);
      this.scene.add(mesh);
      this.debris.push({ mesh, size, velocityX, velocityY, remainingLife: remainingLife + holdSeconds, spinSpeed, gravity, drag, bounce, sway, isSticky, holdSeconds, isStuck: false });
    }

    /**
     * Clumps knocked off something (dirt off an earth block): a few square chunks thrown up and,
     * most of them, towards `direction` (1 right, -1 left, 0 either way), falling and bouncing
     * like the rest of the debris.
     */
    spray(x, y, { count = 8, colors = ['#7a5232'], size = 0.1, power = 1, direction = 0, spreadX = 0.5, spreadY = 0.5 } = {}) {
      for (let i = 0; i < count; i++) {
        const side = direction || (Math.random() < 0.5 ? -1 : 1);
        this.addDebris({
          color: colors[Math.floor(Math.random() * colors.length)],
          x: x + (Math.random() - 0.5) * spreadX,
          y: y + (Math.random() - 0.5) * spreadY,
          size: size * randomBetween(0.6, 1.6),
          velocityX: (Math.random() < 0.8 ? side : -side) * randomBetween(1, 4.5) * power,
          velocityY: randomBetween(3, 7.5) * power,
          spinSpeed: (Math.random() - 0.5) * 24,
          remainingLife: randomBetween(0.7, 1.4)
        });
      }
    }

    update(deltaSeconds) {
      this.updateFadingSprites(deltaSeconds);
      this.updateDebris(deltaSeconds);
      this.updateBeams(deltaSeconds);
    }

    /**
     * A straight beam of light from one point to another that thins out and fades (lasers).
     * @param {{color:string, fromX:number, fromY:number, toX:number, toY:number, thickness:number,
     *   lifetime:number, opacity?:number, z?:number}} options
     */
    spawnBeam({ color, fromX, fromY, toX, toY, thickness, lifetime, opacity = 1, z = 0.62 }) {
      const material = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
      mesh.position.set((fromX + toX) / 2, (fromY + toY) / 2, z);
      mesh.scale.set(Math.hypot(toX - fromX, toY - fromY), thickness, 1);
      mesh.rotation.z = Math.atan2(toY - fromY, toX - fromX);
      this.scene.add(mesh);
      this.beams.push({ mesh, remainingLife: lifetime, lifetime, thickness, startOpacity: opacity });
    }

    updateBeams(deltaSeconds) {
      for (let i = this.beams.length - 1; i >= 0; i--) {
        const beam = this.beams[i];
        beam.remainingLife -= deltaSeconds;
        if (beam.remainingLife <= 0) {
          removeMesh(this.scene, beam.mesh, { disposeGeometry: true });
          this.beams.splice(i, 1);
          continue;
        }
        const life = beam.remainingLife / beam.lifetime;
        beam.mesh.scale.y = beam.thickness * (0.4 + 0.6 * life);
        beam.mesh.material.opacity = beam.startOpacity * life;
      }
    }

    updateFadingSprites(deltaSeconds) {
      for (let i = this.fadingSprites.length - 1; i >= 0; i--) {
        const sprite = this.fadingSprites[i];
        sprite.remainingLife -= deltaSeconds;
        if (sprite.remainingLife <= 0) {
          removeMesh(this.scene, sprite.mesh, { disposeGeometry: true });
          this.fadingSprites.splice(i, 1);
          continue;
        }
        const progress = 1 - sprite.remainingLife / sprite.lifetime; // 0 -> 1
        sprite.mesh.scale.setScalar(sprite.fromScale + (sprite.toScale - sprite.fromScale) * easeOutCubic(progress));
        sprite.mesh.position.y += sprite.riseSpeed * deltaSeconds;
        sprite.mesh.material.opacity = sprite.startOpacity * (1 - progress);
      }
    }

    updateDebris(deltaSeconds) {
      for (let i = this.debris.length - 1; i >= 0; i--) {
        const chunk = this.debris[i];
        chunk.remainingLife -= deltaSeconds;
        if (chunk.remainingLife <= 0) {
          removeMesh(this.scene, chunk.mesh);
          this.debris.splice(i, 1);
          continue;
        }
        this.moveDebris(chunk, deltaSeconds);
        if (chunk.remainingLife < DEBRIS_FADE_SECONDS) {
          chunk.mesh.material.opacity = chunk.remainingLife / DEBRIS_FADE_SECONDS;
        }
      }
    }

    moveDebris(chunk, deltaSeconds) {
      if (chunk.isStuck) return;
      if (chunk.holdSeconds > 0) {
        chunk.holdSeconds -= deltaSeconds;
        return;
      }
      const { position, rotation, scale } = chunk.mesh;
      const slowdown = Math.max(0, 1 - chunk.drag * deltaSeconds);
      chunk.velocityX *= slowdown;
      chunk.velocityY = chunk.velocityY * slowdown - chunk.gravity * deltaSeconds;
      const drift = chunk.sway ? Math.sin(chunk.remainingLife * DEBRIS_SWAY_RATE + chunk.spinSpeed) * chunk.sway : 0;
      const fromX = position.x;
      const fromY = position.y;
      position.x += (chunk.velocityX + drift) * deltaSeconds;
      position.y += chunk.velocityY * deltaSeconds;
      rotation.z += chunk.spinSpeed * deltaSeconds;

      // Off the side of higher ground
      const { terrain } = this;
      const half = chunk.size / 2;
      if (terrain && terrain.groundTopAt(position.x) > fromY + DEBRIS_WALL_HEIGHT && terrain.groundTopAt(fromX) <= fromY + DEBRIS_WALL_HEIGHT) {
        position.x = fromX;
        chunk.velocityX *= -0.5;
      }
      // Bounce and skid on the ground or a ledge (over a pit it falls away)
      if (chunk.velocityY > 0) return;
      let floorY = GROUND_Y;
      if (terrain) floorY = Math.max(terrain.floorBelow(position.x, fromY), terrain.groundAt(position.x) ? terrain.groundTopAt(position.x) : -Infinity);
      if (position.y >= floorY + half) return;
      position.y = floorY + half;
      if (chunk.isSticky) {
        chunk.isStuck = true;
        rotation.z = 0;
        scale.set(chunk.size * randomBetween(1.4, 2.2), chunk.size * 0.45, 1);
        position.y = floorY + chunk.size * 0.22;
        return;
      }
      chunk.velocityY = Math.abs(chunk.velocityY) > 1 ? -chunk.velocityY * chunk.bounce : 0;
      chunk.velocityX *= Math.max(0.6, chunk.bounce);
      chunk.spinSpeed *= 0.5;
    }

    /** Remove every active effect immediately (used on restart). */
    clear() {
      this.fadingSprites.forEach(sprite => removeMesh(this.scene, sprite.mesh, { disposeGeometry: true }));
      this.debris.forEach(chunk => removeMesh(this.scene, chunk.mesh));
      this.beams.forEach(beam => removeMesh(this.scene, beam.mesh, { disposeGeometry: true }));
      this.fadingSprites.length = 0;
      this.debris.length = 0;
      this.beams.length = 0;
    }
  }

  Forest.HitStop = HitStop;
  Forest.EffectsSystem = EffectsSystem;
})(window.Forest);

/**
 * Scott's clone: what a Starwizard Station camera prints when its spotlight catches him (see the
 * `spotlights` impediment). It is Scott himself, every frame of him redrawn in shades of one
 * hologram blue, flickering a little. It walks after him, jumps when he jumps, and when it gets
 * close it raises his sword and swings it, just as he does.
 *
 * It registers itself in Forest.SkyCreatures as `clone`, but stays out of the scrapbook (it's no
 * species) and out of the "every monster" bonus.
 */
(function (Forest) {
  const { PIXEL_SCALE } = Forest.Config;
  const { createSprite } = Forest.Graphics;
  const { createWhiteSilhouette } = Forest.PixelCanvas;
  const { SkyCreature, CreatureState } = Forest;
  const Sfx = Forest.SoundEffects;

  /** Drawn at Scott's own size (see Player). */
  const SPRITE_SCALE = 0.85;
  const UNITS_PER_PIXEL = PIXEL_SCALE * SPRITE_SCALE;
  /** Every frame sits on the sword-swing canvas, his body at the same spot in each. */
  const { FRAME_SIZE, SLAM_CANVAS_SIZE, SLAM_BODY_ORIGIN } = Forest.BoySprites;

  /** The one colour, dark to light: Scott's shading is kept, his colours are not. */
  const SHADES = [[8, 34, 74], [30, 120, 200], [120, 220, 255], [235, 252, 255]];
  const COLORS = { main: '#3fb6ff', accent: '#d8f6ff' };

  const WALK_SPEED = 3.4;
  const WALK_FRAME_SECONDS = 0.06;
  /** He jumps, it jumps too (a moment later), when he's this close. */
  const COPY_JUMP_RANGE = 6;
  const COPY_JUMP_DELAY = 0.22;
  const JUMP_SPEED = 9.5;
  /** It starts a swing when he's this close, and about level with it. */
  const SWING_RANGE = 1.9;
  const SWING_HEIGHT = 1.6;
  /** The sword held up behind its head before the swing comes down, so he can see it coming. */
  const WIND_UP_SECONDS = 0.4;
  /** Its swing is played this much slower than his. */
  const SWING_SLOWDOWN = 1.7;
  const SWING_COOLDOWN_SECONDS = 0.9;
  /** Where its blade hits (as Scott's slam: in front of it, at chest height). */
  const HIT_REACH_X = 1.15;
  const HIT_HEIGHT_RATIO = 0.6;
  const HIT_HALF_WIDTH = 1.4;
  const HIT_HALF_HEIGHT = 1.3;
  const BASE_HP = 3;

  // ==========================================
  // Frames
  // ==========================================

  /** One shade of the hologram colour for a brightness from 0 to 1. */
  function shadeFor(brightness) {
    const position = Math.max(0, Math.min(1, brightness)) * (SHADES.length - 1);
    const index = Math.min(SHADES.length - 2, Math.floor(position));
    const t = position - index;
    return SHADES[index].map((channel, i) => Math.round(channel + (SHADES[index + 1][i] - channel) * t));
  }

  /**
   * A frame of Scott redrawn in the hologram colour, on the swing canvas (`origin`: where his
   * 24x24 body box goes; a swing frame is already on that canvas).
   */
  function cloneCanvas(source, origin) {
    const canvas = document.createElement('canvas');
    canvas.width = SLAM_CANVAS_SIZE.width;
    canvas.height = SLAM_CANVAS_SIZE.height;
    const context = canvas.getContext('2d');
    context.drawImage(source, origin.x, origin.y);
    const image = context.getImageData(0, 0, canvas.width, canvas.height);
    const pixels = image.data;
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i + 3] === 0) continue;
      const brightness = (0.3 * pixels[i] + 0.59 * pixels[i + 1] + 0.11 * pixels[i + 2]) / 255;
      // Stretched a little, so his darkest and lightest parts stay apart
      const [r, g, b] = shadeFor(Math.pow(brightness, 0.8) * 1.1);
      pixels[i] = r;
      pixels[i + 1] = g;
      pixels[i + 2] = b;
    }
    context.putImageData(image, 0, 0);
    return canvas;
  }

  let cachedFrames = null;

  /** Frame name -> { normal, flash }, as every SkyCreature has; made once. */
  function cloneFrames() {
    if (cachedFrames) return cachedFrames;
    const Boy = Forest.BoySprites;
    const frames = {};
    const add = (name, source, origin = SLAM_BODY_ORIGIN) => {
      const canvas = cloneCanvas(source, origin);
      frames[name] = { normal: createSprite(canvas), flash: createSprite(createWhiteSilhouette(canvas)) };
    };
    add('idle', Boy.idle[0]);
    Boy.walk.forEach((canvas, i) => add(`walk${i}`, canvas));
    add('rise', Boy.jumpRise);
    add('fall', Boy.fall);
    add('hurt', Boy.hitRecoil);
    Boy.slam.forEach((frame, i) => add(`swing${i}`, frame.canvas, { x: 0, y: 0 }));
    cachedFrames = { frames, walkCount: Boy.walk.length, swing: Boy.slam };
    return cachedFrames;
  }

  // ==========================================
  // The clone
  // ==========================================
  class ScottClone extends SkyCreature {
    constructor(world, options) {
      const art = cloneFrames();
      const difficulty = Forest.Difficulty.current;
      const stats = options.stats || {
        hp: Math.max(2, BASE_HP + (difficulty.creatureHpBonus || 0)),
        damage: 1,
        speed: difficulty.creatureSpeed || 1
      };
      super(world, { ...options, stats, kind: 'clone', frames: art.frames, spriteScale: SPRITE_SCALE, fallFrame: 'fall', colors: COLORS });
      this.art = art;
      // Its body is Scott's 24x24 box, whatever the size of the canvas it's drawn on
      this.width = FRAME_SIZE * UNITS_PER_PIXEL;
      this.height = FRAME_SIZE * UNITS_PER_PIXEL;
      this.isClone = true;
      this.mode = 'chase';
      this.walkSeconds = 0;
      this.swingSeconds = 0;
      this.cooldownSeconds = 0;
      this.copyJumpSeconds = 0;
      this.wasPlayerGrounded = true;
      this.syncMesh();
    }

    onLanded() {
      this.state = CreatureState.WALK;
      this.mode = 'chase';
      this.showFrame('idle');
      this.particles.burst(this.x, this.y + 0.4, 10, COLORS.accent, 1.2, 0.4);
    }

    recover() {
      this.state = CreatureState.WALK;
      this.mode = 'chase';
      this.cooldownSeconds = SWING_COOLDOWN_SECONDS / 2;
    }

    onHurt(knockbackDirection) {
      super.onHurt(knockbackDirection);
      this.showFrame('hurt');
      this.mode = 'chase';
    }

    think(deltaSeconds, player) {
      this.applyPhysics(deltaSeconds);
      this.cooldownSeconds = Math.max(0, this.cooldownSeconds - deltaSeconds);
      if (this.mode === 'windUp' || this.mode === 'swing') {
        this.updateSwing(deltaSeconds, player);
        return;
      }
      this.copyJumps(deltaSeconds, player);

      const dx = player.x - this.x;
      const level = Math.abs(player.y - this.y) < SWING_HEIGHT;
      if (!player.isDefeated && this.isOnGround && level && Math.abs(dx) < SWING_RANGE && this.cooldownSeconds <= 0) {
        this.facing = Math.sign(dx) || this.facing;
        this.mode = 'windUp';
        this.swingSeconds = 0;
        this.showFrame('swing1');
        return;
      }

      // Walk after him (or where updatePursuit sends it), stopping just short of him
      const toX = player.isDefeated ? this.x : this.chaseX;
      const gap = toX - this.x;
      if (Math.abs(gap) > 0.9) {
        this.facing = Math.sign(gap);
        this.moveHorizontally(this.facing * WALK_SPEED * this.speed * deltaSeconds);
        this.walkSeconds += deltaSeconds;
      }
      if (!this.isOnGround) this.showFrame(this.velocityY > 0 ? 'rise' : 'fall');
      else if (Math.abs(gap) > 0.9) this.showFrame(`walk${Math.floor(this.walkSeconds / WALK_FRAME_SECONDS) % this.art.walkCount}`);
      else this.showFrame('idle');
    }

    /** Scott jumps near it: a moment later it jumps too. */
    copyJumps(deltaSeconds, player) {
      const justJumped = this.wasPlayerGrounded && !player.isGrounded && player.velocityY > 0;
      this.wasPlayerGrounded = player.isGrounded;
      if (justJumped && Math.abs(player.x - this.x) < COPY_JUMP_RANGE && this.isOnGround) this.copyJumpSeconds = COPY_JUMP_DELAY;
      if (this.copyJumpSeconds <= 0) return;
      this.copyJumpSeconds -= deltaSeconds;
      if (this.copyJumpSeconds <= 0 && this.isOnGround) {
        this.velocityY = JUMP_SPEED;
        this.setSquash(0.85, 1.2);
      }
    }

    /** Sword up behind its head for a moment, then his own swing, slowed down a little. */
    updateSwing(deltaSeconds, player) {
      this.swingSeconds += deltaSeconds;
      if (this.mode === 'windUp') {
        // A bright pulse while it holds the sword up
        this.offsetX = Math.sin(this.swingSeconds * 60) * 0.02;
        if (this.swingSeconds < WIND_UP_SECONDS) return;
        this.mode = 'swing';
        this.swingSeconds = 0;
        this.swingFrame = 1;
      }
      const frames = this.art.swing;
      let elapsed = this.swingSeconds / SWING_SLOWDOWN;
      let index = 1;
      while (index < frames.length && elapsed >= frames[index].duration) {
        elapsed -= frames[index].duration;
        index++;
      }
      for (let i = this.swingFrame + 1; i <= Math.min(index, frames.length - 1); i++) {
        if (frames[i].playsSwoosh) Sfx.swordSwing();
        if (frames[i].isImpact) this.strike(player);
      }
      this.swingFrame = Math.min(index, frames.length - 1);
      if (index >= frames.length) {
        this.mode = 'chase';
        this.cooldownSeconds = SWING_COOLDOWN_SECONDS;
        this.showFrame('idle');
        return;
      }
      this.showFrame(`swing${index}`);
    }

    /** The blade comes down in front of it. */
    strike(player) {
      const centerX = this.x + this.facing * HIT_REACH_X;
      const centerY = this.y + this.height * HIT_HEIGHT_RATIO;
      this.particles.burst(centerX, this.y + 0.15, 6, COLORS.accent, 0.9, 0.25);
      if (player.isDefeated) return;
      const playerCenterY = player.y + player.height / 2;
      if (Math.abs(player.x - centerX) < HIT_HALF_WIDTH + player.width * 0.25
        && Math.abs(playerCenterY - centerY) < HIT_HALF_HEIGHT + player.height * 0.25) {
        player.takeDamage(this.damage, this.x, this);
      }
    }

    syncMesh() {
      super.syncMesh();
      if (!this.art) return;
      // The swing canvas is bigger than his body: put the body box where the creature stands
      const offsetX = (SLAM_CANVAS_SIZE.width / 2 - (SLAM_BODY_ORIGIN.x + FRAME_SIZE / 2)) * UNITS_PER_PIXEL;
      const offsetY = ((SLAM_BODY_ORIGIN.y + FRAME_SIZE / 2) - SLAM_CANVAS_SIZE.height / 2) * UNITS_PER_PIXEL;
      this.mesh.position.x += this.facing * offsetX * this.scaleX;
      this.mesh.position.y += offsetY * this.scaleY;
      // A hologram: never quite solid, and it flickers now and then
      if (this.state !== CreatureState.DEFEATED) {
        this.mesh.material.opacity = Math.random() < 0.06 ? 0.45 : 0.88;
        if (this.mode === 'windUp') this.mesh.material.color.setHex(Math.floor(this.swingSeconds * 14) % 2 ? 0xffffff : 0xa8e6ff);
      }
    }
  }

  Forest.ScottClone = ScottClone;
  Forest.SkyCreatures.clone = ScottClone;
})(window.Forest);

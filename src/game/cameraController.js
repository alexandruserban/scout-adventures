/** Smoothly follows the player with a little look-ahead, stays inside the level, and handles screen shake. */
(function (Forest) {
  const { PIXEL_SCALE, LEVEL_START_X, LEVEL_END_X, CAMERA_REST_Y, GROUND_Y } = Forest.Config;
  const { clamp } = Forest.MathUtils;

  const LOOK_AHEAD = 1.3;
  /** Camera height above the player's feet while jumping. */
  const HEIGHT_ABOVE_PLAYER = 2.0;
  /** Above this height the camera follows him upwards even past its usual height cap. */
  const CLIMB_FOLLOW_HEIGHT = 1.8;
  const FOLLOW_SPEED_X = 4.5;
  const FOLLOW_SPEED_Y = 4.0;
  /** How far the view may go past each end of the level. */
  const EDGE_OVERSCROLL = 2;
  /**
   * A real fall (faster than a jump ever lands, so not every hop): the camera leads below him, more
   * the faster he drops, and catches up quicker, so there's time to see what he's falling towards.
   */
  const FALL_LOOK_SPEED = 10.5;
  const FALL_LOOK_PER_SPEED = 0.45;
  const FALL_LOOK_MAX = 4;
  const FALL_FOLLOW_SPEED_Y = 9;
  /** However fast he falls, he never gets closer than this to the bottom of the view. */
  const FALL_BOTTOM_MARGIN = 2.4;
  /** Shake fades out over its last this-many seconds. */
  const SHAKE_FADE_SECONDS = 0.15;

  class CameraController {
    /**
     * @param {THREE.OrthographicCamera} camera
     * @param {number} viewWidthUnits visible width in world units
     * @param {function(): number} [viewHeightUnits] the visible height in world units (it changes with the window)
     */
    constructor(camera, viewWidthUnits, viewHeightUnits = null) {
      this.camera = camera;
      this.viewWidthUnits = viewWidthUnits;
      this.viewHeightUnits = viewHeightUnits;
      this.minX = LEVEL_START_X + viewWidthUnits / 2 - EDGE_OVERSCROLL;
      this.maxX = LEVEL_END_X - viewWidthUnits / 2 + EDGE_OVERSCROLL;
      // Smoothed position before shake is added
      this.focusX = camera.position.x;
      this.focusY = camera.position.y;
      this.shakeSecondsLeft = 0;
      this.shakeMagnitude = 0;
      /** Highest the camera may go (e.g. so the soil stays behind the touch buttons). */
      this.maxY = Infinity;
    }

    /**
     * Keep the view between these world x positions (a level's ends, or the boss arena).
     * @param {number} leftX
     * @param {number} rightX
     */
    setBounds(leftX, rightX) {
      this.minX = leftX + this.viewWidthUnits / 2 - EDGE_OVERSCROLL;
      this.maxX = Math.max(this.minX, rightX - this.viewWidthUnits / 2 + EDGE_OVERSCROLL);
    }

    /** Lock the view to exactly this stretch (no overscroll), e.g. a boss arena. */
    lockTo(leftX, rightX) {
      this.minX = leftX + this.viewWidthUnits / 2;
      this.maxX = Math.max(this.minX, rightX - this.viewWidthUnits / 2);
    }

    /** Jump straight to the target, without easing (e.g. at the start of a level). */
    snapTo(target) {
      this.focusX = clamp(target.x + target.facing * LOOK_AHEAD, this.minX, this.maxX);
      this.focusY = Math.min(this.maxY, CAMERA_REST_Y);
      this.camera.position.x = this.focusX;
      this.camera.position.y = this.focusY;
    }

    /** Caps the camera height; applies immediately, without easing. */
    setMaxY(maxY) {
      this.maxY = maxY;
      this.focusY = Math.min(this.focusY, maxY);
      this.camera.position.y = Math.min(this.camera.position.y, maxY);
    }

    /** Start shaking; a stronger or longer request overrides a weaker one already running. */
    shake(magnitude, seconds) {
      this.shakeMagnitude = Math.max(this.shakeMagnitude, magnitude);
      this.shakeSecondsLeft = Math.max(this.shakeSecondsLeft, seconds);
    }

    stopShake() {
      this.shakeSecondsLeft = 0;
      this.shakeMagnitude = 0;
    }

    /** @param {{x:number, y:number, facing:number, velocityY?:number, isGrounded?:boolean}} target */
    update(target, deltaSeconds) {
      const targetX = target.x + target.facing * LOOK_AHEAD;
      // The height cap (which keeps the soil behind the touch buttons) rises once he climbs high,
      // so the view follows him up and the ground scrolls away below
      const ceiling = this.maxY + Math.max(0, target.y - CLIMB_FOLLOW_HEIGHT);
      // Down below the grass line (a trench, a ledge in a pit) the view goes down with him
      const lowest = CAMERA_REST_Y + Math.min(0, target.y - GROUND_Y);
      const fallSpeed = target.isGrounded || target.isDefeated ? 0 : -(target.velocityY || 0);
      const lookDown = clamp((fallSpeed - FALL_LOOK_SPEED) * FALL_LOOK_PER_SPEED, 0, FALL_LOOK_MAX);
      const targetY = Math.min(ceiling, Math.max(lowest, target.y + HEIGHT_ABOVE_PLAYER - lookDown));

      const followY = lookDown > 0 ? FALL_FOLLOW_SPEED_Y : FOLLOW_SPEED_Y;
      this.focusX += (targetX - this.focusX) * FOLLOW_SPEED_X * deltaSeconds;
      this.focusY += (targetY - this.focusY) * Math.min(1, followY * deltaSeconds);
      this.focusX = clamp(this.focusX, this.minX, this.maxX);
      this.focusY = Math.min(this.focusY, ceiling);
      // Never let him drop out of the bottom of the view
      const viewHeight = this.viewHeightUnits ? this.viewHeightUnits() : 0;
      if (viewHeight > 0 && !target.isDefeated) {
        // (never asking for more room below him than the usual view gives when he stands on the grass)
        const margin = Math.min(FALL_BOTTOM_MARGIN, viewHeight / 2 - (CAMERA_REST_Y - GROUND_Y));
        this.focusY = Math.min(this.focusY, target.y + viewHeight / 2 - margin);
      }

      const shake = this.nextShakeOffset(deltaSeconds);
      this.camera.position.x = this.focusX + shake.x;
      this.camera.position.y = this.focusY + shake.y;
    }

    /** Random offset snapped to the pixel grid so sprites stay crisp while shaking. */
    nextShakeOffset(deltaSeconds) {
      if (this.shakeSecondsLeft <= 0) return { x: 0, y: 0 };

      this.shakeSecondsLeft -= deltaSeconds;
      const strength = this.shakeMagnitude * clamp(this.shakeSecondsLeft / SHAKE_FADE_SECONDS, 0, 1);
      const randomPixelOffset = () => Math.round(((Math.random() * 2 - 1) * strength) / PIXEL_SCALE) * PIXEL_SCALE;
      const offset = { x: randomPixelOffset(), y: randomPixelOffset() };

      if (this.shakeSecondsLeft <= 0) this.shakeMagnitude = 0;
      return offset;
    }
  }

  Forest.CameraController = CameraController;
})(window.Forest);

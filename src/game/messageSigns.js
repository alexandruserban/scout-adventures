/**
 * Message boards standing in the background of a level, with messages set in the level editor.
 * Each world has its own look (see Forest.SignArt). The text can stand still, blink, or scroll
 * along the board like a marquee.
 */
(function (Forest) {
  const { PIXEL_SCALE, GROUND_Y } = Forest.Config;
  const { createSprite, createSpriteMesh, removeMesh } = Forest.Graphics;
  const Art = Forest.SignArt;

  /** Behind the boy, monsters and ledges, in front of the trees and back props. */
  const SIGN_Z = -0.05;
  const TEXT_Z_STEP = 0.002;
  /** Blinking: the text shows this long, then is gone this long. */
  const BLINK_ON_SECONDS = 0.7;
  const BLINK_OFF_SECONDS = 0.45;
  /** Scrolling: pixels a second the text slides along. */
  const SCROLL_SPEED = 14;
  /** Signs further than this from the boy aren't animated. */
  const ACTIVE_DISTANCE = 20;

  class MessageSigns {
    /**
     * @param {THREE.Scene} scene
     * @param {Array<object>} signs from the level ({ x, height, text, effect, ... }, see SignArt)
     * @param {{world: string, depthShiftAt?: function(number, number): number}} options the level's
     *   world (its look), and how far back the surface at (x, top) was built (the treetops' canopies)
     */
    constructor(scene, signs = [], { world, depthShiftAt = null } = {}) {
      this.scene = scene;
      this.world = world;
      this.time = 0;
      this.signs = signs.filter(sign => sign && String(sign.text || '').trim()).map(sign => this.build(sign, depthShiftAt));
    }

    build(sign, depthShiftAt) {
      const box = Art.layout(sign, this.world);
      const top = GROUND_Y + (Number.isFinite(sign.height) ? sign.height : (sign.y || 0));
      // Its own place in the level's stack (see Levels.stackDepths), or else with the surface it stands on
      const shift = Number.isFinite(sign.stackShift) ? sign.stackShift : (depthShiftAt ? depthShiftAt(sign.x, top) : 0);
      const z = SIGN_Z + shift;
      const left = sign.x - (box.width * PIXEL_SCALE) / 2;
      const pictureTop = top + box.height * PIXEL_SCALE;

      const boardSprite = createSprite(Art.paintBoard(sign, this.world));
      const board = createSpriteMesh(boardSprite, PIXEL_SCALE);
      board.position.set(sign.x, top + (box.height * PIXEL_SCALE) / 2, z);
      this.scene.add(board);

      const textCanvas = Art.paintText(sign, this.world, 0);
      const textSprite = createSprite(textCanvas);
      const text = createSpriteMesh(textSprite, PIXEL_SCALE);
      text.position.set(
        left + (box.textLeft + box.textWidth / 2) * PIXEL_SCALE,
        pictureTop - (box.textTop + box.textHeight / 2) * PIXEL_SCALE,
        z + TEXT_Z_STEP
      );
      this.scene.add(text);
      return {
        sign, box, board, text, textSprite, boardSprite,
        phase: (sign.x * 0.37) % 1,
        scrolled: 0,
        loop: box.effect === 'scroll' ? Art.scrollLoopPixels(sign, this.world) : 0
      };
    }

    update(deltaSeconds, player) {
      this.time += deltaSeconds;
      this.signs.forEach(entry => {
        if (player && Math.abs(entry.sign.x - player.x) > ACTIVE_DISTANCE) return;
        if (entry.box.effect === 'blink') {
          const cycle = BLINK_ON_SECONDS + BLINK_OFF_SECONDS;
          entry.text.visible = ((this.time + entry.phase * cycle) % cycle) < BLINK_ON_SECONDS;
        } else if (entry.box.effect === 'scroll') {
          // Repainted only when it has moved a whole pixel, so it stays crisp
          const pixels = Math.floor(this.time * SCROLL_SPEED) % entry.loop;
          if (pixels === entry.scrolled) return;
          entry.scrolled = pixels;
          const fresh = Art.paintText(entry.sign, this.world, pixels);
          const context = entry.textSprite.canvas.getContext('2d');
          context.clearRect(0, 0, fresh.width, fresh.height);
          context.drawImage(fresh, 0, 0);
          entry.textSprite.texture.needsUpdate = true;
        }
      });
    }

    dispose() {
      this.signs.forEach(entry => {
        removeMesh(this.scene, entry.board, { disposeGeometry: true });
        removeMesh(this.scene, entry.text, { disposeGeometry: true });
        entry.boardSprite.texture.dispose();
        entry.textSprite.texture.dispose();
      });
      this.signs = [];
    }
  }

  Forest.MessageSigns = MessageSigns;
})(window.Forest);

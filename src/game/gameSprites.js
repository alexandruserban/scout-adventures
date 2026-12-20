/** Converts all painted art into GPU-ready sprites ({ texture, canvas, width, height }) once at startup. */
(function (Forest) {
  const { createSprite } = Forest.Graphics;
  const { asciiToCanvas, createWhiteSilhouette } = Forest.PixelCanvas;
  const Boy = Forest.BoySprites;
  const Mushroom = Forest.MushroomSprites;
  const Environment = Forest.EnvironmentSprites;
  const SkyArt = Forest.SkyCreatureSprites;

  /**
   * Every frame of one sky creature, each with a white "just got hit" twin.
   * @returns {Object<string, {normal: object, flash: object}>} frame name -> sprites
   */
  function loadCreatureFrames({ palette, frames }) {
    const result = {};
    Object.entries(frames).forEach(([frameName, rows]) => {
      const canvas = asciiToCanvas(rows, 1, palette);
      result[frameName] = { normal: createSprite(canvas), flash: createSprite(createWhiteSilhouette(canvas)) };
    });
    return result;
  }

  function loadGameSprites() {
    const mushroomSquashCanvas = asciiToCanvas(Mushroom.squash);

    return {
      boy: {
        idle: Boy.idle.map(createSprite),
        walk: Boy.walk.map(createSprite),
        push: Boy.push.map(createSprite),
        crouch: createSprite(Boy.crouch),
        jumpRise: createSprite(Boy.jumpRise),
        jumpApex: createSprite(Boy.jumpApex),
        fall: createSprite(Boy.fall),
        jumpSpin: createSprite(Boy.jumpSpin),
        hitRecoil: createSprite(Boy.hitRecoil),
        hitRecoilFlash: createSprite(Boy.hitRecoilFlash),
        hitStagger: createSprite(Boy.hitStagger),
        defeated: createSprite(Boy.defeated),
        // Slam frames keep their timing and event data alongside the texture
        slam: Boy.slam.map(frame => ({ ...frame, ...createSprite(frame.canvas) })),
        airSlash: Boy.airSlash.map(frame => ({ ...frame, ...createSprite(frame.canvas) })),
        swordRaised: createSprite(Boy.swordRaised)
      },
      mushroom: {
        walk: Mushroom.walk.map(rows => createSprite(asciiToCanvas(rows))),
        aggro: createSprite(asciiToCanvas(Mushroom.aggro)),
        squash: createSprite(mushroomSquashCanvas),
        squashFlash: createSprite(createWhiteSilhouette(mushroomSquashCanvas)),
        dazed: createSprite(asciiToCanvas(Mushroom.dazed))
      },
      /** kind (nutling, thornback, ...) -> frame name -> { normal, flash } */
      skyCreatures: Object.fromEntries(
        Object.entries(SkyArt.creatures).map(([kind, art]) => [kind, loadCreatureFrames(art)])
      ),
      fireball: createSprite(asciiToCanvas(SkyArt.fireball.rows, 1, SkyArt.fireball.palette)),
      /** The same fireball in several colours; `colors` (rim -> core) drives its trail and burst. */
      fireballVariants: SkyArt.fireballColorPalettes.map(palette => ({
        sprite: createSprite(asciiToCanvas(SkyArt.fireball.rows, 1, palette)),
        colors: [palette.l, palette.L, palette.y]
      })),
      /** The Octo-Rocker's music notes and the raging spider's web balls (thrown like fireballs). */
      musicNote: createSprite(asciiToCanvas(Forest.StrangeCreatureSprites.musicNote.rows, 1, Forest.StrangeCreatureSprites.musicNote.palette)),
      webBall: createSprite(asciiToCanvas(Forest.StrangeCreatureSprites.webBall.rows, 1, Forest.StrangeCreatureSprites.webBall.palette)),
      /** The Pixie's star. */
      star: createSprite(asciiToCanvas(Forest.WorldCreatureSprites.star.rows, 1, Forest.WorldCreatureSprites.star.palette)),
      /** The Giant Teddy's rolling cupcakes, and the alien crawlers' slime spit. */
      cupcake: createSprite(asciiToCanvas(Forest.WorldCreatureSprites.cupcake.rows, 1, Forest.WorldCreatureSprites.cupcake.palette)),
      slimeBall: createSprite(asciiToCanvas(Forest.WorldCreatureSprites.slimeBall.rows, 1, Forest.WorldCreatureSprites.slimeBall.palette)),
      /** What the bosses throw, drop and raise (icicles, gears, eggs...), by name. */
      bossProps: Object.fromEntries(Object.entries(Forest.WorldCreatureSprites.bossProps)
        .map(([name, art]) => [name, createSprite(asciiToCanvas(art.rows, 1, art.palette))])),
      oakTree: createSprite(Environment.createOakTree()),
      grassTile: createSprite(Environment.createGrassTile()),
      flowerTuft: createSprite(Environment.createFlowerTuft())
    };
  }

  Forest.loadGameSprites = loadGameSprites;
})(window.Forest);

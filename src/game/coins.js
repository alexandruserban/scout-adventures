/** Spinning gold coins placed around a level. Touch one to collect it for points. */
(function (Forest) {
  const { PIXEL_SCALE } = Forest.Config;
  const { createSprite, createSpriteMesh, setMeshSprite, removeMesh } = Forest.Graphics;

  const COIN_SCALE = 1.0;
  const COIN_Z = 0.28;
  const SPIN_SPEED = 4;
  /** Frames in one full turn of a coin. */
  const SPIN_FRAMES = 16;
  const BOB_SPEED = 3;
  const BOB_HEIGHT = 0.05;
  const PICKUP_RADIUS = 0.3;
  /** Coins further than this from the boy aren't checked or animated. */
  const ACTIVE_DISTANCE = 16;

  class Coins {
    /**
     * @param {object} world shared game systems (scene, particles)
     * @param {(coin: {x:number, y:number}) => void} onCollected
     */
    constructor(world, onCollected) {
      this.scene = world.scene;
      this.particles = world.particles;
      this.onCollected = onCollected;
      // One full turn, frame by frame (face, rim, back face): crisp pixels, unlike squashing one picture
      this.frames = Forest.LevelSprites.createCoinSpinFrames(SPIN_FRAMES).map(createSprite);
      this.sprite = this.frames[0];
      this.unitsPerPixel = PIXEL_SCALE * COIN_SCALE;
      this.coins = [];
      this.elapsed = 0;
    }

    /** Replace all coins with these positions (coin centres). */
    place(positions) {
      this.clear();
      positions.forEach(({ x, y, depth }, index) => {
        const mesh = createSpriteMesh(this.sprite, this.unitsPerPixel);
        // (a coin given its own depth in the level editor is drawn there)
        mesh.position.set(x, y, Number.isFinite(depth) ? depth : COIN_Z);
        this.scene.add(mesh);
        this.coins.push({ mesh, x, y, phase: index * 0.45 });
      });
    }

    get remaining() {
      return this.coins.length;
    }

    update(deltaSeconds, player) {
      this.elapsed += deltaSeconds;
      const playerCenterY = player.y + player.height / 2;

      for (let i = this.coins.length - 1; i >= 0; i--) {
        const coin = this.coins[i];
        if (Math.abs(coin.x - player.x) > ACTIVE_DISTANCE) continue;

        // Spin: show the frame for how far round it has turned
        const turns = (this.elapsed * SPIN_SPEED + coin.phase) / (Math.PI * 2);
        const frame = Math.floor((((turns % 1) + 1) % 1) * SPIN_FRAMES) % SPIN_FRAMES;
        if (coin.frame !== frame) {
          coin.frame = frame;
          setMeshSprite(coin.mesh, this.frames[frame]);
        }
        coin.mesh.position.y = coin.y + Math.sin(this.elapsed * BOB_SPEED + coin.phase) * BOB_HEIGHT;

        const isTouching = !player.isDefeated
          && Math.abs(player.x - coin.x) < player.width * 0.3 + PICKUP_RADIUS
          && Math.abs(playerCenterY - coin.y) < player.height * 0.5 + PICKUP_RADIUS;
        if (isTouching) {
          this.particles.burst(coin.x, coin.y, 8, '#ffd84a', 1.0, 0.3);
          this.particles.burst(coin.x, coin.y, 4, '#ffffff', 0.7, 0.25);
          this.onCollected(coin);
          this.removeAt(i);
        }
      }
    }

    removeAt(index) {
      removeMesh(this.scene, this.coins[index].mesh, { disposeGeometry: true });
      this.coins.splice(index, 1);
    }

    clear() {
      for (let i = this.coins.length - 1; i >= 0; i--) this.removeAt(i);
    }
  }

  Forest.Coins = Coins;
})(window.Forest);

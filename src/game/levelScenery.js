/**
 * Builds the static scenery of one level: the ground segments (hills drawn at their height, with
 * cliff faces down to the lower ground beside them) with whatever lies beneath them, dark pits
 * between them, floating platforms (cracked ones crumble and fall) and themed decorations (oaks and flowers in the
 * forest, braziers and bones in the dungeon, leaf clumps and trunks in the treetops).
 *
 * Everything goes into one THREE.Group so a level can be torn down in one go (see dispose).
 */
(function (Forest) {
  const { PIXEL_SCALE, GROUND_Y } = Forest.Config;
  const { createSprite, createSpriteMesh, createPixelTexture } = Forest.Graphics;
  const Art = Forest.LevelSprites;
  const WorldArt = Forest.WorldSprites;

  // Depth (z) of each scenery layer; characters sit between 0.25 and 0.3
  /** Props keep this far from a real alien egg (see Forest.AlienEggs), so the two never overlap. */
  const PROP_EGG_GAP = 2;
  const TREE_Z = -0.2;
  const DECOR_Z = -0.1;
  const PIT_Z = 0.02;
  const FILL_Z = 0.05;
  const GROUND_Z = 0.1;
  const EDGE_Z = 0.11;
  const PLATFORM_Z = 0.12;
  /**
   * Flowers, bones, crystals... standing in front of the ground's grass edge, but behind every ledge
   * and trampoline (one put down among them must never have a plant poking out of it).
   */
  const FRONT_DECOR_Z = 0.112;

  /** How far below the grass the fills and pits reach, so tall screens never see their bottom. */
  const FILL_DEPTH = 30;
  const EDGE_WIDTH = 0.12;
  const FLOWER_SCALE = 1.1;
  /**
   * Each decoration sits this much in front of the previous one (see decorationCount), so overlapping
   * ones never flicker; the steps start over every DECORATION_DEPTH_STEPS, so however many a level
   * has, they stay within 0.005 of their layer (never drifting in front of ledges, or monsters).
   */
  const DECORATION_DEPTH_STEP = 0.00003;
  const DECORATION_DEPTH_STEPS = 160;
  /** About how long each brazier flame frame shows. */
  const BRAZIER_FRAME_SECONDS = 0.12;
  /** Props in the rising world float this high (units) before reappearing on the ground, at about this speed. */
  const FLOAT_HEIGHT = 9;
  const FLOAT_SPEED = 0.9;
  /** A crumbling ledge rattles this far side to side, then falls (units/s²) and fades out over this long. */
  const CRUMBLE_SHAKE = 0.06;
  const CRUMBLE_FALL_GRAVITY = 18;
  const CRUMBLE_FADE_SECONDS = 0.7;
  /** Coming back, it fades in over this long. */
  const CRUMBLE_RETURN_FADE_SECONDS = 0.4;
  const CRACK_COLOR = 'rgba(25, 12, 6, 0.8)';
  /**
   * A sky island's slab of earth under its surface (when the level doesn't say how thick), then two
   * narrower steps tapering away below: [width share, depth as a share of the slab].
   */
  const ISLAND_DEPTH = 0.8;
  /**
   * In the treetops a sky island is a branch further back: built this far behind the rest (its
   * trunk passes behind the lower branches instead of cutting across them), a shade darker.
   */
  const BACK_BRANCH_Z = -0.5;
  const BACK_BRANCH_SHADE = 0.82;
  const ISLAND_TAPERS = [[0.78, 0.45], [0.5, 0.35]];
  /** A sky island's surface is this deep before its slab starts (as in Forest.Terrain and the editor). */
  const ISLAND_SURFACE_DEPTH = 0.5;
  /**
   * A bounce pad landed on wobbles for WOBBLE_SECONDS: squashed by WOBBLE_BASE of its height plus
   * WOBBLE_PER_SPEED for each unit/s he landed at (WOBBLE_MAX at most), spreading sideways
   * WOBBLE_SPREAD as much, springing back and forth WOBBLE_SPEED radians a second and dying away.
   */
  const WOBBLE_SECONDS = 0.7;
  const WOBBLE_BASE = 0.12;
  const WOBBLE_PER_SPEED = 0.015;
  const WOBBLE_MAX = 0.32;
  const WOBBLE_SPREAD = 0.35;
  const WOBBLE_SPEED = 26;
  const WOBBLE_DAMPING = 6;
  /** Trampolines that fling higher (bounce 2 and 3) are tinted these colours. */
  const BOUNCE_TINTS = { 2: 0xffe08a, 3: 0xff9a7a };
  /** Roots hanging under a sky island with trees on it are this thick. */
  const ROOT_WIDTH = 0.07;

  const THEME_STYLE = {
    forest: { fill: '#290f02', edge: '#170800', pit: '#080402' },
    dungeon: { fill: Art.DUNGEON_FILL_COLOR, edge: '#0f0c14', pit: '#030205' },
    treetops: { fill: null, edge: null, pit: null },
    ...WorldArt.WORLD_STYLES
  };

  /** Lava pits: a bright crust on top of a molten glow. */
  const LAVA_COLORS = { crust: '#ffd25e', top: '#ff8a2a', body: '#e0400f', rim: '#2a0a05' };
  /** Glowing alien goo in the mothership's pits. */
  const GOO_COLORS = { crust: '#e8ff9a', top: '#9aff4a', body: '#2f9a1a', rim: '#06200a' };
  const MOLTEN_PITS = { lava: LAVA_COLORS, goo: GOO_COLORS };

  /** Painted once and shared by every level that needs them. */
  let themeTiles = null;
  function getThemeTiles(sprites) {
    if (!themeTiles) {
      themeTiles = {
        forest: sprites.grassTile,
        dungeon: createSprite(Art.createDungeonFloorTile()),
        treetops: createSprite(Art.createBranchTile()),
        leafClump: createSprite(Art.createLeafClump()),
        brazier: Array.from({ length: Art.BRAZIER_FRAME_COUNT }, (_, frame) => createSprite(Art.createBrazier(frame))),
        bones: createSprite(Art.createBones())
      };
      Object.entries(WorldArt.tiles).forEach(([theme, paint]) => { themeTiles[theme] = createSprite(paint()); });
      themeTiles.worldDecor = Object.fromEntries(Object.entries(WorldArt.decorations)
        .map(([theme, painters]) => [theme, painters.map(paint => createSprite(paint()))]));
    }
    return themeTiles;
  }

  /** Deterministic pseudo-random number in [0, 1) for decoration placement. */
  function hash(n) {
    const value = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return value - Math.floor(value);
  }

  /** Scratch jagged cracks down from the walking surface of a painted ledge (a crumbling one). */
  function crackCanvas(canvas, surfaceRow) {
    const context = canvas.getContext('2d');
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
    const isPainted = (x, y) => x >= 0 && x < canvas.width && y >= 0 && y < canvas.height && data[(y * canvas.width + x) * 4 + 3] > 0;
    context.fillStyle = CRACK_COLOR;
    for (let startX = 3; startX < canvas.width - 2; startX += 5 + Math.floor(hash(startX) * 3)) {
      let x = startX;
      for (let y = surfaceRow; y < Math.min(canvas.height, surfaceRow + 6); y++) {
        if (isPainted(x, y)) context.fillRect(x, y, 1, 1);
        x += hash(startX * 31 + y) < 0.5 ? -1 : 1;
      }
    }
  }

  class LevelScenery {
    /**
     * @param {THREE.Scene} scene
     * @param {object} sprites result of Forest.loadGameSprites()
     * @param {object} level an entry of Forest.Levels
     * @param {Forest.Terrain} terrain the level's terrain (moving platforms follow it)
     */
    constructor(scene, sprites, level, terrain) {
      this.scene = scene;
      this.sprites = sprites;
      this.tiles = getThemeTiles(sprites);
      this.theme = level.theme;
      /** A dungeon with lights placed in the level editor: they are its braziers (see Forest.Impediments). */
      this.hasPlacedBraziers = level.theme === 'dungeon' && Array.isArray(level.lamps) && level.lamps.length > 0;
      this.style = THEME_STYLE[level.theme];
      /** Where the level's alien eggs sit (no props behind them, see decorateWorld). */
      this.eggXs = (level.eggs || []).map(egg => egg.x);
      this.group = new THREE.Group();
      /** Textures made for this level only (shared sprite textures are not disposed). */
      this.ownTextures = [];
      /** Meshes of moving platforms, with the terrain surface each one follows. */
      this.movingMeshes = [];
      /** Moving thick ledges: a whole group each (slab, trees, flowers), following its surface. */
      this.movingGroups = [];
      /** Meshes of bounce pads, which wobble when bounced on (see updateWobbles). */
      this.bouncyMeshes = [];
      /** Meshes of crumbling ledges, with their terrain surface and resting spot. */
      this.crumblingMeshes = [];
      /** Height of the ground segment being decorated. */
      this.groundTop = GROUND_Y;
      /** Brazier meshes whose flames flicker, each on its own clock. */
      this.braziers = [];
      /** Props that float up off the ground (the rising world). */
      this.floaters = [];
      /** Gives every decoration its own depth, so overlapping props never flicker. */
      this.decorationCount = 0;
      /** Added to the depth of everything built (pushes a back branch behind the rest), and its tint. */
      this.depthShift = 0;
      this.shade = 1;
      /** Every ledge's surface and how far back it was built (see depthShiftAt): { left, right, top, shift }. */
      this.shiftedSurfaces = [];
      /** Sticky spider webs on the ground (the rainbow): { left, right, top, bottom } in world units. */
      this.stickyWebs = [];
      /** Worlds without a pad of their own get marshmallows if they're bouncy, trampolines otherwise. */
      this.defaultBouncePad = level.layout && level.layout.bouncy ? WorldArt.createMarshmallowPad : WorldArt.createTrampoline;

      /**
       * How far back the ground is, and the piece being built (see Levels.stackDepths): ledges put
       * in the level later cover older ones, and the ground is behind them all.
       */
      this.groundShift = Number.isFinite(level.groundShift) ? level.groundShift : 0;
      this.stackShift = this.groundShift;

      const segments = [...level.ground].sort((a, b) => a[0] - b[0]);
      segments.forEach((segment, index) => {
        // A stretch given its own depth in the level editor is drawn there (its trees and flowers with it)
        const ownDepth = Forest.Levels ? Forest.Levels.groundDepthOf(segment) : null;
        this.stackShift = ownDepth === null ? this.groundShift : ownDepth - GROUND_Z;
        try {
          this.addGroundSegment(segment, index, segments);
        } finally {
          this.stackShift = this.groundShift;
        }
      });
      if (this.style.pit) this.addPits(segments);
      level.platforms.forEach((platform, index) => {
        this.stackShift = Number.isFinite(platform.stackShift) ? platform.stackShift : this.groundShift;
        try {
          this.addPlatform(platform, terrain.platforms[index]);
        } finally {
          this.stackShift = this.groundShift;
        }
      });
      scene.add(this.group);
    }

    /** Remove everything from the scene and free what was made for this level. */
    dispose() {
      this.scene.remove(this.group);
      this.group.traverse(object => {
        if (!object.isMesh) return;
        object.geometry.dispose();
        object.material.dispose();
      });
      this.ownTextures.forEach(texture => texture.dispose());
    }

    add(mesh, x, y, z) {
      mesh.position.set(x, y, z + this.depthShift + (this.stackShift || 0));
      if (this.shade !== 1 && mesh.material.color) mesh.material.color.multiplyScalar(this.shade);
      this.group.add(mesh);
      return mesh;
    }

    solidRect(color, width, height, centerX, centerY, z) {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ color }));
      return this.add(mesh, centerX, centerY, z);
    }

    /**
     * A strip of tiles exactly `width` wide with its top at `top`, its pattern locked to world x so
     * neighbours line up; only the tile's top `height` units, if given.
     */
    tiledStrip(tileSprite, left, width, top = GROUND_Y, height = null) {
      const tileWidth = tileSprite.width * PIXEL_SCALE;
      const fullHeight = tileSprite.height * PIXEL_SCALE;
      const tileHeight = height === null ? fullHeight : Math.min(height, fullHeight);
      const texture = createPixelTexture(tileSprite.canvas, { repeatX: width / tileWidth });
      texture.offset.x = (left / tileWidth) % 1;
      if (tileHeight < fullHeight) {
        // Just the canvas's top rows (the texture is flipped: they're at the top of v)
        texture.repeat.y = tileHeight / fullHeight;
        texture.offset.y = 1 - texture.repeat.y;
      }
      this.ownTextures.push(texture);
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(width, tileHeight),
        new THREE.MeshBasicMaterial({ map: texture, transparent: true, alphaTest: 0.05 })
      );
      return this.add(mesh, left + width / 2, top - tileHeight / 2, GROUND_Z);
    }

    /**
     * @param {[number, number, number?]} segment [left, right, height] (see Forest.Levels)
     * @param {number} index
     * @param {Array} segments all of them, sorted, to find the ones touching this one
     */
    addGroundSegment([left, right, height = 0], index, segments) {
      const width = right - left;
      const top = GROUND_Y + height;
      const tile = this.tiles[this.theme];
      const tileHeight = tile.height * PIXEL_SCALE;
      this.tiledStrip(tile, left, width, top);

      if (this.style.fill) {
        // Solid earth/stone beneath, with darker cliff edges at both ends
        this.solidRect(this.style.fill, width, FILL_DEPTH, left + width / 2, top - tileHeight - FILL_DEPTH / 2 + PIXEL_SCALE, FILL_Z);
        const neighbourHeight = edgeX => {
          const neighbour = segments.find((other, otherIndex) => otherIndex !== index
            && (Math.abs(other[1] - edgeX) < 0.01 || Math.abs(other[0] - edgeX) < 0.01));
          return neighbour ? neighbour[2] || 0 : null;
        };
        [[left, left + EDGE_WIDTH / 2], [right, right - EDGE_WIDTH / 2]].forEach(([edgeX, centerX]) => {
          const besideHeight = neighbourHeight(edgeX);
          // Next to a pit the edge runs all the way down; beside lower ground it is a cliff face
          // down to that ground's grass, and beside higher ground there is none
          const bottom = besideHeight === null ? top - tileHeight - FILL_DEPTH : GROUND_Y + besideHeight;
          const edgeHeight = top - 0.4 - bottom;
          if (edgeHeight <= 0) return;
          this.solidRect(this.style.edge, EDGE_WIDTH, edgeHeight, centerX, top - 0.4 - edgeHeight / 2, EDGE_Z);
        });
      }

      this.groundTop = top;

      if (this.theme === 'forest') this.decorateForest(left, right, index);
      else if (this.theme === 'dungeon') this.decorateDungeon(left, right, index);
      else if (this.theme === 'treetops') this.decorateTreetops(left, right, index);
      else this.decorateWorld(left, right, index);
    }

    /** Dark shafts between the ground segments (starting below the lower rim). */
    addPits(segments) {
      for (let i = 0; i < segments.length - 1; i++) {
        const left = segments[i][1];
        const right = segments[i + 1][0];
        if (right <= left + 0.01) continue;
        const rim = GROUND_Y + Math.min(segments[i][2] || 0, segments[i + 1][2] || 0);
        const width = right - left + 0.02;
        const centerX = (left + right) / 2;
        const molten = MOLTEN_PITS[this.style.pit];
        if (molten) {
          // Molten lava a little below the rim, glowing up the walls
          this.solidRect(molten.body, width, FILL_DEPTH, centerX, rim - 1.1 - FILL_DEPTH / 2, PIT_Z);
          this.solidRect(molten.top, width, 0.25, centerX, rim - 1.0, PIT_Z + 0.001);
          this.solidRect(molten.crust, width, 0.1, centerX, rim - 0.88, PIT_Z + 0.002);
          this.solidRect(molten.rim, width, 0.8, centerX, rim - 0.4, PIT_Z);
        } else {
          this.solidRect(this.style.pit, width, FILL_DEPTH, centerX, rim - FILL_DEPTH / 2 - 0.3, PIT_Z);
        }
      }
    }

    /** Keep the moving platforms' meshes on their terrain surfaces, crumble ledges and flicker the brazier flames. */
    update(deltaSeconds = 0) {
      this.movingMeshes.forEach(({ mesh, surface, offsetY }) => {
        mesh.position.x = surface.left + surface.width / 2;
        mesh.position.y = surface.top + offsetY;
      });
      this.movingGroups.forEach(({ group, surface, baseLeft, baseTop }) => {
        group.position.set(surface.left - baseLeft, surface.top - baseTop, 0);
      });
      this.crumblingMeshes.forEach(({ mesh, surface, restX, restY, offsetY }) => {
        const seconds = surface.stateSeconds;
        let x = surface.move ? surface.left + surface.width / 2 : restX;
        let y = surface.move ? surface.top + offsetY : restY;
        let opacity = 1;
        if (surface.crumbleState === 'shaking') {
          x += Math.sin(seconds * 70) * CRUMBLE_SHAKE;
          y -= seconds * 0.1;
        } else if (surface.crumbleState === 'blink') {
          // A glitching ledge: a faint flicker where it was
          opacity = Math.floor(seconds * 18) % 2 ? 0.28 : 0.08;
        } else if (surface.crumbleState === 'fallen') {
          y -= 0.05 + 0.5 * CRUMBLE_FALL_GRAVITY * seconds * seconds;
          opacity = Math.max(0, 1 - seconds / CRUMBLE_FADE_SECONDS);
        } else {
          opacity = Math.min(1, seconds / CRUMBLE_RETURN_FADE_SECONDS);
        }
        mesh.position.x = x;
        mesh.position.y = y;
        mesh.material.opacity = opacity;
        mesh.visible = opacity > 0;
      });
      this.updateWobbles(deltaSeconds);
      const frames = this.tiles.brazier;
      this.braziers.forEach(brazier => {
        brazier.timer -= deltaSeconds;
        if (brazier.timer > 0) return;
        // Random hold time and never the same frame twice, so the fire looks alive, not looped
        brazier.timer = BRAZIER_FRAME_SECONDS * (0.7 + Math.random() * 0.6);
        brazier.frame = (brazier.frame + 1 + Math.floor(Math.random() * (frames.length - 1))) % frames.length;
        brazier.mesh.material.map = frames[brazier.frame].texture;
      });
      this.floaters.forEach(floater => {
        floater.climbed = (floater.climbed + floater.speed * deltaSeconds) % FLOAT_HEIGHT;
        const t = floater.climbed / FLOAT_HEIGHT;
        floater.mesh.position.y = floater.baseY + floater.climbed;
        floater.mesh.rotation.z = Math.sin(floater.climbed * 1.3) * 0.25;
        // Fade in as it lifts off and out as it reaches the clouds
        floater.mesh.material.opacity = Math.min(1, t * 8, (1 - t) * 4);
      });
    }

    /**
     * A bounce pad just landed on (its surface's wobbleSeconds set by the boy) jiggles like jelly:
     * squashed down and spread out, then springing back and forth, smaller each time. Its bottom
     * stays put; only its top bobs.
     */
    updateWobbles(deltaSeconds) {
      this.bouncyMeshes.forEach(({ mesh, surface, offsetY, restY, heightUnits }) => {
        const baseY = surface.move ? surface.top + offsetY : restY;
        if (surface.wobbleSeconds === undefined || surface.wobbleSeconds > WOBBLE_SECONDS) {
          if (mesh.scale.y !== 1) {
            mesh.scale.set(1, 1, 1);
            mesh.position.y = baseY;
          }
          return;
        }
        surface.wobbleSeconds += deltaSeconds;
        const t = surface.wobbleSeconds;
        const strength = Math.min(WOBBLE_MAX, WOBBLE_BASE + (surface.wobbleImpact || 0) * WOBBLE_PER_SPEED);
        const squash = strength * Math.exp(-t * WOBBLE_DAMPING) * Math.cos(t * WOBBLE_SPEED);
        mesh.scale.set(1 + squash * WOBBLE_SPREAD, 1 - squash, 1);
        mesh.position.y = baseY - (heightUnits * squash) / 2;
      });
    }

    addPlatform({ x, y, width, bouncy, bounce = 1, crumble, island, thickness }, surface) {
      if (island) {
        if (surface && surface.move) {
          // A moving thick ledge: built in a group of its own that rides along with it, trees and all
          const level = this.group;
          const holder = new THREE.Group();
          level.add(holder);
          this.group = holder;
          try {
            this.addSkyIsland(x, y, width, thickness);
          } finally {
            this.group = level;
          }
          this.movingGroups.push({ group: holder, surface, baseLeft: x, baseTop: y });
        } else {
          this.addSkyIsland(x, y, width, thickness);
        }
        return;
      }
      const widthPixels = Math.round(width / PIXEL_SCALE);
      const painters = { forest: Art.createForestLedge, dungeon: Art.createStoneSlab, treetops: Art.createCloudPlatform, ...WorldArt.platforms };
      const bouncePad = (WorldArt.bouncePads && WorldArt.bouncePads[this.theme]) || this.defaultBouncePad;
      const paint = bouncy ? bouncePad : painters[this.theme];
      const { canvas, surfaceRow } = paint(widthPixels);
      if (crumble) crackCanvas(canvas, surfaceRow);
      const sprite = createSprite(canvas);
      this.ownTextures.push(sprite.texture);
      const mesh = createSpriteMesh(sprite, PIXEL_SCALE);
      // Bouncier trampolines glow warmer, so the boy can tell them apart
      if (bouncy && BOUNCE_TINTS[bounce]) mesh.material.color.setHex(BOUNCE_TINTS[bounce]);
      const heightUnits = canvas.height * PIXEL_SCALE;
      const offsetY = surfaceRow * PIXEL_SCALE - heightUnits / 2;
      this.add(mesh, x + width / 2, y + offsetY, PLATFORM_Z);
      this.shiftedSurfaces.push({ left: x, right: x + width, top: y, shift: this.depthShift + (this.stackShift || 0) });
      if (bouncy && surface && !surface.isCrumbly) this.bouncyMeshes.push({ mesh, surface, offsetY, restY: mesh.position.y, heightUnits });
      // (a moving ledge that also crumbles crumbles wherever it has got to)
      if (surface && (surface.isCrumbly || surface.flicker)) this.crumblingMeshes.push({ mesh, surface, restX: mesh.position.x, restY: mesh.position.y, offsetY });
      else if (surface && surface.move) this.movingMeshes.push({ mesh, surface, offsetY });
    }

    /**
     * A huge island in the sky that looks like a piece of the ground: the world's own surface on a
     * slab of earth tapering away underneath (just the surface where the ground floats anyway),
     * with the world's trees and props on top.
     */
    /**
     * How far back the surface at x with its top at `top` was built (each ledge has its own place
     * in the stack, the ground is behind them all, the treetops' canopy islands further still), so
     * what is set into it (spikes, floor buttons) can go back with it. Where ledges overlap at the
     * same height, the frontmost.
     */
    depthShiftAt(x, top) {
      let shift = null;
      this.shiftedSurfaces.forEach(s => {
        if (x >= s.left && x <= s.right && Math.abs(s.top - top) < 0.05 && (shift === null || s.shift > shift)) shift = s.shift;
      });
      return shift === null ? this.groundShift : shift;
    }

    addSkyIsland(left, top, width, depth = ISLAND_DEPTH) {
      if (this.theme === 'treetops' && this.depthShift === 0) {
        this.depthShift = BACK_BRANCH_Z;
        this.shade = BACK_BRANCH_SHADE;
        try {
          this.addSkyIsland(left, top, width, depth);
        } finally {
          this.depthShift = 0;
          this.shade = 1;
        }
        return;
      }
      const tile = this.tiles[this.theme];
      // With a slab under it, just the surface of the ground's tile (ISLAND_SURFACE_DEPTH, the slab
      // overlapping its last row), as the terrain and the level editor have it, so ledges put under
      // the island in the editor aren't buried in it; without one, the whole tile is the island
      const fullTileHeight = tile.height * PIXEL_SCALE;
      const tileHeight = this.style.fill ? Math.min(ISLAND_SURFACE_DEPTH + PIXEL_SCALE, fullTileHeight) : fullTileHeight;
      const centerX = left + width / 2;
      this.shiftedSurfaces.push({ left, right: left + width, top, shift: this.depthShift + (this.stackShift || 0) });
      this.tiledStrip(tile, left, width, top, tileHeight);
      if (this.style.fill) {
        let bottom = top - tileHeight + PIXEL_SCALE;
        this.solidRect(this.style.fill, width, depth, centerX, bottom - depth / 2, FILL_Z);
        const edgeHeight = Math.max(0.1, depth + tileHeight - 0.4);
        this.solidRect(this.style.edge, EDGE_WIDTH, edgeHeight, left + EDGE_WIDTH / 2, top - 0.4 - edgeHeight / 2, EDGE_Z);
        this.solidRect(this.style.edge, EDGE_WIDTH, edgeHeight, left + width - EDGE_WIDTH / 2, top - 0.4 - edgeHeight / 2, EDGE_Z);
        bottom -= depth;
        let stepWidth = width;
        ISLAND_TAPERS.forEach(([share, depthShare]) => {
          const stepDepth = depth * depthShare;
          // A dark rim under each step, then the narrower step below it
          this.solidRect(this.style.edge, stepWidth, EDGE_WIDTH, centerX, bottom + EDGE_WIDTH / 2, EDGE_Z);
          stepWidth = width * share;
          this.solidRect(this.style.fill, stepWidth, stepDepth, centerX, bottom - stepDepth / 2, FILL_Z);
          bottom -= stepDepth;
        });
        this.solidRect(this.style.edge, stepWidth, EDGE_WIDTH, centerX, bottom + EDGE_WIDTH / 2, EDGE_Z);
        this.islandUnderside = { bottom, stepWidth, slabBottom: top - tileHeight + PIXEL_SCALE - depth, centerX, width };
      } else {
        this.islandUnderside = null;
      }
      this.groundTop = top;
      const index = Math.round(left * 10);
      this.treeSpots = [];
      if (this.theme === 'forest') this.decorateForest(left, left + width, index, { island: true });
      else if (this.theme === 'dungeon') this.decorateDungeon(left, left + width, index);
      else if (this.theme === 'treetops') this.decorateTreetops(left, left + width, index);
      else this.decorateWorld(left, left + width, index);
      this.addRoots(left);
    }

    /**
     * Roots poking out under a sky island (or a thick ledge) that has trees on it: thin strands
     * hanging from the bottom step, and a couple from under the slab beside the steps.
     */
    addRoots(left) {
      const under = this.islandUnderside;
      if (!under || this.treeSpots.length === 0) return;
      const color = this.style.edge || '#2a1608';
      const strands = [];
      this.treeSpots.forEach((treeX, i) => {
        // Under each tree: a few strands from the bottom step, as far out as the step reaches
        const reach = under.stepWidth / 2 - 0.15;
        for (let k = 0; k < 3; k++) {
          const x = Math.max(under.centerX - reach, Math.min(under.centerX + reach, treeX + (hash(treeX * 7 + k * 13) - 0.5) * 1.6));
          strands.push({ x, top: under.bottom, length: 0.35 + hash(treeX * 11 + k) * 0.5 });
        }
        // And one from under the slab, out beside the steps
        const side = hash(treeX + i) < 0.5 ? -1 : 1;
        const x = under.centerX + side * (under.width / 2 - 0.25 - hash(treeX * 3) * 0.3);
        strands.push({ x, top: under.slabBottom, length: 0.3 + hash(treeX * 5) * 0.35 });
      });
      strands.forEach(({ x, top, length }) => {
        this.solidRect(color, ROOT_WIDTH, length, x, top - length / 2 + 0.02, EDGE_Z);
        // A little kink near the end
        this.solidRect(color, ROOT_WIDTH, length * 0.35, x + ROOT_WIDTH, top - length * 0.8, EDGE_Z);
      });
    }

    // ==========================================
    // Decorations
    // ==========================================
    addSprite(sprite, scale, x, bottomY, z) {
      const mesh = createSpriteMesh(sprite, PIXEL_SCALE * scale);
      const height = sprite.height * PIXEL_SCALE * scale;
      this.decorationCount++;
      return this.add(mesh, x, bottomY + height / 2, z + (this.decorationCount % DECORATION_DEPTH_STEPS) * DECORATION_DEPTH_STEP);
    }

    decorateForest(left, right, index, { island = false } = {}) {
      // Oaks behind the path on the longer stretches (a sky island or thick ledge too short for
      // that may still get one in its middle, half the time)
      let trees = 0;
      for (let x = left + 3; x < right - 2; x += 10 + hash(index * 31 + x) * 4) {
        this.addSprite(this.sprites.oakTree, 1.3 + hash(x) * 0.2, x, this.groundTop - 0.2, TREE_Z);
        if (island) this.treeSpots.push(x);
        trees++;
      }
      if (island && trees === 0 && right - left >= 2.2 && hash(index * 17 + 3) < 0.5) {
        const x = (left + right) / 2 + (hash(index) - 0.5) * (right - left - 2) * 0.5;
        this.addSprite(this.sprites.oakTree, 1.15 + hash(x) * 0.15, x, this.groundTop - 0.2, TREE_Z);
        this.treeSpots.push(x);
      }
      // Wildflower tufts
      for (let x = left + 0.6; x < right - 0.6; x += 3.2 + hash(x * 3) * 2) {
        this.addSprite(this.sprites.flowerTuft, FLOWER_SCALE, x, this.groundTop - 0.05, FRONT_DECOR_Z);
      }
    }

    decorateDungeon(left, right, index) {
      for (let x = left + 2.5; x < right - 2 && !this.hasPlacedBraziers; x += 12 + hash(index * 17 + x) * 4) {
        const frame = Math.floor(hash(x * 13) * this.tiles.brazier.length);
        const mesh = this.addSprite(this.tiles.brazier[frame], 1.4, x, this.groundTop - 0.05, DECOR_Z);
        this.braziers.push({ mesh, frame, timer: hash(x * 19) * BRAZIER_FRAME_SECONDS });
      }
      for (let x = left + 1.5; x < right - 1; x += 7 + hash(x * 5) * 6) {
        if (hash(x * 11) < 0.5) this.addSprite(this.tiles.bones, 1, x, this.groundTop - 0.05, FRONT_DECOR_Z);
      }
    }

    decorateTreetops(left, right, index) {
      const clump = this.tiles.leafClump;
      // Leaves hide the cut ends of the branch
      this.addSprite(clump, 0.75, left + 0.35, this.groundTop - 1.4, FRONT_DECOR_Z);
      this.addSprite(clump, 0.75, right - 0.35, this.groundTop - 1.4, FRONT_DECOR_Z);
      // Small sprigs growing up from the moss, behind the path
      for (let x = left + 1.5; x < right - 1.5; x += 4 + hash(index * 7 + x) * 4) {
        this.addSprite(clump, 0.5, x, this.groundTop - 0.3, DECOR_Z);
      }
      // Long branches hang from a trunk dropping away into the clouds
      if (right - left > 8) this.addTrunk((left + right) / 2 + (hash(index) - 0.5) * 3);
    }

    /** The later worlds: their own props (cacti, crystals, lollipops...) dotted along the ground. */
    decorateWorld(left, right, index) {
      const props = this.tiles.worldDecor[this.theme];
      for (let x = left + 1.8; x < right - 1.2; x += 4.5 + hash(index * 13 + x) * 4) {
        // Nothing painted right behind a real alien egg, so the two never overlap
        if (this.eggXs.some(eggX => Math.abs(eggX - x) < PROP_EGG_GAP)) continue;
        const prop = props[Math.floor(hash(x * 7) * props.length)];
        const scale = 1.3 + hash(x) * 0.4;
        const mesh = this.addSprite(prop, scale, x, this.groundTop - 0.05, hash(x * 3) < 0.6 ? DECOR_Z : FRONT_DECOR_Z);
        if (prop.canvas.isStickyWeb) {
          // The silk between the twigs (a little narrower than the whole picture)
          const halfWidth = prop.width * PIXEL_SCALE * scale * 0.4;
          this.stickyWebs.push({
            left: x - halfWidth, right: x + halfWidth,
            top: this.groundTop - 0.05 + prop.height * PIXEL_SCALE * scale, bottom: this.groundTop - 0.3
          });
        }
        // In the world that falls up, the props drift off the ground into the sky, over and over
        if (this.theme === 'rising') this.floaters.push({ mesh, baseY: mesh.position.y, climbed: hash(x * 23) * FLOAT_HEIGHT, speed: FLOAT_SPEED * (0.7 + hash(x * 29) * 0.6) });
      }
    }

    addTrunk(x) {
      const TRUNK_WIDTH = 1.4;
      const tileHeight = this.tiles.treetops.height * PIXEL_SCALE;
      this.solidRect('#5a3a25', TRUNK_WIDTH, FILL_DEPTH, x, this.groundTop - tileHeight - FILL_DEPTH / 2 + 0.3, FILL_Z);
      this.solidRect('#3f2819', TRUNK_WIDTH * 0.3, FILL_DEPTH, x - TRUNK_WIDTH * 0.35, this.groundTop - tileHeight - FILL_DEPTH / 2 + 0.3, EDGE_Z);
      this.solidRect('#7a5235', TRUNK_WIDTH * 0.15, FILL_DEPTH, x + TRUNK_WIDTH * 0.4, this.groundTop - tileHeight - FILL_DEPTH / 2 + 0.3, EDGE_Z);
    }
  }

  /** True when a world's ground is solid all the way down (it can have hills), not floating branches or clouds. */
  LevelScenery.hasSolidGround = themeId => Boolean(THEME_STYLE[themeId] && THEME_STYLE[themeId].fill);

  Forest.LevelScenery = LevelScenery;
})(window.Forest);

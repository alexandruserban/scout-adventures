/**
 * Pixel art for the puzzle pieces (see Forest.Puzzles): levers and floor buttons in four colours,
 * the gates they open, and the crates the boy pushes about. Shared by the game and the level editor.
 * Crates are boxes of something found in their world (see CRATES); gate beams, lever stands and
 * button housings are cut from the world's own floating ledges, and gate bars take its ground's
 * darkest colour. When the world art isn't loaded, beams fall back to wood, stone or metal (from
 * Forest.SignArt's styles).
 */
(function (Forest) {
  /** A switch opens every gate of its colour (all of that colour's switches must be on). */
  const COLORS = Object.freeze({
    red: { main: '#ff4d4d', dark: '#a32424', light: '#ffc0c0' },
    blue: { main: '#4fa3ff', dark: '#1f5aa8', light: '#c4e2ff' },
    green: { main: '#5ad06a', dark: '#23803a', light: '#c8f5ce' },
    yellow: { main: '#ffd84a', dark: '#a8861a', light: '#fff4c0' }
  });
  const COLOR_NAMES = Object.freeze(Object.keys(COLORS));
  const colorOf = name => COLORS[name] || COLORS.red;

  /** Sizes in pixels. */
  const BLOCK_PIXELS = 16;
  const LEVER_SIZE = { width: 12, height: 12 };
  /** A floor button: its cap on top, its housing below (BUTTON_BURIED rows sit under the grass line). */
  const BUTTON_SIZE = { width: 12, height: 6 };
  const BUTTON_BURIED = 3;
  /**
   * A gate: its bars, and the beam they hang from (a thick slab of the world's ledge, at the top;
   * `height` is the solid slab). Under the slab hang BEAM_ROOTS rows of machinery (cables, pipes
   * and cogs, either side of the bars): only a picture, nothing stands on or bumps into them.
   */
  const BARS_WIDTH = 10;
  const BEAM_SIZE = { width: 24, height: 8 };
  const BEAM_ROOTS = 10;

  const IRON = '#454a53';
  const IRON_LIGHT = '#9aa0aa';
  const IRON_DARK = '#25282e';
  /** A gate's bars: dark, so they stand out against the sky and the trees alike. */
  const BAR_DARK = '#23262c';
  const BAR_LIGHT = '#5f6670';

  function canvasOf(width, height) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas;
  }

  function painter(canvas) {
    const context = canvas.getContext('2d');
    return (x, y, width, height, color) => {
      context.fillStyle = color;
      context.fillRect(x, y, width, height);
    };
  }

  function styleOf(world) {
    const styles = Forest.SignArt ? Forest.SignArt.STYLES : {};
    return styles[world] || styles.forest || { material: 'planks', board: '#a8743f', light: '#c99559', dark: '#7a4f26', frame: '#4f3216' };
  }

  /** What a world's crates and beams are made of: 'wood', 'stone' or 'metal'. */
  function materialOf(world) {
    const { material } = styleOf(world);
    if (material === 'stone') return 'stone';
    if (material === 'metal' || material === 'screen') return 'metal';
    return 'wood';
  }


  // ==========================================
  // The world's own ground, to cut pieces from
  // ==========================================
  /** Painters of each world's ground tile (32 x 32) and ledges (any width), from the level art. */
  function groundPainters() {
    const levelArt = Forest.LevelSprites || {};
    const worldArt = Forest.WorldSprites || {};
    const environment = Forest.EnvironmentSprites || {};
    return {
      tiles: { forest: environment.createGrassTile, dungeon: levelArt.createDungeonFloorTile, treetops: levelArt.createBranchTile, ...(worldArt.tiles || {}) },
      ledges: { forest: levelArt.createForestLedge, dungeon: levelArt.createStoneSlab, treetops: levelArt.createCloudPlatform, ...(worldArt.platforms || {}) }
    };
  }

  const toHex = ([r, g, b]) => `#${[r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`;
  const luminance = ([r, g, b]) => r * 0.299 + g * 0.587 + b * 0.114;
  /** `color` moved `amount` (0..1) of the way to `target`. */
  const mix = (color, target, amount) => color.map((v, i) => v + (target[i] - v) * amount);
  const fromHex = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  /** A '#rrggbb' colour moved `amount` of the way to another. */
  const mixHex = (color, target, amount) => toHex(mix(fromHex(color), fromHex(target), amount));
  const BLACK = [0, 0, 0];
  const WHITE = [255, 255, 255];

  /** A canvas's pixels as rows of [r, g, b] (null where it's see-through). */
  function pixelsOf(canvas) {
    const { data } = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
    return Array.from({ length: canvas.height }, (_, y) => Array.from({ length: canvas.width }, (_, x) => {
      const i = (y * canvas.width + x) * 4;
      return data[i + 3] >= 128 ? [data[i], data[i + 1], data[i + 2]] : null;
    }));
  }

  /** Its dark, middle and light colours (by brightness, of every solid pixel). */
  function paletteOf(rows) {
    const colors = rows.flat().filter(Boolean).sort((a, b) => luminance(a) - luminance(b));
    if (!colors.length) return null;
    const at = share => colors[Math.min(colors.length - 1, Math.floor(colors.length * share))];
    return { dark: at(0.1), mid: at(0.5), light: at(0.9) };
  }

  /** A world's ground tile and ledges, painted once: { tile, palette, ledge(width, rows) } or null. */
  const groundCache = new Map();
  function groundOf(world) {
    if (groundCache.has(world)) return groundCache.get(world);
    const { tiles, ledges } = groundPainters();
    const paintTile = tiles[world] || tiles.forest;
    const paintLedge = ledges[world] || ledges.forest;
    let ground = null;
    if (paintTile && paintLedge) {
      const tile = pixelsOf(paintTile());
      const palette = paletteOf(tile);
      const ledgeRows = new Map();
      /** `count` rows of a ledge `width` pixels wide, from its walking surface down (fresh arrays). */
      const ledge = (width, count) => {
        if (!ledgeRows.has(width)) {
          const { canvas, surfaceRow = 0 } = paintLedge(width);
          ledgeRows.set(width, pixelsOf(canvas).slice(surfaceRow));
        }
        const rows = ledgeRows.get(width);
        // Thin ledges: their bottom row again
        return Array.from({ length: count }, (_, y) => (rows[Math.min(rows.length - 1, y)] || Array(width).fill(null)).slice());
      };
      if (palette) ground = { tile, palette, ledge };
    }
    groundCache.set(world, ground);
    return ground;
  }

  /** Paint `rows` at (left, top), see-through pixels filled with `fill`. */
  function paintRows(px, rows, left, top, fill) {
    rows.forEach((row, y) => row.forEach((color, x) => px(left + x, top + y, 1, 1, toHex(color || fill))));
  }

  /** What a world's crates splinter into when they break: the crate's own colours. */
  function chipColorsOf(world) {
    const crate = crateOf(world);
    return [crate.board || crate.body || crate.box, crate.dark || crate.frame];
  }

  /** A gate's bars in a world: its ground's darkest colour, deepened so they stand out anywhere. */
  function barColorsOf(world) {
    const ground = world && groundOf(world);
    if (!ground) return { dark: BAR_DARK, light: BAR_LIGHT };
    return { dark: toHex(mix(ground.palette.dark, BLACK, 0.6)), light: toHex(mix(mix(ground.palette.mid, BLACK, 0.25), WHITE, 0.08)) };
  }

  // ==========================================
  // Crates
  // ==========================================
  /**
   * What each world's crates are made of: a kind of box, in colours taken from things in that world.
   *   wood      a plank crate in a frame with a corner-to-corner brace (bands: iron straps, vine: creeper, frost: sparkles)
   *   metal     a riveted box with an inset panel (stripe: a coloured band, hazard: yellow and black, corners: flight-case caps)
   *   tech      a dark panel with glowing seams and a glowing core (gem: a crystal in the middle)
   *   stone     a carved stone chest (seam: glowing cracks)
   *   gift      a wrapped box with a ribbon and a bow
   *   cardboard a taped cardboard box
   */
  const CRATES = {
    forest: { kind: 'wood', board: '#b07a40', light: '#d49a5a', dark: '#7a4f26', frame: '#4a2e14', nail: '#c8c8c8' },
    treetops: { kind: 'wood', board: '#c79a5a', light: '#e4bd7e', dark: '#8f6a38', frame: '#4f5a22', nail: '#d8d0b0', vine: '#6fae3a' },
    dungeon: { kind: 'wood', board: '#6e4a2c', light: '#8e6440', dark: '#4a301a', frame: '#1d1823', nail: '#9aa0aa', bands: '#433a4e' },
    desert: { kind: 'wood', board: '#d8b47a', light: '#f0d4a0', dark: '#a8844c', frame: '#6a4a22', nail: '#f2e6c8' },
    ice: { kind: 'wood', board: '#a8d8f0', light: '#e8f8ff', dark: '#6fa8d0', frame: '#3f7aa8', nail: '#ffffff', frost: '#ffffff' },
    volcano: { kind: 'stone', board: '#3a2c2a', light: '#5a4440', dark: '#221816', frame: '#100a08', seam: '#ff7a2a' },
    candy: { kind: 'gift', box: '#ff8ab8', light: '#ffc2dc', dark: '#d0507f', frame: '#8a1f4f', ribbon: '#7fe0c0', ribbonDark: '#3fa888' },
    moon: { kind: 'metal', body: '#b8bcc8', light: '#e6e8ee', dark: '#7a7e8c', inset: '#9ea2ae', frame: '#3d4050', rivet: '#ffffff' },
    neon: { kind: 'tech', body: '#1a0a2a', light: '#3a1a58', frame: '#05020a', glow: '#ff4fd8', core: '#4fe8ff' },
    crystal: { kind: 'tech', body: '#0e2a33', light: '#1f4f5c', frame: '#041014', glow: '#3fa8b8', core: '#7dfcff', gem: true },
    clockwork: { kind: 'metal', body: '#c49a3a', light: '#ecc874', dark: '#8f6c22', inset: '#a8822c', frame: '#4a3610', rivet: '#fff0b8', stripe: '#8a5a2e' },
    atlantis: { kind: 'metal', body: '#2d7f8c', light: '#5fc0cc', dark: '#1a4f5a', inset: '#236a76', frame: '#0a2030', rivet: '#e8f8ff', stripe: '#f2e6b0' },
    fae: { kind: 'wood', board: '#6a4a8a', light: '#8e6ab0', dark: '#4a2e66', frame: '#1c0e2c', nail: '#ffb8f4', vine: '#5ad06a' },
    mechKeep: { kind: 'metal', body: '#6e757f', light: '#a0a8b2', dark: '#3c4148', inset: '#5c636c', frame: '#1c1f24', rivet: '#d8dee6', stripe: '#ff9a3a' },
    rift: { kind: 'tech', body: '#1c1038', light: '#3a2a6a', frame: '#08041a', glow: '#9a7aff', core: '#4fe8ff' },
    station: { kind: 'metal', body: '#c8d0dc', light: '#eef2f8', dark: '#8a94a4', inset: '#aab4c2', frame: '#3a4458', rivet: '#ffffff', hazard: true },
    noir: { kind: 'wood', board: '#8a8a8a', light: '#b4b4b4', dark: '#5a5a5a', frame: '#1e1e1e', nail: '#e0e0e0' },
    mothership: { kind: 'tech', body: '#0c2014', light: '#1e3e2a', frame: '#020a04', glow: '#5ad06a', core: '#d8ff7a' },
    rainbow: { kind: 'gift', box: '#f4f0ff', light: '#ffffff', dark: '#c8bce8', frame: '#6a4aa8', ribbon: '#ff5a8a', ribbonDark: '#c02a5a', rainbow: true },
    rising: { kind: 'wood', board: '#a890c8', light: '#cab8e6', dark: '#7a6498', frame: '#3a2c50', nail: '#f0e8ff' },
    kitchen: { kind: 'cardboard', box: '#c89a5c', light: '#e2b878', dark: '#9a7040', frame: '#5a3c1c', tape: '#efe2b8' },
    concert: { kind: 'metal', body: '#2a2424', light: '#463e3e', dark: '#141010', inset: '#201a1a', frame: '#000000', rivet: '#e0e0e8', corners: '#c0c0c8' }
  };
  const crateOf = world => CRATES[world] || CRATES.forest;
  const RAINBOW = ['#ff4d4d', '#ffa64d', '#ffe14d', '#5ad06a', '#4fa3ff', '#9a6ad8'];

  const CRATE_PAINTERS = {
    wood(px, c, s) {
      px(0, 0, s, s, c.frame);
      px(1, 1, s - 2, s - 2, c.board);
      // Planks inside the frame
      [6, 10].forEach(y => px(3, y, s - 6, 1, c.dark));
      px(2, 2, s - 4, 1, c.dark);
      px(2, s - 3, s - 4, 1, c.dark);
      px(2, 2, 1, s - 4, c.dark);
      px(s - 3, 2, 1, s - 4, c.dark);
      px(1, 1, s - 2, 1, c.light);
      px(1, 1, 1, s - 2, c.light);
      // The brace
      for (let i = 3; i <= s - 4; i++) {
        px(i, s - 1 - i, 1, 1, c.light);
        px(i, s - i, 1, 1, c.dark);
      }
      if (c.bands) {
        [4, s - 5].forEach(y => { px(0, y, s, 2, c.bands); px(1, y, s - 2, 1, mixHex(c.bands, '#ffffff', 0.3)); });
      }
      [[1, 1], [s - 2, 1], [1, s - 2], [s - 2, s - 2]].forEach(([x, y]) => px(x, y, 1, 1, c.nail));
      if (c.vine) {
        [[0, 9], [1, 10], [2, 10], [3, 11], [3, 12], [2, 13], [4, 12], [5, 13], [6, 14], [7, 15], [11, 0], [12, 1], [13, 1], [14, 2], [15, 3]]
          .forEach(([x, y]) => px(x, y, 1, 1, c.vine));
        [[2, 9], [5, 12], [12, 0], [14, 3]].forEach(([x, y]) => px(x, y, 1, 1, mixHex(c.vine, '#ffffff', 0.45)));
      }
      if (c.frost) {
        [[4, 4], [11, 5], [6, 12], [12, 11], [9, 8]].forEach(([x, y]) => px(x, y, 1, 1, c.frost));
        px(1, 0, s - 2, 1, c.frost);
      }
    },
    metal(px, c, s) {
      px(0, 0, s, s, c.frame);
      px(1, 1, s - 2, s - 2, c.body);
      px(3, 3, s - 6, s - 6, c.inset);
      px(3, 3, s - 6, 1, c.dark);
      px(3, 3, 1, s - 6, c.dark);
      px(1, 1, s - 2, 1, c.light);
      px(1, 1, 1, s - 2, c.light);
      px(1, s - 2, s - 2, 1, c.dark);
      px(s - 2, 1, 1, s - 2, c.dark);
      if (c.hazard) {
        for (let x = 3; x < s - 3; x++) {
          [7, 8].forEach(y => px(x, y, 1, 1, Math.floor((x + y) / 2) % 2 ? '#ffcc33' : '#2a2a2a'));
        }
      } else if (c.stripe) {
        px(3, 7, s - 6, 2, c.stripe);
        px(3, 7, s - 6, 1, mixHex(c.stripe, '#ffffff', 0.3));
      } else {
        // A handle
        px(5, 7, 6, 2, c.dark);
        px(6, 7, 4, 1, c.light);
      }
      if (c.corners) {
        [[0, 0], [s - 3, 0], [0, s - 3], [s - 3, s - 3]].forEach(([x, y]) => { px(x, y, 3, 3, c.corners); px(x + 1, y + 1, 1, 1, '#ffffff'); });
      } else {
        [[2, 2], [s - 3, 2], [2, s - 3], [s - 3, s - 3]].forEach(([x, y]) => px(x, y, 1, 1, c.rivet));
      }
    },
    tech(px, c, s) {
      px(0, 0, s, s, c.frame);
      px(1, 1, s - 2, s - 2, c.body);
      px(1, 1, s - 2, 1, c.light);
      // Glowing seams round a panel, broken at the middle of each side
      const g = c.glow;
      px(3, 3, 4, 1, g); px(9, 3, 4, 1, g);
      px(3, s - 4, 4, 1, g); px(9, s - 4, 4, 1, g);
      px(3, 4, 1, 3, g); px(3, 9, 1, 3, g);
      px(s - 4, 4, 1, 3, g); px(s - 4, 9, 1, 3, g);
      if (c.gem) {
        // A crystal growing out of the middle
        [[7, 5, 2, 6], [6, 7, 4, 3]].forEach(([x, y, w, h]) => px(x, y, w, h, c.core));
        px(7, 6, 1, 3, '#ffffff');
        px(9, 8, 1, 2, g);
      } else {
        px(6, 6, 4, 4, c.core);
        px(7, 7, 2, 2, '#ffffff');
        px(6, 6, 1, 1, c.body); px(9, 6, 1, 1, c.body); px(6, 9, 1, 1, c.body); px(9, 9, 1, 1, c.body);
      }
      // Corner caps
      [[1, 1], [s - 3, 1], [1, s - 3], [s - 3, s - 3]].forEach(([x, y]) => px(x, y, 2, 2, c.light));
    },
    stone(px, c, s) {
      px(0, 0, s, s, c.frame);
      px(1, 1, s - 2, s - 2, c.board);
      px(1, 1, s - 2, 1, c.light);
      px(1, 1, 1, s - 2, c.light);
      px(1, s - 2, s - 2, 1, c.dark);
      px(s - 2, 1, 1, s - 2, c.dark);
      // A carved lid line and a sunken panel
      px(1, 4, s - 2, 1, c.dark);
      px(1, 5, s - 2, 1, c.light);
      px(4, 7, s - 8, 6, c.dark);
      px(5, 8, s - 10, 4, c.board);
      if (c.seam) {
        [[6, 9], [7, 10], [8, 9], [9, 10], [3, 2], [4, 3], [11, 2], [12, 3], [2, 12], [13, 13]].forEach(([x, y]) => px(x, y, 1, 1, c.seam));
        px(7, 9, 2, 1, mixHex(c.seam, '#ffffff', 0.5));
      }
    },
    gift(px, c, s) {
      px(0, 2, s, s - 2, c.frame);
      px(1, 3, s - 2, s - 4, c.box);
      px(1, 3, s - 2, 1, c.light);
      px(1, s - 2, s - 2, 1, c.dark);
      // The lid
      px(0, 2, s, 4, c.frame);
      px(1, 3, s - 2, 2, c.light);
      px(1, 5, s - 2, 1, c.dark);
      if (c.rainbow) {
        RAINBOW.forEach((color, i) => px(1, 7 + i, s - 2, 1, color));
      }
      // The ribbon, down and across, and its bow
      px(7, 2, 2, s - 3, c.ribbon);
      px(8, 2, 1, s - 3, c.ribbonDark);
      if (!c.rainbow) {
        px(1, 9, s - 2, 2, c.ribbon);
        px(1, 10, s - 2, 1, c.ribbonDark);
      }
      px(4, 0, 3, 2, c.ribbon); px(9, 0, 3, 2, c.ribbon);
      px(5, 0, 1, 1, c.ribbonDark); px(10, 0, 1, 1, c.ribbonDark);
      px(6, 1, 4, 2, c.ribbonDark);
      px(7, 1, 2, 1, c.ribbon);
    },
    cardboard(px, c, s) {
      px(0, 0, s, s, c.frame);
      px(1, 1, s - 2, s - 2, c.box);
      px(1, 1, s - 2, 1, c.light);
      px(1, s - 2, s - 2, 1, c.dark);
      px(s - 2, 1, 1, s - 2, c.dark);
      // The flaps' edge, and tape over the join
      px(1, 5, s - 2, 1, c.dark);
      px(6, 0, 4, 9, c.tape);
      px(6, 8, 4, 1, mixHex(c.tape, '#000000', 0.15));
      // A shipping label
      px(3, 10, 5, 4, c.tape);
      px(4, 11, 3, 1, c.dark);
      px(4, 12, 2, 1, c.dark);
      // A dent
      px(11, 8, 2, 1, c.dark);
      px(11, 9, 2, 1, c.light);
    }
  };

  /**
   * A pushable crate (16 x 16 pixels): a box of something found in its world — a plank crate, a
   * brass or iron box, an ice crate, a glowing tech case, a carved stone chest, a gift box or a
   * cardboard box (see CRATES).
   */
  function paintBlock(world) {
    const canvas = canvasOf(BLOCK_PIXELS, BLOCK_PIXELS);
    const crate = crateOf(world);
    CRATE_PAINTERS[crate.kind](painter(canvas), crate, BLOCK_PIXELS);
    return canvas;
  }

  /**
   * A lever on a little stand: leaning left when off, right when on. Its knob is its colour,
   * and the lamp on its stand lights up while it's on.
   */
  function paintLever(colorName, isOn, world) {
    const { width, height } = LEVER_SIZE;
    const canvas = canvasOf(width, height);
    const px = painter(canvas);
    const color = colorOf(colorName);
    // The stick, from its pivot on the stand up to the knob
    const pivotX = 5.5;
    const pivotY = 8.5;
    const lean = isOn ? 0.62 : -0.62;
    const length = 7;
    for (let step = 0; step <= length; step += 0.5) {
      const x = Math.round(pivotX + Math.sin(lean) * step - 0.5);
      const y = Math.round(pivotY - Math.cos(lean) * step - 0.5);
      px(x, y, 1, 1, step < 1 ? IRON_DARK : '#c8ccd2');
    }
    const knobX = Math.round(pivotX + Math.sin(lean) * length - 1.5);
    const knobY = Math.round(pivotY - Math.cos(lean) * length - 1.5);
    px(knobX, knobY, 3, 3, color.main);
    px(knobX, knobY, 1, 1, color.light);
    px(knobX + 2, knobY + 2, 1, 1, color.dark);
    // The stand: a piece of the world's ledge (iron when there's none)
    const ground = world && groundOf(world);
    if (ground) {
      const stand = ground.ledge(10, 3);
      const edge = mix(ground.palette.dark, BLACK, 0.55);
      stand.forEach((row, y) => { row[0] = row[9] = edge; if (y === 2) row.fill(edge); });
      paintRows(px, stand, 1, 9, ground.palette.mid);
      px(4, 10, 4, 1, toHex(edge));
      px(5, 10, 2, 1, isOn ? color.light : color.dark);
    } else {
      px(1, 9, 10, 3, IRON_DARK);
      px(2, 9, 8, 1, IRON_LIGHT);
      px(2, 10, 8, 1, IRON);
      px(4, 10, 4, 1, isOn ? color.light : color.dark);
    }
    return canvas;
  }

  /**
   * A floor button set into the ground: only its coloured cap shows above the grass (three pixels
   * up; pressed, one lit pixel). The iron housing under it is below the grass line (hidden in the
   * game, shown in the level editor).
   */
  function paintButton(colorName, isPressed, world) {
    const { width, height } = BUTTON_SIZE;
    const canvas = canvasOf(width, height);
    const px = painter(canvas);
    const color = colorOf(colorName);
    const ground = height - BUTTON_BURIED; // first row under the grass line
    if (isPressed) {
      px(2, ground - 1, width - 4, 1, color.light);
    } else {
      px(2, ground - 3, width - 4, 3, color.main);
      px(3, ground - 3, width - 6, 1, color.light);
      px(2, ground - 1, width - 4, 1, color.dark);
    }
    // The housing: a piece of the world's ledge (iron when there's none)
    const worldGround = world && groundOf(world);
    if (worldGround) {
      const housing = worldGround.ledge(width, BUTTON_BURIED);
      const edge = mix(worldGround.palette.dark, BLACK, 0.55);
      housing.forEach(row => { row[0] = row[width - 1] = edge; });
      paintRows(px, housing, 0, ground, worldGround.palette.mid);
    } else {
      px(0, ground, width, BUTTON_BURIED, IRON_DARK);
      px(1, ground, width - 2, 1, IRON_LIGHT);
    }
    return canvas;
  }

  /**
   * The machinery hanging under a gate's slab (BEAM_ROOTS rows, BEAM_SIZE.width wide), like roots:
   * a geared collar the bars come down out of, a brass pipe either side into a cog, and cables
   * trailing down like a tangle of roots. The middle (where the bars are) is left clear under the collar.
   *   c/C cable (its tip)   P/p pipe   K/k/b collar (bolts)   g/G/q cog (light, dark)   h its hub
   */
  const BEAM_ROOT_ROWS = [
    '.c.Pp.kKKKKKKKKKKk.Pp..c',
    '.c.Pp.kkbkkkkkkbkk.Pp..c',
    'c..Pp.c..........c.gpg.c',
    'c..Pp.C..........cgGGggc',
    'c..gpg...........c.ghg.c',
    'c.gGGgg..........cgqqqgc',
    '.c.ghg...........c.q.q.c',
    '.cgqqqg...........c...c.',
    '.c.q.q............C...c.',
    '.C...................C..'
  ];

  /** The colours of the gate machinery, nudged towards the world's ground so it sits in. */
  function rootColorsOf(ground) {
    const tint = (hex, amount = 0.25) => (ground ? toHex(mix(fromHex(hex), ground.palette.mid, amount)) : hex);
    const cable = ground ? toHex(mix(ground.palette.dark, BLACK, 0.45)) : IRON_DARK;
    return {
      c: cable, C: mixHex(cable, '#ffffff', 0.35),
      P: tint('#b88a34'), p: tint('#6e5418'),
      K: tint(IRON, 0.2), k: tint(IRON_DARK, 0.15), b: IRON_LIGHT,
      g: tint('#c49a3a'), G: tint('#f0d07c', 0.15), q: tint('#8a6620'), h: tint('#2e2210', 0.1)
    };
  }

  /**
   * The beam a gate's bars hang from: a thick slab of the world's own ledge, its underside
   * narrowing and in shadow like a floating chunk of ground, its colour's lamp set in the middle of
   * its face (bright while it's open), with mechanical roots hanging underneath (see BEAM_ROOT_ROWS).
   */
  function paintBeam(colorName, world, isOpen) {
    const { width, height } = BEAM_SIZE;
    const canvas = canvasOf(width, height + BEAM_ROOTS);
    const px = painter(canvas);
    const color = colorOf(colorName);
    const ground = groundOf(world);
    let lampFrame;
    if (ground) {
      const slab = ground.ledge(width, height);
      const shade = mix(ground.palette.dark, BLACK, 0.3);
      slab.forEach((row, y) => row.forEach((pixel, x) => {
        // Solid all through, but the bottom two rows keep the ledge's own ragged edge and draw in
        // at the corners; the underside in shadow
        const inset = y === height - 1 ? 2 : y === height - 2 ? 1 : 0;
        if (x < inset || x >= width - inset) return;
        let colorHere = pixel || (y < height - 2 ? ground.palette.mid : null);
        if (!colorHere) return;
        if (y === height - 1) colorHere = mix(colorHere, shade, 0.6);
        else if (y === height - 2) colorHere = mix(colorHere, shade, 0.3);
        px(x, y, 1, 1, toHex(colorHere));
      }));
      lampFrame = toHex(mix(ground.palette.dark, BLACK, 0.55));
    } else {
      const style = styleOf(world);
      const material = materialOf(world);
      const body = material === 'metal' ? { board: '#6e757f', light: '#a0a8b2', dark: '#3c4148', frame: IRON_DARK }
        : material === 'stone' ? style : { board: '#8a5a2e', light: '#b07a40', dark: '#5a3a1c', frame: '#3a2410' };
      px(1, 0, width - 2, height - 1, body.board);
      px(0, 1, width, height - 3, body.board);
      px(1, 0, width - 2, 1, body.light);
      px(1, height - 2, width - 2, 1, body.dark);
      px(3, height - 1, width - 6, 1, body.dark);
      lampFrame = body.frame;
    }
    // The lamp, in a little dark socket
    const lampX = width / 2 - 2;
    px(lampX - 1, 2, 6, 4, lampFrame);
    px(lampX, 3, 4, 2, isOpen ? color.light : color.main);
    if (isOpen) px(lampX + 1, 3, 2, 1, '#ffffff');
    // The machinery underneath
    const colors = rootColorsOf(ground);
    BEAM_ROOT_ROWS.forEach((row, y) => [...row].forEach((key, x) => {
      if (colors[key] && x < width) px(x, height + y, 1, 1, colors[key]);
    }));
    return canvas;
  }

  /**
   * A gate's iron bars, `heightPixels` tall, of which only the top `shownPixels` are down (the
   * rest has gone up into the beam). Its cross pieces are its colour; pointed tips at the bottom.
   * The bars themselves are the world's ground's darkest colour, deepened (iron without a world).
   */
  function paintBars(heightPixels, shownPixels, colorName, world) {
    const canvas = canvasOf(BARS_WIDTH, Math.max(1, heightPixels));
    const px = painter(canvas);
    const shown = Math.max(0, Math.min(heightPixels, Math.round(shownPixels)));
    if (shown <= 0) return canvas;
    const color = colorOf(colorName);
    const metal = barColorsOf(world);
    const bars = [0, 4, 8];
    bars.forEach(x => {
      px(x, 0, 2, Math.max(0, shown - 2), metal.dark);
      px(x, 0, 1, Math.max(0, shown - 2), metal.light);
      // The pointed tip
      if (shown >= 2) px(x, shown - 2, 2, 1, metal.dark);
      px(x, shown - 1, 1, 1, metal.light);
    });
    // Cross pieces in its colour every 14 pixels, from just above the tips up
    for (let y = shown - 8; y >= 0; y -= 14) {
      px(0, y, BARS_WIDTH, 2, color.main);
      px(0, y + 1, BARS_WIDTH, 1, color.dark);
    }
    return canvas;
  }

  Forest.PuzzleArt = Object.freeze({
    COLORS,
    COLOR_NAMES,
    colorOf,
    BLOCK_PIXELS,
    LEVER_SIZE,
    BUTTON_SIZE,
    BUTTON_BURIED,
    BARS_WIDTH,
    BEAM_SIZE,
    BEAM_ROOTS,
    materialOf,
    chipColorsOf,
    paintBlock,
    paintLever,
    paintButton,
    paintBeam,
    paintBars
  });
})(window.Forest);

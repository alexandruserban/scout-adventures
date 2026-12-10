/**
 * Pixel art for the puzzle pieces (see Forest.Puzzles): levers and floor buttons in four colours,
 * the gates they open, and the crates the boy pushes about. Shared by the game and the level editor.
 * Everything is cut from the world's own ground: crates from its ground tile (a block of the very
 * ground the boy walks on), gate beams, lever stands and button housings from its floating ledges,
 * and gate bars and splinters take that ground's darkest and middle colours. When the world art
 * isn't loaded, crates and beams fall back to wood, stone or metal (from Forest.SignArt's styles).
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
  /** A gate: its bars, and the beam they hang from (wider, at the top). */
  const BARS_WIDTH = 10;
  const BEAM_SIZE = { width: 16, height: 6 };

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

  /** What a world's crates splinter into when they break: its ground's middle and dark colours. */
  function chipColorsOf(world) {
    const ground = groundOf(world);
    if (ground) return [toHex(ground.palette.mid), toHex(ground.palette.dark)];
    return { wood: ['#b07a40', '#7a4f26'], stone: ['#a9aeb8', '#60656e'], metal: ['#a8b0ba', '#5c636c'] }[materialOf(world)];
  }

  /** A gate's bars in a world: its ground's darkest colour, deepened so they stand out anywhere. */
  function barColorsOf(world) {
    const ground = world && groundOf(world);
    if (!ground) return { dark: BAR_DARK, light: BAR_LIGHT };
    return { dark: toHex(mix(ground.palette.dark, BLACK, 0.6)), light: toHex(mix(mix(ground.palette.mid, BLACK, 0.25), WHITE, 0.08)) };
  }

  /**
   * A pushable crate (16 x 16 pixels): a block cut out of the world's ground tile (its top edge
   * and all), framed in its own darkest colour and lit along the top and left.
   */
  function paintBlock(world) {
    const canvas = canvasOf(BLOCK_PIXELS, BLOCK_PIXELS);
    const px = painter(canvas);
    const ground = groundOf(world);
    if (ground) {
      const size = BLOCK_PIXELS;
      const { tile, palette } = ground;
      // From the first row that's mostly solid (grass blades and icing drips above it are left out)
      const firstSolid = tile.findIndex(row => row.slice(0, size).filter(Boolean).length >= size * 0.75);
      const top = Math.max(0, Math.min(tile.length - size, firstSolid));
      const fill = mix(palette.mid, BLACK, 0.2);
      const block = tile.slice(top, top + size).map(row => row.slice(0, size).map(color => color || fill));
      // Lit top and left, shaded bottom and right, inside a dark frame
      for (let i = 1; i < size - 1; i++) {
        block[1][i] = mix(block[1][i], WHITE, 0.3);
        block[i][1] = mix(block[i][1], WHITE, 0.2);
        block[size - 2][i] = mix(block[size - 2][i], BLACK, 0.35);
        block[i][size - 2] = mix(block[i][size - 2], BLACK, 0.3);
      }
      const frame = mix(palette.dark, BLACK, 0.55);
      for (let i = 0; i < size; i++) {
        block[0][i] = block[size - 1][i] = block[i][0] = block[i][size - 1] = frame;
      }
      // A bolt in each corner
      const bolt = mix(palette.light, WHITE, 0.4);
      [[2, 2], [size - 3, 2], [2, size - 3], [size - 3, size - 3]].forEach(([x, y]) => { block[y][x] = bolt; });
      paintRows(px, block, 0, 0, fill);
      return canvas;
    }
    const style = styleOf(world);
    const size = BLOCK_PIXELS;
    const material = materialOf(world);
    if (material === 'stone') {
      px(0, 0, size, size, style.frame);
      px(1, 1, size - 2, size - 2, style.board);
      px(1, 1, size - 2, 1, style.light);
      px(1, 1, 1, size - 2, style.light);
      px(1, size - 2, size - 2, 1, style.dark);
      px(size - 2, 1, 1, size - 2, style.dark);
      // Two cut stones and a crack
      px(1, 8, size - 2, 1, style.dark);
      px(7, 1, 1, 7, style.dark);
      px(10, 9, 1, 6, style.dark);
      [[4, 11], [5, 12], [5, 13]].forEach(([x, y]) => px(x, y, 1, 1, style.dark));
      return canvas;
    }
    if (material === 'metal') {
      const accent = style.frame || '#ffb347';
      px(0, 0, size, size, IRON_DARK);
      px(1, 1, size - 2, size - 2, '#7a828c');
      px(3, 3, size - 6, size - 6, '#5c636c');
      px(1, 1, size - 2, 1, '#a8b0ba');
      px(1, size - 2, size - 2, 1, '#4a5058');
      // A coloured stripe and a rivet in each corner
      px(3, 7, size - 6, 2, accent);
      [[2, 2], [size - 3, 2], [2, size - 3], [size - 3, size - 3]].forEach(([x, y]) => px(x, y, 1, 1, '#d8dee6'));
      return canvas;
    }
    // Wood: planks in a frame, with a brace from corner to corner
    const wood = { board: '#b07a40', light: '#d49a5a', dark: '#7a4f26', frame: '#4a2e14' };
    px(0, 0, size, size, wood.frame);
    px(1, 1, size - 2, size - 2, wood.board);
    px(3, 3, size - 6, size - 6, wood.board);
    [6, 10].forEach(y => px(3, y, size - 6, 1, wood.dark));
    // The frame's inner edge
    px(2, 2, size - 4, 1, wood.dark);
    px(2, size - 3, size - 4, 1, wood.dark);
    px(2, 2, 1, size - 4, wood.dark);
    px(size - 3, 2, 1, size - 4, wood.dark);
    px(1, 1, size - 2, 1, wood.light);
    // The brace
    for (let i = 3; i <= size - 4; i++) {
      px(i, size - 1 - i, 1, 1, wood.light);
      px(i, size - i, 1, 1, wood.dark);
    }
    [[1, 1], [size - 2, 1], [1, size - 2], [size - 2, size - 2]].forEach(([x, y]) => px(x, y, 1, 1, '#c8c8c8'));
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

  /** The beam a gate's bars hang from, its colour's lamp in the middle (bright while it's open). */
  function paintBeam(colorName, world, isOpen) {
    const { width, height } = BEAM_SIZE;
    const canvas = canvasOf(width, height);
    const px = painter(canvas);
    const color = colorOf(colorName);
    const ground = groundOf(world);
    if (ground) {
      // A piece of the world's ledge, framed in its darkest colour
      const beam = ground.ledge(width, height);
      const frame = mix(ground.palette.dark, BLACK, 0.55);
      beam.forEach((row, y) => row.forEach((_, x) => {
        if (x === 0 || y === 0 || x === width - 1 || y === height - 1) row[x] = frame;
      }));
      paintRows(px, beam, 0, 0, ground.palette.mid);
      const lampFrame = toHex(frame);
      px(5, 2, 1, 2, lampFrame);
      px(10, 2, 1, 2, lampFrame);
      px(6, 2, 4, 2, isOpen ? color.light : color.main);
      if (isOpen) px(7, 2, 2, 1, '#ffffff');
      return canvas;
    }
    const style = styleOf(world);
    const material = materialOf(world);
    const body = material === 'metal' ? { board: '#6e757f', light: '#a0a8b2', dark: '#3c4148', frame: IRON_DARK }
      : material === 'stone' ? style : { board: '#8a5a2e', light: '#b07a40', dark: '#5a3a1c', frame: '#3a2410' };
    px(0, 0, width, height, body.frame);
    px(1, 1, width - 2, height - 2, body.board);
    px(1, 1, width - 2, 1, body.light);
    px(1, height - 2, width - 2, 1, body.dark);
    px(6, 2, 4, 2, isOpen ? color.light : color.main);
    if (isOpen) px(7, 2, 2, 1, '#ffffff');
    px(5, 2, 1, 2, body.frame);
    px(10, 2, 1, 2, body.frame);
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
    materialOf,
    chipColorsOf,
    paintBlock,
    paintLever,
    paintButton,
    paintBeam,
    paintBars
  });
})(window.Forest);

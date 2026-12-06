/**
 * Pixel art for the puzzle pieces (see Forest.Puzzles): levers and floor buttons in four colours,
 * the gates they open, and the crates the boy pushes about. Shared by the game and the level editor.
 * Crates and gate beams take their world's look (wood, stone or metal, from Forest.SignArt's styles).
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

  /** A pushable crate (16 x 16 pixels): a wooden crate, a stone block or a metal box. */
  function paintBlock(world) {
    const canvas = canvasOf(BLOCK_PIXELS, BLOCK_PIXELS);
    const px = painter(canvas);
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
  function paintLever(colorName, isOn) {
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
    // The stand
    px(1, 9, 10, 3, IRON_DARK);
    px(2, 9, 8, 1, IRON_LIGHT);
    px(2, 10, 8, 1, IRON);
    px(4, 10, 4, 1, isOn ? color.light : color.dark);
    return canvas;
  }

  /**
   * A floor button set into the ground: only its coloured cap shows above the grass (three pixels
   * up; pressed, one lit pixel). The iron housing under it is below the grass line (hidden in the
   * game, shown in the level editor).
   */
  function paintButton(colorName, isPressed) {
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
    px(0, ground, width, BUTTON_BURIED, IRON_DARK);
    px(1, ground, width - 2, 1, IRON_LIGHT);
    return canvas;
  }

  /** The beam a gate's bars hang from, its colour's lamp in the middle (bright while it's open). */
  function paintBeam(colorName, world, isOpen) {
    const { width, height } = BEAM_SIZE;
    const canvas = canvasOf(width, height);
    const px = painter(canvas);
    const color = colorOf(colorName);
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
   */
  function paintBars(heightPixels, shownPixels, colorName) {
    const canvas = canvasOf(BARS_WIDTH, Math.max(1, heightPixels));
    const px = painter(canvas);
    const shown = Math.max(0, Math.min(heightPixels, Math.round(shownPixels)));
    if (shown <= 0) return canvas;
    const color = colorOf(colorName);
    const bars = [0, 4, 8];
    bars.forEach(x => {
      px(x, 0, 2, Math.max(0, shown - 2), BAR_DARK);
      px(x, 0, 1, Math.max(0, shown - 2), BAR_LIGHT);
      // The pointed tip
      if (shown >= 2) px(x, shown - 2, 2, 1, BAR_DARK);
      px(x, shown - 1, 1, 1, BAR_LIGHT);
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
    paintBlock,
    paintLever,
    paintButton,
    paintBeam,
    paintBars
  });
})(window.Forest);

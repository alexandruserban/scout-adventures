/**
 * Message boards: how a sign from a level looks. Each world has its own (wooden planks in the
 * forest, stone in the dungeon, ice on the peaks, a glowing screen in the future worlds...), with
 * the message in a little built-in pixel font (3x5 letters), so it needs no web font and reads the
 * same everywhere. The game (messageSigns.js) and the level editor both draw signs with this.
 *
 * A sign in a level: { x, y, text, effect?: 'still'|'blink'|'scroll', size?: 1|2, ink?: '#rrggbb',
 * width?: letters shown at once when scrolling }. x is its middle, y the surface it stands on.
 */
(function (Forest) {
  // ==========================================
  // The font
  // ==========================================
  const GLYPH_WIDTH = 3;
  const GLYPH_HEIGHT = 5;
  /** Each letter takes this many pixels across (a pixel gap after it) and each line this many down. */
  const ADVANCE = GLYPH_WIDTH + 1;
  const LINE_HEIGHT = GLYPH_HEIGHT + 2;
  /** The heart letter (typed as <3), and the accents taken off letters (written as codes, so the file stays plain ASCII). */
  const HEART = String.fromCharCode(0x2665);
  const ACCENT_MARKS = new RegExp('[' + String.fromCharCode(0x300) + '-' + String.fromCharCode(0x36f) + ']', 'g');
  const GLYPHS = {
    A: ['.#.', '#.#', '###', '#.#', '#.#'], B: ['##.', '#.#', '##.', '#.#', '##.'], C: ['.##', '#..', '#..', '#..', '.##'],
    D: ['##.', '#.#', '#.#', '#.#', '##.'], E: ['###', '#..', '##.', '#..', '###'], F: ['###', '#..', '##.', '#..', '#..'],
    G: ['.##', '#..', '#.#', '#.#', '.##'], H: ['#.#', '#.#', '###', '#.#', '#.#'], I: ['###', '.#.', '.#.', '.#.', '###'],
    J: ['..#', '..#', '..#', '#.#', '.#.'], K: ['#.#', '#.#', '##.', '#.#', '#.#'], L: ['#..', '#..', '#..', '#..', '###'],
    M: ['#.#', '###', '###', '#.#', '#.#'], N: ['##.', '#.#', '#.#', '#.#', '#.#'], O: ['.#.', '#.#', '#.#', '#.#', '.#.'],
    P: ['##.', '#.#', '##.', '#..', '#..'], Q: ['.#.', '#.#', '#.#', '##.', '.##'], R: ['##.', '#.#', '##.', '#.#', '#.#'],
    S: ['.##', '#..', '.#.', '..#', '##.'], T: ['###', '.#.', '.#.', '.#.', '.#.'], U: ['#.#', '#.#', '#.#', '#.#', '###'],
    V: ['#.#', '#.#', '#.#', '#.#', '.#.'], W: ['#.#', '#.#', '###', '###', '#.#'], X: ['#.#', '#.#', '.#.', '#.#', '#.#'],
    Y: ['#.#', '#.#', '.#.', '.#.', '.#.'], Z: ['###', '..#', '.#.', '#..', '###'],
    0: ['###', '#.#', '#.#', '#.#', '###'], 1: ['.#.', '##.', '.#.', '.#.', '###'], 2: ['##.', '..#', '.#.', '#..', '###'],
    3: ['##.', '..#', '.#.', '..#', '##.'], 4: ['#.#', '#.#', '###', '..#', '..#'], 5: ['###', '#..', '##.', '..#', '##.'],
    6: ['.##', '#..', '###', '#.#', '###'], 7: ['###', '..#', '.#.', '.#.', '.#.'], 8: ['###', '#.#', '###', '#.#', '###'],
    9: ['###', '#.#', '###', '..#', '##.'],
    ' ': ['...', '...', '...', '...', '...'], '.': ['...', '...', '...', '...', '.#.'], ',': ['...', '...', '...', '.#.', '#..'],
    '!': ['.#.', '.#.', '.#.', '...', '.#.'], '?': ['##.', '..#', '.#.', '...', '.#.'], ':': ['...', '.#.', '...', '.#.', '...'],
    ';': ['...', '.#.', '...', '.#.', '#..'], '-': ['...', '...', '###', '...', '...'], '+': ['...', '.#.', '###', '.#.', '...'],
    '=': ['...', '###', '...', '###', '...'], "'": ['.#.', '.#.', '...', '...', '...'], '"': ['#.#', '#.#', '...', '...', '...'],
    '/': ['..#', '..#', '.#.', '#..', '#..'], '(': ['.#.', '#..', '#..', '#..', '.#.'], ')': ['.#.', '..#', '..#', '..#', '.#.'],
    '<': ['..#', '.#.', '#..', '.#.', '..#'], '>': ['#..', '.#.', '..#', '.#.', '#..'], '*': ['#.#', '.#.', '#.#', '...', '...'],
    '#': ['#.#', '###', '#.#', '###', '#.#'], '&': ['.#.', '#.#', '.#.', '#.#', '.##'], '%': ['#.#', '..#', '.#.', '#..', '#.#'],
    '_': ['...', '...', '...', '...', '###'], '$': ['.##', '##.', '.#.', '.##', '##.'], '@': ['###', '#.#', '#.#', '#..', '.##'],
    '^': ['.#.', '#.#', '...', '...', '...'], '~': ['...', '.#.', '#.#', '...', '...'],
    // A heart: type <3
    [HEART]: ['#.#', '###', '###', '.#.', '...']
  };

  /** The text as the font can draw it: capitals, accents taken off (a -> A), <3 a heart, the rest a "?". */
  function normalize(text) {
    return String(text || '')
      .replace(/<3/g, HEART)
      .normalize('NFD').replace(ACCENT_MARKS, '')
      .toUpperCase()
      .split('')
      .map(char => (char === '\n' || GLYPHS[char] ? char : '?'))
      .join('');
  }

  // ==========================================
  // Each world's sign
  // ==========================================
  // material: how the board is painted (see paintBoard); board/light/dark its colours, frame the
  // border, post the legs, ink the letters
  const STYLES = {
    forest: { material: 'planks', board: '#a8743f', light: '#c99559', dark: '#7a4f26', frame: '#4f3216', post: '#6b4423', ink: '#3a2310' },
    candy: { material: 'candy', board: '#ffc2dc', light: '#ffe3ef', dark: '#f08ab8', frame: '#e8345a', post: '#ffffff', ink: '#8a1f4f' },
    treetops: { material: 'planks', board: '#d9c08a', light: '#efdcae', dark: '#b39561', frame: '#6f8a3a', post: '#8a6a3c', ink: '#3d4f1c' },
    dungeon: { material: 'stone', board: '#8a8f99', light: '#a9aeb8', dark: '#60656e', frame: '#3a3d44', post: '#4f535b', ink: '#22252b' },
    desert: { material: 'stone', board: '#e2c48d', light: '#f2dcae', dark: '#c09a5c', frame: '#8a6232', post: '#9c7240', ink: '#5a3412' },
    ice: { material: 'ice', board: '#cfeaf8', light: '#ffffff', dark: '#9ccbe6', frame: '#5d93ba', post: '#7fb2d6', ink: '#1d4f7a' },
    volcano: { material: 'stone', board: '#4a3a36', light: '#6a524a', dark: '#2e2320', frame: '#1c1412', post: '#2e2320', ink: '#ffb347' },
    moon: { material: 'stone', board: '#c9ccd6', light: '#e6e8ee', dark: '#9ea2ae', frame: '#5d6170', post: '#7a7e8c', ink: '#2d3040' },
    fae: { material: 'screen', board: '#2a1640', light: '#3a2058', dark: '#1c0e2c', frame: '#b07ad8', post: '#8a5cb0', ink: '#ffb8f4' },
    crystal: { material: 'screen', board: '#0e2a33', light: '#173c47', dark: '#081c22', frame: '#3fa8b8', post: '#2d7f8c', ink: '#7dfcff' },
    atlantis: { material: 'screen', board: '#0a2040', light: '#12305a', dark: '#06142a', frame: '#3f8fc0', post: '#2d6a90', ink: '#7df9ff' },
    neon: { material: 'screen', board: '#1a0a2a', light: '#2a1240', dark: '#10061c', frame: '#ff4fd8', post: '#6a2a7a', ink: '#ff8af0' },
    clockwork: { material: 'metal', board: '#c49a3a', light: '#e6c06a', dark: '#8f6c22', frame: '#5a4212', post: '#7a5a1c', ink: '#3a2a08' },
    mechKeep: { material: 'metal', board: '#6e757f', light: '#8f97a2', dark: '#4c525a', frame: '#2c3036', post: '#3c4148', ink: '#ff9a3a' },
    rift: { material: 'screen', board: '#1c1038', light: '#2a1a52', dark: '#120a26', frame: '#9a7aff', post: '#5a4aa0', ink: '#d2b8ff' },
    station: { material: 'screen', board: '#0e1a33', light: '#16264a', dark: '#0a1224', frame: '#7a9acc', post: '#55709a', ink: '#9ad0ff' },
    noir: { material: 'planks', board: '#9a9a9a', light: '#bcbcbc', dark: '#6e6e6e', frame: '#2e2e2e', post: '#4a4a4a', ink: '#141414' },
    mothership: { material: 'screen', board: '#0c2014', light: '#143020', dark: '#06140c', frame: '#5ad06a', post: '#3a8a46', ink: '#7dff6a' },
    rainbow: { material: 'candy', board: '#f4f0ff', light: '#ffffff', dark: '#d8ccf4', frame: '#9a6ad8', post: '#ffffff', ink: '#5a2a8a' },
    rising: { material: 'planks', board: '#c8b8e0', light: '#e2d6f4', dark: '#9e8cbc', frame: '#5e4c7c', post: '#7a6898', ink: '#2e2240' },
    kitchen: { material: 'chalk', board: '#2e4a3a', light: '#3a5a48', dark: '#22382c', frame: '#a8743f', post: '#7a4f26', ink: '#f4f4ec' },
    concert: { material: 'screen', board: '#120c0c', light: '#1e1414', dark: '#0a0606', frame: '#c0c0c8', post: '#5a5a62', ink: '#ffb347' }
  };
  const DEFAULT_STYLE = STYLES.forest;
  const styleOf = world => STYLES[world] || DEFAULT_STYLE;
  /** Border thickness by material. */
  const FRAME = { planks: 1, stone: 1, ice: 1, metal: 1, candy: 2, screen: 2, chalk: 2 };
  /** Room between the border and the letters. */
  const PADDING = 2;
  /** How tall the legs are (pixels), and how wide each one. */
  const POST_HEIGHT = 10;
  const POST_WIDTH = 2;
  /** Longest line before words wrap onto the next, by letter size. */
  const WRAP = { 1: 22, 2: 12 };
  /** Letters shown at once on a scrolling sign (when it doesn't say). */
  const SCROLL_WINDOW = 12;

  // ==========================================
  // Measuring
  // ==========================================
  function wrapLines(text, maxChars) {
    const lines = [];
    text.split('\n').forEach(paragraph => {
      let line = '';
      paragraph.split(' ').forEach(word => {
        while (word.length > maxChars) {
          if (line) lines.push(line);
          lines.push(word.slice(0, maxChars));
          word = word.slice(maxChars);
          line = '';
        }
        if (!line) line = word;
        else if (line.length + 1 + word.length <= maxChars) line += ` ${word}`;
        else {
          lines.push(line);
          line = word;
        }
      });
      lines.push(line);
    });
    return lines;
  }

  /**
   * Everything about a sign's size, in pixels: the board, its text area and the legs.
   * @param {object} sign
   * @param {string} world the level's world id (its look)
   */
  function layout(sign, world) {
    const style = styleOf(world);
    const scale = sign.size === 2 ? 2 : 1;
    const effect = ['blink', 'scroll'].includes(sign.effect) ? sign.effect : 'still';
    const text = normalize(sign.text);
    const frame = FRAME[style.material] || 1;
    let lines;
    let columns;
    if (effect === 'scroll') {
      lines = [text.replace(/\n/g, '   ')];
      columns = Math.max(4, Math.min(40, Math.round(sign.width) || SCROLL_WINDOW));
    } else {
      lines = wrapLines(text, WRAP[scale]);
      columns = Math.max(1, ...lines.map(line => line.length));
    }
    const textWidth = columns * ADVANCE * scale - scale;
    const textHeight = (lines.length * LINE_HEIGHT - (LINE_HEIGHT - GLYPH_HEIGHT)) * scale;
    const inset = frame + PADDING;
    return {
      style, scale, effect, lines, columns, frame,
      textWidth, textHeight,
      textLeft: inset, textTop: inset,
      boardWidth: textWidth + inset * 2,
      boardHeight: textHeight + inset * 2,
      postHeight: POST_HEIGHT,
      /** The whole picture: the board with its legs below. */
      width: textWidth + inset * 2,
      height: textHeight + inset * 2 + POST_HEIGHT
    };
  }

  // ==========================================
  // Painting
  // ==========================================
  function canvasOf(width, height) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, width);
    canvas.height = Math.max(1, height);
    const context = canvas.getContext('2d');
    const plot = (x, y, color, w = 1, h = 1) => {
      context.fillStyle = color;
      context.fillRect(x, y, w, h);
    };
    return { canvas, context, plot };
  }

  /** A small steady hash, for knots and cracks that stay put. */
  const hash = (a, b) => {
    const value = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
    return value - Math.floor(value);
  };

  /** The board with its legs and border, but no letters (they're painted apart: see paintText). */
  function paintBoard(sign, world) {
    const box = layout(sign, world);
    const { style, frame, boardWidth: w, boardHeight: h } = box;
    const { canvas, plot } = canvasOf(box.width, box.height);
    // Legs: two (one in the middle on a narrow board), candy canes striped
    const legs = w < 14 ? [Math.floor(w / 2) - 1] : [Math.floor(w * 0.22), Math.ceil(w * 0.78) - POST_WIDTH];
    legs.forEach(left => {
      for (let y = h; y < box.height; y++) {
        const stripe = style.material === 'candy' && Math.floor(y / 2) % 2 === 0;
        plot(left, y, stripe ? style.frame : style.post, POST_WIDTH, 1);
        plot(left + POST_WIDTH - 1, y, stripe ? style.frame : style.frame, 1, 1);
      }
    });
    // The board's face
    plot(0, 0, style.board, w, h);
    const inner = { left: frame, top: frame, right: w - frame, bottom: h - frame };
    switch (style.material) {
      case 'planks':
        for (let y = inner.top + 3; y < inner.bottom; y += 4) plot(inner.left, y, style.dark, inner.right - inner.left, 1);
        for (let y = inner.top; y < inner.bottom; y += 4) plot(inner.left, y, style.light, inner.right - inner.left, 1);
        for (let i = 0; i < w * h / 60; i++) {
          const kx = inner.left + Math.floor(hash(i, w) * (inner.right - inner.left - 2));
          const ky = inner.top + 1 + Math.floor(hash(h, i) * Math.max(1, inner.bottom - inner.top - 2));
          plot(kx, ky, style.dark, 2, 1);
        }
        break;
      case 'stone':
        for (let y = inner.top; y < inner.bottom; y++) {
          const row = Math.floor((y - inner.top) / 5);
          if ((y - inner.top) % 5 === 4) plot(inner.left, y, style.dark, inner.right - inner.left, 1);
          else {
            for (let x = inner.left + (row % 2 ? 3 : 0); x < inner.right; x += 7) plot(x, y, style.dark, 1, 1);
            if ((y - inner.top) % 5 === 0) plot(inner.left, y, style.light, inner.right - inner.left, 1);
          }
        }
        break;
      case 'ice':
        for (let x = inner.left - h; x < inner.right; x += 6) {
          for (let k = 0; k < h; k++) if (x + k >= inner.left && x + k < inner.right && k % 2 === 0) plot(x + k, inner.top + k, style.light, 1, 1);
        }
        break;
      case 'metal':
        for (let y = inner.top + 1; y < inner.bottom; y += 2) plot(inner.left, y, style.dark, inner.right - inner.left, 1);
        break;
      case 'screen':
      case 'chalk':
        for (let y = inner.top; y < inner.bottom; y += 2) plot(inner.left, y, style.light, inner.right - inner.left, 1);
        if (style.material === 'chalk') {
          for (let i = 0; i < w * h / 80; i++) plot(inner.left + Math.floor(hash(i, 3) * (inner.right - inner.left)), inner.top + Math.floor(hash(7, i) * (inner.bottom - inner.top)), style.dark, 3, 1);
        }
        break;
      default:
        break;
    }
    // The border
    for (let t = 0; t < frame; t++) {
      for (let x = t; x < w - t; x++) {
        const color = style.material === 'candy' ? (Math.floor((x + t) / 2) % 2 ? style.frame : '#ffffff') : style.frame;
        plot(x, t, color, 1, 1);
        plot(x, h - 1 - t, color, 1, 1);
      }
      for (let y = t; y < h - t; y++) {
        const color = style.material === 'candy' ? (Math.floor((y + t) / 2) % 2 ? style.frame : '#ffffff') : style.frame;
        plot(t, y, color, 1, 1);
        plot(w - 1 - t, y, color, 1, 1);
      }
    }
    // Finishing touches: nails, rivets, icicles, a light on the screen's frame
    if (style.material === 'planks' || style.material === 'metal') {
      const nail = style.material === 'metal' ? style.light : '#d8d0c0';
      [[1, 1], [w - 2, 1], [1, h - 2], [w - 2, h - 2]].forEach(([x, y]) => plot(x, y, nail, 1, 1));
    } else if (style.material === 'screen') {
      plot(w - 3, h - 2, style.ink, 1, 1);
    }
    if (style.material === 'ice') {
      for (let x = 2; x < w - 2; x += 3) {
        const length = 1 + Math.floor(hash(x, 9) * 3);
        plot(x, h, style.light, 1, length);
      }
    }
    return canvas;
  }

  /**
   * The letters on a transparent canvas the size of the text area. A scrolling sign shows its line
   * moved `scrollPixels` to the left, coming round again after a gap.
   */
  function paintText(sign, world, scrollPixels = 0) {
    const box = layout(sign, world);
    const { canvas, plot } = canvasOf(box.textWidth, box.textHeight);
    const ink = /^#[0-9a-f]{6}$/i.test(sign.ink || '') ? sign.ink : box.style.ink;
    const s = box.scale;
    const drawLine = (line, startX, row) => {
      for (let i = 0; i < line.length; i++) {
        const left = startX + i * ADVANCE * s;
        if (left + GLYPH_WIDTH * s < 0 || left >= box.textWidth) continue;
        const glyph = GLYPHS[line[i]] || GLYPHS['?'];
        glyph.forEach((bits, gy) => {
          for (let gx = 0; gx < GLYPH_WIDTH; gx++) if (bits[gx] === '#') plot(left + gx * s, row * LINE_HEIGHT * s + gy * s, ink, s, s);
        });
      }
    };
    if (box.effect === 'scroll') {
      const line = box.lines[0];
      const loop = scrollLoopPixels(sign, world);
      const offset = ((Math.floor(scrollPixels) % loop) + loop) % loop;
      // It comes in from the right: start just past the window, then round again
      drawLine(line, box.textWidth - offset, 0);
      drawLine(line, box.textWidth - offset + loop, 0);
    } else {
      box.lines.forEach((line, row) => {
        // Each line centred
        const lineWidth = line.length * ADVANCE * s - s;
        drawLine(line, Math.floor((box.textWidth - lineWidth) / 2), row);
      });
    }
    return canvas;
  }

  /** How many pixels a scrolling sign's text travels before it repeats (its line, then a window of gap). */
  function scrollLoopPixels(sign, world) {
    const box = layout(sign, world);
    return Math.max(1, box.lines[0].length * ADVANCE * box.scale + box.textWidth);
  }

  Forest.SignArt = Object.freeze({ layout, paintBoard, paintText, scrollLoopPixels, normalize, STYLES });
})(window.Forest);

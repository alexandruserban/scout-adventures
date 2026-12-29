/**
 * The final scene of the adventure: the last portal (after the last dome, the Octopus Rock Concert)
 * lets the boy out on what he takes for a planet much like the old Earth. He sits on a hill under an
 * apple tree and looks out over forests, lakes and more hills in the distance.
 *
 * The last level's end text opens it (with its recording, if it has one: see Forest.StoryVoices), a
 * paragraph at a time. Then an apple drops off the tree beside him, he takes it and finally finds
 * out what an apple tastes like. The level's `finalLines` follow (written as an interlude's script, see
 * Forest.Cutscene.parseLine, and spoken if they're recorded): a direction with a portal in it, "[a red
 * portal opens]", tears a red portal open in front of him. He thinks it over, gets up, apple in one
 * hand and sword in the other, and takes one step towards it. Then the view pulls back, and back, until glass closes round the
 * picture: his planet is one more dome, a whole sphere, floating in the Void. He never notices.
 * THE END, and with the portal still blinking in there, a "?". Nobody sees if he goes in. A tap, click or key moves on; SKIP ends the scene.
 */
(function (Forest) {
  const WIDTH = 320;
  const HEIGHT = 180;
  /** The picture is painted taller than the screen: the scene opens on the sky and comes down to him. */
  const SKY_EXTRA = 100;
  /** And there's more ground under it, for the whole sphere to be seen in the end. */
  const GROUND_EXTRA = 40;
  const PAN_SECONDS = 7;
  const PAINT_HEIGHT = SKY_EXTRA + HEIGHT + GROUND_EXTRA;
  /** The white of the portal, fading as he arrives. */
  const ARRIVAL_SECONDS = 1.8;

  /** Where he sits (the middle of his 24-pixel frame), and the tree's trunk behind him. */
  const BOY_X = 110;
  const TRUNK_X = 74;
  const APPLE_X = 125;
  /** The red portal, on the hill in front of him. */
  const PORTAL_X = 168;
  const PORTAL_HALF_WIDTH = 11;
  const PORTAL_HALF_HEIGHT = 19;
  const PORTAL_OPEN_SECONDS = 1.6;
  /** How far his one step takes him (pixels). */
  const STEP_PIXELS = 9;

  // After the text (seconds)
  const APPLE_FALLS_AT = 0.8;
  const APPLE_FALL_SECONDS = 0.55;
  const APPLE_TAKEN_AT = 2.6;
  const FIRST_BITE_AT = 4.4;
  const BITE_SECONDS = 0.7;
  /** His last lines come here (everything else waits for them), then he gets up and takes a step. */
  const LINES_AT = 6.4;
  const STANDS_AT = 6.8;
  const STEP_AT = 7.8;
  const STEP_SECONDS = 0.9;
  /** The view pulls back out of the sphere. */
  const REVEAL_AT = 9.4;
  const REVEAL_SECONDS = 8;
  const THE_END_AT = REVEAL_AT + REVEAL_SECONDS + 0.6;
  /** With a portal waiting for him: THE END... ? */
  const QUESTION_AT = THE_END_AT + 2.4;
  /** What happens without words is on for this long; a spoken line is followed by a breath. */
  const DIRECTION_SECONDS = 3;
  const LINE_GAP_SECONDS = 0.7;

  /** The screen's canvas is this many times finer than the painted picture, so the sphere stays sharp far off. */
  const FINENESS = 2;
  /** The sphere in the painted picture's pixels: its middle, and its glass from out of sight to all in view. */
  const SPHERE_MIDDLE_Y = PAINT_HEIGHT / 2;
  const SPHERE_RADIUS = 157;
  const SPHERE_RADIUS_UNSEEN = 200;
  /** In the end: how small the sphere is, and how far below the middle of the screen (THE END is above it). */
  const FAR_SCALE = 0.4;
  const FAR_DROP = 16;

  // Without a voice, a paragraph stays as long as it takes to read
  const SECONDS_PER_CHARACTER = 0.06;
  const MIN_PARAGRAPH_SECONDS = 3;
  const TEXT_START_SECONDS = 1.2;
  /** After the last word, before the apple falls. */
  const LAST_WORDS_SECONDS = 1;
  const DOME_COUNT = 22;
  const DOME_COLORS = ['#ff9ec4', '#ffd98a', '#a8f0c0', '#9ad8ff', '#d0b0ff', '#ffb890'];

  /** A repeatable random sequence (the same landscape every time). */
  function seededRandom(seed) {
    let state = seed >>> 0;
    return () => {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /** 0..1, easing in and out. */
  function ease(share) {
    const t = Math.max(0, Math.min(1, share));
    return t * t * (3 - 2 * t);
  }

  function layer() {
    const canvas = document.createElement('canvas');
    canvas.width = WIDTH;
    canvas.height = PAINT_HEIGHT;
    return { canvas, context: canvas.getContext('2d') };
  }

  /** The top of the hill he sits on, at column x (in the painted picture). */
  function hillTop(x) {
    const slope = x < 104 ? (104 - x) * (104 - x) * 0.0016 : Math.pow(x - 104, 1.75) * 0.0125;
    return Math.round(SKY_EXTRA + 130 + slope);
  }

  // ==========================================
  // The landscape (painted once)
  // ==========================================
  function paintSky(context) {
    const bands = ['#2f7fd0', '#3a8cd9', '#4a9ae0', '#5da8e6', '#74b7eb', '#8cc6ef', '#a6d5f3', '#c0e2f5', '#d8edf4', '#ecf4ea'];
    const horizon = SKY_EXTRA + 82;
    const bandHeight = horizon / bands.length;
    for (let y = 0; y < PAINT_HEIGHT; y++) {
      const place = Math.min(bands.length - 1, y / bandHeight);
      const index = Math.floor(place);
      context.fillStyle = bands[index];
      context.fillRect(0, y, WIDTH, 1);
      // Dithered into the next band
      const share = place - index;
      if (share < 0.6 || index + 1 >= bands.length) continue;
      context.fillStyle = bands[index + 1];
      for (let x = y % 2; x < WIDTH; x += share > 0.8 ? 2 : 4) context.fillRect(x, y, 1, 1);
    }
    // The sun, warm and real
    const sunX = 258;
    const sunY = SKY_EXTRA + 26;
    [[24, 'rgba(255,250,210,0.16)'], [18, 'rgba(255,248,200,0.25)'], [12, '#fff3b0'], [10, '#fffbe0']].forEach(([radius, color]) => {
      context.fillStyle = color;
      for (let dy = -radius; dy <= radius; dy++) {
        const half = Math.round(Math.sqrt(radius * radius - dy * dy));
        context.fillRect(sunX - half, sunY + dy, half * 2 + 1, 1);
      }
    });
  }

  /** A ridge of hills from its height at each column, lighter along the top. */
  function paintRidge(context, topAt, body, light, shade, random) {
    for (let x = 0; x < WIDTH; x++) {
      const top = Math.round(topAt(x));
      context.fillStyle = body;
      context.fillRect(x, top, 1, PAINT_HEIGHT - top);
      context.fillStyle = light;
      context.fillRect(x, top, 1, topAt(x - 2) >= topAt(x + 2) ? 1 : 2);
      context.fillStyle = shade;
      for (let y = top + 3; y < top + 40; y += 3) if (random() < 0.14) context.fillRect(x, y, 2, 1);
    }
  }

  /** A far-off tree: a round leafy one or a pointed fir. */
  function paintFarTree(context, x, y, size, isFir, colors) {
    const [dark, body, light] = colors;
    if (isFir) {
      for (let row = 0; row < size * 2; row++) {
        const half = Math.floor((row % size) * 0.5 + row * 0.18);
        context.fillStyle = body;
        context.fillRect(x - half, y - size * 2 + row, half * 2 + 1, 1);
        context.fillStyle = dark;
        context.fillRect(x + Math.ceil(half / 2), y - size * 2 + row, Math.ceil(half / 2) + 1, 1);
      }
      return;
    }
    for (let dy = -size; dy <= size; dy++) {
      const half = Math.round(Math.sqrt(size * size - dy * dy));
      context.fillStyle = dy > size * 0.3 ? dark : body;
      context.fillRect(x - half, y - size + dy, half * 2 + 1, 1);
      if (dy < 0 && half > 1) {
        context.fillStyle = light;
        context.fillRect(x - half + 1, y - size + dy, Math.max(1, half - 1), 1);
      }
    }
  }

  /** The lakes: middle, half-width and half-height of each, far ones first. */
  const LAKES = [
    { x: 196, y: SKY_EXTRA + 95, halfWidth: 44, halfHeight: 3 },
    { x: 288, y: SKY_EXTRA + 107, halfWidth: 46, halfHeight: 5 },
    { x: 186, y: SKY_EXTRA + 124, halfWidth: 52, halfHeight: 8 }
  ];

  /** Half the width of a lake at `dy` from its middle (its shores wobble a little). */
  function lakeHalfWidth(lake, dy) {
    const share = 1 - (dy / (lake.halfHeight + 0.5)) ** 2;
    return Math.round(lake.halfWidth * Math.sqrt(Math.max(0, share)) + Math.sin(dy * 1.9 + lake.x) * 2);
  }

  function paintLake(context, lake, shore) {
    for (let dy = -lake.halfHeight; dy <= lake.halfHeight; dy++) {
      const half = lakeHalfWidth(lake, dy);
      context.fillStyle = shore;
      context.fillRect(lake.x - half - 2, lake.y + dy, half * 2 + 5, dy === lake.halfHeight ? 2 : 1);
      const depth = (dy + lake.halfHeight) / (lake.halfHeight * 2);
      context.fillStyle = depth < 0.3 ? '#bfe4f2' : depth < 0.65 ? '#7fc0e6' : '#4f9bd2';
      context.fillRect(lake.x - half, lake.y + dy, half * 2 + 1, 1);
    }
  }

  function paintBackdrop() {
    const { canvas, context } = layer();
    const random = seededRandom(22);
    paintSky(context);
    // Mountains and hills, paler the farther off they are
    paintRidge(context, x => SKY_EXTRA + 70 - Math.abs(Math.sin(x * 0.021 + 0.6)) * 18 - Math.abs(Math.sin(x * 0.053)) * 6, '#a9c8dc', '#c9dfe9', '#9dbdd4', random);
    paintRidge(context, x => SKY_EXTRA + 80 - Math.sin(x * 0.026 + 2) * 8 - Math.sin(x * 0.061) * 3, '#86b3b4', '#a3cbc2', '#79a6aa', random);
    paintRidge(context, x => SKY_EXTRA + 89 - Math.sin(x * 0.03 + 4.4) * 5 - Math.sin(x * 0.011) * 3, '#6fa886', '#93c795', '#629a7b', random);
    paintLake(context, LAKES[0], '#a8cf98');
    const farColors = ['#3f7f62', '#4f9270', '#6fae82'];
    for (let x = -2; x < WIDTH; x += 3 + Math.floor(random() * 3)) {
      paintFarTree(context, x, Math.round(SKY_EXTRA + 103 + Math.sin(x * 0.05) * 2), 2 + Math.floor(random() * 2), random() < 0.5, farColors);
    }
    // Rolling meadows, with forest along their tops and round the lakes
    paintRidge(context, x => SKY_EXTRA + 103 + Math.sin(x * 0.028 + 1) * 3, '#63a95c', '#8ccb6d', '#569a52', random);
    paintLake(context, LAKES[1], '#a5d67c');
    paintLake(context, LAKES[2], '#a5d67c');
    const nearColors = ['#235c3a', '#2f7446', '#4c9556'];
    const inLake = (x, y) => LAKES.some(lake => Math.abs(y - lake.y) <= lake.halfHeight + 1 && Math.abs(x - lake.x) < lakeHalfWidth(lake, 0) + 5);
    const trees = [];
    for (let n = 0; n < 380; n++) {
      const x = Math.floor(random() * (WIDTH + 10)) - 5;
      const y = Math.round(SKY_EXTRA + 107 + random() * 90);
      // In clumps, with open meadow between them
      const forest = Math.sin(x * 0.055 + y * 0.09) + Math.sin(x * 0.021 - y * 0.05);
      if (forest > -0.45 && !inLake(x, y) && !inLake(x, y - 5)) trees.push({ x, y, isFir: random() < 0.45 });
    }
    trees.sort((a, b) => a.y - b.y).forEach(({ x, y, isFir }) => {
      paintFarTree(context, x, y, 3 + Math.round((y - SKY_EXTRA - 107) / 16), isFir, nearColors);
    });
    return canvas;
  }

  /** The hill he sits on, with grass and flowers. */
  function paintHill() {
    const { canvas, context } = layer();
    const random = seededRandom(5);
    for (let x = 0; x < WIDTH; x++) {
      const top = hillTop(x);
      if (top >= PAINT_HEIGHT) continue;
      ['#8fdc55', '#6cc244', '#55a83a', '#438f33', '#357a2d'].forEach((color, index) => {
        const from = top + [0, 2, 8, 20, 34][index];
        context.fillStyle = color;
        context.fillRect(x, from + (index > 1 ? (x * 7 + index) % 3 : 0), 1, PAINT_HEIGHT - from);
      });
      if (random() < 0.5) {
        context.fillStyle = random() < 0.5 ? '#8fdc55' : '#6cc244';
        context.fillRect(x, top - 1 - Math.floor(random() * 2), 1, 2);
      }
    }
    for (let n = 0; n < 130; n++) {
      const x = Math.floor(random() * WIDTH);
      const y = hillTop(x) + 4 + Math.floor(random() * 50);
      context.fillStyle = random() < 0.5 ? '#7fd04b' : '#3f8a31';
      context.fillRect(x, y, 1, 2);
    }
    for (let n = 0; n < 26; n++) {
      const x = Math.floor(random() * 200);
      const y = hillTop(x) + 3 + Math.floor(random() * 34);
      context.fillStyle = ['#ffffff', '#ffe14d', '#ff9ec4'][n % 3];
      context.fillRect(x - 1, y, 3, 1);
      context.fillRect(x, y - 1, 1, 3);
      context.fillStyle = n % 3 === 1 ? '#e8963a' : '#ffd84a';
      context.fillRect(x, y, 1, 1);
    }
    return canvas;
  }

  /** The tree's crown as clumps of leaves (from the trunk's foot), back ones first. */
  const LEAF_CLUMPS = [
    [-34, -72, 19], [30, -70, 20], [0, -86, 22], [-20, -88, 17], [22, -90, 17], [48, -64, 13], [-48, -62, 12], [-14, -66, 19], [16, -64, 18]
  ];
  /** The apples on the tree (from the trunk's foot); the last one is the one that falls. */
  const APPLES = [[-46, -60], [-32, -76], [-34, -58], [-18, -88], [-14, -62], [-2, -78], [4, -98], [10, -60], [22, -80], [34, -64], [38, -80], [APPLE_X - TRUNK_X, -56]];

  function paintApple(context, x, y) {
    context.fillStyle = '#8e1420';
    context.fillRect(x - 2, y - 1, 5, 4);
    context.fillStyle = '#e02a34';
    context.fillRect(x - 2, y - 1, 4, 3);
    context.fillRect(x - 1, y + 2, 3, 1);
    context.fillStyle = '#ff9a94';
    context.fillRect(x - 1, y - 1, 1, 1);
    context.fillStyle = '#4a2c14';
    context.fillRect(x, y - 3, 1, 2);
  }

  function paintTrunk(context, footY) {
    const limb = (fromX, fromY, toX, toY, fromWidth, toWidth) => {
      const steps = Math.ceil(Math.hypot(toX - fromX, toY - fromY));
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const width = Math.round(fromWidth + (toWidth - fromWidth) * t);
        const x = Math.round(fromX + (toX - fromX) * t - width / 2);
        const y = Math.round(fromY + (toY - fromY) * t);
        context.fillStyle = '#6a4326';
        context.fillRect(x, y, width, 1);
        context.fillStyle = '#4a2c18';
        context.fillRect(x, y, Math.ceil(width * 0.35), 1);
        context.fillStyle = '#8d6038';
        if ((i * 5) % 7 < 4) context.fillRect(x + width - 2, y, 1, 1);
      }
    };
    limb(TRUNK_X, footY - 34, TRUNK_X - 30, footY - 66, 6, 3);
    limb(TRUNK_X, footY - 36, TRUNK_X + 32, footY - 66, 6, 3);
    limb(TRUNK_X, footY + 3, TRUNK_X, footY - 70, 12, 7);
    // Roots
    limb(TRUNK_X - 4, footY - 2, TRUNK_X - 13, footY + 4, 5, 2);
    limb(TRUNK_X + 4, footY - 2, TRUNK_X + 12, footY + 3, 5, 2);
  }

  /** One clump of leaves, painted on its own so it can sway. */
  function paintClump(radius, seed) {
    const random = seededRandom(seed);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = radius * 2 + 6;
    const context = canvas.getContext('2d');
    const middle = radius + 3;
    for (let y = -radius - 2; y <= radius + 2; y++) {
      for (let x = -radius - 2; x <= radius + 2; x++) {
        const distance = Math.hypot(x, y * 1.12) + (random() - 0.5) * 3;
        if (distance > radius) continue;
        // Lit from the sun, up on the right
        const light = (x * 0.55 - y) / radius + (random() - 0.5) * 0.7;
        context.fillStyle = light > 0.75 ? '#9be05a' : light > 0.2 ? '#5fb843' : light > -0.45 ? '#3f9638' : '#2a702f';
        context.fillRect(middle + x, middle + y, 1, 1);
      }
    }
    return canvas;
  }

  /** The Void outside the glass: stars, and the domes he linked, small and far. */
  function paintVoid() {
    const canvas = document.createElement('canvas');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    const context = canvas.getContext('2d');
    const random = seededRandom(9);
    context.fillStyle = '#07050f';
    context.fillRect(0, 0, WIDTH, HEIGHT);
    for (let n = 0; n < 150; n++) {
      context.fillStyle = ['#ffffff', '#8a86b8', '#4a4678', '#4a4678'][n % 4];
      context.fillRect(Math.floor(random() * WIDTH), Math.floor(random() * HEIGHT), 1, 1);
    }
    const spots = [];
    for (let n = 0; n < DOME_COUNT; n++) {
      const isLeft = n < DOME_COUNT / 2;
      const place = (n % 11) / 10;
      spots.push({ x: Math.round((isLeft ? 18 : 232) + place * 70), y: Math.round(96 + Math.sin(n * 0.75) * 30 + (n % 2 ? 11 : -11)) });
    }
    context.fillStyle = 'rgba(190, 180, 255, 0.35)';
    spots.forEach((from, n) => {
      const to = spots[n + 1];
      if (!to || n === 10) return;
      const steps = Math.floor(Math.hypot(to.x - from.x, to.y - from.y) / 4);
      for (let i = 1; i < steps; i++) context.fillRect(Math.round(from.x + ((to.x - from.x) * i) / steps), Math.round(from.y + ((to.y - from.y) * i) / steps), 1, 1);
    });
    spots.forEach(({ x, y }, n) => {
      context.fillStyle = DOME_COLORS[n % DOME_COLORS.length];
      context.fillRect(x - 2, y - 3, 5, 1);
      context.fillRect(x - 3, y - 2, 7, 3);
      context.fillStyle = '#4a4660';
      context.fillRect(x - 3, y + 1, 7, 1);
      context.fillStyle = '#ffffff';
      context.fillRect(x - 2, y - 2, 1, 1);
    });
    return canvas;
  }

  // ==========================================
  // The scene
  // ==========================================
  class FinalScene {
    /**
     * @param {object} options
     * @param {string[]} [options.story] the text that opens it, in paragraphs
     * @param {{src:string, words:Array<[number, number]>}} [options.voice] the text read aloud
     * @param {string[]} [options.lines] what he says and what happens once he has his apple
     * @param {() => void} options.onDone
     */
    static play(options) {
      return new FinalScene(options);
    }

    constructor({ story = [], voice = null, lines = [], onDone = () => {} }) {
      this.story = (story || []).filter(text => String(text || '').trim());
      this.onDone = onDone;
      this.time = 0;
      this.paragraph = -1;
      this.paragraphTime = 0;
      /** Seconds since the text was over (null while it's on). */
      this.after = null;
      this.random = Math.random;
      const { Cutscene } = Forest;
      this.lines = Cutscene ? (lines || []).map(Cutscene.parseLine).filter(Boolean) : [];
      this.lineIndex = -1;
      this.lineTime = 0;
      this.quietTime = 0;
      this.lineVoice = this.lines.length ? new Cutscene.LineVoice() : null;
      /** Seconds since the red portal began to open (null: there's none). */
      this.portalTime = null;

      this.backdrop = paintBackdrop();
      this.hill = paintHill();
      this.footY = hillTop(TRUNK_X);
      const trunk = layer();
      paintTrunk(trunk.context, this.footY);
      this.trunk = trunk.canvas;
      this.clumps = LEAF_CLUMPS.map(([x, y, radius], index) => ({ x, y, radius, canvas: paintClump(radius, index + 40), phase: index * 1.7 }));
      this.clouds = [[40, 50, 1.2], [190, 34, 0.8], [285, 86, 1], [130, 108, 1.6], [10, 122, 0.7]].map(([x, y, speed]) => ({ x, y, speed }));
      this.leaves = [];

      this.root = document.createElement('div');
      this.root.className = 'cutscene final-scene';
      this.canvas = document.createElement('canvas');
      this.canvas.width = WIDTH * FINENESS;
      this.canvas.height = HEIGHT * FINENESS;
      /** The whole painted picture as it is now, before the view of it goes on the screen. */
      this.picture = layer();
      this.voidSky = paintVoid();
      this.caption = document.createElement('div');
      this.caption.className = 'final-caption';
      this.endTitle = document.createElement('div');
      this.endTitle.className = 'final-title';
      this.endTitle.innerHTML = '<b>THE END<i>?</i></b>';
      this.skip = document.createElement('button');
      this.skip.className = 'cutscene-skip';
      this.skip.textContent = 'SKIP ▶▶';
      this.root.append(this.canvas, this.caption, this.endTitle, this.skip);
      document.body.append(this.root);

      this.advance = event => {
        if (event.type === 'keydown') {
          if (!['Space', 'Enter', 'KeyJ', 'KeyZ', 'KeyK', 'ArrowRight'].includes(event.code) || event.repeat) return;
        }
        event.preventDefault();
        event.stopPropagation();
        this.next();
      };
      this.root.addEventListener('pointerdown', event => {
        if (event.target !== this.skip) this.advance(event);
      });
      this.skip.addEventListener('click', event => {
        event.stopPropagation();
        this.finish();
      });
      document.addEventListener('keydown', this.advance, true);

      if (Forest.Music && Forest.Music.setStoryShowing) Forest.Music.setStoryShowing(true);
      if (Forest.InterludeMusic) Forest.InterludeMusic.start('meadow');
      this.startVoice(voice);
      this.last = performance.now();
      this.frame = timestamp => this.tick(timestamp);
      requestAnimationFrame(this.frame);
    }

    // --- The voice ---
    /** Read the text aloud, if it has a recording that fits it and the sound is on. */
    startVoice(voice) {
      const Synth = Forest.Synth;
      const words = voice && voice.words;
      const counts = this.story.map(text => text.match(/\S+/g).length);
      const total = counts.reduce((sum, count) => sum + count, 0);
      if (!voice || !voice.src || !Array.isArray(words) || words.length !== total || total === 0) return;
      if (Synth && (Synth.muted || Synth.volume <= 0)) return;
      // When each paragraph starts to be spoken
      let word = 0;
      this.paragraphStarts = counts.map(count => {
        const [start] = words[word];
        word += count;
        return start;
      });
      try {
        this.audio = new Audio(voice.src);
      } catch (error) {
        this.audio = null;
        return;
      }
      const letGo = () => this.stopVoice();
      this.audio.addEventListener('ended', letGo);
      this.audio.addEventListener('error', letGo);
      this.followSound();
      this.playVoice();
      if (Forest.InterludeMusic) Forest.InterludeMusic.duck(true);
    }

    playVoice() {
      const { audio } = this;
      const played = audio.play();
      if (played) played.catch(error => {
        if (error.name !== 'AbortError' && this.audio === audio) this.stopVoice();
      });
    }

    /** Follow the sound button, and hold still while the app is in the background. */
    followSound() {
      if (!this.audio) return;
      const Synth = Forest.Synth;
      this.audio.muted = Boolean(Synth && Synth.muted);
      this.audio.volume = Synth ? Synth.volume : 1;
    }

    get isAway() {
      return Boolean((Forest.Music && Forest.Music.isInBackground) || document.hidden);
    }

    /** The voice is over (or can't be played): the text goes on at its own pace. */
    stopVoice() {
      if (!this.audio) return;
      const { audio } = this;
      this.audio = null;
      // Its last paragraph has been heard: only a breath more. Cut short: the time it takes to read
      this.wasHeard = audio.ended;
      if (this.wasHeard) this.paragraphTime = 0;
      audio.pause();
      if (Forest.InterludeMusic) Forest.InterludeMusic.duck(false);
    }

    // --- Going on ---
    showParagraph(index) {
      this.paragraph = index;
      this.paragraphTime = 0;
      this.caption.textContent = this.story[index];
      this.caption.classList.add('show');
    }

    /** The text is over: now the apple. */
    endText() {
      this.stopVoice();
      this.caption.classList.remove('show');
      this.after = 0;
    }

    // --- His last lines ---
    get hasLinesLeft() {
      return this.lineIndex < this.lines.length;
    }

    get lastMoment() {
      return this.portalTime === null ? THE_END_AT : QUESTION_AT;
    }

    nextLine() {
      this.lineIndex++;
      this.lineTime = 0;
      this.quietTime = 0;
      this.lineVoice.quiet();
      const line = this.lines[this.lineIndex];
      const isSaid = Boolean(line) && line.kind === 'say';
      this.caption.classList.toggle('show', isSaid);
      if (!line) return;
      if (isSaid) {
        this.caption.textContent = line.text;
        this.lineVoice.say(line);
        this.wasSpoken = this.lineVoice.isSpeaking;
      } else if (/portal\b.*\bopens?\b/i.test(line.text)) {
        this.openPortal();
      }
      this.lineVoice.prepare(this.lines.slice(this.lineIndex + 1).find(later => later.kind === 'say'));
    }

    openPortal() {
      if (this.portalTime !== null) return;
      this.portalTime = 0;
      // The meadow's music plays on, until the view pulls back
      if (Forest.InterludeMusic) Forest.InterludeMusic.effect('portal');
    }

    tickLines(deltaSeconds) {
      if (this.lineIndex < 0) {
        this.nextLine();
        return;
      }
      this.lineTime += deltaSeconds;
      const line = this.lines[this.lineIndex];
      if (line.kind !== 'say') {
        if (this.lineTime >= DIRECTION_SECONDS) this.nextLine();
        return;
      }
      if (this.lineVoice.isSpeaking) return;
      this.quietTime += deltaSeconds;
      // Heard: only a breath more. Silent (or cut short): the time it takes to read
      const reading = Math.max(MIN_PARAGRAPH_SECONDS, line.text.length * SECONDS_PER_CHARACTER);
      if (this.lineTime >= reading || (this.wasSpoken && this.lineTime > 1 && this.quietTime >= LINE_GAP_SECONDS)) this.nextLine();
    }

    /** A tap or key: the next paragraph or line, then the end, then out. */
    next() {
      if (this.after !== null) {
        if (this.after >= LINES_AT && this.hasLinesLeft) this.nextLine();
        else if (this.after >= this.lastMoment) this.finish();
        else this.after = Math.max(this.after, this.nextMoment());
        return;
      }
      const following = this.paragraph + 1;
      if (following >= this.story.length) {
        this.endText();
        return;
      }
      if (this.audio) this.audio.currentTime = this.paragraphStarts[following];
      this.showParagraph(following);
    }

    /** What a tap skips to while the apple falls and is eaten, and the view pulls back. */
    nextMoment() {
      return [APPLE_FALLS_AT, APPLE_TAKEN_AT, FIRST_BITE_AT, LINES_AT, REVEAL_AT, THE_END_AT, QUESTION_AT].find(moment => moment > this.after);
    }

    tickText(deltaSeconds) {
      this.paragraphTime += deltaSeconds;
      if (this.audio) {
        this.followSound();
        let current = -1;
        this.paragraphStarts.forEach((start, index) => {
          if (this.audio.currentTime >= start - 0.15) current = index;
        });
        if (current > this.paragraph) this.showParagraph(current);
        return;
      }
      if (this.paragraph < 0) {
        if (this.time < TEXT_START_SECONDS) return;
        if (this.story.length) this.showParagraph(0);
        else this.endText();
        return;
      }
      const isLast = this.paragraph === this.story.length - 1;
      const seconds = this.wasHeard && isLast ? LAST_WORDS_SECONDS
        : Math.max(MIN_PARAGRAPH_SECONDS, this.story[this.paragraph].length * SECONDS_PER_CHARACTER);
      if (this.paragraphTime < seconds) return;
      if (isLast) this.endText();
      else this.showParagraph(this.paragraph + 1);
    }

    tick(timestamp) {
      if (this.done) return;
      const deltaSeconds = Math.min(0.1, Math.max(0, (timestamp - this.last) / 1000));
      this.last = timestamp;
      requestAnimationFrame(this.frame);
      // Everything waits while the app is in the background
      if (this.isAway) {
        if (this.audio && !this.audio.paused) this.audio.pause();
        return;
      }
      if (this.audio && this.audio.paused && !this.audio.ended && this.time > 0.5) this.playVoice();
      this.time += deltaSeconds;
      if (this.portalTime !== null) this.portalTime += deltaSeconds;
      if (this.after === null) {
        this.tickText(deltaSeconds);
      } else if (this.after >= LINES_AT && this.hasLinesLeft) {
        this.tickLines(deltaSeconds);
      } else {
        const before = this.after;
        this.after += deltaSeconds;
        if (this.hasLinesLeft) this.after = Math.min(this.after, LINES_AT);
        const passes = moment => before < moment && this.after >= moment;
        const { InterludeMusic } = Forest;
        if (InterludeMusic) {
          // Out of the sphere: the meadow's music fades into its minor twin, which plays on under THE END ?
          if (passes(REVEAL_AT)) {
            InterludeMusic.stop();
            InterludeMusic.start('void');
          }
          if (passes(APPLE_FALLS_AT + APPLE_FALL_SECONDS)) InterludeMusic.effect('apple');
          if (passes(FIRST_BITE_AT + BITE_SECONDS / 2)) InterludeMusic.effect('bite');
          if (passes(REVEAL_AT + REVEAL_SECONDS * 0.3)) InterludeMusic.effect('reveal');
          if (this.portalTime !== null && passes(QUESTION_AT)) InterludeMusic.effect('question');
        }
        this.endTitle.classList.toggle('show', this.after >= THE_END_AT);
        this.endTitle.classList.toggle('asks', this.portalTime !== null && this.after >= QUESTION_AT);
      }
      this.draw(deltaSeconds);
    }

    // ==========================================
    // Drawing
    // ==========================================
    draw(deltaSeconds) {
      const { context } = this.picture;
      context.imageSmoothingEnabled = false;
      context.drawImage(this.backdrop, 0, 0);
      this.drawDomes(context);
      this.drawClouds(context, deltaSeconds);
      this.drawWater(context);
      this.drawBirds(context);
      context.drawImage(this.hill, 0, 0);
      this.drawShade(context);
      context.drawImage(this.trunk, 0, 0);
      this.drawCrown(context);
      this.drawRedLight(context);
      this.drawPortal(context);
      this.drawBoy(context);
      this.drawFallingApple(context);
      this.drawLeaves(context, deltaSeconds);

      const screen = this.canvas.getContext('2d');
      screen.imageSmoothingEnabled = false;
      if (this.after !== null && this.after >= REVEAL_AT) {
        this.drawFromOutside(screen, Math.min(1, (this.after - REVEAL_AT) / REVEAL_SECONDS));
        return;
      }
      // Down from the sky to the hill
      const down = Math.round(SKY_EXTRA * ease(this.time / PAN_SECONDS));
      screen.drawImage(this.picture.canvas, 0, down, WIDTH, HEIGHT, 0, 0, this.canvas.width, this.canvas.height);
      if (this.time < ARRIVAL_SECONDS) {
        screen.fillStyle = `rgba(255,255,255,${1 - this.time / ARRIVAL_SECONDS})`;
        screen.fillRect(0, 0, this.canvas.width, this.canvas.height);
      }
    }

    /** The view pulling back (`share` 0..1): the glass closes in round the picture, then the sphere floats off in the Void. */
    drawFromOutside(screen, share) {
      const { width, height } = this.canvas;
      const closing = ease(share / 0.5);
      const leaving = ease((share - 0.22) / 0.78);
      const scale = FINENESS * (1 + (FAR_SCALE - 1) * leaving);
      const radius = (SPHERE_RADIUS_UNSEEN + (SPHERE_RADIUS - SPHERE_RADIUS_UNSEEN) * closing) * scale;
      const middleY = SKY_EXTRA + HEIGHT / 2 + (SPHERE_MIDDLE_Y - SKY_EXTRA - HEIGHT / 2) * closing;
      const x = width / 2;
      const y = height / 2 + (FAR_DROP + Math.sin(this.time * 0.8) * 1.5) * FINENESS * leaving;
      screen.drawImage(this.voidSky, 0, 0, width, height);
      // A glow round the glass
      const glow = screen.createRadialGradient(x, y, radius * 0.95, x, y, radius * 1.25);
      glow.addColorStop(0, 'rgba(150, 215, 255, 0.4)');
      glow.addColorStop(1, 'rgba(150, 215, 255, 0)');
      screen.fillStyle = glow;
      screen.fillRect(0, 0, width, height);

      screen.save();
      screen.beginPath();
      screen.arc(x, y, radius, 0, Math.PI * 2);
      screen.clip();
      const left = x - (WIDTH / 2) * scale;
      const top = y - middleY * scale;
      const picture = this.picture.canvas;
      // (Beyond the sides of the painted picture, its outermost columns go on)
      screen.drawImage(picture, 0, 0, 1, PAINT_HEIGHT, 0, top, left + 1, PAINT_HEIGHT * scale);
      screen.drawImage(picture, WIDTH - 1, 0, 1, PAINT_HEIGHT, left + WIDTH * scale - 1, top, left + 1, PAINT_HEIGHT * scale);
      screen.drawImage(picture, left, top, WIDTH * scale, PAINT_HEIGHT * scale);
      this.drawPortalBlink(screen, left + PORTAL_X * scale, top + this.portalY * scale, leaving, scale);
      // The glass: darker and bluer towards its edge, with the light sliding over it
      const glass = screen.createRadialGradient(x, y, radius * 0.72, x, y, radius);
      glass.addColorStop(0, 'rgba(20, 40, 90, 0)');
      glass.addColorStop(0.8, 'rgba(20, 40, 90, 0.38)');
      glass.addColorStop(1, 'rgba(190, 235, 255, 0.75)');
      screen.fillStyle = glass;
      screen.fillRect(0, 0, width, height);
      screen.restore();
      screen.lineCap = 'round';
      screen.strokeStyle = 'rgba(255, 255, 255, 0.75)';
      screen.lineWidth = radius * 0.035;
      screen.beginPath();
      screen.arc(x, y, radius * 0.88, Math.PI * 1.08, Math.PI * 1.34);
      screen.stroke();
      screen.beginPath();
      screen.arc(x, y, radius * 0.88, Math.PI * 1.39, Math.PI * 1.42);
      screen.stroke();
      screen.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      screen.beginPath();
      screen.arc(x, y, radius * 0.92, Math.PI * 0.12, Math.PI * 0.32);
      screen.stroke();
      screen.strokeStyle = '#d6f2ff';
      screen.lineWidth = FINENESS;
      screen.beginPath();
      screen.arc(x, y, radius, 0, Math.PI * 2);
      screen.stroke();
    }

    /** The domes he linked, stitched together like a quilt: faint in the day sky, once he speaks of them. */
    drawDomes(context) {
      if (this.paragraph < 1 && this.after === null) return;
      this.domesShown = Math.min(1, (this.domesShown || 0) + 0.008);
      const spot = index => ({
        x: 142 + (index % 11) * 9 + (index >= 11 ? 5 : 0),
        y: SKY_EXTRA + 13 + (index >= 11 ? 12 : 0) + Math.sin(index * 1.4) * 3 - Math.sin(((index % 11) / 10) * Math.PI) * 7
      });
      context.globalAlpha = 0.4 * this.domesShown;
      context.fillStyle = '#ffffff';
      for (let index = 0; index < DOME_COUNT; index++) {
        [index + 1, index + 11].forEach((other, kind) => {
          if (other >= DOME_COUNT || (kind === 0 && index === 10)) return;
          const from = spot(index);
          const to = spot(other);
          for (let t = 0.2; t < 0.9; t += 0.2) context.fillRect(Math.round(from.x + (to.x - from.x) * t), Math.round(from.y + (to.y - from.y) * t), 1, 1);
        });
      }
      for (let index = 0; index < DOME_COUNT; index++) {
        const { x, y } = spot(index);
        context.globalAlpha = (0.65 + 0.25 * Math.sin(this.time * 1.6 + index)) * this.domesShown;
        context.fillStyle = DOME_COLORS[index % DOME_COLORS.length];
        context.fillRect(Math.round(x) - 1, Math.round(y) - 2, 3, 4);
        context.fillRect(Math.round(x) - 2, Math.round(y) - 1, 5, 2);
        context.fillStyle = '#ffffff';
        context.fillRect(Math.round(x) - 1, Math.round(y) - 1, 1, 1);
      }
      context.globalAlpha = 1;
    }

    drawClouds(context, deltaSeconds) {
      this.clouds.forEach((cloud, index) => {
        cloud.x += cloud.speed * deltaSeconds * 1.6;
        if (cloud.x > WIDTH + 40) cloud.x = -50;
        const x = Math.round(cloud.x);
        const size = index % 2 ? 0.8 : 1.1;
        [[0, 4, 44, 5], [6, 1, 30, 6], [13, -3, 15, 6]].forEach(([dx, dy, width, height], part) => {
          context.fillStyle = 'rgba(255,255,255,0.92)';
          context.fillRect(x + Math.round(dx * size), cloud.y + dy, Math.round(width * size), height);
          if (part === 0) {
            context.fillStyle = 'rgba(190,215,235,0.9)';
            context.fillRect(x + 3, cloud.y + dy + height - 2, Math.round(width * size) - 6, 2);
          }
        });
      });
    }

    /** The sun glittering on the lakes. */
    drawWater(context) {
      LAKES.forEach((lake, lakeIndex) => {
        for (let n = 0; n < 16; n++) {
          const dy = (n % (lake.halfHeight * 2 - 1)) - lake.halfHeight + 1;
          const half = lakeHalfWidth(lake, dy) - 6;
          if (half < 4 || Math.sin(this.time * 1.3 + n * 2.3 + lakeIndex) < 0.35) continue;
          const x = lake.x + Math.sin(n * 12.9 + lakeIndex) * half + Math.sin(this.time * 0.5 + n) * 2;
          context.fillStyle = n % 3 ? 'rgba(255,255,255,0.55)' : 'rgba(255,244,190,0.85)';
          context.fillRect(Math.round(x), lake.y + dy, 2 + (n % 3), 1);
        }
      });
    }

    drawBirds(context) {
      // They're off the moment the portal opens
      const fled = this.portalTime === null ? 0 : this.portalTime;
      if (fled > 4) return;
      context.fillStyle = '#33516b';
      for (let n = 0; n < 5; n++) {
        const x = Math.round(((this.time * 7 + n * 9 + 120) % (WIDTH + 60)) - 30 + fled * 40);
        const y = Math.round(SKY_EXTRA + 46 + Math.abs(n - 2) * 4 + Math.sin(this.time * 0.8 + n) * 2 - fled * 30);
        const wing = Math.sin(this.time * 7 + n * 1.3) > 0 ? -1 : 1;
        context.fillRect(x, y, 1, 1);
        context.fillRect(x - 1, y + (wing < 0 ? -1 : 0), 1, 1);
        context.fillRect(x + 1, y + (wing < 0 ? -1 : 0), 1, 1);
        context.fillRect(x - 2, y + wing, 1, 1);
        context.fillRect(x + 2, y + wing, 1, 1);
      }
    }

    /** The tree's shade on the grass. */
    drawShade(context) {
      context.fillStyle = 'rgba(16, 60, 30, 0.28)';
      for (let x = 20; x < 136; x++) {
        const depth = Math.round(9 * Math.sqrt(Math.max(0, 1 - ((x - 78) / 58) ** 2)));
        if ((x * 5) % 11 < 9) context.fillRect(x, hillTop(x) + 2, 1, depth);
      }
    }

    drawCrown(context) {
      const swayOf = phase => Math.round(Math.sin(this.time * 0.9 + phase) * 1.1);
      this.clumps.forEach(({ x, y, radius, canvas, phase }) => {
        context.drawImage(canvas, TRUNK_X + x - radius - 3 + swayOf(phase), this.footY + y - radius - 3);
      });
      const falling = this.after !== null && this.after >= APPLE_FALLS_AT;
      APPLES.forEach(([x, y], index) => {
        if (index === APPLES.length - 1 && falling) return;
        paintApple(context, TRUNK_X + x + swayOf(index * 0.8), this.footY + y);
      });
    }

    drawBoy(context) {
      const { sitting, facing } = Forest.BoySprites;
      const { after } = this;
      let frame = sitting.rest[Math.sin(this.time * 1.7) > 0.2 ? 1 : 0];
      if (after !== null && after >= APPLE_TAKEN_AT) {
        // Two bites, a look at it in between, then happily on with it
        const sinceBite = after - FIRST_BITE_AT;
        const biting = sinceBite >= 0 && sinceBite % 2.4 < BITE_SECONDS;
        frame = biting ? sitting.eating : sitting.holding;
      }
      let x = BOY_X;
      if (this.portalTime !== null) {
        // The apple is forgotten in his hand; when he has made up his mind (has he?) he gets up
        frame = sitting.holding;
        if (after > LINES_AT) frame = after < STANDS_AT ? facing.rising : facing.standing;
        const step = (after - STEP_AT) / STEP_SECONDS;
        if (step > 0) x += Math.round(STEP_PIXELS * Math.min(1, step));
        if (step > 0 && step < 1) frame = facing.step[Math.floor(step * 4)];
      }
      context.drawImage(frame, x - 12, hillTop(x) - 23);
    }

    /** The portal's middle, in the painted picture. */
    get portalY() {
      return hillTop(PORTAL_X) - PORTAL_HALF_HEIGHT + 1;
    }

    /** How far open it is, 0..1. */
    get portalOpen() {
      return this.portalTime === null ? 0 : ease(this.portalTime / PORTAL_OPEN_SECONDS);
    }

    /** The whole land in red light, strongest round the portal; it eases off as the view pulls back. */
    drawRedLight(context) {
      const open = this.portalOpen;
      if (!open) return;
      const away = this.after === null ? 0 : ease((this.after - REVEAL_AT) / REVEAL_SECONDS);
      const strength = open * (1 - 0.6 * away) * (0.92 + 0.08 * Math.sin(this.time * 5));
      context.save();
      context.globalCompositeOperation = 'multiply';
      context.fillStyle = `rgba(210, 40, 50, ${0.62 * strength})`;
      context.fillRect(0, 0, WIDTH, PAINT_HEIGHT);
      context.globalCompositeOperation = 'lighter';
      const glow = context.createRadialGradient(PORTAL_X, this.portalY, 6, PORTAL_X, this.portalY, 74);
      glow.addColorStop(0, `rgba(255, 60, 50, ${0.6 * strength})`);
      glow.addColorStop(1, 'rgba(255, 60, 50, 0)');
      context.fillStyle = glow;
      context.fillRect(PORTAL_X - 74, this.portalY - 74, 148, 148);
      context.restore();
    }

    /** The red portal: a slit that tears open into a slow whirl with a burning rim. */
    drawPortal(context) {
      const open = this.portalOpen;
      if (!open) return;
      const halfHeight = PORTAL_HALF_HEIGHT * Math.min(1, open * 2);
      const halfWidth = Math.max(1, PORTAL_HALF_WIDTH * open);
      for (let dy = -Math.ceil(halfHeight); dy <= halfHeight; dy++) {
        for (let dx = -Math.ceil(halfWidth); dx <= halfWidth; dx++) {
          const distance = Math.hypot(dx / halfWidth, dy / halfHeight);
          if (distance > 1) continue;
          const whirl = Math.sin(Math.atan2(dy / halfHeight, dx / halfWidth) * 2 + distance * 8 - this.time * 3.5);
          context.fillStyle = distance > 0.86 ? (whirl > 0 ? '#ffb09a' : '#ff5a44')
            : whirl > 0.55 ? '#e0283a' : whirl > -0.1 ? '#9c1026' : distance < 0.35 ? '#1c0208' : '#560814';
          context.fillRect(PORTAL_X + dx, Math.round(this.portalY) + dy, 1, 1);
        }
      }
      // Sparks drifting up out of it
      for (let n = 0; n < 9; n++) {
        const life = (this.time * 0.45 + n * 0.37) % 1;
        context.fillStyle = n % 2 ? '#ff8a6a' : '#ff3a3a';
        if (life < open) context.fillRect(Math.round(PORTAL_X + Math.sin(n * 2.4 + life * 5) * (13 + n)), Math.round(this.portalY + 16 - life * 44), 1, 1);
      }
    }

    /** From far off: a small red light, blinking inside the glass. */
    drawPortalBlink(screen, x, y, leaving, scale) {
      if (!this.portalOpen || leaving <= 0) return;
      const radius = 34 * scale;
      const blink = leaving * (0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(this.time * 3), 2));
      const light = screen.createRadialGradient(x, y, 0, x, y, radius);
      light.addColorStop(0, `rgba(255, 90, 70, ${blink})`);
      light.addColorStop(0.3, `rgba(255, 30, 40, ${0.6 * blink})`);
      light.addColorStop(1, 'rgba(255, 30, 40, 0)');
      screen.fillStyle = light;
      screen.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    }

    drawFallingApple(context) {
      const { after } = this;
      if (after === null || after < APPLE_FALLS_AT || after >= APPLE_TAKEN_AT) return;
      const from = this.footY + APPLES[APPLES.length - 1][1];
      const to = hillTop(APPLE_X) - 2;
      const seconds = after - APPLE_FALLS_AT;
      const share = Math.min(1, seconds / APPLE_FALL_SECONDS);
      let y = from + (to - from) * share * share;
      // A little bounce in the grass
      const bounce = (seconds - APPLE_FALL_SECONDS) / 0.3;
      if (bounce > 0 && bounce < 1) y -= Math.sin(bounce * Math.PI) * 5;
      paintApple(context, APPLE_X, Math.round(y));
    }

    /** A leaf now and then, carried off on the breeze. */
    drawLeaves(context, deltaSeconds) {
      if (this.leaves.length < 7 && this.random() < deltaSeconds * 0.8) {
        this.leaves.push({ x: TRUNK_X - 40 + this.random() * 90, y: this.footY - 60, phase: this.random() * 6 });
      }
      this.leaves.forEach(leaf => {
        leaf.x += (9 + Math.sin(this.time + leaf.phase) * 6) * deltaSeconds;
        leaf.y += (7 + Math.cos(this.time * 2 + leaf.phase) * 5) * deltaSeconds;
        context.fillStyle = Math.sin(this.time * 4 + leaf.phase) > 0 ? '#9be05a' : '#5fb843';
        context.fillRect(Math.round(leaf.x), Math.round(leaf.y), 2, 1);
      });
      this.leaves = this.leaves.filter(leaf => leaf.x < WIDTH && leaf.y < PAINT_HEIGHT);
    }

    finish() {
      if (this.done) return;
      this.done = true;
      document.removeEventListener('keydown', this.advance, true);
      this.stopVoice();
      if (this.lineVoice) this.lineVoice.close();
      if (Forest.InterludeMusic) Forest.InterludeMusic.stop();
      if (Forest.Music && Forest.Music.setStoryShowing) Forest.Music.setStoryShowing(false);
      this.root.remove();
      this.onDone();
    }
  }

  Forest.FinalScene = FinalScene;
})(window.Forest);

/**
 * A cutscene between two domes (the Faction Against The Void questions Scott after the Silent
 * Moon). Everything is black but for many pairs of glowing eyes (small far ones, a few big round
 * ones) and the boy, small and far off, under a hanging yellow lamp. The conversation plays a line
 * at a time, the faction's on the left of the screen and the boy's on the right (tap, click or a
 * key moves on; each line also moves on by itself).
 *
 * The script is a level's `cutscene` (written in the level editor), one line per entry:
 *   "Scary glowing eyes (deep, metallic voice): Identify yourself, anomaly."   a line said by the eyes
 *   "Scott (teeth chattering): I'm Scott!"                         a line said by the boy
 *   "[Scott raises his sword for 20 seconds. A red beam scans him]" a stage direction
 * What's in (round brackets) after the name is how it's said, and a [stage direction] isn't shown;
 * a direction that mentions raising the sword makes him hold it up while a red beam scans him
 * (for the number of seconds it gives, shortened to a few), and one with a swoosh ends the scene
 * in a white flash.
 *
 * A line with a recording (see Forest.InterludeVoices) is spoken aloud, and moves on by itself when
 * its voice is done.
 *
 * Settings (a level's `cutsceneSetting`): 'faction' (the above, the default) or 'table': a dark lab
 * where the boy lies strapped face up on a table under a dim lamp, green eyes watching from the
 * dark beside a floating chart and a probe whirring over him; a direction about the straps snapping (or him
 * breaking free) makes him strain until they burst: he jumps down off the table and the eyes run off.
 */
(function (Forest) {
  const HERO_NAMES = ['SCOTT', 'HERO', 'BOY'];
  /** The longest a scan is shown, however many seconds the script asks for. */
  const MAX_SCAN_SECONDS = 6;
  const SECONDS_PER_CHARACTER = 0.06;
  const MIN_LINE_SECONDS = 2.4;
  const MAX_LINE_SECONDS = 9;
  /** The pause after a spoken line before the next one. */
  const VOICE_GAP_SECONDS = 0.45;
  const VOICE_CHECK_MS = 100;
  /** The picture's size in pixels: wide, so the boy and his lamp look small and far away. */
  const WIDTH = 320;
  const HEIGHT = 180;
  const FLOOR_Y = 152;
  const CENTER_X = WIDTH / 2;
  /** Breaking free of the table: straining at the straps, then they snap and he's up. */
  const STRAIN_SECONDS = 1.8;
  const BREAK_SECONDS = 3.3;
  /** Free: up on the table, then the jump down to the floor beside it (seconds after the snap). */
  const STAND_SECONDS = 0.4;
  const JUMP_SECONDS = 0.6;
  /** Where he lands, to the left of the table (the lab is drawn twice the size, about the table's foot). */
  const LAND_X_OFFSET = -44;
  /** The lab is lifted this far up the picture, so its lines fit underneath the table. */
  const LAB_LIFT = 32;
  /** The watchers' eyes in the dark (in the lab's own coordinates), one pair with a floating chart. */
  const LAB_EYES = [
    { x: 94, y: 112, size: 1, gap: 6, chart: { x: -7, y: -15 } },
    { x: 112, y: 132, size: 0.8, gap: 5 },
    { x: 121, y: 100, size: 0.7, gap: 4 },
    { x: 204, y: 98, size: 0.9, gap: 5 },
    { x: 224, y: 118, size: 1.1, gap: 7 },
    { x: 240, y: 110, size: 0.7, gap: 4 }
  ];
  const TABLE_TOP_Y = 128;
  const EYE_COLORS = ['#ff3b3b', '#3aff8a', '#ffd84a', '#6af0ff', '#c35aff', '#ff9a2a', '#ffffff', '#ff7ad9', '#9aff3a', '#4aa8ff', '#ffe14d'];
  /** How many pairs of eyes of each kind: big round ones close by, the usual shapes, tiny far-off dots. */
  const EYE_KINDS = [
    { shape: 'big', count: 7 },
    { shape: 'round', count: 9 },
    { shape: 'slit', count: 8 },
    { shape: 'square', count: 7 },
    { shape: 'dot', count: 16 }
  ];

  /** A repeatable random sequence (the same eyes every time the scene plays). */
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

  /** Every pair of eyes, scattered in the dark, kept clear of the lamp's light and of each other. */
  function makeEyes() {
    const random = seededRandom(7);
    const eyes = [];
    EYE_KINDS.forEach(({ shape, count }) => {
      for (let n = 0; n < count; n++) {
        const size = shape === 'big' ? 3 + Math.floor(random() * 3) : shape === 'dot' ? 1 : 2;
        const gap = shape === 'big' ? size * 2 + 3 + Math.floor(random() * 3) : shape === 'dot' ? 3 : shape === 'slit' ? 5 : 4;
        let spot = null;
        for (let attempt = 0; attempt < 60 && !spot; attempt++) {
          const x = 6 + random() * (WIDTH - 12 - gap - size * 2);
          const y = 6 + random() * (FLOOR_Y - 20);
          const middle = x + gap / 2;
          // Not in the lamp's cone, nor on top of another pair
          const inLight = Math.abs(middle - CENTER_X) < 22 + (y / FLOOR_Y) * 30 && y > 20;
          const crowded = eyes.some(other => Math.abs(other.x + other.gap / 2 - middle) < (other.gap + gap) / 2 + 6 && Math.abs(other.y - y) < other.size + size + 4);
          if (!inLight && !crowded) spot = { x, y };
        }
        if (!spot) continue;
        eyes.push({
          shape,
          size,
          gap,
          x: Math.round(spot.x),
          y: Math.round(spot.y),
          color: EYE_COLORS[Math.floor(random() * EYE_COLORS.length)],
          // Far-off dots are dim; big eyes look about
          dim: shape === 'dot' ? 0.35 : 0.55,
          lookPhase: random() * 6,
          blinkTimer: 1 + random() * 4
        });
      }
    });
    return eyes;
  }

  /** One line of the script, understood: { kind: 'say', speaker, hero, text } or { kind: 'direction', text, scan, swoosh }. */
  function parseLine(raw) {
    const line = String(raw || '').trim();
    if (!line) return null;
    if (line.startsWith('[')) {
      const text = line.replace(/^\[|\]$/g, '').trim();
      const seconds = Number((text.match(/(\d+(?:\.\d+)?)\s*(?:agonizing\s+)?seconds?/i) || [])[1]);
      return {
        kind: 'direction',
        text,
        scan: /rais\w*\s+(his\s+)?sword|holds?\s+it\s+(up|aloft)|beam/i.test(text) ? Math.min(MAX_SCAN_SECONDS, seconds || MAX_SCAN_SECONDS) : 0,
        swoosh: /swoo?sh|cut straight|flash/i.test(text),
        breakFree: /\bstraps?\b|break\w*\s+(free|away|loose)|\bsnaps?\b/i.test(text)
      };
    }
    const match = line.match(/^([^:()]{1,30}?)\s*(\(([^)]*)\))?\s*:\s*(.+)$/);
    if (!match) return { kind: 'say', speaker: 'Scary glowing eyes', hero: false, text: line };
    const speaker = match[1].trim();
    const text = match[4].replace(/\*\(([^)]*)\)\*/g, '').replace(/\*/g, '').trim();
    return { kind: 'say', speaker, hero: HERO_NAMES.includes(speaker.toUpperCase()), text };
  }

  /** One of the scene's sound effects (see Forest.InterludeMusic.effect). */
  function sound(name) {
    if (Forest.InterludeMusic) Forest.InterludeMusic.effect(name);
  }

  /**
   * The speaker of a scene's recorded lines: one player for the whole scene (a phone lets a player
   * that was started by a tap go on to other clips by itself).
   */
  class LineVoice {
    constructor() {
      this.isSpeaking = false;
      try {
        this.audio = new Audio();
      } catch (error) {
        this.audio = null;
        return;
      }
      const over = () => this.letGo();
      this.audio.addEventListener('ended', over);
      this.audio.addEventListener('error', over);
      // Follow the sound button, and hold still while the app is in the background
      this.timer = setInterval(() => {
        if (!this.isSpeaking) return;
        this.followVolume();
        const away = (Forest.Music && Forest.Music.isInBackground) || document.hidden;
        if (away && !this.audio.paused) this.audio.pause();
        else if (!away && this.isHeld) this.start();
        this.isHeld = Boolean(away);
      }, VOICE_CHECK_MS);
    }

    followVolume() {
      const Synth = Forest.Synth;
      this.audio.muted = Boolean(Synth && Synth.muted);
      this.audio.volume = Synth ? Synth.volume : 1;
    }

    start() {
      const spoken = this.audio.src;
      const played = this.audio.play();
      // (A clip cut short by the next one also ends up here: that's not a failure of the new one)
      if (played) played.catch(error => {
        if (error.name !== 'AbortError' && this.audio.src === spoken) this.letGo();
      });
    }

    /** Say a line, if it has a recording and the sound is on. */
    say(line) {
      this.quiet();
      const Synth = Forest.Synth;
      const src = (Forest.InterludeVoices || {})[line.text];
      if (!this.audio || !src || (Synth && (Synth.muted || Synth.volume <= 0))) return;
      this.isSpeaking = true;
      this.isHeld = false;
      if (Forest.InterludeMusic) Forest.InterludeMusic.duck(true);
      this.audio.src = src;
      this.followVolume();
      this.start();
    }

    /** Load the next line's clip already, so it starts the moment its words show. */
    prepare(line) {
      const src = line && (Forest.InterludeVoices || {})[line.text];
      if (!src || !this.audio) return;
      this.upcoming = new Audio();
      this.upcoming.preload = 'auto';
      this.upcoming.src = src;
    }

    /** The line is over (or can't be played). */
    letGo() {
      this.isSpeaking = false;
      if (Forest.InterludeMusic) Forest.InterludeMusic.duck(false);
    }

    quiet() {
      if (this.audio && !this.audio.paused) this.audio.pause();
      this.letGo();
    }

    close() {
      this.quiet();
      clearInterval(this.timer);
    }
  }

  class Cutscene {
    /**
     * Play a script.
     * @param {string[]} script
     * @param {{heroCanvas?: HTMLCanvasElement, heroRaisedCanvas?: HTMLCanvasElement, onDone: function()}} options
     *   heroCanvas: a picture of the boy standing (24x24); heroRaisedCanvas: holding his sword up
     *   overhead (Forest.BoySprites.swordRaised: his feet at the bottom, his body's box at SLAM_BODY_ORIGIN)
     */
    static play(script, { heroCanvas = null, heroRaisedCanvas = null, setting = 'faction', onDone = () => {} } = {}) {
      const lines = (Array.isArray(script) ? script : []).map(parseLine).filter(Boolean);
      if (!lines.length) {
        onDone();
        return null;
      }
      return new Cutscene(lines, heroCanvas, heroRaisedCanvas, onDone, setting);
    }

    constructor(lines, heroCanvas, heroRaisedCanvas, onDone, setting = 'faction') {
      this.lines = lines;
      this.setting = setting === 'table' ? 'table' : 'faction';
      this.breakTime = 0;
      this.snapped = false;
      this.heroCanvas = heroCanvas;
      this.heroRaisedCanvas = heroRaisedCanvas;
      this.onDone = onDone;
      this.index = -1;
      this.time = 0;
      this.lineTime = 0;
      this.scan = 0;
      this.flash = 0;
      this.root = document.createElement('div');
      // (In the lab its lines go underneath the table)
      this.root.className = this.setting === 'table' ? 'cutscene lab' : 'cutscene';
      this.canvas = document.createElement('canvas');
      this.canvas.width = WIDTH;
      this.canvas.height = HEIGHT;
      this.bubble = document.createElement('div');
      this.bubble.className = 'cutscene-bubble';
      this.skip = document.createElement('button');
      this.skip.className = 'cutscene-skip';
      this.skip.textContent = 'SKIP ▶▶';
      this.root.append(this.canvas, this.bubble, this.skip);
      document.body.append(this.root);
      this.eyes = makeEyes();
      // The faction speaks through its bigger eyes
      this.speakers = this.eyes.map((eye, index) => (eye.shape === 'big' || eye.shape === 'round' ? index : -1)).filter(index => index >= 0);
      this.speakingEye = this.speakers[0] || 0;
      this.advance = event => {
        if (event && event.type === 'keydown' && !['Space', 'Enter', 'KeyJ', 'KeyZ', 'KeyK', 'ArrowRight'].includes(event.code)) return;
        if (event) {
          event.preventDefault();
          event.stopPropagation();
        }
        // A scan or the flash plays out by itself
        if (this.scan > 0 || this.flash > 0 || this.breakTime > 0) return;
        this.next();
      };
      this.root.addEventListener('pointerdown', event => {
        if (event.target === this.skip) return;
        this.advance(event);
      });
      this.skip.addEventListener('click', event => {
        event.stopPropagation();
        this.finish();
      });
      document.addEventListener('keydown', this.advance, true);
      if (Forest.Music && Forest.Music.setStoryShowing) Forest.Music.setStoryShowing(true);
      // Its own background music (the game's sounds are frozen meanwhile), and its sound effects
      if (Forest.InterludeMusic) Forest.InterludeMusic.start(this.setting);
      this.voice = new LineVoice();
      this.last = performance.now();
      this.frame = timestamp => this.tick(timestamp);
      requestAnimationFrame(this.frame);
      this.next();
    }

    next() {
      this.index++;
      this.voice.quiet();
      if (this.index >= this.lines.length) {
        this.finish();
        return;
      }
      const line = this.lines[this.index];
      this.lineTime = 0;
      if (line.kind === 'direction') {
        this.bubble.classList.remove('show');
        if (line.breakFree && this.setting === 'table') {
          this.breakTime = BREAK_SECONDS;
          this.snapped = false;
          sound('thump');
        } else if (line.scan) {
          this.scan = line.scan;
          this.scanTotal = line.scan;
          sound('charge');
        } else if (line.swoosh) {
          this.flash = 1.1;
          sound('whoosh');
        } else {
          // Nothing to show: straight on
          this.next();
        }
        return;
      }
      this.lineSeconds = Math.min(MAX_LINE_SECONDS, Math.max(MIN_LINE_SECONDS, line.text.length * SECONDS_PER_CHARACTER + 1));
      if (!line.hero) this.speakingEye = this.speakers[Math.floor(Math.random() * this.speakers.length)] || 0;
      // The faction's lines on the left of the screen, the boy's on the right
      this.bubble.textContent = line.text;
      this.bubble.dataset.speaker = line.hero ? 'SCOTT' : line.speaker.toUpperCase();
      this.bubble.className = `cutscene-bubble show ${line.hero ? 'hero' : 'voice'}`;
      this.bubble.scrollTop = 0;
      this.voice.say(line);
      this.voice.prepare(this.lines.slice(this.index + 1).find(later => later.kind === 'say'));
      this.isSpoken = this.voice.isSpeaking;
    }

    tick(timestamp) {
      if (this.done) return;
      const deltaSeconds = Math.min(0.1, Math.max(0, (timestamp - this.last) / 1000));
      this.last = timestamp;
      this.time += deltaSeconds;
      this.lineTime += deltaSeconds;
      const line = this.lines[this.index];
      if (this.scan > 0) {
        this.scan -= deltaSeconds;
        if (this.scan <= 0) this.next();
      } else if (this.breakTime > 0) {
        this.breakTime -= deltaSeconds;
        if (!this.snapped && BREAK_SECONDS - this.breakTime >= STRAIN_SECONDS) {
          this.snapped = true;
          this.snapAt = this.time;
          sound('snap');
        }
        if (this.snapped && !this.jumped && this.time - this.snapAt >= STAND_SECONDS) {
          this.jumped = true;
          sound('jump');
        }
        // Down on the floor: on to the next line
        if (this.breakTime <= 0) this.next();
      } else if (this.flash > 0) {
        this.flash -= deltaSeconds;
        if (this.flash <= 0) this.next();
      } else if (line && line.kind === 'say') {
        if (this.isSpoken && !this.voice.isSpeaking) {
          // Its voice is done: on after a breath (or, if it couldn't be played, after the time it takes to read)
          this.isSpoken = false;
          const wasHeard = this.voice.audio.ended;
          this.lineSeconds = wasHeard ? this.lineTime + VOICE_GAP_SECONDS : Math.max(this.lineSeconds, this.lineTime);
        }
        if (!this.isSpoken && this.lineTime >= this.lineSeconds) this.next();
      }
      if (this.done) return;
      this.draw();
      requestAnimationFrame(this.frame);
    }

    draw() {
      const context = this.canvas.getContext('2d');
      context.imageSmoothingEnabled = false;
      if (this.setting === 'table') {
        this.drawLab(context);
        if (this.flash > 0) {
          context.fillStyle = `rgba(255,255,255,${Math.min(1, this.flash * 1.5)})`;
          context.fillRect(0, 0, WIDTH, HEIGHT);
        }
        return;
      }
      context.fillStyle = '#000';
      context.fillRect(0, 0, WIDTH, HEIGHT);
      const lampY = FLOOR_Y - 46;
      // The hanging lamp and its cone of yellow light
      context.fillStyle = '#3a3a3a';
      context.fillRect(CENTER_X - 0.5, 0, 1, lampY);
      context.fillStyle = '#6a5a2a';
      context.fillRect(CENTER_X - 4, lampY, 8, 3);
      context.fillStyle = '#fff6b0';
      context.fillRect(CENTER_X - 2, lampY + 3, 4, 1);
      const cone = context.createLinearGradient(0, lampY + 4, 0, FLOOR_Y);
      cone.addColorStop(0, 'rgba(255, 216, 74, 0.42)');
      cone.addColorStop(1, 'rgba(255, 216, 74, 0.1)');
      context.fillStyle = cone;
      context.beginPath();
      context.moveTo(CENTER_X - 2, lampY + 4);
      context.lineTo(CENTER_X + 2, lampY + 4);
      context.lineTo(CENTER_X + 17, FLOOR_Y);
      context.lineTo(CENTER_X - 17, FLOOR_Y);
      context.closePath();
      context.fill();
      context.fillStyle = 'rgba(255, 216, 74, 0.22)';
      context.beginPath();
      context.ellipse(CENTER_X, FLOOR_Y, 18, 2.5, 0, 0, Math.PI * 2);
      context.fill();
      // The boy, small and far off; while the beam scans him, his sword held high in both hands
      const scanning = this.scan > 0;
      // His arms tremble from halfway through the scan
      const tremble = scanning && this.scanTotal - this.scan > this.scanTotal * 0.55 ? Math.round(Math.sin(this.time * 40) * 0.6) : 0;
      const Boy = Forest.BoySprites;
      if (scanning && this.heroRaisedCanvas && Boy) {
        const origin = Boy.SLAM_BODY_ORIGIN;
        context.drawImage(this.heroRaisedCanvas, Math.round(CENTER_X - 12 - origin.x) + tremble, FLOOR_Y + 1 - this.heroRaisedCanvas.height);
      } else if (this.heroCanvas) {
        context.drawImage(this.heroCanvas, Math.round(CENTER_X - this.heroCanvas.width / 2), FLOOR_Y + 1 - this.heroCanvas.height);
      } else {
        context.fillStyle = '#c8a86a';
        context.fillRect(CENTER_X - 3, FLOOR_Y - 18, 6, 18);
      }
      const line = this.lines[this.index];
      const voiceSpeaking = line && line.kind === 'say' && !line.hero;
      if (scanning) {
        // A red beam from one of the big eyes, sweeping him from the sword's tip to his feet
        const eye = this.eyes[this.speakingEye];
        const fromX = eye.x + eye.gap / 2;
        const fromY = eye.y + eye.size;
        const progress = 1 - this.scan / this.scanTotal;
        const beamY = FLOOR_Y - 42 + Math.abs(Math.sin(progress * Math.PI * 2)) * 42;
        context.fillStyle = 'rgba(255, 40, 40, 0.18)';
        context.beginPath();
        context.moveTo(fromX, fromY);
        context.lineTo(CENTER_X - 16, beamY);
        context.lineTo(CENTER_X + 16, beamY + 1);
        context.closePath();
        context.fill();
        context.fillStyle = 'rgba(255, 40, 40, 0.75)';
        context.fillRect(CENTER_X - 16, beamY, 32, 1);
      }
      // The eyes in the dark, blinking now and then; the pair speaking glows brighter
      this.eyes.forEach((eye, index) => {
        eye.blinkTimer -= 1 / 60;
        if (eye.blinkTimer < -0.15) eye.blinkTimer = 1.5 + Math.random() * 4;
        if (eye.blinkTimer < 0) return;
        const isSpeaker = index === this.speakingEye && (voiceSpeaking || scanning);
        const bright = isSpeaker || (voiceSpeaking && eye.shape !== 'dot' && Math.sin(this.time * 6 + index) > 0.6);
        context.globalAlpha = bright ? 1 : eye.dim;
        this.drawEyePair(context, eye, isSpeaker);
        context.globalAlpha = 1;
      });
      if (this.flash > 0) {
        context.fillStyle = `rgba(255,255,255,${Math.min(1, this.flash * 1.5)})`;
        context.fillRect(0, 0, WIDTH, HEIGHT);
      }
    }

    /** The alien lab: poor light, the table, the boy strapped down on it, the watchers and the probe. */
    drawLab(context) {
      context.fillStyle = '#000';
      context.fillRect(0, 0, WIDTH, HEIGHT);
      // A faint floor, fading out into the dark at the sides
      const floor = context.createLinearGradient(0, 0, WIDTH, 0);
      floor.addColorStop(0, 'rgba(14, 18, 22, 0)');
      floor.addColorStop(0.5, 'rgba(14, 18, 22, 1)');
      floor.addColorStop(1, 'rgba(14, 18, 22, 0)');
      context.fillStyle = floor;
      context.fillRect(0, FLOOR_Y - LAB_LIFT, WIDTH, HEIGHT - FLOOR_Y + LAB_LIFT);
      // Closer in than the faction's scene: everything twice the size, around the table's foot
      // (lifted up, leaving room for the lines below)
      context.save();
      context.setTransform(2, 0, 0, 2, -CENTER_X, -FLOOR_Y - LAB_LIFT);
      this.drawLabScene(context);
      context.restore();
    }

    drawLabScene(context) {
      // A dim lamp right over his body
      const lampY = 92;
      context.fillStyle = '#2a3036';
      context.fillRect(CENTER_X - 0.5, 0, 1, lampY);
      context.fillStyle = '#4a545c';
      context.fillRect(CENTER_X - 10, lampY, 20, 3);
      const flicker = 0.85 + 0.15 * Math.sin(this.time * 13) * Math.sin(this.time * 3.1);
      context.fillStyle = `rgba(200, 235, 255, ${0.55 * flicker})`;
      context.fillRect(CENTER_X - 8, lampY + 3, 16, 1);
      const cone = context.createLinearGradient(0, lampY + 4, 0, TABLE_TOP_Y);
      cone.addColorStop(0, `rgba(190, 225, 245, ${0.2 * flicker})`);
      cone.addColorStop(1, `rgba(190, 225, 245, ${0.07 * flicker})`);
      context.fillStyle = cone;
      context.beginPath();
      context.moveTo(CENTER_X - 8, lampY + 4);
      context.lineTo(CENTER_X + 8, lampY + 4);
      context.lineTo(CENTER_X + 30, TABLE_TOP_Y);
      context.lineTo(CENTER_X - 30, TABLE_TOP_Y);
      context.closePath();
      context.fill();
      // Seconds since he broke free (negative: still strapped down)
      const freeAge = this.snapped ? this.time - this.snapAt : -1;
      this.drawLabEyes(context, freeAge);
      // The table: a steel slab on one pedestal
      context.fillStyle = '#20262c';
      context.fillRect(CENTER_X - 3, TABLE_TOP_Y + 4, 6, FLOOR_Y - TABLE_TOP_Y - 4);
      context.fillRect(CENTER_X - 12, FLOOR_Y - 2, 24, 2);
      context.fillStyle = '#4c5862';
      context.fillRect(CENTER_X - 34, TABLE_TOP_Y, 68, 4);
      context.fillStyle = '#7d8c98';
      context.fillRect(CENTER_X - 34, TABLE_TOP_Y, 68, 1);
      const strainAge = BREAK_SECONDS - this.breakTime;
      const straining = this.breakTime > 0 && !this.snapped;
      const shake = straining ? Math.round(Math.sin(this.time * 55) * (0.4 + strainAge / STRAIN_SECONDS)) : 0;
      if (this.snapped && this.heroCanvas) {
        // Free: he springs up onto the table, then jumps down beside it (facing the way he jumps)
        const hero = this.heroCanvas;
        let x = CENTER_X;
        let feetY = TABLE_TOP_Y + 1 - Math.min(1, freeAge / 0.35) * 2;
        let flip = false;
        if (freeAge >= STAND_SECONDS) {
          const t = Math.min(1, (freeAge - STAND_SECONDS) / JUMP_SECONDS);
          x = CENTER_X + LAND_X_OFFSET * t;
          feetY = TABLE_TOP_Y - 1 + (FLOOR_Y + 1 - (TABLE_TOP_Y - 1)) * t - Math.sin(t * Math.PI) * 16;
          flip = t < 1;
        }
        context.save();
        context.translate(Math.round(x), Math.round(feetY));
        if (flip) context.scale(-1, 1);
        context.drawImage(hero, -hero.width / 2, -hero.height);
        context.restore();
      } else if (this.heroCanvas) {
        // Lying face up, head to the left
        context.save();
        context.translate(CENTER_X + shake, TABLE_TOP_Y - 4);
        context.rotate(-Math.PI / 2);
        context.drawImage(this.heroCanvas, -this.heroCanvas.width / 2, -this.heroCanvas.height / 2);
        context.restore();
      }
      // The straps across him (they burst apart when he breaks free)
      const strapXs = [CENTER_X - 4, CENTER_X + 3, CENTER_X + 10];
      strapXs.forEach((x, index) => {
        if (!this.snapped) {
          context.fillStyle = '#6b4424';
          context.fillRect(x + shake, TABLE_TOP_Y - 13, 2, 14);
          context.fillStyle = '#2a180c';
          context.fillRect(x + shake + 1, TABLE_TOP_Y - 13, 1, 14);
          context.fillStyle = '#c8d2da';
          context.fillRect(x + shake, TABLE_TOP_Y - 8, 2, 2);
          return;
        }
        const fly = Math.min(1, freeAge / 0.8);
        if (fly >= 1) return;
        context.globalAlpha = 1 - fly;
        context.fillStyle = '#6b4424';
        const spread = (index - 1) * 6;
        context.fillRect(Math.round(x - 6 - fly * 14 + spread * fly), Math.round(TABLE_TOP_Y - 13 - fly * 10), 2, 5);
        context.fillRect(Math.round(x + 6 + fly * 14 + spread * fly), Math.round(TABLE_TOP_Y - 6 - fly * 6), 2, 5);
        context.globalAlpha = 1;
      });
      // The probe: a thin arm from the ceiling, its needle whirring inches over his ribs
      if (!this.snapped) {
        const bob = Math.sin(this.time * 2.4) * 2;
        const tipX = CENTER_X + 6;
        const tipY = TABLE_TOP_Y - 20 + bob;
        context.strokeStyle = '#5c6873';
        context.lineWidth = 1;
        context.beginPath();
        context.moveTo(CENTER_X + 40, 0);
        context.lineTo(CENTER_X + 24, tipY - 14);
        context.lineTo(tipX + 2, tipY - 3);
        context.stroke();
        context.fillStyle = '#9fb0bc';
        context.fillRect(tipX, tipY - 3, 3, 3);
        context.fillStyle = Math.sin(this.time * 9) > 0 ? '#ff3b3b' : '#601010';
        context.fillRect(tipX + 1, tipY, 1, 2);
      }
    }

    /**
     * The lab's watchers: only their green eyes in the dark, and a chart floating beside them. Once
     * he's free they run off to the sides and are gone, the chart with them.
     */
    drawLabEyes(context, freeAge) {
      const fleeing = Math.max(0, freeAge - 0.15);
      LAB_EYES.forEach((eye, index) => {
        const away = Math.sign(eye.x - CENTER_X) * fleeing * fleeing * 110;
        const alpha = freeAge < 0 ? 1 : Math.max(0, 1 - fleeing / 1.1);
        if (alpha <= 0) return;
        // Blinking now and then (not while running)
        const blink = freeAge < 0 && Math.sin(this.time * 0.9 + index * 1.7) > 0.985;
        const bob = freeAge < 0 ? Math.sin(this.time * 0.7 + index) * 0.6 : Math.abs(Math.sin(fleeing * 18)) * -1.5;
        const x = eye.x + away;
        const y = eye.y + bob;
        context.globalAlpha = alpha;
        if (!blink) {
          [-1, 1].forEach(side => {
            const centerX = x + side * eye.gap / 2;
            // A soft green glow, then the slanted almond eye
            context.fillStyle = 'rgba(80, 255, 120, 0.18)';
            context.beginPath();
            context.ellipse(centerX, y, 2.8 * eye.size, 2 * eye.size, side * -0.45, 0, Math.PI * 2);
            context.fill();
            context.fillStyle = '#5cff7a';
            context.beginPath();
            context.ellipse(centerX, y, 1.7 * eye.size, 0.9 * eye.size, side * -0.45, 0, Math.PI * 2);
            context.fill();
          });
        }
        if (eye.chart) this.drawChart(context, x + eye.chart.x, y + eye.chart.y + Math.sin(this.time * 1.3) * 1.2);
        context.globalAlpha = 1;
      });
    }

    /** A floating chart: a glowing pane with bars and a jagged line on it. */
    drawChart(context, left, top) {
      const flicker = 0.75 + 0.25 * Math.sin(this.time * 7);
      const alpha = context.globalAlpha;
      context.globalAlpha = alpha * flicker;
      context.fillStyle = 'rgba(90, 230, 255, 0.16)';
      context.fillRect(left, top, 14, 9);
      context.fillStyle = 'rgba(120, 240, 255, 0.85)';
      context.fillRect(left, top, 14, 1);
      context.fillRect(left, top + 8, 14, 1);
      context.fillRect(left, top, 1, 9);
      context.fillRect(left + 13, top, 1, 9);
      [3, 5, 2, 4].forEach((height, bar) => context.fillRect(left + 2 + bar * 2, top + 7 - height, 1, height));
      context.strokeStyle = 'rgba(255, 120, 200, 0.9)';
      context.lineWidth = 0.6;
      context.beginPath();
      context.moveTo(left + 10, top + 6);
      context.lineTo(left + 11, top + 3);
      context.lineTo(left + 12, top + 5);
      context.lineTo(left + 13, top + 2);
      context.stroke();
      context.globalAlpha = alpha;
    }

    drawEyePair(context, eye, isSpeaker) {
      const { x, y, size, gap, color } = eye;
      [0, gap].forEach(offset => {
        const left = x + offset;
        context.fillStyle = color;
        if (eye.shape === 'dot') {
          context.fillRect(left, y, 1, 1);
        } else if (eye.shape === 'slit') {
          context.fillRect(left, y, 1, 3);
        } else if (eye.shape === 'square') {
          context.fillRect(left, y, 2, 2);
        } else if (eye.shape === 'round') {
          context.fillRect(left, y, 2, 1);
          context.fillRect(left - 0.5, y + 1, 3, 1);
        } else {
          // A big round eye: a glowing ring, a white of the eye and a dark pupil that looks about
          const radius = size;
          const centerX = left + radius;
          const centerY = y + radius;
          if (isSpeaker) {
            context.save();
            context.globalAlpha *= 0.3;
            context.beginPath();
            context.arc(centerX, centerY, radius + 2, 0, Math.PI * 2);
            context.fill();
            context.restore();
          }
          context.beginPath();
          context.arc(centerX, centerY, radius, 0, Math.PI * 2);
          context.fill();
          context.fillStyle = '#fffbe8';
          context.beginPath();
          context.arc(centerX, centerY, radius - 1, 0, Math.PI * 2);
          context.fill();
          const look = Math.sin(this.time * 0.7 + eye.lookPhase);
          // (Towards the boy while it speaks or scans)
          const towards = Math.sign(CENTER_X - centerX);
          const pupilX = centerX + (isSpeaker ? towards * (radius - 2) : look * (radius - 2));
          context.fillStyle = '#05010a';
          context.beginPath();
          context.arc(Math.round(pupilX), centerY + 0.5, Math.max(1, radius - 2.5), 0, Math.PI * 2);
          context.fill();
        }
      });
    }

    finish() {
      if (this.done) return;
      this.done = true;
      document.removeEventListener('keydown', this.advance, true);
      this.voice.close();
      if (Forest.InterludeMusic) Forest.InterludeMusic.stop();
      if (Forest.Music && Forest.Music.setStoryShowing) Forest.Music.setStoryShowing(false);
      this.root.remove();
      this.onDone();
    }
  }

  Cutscene.parseLine = parseLine;
  Cutscene.LineVoice = LineVoice;
  Forest.Cutscene = Cutscene;
})(window.Forest);

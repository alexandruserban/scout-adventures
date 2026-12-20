/**
 * A cutscene between two domes (the Faction Against The Void questions Scott after the Silent
 * Moon). Everything is black but for many pairs of glowing eyes (small far ones, a few big round
 * ones) and the boy, small and far off, under a hanging yellow lamp. The conversation plays a line
 * at a time, the faction's on the left of the screen and the boy's on the right (tap, click or a
 * key moves on; each line also moves on by itself).
 *
 * The script is a level's `cutscene` (written in the level editor), one line per entry:
 *   "FAT-V (deep, metallic voice): Identify yourself, anomaly."   a line said by the eyes
 *   "Scott (teeth chattering): I'm Scott!"                         a line said by the boy
 *   "[Scott raises his sword for 20 seconds. A red beam scans him]" a stage direction
 * What's in (round brackets) after the name is how it's said, and a [stage direction] isn't shown;
 * a direction that mentions raising the sword makes him hold it up while a red beam scans him
 * (for the number of seconds it gives, shortened to a few), and one with a swoosh ends the scene
 * in a white flash.
 *
 * Settings (a level's `cutsceneSetting`): 'faction' (the above, the default) or 'table': a dark lab
 * where the boy lies strapped face up on a table under a dim lamp, grey big-eyed figures watching
 * from the shadows and a probe whirring over him; a direction about the straps snapping (or him
 * breaking free) makes him strain against them until they burst, and the scene ends in a flash.
 */
(function (Forest) {
  const HERO_NAMES = ['SCOTT', 'HERO', 'BOY'];
  /** The longest a scan is shown, however many seconds the script asks for. */
  const MAX_SCAN_SECONDS = 6;
  const SECONDS_PER_CHARACTER = 0.06;
  const MIN_LINE_SECONDS = 2.4;
  const MAX_LINE_SECONDS = 9;
  /** The picture's size in pixels: wide, so the boy and his lamp look small and far away. */
  const WIDTH = 320;
  const HEIGHT = 180;
  const FLOOR_Y = 152;
  const CENTER_X = WIDTH / 2;
  /** Breaking free of the table: straining at the straps, then they snap and he's up. */
  const STRAIN_SECONDS = 1.8;
  const BREAK_SECONDS = 2.8;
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
    if (!match) return { kind: 'say', speaker: 'FAT-V', hero: false, text: line };
    const speaker = match[1].trim();
    const text = match[4].replace(/\*\(([^)]*)\)\*/g, '').replace(/\*/g, '').trim();
    return { kind: 'say', speaker, hero: HERO_NAMES.includes(speaker.toUpperCase()), text };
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
      this.root.className = 'cutscene';
      this.canvas = document.createElement('canvas');
      this.canvas.width = WIDTH;
      this.canvas.height = HEIGHT;
      this.bubble = document.createElement('div');
      this.bubble.className = 'cutscene-bubble';
      this.skip = document.createElement('button');
      this.skip.className = 'cutscene-skip';
      this.skip.textContent = 'SKIP ▶▶';
      this.hint = document.createElement('div');
      this.hint.className = 'cutscene-hint';
      this.hint.textContent = 'TAP / SPACE: NEXT';
      this.root.append(this.canvas, this.bubble, this.skip, this.hint);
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
      this.last = performance.now();
      this.frame = timestamp => this.tick(timestamp);
      requestAnimationFrame(this.frame);
      this.next();
    }

    next() {
      this.index++;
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
          if (Forest.SoundEffects.trapThump) Forest.SoundEffects.trapThump();
        } else if (line.scan) {
          this.scan = line.scan;
          this.scanTotal = line.scan;
          if (Forest.SoundEffects.laserCharge) Forest.SoundEffects.laserCharge();
        } else if (line.swoosh) {
          this.flash = 1.1;
          if (Forest.SoundEffects.trapWhoosh) Forest.SoundEffects.trapWhoosh();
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
          if (Forest.SoundEffects.crateBreak) Forest.SoundEffects.crateBreak();
        }
        // Up off the table: a flash, and on into the level
        if (this.breakTime <= 0) {
          this.flash = 0.8;
          if (Forest.SoundEffects.trapWhoosh) Forest.SoundEffects.trapWhoosh();
        }
      } else if (this.flash > 0) {
        this.flash -= deltaSeconds;
        if (this.flash <= 0) this.next();
      } else if (line && line.kind === 'say' && this.lineTime >= this.lineSeconds) {
        this.next();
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
      context.fillRect(0, FLOOR_Y, WIDTH, HEIGHT - FLOOR_Y);
      // Closer in than the faction's scene: everything twice the size, around the table's foot
      context.save();
      context.setTransform(2, 0, 0, 2, -CENTER_X, -FLOOR_Y);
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
      // The watchers in the shadows: thin grey figures with big black eyes, one with a glowing clipboard
      [{ x: 98, scale: 1, clipboard: true }, { x: 116, scale: 0.85, clipboard: false }, { x: 216, scale: 1.1, clipboard: true }].forEach((figure, index) => {
        this.drawWatcher(context, figure, index);
      });
      // The table: a steel slab on one pedestal
      context.fillStyle = '#20262c';
      context.fillRect(CENTER_X - 3, TABLE_TOP_Y + 4, 6, FLOOR_Y - TABLE_TOP_Y - 4);
      context.fillRect(CENTER_X - 12, FLOOR_Y - 2, 24, 2);
      context.fillStyle = '#4c5862';
      context.fillRect(CENTER_X - 34, TABLE_TOP_Y, 68, 4);
      context.fillStyle = '#7d8c98';
      context.fillRect(CENTER_X - 34, TABLE_TOP_Y, 68, 1);
      const breaking = this.breakTime > 0 || this.flash > 0;
      const strainAge = BREAK_SECONDS - this.breakTime;
      const straining = this.breakTime > 0 && !this.snapped;
      const shake = straining ? Math.round(Math.sin(this.time * 55) * (0.4 + strainAge / STRAIN_SECONDS)) : 0;
      if (this.snapped && this.heroCanvas) {
        // Free: he springs up and stands on the table
        const rise = Math.min(1, (strainAge - STRAIN_SECONDS) / 0.35);
        context.drawImage(this.heroCanvas, Math.round(CENTER_X - this.heroCanvas.width / 2), Math.round(TABLE_TOP_Y + 1 - this.heroCanvas.height - rise * 2));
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
        const fly = Math.min(1, (strainAge - STRAIN_SECONDS) / 0.8);
        if (!breaking) return;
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

    /** A grey watcher in the dark: big head, huge black eyes, thin body. */
    drawWatcher(context, { x, scale, clipboard }, index) {
      const height = Math.round(30 * scale);
      const top = FLOOR_Y - height;
      const sway = Math.round(Math.sin(this.time * 0.8 + index * 2) * 1);
      context.globalAlpha = 0.5;
      context.fillStyle = '#5a646e';
      // Head, neck and body
      context.beginPath();
      context.ellipse(x + sway, top + 6 * scale, 6 * scale, 7 * scale, 0, 0, Math.PI * 2);
      context.fill();
      context.fillRect(x - 1 + sway, top + 12 * scale, 2, 3 * scale);
      context.fillRect(x - 3, top + 15 * scale, 6, 9 * scale);
      context.fillRect(x - 3, top + 24 * scale, 2, height - 24 * scale);
      context.fillRect(x + 1, top + 24 * scale, 2, height - 24 * scale);
      context.globalAlpha = 1;
      // The eyes: big, black, slanted, each with a glint
      context.fillStyle = '#000000';
      [-1, 1].forEach(side => {
        context.beginPath();
        context.ellipse(x + sway + side * 2.6 * scale, top + 7 * scale, 2 * scale, 3 * scale, side * 0.5, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = 'rgba(200, 235, 255, 0.7)';
        context.fillRect(Math.round(x + sway + side * 2.6 * scale - 0.5), Math.round(top + 6 * scale), 1, 1);
        context.fillStyle = '#000000';
      });
      if (clipboard) {
        const glow = 0.5 + 0.3 * Math.sin(this.time * 1.7 + index);
        context.fillStyle = `rgba(90, 230, 255, ${glow})`;
        context.fillRect(x + 3, top + 16 * scale, 4, 5);
      }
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
      if (Forest.Music && Forest.Music.setStoryShowing) Forest.Music.setStoryShowing(false);
      this.root.remove();
      this.onDone();
    }
  }

  Cutscene.parseLine = parseLine;
  Forest.Cutscene = Cutscene;
})(window.Forest);

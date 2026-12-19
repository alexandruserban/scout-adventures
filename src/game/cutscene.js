/**
 * A cutscene between two domes (the Faction Against The Void questions Scott after the Silent
 * Moon). Everything is black but for pairs of glowing eyes and the boy under a hanging yellow lamp;
 * the conversation plays in speech bubbles, a line at a time (tap, click or a key moves on; each
 * line also moves on by itself).
 *
 * The script is a level's `cutscene` (written in the level editor), one line per entry:
 *   "FAT-V (deep, metallic voice): Identify yourself, anomaly."   a line said by the eyes
 *   "Scott (teeth chattering): I'm Scott!"                         a line said by the boy
 *   "[Scott raises his sword for 20 seconds. A red beam scans him]" a stage direction
 * What's in (round brackets) after the name is how it's said, and a [stage direction] isn't shown;
 * a direction that mentions raising the sword makes him hold it up while a red beam scans him
 * (for the number of seconds it gives, shortened to a few), and one with a swoosh ends the scene
 * in a white flash.
 */
(function (Forest) {
  const HERO_NAMES = ['SCOTT', 'HERO', 'BOY'];
  /** The longest a scan is shown, however many seconds the script asks for. */
  const MAX_SCAN_SECONDS = 6;
  const SECONDS_PER_CHARACTER = 0.06;
  const MIN_LINE_SECONDS = 2.4;
  const MAX_LINE_SECONDS = 9;
  /** The pairs of eyes in the dark: colour and shape. */
  const EYES = [
    { color: '#ff3b3b', shape: 'round' }, { color: '#3aff8a', shape: 'slit' }, { color: '#ffd84a', shape: 'round' },
    { color: '#6af0ff', shape: 'square' }, { color: '#c35aff', shape: 'slit' }, { color: '#ff9a2a', shape: 'square' },
    { color: '#ffffff', shape: 'round' }, { color: '#ff7ad9', shape: 'slit' }, { color: '#9aff3a', shape: 'round' },
    { color: '#4aa8ff', shape: 'square' }, { color: '#ff3b3b', shape: 'slit' }, { color: '#ffe14d', shape: 'square' }
  ];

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
        swoosh: /swoo?sh|cut straight|flash/i.test(text)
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
     * @param {{heroCanvas?: HTMLCanvasElement, onDone: function()}} options heroCanvas: a picture of the boy
     */
    static play(script, { heroCanvas = null, onDone = () => {} } = {}) {
      const lines = (Array.isArray(script) ? script : []).map(parseLine).filter(Boolean);
      if (!lines.length) {
        onDone();
        return null;
      }
      return new Cutscene(lines, heroCanvas, onDone);
    }

    constructor(lines, heroCanvas, onDone) {
      this.lines = lines;
      this.heroCanvas = heroCanvas;
      this.onDone = onDone;
      this.index = -1;
      this.time = 0;
      this.lineTime = 0;
      this.scan = 0;
      this.flash = 0;
      this.root = document.createElement('div');
      this.root.className = 'cutscene';
      this.canvas = document.createElement('canvas');
      this.canvas.width = 240;
      this.canvas.height = 150;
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
      this.eyes = EYES.map((eye, index) => ({
        ...eye,
        x: 14 + ((index * 53) % 212),
        y: 12 + ((index * 37) % 70) + (index % 2) * 6,
        gap: eye.shape === 'slit' ? 5 : 4,
        blinkTimer: 1 + Math.random() * 4
      }));
      this.speakingEye = 0;
      this.advance = event => {
        if (event && event.type === 'keydown' && !['Space', 'Enter', 'KeyJ', 'KeyZ', 'KeyK', 'ArrowRight'].includes(event.code)) return;
        if (event) {
          event.preventDefault();
          event.stopPropagation();
        }
        // A scan or the flash plays out by itself
        if (this.scan > 0 || this.flash > 0) return;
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
        if (line.scan) {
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
      if (!line.hero) this.speakingEye = Math.floor(Math.random() * this.eyes.length);
      this.bubble.textContent = line.text;
      this.bubble.className = `cutscene-bubble show ${line.hero ? 'hero' : 'voice'}`;
      this.placeBubble(line);
    }

    /** Over the boy, or over the pair of eyes that speaks. */
    placeBubble(line) {
      const rect = this.canvas.getBoundingClientRect();
      const scale = rect.width / this.canvas.width;
      let x;
      let y;
      if (line.hero) {
        x = rect.left + 120 * scale;
        y = rect.top + 92 * scale;
      } else {
        const eye = this.eyes[this.speakingEye];
        x = rect.left + (eye.x + 2) * scale;
        y = rect.top + (eye.y - 2) * scale;
      }
      const half = Math.min(this.bubble.offsetWidth / 2, window.innerWidth / 2 - 8);
      this.bubble.style.left = `${Math.min(window.innerWidth - half - 8, Math.max(half + 8, x))}px`;
      this.bubble.style.top = `${Math.max(this.bubble.offsetHeight + 8, y)}px`;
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
      } else if (this.flash > 0) {
        this.flash -= deltaSeconds;
        if (this.flash <= 0) this.next();
      } else if (line && line.kind === 'say' && this.lineTime >= this.lineSeconds) {
        this.next();
      }
      if (this.done) return;
      if (line && line.kind === 'say') this.placeBubble(line);
      this.draw();
      requestAnimationFrame(this.frame);
    }

    draw() {
      const context = this.canvas.getContext('2d');
      const { width, height } = this.canvas;
      context.imageSmoothingEnabled = false;
      context.fillStyle = '#000';
      context.fillRect(0, 0, width, height);
      // The hanging lamp and its cone of yellow light
      context.fillStyle = '#3a3a3a';
      context.fillRect(119, 0, 2, 40);
      context.fillStyle = '#6a5a2a';
      context.fillRect(113, 40, 14, 4);
      context.fillStyle = '#fff6b0';
      context.fillRect(116, 44, 8, 2);
      const cone = context.createLinearGradient(0, 46, 0, 140);
      cone.addColorStop(0, 'rgba(255, 216, 74, 0.45)');
      cone.addColorStop(1, 'rgba(255, 216, 74, 0.12)');
      context.fillStyle = cone;
      context.beginPath();
      context.moveTo(115, 46);
      context.lineTo(125, 46);
      context.lineTo(150, 140);
      context.lineTo(90, 140);
      context.closePath();
      context.fill();
      context.fillStyle = 'rgba(255, 216, 74, 0.25)';
      context.beginPath();
      context.ellipse(120, 140, 30, 4, 0, 0, Math.PI * 2);
      context.fill();
      // The boy, sword held high while the beam scans him
      const scanning = this.scan > 0;
      if (this.heroCanvas) {
        const heroWidth = this.heroCanvas.width * 2;
        const heroHeight = this.heroCanvas.height * 2;
        context.drawImage(this.heroCanvas, 120 - heroWidth / 2, 141 - heroHeight, heroWidth, heroHeight);
      } else {
        context.fillStyle = '#c8a86a';
        context.fillRect(114, 104, 12, 36);
      }
      if (scanning) {
        // His arm trembles halfway through
        const tremble = this.scanTotal - this.scan > this.scanTotal * 0.55 ? Math.round(Math.sin(this.time * 40)) : 0;
        context.fillStyle = '#d8e0e8';
        context.fillRect(126 + tremble, 80, 2, 26);
        context.fillStyle = '#8a5a2a';
        context.fillRect(124 + tremble, 104, 6, 2);
        context.fillRect(126 + tremble, 106, 2, 6);
        const progress = 1 - this.scan / this.scanTotal;
        const beamY = 80 + Math.abs(Math.sin(progress * Math.PI * 2)) * 60;
        context.fillStyle = 'rgba(255, 40, 40, 0.75)';
        context.fillRect(96, beamY, 48, 2);
        context.fillStyle = 'rgba(255, 40, 40, 0.18)';
        context.beginPath();
        context.moveTo(120, 0);
        context.lineTo(96, beamY);
        context.lineTo(144, beamY + 2);
        context.closePath();
        context.fill();
      }
      // The eyes in the dark, blinking now and then; the one speaking glows brighter
      const line = this.lines[this.index];
      const voiceSpeaking = line && line.kind === 'say' && !line.hero;
      this.eyes.forEach((eye, index) => {
        eye.blinkTimer -= 1 / 60;
        if (eye.blinkTimer < -0.15) eye.blinkTimer = 1.5 + Math.random() * 4;
        if (eye.blinkTimer < 0) return;
        const bright = voiceSpeaking && (index === this.speakingEye || Math.sin(this.time * 6 + index) > 0.4);
        context.globalAlpha = bright ? 1 : 0.55;
        context.fillStyle = eye.color;
        [0, eye.gap].forEach(offset => {
          if (eye.shape === 'slit') context.fillRect(eye.x + offset, eye.y, 1, 3);
          else if (eye.shape === 'square') context.fillRect(eye.x + offset, eye.y, 2, 2);
          else {
            context.fillRect(eye.x + offset, eye.y, 2, 1);
            context.fillRect(eye.x + offset - 0.5, eye.y + 1, 3, 1);
          }
        });
        context.globalAlpha = 1;
      });
      if (this.flash > 0) {
        context.fillStyle = `rgba(255,255,255,${Math.min(1, this.flash * 1.5)})`;
        context.fillRect(0, 0, width, height);
      }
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

/**
 * Speech bubbles over anyone who speaks: the boy, a native, even the portal he has just stepped
 * into. A bubble is a little DOM card that follows a point in the level (projected through the
 * game's camera every frame), with a tail pointing down at whoever is talking.
 *
 * A conversation is a list of lines played one after another; each line has the text and who says
 * it (a function giving the point over their head, so the bubble follows them as they move):
 *   bubbles.play([{ text: 'Hello!', anchor: () => ({ x: player.x, y: player.y + 1.6 }) }], onDone);
 * A line stays up for a time that grows with its length; a new conversation replaces the old one.
 */
(function (Forest) {
  /** Seconds a line stays up: a base, plus a little for every character, within limits. */
  const BASE_SECONDS = 1.6;
  const SECONDS_PER_CHARACTER = 0.055;
  const MAX_SECONDS = 7;
  /** Gap between two lines of a conversation. */
  const GAP_SECONDS = 0.2;

  class SpeechBubbles {
    /**
     * @param {object} options
     * @param {THREE.OrthographicCamera} options.camera
     * @param {HTMLCanvasElement} options.canvas the game's canvas (the bubbles are placed over it)
     */
    constructor({ camera, canvas }) {
      this.camera = camera;
      this.canvas = canvas;
      this.element = document.createElement('div');
      this.element.className = 'speech-bubble';
      this.element.setAttribute('aria-live', 'polite');
      this.textElement = document.createElement('span');
      this.element.append(this.textElement);
      document.body.append(this.element);
      this.queue = [];
      this.current = null;
      this.onDone = null;
    }

    /**
     * Say these lines one after another (replacing whatever was being said).
     * @param {Array<{text:string, anchor:function():{x:number,y:number}, seconds?:number, style?:string, delay?:number}>} lines
     *   style 'echo' makes it look like it comes from far away (the portal), 'title' like a silent-film card;
     *   delay: seconds of silence before the line
     * @param {function()} [onDone] called once the last line is gone
     */
    play(lines, onDone = null) {
      this.stop();
      this.queue = lines.filter(line => line && String(line.text || '').trim());
      this.onDone = onDone;
      this.next();
    }

    /** One line over one anchor. */
    say(text, anchor, options = {}) {
      this.play([{ text, anchor, ...options }], options.onDone || null);
    }

    get isSpeaking() {
      return Boolean(this.current) || this.queue.length > 0;
    }

    next() {
      const line = this.queue.shift();
      if (!line) {
        this.current = null;
        this.element.classList.remove('show');
        const done = this.onDone;
        this.onDone = null;
        if (done) done();
        return;
      }
      const text = String(line.text).trim();
      const seconds = line.seconds || Math.min(MAX_SECONDS, BASE_SECONDS + text.length * SECONDS_PER_CHARACTER);
      this.current = { ...line, text, seconds, delay: line.delay || 0, age: 0 };
      this.textElement.textContent = text;
      this.element.className = `speech-bubble${line.style ? ` ${line.style}` : ''}`;
      this.element.classList.remove('show');
    }

    stop() {
      this.queue = [];
      this.current = null;
      this.onDone = null;
      this.element.classList.remove('show');
    }

    /** Keep the bubble over its speaker, and move on to the next line in time. */
    update(deltaSeconds) {
      const line = this.current;
      if (!line) return;
      line.age += deltaSeconds;
      if (line.age < line.delay) return;
      if (!this.element.classList.contains('show')) {
        void this.element.offsetWidth; // restart the pop animation
        this.element.classList.add('show');
      }
      this.place(line.anchor());
      if (line.age < line.delay + line.seconds) return;
      this.element.classList.remove('show');
      this.next();
      // A short pause between two lines
      if (this.current) this.current.delay += GAP_SECONDS;
    }

    /** Put the bubble's tail at this point of the level (in world units). */
    place(point) {
      if (!point) return;
      const rect = this.canvas.getBoundingClientRect();
      const camera = this.camera;
      const width = camera.right - camera.left;
      const height = camera.top - camera.bottom;
      if (!width || !height || !rect.width) return;
      const screenX = rect.left + ((point.x - (camera.position.x + camera.left)) / width) * rect.width;
      const screenY = rect.top + (((camera.position.y + camera.top) - point.y) / height) * rect.height;
      // Kept on the screen, however close to its edge the speaker is
      const half = this.element.offsetWidth / 2;
      const margin = 6;
      const x = Math.min(window.innerWidth - half - margin, Math.max(half + margin, screenX));
      this.element.style.left = `${x}px`;
      this.element.style.top = `${Math.max(this.element.offsetHeight + margin, screenY)}px`;
      this.element.style.setProperty('--tail', `${Math.max(-half + 12, Math.min(half - 12, screenX - x))}px`);
    }

    dispose() {
      this.stop();
      this.element.remove();
    }
  }

  /** How long a line stays up (seconds), gap included. */
  SpeechBubbles.secondsFor = text => Math.min(MAX_SECONDS, BASE_SECONDS + String(text || '').trim().length * SECONDS_PER_CHARACTER) + GAP_SECONDS;
  Forest.SpeechBubbles = SpeechBubbles;
})(window.Forest);

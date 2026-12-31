/**
 * Tiny Web Audio synthesizer: one-shot tones and filtered noise bursts.
 * Nearly all game sounds are generated procedurally from these two building blocks; the sword's are
 * short recordings (Forest.SwordClips), played with playClip.
 */
(function (Forest) {
  /** Anything quieter than this at the start of a recording is silence. */
  const CLIP_SILENCE = 0.01;
  /** Clips evened out (see loadClip) start at this share of their peak, and their loudest moment is made this loud. */
  const EVEN_START = 0.06;
  const EVEN_LOUDNESS = 0.25;
  const EVEN_MAX_GAIN = 5;
  const LOUDNESS_SECONDS = 0.05;

  /** How much to turn a clip up or down, so its loudest moment is as loud as the others'. */
  function eveningGain(samples, sampleRate, peak) {
    const span = Math.floor(sampleRate * LOUDNESS_SECONDS);
    let loudest = 0;
    for (let from = 0; from < samples.length; from += span) {
      let power = 0;
      const to = Math.min(samples.length, from + span);
      for (let i = from; i < to; i++) power += samples[i] * samples[i];
      loudest = Math.max(loudest, Math.sqrt(power / span));
    }
    return loudest ? Math.min(EVEN_MAX_GAIN, EVEN_LOUDNESS / loudest, 1 / peak) : 1;
  }

  class Synth {
    constructor() {
      /** @type {AudioContext|null} created lazily: browsers only allow audio after a user gesture */
      this.context = null;
      this.muted = false;
      /** The player's sound volume (0 to 1): every sound effect goes through `output` at this level. */
      this.volume = 1;
      /** @type {GainNode|null} */
      this.output = null;
      /** True while the app is in the background (or the tab hidden): all audio stays frozen. */
      this.backgrounded = false;
      /**
       * Menu sounds (e.g. a dome tapped on the map) play on their own little AudioContext, which
       * stays awake while the game's sounds are frozen behind the pause menu.
       * @type {AudioContext|null}
       */
      this.uiContext = null;
      /** @type {GainNode|null} */
      this.uiOutput = null;
    }

    /** The menu sounds' context (created on first use), or null while the app is in the background. */
    resumeUi() {
      if (Forest.Music && Forest.Music.isInBackground) return null;
      if (!this.uiContext) {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        this.uiContext = new AudioContextClass();
        this.uiOutput = this.uiContext.createGain();
        this.uiOutput.gain.value = this.volume;
        this.uiOutput.connect(this.uiContext.destination);
      }
      if (this.uiContext.state === 'suspended') this.uiContext.resume();
      return this.uiContext;
    }

    /** Create the AudioContext on first use and wake it up if the browser suspended it. */
    resume() {
      if (!this.context) {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        this.context = new AudioContextClass();
        this.output = this.context.createGain();
        this.output.gain.value = this.volume;
        this.output.connect(this.context.destination);
        // (A new context may start by itself)
        if (this.backgrounded) this.context.suspend();
      }
      // Never wake up behind the player's back while the app is in the background
      if (this.context.state === 'suspended' && !this.backgrounded) {
        this.context.resume();
      }
      return this.context;
    }

    /** Set the sound volume (0 to 1) for every sound effect (and the hero's voice, which reads it). */
    setVolume(volume) {
      this.volume = Math.max(0, Math.min(1, volume));
      if (this.output) this.output.gain.setTargetAtTime(this.volume, this.context.currentTime, 0.02);
      if (this.uiOutput) this.uiOutput.gain.setTargetAtTime(this.volume, this.uiContext.currentTime, 0.02);
    }

    /** Freeze (true) or unfreeze (false) every sound, e.g. when the app goes to the background. */
    setBackgrounded(backgrounded) {
      this.backgrounded = backgrounded;
      if (!this.context) return;
      if (backgrounded) this.context.suspend();
      else this.context.resume();
    }

    /**
     * Play a single oscillator note with a pitch sweep and a fade-out.
     * @param {object} tone
     * @param {OscillatorType} tone.wave 'square' | 'triangle' | 'sawtooth' | 'sine'
     * @param {number} tone.frequency starting pitch in Hz
     * @param {number} [tone.endFrequency] pitch to sweep to (omit for a steady note)
     * @param {number} tone.duration seconds until the note stops
     * @param {number} [tone.sweepDuration] seconds the pitch sweep takes (defaults to duration)
     * @param {number} tone.volume starting gain
     * @param {number} [tone.endVolume] gain reached at the end of the fade
     * @param {number} [tone.delay] seconds from now before the note starts
     * @param {boolean} [tone.ui] a menu sound: plays even while the game's sounds are frozen (paused)
     */
    playTone({ wave, frequency, endFrequency, duration, sweepDuration = duration, volume, endVolume = 0.01, delay = 0, ui = false }) {
      if (this.muted) return;
      const ctx = ui ? this.resumeUi() : this.resume();
      if (!ctx) return;
      const output = ui ? this.uiOutput : this.output;
      const start = ctx.currentTime + delay;

      const oscillator = ctx.createOscillator();
      oscillator.type = wave;
      oscillator.frequency.setValueAtTime(frequency, start);
      if (endFrequency !== undefined) {
        oscillator.frequency.exponentialRampToValueAtTime(endFrequency, start + sweepDuration);
      }

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(volume, start);
      gain.gain.exponentialRampToValueAtTime(endVolume, start + duration);

      oscillator.connect(gain);
      gain.connect(output);
      oscillator.start(start);
      oscillator.stop(start + duration);
    }

    /**
     * Play a burst of white noise through a filter.
     * @param {object} noise
     * @param {number} noise.duration seconds of noise
     * @param {BiquadFilterType} noise.filterType 'lowpass' | 'highpass' | 'bandpass'
     * @param {number} noise.filterFrequency starting cutoff in Hz
     * @param {number} [noise.endFilterFrequency] cutoff to sweep to (omit for a fixed filter)
     * @param {number} [noise.sweepDuration] seconds the cutoff sweep takes (defaults to duration)
     * @param {number} [noise.resonance] filter Q
     * @param {number} noise.volume starting gain
     * @param {number} [noise.endVolume] gain reached at the end of the fade
     */
    playNoise({ duration, filterType, filterFrequency, endFilterFrequency, sweepDuration = duration, resonance, volume, endVolume = 0.001 }) {
      if (this.muted) return;
      const ctx = this.resume();
      const start = ctx.currentTime;

      const source = ctx.createBufferSource();
      source.buffer = this.createNoiseBuffer(duration);

      const filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.setValueAtTime(filterFrequency, start);
      if (endFilterFrequency !== undefined) {
        filter.frequency.exponentialRampToValueAtTime(endFilterFrequency, start + sweepDuration);
      }
      if (resonance !== undefined) {
        filter.Q.value = resonance;
      }

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(volume, start);
      gain.gain.exponentialRampToValueAtTime(endVolume, start + duration);

      source.connect(filter);
      filter.connect(gain);
      gain.connect(this.output);
      source.start(start);
    }

    /**
     * Decode a short recording ahead of time (no need to wait for a tap).
     * @param {string} base64 the sound file
     * @param {object} [options]
     * @param {boolean} [options.evenOut] for clips straight from the generator: starts right at the sound, and made as loud as the others
     * @returns {{buffer: AudioBuffer|null, start: number, gain: number}} filled in once it's decoded
     */
    loadClip(base64, { evenOut = false } = {}) {
      const clip = { buffer: null, start: 0, gain: 1 };
      try {
        const bytes = Uint8Array.from(atob(base64), character => character.charCodeAt(0));
        const OfflineContextClass = window.OfflineAudioContext || window.webkitOfflineAudioContext;
        new OfflineContextClass(1, 1, 44100).decodeAudioData(bytes.buffer, buffer => {
          // Skip the silence the mp3 format puts in front: a blow must be heard at once
          const samples = buffer.getChannelData(0);
          const peak = evenOut ? samples.reduce((most, sample) => Math.max(most, Math.abs(sample)), 0) : 0;
          const silence = evenOut ? peak * EVEN_START : CLIP_SILENCE;
          const first = samples.findIndex(sample => Math.abs(sample) > silence);
          if (evenOut) clip.gain = eveningGain(samples, buffer.sampleRate, peak);
          clip.start = Math.max(0, first / buffer.sampleRate - 0.002);
          clip.buffer = buffer;
        }, () => {});
      } catch (error) {
        // Can't be decoded here: playClip says so, and the caller makes the sound itself
      }
      return clip;
    }

    /**
     * Play a recording from loadClip.
     * @param {object} clip
     * @param {object} [options]
     * @param {number} [options.volume]
     * @param {number} [options.rate] speed and pitch (1: as recorded)
     * @returns {boolean} false when it isn't ready
     */
    playClip(clip, { volume = 1, rate = 1 } = {}) {
      if (!clip || !clip.buffer) return false;
      if (this.muted) return true;
      const ctx = this.resume();
      const source = ctx.createBufferSource();
      source.buffer = clip.buffer;
      source.playbackRate.value = rate;
      const gain = ctx.createGain();
      gain.gain.value = volume * clip.gain;
      source.connect(gain);
      gain.connect(this.output);
      source.start(ctx.currentTime, clip.start);
      return true;
    }

    createNoiseBuffer(seconds) {
      const ctx = this.context;
      const sampleCount = Math.floor(ctx.sampleRate * seconds);
      const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
      const samples = buffer.getChannelData(0);
      for (let i = 0; i < sampleCount; i++) {
        samples[i] = Math.random() * 2 - 1;
      }
      return buffer;
    }
  }

  Forest.Synth = new Synth();
})(window.Forest);

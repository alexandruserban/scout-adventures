/**
 * Background music for the interludes (see Forest.Cutscene), made on the spot with Web Audio:
 *  - 'faction' (FAT-V): dramatic but subtle: a low, slowly breathing drone, faint minor chords
 *    swelling in and out, a distant deep boom now and then and a thin high shimmer.
 *  - 'table' (the lab): machine chimes: an electrical hum, metallic bell chimes ticking out a
 *    mechanical pattern through an echo, little computer blips and the odd servo whir.
 *  - 'meadow' (the final scene): warm major chords, a slow music-box tune and birds singing.
 *  - 'void' (the view pulls back, THE END ?): the meadow's music box gone minor and mysterious, over
 *    swelling strings and a slow heartbeat. High enough to be heard on a phone's speaker.
 * The scene's sound effects (the scan's charge, the straps snapping...) play here too.
 *
 * It has its own AudioContext: the game's (Forest.Synth) is frozen while a story page or interlude
 * is up. It follows the game's mute and music volume, and goes quiet while the app is in the
 * background.
 */
(function (Forest) {
  /** How loud the music is at full music volume. */
  const MUSIC_LEVEL = 0.55;
  /** How loud the effects are at full sound volume. */
  const EFFECTS_LEVEL = 0.6;
  /** Seconds of notes scheduled ahead, and how often the scheduler looks. */
  const LOOKAHEAD_SECONDS = 0.6;
  const TICK_MS = 120;
  const FADE_IN_SECONDS = 2.5;
  const FADE_OUT_SECONDS = 0.9;

  const noteHz = semitonesFromA4 => 440 * Math.pow(2, semitonesFromA4 / 12);

  let context = null;
  let musicBus = null;
  let effectsBus = null;
  let timer = null;
  let setting = null;
  /** When the next musical event of each kind is due (context seconds). */
  let due = {};
  let step = 0;
  /** While a line is spoken the music plays softer, so the voice is heard over it. */
  const SPEECH_DUCK = 0.4;
  let isDucked = false;
  /** Sources that hold for the whole scene (drone, hum), stopped on the way out. */
  let held = [];

  function musicVolume() {
    const music = Forest.Music;
    return MUSIC_LEVEL * (music ? music.volume : 1) * (isDucked ? SPEECH_DUCK : 1);
  }

  function effectsVolume() {
    const synth = Forest.Synth;
    return EFFECTS_LEVEL * (synth ? synth.volume : 1);
  }

  function isMuted() {
    return Boolean(Forest.Synth && Forest.Synth.muted);
  }

  /** A context of our own (made on first use, during the tap that starts the scene). */
  function ensureContext() {
    if (!context) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return null;
      context = new AudioContextClass();
    }
    if (context.state === 'suspended') context.resume();
    return context;
  }

  /** A feedback echo, for the lab's chimes. */
  function makeEcho(destination, seconds, feedback, wet) {
    const input = context.createGain();
    const delay = context.createDelay(2);
    delay.delayTime.value = seconds;
    const loop = context.createGain();
    loop.gain.value = feedback;
    const tone = context.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = 2600;
    const out = context.createGain();
    out.gain.value = wet;
    input.connect(destination);
    input.connect(delay);
    delay.connect(tone);
    tone.connect(loop);
    loop.connect(delay);
    tone.connect(out);
    out.connect(destination);
    return input;
  }

  /** One enveloped oscillator note into `destination`. */
  function note({ wave = 'sine', frequency, endFrequency, at, attack = 0.01, hold = 0, release = 0.5, volume, destination, filter }) {
    const oscillator = context.createOscillator();
    oscillator.type = wave;
    oscillator.frequency.setValueAtTime(frequency, at);
    if (endFrequency) oscillator.frequency.exponentialRampToValueAtTime(endFrequency, at + attack + hold + release);
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(volume, at + attack);
    gain.gain.setValueAtTime(volume, at + attack + hold);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + attack + hold + release);
    let last = oscillator;
    if (filter) {
      const node = context.createBiquadFilter();
      node.type = filter.type || 'lowpass';
      node.frequency.value = filter.frequency;
      if (filter.q) node.Q.value = filter.q;
      oscillator.connect(node);
      last = node;
    }
    last.connect(gain);
    gain.connect(destination);
    oscillator.start(at);
    oscillator.stop(at + attack + hold + release + 0.05);
  }

  function noiseBuffer(seconds) {
    const length = Math.max(1, Math.floor(context.sampleRate * seconds));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) samples[i] = Math.random() * 2 - 1;
    return buffer;
  }

  /** A burst of filtered noise into `destination`. */
  function noise({ at, duration, type = 'bandpass', frequency, endFrequency, q = 1, volume, destination }) {
    const source = context.createBufferSource();
    source.buffer = noiseBuffer(duration);
    const filter = context.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(frequency, at);
    if (endFrequency) filter.frequency.exponentialRampToValueAtTime(endFrequency, at + duration);
    filter.Q.value = q;
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(destination);
    source.start(at);
  }

  /** A sound that holds for the whole scene, its volume breathing slowly. */
  function holdTone({ wave, frequency, volume, filterFrequency, breathe = 0, breatheRate = 0.1, detune = 0 }) {
    const oscillator = context.createOscillator();
    oscillator.type = wave;
    oscillator.frequency.value = frequency;
    oscillator.detune.value = detune;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFrequency;
    const gain = context.createGain();
    gain.gain.value = volume;
    oscillator.connect(filter);
    filter.connect(gain);
    gain.connect(musicBus);
    oscillator.start();
    held.push(oscillator);
    if (breathe) {
      const lfo = context.createOscillator();
      lfo.frequency.value = breatheRate;
      const depth = context.createGain();
      depth.gain.value = breathe;
      lfo.connect(depth);
      depth.connect(gain.gain);
      lfo.start();
      held.push(lfo);
      // The filter opens and closes with it, slower still
      const sweep = context.createOscillator();
      sweep.frequency.value = breatheRate * 0.6;
      const sweepDepth = context.createGain();
      sweepDepth.gain.value = filterFrequency * 0.45;
      sweep.connect(sweepDepth);
      sweepDepth.connect(filter.frequency);
      sweep.start();
      held.push(sweep);
    }
  }

  // ==========================================
  // FAT-V: dramatic, subtle
  // ==========================================
  /** A minor progression, as semitones from A4: Am, F, Dm, E (the E's G# keeps it uneasy). */
  const FACTION_CHORDS = [[-24, -12, -9, -5], [-28, -16, -12, -9], [-31, -19, -16, -12], [-29, -17, -13, -10]];
  const FACTION_CHORD_SECONDS = 7;

  function startFaction() {
    holdTone({ wave: 'sawtooth', frequency: noteHz(-36), volume: 0.05, filterFrequency: 220, breathe: 0.03, breatheRate: 0.08 });
    holdTone({ wave: 'sawtooth', frequency: noteHz(-36), detune: 9, volume: 0.04, filterFrequency: 200, breathe: 0.025, breatheRate: 0.11 });
    holdTone({ wave: 'sine', frequency: noteHz(-48), volume: 0.08, filterFrequency: 400 });
    const now = context.currentTime;
    due = { chord: now + 0.5, boom: now + 4, shimmer: now + 9 };
  }

  function scheduleFaction(until) {
    while (due.chord < until) {
      const chord = FACTION_CHORDS[step % FACTION_CHORDS.length];
      chord.forEach((semitones, index) => note({
        wave: index === 0 ? 'sine' : 'triangle',
        frequency: noteHz(semitones),
        at: due.chord + index * 0.08,
        attack: 2.4,
        hold: FACTION_CHORD_SECONDS - 4.4,
        release: 3.2,
        volume: index === 0 ? 0.05 : 0.022,
        destination: musicBus,
        filter: { frequency: 900 }
      }));
      step++;
      due.chord += FACTION_CHORD_SECONDS;
    }
    while (due.boom < until) {
      // A distant deep boom, like something huge shifting in the dark
      note({ wave: 'sine', frequency: 62, endFrequency: 34, at: due.boom, attack: 0.02, release: 3.5, volume: 0.22, destination: musicBus });
      noise({ at: due.boom, duration: 2.2, type: 'lowpass', frequency: 180, endFrequency: 60, volume: 0.07, destination: musicBus });
      due.boom += 11 + Math.random() * 6;
    }
    while (due.shimmer < until) {
      // A thin high shimmer: two close notes beating against each other
      const base = noteHz(19 + [0, 3, 7][Math.floor(Math.random() * 3)]);
      [0, 1.004].forEach((ratio, index) => note({
        wave: 'sine', frequency: base * (ratio || 1), at: due.shimmer + index * 0.02, attack: 1.6, hold: 0.8, release: 2.6, volume: 0.009, destination: musicBus
      }));
      due.shimmer += 8 + Math.random() * 7;
    }
  }

  // ==========================================
  // The lab: machine chimes
  // ==========================================
  /** The chimes' notes (semitones from A4): a cold, mechanical whole-tone-ish set. */
  const LAB_NOTES = [3, 7, 10, 14, 15, 19, 22];
  /** Which of the 16 steps of a bar chime, and which note each plays (an index into LAB_NOTES). */
  const LAB_PATTERN = [0, null, 3, null, 1, null, null, 4, 2, null, 5, null, 1, null, 6, null];
  const LAB_STEP_SECONDS = 0.24;

  function startLab() {
    // The electrical hum: mains-low with a buzzy edge
    holdTone({ wave: 'sine', frequency: 55, volume: 0.06, filterFrequency: 300, breathe: 0.01, breatheRate: 0.3 });
    holdTone({ wave: 'square', frequency: 110, volume: 0.012, filterFrequency: 380 });
    const now = context.currentTime;
    due = { step: now + 0.4, blip: now + 1.3, whir: now + 3.5 };
    musicBus.chimes = makeEcho(musicBus, LAB_STEP_SECONDS * 3, 0.38, 0.5);
  }

  /** A metallic bell: a sine plus an inharmonic partial, bright attack, ringing decay. */
  function chime(frequency, at, volume) {
    const destination = musicBus.chimes || musicBus;
    note({ wave: 'sine', frequency, at, attack: 0.004, release: 1.6, volume, destination });
    note({ wave: 'sine', frequency: frequency * 2.76, at, attack: 0.002, release: 0.5, volume: volume * 0.35, destination });
    note({ wave: 'triangle', frequency: frequency * 5.4, at, attack: 0.001, release: 0.12, volume: volume * 0.2, destination });
  }

  function scheduleLab(until) {
    while (due.step < until) {
      const bar = Math.floor(step / LAB_PATTERN.length);
      const index = LAB_PATTERN[step % LAB_PATTERN.length];
      if (index !== null) {
        // Every other bar the pattern shifts a little, like a machine stepping through its program
        const shifted = LAB_NOTES[(index + (bar % 4 === 3 ? 2 : bar % 2)) % LAB_NOTES.length];
        chime(noteHz(shifted), due.step, step % 4 === 0 ? 0.05 : 0.032);
      }
      // A soft relay tick on the beat
      if (step % 4 === 0) noise({ at: due.step, duration: 0.03, type: 'highpass', frequency: 4200, volume: 0.03, destination: musicBus });
      step++;
      due.step += LAB_STEP_SECONDS;
    }
    while (due.blip < until) {
      // Little computer blips, high and quick
      const count = 2 + Math.floor(Math.random() * 3);
      for (let n = 0; n < count; n++) {
        note({ wave: 'square', frequency: noteHz(27 + Math.floor(Math.random() * 8)), at: due.blip + n * 0.07, attack: 0.002, release: 0.05, volume: 0.012, destination: musicBus, filter: { frequency: 3500 } });
      }
      due.blip += 2.2 + Math.random() * 3;
    }
    while (due.whir < until) {
      // A servo whirring somewhere: a filtered buzz sliding up and back down
      const at = due.whir;
      note({ wave: 'sawtooth', frequency: 140, endFrequency: 320, at, attack: 0.15, hold: 0.35, release: 0.5, volume: 0.018, destination: musicBus, filter: { type: 'bandpass', frequency: 900, q: 3 } });
      due.whir += 6 + Math.random() * 6;
    }
  }

  // ==========================================
  // The final scene: a warm, open meadow
  // ==========================================
  /** C, G, Am, F as semitones from A4. */
  const MEADOW_CHORDS = [[-21, -14, -9, -5], [-26, -14, -10, -7], [-24, -17, -12, -9], [-28, -16, -12, -9]];
  /** The tune over each chord, one note a beat (null: a rest). */
  const MEADOW_TUNE = [
    [7, null, 10, null, 3, null, 7, null], [5, null, 2, null, -2, null, 2, null],
    [3, null, 7, null, 12, null, 10, null], [8, null, 7, 5, 3, null, null, null]
  ];
  const MEADOW_BEAT_SECONDS = 0.62;

  function startMeadow() {
    const now = context.currentTime;
    due = { chord: now + 0.6, bird: now + 2 };
    musicBus.chimes = makeEcho(musicBus, MEADOW_BEAT_SECONDS * 1.5, 0.3, 0.35);
  }

  function scheduleMeadow(until) {
    while (due.chord < until) {
      const seconds = MEADOW_BEAT_SECONDS * 8;
      MEADOW_CHORDS[step % 4].forEach((semitones, index) => note({
        wave: index === 0 ? 'sine' : 'triangle', frequency: noteHz(semitones), at: due.chord + index * 0.06,
        attack: 1.1, hold: seconds - 2, release: 2.2, volume: index === 0 ? 0.06 : 0.026, destination: musicBus, filter: { frequency: 1300 }
      }));
      // The tune comes in after a round of the chords alone
      if (step >= 4) MEADOW_TUNE[step % 4].forEach((semitones, beat) => {
        if (semitones === null) return;
        const at = due.chord + beat * MEADOW_BEAT_SECONDS;
        note({ wave: 'sine', frequency: noteHz(semitones), at, attack: 0.008, release: 1.5, volume: 0.05, destination: musicBus.chimes });
        note({ wave: 'sine', frequency: noteHz(semitones + 12), at, attack: 0.004, release: 0.6, volume: 0.014, destination: musicBus.chimes });
      });
      step++;
      due.chord += seconds;
    }
    while (due.bird < until) {
      // A bird somewhere in the forest: a few quick whistles
      const base = 2300 + Math.random() * 1300;
      const count = 2 + Math.floor(Math.random() * 4);
      for (let n = 0; n < count; n++) {
        note({ wave: 'sine', frequency: base * (n % 2 ? 1.2 : 1), endFrequency: base * (n % 2 ? 0.95 : 1.3), at: due.bird + n * 0.13, attack: 0.01, release: 0.09, volume: 0.012, destination: musicBus });
      }
      due.bird += 2 + Math.random() * 4;
    }
  }

  // ==========================================
  // THE END ? : the meadow's music box, seen from the Void
  // ==========================================
  /** Am, F, Dm, E as semitones from A4. */
  const VOID_CHORDS = [[-24, -12, -9, -5], [-28, -16, -12, -9], [-19, -12, -7, -4], [-17, -10, -5, -1]];
  const VOID_TUNE = [
    [7, null, 12, null, 3, null, 7, null], [8, null, 7, null, 3, null, 0, null],
    [5, null, 8, null, 12, null, 8, null], [11, null, 7, null, 2, null, -1, null]
  ];

  function startVoid() {
    due = { chord: context.currentTime + 0.3 };
    musicBus.chimes = makeEcho(musicBus, MEADOW_BEAT_SECONDS * 1.5, 0.45, 0.5);
  }

  function scheduleVoid(until) {
    while (due.chord < until) {
      const at = due.chord;
      const seconds = MEADOW_BEAT_SECONDS * 8;
      VOID_CHORDS[step % 4].forEach((semitones, index) => {
        const chordNote = { wave: 'sawtooth', at, attack: 1.2, hold: seconds - 2.2, release: 2, destination: musicBus, filter: { frequency: 1100 } };
        note({ ...chordNote, frequency: noteHz(semitones), volume: index === 0 ? 0.05 : 0.022 });
        // A second, slightly detuned string beside it
        note({ ...chordNote, frequency: noteHz(semitones) * 1.005, volume: index === 0 ? 0.03 : 0.016 });
      });
      VOID_TUNE[step % 4].forEach((semitones, beat) => {
        const beatAt = at + beat * MEADOW_BEAT_SECONDS;
        // The heartbeat: two soft thuds a bar
        if (beat === 0 || beat === 4) note({ wave: 'sine', frequency: 120, endFrequency: 48, at: beatAt, attack: 0.008, release: 0.5, volume: 0.16, destination: musicBus });
        if (semitones === null) return;
        note({ wave: 'sine', frequency: noteHz(semitones), at: beatAt, attack: 0.008, release: 1.9, volume: 0.07, destination: musicBus.chimes });
        note({ wave: 'sine', frequency: noteHz(semitones + 12), at: beatAt, attack: 0.004, release: 0.8, volume: 0.022, destination: musicBus.chimes });
      });
      step++;
      due.chord += seconds;
    }
  }

  // ==========================================
  // Running it
  // ==========================================
  function tick() {
    if (!context || !setting) return;
    // Quiet while the app is in the background
    const away = (Forest.Music && Forest.Music.isInBackground) || document.hidden;
    if (away) {
      if (context.state === 'running') context.suspend();
      return;
    }
    if (context.state === 'suspended') context.resume();
    // Follow the game's mute and volumes
    const target = isMuted() ? 0 : musicVolume();
    if (Math.abs(musicBus.gain.value - target) > 0.01 && !musicBus.fading) musicBus.gain.setTargetAtTime(target, context.currentTime, 0.2);
    effectsBus.gain.value = isMuted() ? 0 : effectsVolume();
    const until = context.currentTime + LOOKAHEAD_SECONDS;
    if (setting === 'table') scheduleLab(until);
    else if (setting === 'meadow') scheduleMeadow(until);
    else if (setting === 'void') scheduleVoid(until);
    else scheduleFaction(until);
  }

  /** Start the music for an interlude in this setting ('faction', 'table', 'meadow' or 'void'). */
  function start(which) {
    stop(true);
    if (!ensureContext()) return;
    setting = ['table', 'meadow', 'void'].includes(which) ? which : 'faction';
    step = 0;
    held = [];
    musicBus = context.createGain();
    musicBus.gain.setValueAtTime(0.0001, context.currentTime);
    musicBus.gain.exponentialRampToValueAtTime(Math.max(0.0001, isMuted() ? 0.0001 : musicVolume()), context.currentTime + FADE_IN_SECONDS);
    musicBus.fading = true;
    setTimeout(() => {
      if (musicBus) musicBus.fading = false;
    }, FADE_IN_SECONDS * 1000);
    musicBus.connect(context.destination);
    effectsBus = context.createGain();
    effectsBus.gain.value = isMuted() ? 0 : effectsVolume();
    effectsBus.connect(context.destination);
    if (setting === 'table') startLab();
    else if (setting === 'meadow') startMeadow();
    else if (setting === 'void') startVoid();
    else startFaction();
    tick();
    timer = setInterval(tick, TICK_MS);
  }

  /** Fade the music out (at once with `now`). */
  function stop(now = false) {
    if (timer) clearInterval(timer);
    timer = null;
    setting = null;
    if (!context || !musicBus) return;
    const bus = musicBus;
    const sources = held;
    musicBus = null;
    held = [];
    const end = context.currentTime + (now ? 0.05 : FADE_OUT_SECONDS);
    bus.gain.cancelScheduledValues(context.currentTime);
    bus.gain.setValueAtTime(Math.max(0.0001, bus.gain.value), context.currentTime);
    bus.gain.exponentialRampToValueAtTime(0.0001, end);
    sources.forEach(source => {
      try {
        source.stop(end + 0.05);
      } catch (error) {
        // Already stopped
      }
    });
    setTimeout(() => bus.disconnect(), (end - context.currentTime + 0.2) * 1000);
  }

  /** The scene's sound effects: 'charge' (the scan), 'whoosh' (the flash), 'thump' (straining), 'snap' (straps), 'jump', 'apple' (it lands in the grass), 'bite', 'reveal' (the glass comes into view), 'portal' (a red portal tears open), 'question' (THE END... ?). */
  function effect(name) {
    if (!context || !effectsBus || isMuted()) return;
    const at = context.currentTime + 0.01;
    const out = effectsBus;
    if (name === 'charge') {
      note({ wave: 'sawtooth', frequency: 110, endFrequency: 880, at, attack: 0.05, hold: 0.9, release: 0.6, volume: 0.06, destination: out, filter: { frequency: 1800 } });
    } else if (name === 'whoosh') {
      noise({ at, duration: 0.9, type: 'bandpass', frequency: 400, endFrequency: 3200, q: 0.8, volume: 0.25, destination: out });
    } else if (name === 'thump') {
      note({ wave: 'sine', frequency: 90, endFrequency: 45, at, attack: 0.005, release: 0.3, volume: 0.3, destination: out });
      note({ wave: 'sine', frequency: 90, endFrequency: 45, at: at + 0.55, attack: 0.005, release: 0.3, volume: 0.3, destination: out });
      note({ wave: 'sine', frequency: 90, endFrequency: 45, at: at + 1.1, attack: 0.005, release: 0.3, volume: 0.35, destination: out });
    } else if (name === 'snap') {
      noise({ at, duration: 0.25, type: 'highpass', frequency: 1500, volume: 0.35, destination: out });
      noise({ at: at + 0.05, duration: 0.2, type: 'bandpass', frequency: 900, q: 2, volume: 0.25, destination: out });
      note({ wave: 'square', frequency: 220, endFrequency: 60, at, attack: 0.002, release: 0.15, volume: 0.08, destination: out, filter: { frequency: 1200 } });
    } else if (name === 'jump') {
      note({ wave: 'square', frequency: 300, endFrequency: 620, at, attack: 0.005, release: 0.14, volume: 0.05, destination: out, filter: { frequency: 2400 } });
    } else if (name === 'apple') {
      note({ wave: 'sine', frequency: 170, endFrequency: 70, at, attack: 0.004, release: 0.16, volume: 0.3, destination: out });
      noise({ at, duration: 0.18, type: 'highpass', frequency: 2500, volume: 0.05, destination: out });
    } else if (name === 'reveal') {
      note({ wave: 'sine', frequency: 74, endFrequency: 36, at, attack: 0.05, release: 4, volume: 0.3, destination: out });
      [15, 22, 27].forEach((semitones, index) => note({ wave: 'sine', frequency: noteHz(semitones), at: at + 0.5 + index * 0.35, attack: 0.01, release: 2.6, volume: 0.05, destination: out }));
    } else if (name === 'portal') {
      note({ wave: 'sawtooth', frequency: 48, endFrequency: 130, at, attack: 0.5, hold: 0.3, release: 2.4, volume: 0.16, destination: out, filter: { frequency: 700 } });
      noise({ at, duration: 1.6, type: 'bandpass', frequency: 200, endFrequency: 1700, q: 0.8, volume: 0.22, destination: out });
      note({ wave: 'sine', frequency: 80, endFrequency: 32, at: at + 0.75, attack: 0.01, release: 2.8, volume: 0.35, destination: out });
    } else if (name === 'question') {
      [-9, -3].forEach((semitones, index) => note({ wave: 'triangle', frequency: noteHz(semitones), at: at + index * 0.3, attack: 0.02, hold: 0.2, release: 2.2, volume: 0.1, destination: out }));
    } else if (name === 'bite') {
      noise({ at, duration: 0.09, type: 'bandpass', frequency: 1900, q: 0.9, volume: 0.4, destination: out });
      noise({ at: at + 0.07, duration: 0.14, type: 'bandpass', frequency: 1100, q: 1.2, volume: 0.25, destination: out });
    }
  }

  /** Play the music softer while somebody speaks (`on`), or at its own level again. */
  function duck(on) {
    isDucked = Boolean(on);
  }

  Forest.InterludeMusic = { start, stop, effect, duck };
})(window.Forest);

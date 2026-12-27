/**
 * The natives' voices: a lively babble with no words in it, made up on the spot for whatever they
 * say. It follows the text's rhythm (a syllable for a syllable, a breath at a comma, a lift at a
 * question mark), but its sounds are picked at random, so nobody can make out a word.
 *
 *   Forest.NativeVoice.speak('Welcome, traveller!', native);   // cuts off whoever was talking
 *   Forest.NativeVoice.stop();
 *
 * A voice is a buzz (the vocal cords) through three filters (the mouth's shape, gliding from vowel
 * to vowel), with little bursts of noise for consonants. Every people sounds like its body, and
 * everyone in it has a pitch of their own.
 */
(function (Forest) {
  const VOLUME = 0.5;
  /** A long saying trails off at the first breath after this long, or at the latest a little later. */
  const LONG_SECONDS = 4;
  const MAX_SECONDS = 5.5;
  const SYLLABLE_SECONDS = 0.15;
  const COMMA_SECONDS = 0.14;
  const STOP_SECONDS = 0.26;
  /** The mouth's three resonances (Hz) for each vowel, and how strong each is. */
  const VOWELS = [[780, 1250, 2600], [520, 1850, 2550], [320, 2250, 3000], [480, 880, 2500], [340, 760, 2400], [500, 1450, 2500]];
  const FORMANT_GAINS = [1, 0.6, 0.25];
  const FORMANT_WIDTHS = [6, 9, 11];

  /**
   * How a body sounds, by its head (see SPECIES in natives.js): pitch and speed as multiples of a
   * person's, size (a small mouth above 1, a big one below), lilt (how much the pitch wanders),
   * wobble (a burble, 0 to 1) and wave (a machine buzzes square).
   */
  const PERSON = { pitch: 1, size: 1, speed: 1, lilt: 1, wobble: 0, wave: 'sawtooth' };
  const BODIES = {
    bird: { pitch: 1.75, size: 1.3, speed: 1.25, lilt: 1.7 },
    bat: { pitch: 1.5, size: 1.22, speed: 1.15, lilt: 1.2 },
    lizard: { pitch: 0.85, size: 1.05, speed: 0.95, lilt: 0.7 },
    yeti: { pitch: 0.62, size: 0.8, speed: 0.82 },
    cyclops: { pitch: 1.15, size: 0.9, speed: 0.85, lilt: 1.3, wobble: 0.3 },
    insect: { pitch: 1.9, size: 1.35, speed: 1.3, wobble: 0.35 },
    fish: { pitch: 0.95, size: 0.92, speed: 0.95, wobble: 1 },
    robot: { pitch: 0.8, size: 1, speed: 0.95, lilt: 0.15, wave: 'square' },
    alienBig: { pitch: 1.4, size: 1.2, speed: 1.1, lilt: 1.5, wobble: 0.3 },
    grey: { pitch: 1.4, size: 1.25, speed: 1.05, lilt: 0.5, wobble: 0.4 },
    cat: { pitch: 1.45, size: 1.18, speed: 1, lilt: 1.8 },
    bear: { pitch: 0.65, size: 0.82, speed: 0.85 },
    frog: { pitch: 0.7, size: 0.95, speed: 0.95, wobble: 0.7 },
    octo: { pitch: 0.75, size: 0.88, speed: 0.95, wobble: 0.8 },
    blob: { pitch: 1.3, size: 1.1, speed: 1, lilt: 1.5, wobble: 0.9 }
  };

  function hash(text) {
    let value = 2166136261;
    for (const character of String(text)) value = Math.imul(value ^ character.codePointAt(0), 16777619);
    return value >>> 0;
  }

  /** The voice of a native ({name, look}): the same every time. */
  function voiceOf({ name = '', look = {} } = {}) {
    const body = look.body || {};
    const voice = { ...PERSON, ...BODIES[body.plan || body.head] };
    const own = hash(name);
    const isWoman = look.gender === 'female';
    voice.hertz = (isWoman ? 195 : 125) * voice.pitch * (0.86 + ((own % 100) / 100) * 0.28);
    voice.size *= (isWoman ? 1.14 : 1) * (0.95 + (((own >>> 8) % 100) / 100) * 0.1);
    return voice;
  }

  /** The syllables to babble for a text: [{ start, seconds, pitch, loud, vowel, onset }] (start from 0). */
  function syllablesOf(text, voice) {
    const list = [];
    let time = 0;
    const sentences = String(text).match(/[^.!?…]+[.!?…]*/g) || [];
    for (const sentence of sentences) {
      const isQuestion = /\?/.test(sentence);
      const isShout = /!/.test(sentence);
      const first = list.length;
      for (const word of sentence.trim().split(/[\s—–]+/)) {
        const count = Math.min(4, (word.match(/[aeiouy]+/gi) || []).length || (/\w/.test(word) ? 1 : 0));
        for (let i = 0; i < count; i++) {
          const seconds = (SYLLABLE_SECONDS * (0.75 + Math.random() * 0.5) * (i === count - 1 ? 1.15 : 1)) / voice.speed;
          list.push({
            start: time, seconds,
            pitch: 1 + (Math.random() - 0.5) * 0.24 * voice.lilt,
            loud: (i === 0 ? 1 : 0.8) * (isShout ? 1.2 : 1),
            vowel: Math.floor(Math.random() * VOWELS.length),
            onset: ['pop', 'pop', 'hiss', 'hum', 'hum', 'none'][Math.floor(Math.random() * 6)]
          });
          time += seconds;
        }
        time += 0.02;
        if (/[,;:]$/.test(word)) time += COMMA_SECONDS / voice.speed;
        if (time > MAX_SECONDS) break;
      }
      // The tune of the sentence: down towards a full stop, up at a question
      const tune = list.slice(first);
      tune.forEach((syllable, index) => {
        const along = tune.length > 1 ? index / (tune.length - 1) : 1;
        syllable.pitch *= (isShout ? 1.12 : 1) * (1.1 - 0.2 * along * (isQuestion ? 0.3 : 1));
        if (isQuestion && index >= tune.length - 2) syllable.pitch *= index === tune.length - 1 ? 1.35 : 1.12;
      });
      time += STOP_SECONDS / voice.speed;
      if (time > LONG_SECONDS) break;
    }
    return list;
  }

  /**
   * Put a babble together on an audio context, from `start` (its clock, seconds).
   * @returns {{gain: GainNode, sources: AudioScheduledSourceNode[], end: number}|null}
   */
  function build(context, output, text, native, start) {
    const voice = voiceOf(native);
    const syllables = syllablesOf(text, voice);
    if (!syllables.length) return null;
    const last = syllables[syllables.length - 1];
    const end = start + last.start + last.seconds + 0.1;
    const gain = context.createGain();
    gain.gain.value = VOLUME;
    gain.connect(output);
    // The vocal cords, opened and closed for every syllable
    const cords = context.createOscillator();
    cords.type = voice.wave;
    const breath = context.createGain();
    breath.gain.setValueAtTime(0, start);
    breath.connect(gain);
    const mouth = FORMANT_GAINS.map((level, index) => {
      const filter = context.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = FORMANT_WIDTHS[index];
      const strength = context.createGain();
      strength.gain.value = level;
      cords.connect(filter);
      filter.connect(strength);
      strength.connect(breath);
      return filter.frequency;
    });
    const sources = [cords];
    if (voice.wobble) {
      const wobble = context.createOscillator();
      const depth = context.createGain();
      wobble.frequency.value = 11;
      depth.gain.value = voice.wobble * 130; // cents
      wobble.connect(depth);
      depth.connect(cords.detune);
      sources.push(wobble);
    }
    // The consonants' noise
    const noise = context.createBufferSource();
    noise.buffer = Forest.Synth.createNoiseBuffer.call({ context }, 1);
    noise.loop = true;
    const hiss = context.createBiquadFilter();
    hiss.type = 'bandpass';
    hiss.Q.value = 1.2;
    const puff = context.createGain();
    puff.gain.setValueAtTime(0, start);
    noise.connect(hiss);
    hiss.connect(puff);
    puff.connect(gain);
    sources.push(noise);

    const shape = vowel => VOWELS[vowel].map(frequency => frequency * voice.size);
    cords.frequency.setValueAtTime(voice.hertz * syllables[0].pitch, start);
    mouth.forEach((frequency, index) => frequency.setValueAtTime(shape(syllables[0].vowel)[index], start));
    syllables.forEach(({ start: offset, seconds, pitch, loud, vowel, onset }) => {
      const from = start + offset;
      const lead = onset === 'none' ? 0 : Math.min(0.045, seconds * 0.3);
      cords.frequency.setTargetAtTime(voice.hertz * pitch, from, voice.lilt < 0.3 ? 0.002 : 0.025);
      mouth.forEach((frequency, index) => frequency.setTargetAtTime(shape(vowel)[index], from + lead * 0.5, 0.022));
      // A hum keeps the voice going through the consonant; the others stop it for a moment
      breath.gain.setTargetAtTime(onset === 'hum' ? loud * 0.3 : 0, from, 0.008);
      breath.gain.setTargetAtTime(loud, from + lead, 0.014);
      breath.gain.setTargetAtTime(loud * 0.12, from + seconds * 0.82, 0.018);
      if (onset === 'pop' || onset === 'hiss') {
        const isPop = onset === 'pop';
        hiss.frequency.setValueAtTime((isPop ? 1500 : 4200) * voice.size, from);
        puff.gain.setTargetAtTime(isPop ? 0.12 : 0.06, from + (isPop ? lead * 0.6 : 0), 0.004);
        puff.gain.setTargetAtTime(0, from + lead, 0.01);
      }
    });
    // Quiet through the breaths between sentences and after the last
    syllables.forEach((syllable, index) => {
      const over = syllable.start + syllable.seconds;
      const next = syllables[index + 1];
      if (!next || next.start - over > 0.05) breath.gain.setTargetAtTime(0, start + over + 0.005, 0.02);
    });
    sources.forEach(source => { source.start(start); source.stop(end); });
    return { gain, sources, end };
  }

  let current = null;

  Forest.NativeVoice = {
    /** Babble this text in a native's voice ({name, look}), after `delay` seconds. */
    speak(text, native, delay = 0) {
      this.stop();
      const synth = Forest.Synth;
      if (!synth || synth.muted || synth.volume <= 0) return;
      const context = synth.resume();
      if (!context) return;
      const babble = build(context, synth.output, text, native, context.currentTime + 0.02 + delay);
      if (!babble) return;
      current = babble;
      babble.sources[0].onended = () => {
        babble.gain.disconnect();
        if (current === babble) current = null;
      };
    },

    /** Hush: whoever is babbling breaks off. */
    stop() {
      if (!current) return;
      const now = Forest.Synth.context.currentTime;
      current.gain.gain.setTargetAtTime(0, now, 0.015);
      current.sources.forEach(source => source.stop(now + 0.08));
      current = null;
    },

    get isSpeaking() {
      return Boolean(current);
    },

    build
  };
})(window.Forest);

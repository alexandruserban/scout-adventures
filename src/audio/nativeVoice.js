/**
 * The natives' voices: people whispering in a tongue nobody can make out, while their words are on
 * the screen. Eight recordings do for everyone (five men and three women, each in a mood of their own,
 * made with ElevenLabs from invented words): a native keeps the same one, those standing together have
 * different ones, and it lasts about as long as the text.
 *
 *   Forest.NativeVoice.speak('Welcome, traveller!', native);   // cuts off whoever was talking
 *   Forest.NativeVoice.stop();
 *   Forest.NativeVoice.kiss();   // the Crystal Queen's thank-you: "mwah!" (src/natives/kiss.mp3)
 */
(function (Forest) {
  /** Each voice has two different phrases, a clip each: src/natives/whisper-<N>a.mp3 and whisper-<N>b.mp3. */
  const MEN = [
    { id: 1 }, // mumbling
    { id: 4 }, // grumpy, gravelly
    { id: 6 }, // nervous, hurried
    { id: 3 }, // old
    { id: 5 } // calm, deep
  ];
  const WOMEN = [
    { id: 2 }, // quick
    { id: 7 }, // warm, raspy
    { id: 8 } // playful, high
  ];
  const VOLUME = 0.45;
  const KISS_VOLUME = 0.9;
  /** How long they whisper: a moment, plus a little for every character (or till the phrase ends). */
  const BASE_SECONDS = 1;
  const SECONDS_PER_CHARACTER = 0.055;
  const FADE_SECONDS = 0.3;
  const FADE_STEP_MS = 30;

  [...MEN, ...WOMEN].forEach(sample => {
    sample.next = 0;
    sample.clips = ['a', 'b'].map(part => {
      try {
        const clip = new Audio(`src/natives/whisper-${sample.id}${part}.mp3`);
        clip.preload = 'auto';
        return clip;
      } catch (error) {
        return null;
      }
    });
  });

  let kissClip = null;
  try {
    kissClip = new Audio('src/natives/kiss.mp3');
    kissClip.preload = 'auto';
  } catch (error) {
    // No sound here: she kisses him silently
  }

  let playing = null;
  let timer = 0;

  function sampleFor({ voice = 0, look = {} } = {}) {
    const samples = look.gender === 'female' ? WOMEN : MEN;
    return samples[voice % samples.length];
  }

  /** Hush: whoever is whispering breaks off. */
  function stop() {
    clearTimeout(timer);
    if (playing) playing.pause();
    playing = null;
  }

  /** Trail off over a moment, then stop. */
  function fade(clip, volume, left = FADE_SECONDS) {
    if (playing !== clip) return;
    if (left <= 0) {
      stop();
      return;
    }
    clip.volume = volume * (left / FADE_SECONDS);
    timer = setTimeout(() => fade(clip, volume, left - FADE_STEP_MS / 1000), FADE_STEP_MS);
  }

  /** Whisper along with this text in a native's voice ({voice, look}: see Natives). */
  function speak(text, native) {
    stop();
    const Synth = Forest.Synth;
    if (Synth && (Synth.muted || Synth.volume <= 0 || Synth.backgrounded)) return;
    const sample = sampleFor(native);
    // Its two phrases take turns, so nobody ever whispers the same thing twice in a row
    const clip = sample.clips[sample.next];
    const length = String(text || '').trim().length;
    if (!clip || !length) return;
    sample.next = 1 - sample.next;
    const seconds = BASE_SECONDS + length * SECONDS_PER_CHARACTER;
    const volume = VOLUME * (Synth ? Synth.volume : 1);
    clip.currentTime = 0;
    clip.volume = volume;
    playing = clip;
    const played = clip.play();
    if (played) played.catch(() => {});
    timer = setTimeout(() => fade(clip, volume), seconds * 1000);
  }

  /** A big smacking kiss; it cuts off the whispering, and nobody's next words cut it off. */
  function kiss() {
    stop();
    const Synth = Forest.Synth;
    if (!kissClip || (Synth && (Synth.muted || Synth.volume <= 0 || Synth.backgrounded))) return;
    kissClip.currentTime = 0;
    kissClip.volume = KISS_VOLUME * (Synth ? Synth.volume : 1);
    const played = kissClip.play();
    if (played) played.catch(() => {});
  }

  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });

  Forest.NativeVoice = {
    speak,
    stop,
    kiss,
    get isSpeaking() {
      return Boolean(playing && !playing.paused && !playing.ended);
    }
  };
})(window.Forest);

/**
 * The natives' voices: people whispering in a tongue nobody can make out, while their words are on
 * the screen. Three recordings do for everyone (two men and a woman, made with ElevenLabs from
 * invented words): a native always has the same one, and it lasts about as long as the text.
 *
 *   Forest.NativeVoice.speak('Welcome, traveller!', native);   // cuts off whoever was talking
 *   Forest.NativeVoice.stop();
 */
(function (Forest) {
  /** `half`: where the second phrase starts (seconds), so that a short saying can use either. */
  const MEN = [{ src: 'src/natives/whisper-1.mp3', half: 3.8 }, { src: 'src/natives/whisper-3.mp3', half: 3.62 }];
  const WOMAN = { src: 'src/natives/whisper-2.mp3', half: 3.08 };
  const VOLUME = 0.9;
  /** How long they whisper: a moment, plus a little for every character (or till the recording ends). */
  const BASE_SECONDS = 1;
  const SECONDS_PER_CHARACTER = 0.055;
  const FADE_SECONDS = 0.3;
  const FADE_STEP_MS = 30;

  [...MEN, WOMAN].forEach(sample => {
    try {
      sample.clip = new Audio(sample.src);
      sample.clip.preload = 'auto';
    } catch (error) {
      sample.clip = null;
    }
  });

  let playing = null;
  let timer = 0;
  let useHalf = false;

  function sampleFor({ name = '', look = {} } = {}) {
    if (look.gender === 'female') return WOMAN;
    const sum = [...String(name)].reduce((total, character) => total + character.codePointAt(0), 0);
    return MEN[sum % MEN.length];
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

  /** Whisper along with this text in a native's voice ({name, look}). */
  function speak(text, native) {
    stop();
    const Synth = Forest.Synth;
    if (Synth && (Synth.muted || Synth.volume <= 0 || Synth.backgrounded)) return;
    const { clip, half } = sampleFor(native);
    const length = String(text || '').trim().length;
    if (!clip || !length) return;
    const seconds = BASE_SECONDS + length * SECONDS_PER_CHARACTER;
    const volume = VOLUME * (Synth ? Synth.volume : 1);
    // Short sayings take turns with the recording's two halves
    useHalf = !useHalf;
    clip.currentTime = useHalf && seconds < half ? half : 0;
    clip.volume = volume;
    playing = clip;
    const played = clip.play();
    if (played) played.catch(() => {});
    timer = setTimeout(() => fade(clip, volume), seconds * 1000);
  }

  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });

  Forest.NativeVoice = {
    speak,
    stop,
    get isSpeaking() {
      return Boolean(playing && !playing.paused && !playing.ended);
    }
  };
})(window.Forest);

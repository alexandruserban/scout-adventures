/**
 * The natives' voices: people whispering in a tongue nobody can make out, while their words are on
 * the screen. Eight recordings do for everyone (five men and three women, each in a mood of their own,
 * made with ElevenLabs from invented words): a native keeps the same one, those standing together have
 * different ones, and it lasts about as long as the text.
 *
 *   Forest.NativeVoice.speak('Welcome, traveller!', native);   // cuts off whoever was talking
 *   Forest.NativeVoice.stop();
 */
(function (Forest) {
  /** `half`: where the second phrase starts (seconds), so that a short saying can use either. */
  const MEN = [
    { src: 'src/natives/whisper-1.mp3', half: 3.8 },  // mumbling
    { src: 'src/natives/whisper-4.mp3', half: 3.86 }, // grumpy, gravelly
    { src: 'src/natives/whisper-6.mp3', half: 2.7 },  // nervous, hurried
    { src: 'src/natives/whisper-3.mp3', half: 3.62 }, // old
    { src: 'src/natives/whisper-5.mp3', half: 3.45 }  // calm, deep
  ];
  const WOMEN = [
    { src: 'src/natives/whisper-2.mp3', half: 3.08 }, // quick
    { src: 'src/natives/whisper-7.mp3', half: 3.38 }, // warm, raspy
    { src: 'src/natives/whisper-8.mp3', half: 3.46 }  // playful, high
  ];
  const VOLUME = 0.45;
  /** How long they whisper: a moment, plus a little for every character (or till the recording ends). */
  const BASE_SECONDS = 1;
  const SECONDS_PER_CHARACTER = 0.055;
  const FADE_SECONDS = 0.3;
  const FADE_STEP_MS = 30;

  [...MEN, ...WOMEN].forEach(sample => {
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

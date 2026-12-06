/**
 * The hero's voice: now and then, as he swings his sword, he shouts one of his battle cries.
 * Each cry is its own short clip (src/hero/attack-<N>.mp3, cut from character-attack-phrases.mp3),
 * played from its start to its natural end.
 *
 *   Forest.HeroVoice.onAttack();   // as an attack starts: maybe a cry, maybe not
 */
(function (Forest) {
  const ATTACK_PHRASES = [
    { text: 'Take that!', src: 'src/hero/attack-1.mp3' },
    { text: "Ooh, who's a tough guy now?", src: 'src/hero/attack-2.mp3' },
    { text: 'Eat steel, Blobster!', src: 'src/hero/attack-3.mp3' },
    { text: 'I am not afraid!', src: 'src/hero/attack-4.mp3' },
    { text: 'No pain, no jello.', src: 'src/hero/attack-5.mp3' }
  ];
  /** How likely a swing is to come with a cry. */
  const ATTACK_PHRASE_CHANCE = 0.3;
  /** After a cry, the next swings stay quiet for at least this long. */
  const QUIET_SECONDS = 5;
  const VOLUME = 0.9;

  /** One player per cry, loaded up front so a cry starts the moment it's wanted. */
  const clips = ATTACK_PHRASES.map(phrase => {
    try {
      const clip = new Audio(phrase.src);
      clip.preload = 'auto';
      clip.volume = VOLUME;
      return clip;
    } catch (error) {
      return null;
    }
  });
  /** The cries still to come before any repeats (shuffled; refilled when empty). */
  let deck = [];
  let lastIndex = -1;
  let playing = null;
  let quietUntil = 0;

  /**
   * The next cry, dealt from a shuffled deck: every cry is heard once before any comes again, and
   * a new deck never starts with the one just heard.
   */
  function pickIndex() {
    if (!deck.length) {
      deck = ATTACK_PHRASES.map((_, index) => index);
      for (let i = deck.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [deck[i], deck[j]] = [deck[j], deck[i]];
      }
      if (deck[0] === lastIndex && deck.length > 1) [deck[0], deck[1]] = [deck[1], deck[0]];
    }
    lastIndex = deck.shift();
    return lastIndex;
  }

  function play(index) {
    const clip = clips[index];
    if (!clip) return;
    if (playing && playing !== clip) playing.pause();
    playing = clip;
    clip.volume = VOLUME * (Forest.Synth ? Forest.Synth.volume : 1);
    clip.currentTime = 0;
    const played = clip.play();
    if (played) played.catch(() => {});
  }

  /** An attack starts: sometimes (at most every few seconds) he shouts a battle cry. */
  function onAttack() {
    const Synth = Forest.Synth;
    if (Synth && (Synth.muted || Synth.volume <= 0 || Synth.backgrounded)) return;
    const now = performance.now() / 1000;
    if (now < quietUntil || Math.random() >= ATTACK_PHRASE_CHANCE) return;
    quietUntil = now + QUIET_SECONDS;
    play(pickIndex());
  }

  Forest.HeroVoice = { onAttack, ATTACK_PHRASES };
})(window.Forest);

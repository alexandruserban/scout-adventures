/**
 * The hero's voice: now and then, as he swings his sword, he shouts one of his battle cries.
 * Each cry is its own short clip (src/hero/attack-<N>.mp3: 1-5 cut from character-attack-phrases.mp3,
 * the rest recorded with ElevenLabs), played from its start to its natural end. The first five are
 * his from the start; from level 8 on every level adds one (`fromLevel`).
 *
 *   Forest.HeroVoice.setLevel(8);  // the level he's in (its number): which cries he knows
 *   Forest.HeroVoice.onAttack();   // as an attack starts: maybe a cry, maybe not
 *   Forest.HeroVoice.onResume();   // RESUME on the pause menu: always one of his first five
 */
(function (Forest) {
  const ATTACK_PHRASES = [
    { text: 'Take that!', src: 'src/hero/attack-1.mp3' },
    { text: "Ooh, who's a tough guy now?", src: 'src/hero/attack-2.mp3' },
    { text: 'Eat steel, Blobster!', src: 'src/hero/attack-3.mp3' },
    { text: 'I am not afraid!', src: 'src/hero/attack-4.mp3' },
    { text: 'No pain, no jello.', src: 'src/hero/attack-5.mp3' },
    { text: 'Who wants to get whacked?', src: 'src/hero/attack-6.mp3', fromLevel: 8 },
    { text: 'I will destroy you!', src: 'src/hero/attack-7.mp3', fromLevel: 9 },
    { text: 'Where did you go?', src: 'src/hero/attack-8.mp3', fromLevel: 10 },
    { text: 'I just want to go home...', src: 'src/hero/attack-9.mp3', fromLevel: 11 },
    { text: 'One more whack and I go.', src: 'src/hero/attack-10.mp3', fromLevel: 12 },
    { text: 'For my peeps!', src: 'src/hero/attack-11.mp3', fromLevel: 13 },
    { text: 'Ewww! I got monster goo all over me!', src: 'src/hero/attack-12.mp3', fromLevel: 14 }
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
  let levelNumber = 1;

  /** The cries he knows in this level (as indexes into ATTACK_PHRASES). */
  function knownIndexes() {
    return ATTACK_PHRASES.map((_, index) => index).filter(index => (ATTACK_PHRASES[index].fromLevel || 1) <= levelNumber);
  }

  /** In another level: a new deck, with the cry this level adds (if any) as its first. */
  function setLevel(number) {
    if (number === levelNumber) return;
    levelNumber = number;
    deck = shuffled(knownIndexes());
    const added = ATTACK_PHRASES.findIndex(phrase => phrase.fromLevel === number);
    if (added >= 0) deck = [added, ...deck.filter(index => index !== added)];
  }

  function shuffled(indexes) {
    for (let i = indexes.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [indexes[i], indexes[j]] = [indexes[j], indexes[i]];
    }
    return indexes;
  }

  /**
   * The next cry, dealt from a shuffled deck: every cry is heard once before any comes again, and
   * a new deck never starts with the one just heard.
   */
  function pickIndex() {
    if (!deck.length) {
      deck = shuffled(knownIndexes());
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

  function isSilenced() {
    const Synth = Forest.Synth;
    return Boolean(Synth && (Synth.muted || Synth.volume <= 0 || Synth.backgrounded));
  }

  /** RESUME was pressed: one of the cries he has from the start, never the one just heard. */
  function onResume() {
    if (isSilenced()) return;
    const choices = ATTACK_PHRASES.map((_, index) => index).filter(index => !ATTACK_PHRASES[index].fromLevel && index !== lastIndex);
    lastIndex = choices[Math.floor(Math.random() * choices.length)];
    deck = deck.filter(index => index !== lastIndex); // heard now, so not again from this deck
    quietUntil = performance.now() / 1000 + QUIET_SECONDS;
    play(lastIndex);
  }

  /** An attack starts: sometimes (at most every few seconds) he shouts a battle cry. */
  function onAttack() {
    if (isSilenced()) return;
    const now = performance.now() / 1000;
    if (now < quietUntil || Math.random() >= ATTACK_PHRASE_CHANCE) return;
    quietUntil = now + QUIET_SECONDS;
    play(pickIndex());
  }

  Forest.HeroVoice = { onAttack, onResume, setLevel, ATTACK_PHRASES };
})(window.Forest);

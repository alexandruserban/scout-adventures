/**
 * The hero's voice: now and then, as he swings his sword, he shouts one of his battle cries.
 * All the cries are in one recording (src/hero/character-attack-phrases.mp3); each is played on
 * its own by jumping to where it starts and stopping where it ends.
 *
 *   Forest.HeroVoice.onAttack();   // as an attack starts: maybe a cry, maybe not
 */
(function (Forest) {
  const SRC = 'src/hero/character-attack-phrases.mp3';
  /** Where each cry is in the recording, in seconds (measured from the clip's quiet gaps). */
  const ATTACK_PHRASES = [
    { text: 'Take that!', start: 0.0, end: 0.9 },
    { text: "Ooh, who's a tough guy now?", start: 1.15, end: 3.1 },
    { text: 'Eat steel, Blobster!', start: 3.35, end: 4.85 },
    { text: 'I am not afraid!', start: 5.0, end: 6.45 },
    { text: 'No pain, no jello.', start: 6.75, end: 8.45 }
  ];
  /** How likely a swing is to come with a cry. */
  const ATTACK_PHRASE_CHANCE = 0.3;
  /** After a cry, the next swings stay quiet for at least this long. */
  const QUIET_SECONDS = 5;
  const VOLUME = 0.9;

  let audio = null;
  let stopTimer = null;
  let lastIndex = -1;
  let quietUntil = 0;

  function player() {
    if (audio) return audio;
    try {
      audio = new Audio(SRC);
      audio.preload = 'auto';
      audio.volume = VOLUME;
    } catch (error) {
      audio = null;
    }
    return audio;
  }

  /** A cry other than the last one. */
  function pickPhrase() {
    let index = Math.floor(Math.random() * ATTACK_PHRASES.length);
    if (index === lastIndex) index = (index + 1 + Math.floor(Math.random() * (ATTACK_PHRASES.length - 1))) % ATTACK_PHRASES.length;
    lastIndex = index;
    return ATTACK_PHRASES[index];
  }

  function play(phrase) {
    const clip = player();
    if (!clip) return;
    clearTimeout(stopTimer);
    try {
      clip.currentTime = phrase.start;
    } catch (error) {
      return; // not loaded far enough to jump yet: no cry this time
    }
    const played = clip.play();
    if (played) played.catch(() => {});
    stopTimer = setTimeout(() => clip.pause(), (phrase.end - phrase.start) * 1000);
  }

  /** An attack starts: sometimes (never twice in a row quickly) he shouts a random battle cry. */
  function onAttack() {
    const Synth = Forest.Synth;
    if (Synth && (Synth.muted || Synth.backgrounded)) return;
    const now = performance.now() / 1000;
    if (now < quietUntil || Math.random() >= ATTACK_PHRASE_CHANCE) return;
    quietUntil = now + QUIET_SECONDS;
    play(pickPhrase());
  }

  player(); // loads now, so the first cry is ready to go

  Forest.HeroVoice = { onAttack, ATTACK_PHRASES };
})(window.Forest);

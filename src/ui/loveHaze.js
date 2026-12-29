/**
 * Falling in love: a pink haze over the whole screen with big hearts floating up through it. Every
 * kiss the boy collects (see Forest.Quests, `needsTrail`) makes the pink stronger and brings more
 * hearts.
 *
 *   Forest.LoveHaze.set(share, isNewKiss);   // 0 (none) to 1 (head over heels)
 *   Forest.LoveHaze.setCalm(true);           // fainter, so a boss fight can be seen
 *   Forest.LoveHaze.clear();
 */
(function (Forest) {
  /** How solid the pink is after the first bit of love, and at its strongest. */
  const FAINTEST = 0.08;
  const STRONGEST = 0.5;
  /** Share of it left in a boss fight. */
  const CALM = 0.35;
  const MAX_HEARTS = 14;

  let haze = null;
  let tint = null;
  let floating = null;
  let share = 0;
  let isCalm = false;

  function build() {
    haze = document.createElement('div');
    haze.id = 'love-haze';
    haze.innerHTML = '<div class="love-tint"></div><div class="love-hearts"></div>';
    [tint, floating] = haze.children;
    document.getElementById('game-container').appendChild(haze);
  }

  /** A heart drifting up the screen, over and over; every one has its own size, place and pace. */
  function addHeart(index) {
    const heart = document.createElement('span');
    heart.textContent = '♥';
    const seconds = 6 + (index * 37 % 50) / 10;
    // (The first few spread out evenly, whatever their number)
    heart.style.left = `${(index * 61.8 + 12) % 92}%`;
    heart.style.fontSize = `${14 + (index * 29 % 22)}vmin`;
    heart.style.animationDuration = `${seconds}s`;
    heart.style.animationDelay = `${-(index * 2.7 % seconds)}s`;
    floating.appendChild(heart);
  }

  function refresh() {
    if (!haze) return;
    const strength = share > 0 ? FAINTEST + (STRONGEST - FAINTEST) * share : 0;
    tint.style.opacity = strength * (isCalm ? CALM : 1);
    floating.style.opacity = (0.25 + 0.35 * share) * (isCalm ? CALM : 1);
    const wanted = Math.round(MAX_HEARTS * share);
    const hearts = floating.children;
    while (hearts.length > wanted) hearts[hearts.length - 1].remove();
    while (hearts.length < wanted) addHeart(hearts.length);
  }

  Forest.LoveHaze = {
    set(newShare, isNewKiss = false) {
      share = Math.max(0, Math.min(1, newShare));
      if (!share) {
        this.clear();
        return;
      }
      if (!haze) build();
      refresh();
      if (!isNewKiss) return;
      // One huge heart beats over the screen
      const beat = document.createElement('div');
      beat.className = 'love-beat';
      beat.textContent = '♥';
      beat.addEventListener('animationend', () => beat.remove());
      haze.appendChild(beat);
    },

    setCalm(calm) {
      if (calm === isCalm) return;
      isCalm = calm;
      refresh();
    },

    clear() {
      if (haze) haze.remove();
      haze = null;
      share = 0;
      isCalm = false;
    }
  };
})(window.Forest);

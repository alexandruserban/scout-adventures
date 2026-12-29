/**
 * Full-screen loading card. It is in index.html from the start, so it shows while the scripts load
 * and paint their sprites (finishBoot hides it), and comes back each time a level is built (run).
 * It also tells the story: the start of a level waits on its story page until the player is ready,
 * and showStory puts up the end-of-level page between levels. The music holds still while a story
 * is on screen. A narrated page (a voice from Forest.StoryVoices) plays its clip and types each
 * word as it is spoken.
 */
(function (Forest) {
  const screen = document.getElementById('loading-screen');
  const iconElement = document.getElementById('loading-icon');
  const headingElement = document.getElementById('loading-heading');
  const titleElement = document.getElementById('loading-title');
  const subtitleElement = document.getElementById('loading-subtitle');
  const storyElement = document.getElementById('loading-story');
  const barElement = document.getElementById('loading-bar');
  /** Slides off the stripes to the right as the bar fills (see .loading-bar-cover). */
  const barCover = document.getElementById('loading-bar-cover');
  const continueButton = document.getElementById('loading-continue');
  const tipElement = document.getElementById('loading-tip');
  const boyCanvas = document.getElementById('loading-boy');

  /** The fade-out at the end, in ms (matches the CSS transition on #loading-screen). */
  const FADE_MS = 350;
  /** After booting, the full bar stays up this long before fading. */
  const BOOT_SETTLE_MS = 300;
  const BOY_FRAME_MS = 110;
  /** The story types itself out, one letter every this many ms. */
  const TYPE_MS_PER_LETTER = 28;
  const TYPE_TICK_MS = 30;
  /** Keys that turn the page of a story (the game's jump and attack keys). */
  const CONTINUE_KEYS = new Set(['Enter', 'Space', 'KeyJ', 'KeyK', 'KeyZ', 'KeyW', 'ArrowUp']);

  const TIPS = [
    'Press jump again in mid-air for a double jump.',
    'Attack while falling to slam down on the creatures below.',
    'Every coin is worth 20 points once the boss is beaten.',
    'Beat a monster to add its species to your scrapbook, and earn points.',
    'Every boss has three stages, and every stage brings more minions!',
    'Every boss arena has small ledges: get up high to dodge its attacks!',
    'Every boss has its own special power. Watch for the blinking warning!',
    'Hearts picked up at full health turn into bonus points.',
    'You can smash fireballs and lava bombs with your sword.',
    'Ice is slippery: start braking early!',
    'Gravity is weak on the moon. Float across the gaps!',
    'Sandstorm gusts push you around. Time your jumps!',
    'Train against the creatures in your scrapbook: pick them there.',
    'Press Esc to pause the game.',
    'Cracked stones crumble soon after you land on them. Keep moving!',
    'Spikes rattle in the ground just before they pop up.',
    'Too wide to jump? Wait for a ferry to carry you across.'
  ];

  /** Bumped by every run() and showStory(), so an older load that is still waiting gives up. */
  let loadToken = 0;
  let hideTimer = null;
  let boyTimer = null;
  let isBusy = true; // the boot load is in progress
  /** What the continue button (or a tap, or a key) does while it's showing. */
  let pendingContinue = null;
  /** The story being typed out: its paragraphs and how far it has got (null once it's all shown). */
  let typing = null;
  /** The voice reading the page out ({ audio, lettersAt(seconds), isLeading, timer }), or null. */
  let narration = null;

  function randomTip() {
    return `TIP: ${TIPS[Math.floor(Math.random() * TIPS.length)]}`;
  }

  /** Fill in the card. A story (paragraphs) takes the place of the subtitle and the tip; `tip: false`: no tip. */
  function setText({ icon = '', heading = '', title = '', subtitle = '', note = '', story = null, voice = null, tip = true }) {
    iconElement.textContent = icon;
    iconElement.style.display = icon ? '' : 'none';
    headingElement.textContent = heading;
    titleElement.textContent = title;
    subtitleElement.innerHTML = note ? `${subtitle}<br><span class="loading-note">${note}</span>` : subtitle;
    const hasStory = Boolean(story && story.length);
    subtitleElement.style.display = hasStory && !note ? 'none' : '';
    if (hasStory && note) subtitleElement.innerHTML = `<span class="loading-note">${note}</span>`;
    stopTyping();
    stopNarration();
    storyElement.replaceChildren(...(hasStory ? story.map(text => {
      // Each paragraph is the part typed so far and the rest, which is invisible but already takes
      // its space, so the lines wrap the same as they will in the end and nothing jumps around
      const paragraph = document.createElement('p');
      const typed = document.createElement('span');
      const rest = document.createElement('span');
      rest.className = 'loading-story-rest';
      rest.textContent = text;
      paragraph.append(typed, rest);
      return paragraph;
    }) : []));
    storyElement.style.display = hasStory ? '' : 'none';
    storyElement.scrollTop = 0;
    // No music under a story (it carries on once the page goes)
    Forest.Music.setStoryShowing(hasStory);
    if (hasStory) {
      if (voice) startNarration(voice, story);
      startTyping(story);
    }
    const showsTip = tip && !hasStory;
    tipElement.textContent = showsTip ? randomTip() : '';
    tipElement.style.display = showsTip ? '' : 'none';
  }

  /** Type the story out letter by letter (see setText), scrolling along to keep the newest letters in view. */
  function startTyping(story) {
    const paragraphs = [...storyElement.children].map((element, index) => ({
      text: story[index],
      typed: element.firstChild,
      rest: element.lastChild
    }));
    const total = story.reduce((sum, text) => sum + text.length, 0);
    // Scrolling back up while it types stops it following along
    let follow = true;
    const stopFollowing = () => { follow = false; };
    storyElement.addEventListener('wheel', stopFollowing, { once: true, passive: true });
    storyElement.addEventListener('touchmove', stopFollowing, { once: true, passive: true });
    typing = {
      paragraphs,
      shown: 0,
      startedAt: Date.now(),
      timer: setInterval(() => {
        // Read aloud, it keeps up with the voice; otherwise it types at its own steady pace
        const count = narration && narration.isLeading
          ? narration.lettersAt(narration.audio.currentTime)
          : Math.floor((Date.now() - typing.startedAt) / TYPE_MS_PER_LETTER);
        showLetters(Math.min(total, count), follow);
        if (typing && typing.shown >= total) stopTyping();
      }, TYPE_TICK_MS),
      stopFollowing
    };
  }

  /**
   * Where the typing should be `seconds` into the voice: each word appears as it is spoken.
   * `words` are [start, end] times, one for each word of the paragraphs in order (null if they
   * don't match the text, so the page types at its own pace).
   */
  function voiceTimeline(story, words) {
    const spans = [];
    let base = 0;
    story.forEach(text => {
      for (const match of text.matchAll(/\S+/g)) spans.push({ from: base + match.index, to: base + match.index + match[0].length });
      base += text.length;
    });
    if (!Array.isArray(words) || words.length !== spans.length) return null;
    spans.forEach((span, index) => { [span.start, span.end] = words[index]; });
    let at = 0;
    return seconds => {
      // Usually just after where it was last time (the voice only goes forward)
      if (at >= spans.length || spans[at].start > seconds) at = 0;
      while (at + 1 < spans.length && spans[at + 1].start <= seconds) at++;
      const span = spans[at];
      if (seconds < span.start) return 0;
      const share = Math.min(1, (seconds - span.start) / Math.max(0.05, span.end - span.start));
      return Math.round(span.from + (span.to - span.from) * share);
    };
  }

  /**
   * Play a story page's voice (unless the sound is off). If it can't play, or stops early, the
   * typing carries on at its own pace from where it got to.
   */
  function startNarration(voice, story) {
    const Synth = Forest.Synth;
    // Sound off: no voice, the page types at its own pace
    if (!voice.src || (Synth && (Synth.muted || Synth.volume <= 0))) return;
    let audio;
    try {
      audio = new Audio(voice.src);
    } catch (error) {
      return;
    }
    const lettersAt = voiceTimeline(story, voice.words);
    if (Synth) audio.volume = Synth.volume;
    narration = { audio, lettersAt, isLeading: Boolean(lettersAt), timer: null };
    const current = narration;
    const letGo = () => {
      if (narration !== current) return;
      // The typing takes over from where the voice got it to
      if (current.isLeading && typing) typing.startedAt = Date.now() - typing.shown * TYPE_MS_PER_LETTER;
      current.isLeading = false;
    };
    audio.addEventListener('error', letGo);
    audio.addEventListener('ended', letGo);
    const played = audio.play();
    if (played) played.catch(letGo);
    // Follow the sound button, and hold still while the app is in the background
    current.timer = setInterval(() => {
      if (Synth) {
        audio.muted = Synth.muted;
        audio.volume = Synth.volume;
      }
      const away = Forest.Music.isInBackground;
      if (away && !audio.paused) audio.pause();
      else if (!away && audio.paused && !audio.ended && current.isLeading) audio.play().catch(letGo);
    }, TYPE_TICK_MS * 4);
  }

  /** Silence the voice (the page is turned or the screen goes away). */
  function stopNarration() {
    if (!narration) return;
    clearInterval(narration.timer);
    narration.audio.pause();
    narration.audio.removeAttribute('src');
    narration = null;
  }

  /** Show the first `count` letters of the story. */
  function showLetters(count, follow) {
    if (!typing || count <= typing.shown) return;
    typing.shown = count;
    let left = count;
    let current = null;
    typing.paragraphs.forEach(paragraph => {
      const visible = Math.max(0, Math.min(paragraph.text.length, left));
      left -= visible;
      if (paragraph.typed.textContent.length !== visible) {
        paragraph.typed.textContent = paragraph.text.slice(0, visible);
        paragraph.rest.textContent = paragraph.text.slice(visible);
      }
      if (visible > 0) current = paragraph.typed;
    });
    if (follow && current) keepInView(current);
  }

  /** Scroll the story just enough to show the last line of `element`. */
  function keepInView(element) {
    const lines = element.getClientRects();
    if (!lines.length) return;
    const lastLine = lines[lines.length - 1];
    const box = storyElement.getBoundingClientRect();
    if (lastLine.bottom > box.bottom) storyElement.scrollTop += lastLine.bottom - box.bottom + 2;
  }

  /** Show the whole story at once (a tap or key while it's still typing). */
  function finishTyping() {
    if (!typing) return;
    const total = typing.paragraphs.reduce((sum, paragraph) => sum + paragraph.text.length, 0);
    showLetters(total, false);
    stopTyping();
  }

  function stopTyping() {
    if (!typing) return;
    clearInterval(typing.timer);
    storyElement.removeEventListener('wheel', typing.stopFollowing);
    storyElement.removeEventListener('touchmove', typing.stopFollowing);
    typing = null;
  }

  /** The boy walks on the spot while a level loads (his sprites only exist once the art has loaded). */
  function startBoy() {
    stopBoy();
    const frames = Forest.BoySprites && Forest.BoySprites.walk;
    if (!frames || !frames.length || !boyCanvas) return;
    const context = boyCanvas.getContext('2d');
    boyCanvas.width = frames[0].width;
    boyCanvas.height = frames[0].height;
    boyCanvas.style.display = '';
    let frame = 0;
    const draw = () => {
      context.clearRect(0, 0, boyCanvas.width, boyCanvas.height);
      context.drawImage(frames[frame % frames.length], 0, 0);
      frame++;
    };
    draw();
    boyTimer = setInterval(draw, BOY_FRAME_MS);
  }

  function stopBoy() {
    if (boyTimer) clearInterval(boyTimer);
    boyTimer = null;
    if (boyCanvas) boyCanvas.style.display = 'none';
  }

  /** Fill the bar from empty to full over `seconds` (a transform transition, so it runs even while JS is busy). */
  function animateBar(seconds) {
    barElement.style.display = '';
    barCover.style.transition = 'none';
    barCover.style.transform = 'translateX(0)';
    void barCover.offsetWidth;
    barCover.style.transition = `transform ${seconds}s cubic-bezier(0.3, 0.6, 0.4, 1)`;
    barCover.style.transform = 'translateX(100%)';
  }

  /** Swap the bar for a button; it, a tap anywhere on the card or a jump/attack key calls `action`. */
  function showContinue(label, action) {
    stopBoy();
    barElement.style.display = 'none';
    continueButton.textContent = label;
    continueButton.style.display = '';
    pendingContinue = action;
  }

  function hideContinue() {
    continueButton.style.display = 'none';
    pendingContinue = null;
  }

  function continueNow() {
    // The first tap (or key) while the story is still typing shows all of it; the next one goes on
    if (typing) {
      finishTyping();
      return;
    }
    const action = pendingContinue;
    if (!action) return;
    hideContinue();
    action();
  }

  function show() {
    if (hideTimer) clearTimeout(hideTimer);
    hideTimer = null;
    hideContinue();
    screen.classList.remove('boot', 'hiding');
    screen.style.display = 'flex';
  }

  function hide() {
    hideContinue();
    stopTyping();
    stopNarration();
    Forest.Music.setStoryShowing(false);
    screen.classList.add('hiding');
    hideTimer = setTimeout(() => {
      screen.style.display = 'none';
      screen.classList.remove('hiding');
      stopBoy();
    }, FADE_MS);
  }

  /**
   * Show the loading screen, build the level behind it, and take it away again.
   * @param {object} options
   * @param {string} [options.icon] the world's emoji
   * @param {string} [options.heading] small line above the title, e.g. "LEVEL 3"
   * @param {string} options.title the world's name
   * @param {string} [options.subtitle] its flavour text
   * @param {string} [options.note] an extra highlighted line (e.g. a difficulty change)
   * @param {string[]} [options.story] story paragraphs; the screen then waits for the player once loaded
   * @param {{src:string, words:Array}} [options.voice] the page read aloud (an entry of Forest.StoryVoices)
   * @param {number} [options.minSeconds] the screen stays up at least this long
   * @param {() => void} options.build does the (synchronous) work; runs once the screen is painted
   * @param {() => void} [options.onReady] called as the screen starts fading out
   * @param {(error: Error) => void} [options.onFail] the build went wrong: the card says so and its
   *   button calls this (back to the menu), instead of hanging on a level that isn't there
   */
  function run({ minSeconds = 1.5, build, onReady, onFail, ...text }) {
    const token = ++loadToken;
    isBusy = true;
    setText(text);
    show();
    startBoy();
    animateBar(minSeconds);
    const shownAt = performance.now();
    const finish = () => {
      isBusy = false;
      hide();
      if (onReady) onReady();
    };
    // Two frames, so the screen is on the glass before the build blocks the page
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (token !== loadToken) return;
      try {
        build();
      } catch (error) {
        console.error('The level could not be built:', error);
        showBuildError(error, onFail);
        return;
      }
      const remainingMs = Math.max(0, minSeconds * 1000 - (performance.now() - shownAt));
      setTimeout(() => {
        if (token !== loadToken) return;
        // With a story to read, the level waits until the player says go
        if (text.story && text.story.length) showContinue('▶ START', finish);
        else finish();
      }, remainingMs);
    }));
  }

  /** The level couldn't be built: say why (so it can be reported) and offer the way back. */
  function showBuildError(error, onFail) {
    stopTyping();
    stopNarration();
    const message = (error && error.message) || String(error);
    storyElement.replaceChildren(...[
      'This level could not be loaded.',
      `Error: ${message}`,
      '(Please report this message.)'
    ].map(line => Object.assign(document.createElement('p'), { textContent: line })));
    storyElement.style.display = '';
    showContinue('BACK TO MENU', () => {
      isBusy = false;
      hide();
      if (onFail) onFail(error);
    });
  }

  /**
   * A story page with a button (e.g. the end of a level). The screen stays up afterwards:
   * `onContinue` usually starts the next run(), or calls hide().
   * @param {{icon?:string, heading?:string, title:string, story:string[], voice?:object, buttonLabel:string, onContinue:() => void}} page
   */
  function showStory({ buttonLabel, onContinue, ...text }) {
    ++loadToken;
    isBusy = true;
    setText(text);
    show();
    stopBoy();
    showContinue(buttonLabel, onContinue);
  }

  /** Everything has loaded: fill the bar, then fade out and call `onDone`. */
  function finishBoot(onDone) {
    // Carry on from wherever the boot animation got to
    barCover.style.transform = getComputedStyle(barCover).transform;
    screen.classList.remove('boot');
    void barCover.offsetWidth;
    barCover.style.transition = 'transform 0.25s ease-out';
    barCover.style.transform = 'translateX(100%)';
    tipElement.textContent = 'READY!';
    setTimeout(() => {
      isBusy = false;
      hide();
      if (onDone) onDone();
    }, BOOT_SETTLE_MS);
  }

  // A click anywhere on the card turns the page (a click, not a press, so the press can't also
  // reach the game as an attack once it resumes)
  screen.addEventListener('click', continueNow);
  // Caught on the way down, so the key that starts the level doesn't also jump or attack
  window.addEventListener('keydown', event => {
    if ((!pendingContinue && !typing) || !CONTINUE_KEYS.has(event.code) || event.repeat) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    continueNow();
  }, true);

  Forest.LoadingScreen = {
    run,
    showStory,
    finishBoot,
    /** Take the screen away (e.g. after the last story page). */
    hide() {
      ++loadToken;
      isBusy = false;
      hide();
    },
    /** True while the screen is up for a load or a story (the game isn't ready to play). */
    get isBusy() {
      return isBusy;
    }
  };
})(window.Forest);

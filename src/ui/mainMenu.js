/**
 * The main menu: the title screen when the game first starts, and the pause menu (Esc) during play.
 * Forest.Game shows it, saying what PLAY / RESUME and NEW ADVENTURE do.
 * It also holds the toolbar's CRT button, since desktops hide the toolbar.
 */
(function (Forest) {
  const { AudioControls } = Forest;

  const screen = document.getElementById('main-menu');
  const playButton = document.getElementById('menu-play');
  const newGameButton = document.getElementById('menu-new');
  const subtitleElement = document.getElementById('menu-subtitle');
  const crtButton = document.getElementById('menu-crt');
  const scrapbookButton = document.getElementById('menu-scrapbook');
  const mapButton = document.getElementById('menu-map');
  /** Volume sliders (0 to 100), each with its value shown beside it. */
  const volumeSliders = ['music', 'sound'].map(kind => ({
    kind,
    input: document.getElementById(`menu-${kind}-volume`),
    value: document.getElementById(`menu-${kind}-volume-value`)
  }));
  const bestElement = document.getElementById('menu-best');
  const boyCanvas = document.getElementById('menu-boy');
  const newGameDialog = document.getElementById('new-game-dialog');
  const newGameText = document.getElementById('new-game-text');
  const newGameCancelButton = document.getElementById('btn-new-game-cancel');
  const newGameConfirmButton = document.getElementById('btn-new-game-confirm');
  const card = screen.querySelector('.menu-card');

  const PLAY_LABELS = { title: '▶ PLAY', continue: '▶ CONTINUE', resume: '▶ RESUME' };
  const BOY_FRAME_MS = 260;
  /** How long he just stands there before he swings his sword: `least`, and up to `extra` more. */
  const BOY_IDLE_MS = { least: 7000, extra: 6000 };
  /** After the swing RESUME sets off, the menu stays this much longer, so the swing is seen to its end. */
  const RESUME_HOLD_MS = 150;

  let onPlay = null;
  let isPauseMenu = false;
  let onNewGame = null;
  /** What NEW ADVENTURE would wipe out, as a sentence ('' when nothing: then it doesn't ask). */
  let getNewGameLoss = () => '';
  /** What happens on START OVER. */
  let onStartOver = null;
  /** What the MAP button does (null: no map here, e.g. training; the button is hidden). */
  let onMap = null;
  let getBestPoints = () => 0;
  let boyTimer = null;
  /** RESUME was pressed: the menu goes away once he has swung his sword. */
  let isResuming = false;

  function isOpen() {
    return screen.style.display === 'flex';
  }

  /** The scrapbook, the sprite gallery, the "are you sure?"... is open on top of the menu. */
  function isCoveredByOverlay() {
    return ['scrapbook-overlay', 'gallery-overlay', 'stats-overlay', 'report-overlay', 'new-game-dialog'].some(id => document.getElementById(id).style.display === 'flex');
  }

  function refresh() {
    crtButton.textContent = document.getElementById('btn-crt').textContent;
    volumeSliders.forEach(({ kind, input, value }) => {
      const percent = Math.round(AudioControls.volumeOf(kind) * 100);
      if (document.activeElement !== input) input.value = String(percent);
      value.textContent = percent > 0 ? `${percent}%` : 'OFF';
    });
    const best = getBestPoints();
    bestElement.textContent = best > 0 ? `HIGH SCORE: ${best.toLocaleString()}` : '';
    fitCard();
  }

  /**
   * Shrinks the card (CSS zoom) when it doesn't fit the screen, e.g. a landscape phone with a larger
   * font or display size, so the menu never needs scrolling.
   */
  function fitCard() {
    if (!isOpen()) return;
    card.style.zoom = '';
    const style = getComputedStyle(screen);
    const roomHeight = screen.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
    const roomWidth = screen.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    const borders = card.offsetHeight - card.clientHeight;
    const scale = Math.min(1, roomHeight / (card.scrollHeight + borders), roomWidth / card.offsetWidth);
    if (scale < 1) card.style.zoom = Math.floor(scale * 100) / 100;
  }

  /**
   * The boy idles (breathes) next to the title, and swings his sword when he has stood there for a while.
   * The canvas is as big as the sword's reach; he stands in its SLAM_BODY_ORIGIN corner (see .menu-boy).
   * With `onSwung` he swings right away, once, and it is called when he's done.
   */
  function startBoy(onSwung = null) {
    stopBoy();
    const { idle, slam, SLAM_CANVAS_SIZE, SLAM_BODY_ORIGIN } = Forest.BoySprites;
    const context = boyCanvas.getContext('2d');
    boyCanvas.width = SLAM_CANVAS_SIZE.width;
    boyCanvas.height = SLAM_CANVAS_SIZE.height;
    const draw = (picture, x, y) => {
      context.clearRect(0, 0, boyCanvas.width, boyCanvas.height);
      context.drawImage(picture, x, y);
    };
    const breathe = (frame, framesLeft) => {
      if (!framesLeft) {
        swing(0);
        return;
      }
      draw(idle[frame % idle.length], SLAM_BODY_ORIGIN.x, SLAM_BODY_ORIGIN.y);
      boyTimer = setTimeout(() => breathe(frame + 1, framesLeft - 1), BOY_FRAME_MS);
    };
    const swing = index => {
      if (index === slam.length) {
        if (onSwung) boyTimer = setTimeout(onSwung, RESUME_HOLD_MS);
        else standIdle();
        return;
      }
      draw(slam[index].canvas, 0, 0);
      boyTimer = setTimeout(() => swing(index + 1), slam[index].duration * 1000);
    };
    const standIdle = () => breathe(0, Math.round((BOY_IDLE_MS.least + Math.random() * BOY_IDLE_MS.extra) / BOY_FRAME_MS));
    if (onSwung) swing(0);
    else standIdle();
  }

  function stopBoy() {
    if (boyTimer) clearTimeout(boyTimer);
    boyTimer = null;
  }

  /**
   * @param {object} options
   * @param {'title'|'pause'} [options.mode] the title screen, or the pause menu during a game
   * @param {() => void} options.onPlay starts (or continues) the adventure (title) or carries on playing (pause)
   * @param {string} [options.playAction] title screen: 'continue' when there's a saved adventure (see PLAY_LABELS)
   * @param {string} [options.playDetail] added to the big button's label, e.g. the level a saved adventure is on
   * @param {() => void} [options.onNewGame] start a fresh adventure (pause menu, or the title screen with a saved one)
   * @param {() => string} [options.getNewGameLoss] what a fresh adventure would wipe out ('' for nothing): NEW ADVENTURE asks first
   * @param {() => number} [options.getBestPoints] the high score
   */
  function show(options) {
    const isPause = options.mode === 'pause';
    isPauseMenu = isPause;
    setResuming(false);
    onPlay = options.onPlay;
    onNewGame = options.onNewGame || null;
    getNewGameLoss = options.getNewGameLoss || (() => '');
    setPlayAction(isPause ? 'resume' : options.playAction || 'title', options.playDetail);
    // Under the title: PAUSED on the pause menu, nothing on the title screen
    subtitleElement.textContent = isPause ? '⏸ PAUSED' : '';
    subtitleElement.style.display = isPause ? '' : 'none';
    newGameButton.style.display = onNewGame ? '' : 'none';
    onMap = options.onMap || null;
    mapButton.style.display = onMap ? '' : 'none';
    if (options.getBestPoints) getBestPoints = options.getBestPoints;
    screen.style.display = 'flex';
    refresh();
    startBoy();
    playButton.focus({ preventScroll: true });
  }

  /** The big button's label: one of PLAY_LABELS, with an optional detail (e.g. "LEVEL 5"). */
  function setPlayAction(action, detail) {
    playButton.textContent = detail ? `${PLAY_LABELS[action]} · ${detail}` : PLAY_LABELS[action];
  }

  function hide() {
    closeNewGameDialog();
    screen.style.display = 'none';
    stopBoy();
    setResuming(false);
  }

  /** While he swings for RESUME, nothing else on the menu can be pressed. */
  function setResuming(resuming) {
    isResuming = resuming;
    screen.inert = resuming;
  }

  function closeNewGameDialog() {
    newGameDialog.style.display = 'none';
  }

  /** Goes ahead, but asks first when that would wipe out an adventure. */
  function askBeforeLoss(loss, goAhead) {
    if (!loss) {
      goAhead();
      return;
    }
    onStartOver = goAhead;
    newGameText.textContent = loss;
    newGameDialog.style.display = 'flex';
    newGameCancelButton.focus({ preventScroll: true });
  }

  /** The big button. RESUME: he swings his sword with a battle cry first, then the game goes on. */
  function play() {
    if (!isOpen() || !onPlay || isResuming) return;
    playButton.blur();
    if (!isPauseMenu) {
      onPlay();
      return;
    }
    setResuming(true);
    if (Forest.HeroVoice) Forest.HeroVoice.onResume();
    startBoy(onPlay);
  }

  playButton.addEventListener('click', play);
  mapButton.addEventListener('click', () => {
    mapButton.blur();
    if (isOpen() && onMap) onMap();
  });
  newGameButton.addEventListener('click', () => {
    newGameButton.blur();
    if (isOpen() && onNewGame) askBeforeLoss(getNewGameLoss(), onNewGame);
  });
  newGameCancelButton.addEventListener('click', closeNewGameDialog);
  newGameConfirmButton.addEventListener('click', () => {
    closeNewGameDialog();
    if (isOpen() && onStartOver) onStartOver();
  });
  // A tap on the dark backdrop cancels too, and no tap reaches the game underneath
  newGameDialog.addEventListener('pointerdown', event => event.stopPropagation());
  newGameDialog.addEventListener('click', event => {
    if (event.target === newGameDialog) closeNewGameDialog();
  });
  // Esc keeps the adventure (Enter presses the button that has the focus: KEEP IT at first)
  window.addEventListener('keydown', event => {
    if (event.code !== 'Escape' || newGameDialog.style.display !== 'flex') return;
    closeNewGameDialog();
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);
  scrapbookButton.addEventListener('click', () => {
    scrapbookButton.blur();
    document.getElementById('btn-scrapbook').click();
  });
  volumeSliders.forEach(({ kind, input, value }) => {
    input.addEventListener('input', () => {
      AudioControls.setVolume(kind, Number(input.value) / 100);
      value.textContent = Number(input.value) > 0 ? `${input.value}%` : 'OFF';
    });
    // Back to the keyboard's game keys once it's let go of (arrows would keep moving the slider)
    input.addEventListener('change', () => input.blur());
  });
  crtButton.addEventListener('click', () => {
    document.getElementById('btn-crt').click();
    crtButton.blur();
    refresh();
  });

  // Enter plays (or resumes); other keys (B, M) may have changed the audio, so the labels follow
  window.addEventListener('keydown', event => {
    if (!isOpen()) return;
    if (event.key === 'Enter' && !isCoveredByOverlay()) {
      event.preventDefault();
      play();
    }
  });
  window.addEventListener('resize', fitCard);
  if (document.fonts) document.fonts.ready.then(fitCard);
  window.addEventListener('keyup', () => {
    if (isOpen()) refresh();
  });
  // A tap may have changed a setting, so the labels follow
  window.addEventListener('pointerup', () => {
    if (isOpen()) setTimeout(refresh, 0);
  });

  const { number: buildNumber, date: buildDate } = Forest.Build;
  document.getElementById('menu-build').textContent = buildNumber ? `BUILD ${buildNumber}\n${buildDate}` : 'BUILD: BROWSER';

  Forest.MainMenu = {
    show,
    hide,
    /** The big button, pressed (Esc on the pause menu). */
    play,
    /** Show the current settings (e.g. after the B / M keys changed a volume). */
    refresh() {
      if (isOpen()) refresh();
    },
    isCoveredByOverlay,
    get isOpen() {
      return isOpen();
    }
  };
})(window.Forest);

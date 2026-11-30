/**
 * TESTING ONLY (to be removed): the main menu's 🧪 TEST LEVEL button. Pick any world and play just
 * that one level (it plays as the level it has in the adventure's order); winning it goes back to
 * the title screen. A test level has its own save, separate from the adventure's: an unfinished one
 * can be resumed here, or skipped straight to its boss fight (see Forest.Game.playTestLevel), while CONTINUE on the title screen still
 * resumes the adventure.
 *
 * The level difficulty (play it as tough as another level number) and the boss difficulty (easiest
 * to hardest) can be picked too; AUTO keeps what the world gets in the adventure. The picks are remembered.
 *
 * To remove: delete this file, its <script> tag, the #menu-test-level button and #test-level-dialog
 * in index.html, the "Test level picker" block in style.css, and the TESTING ONLY parts of main.js
 * (playTestLevel, isTestLevel, testDifficulty and the test level save).
 */
(function (Forest) {
  const button = document.getElementById('menu-test-level');
  const dialog = document.getElementById('test-level-dialog');
  const worldSelect = document.getElementById('test-level-world');
  const levelSelect = document.getElementById('test-level-difficulty');
  const bossSelect = document.getElementById('test-level-boss-difficulty');
  const playButton = document.getElementById('test-level-play');
  const bossButton = document.getElementById('test-level-boss');
  const cancelButton = document.getElementById('test-level-cancel');
  const DIFFICULTY_STORAGE_KEY = 'forest-pixel-adventure.testDifficulty';
  const AUTO = '';

  function fillChoices() {
    if (worldSelect.options.length > 0) return;
    // In the adventure's order, numbered as the level each one is
    const run = Forest.Levels.createRun();
    run.forEach((themeIndex, position) => {
      const theme = Forest.Levels.themes[themeIndex];
      worldSelect.add(new Option(`${position + 1}. ${theme.icon} ${theme.name}`, theme.id));
    });
    levelSelect.add(new Option('AUTO', AUTO));
    run.forEach((_, position) => levelSelect.add(new Option(`AS LEVEL ${position + 1}`, String(position + 1))));
    bossSelect.add(new Option('AUTO', AUTO));
    Forest.Game.bossSettingIds.forEach(id => bossSelect.add(new Option(id.toUpperCase(), id)));
    loadDifficulty();
  }

  /** The level number the picked world plays as (its own unless one is picked). */
  function levelNumber() {
    return Number(levelSelect.value) || worldSelect.selectedIndex + 1;
  }

  /** AUTO says what it comes to for the picked world. */
  function refreshAutoLabels() {
    const own = worldSelect.selectedIndex + 1;
    levelSelect.options[0].textContent = `AUTO (LEVEL ${own})`;
    const auto = Forest.Game.bossSettingFor(levelNumber(), worldSelect.options.length);
    bossSelect.options[0].textContent = `AUTO (${auto.toUpperCase()})`;
  }

  function loadDifficulty() {
    try {
      const saved = JSON.parse(localStorage.getItem(DIFFICULTY_STORAGE_KEY)) || {};
      if ([...levelSelect.options].some(option => option.value === saved.levelAs)) levelSelect.value = saved.levelAs;
      if ([...bossSelect.options].some(option => option.value === saved.boss)) bossSelect.value = saved.boss;
    } catch (error) {
      // Nothing saved (or storage unavailable): AUTO
    }
  }

  function saveDifficulty() {
    try {
      localStorage.setItem(DIFFICULTY_STORAGE_KEY, JSON.stringify({ levelAs: levelSelect.value, boss: bossSelect.value }));
    } catch (error) {
      // Storage unavailable: the picks just aren't remembered
    }
  }

  /** RESUME when the picked world has an unfinished course to go back to, PLAY for a fresh one. */
  function refreshPlayLabel() {
    const saved = Forest.Game.savedTestLevel;
    playButton.textContent = saved && saved.worldId === worldSelect.value ? '▶ RESUME' : '▶ PLAY';
  }

  function open() {
    fillChoices();
    // The latest test level is already picked
    const saved = Forest.Game.savedTestLevel;
    const latest = (saved && saved.worldId) || Forest.Game.lastTestWorld;
    if (latest && [...worldSelect.options].some(option => option.value === latest)) worldSelect.value = latest;
    refreshPlayLabel();
    refreshAutoLabels();
    dialog.style.display = 'flex';
  }

  function close() {
    dialog.style.display = 'none';
  }

  function play(toBoss) {
    close();
    saveDifficulty();
    Forest.Game.playTestLevel(worldSelect.value, {
      toBoss,
      levelAs: Number(levelSelect.value) || null,
      boss: bossSelect.value || null
    });
  }

  // Taps on the dialog mustn't reach the game underneath
  [button, dialog].forEach(element => element.addEventListener('pointerdown', event => event.stopPropagation()));
  button.addEventListener('click', () => {
    button.blur();
    open();
  });
  worldSelect.addEventListener('change', () => {
    refreshPlayLabel();
    refreshAutoLabels();
  });
  levelSelect.addEventListener('change', refreshAutoLabels);
  cancelButton.addEventListener('click', close);
  playButton.addEventListener('click', () => play(false));
  bossButton.addEventListener('click', () => play(true));
  dialog.addEventListener('click', event => {
    if (event.target === dialog) close();
  });
})(window.Forest);

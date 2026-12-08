/**
 * TESTING ONLY (to be removed): the main menu's 🧪 TEST LEVEL button. Pick any world and play just
 * that one level (it plays as the level it has in the adventure's order); winning it goes back to
 * the title screen. A test level has its own save, separate from the adventure's: an unfinished one
 * can be resumed here, or skipped straight to its boss fight (see Forest.Game.playTestLevel), while CONTINUE on the title screen still
 * resumes the adventure.
 *
 * The boss difficulty (easiest to hardest) can be picked too: picking a world sets it to what that
 * world's boss gets in the adventure.
 *
 * To remove: delete this file, its <script> tag, the #menu-test-level button and #test-level-dialog
 * in index.html, the "Test level picker" block in style.css, and the TESTING ONLY parts of main.js
 * (playTestLevel, isTestLevel, testBossSetting and the test level save).
 */
(function (Forest) {
  const button = document.getElementById('menu-test-level');
  const dialog = document.getElementById('test-level-dialog');
  const worldSelect = document.getElementById('test-level-world');
  const bossSelect = document.getElementById('test-level-boss-difficulty');
  const playButton = document.getElementById('test-level-play');
  const bossButton = document.getElementById('test-level-boss');
  const cancelButton = document.getElementById('test-level-cancel');

  function fillChoices() {
    // In the adventure's order (the campaign's, read again each time: the level file may have
    // changed), numbered as the level each one is
    worldSelect.length = 0;
    Forest.Game.adventureOrder.forEach((themeIndex, position) => {
      const theme = Forest.Levels.themes[themeIndex];
      worldSelect.add(new Option(`${position + 1}. ${theme.icon} ${theme.name}`, theme.id));
    });
    if (bossSelect.options.length === 0) Forest.Game.bossSettingIds.forEach(id => bossSelect.add(new Option(id.toUpperCase(), id)));
  }

  /** The boss difficulty the picked world gets in the adventure. */
  function matchBossToWorld() {
    bossSelect.value = Forest.Game.bossSettingFor(worldSelect.selectedIndex + 1, worldSelect.options.length);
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
    matchBossToWorld();
    dialog.style.display = 'flex';
  }

  function close() {
    dialog.style.display = 'none';
  }

  function play(toBoss) {
    close();
    Forest.Game.playTestLevel(worldSelect.value, { toBoss, boss: bossSelect.value });
  }

  // Taps on the dialog mustn't reach the game underneath
  [button, dialog].forEach(element => element.addEventListener('pointerdown', event => event.stopPropagation()));
  button.addEventListener('click', () => {
    button.blur();
    open();
  });
  worldSelect.addEventListener('change', () => {
    refreshPlayLabel();
    matchBossToWorld();
  });
  cancelButton.addEventListener('click', close);
  playButton.addEventListener('click', () => play(false));
  bossButton.addEventListener('click', () => play(true));
  dialog.addEventListener('click', event => {
    if (event.target === dialog) close();
  });
})(window.Forest);

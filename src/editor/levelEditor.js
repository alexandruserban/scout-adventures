/**
 * The campaign level editor (editor.html): the campaign's levels (Forest.CampaignLevels) drawn side
 * on, to move, resize, add and remove what's in them: ground, ledges, coins, hearts, monsters,
 * spikes, the world's own trap and alien eggs, the boss arena and where the boy starts.
 *
 * Edits are kept in the browser as a draft (so nothing is lost on a reload) until SAVE writes the
 * whole campaign into src/campaign/campaignLevels.js (with the browser's File System Access: pick
 * that file once; DOWNLOAD is the fallback). PLAY TEST hands the draft to the game in a new tab
 * (index.html?campaignTest=<level>), which plays that level as it is right now.
 *
 * Positions are in world units, like the game: x along the level, y up from the grass line (0).
 */
(function (Forest) {
  const { Levels, CampaignFormat } = Forest;

  /** Shared with the game (see main.js): the levels a PLAY TEST plays. */
  const DRAFT_STORAGE_KEY = 'forest-pixel-adventure.campaignDraft';
  const FILE_NAME = 'campaignLevels.js';
  /**
   * Where the game's little server (tools/serve.js, started by tools/editor.cmd) takes the campaign
   * file to write it into the repo: the page's own server when it came from one, else the editor's
   * usual one on this computer (so SAVE works even with editor.html opened as a file).
   */
  const SAVE_PATH = 'api/campaign-levels';
  const EDITOR_SERVER = 'http://localhost:8093/';
  const saveUrls = () => (/^https?:$/.test(window.location.protocol) ? [SAVE_PATH, `${EDITOR_SERVER}${SAVE_PATH}`] : [`${EDITOR_SERVER}${SAVE_PATH}`]);
  /** Where SAVE writes, for the status line. */
  const REPO_FILE = 'src/campaign/campaignLevels.js';
  /** Pixels per world unit: the zoom. */
  const ZOOM_LEVELS = [8, 12, 16, 24, 32, 40, 48, 64];
  /** The ground's earth is drawn this deep under its grass line. */
  const EARTH_DEPTH = 3;
  /** Grab an end within this many pixels to resize instead of moving. */
  const EDGE_GRAB_PX = 7;
  const UNDO_LIMIT = 200;
  /**
   * How thick ledges are, as in the game (see Forest.Terrain and Forest.LevelScenery): an ordinary
   * ledge LEDGE_DEPTH unless its `thickness` says more; a sky island its surface, a slab of
   * `thickness` and the steps tapering away under it (ISLAND_TAPERS: width share, depth share).
   */
  const LEDGE_DEPTH = 0.45;
  const ISLAND_SURFACE_DEPTH = 0.5;
  const ISLAND_THICKNESS = 0.8;
  const ISLAND_TAPERS = [[0.78, 0.45], [0.5, 0.35]];
  const ISLAND_DEPTH_SHARE = 1 + ISLAND_TAPERS.reduce((sum, [, share]) => sum + share, 0);
  /** Where the ARENA handle sits (world units up). */
  const ARENA_HANDLE_Y = 13;
  /** The Monster Forge monsters' power never goes above this (see Forest.Levels). */
  const MAX_POWER = 10;
  const SKY_KINDS = ['nutling', 'thornback', 'gloomwing', 'jelly'];
  /** A monster's chance (percent) of stepping off its ledge, unless it has its own (see main.js). */
  const DROP_OFF_CHANCE = 30;

  const canvas = document.getElementById('canvas');
  const context = canvas.getContext('2d');
  const view = document.getElementById('view');
  const levelSelect = document.getElementById('level-select');
  const enemyKindSelect = document.getElementById('enemy-kind');
  const trapKindSelect = document.getElementById('trap-kind');
  const questItemSelect = document.getElementById('quest-item');
  const snapSelect = document.getElementById('snap');
  const propertiesElement = document.getElementById('properties');
  const levelTitle = document.getElementById('level-title');
  const levelInfo = document.getElementById('level-info');
  const statusElement = document.getElementById('status');

  const themeOf = id => Levels.themes.find(theme => theme.id === id);
  const clone = value => JSON.parse(JSON.stringify(value));
  /** World units per art pixel (message boards are drawn with the game's own art). */
  const PIXEL_SCALE = Forest.Config.PIXEL_SCALE;
  const fileLevels = () => clone((Forest.CampaignLevels && Forest.CampaignLevels.levels) || []);

  // ==========================================
  // State
  // ==========================================
  const state = {
    levels: fileLevels(),
    index: 0,
    tool: 'select',
    selection: null,
    zoom: 32,
    camX: -12, // the dome's name sign stands at the far left, behind the start
    camY: -3,
    undo: [],
    redo: [],
    drag: null,
    pointer: { x: 0, y: 0 },
    /** The mouse is over the level (a paste goes where it points). */
    pointerInside: false,
    /** What Copy took: { type, item }. It stays across levels, so things can be copied between them. */
    clipboard: null,
    message: '',
    messageClass: 'message'
  };

  /** The level being edited. */
  const level = () => state.levels[state.index];
  const theme = () => themeOf(level().world);
  const snapStep = () => Number(snapSelect.value);
  /** Snapped to the grid step (and rounded, so no 18.400000000000002). */
  const snap = value => Math.round(Math.round(value / snapStep()) * snapStep() * 1000) / 1000;

  function say(message, messageClass = 'message') {
    state.message = message;
    state.messageClass = messageClass;
    refreshStatus();
  }

  // ==========================================
  // Drafts (kept in the browser) and saving
  // ==========================================
  function fileText() {
    return CampaignFormat.toFileText({ version: (Forest.CampaignLevels && Forest.CampaignLevels.version) || 1, levels: state.levels });
  }

  /** True while there are edits the saved file doesn't have yet. */
  let savedText = CampaignFormat.toFileText({ version: (Forest.CampaignLevels && Forest.CampaignLevels.version) || 1, levels: fileLevels() });
  const isDirty = () => fileText() !== savedText;

  const { fingerprint } = CampaignFormat;

  function storeDraft() {
    try {
      localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify({ levels: state.levels, savedFingerprint: fingerprint(savedText) }));
    } catch (error) {
      say('Could not keep the draft in the browser (storage full?)', 'error');
    }
  }

  function loadDraft() {
    try {
      const draft = JSON.parse(localStorage.getItem(DRAFT_STORAGE_KEY));
      return draft && Array.isArray(draft.levels) ? draft : null;
    } catch (error) {
      return null;
    }
  }

  /**
   * Opened through the game's own little server (node tools/serve.js): it writes the campaign file
   * itself, so SAVE needs no file picker. Returns true when it did.
   */
  async function saveThroughServer(text) {
    for (const url of saveUrls()) {
      try {
        const response = await fetch(url, { method: 'PUT', headers: { 'Content-Type': 'text/plain' }, body: text });
        if (response.ok) return true;
        if (response.status !== 404) {
          say(`The server would not save: ${await response.text()}`, 'error');
          return false;
        }
      } catch (error) {
        // Not running there: try the next
      }
    }
    return false;
  }

  /** Whether SAVE can write straight into the repo (the server is up): said on the status line at the start. */
  async function checkSaveServer() {
    for (const url of saveUrls()) {
      try {
        await fetch(url, { method: 'OPTIONS' });
        say(`Save writes straight into ${REPO_FILE}.`);
        return;
      } catch (error) {
        // Not running there
      }
    }
    say('The save server is off: start the editor with tools/editor.cmd to save straight into the game.', 'error');
  }

  /**
   * The level file as it is on disk now (through the save server, or wherever the editor was
   * opened from), as the editor would write it: null when it can't be read.
   */
  async function fileOnDisk() {
    try {
      const response = await fetch(`${REPO_FILE}?t=${Date.now()}`, { cache: 'no-store' });
      if (!response.ok) return null;
      const sandbox = { Forest: {} };
      new Function('window', await response.text())(sandbox);
      const campaign = sandbox.Forest.CampaignLevels;
      if (!campaign || !Array.isArray(campaign.levels)) return null;
      return { levels: campaign.levels, text: CampaignFormat.toFileText({ version: campaign.version || 1, levels: campaign.levels }) };
    } catch (error) {
      return null; // opened as a file, or the server is off: nothing to compare with
    }
  }

  /**
   * The level file can change while the editor is open (a save from another tab, or an update from
   * outside). Then the editor's levels are out of date: PLAY TEST would play them and Save would
   * write them over the newer file. With no unsaved edits it just loads the new file; with some, it
   * asks. `forSave`: asking before a save (Cancel stops the save).
   * @returns {Promise<boolean>} false when a save should not go ahead
   */
  let isCheckingFile = false;
  async function catchUpWithFile({ forSave = false } = {}) {
    if (isCheckingFile) return true;
    isCheckingFile = true;
    try {
      const disk = await fileOnDisk();
      if (!disk || disk.text === savedText) return true;
      const keepEdits = isDirty() && !confirm(forSave
        ? 'The level file has changed since the editor loaded it. Save would overwrite those changes with your edits.\n\nOK: load the new file instead (your unsaved edits are lost).\nCancel: keep your edits and save over the file.'
        : 'The level file has changed since the editor loaded it.\n\nOK: load the new file (your unsaved edits are lost).\nCancel: keep your edits (saving them will overwrite the new file).');
      if (keepEdits) {
        savedText = disk.text; // asked once: Save now knowingly writes over it
        storeDraft();
        refreshStatus();
        return true;
      }
      state.levels = clone(disk.levels);
      savedText = disk.text;
      state.undo = [];
      state.redo = [];
      storeDraft();
      fillLevelSelect();
      goToLevel(Math.min(state.index, state.levels.length - 1), { keepCamera: true });
      say('The level file changed outside the editor: loaded the new one.');
      return !forSave;
    } finally {
      isCheckingFile = false;
    }
  }

  async function saveToFile() {
    if (!(await catchUpWithFile({ forSave: true }))) return;
    const text = fileText();
    if (await saveThroughServer(text)) {
      savedText = text;
      storeDraft();
      say(`Saved ${state.levels.length} levels into ${REPO_FILE}.`);
      refreshStatus();
      return;
    }
    // Never anywhere else: a file the browser remembered could be the wrong one
    say('NOT SAVED: the save server is off. Double-click tools/editor.cmd (it starts it), then Save again.', 'error');
    refreshStatus();
  }

  function download(text = fileText()) {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([text], { type: 'text/javascript' }));
    link.download = FILE_NAME;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  async function playTest(toBoss) {
    // Opened at once (a browser lets a click open a window only right away), pointed at the level
    // once the editor has caught up with the file
    const tab = window.open('', 'pixel-scott-test');
    await catchUpWithFile();
    storeDraft();
    const address = `index.html?campaignTest=${state.index + 1}${toBoss ? '&toBoss=1' : ''}`;
    if (tab) tab.location.href = new URL(address, window.location.href).href;
    else window.open(address, 'pixel-scott-test');
  }

  // ==========================================
  // Undo
  // ==========================================
  /** Call before changing the level: the change can then be undone. */
  function remember() {
    state.undo.push({ index: state.index, level: clone(level()) });
    if (state.undo.length > UNDO_LIMIT) state.undo.shift();
    state.redo = [];
  }

  /** After a change: keep the draft and redraw. */
  function changed() {
    storeDraft();
    refreshAll();
  }

  function undo() {
    const entry = state.undo.pop();
    if (!entry) return;
    state.redo.push({ index: entry.index, level: clone(state.levels[entry.index]) });
    state.levels[entry.index] = entry.level;
    goToLevel(entry.index, { keepCamera: entry.index === state.index });
    state.selection = null;
    changed();
  }

  function redo() {
    const entry = state.redo.pop();
    if (!entry) return;
    state.undo.push({ index: entry.index, level: clone(state.levels[entry.index]) });
    state.levels[entry.index] = entry.level;
    goToLevel(entry.index, { keepCamera: entry.index === state.index });
    state.selection = null;
    changed();
  }

  // ==========================================
  // The level's pieces
  // ==========================================
  /** The lists a selection can point into, by type. */
  const LISTS = {
    ground: 'ground', platform: 'platforms', coin: 'coins', heart: 'heartSpots',
    enemy: 'enemies', spike: 'traps', special: 'specialTraps', egg: 'eggs', sign: 'signs',
    switch: 'switches', door: 'doors', block: 'blocks', native: 'natives',
    quest: 'questItems', lamp: 'lamps'
  };
  /** The piece types that stack (a later one covers an older one, see Levels.stackOrder), by their list. */
  const STACK_TYPES = { signs: 'sign', platforms: 'platform', switches: 'switch', doors: 'door' };
  const stacksType = type => Object.values(STACK_TYPES).includes(type);

  /** Put pieces just added to the level in front of everything (a group keeps its own order). */
  function putInFront(pieces) {
    const keyOf = ({ type, item }) => (Number.isFinite(item.layer) ? item.layer : -1e6 + Levels.STACK_LISTS.indexOf(LISTS[type]) * 1e4);
    pieces.filter(({ type }) => stacksType(type)).sort((a, b) => keyOf(a) - keyOf(b)).forEach(({ item }) => {
      delete item.layer;
      item.layer = Levels.freeLayer(level());
    });
  }

  /** Pieces that stand on the ledge or ground under them (dropped onto it when let go of). */
  const STANDS = ['special', 'egg', 'sign', 'switch', 'door', 'block', 'native', 'lamp'];
  const NAMES = {
    ground: 'Ground', platform: 'Ledge', coin: 'Coin', heart: 'Heart', enemy: 'Monster', spike: 'Spikes',
    special: 'Trap', egg: 'Alien egg', sign: 'Message board', native: 'Native',
    switch: 'Switch', door: 'Gate', block: 'Crate', arena: 'Boss arena', start: 'Start',
    quest: 'Quest item', lamp: 'Lamp'
  };

  function listOf(type) {
    const key = LISTS[type];
    if (!key) return null;
    if (!level()[key]) level()[key] = [];
    return level()[key];
  }

  function selected() {
    const { selection } = state;
    if (!selection) return null;
    if (selection.type === 'arena') return level().arena;
    if (selection.type === 'start') return level();
    const list = listOf(selection.type);
    return list ? list[selection.index] : null;
  }

  // Several pieces picked together (Shift/Ctrl+click, or Shift+drag a box): state.selection is
  // { type: 'group', items: [{ type, index }, ...] }. The start and the arena never join one.
  const isGroup = () => Boolean(state.selection && state.selection.type === 'group');
  /** Every piece picked, as { type, index } (one or many; not the start or the arena). */
  function pickedPieces() {
    const { selection } = state;
    if (!selection) return [];
    if (selection.type === 'group') return selection.items;
    return LISTS[selection.type] ? [selection] : [];
  }
  const samePiece = (a, b) => a.type === b.type && a.index === b.index;
  /** Pick these pieces: none clears, one is a plain selection, more make a group. */
  function pick(items) {
    state.selection = items.length === 0 ? null : items.length === 1 ? items[0] : { type: 'group', items };
  }
  /** The box around some pieces (world units). */
  function boxAround(items) {
    const box = { left: Infinity, right: -Infinity, bottom: Infinity, top: -Infinity };
    items.forEach(({ type, item }) => {
      const own = boxOf(type, item);
      box.left = Math.min(box.left, own.left);
      box.right = Math.max(box.right, own.right);
      box.bottom = Math.min(box.bottom, own.bottom);
      box.top = Math.max(box.top, own.top);
    });
    return box;
  }
  /** Every piece whose box touches the box (world units) dragged out with Shift. */
  function piecesInBox(box) {
    const found = [];
    Object.keys(LISTS).forEach(type => {
      listOf(type).forEach((item, index) => {
        const own = boxOf(type, item);
        if (own.right >= box.left && own.left <= box.right && own.top >= box.bottom && own.bottom <= box.top) found.push({ type, index });
      });
    });
    return found;
  }
  /** Move a piece by (dx, dy), keeping its shape (traps keep their height above what they stand on). */
  function shiftPiece(type, item, dx, dy) {
    if (type === 'ground') {
      item[0] += dx;
      item[1] += dx;
      item[2] = (item[2] || 0) + dy;
    } else if (type === 'spike') {
      const top = trapTop(item, item.x + item.width / 2);
      item.x += dx;
      item.y = top + dy;
      delete item.height;
    } else if (STANDS.includes(type)) {
      const top = trapTop(item);
      item.x += dx;
      item.y = top + dy;
      delete item.height;
    } else if (type === 'enemy') {
      const top = enemyTop(item);
      item.x += dx;
      item.y = top + dy;
    } else {
      item.x += dx;
      item.y += dy;
    }
    const round = value => Math.round(value * 1000) / 1000;
    if (type === 'ground') [item[0], item[1], item[2]] = [round(item[0]), round(item[1]), round(item[2])];
    else [item.x, item.y] = [round(item.x), round(item.y)];
  }

  /** Ground whose sides and inside can be walked through (only its top is solid). */
  const isWalkThrough = segment => Boolean(segment[3] && segment[3].walkThrough);

  /** The highest grass line under x (null over a pit). */
  function groundTopAt(x) {
    let top = null;
    level().ground.forEach(([left, right, height = 0]) => {
      if (x >= left && x <= right && (top === null || height > top)) top = height;
    });
    return top;
  }

  /** The highest surface (ground or ledge top) at x below y, for hearts. */
  function surfaceBelow(x, y) {
    let best = groundTopAt(x);
    level().platforms.forEach(platform => {
      if (x >= platform.x && x <= platform.x + platform.width && platform.y <= y + 0.3 && (best === null || platform.y > best)) best = platform.y;
    });
    return best === null ? 0 : best;
  }

  /**
   * The surfaces a monster can stand on at x, lowest first: the ground and every solid ledge
   * (moving ones too, where they start; bouncy and crumbling ones can't carry one, as in the game).
   */
  function standingSurfacesAt(x) {
    const tops = [];
    const ground = groundTopAt(x);
    if (ground !== null) tops.push(ground);
    level().platforms.forEach(platform => {
      if (platform.bouncy || platform.crumble) return;
      if (x >= platform.x && x <= platform.x + platform.width) tops.push(platform.y);
    });
    return [...new Set(tops)].sort((a, b) => a - b);
  }

  /** Where a monster dropped at (x, y) stands: the highest surface at or just below y (the ground over nothing). */
  function standingTopBelow(x, y) {
    const below = standingSurfacesAt(x).filter(top => top <= y + 0.3);
    if (below.length) return below[below.length - 1];
    return groundTopAt(x) ?? 0;
  }

  /** Where a trap or egg stands: the surface it was put on (`y`), or the ground under it (older entries). */
  const trapTop = (item, x = item.x) => (Number.isFinite(item.y) ? item.y : groundTopAt(x) ?? 0);
  /**
   * This level's traps hang from above (the dungeon's axes): they stay wherever they're put, in the
   * air too. Their `y` is still the floor under the blade; what's shown and grabbed is the blade at
   * the bottom of its swing, HANG_LOW above that.
   */
  const trapsHang = (kind = theme().trap) => Levels.HANGING_TRAPS.includes(kind);
  /** Which trap a trap spot is: its own `kind` (borrowed from another world) or its world's. */
  const trapKind = spot => Levels.trapKindOf(theme(), spot);
  const trapHangs = spot => trapsHang(trapKind(spot));
  /**
   * The Mothership's UFO floats over the floor (see Levels.FLOATING_TRAPS): its usual height over
   * the floor under it, or 0 for traps that don't float. Set higher, it stays up there.
   */
  const floatHeightOf = spot => (Levels.FLOATING_TRAPS || {})[trapKind(spot)] || 0;
  const trapFloats = spot => floatHeightOf(spot) > 0;
  /** The floor under a floating trap, and where its saucer is: where it was set, or its usual height over that floor. */
  const floatFloor = spot => standingTopBelow(spot.x, trapTop(spot));
  const saucerTop = spot => Math.max(trapTop(spot), floatFloor(spot) + floatHeightOf(spot));
  /** A floating trap no higher than its usual height goes back on the floor (it floats at the usual height). */
  function settleFloat(item) {
    const floor = floatFloor(item);
    if (trapTop(item) <= floor + floatHeightOf(item) + 0.01) item.y = floor;
    delete item.height;
  }
  const UFO_HALF = 0.8;
  const UFO_TALL = 0.9;
  const HANG_LOW = Levels.PENDULUM.pivotHeight - Levels.PENDULUM.length;
  const BLADE_HALF = 0.6;
  /** The start's height: where it was put, or the ground there. */
  const startTop = lv => (Number.isFinite(lv.playerStartY) ? lv.playerStartY : groundTopAt(lv.playerStartX ?? 2) ?? 0);

  /** The next surface a trap can stand on above (direction > 0) or below the height `top` at x. */
  function nextSurface(x, top, direction) {
    const tops = standingSurfacesAt(x);
    const next = direction > 0 ? tops.find(other => other > top + 0.01) : [...tops].reverse().find(other => other < top - 0.01);
    return next !== undefined ? next : top;
  }

  /** The moving ledge a monster will land on and ride, or null (it lands on a still one, or the ground). */
  function ridesMovingLedge(enemy) {
    if (enemy.allowLedges === false) return null;
    const top = enemyTop(enemy);
    let best = null;
    level().platforms.forEach(platform => {
      if (platform.bouncy || platform.crumble) return;
      if (enemy.x < platform.x || enemy.x > platform.x + platform.width || platform.y > top + 0.3) return;
      if (!best || platform.y > best.y) best = platform;
    });
    const ground = groundTopAt(enemy.x);
    return best && best.move && (ground === null || best.y > ground) ? best : null;
  }

  /** A monster's height: where it was put, or (older entries) the ground under it. */
  const enemyTop = enemy => (Number.isFinite(enemy.y) ? enemy.y : groundTopAt(enemy.x) ?? 0);

  /** How far down from its top a ledge reaches. */
  function ledgeDepth(platform) {
    if (platform.island) return ISLAND_SURFACE_DEPTH + (platform.thickness ?? ISLAND_THICKNESS) * ISLAND_DEPTH_SHARE;
    return LEDGE_DEPTH;
  }


  /** Ledges that can be made thick (look like the ground): not bouncy or crumbling ones (moving ones can). */
  const canBeThick = platform => !platform.bouncy && !platform.crumble;
  /** Trampolines in the editor, by how bouncy they are (1 to 3). */
  const BOUNCE_COLORS = ['#ff7ad9', '#ffb340', '#ff5a3a'];

  /** The box (world units) a piece takes up, for clicking and outlining it. */
  function boxOf(type, item) {
    const ground = x => groundTopAt(x) ?? 0;
    switch (type) {
      case 'ground': return { left: item[0], right: item[1], bottom: Math.min(0, item[2] || 0) - EARTH_DEPTH, top: item[2] || 0 };
      case 'platform': return { left: item.x, right: item.x + item.width, bottom: item.y - ledgeDepth(item), top: item.y + 0.05 };
      case 'coin': return { left: item.x - 0.25, right: item.x + 0.25, bottom: item.y - 0.25, top: item.y + 0.25 };
      case 'heart': return { left: item.x - 0.3, right: item.x + 0.3, bottom: item.y + 0.3, top: item.y + 0.9 };
      case 'enemy': return { left: item.x - 0.5, right: item.x + 0.5, bottom: enemyTop(item), top: enemyTop(item) + 1 };
      case 'spike': return { left: item.x, right: item.x + item.width, bottom: trapTop(item, item.x + item.width / 2), top: trapTop(item, item.x + item.width / 2) + 0.5 };
      case 'special':
        if (trapHangs(item)) {
          const blade = trapTop(item) + HANG_LOW;
          return { left: item.x - BLADE_HALF, right: item.x + BLADE_HALF, bottom: blade - BLADE_HALF, top: blade + BLADE_HALF };
        }
        if (trapFloats(item)) return { left: item.x - UFO_HALF, right: item.x + UFO_HALF, bottom: saucerTop(item), top: saucerTop(item) + UFO_TALL };
        return { left: item.x - 0.45, right: item.x + 0.45, bottom: trapTop(item), top: trapTop(item) + 1.4 };
      case 'egg': return { left: item.x - 0.35, right: item.x + 0.35, bottom: trapTop(item), top: trapTop(item) + 0.9 };
      case 'native': return { left: item.x - 0.4, right: item.x + 0.4, bottom: trapTop(item), top: trapTop(item) + 1.45 };
      case 'quest': return { left: item.x - 0.35, right: item.x + 0.35, bottom: item.y - 0.35, top: item.y + 0.35 };
      case 'lamp': {
        const isBrazier = level().world === 'dungeon';
        return { left: item.x - (isBrazier ? 0.6 : 0.3), right: item.x + (isBrazier ? 0.6 : 0.3), bottom: trapTop(item), top: trapTop(item) + (isBrazier ? 1.5 : 1.1) };
      }
      case 'sign': {
        const size = signSize(item);
        return { left: item.x - size.width / 2, right: item.x + size.width / 2, bottom: trapTop(item), top: trapTop(item) + size.height };
      }
      case 'switch':
      case 'door':
      case 'block': return puzzleBox(type, item, trapTop(item));
      case 'start': return { left: (item.playerStartX ?? 2) - 0.35, right: (item.playerStartX ?? 2) + 0.35, bottom: startTop(item), top: startTop(item) + 1.3 };
      case 'arena': return { left: item.start, right: item.end, bottom: ARENA_HANDLE_Y, top: ARENA_HANDLE_Y + 0.8 };
      default: return null;
    }
  }

  /** What's under a world point: the small things always in front first, then the stack from the front. */
  function hitTest(x, y) {
    const inside = box => box && x >= box.left && x <= box.right && y >= box.bottom && y <= box.top;
    const order = ['coin', 'quest', 'heart', 'lamp', 'switch', 'enemy', 'native', 'egg', 'block', 'special', 'spike'];
    for (const type of order) {
      const list = listOf(type);
      for (let i = list.length - 1; i >= 0; i--) {
        if (type === 'switch' && list[i].kind !== 'button') continue; // levers are in the stack
        if (inside(boxOf(type, list[i]))) return { type, index: i };
      }
    }
    if (inside(boxOf('start', level()))) return { type: 'start' };
    if (inside(boxOf('arena', level().arena))) return { type: 'arena' };
    const stack = Levels.stackOrder(level(), theme().theme);
    for (let i = stack.length - 1; i >= 0; i--) {
      const type = STACK_TYPES[stack[i].list];
      if (inside(boxOf(type, stack[i].piece))) return { type, index: stack[i].index };
    }
    // What's left: the treetops' islands (far behind the rest)
    const platforms = listOf('platform');
    for (let i = platforms.length - 1; i >= 0; i--) if (inside(boxOf('platform', platforms[i]))) return { type: 'platform', index: i };
    const ground = listOf('ground');
    // The highest stretch wins where hills overlap
    let best = null;
    ground.forEach((segment, i) => {
      if (inside(boxOf('ground', segment)) && (!best || (segment[2] || 0) > (ground[best.index][2] || 0))) best = { type: 'ground', index: i };
    });
    return best;
  }

  // ==========================================
  // Drawing
  // ==========================================
  function resize() {
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(view.clientWidth * ratio);
    canvas.height = Math.round(view.clientHeight * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    draw();
  }

  const width = () => view.clientWidth;
  const height = () => view.clientHeight;
  const toScreenX = x => (x - state.camX) * state.zoom;
  const toScreenY = y => height() - (y - state.camY) * state.zoom;
  const toWorldX = px => px / state.zoom + state.camX;
  const toWorldY = py => (height() - py) / state.zoom + state.camY;

  function rect(left, bottom, right, top, fill, stroke) {
    const x = toScreenX(left);
    const y = toScreenY(top);
    const w = (right - left) * state.zoom;
    const h = (top - bottom) * state.zoom;
    if (fill) {
      context.fillStyle = fill;
      context.fillRect(x, y, w, h);
    }
    if (stroke) {
      context.strokeStyle = stroke;
      context.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    }
  }

  function text(label, x, y, color = '#e6edf3', align = 'center', size = 11) {
    context.fillStyle = color;
    context.font = `${size}px system-ui, sans-serif`;
    context.textAlign = align;
    context.fillText(label, toScreenX(x), toScreenY(y));
  }

  /** Creature pictures, painted once from their pixel art. */
  const pictures = new Map();
  function pictureOf(kind) {
    if (pictures.has(kind)) return pictures.get(kind);
    let picture = null;
    const art = Forest.SkyCreatureSprites && Forest.SkyCreatureSprites.creatures[kind];
    if (art) {
      const rows = art.frames.walk1 || art.frames.hop1 || Object.values(art.frames)[0];
      const picked = Array.isArray(rows) ? rows : rows.rows;
      if (picked) {
        picture = document.createElement('canvas');
        picture.width = Math.max(...picked.map(row => row.length));
        picture.height = picked.length;
        const paint = picture.getContext('2d');
        picked.forEach((row, y) => [...row].forEach((code, x) => {
          if (!art.palette[code]) return;
          paint.fillStyle = art.palette[code];
          paint.fillRect(x, y, 1, 1);
        }));
      }
    }
    pictures.set(kind, picture);
    return picture;
  }

  function drawGrid() {
    const left = Math.floor(toWorldX(0));
    const right = Math.ceil(toWorldX(width()));
    const bottom = Math.floor(toWorldY(height()));
    const top = Math.ceil(toWorldY(0));
    for (let x = left; x <= right; x++) {
      context.strokeStyle = x % 10 === 0 ? '#34404f' : x % 5 === 0 ? '#262f3b' : '#1d242e';
      context.beginPath();
      context.moveTo(toScreenX(x) + 0.5, 0);
      context.lineTo(toScreenX(x) + 0.5, height());
      context.stroke();
      if (x % 10 === 0) text(String(x), x, top - 0.6, '#5c6b7c', 'left');
    }
    for (let y = bottom; y <= top; y++) {
      context.strokeStyle = y === 0 ? '#3d5a3d' : y % 5 === 0 ? '#262f3b' : '#1d242e';
      context.beginPath();
      context.moveTo(0, toScreenY(y) + 0.5);
      context.lineTo(width(), toScreenY(y) + 0.5);
      context.stroke();
    }
  }

  /** The checkpoint flag's picture, painted once. */
  let checkpointPicture = null;

  function drawArena() {
    const { arena } = level();
    rect(arena.start, -EARTH_DEPTH, arena.end, ARENA_HANDLE_Y + 0.8, 'rgba(200, 60, 60, 0.08)');
    rect(arena.start, ARENA_HANDLE_Y, arena.end, ARENA_HANDLE_Y + 0.8, 'rgba(200, 60, 60, 0.45)');
    text('BOSS ARENA (drag to move)', (arena.start + arena.end) / 2, ARENA_HANDLE_Y + 0.25);
    const bossX = arena.start + Levels.BOSS_OFFSET;
    const boss = theme().boss;
    const picture = boss ? pictureOf(boss.kind) : null;
    // About as tall as in the game: its picture's pixels, at a creature's usual scale, times its size
    const bossScale = level().bossSize ?? (boss ? boss.sizeScale : 1);
    const size = picture ? (picture.height / 16) * 0.8 * bossScale : 2.2;
    if (picture) {
      context.globalAlpha = 0.6;
      context.imageSmoothingEnabled = false;
      const h = size * state.zoom;
      const w = (picture.width / picture.height) * h;
      context.drawImage(picture, toScreenX(bossX) - w / 2, toScreenY(size), w, h);
      context.globalAlpha = 1;
    }
    text(boss ? boss.name : 'BOSS', bossX, size + 0.4, '#ff9a9a');
  }

  function drawGround() {
    level().ground.forEach(segment => {
      const [left, right, h = 0] = segment;
      if (isWalkThrough(segment)) {
        // Open inside: a see-through body with dashed sides, only the top is solid
        rect(left, Math.min(0, h) - EARTH_DEPTH, right, h, 'rgba(90, 58, 34, 0.45)');
        context.setLineDash([5, 4]);
        context.strokeStyle = '#a77a52';
        context.beginPath();
        [left, right].forEach(x => {
          context.moveTo(toScreenX(x) + 0.5, toScreenY(h));
          context.lineTo(toScreenX(x) + 0.5, toScreenY(Math.min(0, h) - EARTH_DEPTH));
        });
        context.stroke();
        context.setLineDash([]);
        rect(left, h - 0.18, right, h, '#4fa354');
        return;
      }
      rect(left, Math.min(0, h) - EARTH_DEPTH, right, h, '#5a3a22');
      // Sticky (caramel) ground: no jumping off it (see Forest.Impediments caramel)
      const sticky = Boolean(segment[3] && segment[3].sticky);
      rect(left, h - 0.18, right, h, sticky ? '#d99a3a' : '#4fa354');
      if (sticky) text('STICKY', (left + right) / 2, h + 0.2, '#ffcf8a', 'center', 10);
    });
  }

  /** A ledge at its real thickness: a sky island as a slab with steps tapering away underneath. */
  function drawLedgeBody(platform, left, top, fill) {
    const span = platform.width;
    if (!platform.island) {
      rect(left, top - ledgeDepth(platform), left + span, top, fill);
      rect(left, top - Math.min(0.12, ledgeDepth(platform)), left + span, top, 'rgba(255, 255, 255, 0.25)');
      return;
    }
    const slab = platform.thickness ?? ISLAND_THICKNESS;
    let bottom = top - ISLAND_SURFACE_DEPTH - slab;
    rect(left, bottom, left + span, top, fill);
    rect(left, top - 0.15, left + span, top, 'rgba(255, 255, 255, 0.25)');
    const center = left + span / 2;
    ISLAND_TAPERS.forEach(([share, depthShare]) => {
      const stepDepth = slab * depthShare;
      rect(center - (span * share) / 2, bottom - stepDepth, center + (span * share) / 2, bottom, fill);
      bottom -= stepDepth;
    });
  }

  /**
   * Ledges, message boards, levers and gates, the one at the back first, as the game stacks them
   * (see Levels.stackOrder): a piece put in later covers the older ones.
   */
  function drawStack() {
    const lv = level();
    const themeName = theme().theme;
    // The treetops' sky islands are branches far behind everything else
    (lv.platforms || []).forEach(platform => {
      if (platform.island && themeName === 'treetops') drawPlatform(platform);
    });
    // The dome's name sign the game puts up at the start (turned off with "dome's name sign"):
    // shown as it will be, at the back; it isn't moved or edited here
    const dome = Levels.domeSign(lv, theme().name);
    if (dome) {
      drawSign(dome, dome.height);
      text("dome's name (automatic)", dome.x, dome.height - 0.45, '#ffcf5a', 'center', 10);
    }
    // The "BOSS AHEAD!" sign the game puts just before the arena (turned off with "'boss ahead' sign")
    const boss = Levels.bossSign(lv);
    if (boss) {
      drawSign(boss, boss.height);
      text('boss sign (automatic)', boss.x, boss.height - 0.45, '#ffcf5a', 'center', 10);
    }
    // The checkpoint flag the game puts up halfway (turned off with "checkpoint flag")
    const flag = Levels.checkpoint(lv);
    if (flag) {
      checkpointPicture = checkpointPicture || Forest.Checkpoint.picture();
      const pixel = state.zoom * PIXEL_SCALE * Forest.Checkpoint.SCALE;
      context.imageSmoothingEnabled = false;
      context.drawImage(checkpointPicture, toScreenX(flag.x) - 4 * pixel, toScreenY(flag.height) - checkpointPicture.height * pixel,
        checkpointPicture.width * pixel, checkpointPicture.height * pixel);
      text('checkpoint (automatic)', flag.x, flag.height - 0.45, '#ffcf5a', 'center', 10);
    }
    Levels.stackOrder(lv, themeName).forEach(({ list, piece }) => {
      if (list === 'signs') drawSignPiece(piece);
      else if (list === 'platforms') drawPlatform(piece);
      else if (list === 'switches') drawSwitch(piece);
      else drawDoor(piece);
    });
  }

  function drawPlatform(platform) {
    let fill = '#c8a070';
    if (platform.island) fill = '#7c8aa8';
    if (platform.arenaLedge) fill = '#b07ad8';
    if (platform.crumble) fill = '#d8884a';
    if (platform.bouncy) fill = BOUNCE_COLORS[(platform.bounce || 1) - 1] || BOUNCE_COLORS[0];
    drawLedgeBody(platform, platform.x, platform.y, fill);
    // Story ledges: fake (a hallucination), glitching or shattering on the beat (see Forest.Impediments)
    const story = ['fake', 'glitch', 'shatter', 'shade'].filter(key => platform[key]);
    if (story.length) text(story.join(' + ').toUpperCase(), platform.x + platform.width / 2, platform.y + 0.35, '#ff9af0', 'center', 10);
    if (platform.bouncy && platform.bounce > 1) text(`x${platform.bounce}`, platform.x + platform.width / 2, platform.y + 0.15, fill, 'center', Math.max(9, state.zoom * 0.4));
    if (platform.move) {
      const { dx = 0, dy = 0, rise } = platform.move;
      const toX = platform.x + dx;
      const toY = platform.y + (rise !== undefined ? rise : dy);
      context.setLineDash([4, 3]);
      rect(toX, toY - ledgeDepth(platform), toX + platform.width, toY, null, fill);
      context.setLineDash([]);
      context.strokeStyle = fill;
      context.beginPath();
      context.moveTo(toScreenX(platform.x + platform.width / 2), toScreenY(platform.y));
      context.lineTo(toScreenX(toX + platform.width / 2), toScreenY(toY));
      context.stroke();
      if (platform.move.wait) text(`waits ${platform.move.wait}s`, platform.x + platform.width / 2, platform.y - 0.55, fill, 'center', 10);
    }
  }

  function drawThings() {
    const ground = x => groundTopAt(x) ?? 0;
    const lv = level();
    (lv.traps || []).forEach(trap => {
      const top = trapTop(trap, trap.x + trap.width / 2);
      drawDropLine(trap.x + trap.width / 2, top);
      context.fillStyle = '#c3ccd6';
      const count = Math.max(1, Math.round(trap.width / 0.4));
      for (let i = 0; i < count; i++) {
        const left = trap.x + (trap.width * i) / count;
        const right = left + trap.width / count;
        context.beginPath();
        context.moveTo(toScreenX(left), toScreenY(top));
        context.lineTo(toScreenX((left + right) / 2), toScreenY(top + 0.5));
        context.lineTo(toScreenX(right), toScreenY(top));
        context.fill();
      }
    });
    (lv.specialTraps || []).forEach(spot => {
      const top = trapTop(spot);
      // A trap borrowed from another world says which it is
      const borrowed = spot.kind && spot.kind !== theme().trap;
      if (trapHangs(spot)) {
        drawHangingTrap(spot.x, top);
        if (borrowed) text(spot.kind, spot.x, top + HANG_LOW - BLADE_HALF - 0.45, '#ffcf5a', 'center', 10);
        return;
      }
      if (trapFloats(spot)) {
        // The UFO where it is in the game, its tractor beam down to the floor
        const floor = floatFloor(spot);
        const saucer = saucerTop(spot);
        rect(spot.x - 0.5, floor, spot.x + 0.5, saucer, 'rgba(154, 255, 74, 0.18)', 'rgba(154, 255, 74, 0.5)');
        rect(spot.x - UFO_HALF, saucer, spot.x + UFO_HALF, saucer + UFO_TALL, 'rgba(255, 150, 40, 0.5)', '#ff9628');
        text('🛸', spot.x, saucer + 0.3, '#fff', 'center', Math.max(9, state.zoom * 0.45));
        if (borrowed) text(spot.kind, spot.x, saucer + UFO_TALL + 0.35, '#ffcf5a', 'center', 10);
        return;
      }
      drawDropLine(spot.x, top);
      rect(spot.x - 0.45, top, spot.x + 0.45, top + 1.4, 'rgba(255, 150, 40, 0.5)', '#ff9628');
      text('⚠', spot.x, top + 0.55, '#fff', 'center', Math.max(9, state.zoom * 0.45));
      if (borrowed) text(spot.kind, spot.x, top + 1.75, '#ffcf5a', 'center', 10);
    });
    (lv.eggs || []).forEach(egg => {
      const top = trapTop(egg);
      drawDropLine(egg.x, top);
      context.fillStyle = '#7ac84a';
      context.beginPath();
      context.ellipse(toScreenX(egg.x), toScreenY(top + 0.45), 0.33 * state.zoom, 0.45 * state.zoom, 0, 0, Math.PI * 2);
      context.fill();
    });
    // The first natives' ground, where the game lets no monster come or attack
    const haven = Forest.Natives.havenOf(lv, lv.natives);
    if (haven) {
      rect(haven.left, haven.top, haven.right, haven.top + 2.6, 'rgba(110, 230, 140, 0.13)');
      text('SAFE: no monsters here', (haven.left + haven.right) / 2, haven.top + 2.75, '#9affb0', 'center', 10);
    }
    (lv.natives || []).forEach((native, index) => drawNative(native, index));
    // The story's pieces: lamps for dark domes, and the quest's items (see Forest.Quests)
    context.imageSmoothingEnabled = false;
    (lv.lamps || []).forEach(lamp => {
      const top = trapTop(lamp);
      drawDropLine(lamp.x, top);
      // (The dungeon's lights are its braziers)
      const isBrazier = lv.world === 'dungeon';
      const picture = isBrazier ? puzzlePicture('brazier', () => Forest.LevelSprites.createBrazier()) : Forest.QuestArt.canvas('lamp');
      const unit = (state.zoom / 16) * (isBrazier ? 1.4 : 1.3);
      context.drawImage(picture, toScreenX(lamp.x) - (picture.width * unit) / 2, toScreenY(top) - picture.height * unit, picture.width * unit, picture.height * unit);
    });
    const quest = lv.quest || {};
    (lv.questItems || []).forEach(spot => {
      const key = spot.item || quest.item || (quest.kind === 'rescue' ? 'kiss' : 'spice');
      const picture = Forest.QuestArt.canvas(key);
      // (Big ones, like the hammer robot, at their size in the game)
      // (The robot's picture has room round it for its raised hammer)
      const art = Forest.QuestArt.ITEMS[key];
      const h = (art && art.still ? (picture.height / 16) * art.scale : 0.6) * state.zoom;
      const w = (picture.width / picture.height) * h;
      context.drawImage(picture, toScreenX(spot.x) - w / 2, toScreenY(spot.y) - h / 2, w, h);
      if (!lv.quest) text('no quest!', spot.x, spot.y + 0.5, '#ff5a5a', 'center', 10);
    });
    const isMet = monsterMet();
    (lv.enemies || []).forEach(enemy => {
      const top = enemyTop(enemy);
      // Above a ledge or the ground: a dotted line shows where it will land in the game
      // (Not allowed on ledges: it drops all the way to the ground)
      const landing = enemy.allowLedges === false ? groundTopAt(enemy.x) ?? 0 : standingTopBelow(enemy.x, top);
      if (top - landing > 0.05) {
        context.setLineDash([3, 3]);
        context.strokeStyle = '#9ad0ff';
        context.beginPath();
        context.moveTo(toScreenX(enemy.x) + 0.5, toScreenY(top));
        context.lineTo(toScreenX(enemy.x) + 0.5, toScreenY(landing));
        context.moveTo(toScreenX(enemy.x - 0.4), toScreenY(landing) + 0.5);
        context.lineTo(toScreenX(enemy.x + 0.4), toScreenY(landing) + 0.5);
        context.stroke();
        context.setLineDash([]);
      }
      const picture = pictureOf(enemy.kind);
      if (picture) {
        context.imageSmoothingEnabled = false;
        const h = 0.95 * state.zoom;
        const w = (picture.width / picture.height) * h;
        context.drawImage(picture, toScreenX(enemy.x) - w / 2, toScreenY(top + 0.95), w, h);
      } else {
        const color = enemy.kind === 'mushroom' ? '#e0442f' : '#a066e0';
        context.fillStyle = color;
        context.beginPath();
        context.arc(toScreenX(enemy.x), toScreenY(top + 0.45), 0.42 * state.zoom, 0, Math.PI * 2);
        context.fill();
        text(enemy.kind === 'mutant' ? `M${enemy.power || ''}${(enemy.abilities && enemy.abilities.length) || enemy.movement ? '✦' : ''}` : enemy.kind[0].toUpperCase(), enemy.x, top + 0.3, '#fff', 'center', Math.max(9, state.zoom * 0.4));
      }
      if (!Number.isFinite(enemy.y) && enemy.allowLedges) text('↑', enemy.x + 0.45, top + 0.9, '#9ad0ff');
      // From a world still to come: in the game it's swapped for this world's own creature
      if (!isMet(enemy.kind)) text('not met yet', enemy.x, top + 1.25, '#ff5a5a', 'center', 10);
    });
    (lv.heartSpots || []).forEach(spot => text('♥', spot.x, spot.y + 0.35, '#ff5a72', 'center', Math.max(10, state.zoom * 0.6)));
    context.fillStyle = '#ffd84a';
    (lv.coins || []).forEach(coin => {
      context.beginPath();
      context.arc(toScreenX(coin.x), toScreenY(coin.y), Math.max(2, 0.2 * state.zoom), 0, Math.PI * 2);
      context.fill();
    });
    // Where the boy starts
    const startX = lv.playerStartX ?? 2;
    const top = startTop(lv);
    rect(startX - 0.3, top, startX + 0.3, top + 1.3, '#4f8ad8', '#9ad0ff');
    text('START', startX, top + 1.5, '#9ad0ff');
  }

  function drawSelection() {
    if (isGroup()) {
      context.lineWidth = 2;
      state.selection.items.forEach(({ type, index }) => {
        const box = boxOf(type, listOf(type)[index]);
        rect(box.left - 0.05, box.bottom - 0.05, box.right + 0.05, box.top + 0.05, null, '#ffffff');
      });
      context.lineWidth = 1;
    }
    // The box being dragged out with Shift
    const { drag } = state;
    if (drag && drag.mode === 'box') {
      context.setLineDash([4, 3]);
      rect(Math.min(drag.startX, drag.x), Math.min(drag.startY, drag.y), Math.max(drag.startX, drag.x), Math.max(drag.startY, drag.y), 'rgba(120, 190, 255, 0.12)', '#9ad0ff');
      context.setLineDash([]);
    }
    const item = selected();
    if (!item) return;
    const box = boxOf(state.selection.type, item);
    context.lineWidth = 2;
    rect(box.left - 0.05, box.bottom - 0.05, box.right + 0.05, box.top + 0.05, null, '#ffffff');
    context.lineWidth = 1;
  }

  function draw() {
    context.fillStyle = '#10141a';
    context.fillRect(0, 0, width(), height());
    if (!level()) return;
    drawGrid();
    drawArena();
    drawGround();
    drawStack();
    drawPuzzles();
    drawThings();
    drawSelection();
  }

  // ==========================================
  // The side panel and status line
  // ==========================================
  function refreshLevelPanel() {
    const lv = level();
    const th = theme();
    levelTitle.textContent = `${state.index + 1}. ${th.icon} ${th.name}`;
    const count = key => (lv[key] || []).length;
    levelInfo.innerHTML = `World: <b>${lv.world}</b> &middot; trap: ${th.trap || 'none'}<br>`
      + `Boss: ${th.boss ? th.boss.name : 'none'}<br>`
      + `${count('platforms')} ledges &middot; ${count('enemies')} monsters &middot; ${count('coins')} coins<br>`
      + `${count('traps')} spikes &middot; ${count('specialTraps')} traps &middot; ${count('heartSpots')} hearts${th.eggs ? ` &middot; ${count('eggs')} eggs` : ''}<br>`
      + `${count('natives')} natives (${Forest.Natives.tribeOf(lv.world).tribe})`;
    document.getElementById('tool-special').disabled = !Levels.TRAP_KINDS.length;
    document.getElementById('tool-egg').disabled = !th.eggs;
  }

  // ==========================================
  // The level's place in the campaign and its story text
  // ==========================================
  const storyStartInput = document.getElementById('story-start');
  const storyEndInput = document.getElementById('story-end');

  /** A recorded voice for this level's start or end page (see Forest.StoryVoices): its words are what the page shows. */
  function voiceFor(part) {
    const voice = (Forest.StoryVoices || {})[`${part}-${state.index + 1}`];
    return voice && Array.isArray(voice.paragraphs) && voice.paragraphs.length ? voice : null;
  }

  /** The story the game builds for this level (its place, its world, the world before it, its boss). */
  function usualStory() {
    const position = state.index;
    const total = state.levels.length;
    const previous = position > 0 ? state.levels[position - 1].world : null;
    const boss = theme().boss;
    return {
      storyStart: Forest.Story.levelStart({ position, total, worldId: level().world, previousWorldId: previous }),
      storyEnd: Forest.Story.levelEnd({ position, total, worldId: level().world, bossName: boss ? boss.name : '' })
    };
  }

  const toParagraphs = text => text.split(/\n\s*\n/).map(part => part.trim()).filter(Boolean);
  const fromParagraphs = list => (Array.isArray(list) ? list : []).join('\n\n');

  function refreshStoryPanel() {
    const usual = usualStory();
    [[storyStartInput, 'storyStart', 'start'], [storyEndInput, 'storyEnd', 'end']].forEach(([input, key, part]) => {
      // A recorded page shows its level folder's .md text (change it there, then run tools/storyVoice.py)
      const voice = voiceFor(part);
      input.disabled = Boolean(voice);
      input.title = voice ? `🔊 Read aloud from ${voice.src}: the page shows these words.` : '';
      if (voice) {
        input.value = '';
        input.placeholder = fromParagraphs([`🔊 RECORDED (${voice.src})`, ...voice.paragraphs]);
        return;
      }
      if (document.activeElement !== input) input.value = fromParagraphs(level()[key]);
      // An empty end box means no end page: the portal goes straight to the map
      input.placeholder = key === 'storyEnd' ? (state.index === state.levels.length - 1 ? 'Empty: the final scene plays without words.' : 'Empty: no end page (through the portal, straight to the map).') : fromParagraphs(usual[key]);
    });
    // After the last level there's no end page and no map: its end text opens the final scene
    const isLast = state.index === state.levels.length - 1;
    document.getElementById('story-end-label').textContent = isLast
      ? 'Text that opens the final scene (after the last portal: Scott under the apple tree, on a planet that is really a sphere dome)'
      : 'Text at the end (after the portal, before the map)';
    document.getElementById('btn-level-earlier').disabled = state.index === 0;
    document.getElementById('btn-level-later').disabled = state.index === state.levels.length - 1;
  }

  /** Keep what's typed in a story box (empty: the usual story). Undoable. */
  function setStory(key, text) {
    const paragraphs = toParagraphs(text);
    const before = JSON.stringify(level()[key] || []);
    if (JSON.stringify(paragraphs) === before) return;
    edit(() => {
      if (paragraphs.length) level()[key] = paragraphs;
      else delete level()[key];
    });
  }

  /**
   * Swap this level with the one before (-1) or after (+1) it. Undo steps follow the levels to
   * their new places; moving it back undoes the move itself.
   */
  function moveLevel(direction) {
    const from = state.index;
    const to = from + direction;
    if (to < 0 || to >= state.levels.length) return;
    [state.levels[from], state.levels[to]] = [state.levels[to], state.levels[from]];
    [...state.undo, ...state.redo].forEach(entry => {
      if (entry.index === from) entry.index = to;
      else if (entry.index === to) entry.index = from;
    });
    fillLevelSelect();
    goToLevel(to, { keepCamera: true });
    storeDraft();
    say(`Moved to place ${to + 1} of ${state.levels.length}. Save to keep the new order.`);
  }

  function field(label, input) {
    const row = document.createElement('label');
    row.className = 'field';
    const name = document.createElement('span');
    name.textContent = label;
    row.append(name, input);
    return row;
  }

  /** Apply a change to the selection (undoable). */
  function edit(apply) {
    remember();
    apply();
    tidyPuzzleLinks(level());
    changed();
  }

  function numberInput(value, onChange, step = 0.1) {
    const input = document.createElement('input');
    input.type = 'number';
    input.step = String(step);
    input.value = String(value);
    input.addEventListener('change', () => {
      const number = Number(input.value);
      if (Number.isFinite(number)) edit(() => onChange(number));
    });
    return input;
  }

  function checkbox(value, onChange) {
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = Boolean(value);
    input.addEventListener('change', () => edit(() => onChange(input.checked)));
    return input;
  }

  function kindSelect(value, onChange) {
    const select = document.createElement('select');
    enemyKinds().forEach(kind => select.add(new Option(kind, kind)));
    // One from a world still to come keeps its own name in the list (so it can be changed)
    if (!enemyKinds().includes(value)) select.add(new Option(`${value} (not met yet)`, value), 0);
    select.value = value;
    select.addEventListener('change', () => edit(() => onChange(select.value)));
    return select;
  }

  function refreshProperties() {
    propertiesElement.innerHTML = '';
    if (isGroup()) {
      const counts = {};
      state.selection.items.forEach(({ type }) => { counts[type] = (counts[type] || 0) + 1; });
      const title = document.createElement('div');
      title.innerHTML = `<b>${state.selection.items.length} pieces</b><br>`
        + Object.entries(counts).map(([type, count]) => `${count} × ${NAMES[type]}`).join('<br>')
        + '<br><br>Drag, arrows, Ctrl+C / Ctrl+X / Ctrl+D and Del work on all of them. Shift+click one to leave it out.';
      const remove = document.createElement('button');
      remove.textContent = 'Delete all (Del)';
      remove.style.marginTop = '8px';
      remove.addEventListener('click', deleteSelection);
      propertiesElement.append(title);
      if (state.selection.items.some(({ type }) => stacksType(type))) propertiesElement.append(stackButtons(state.selection.items));
      propertiesElement.append(document.createElement('br'), remove);
      return;
    }
    const item = selected();
    if (!item) {
      propertiesElement.textContent = 'Click something in the level.';
      return;
    }
    const { type } = state.selection;
    const title = document.createElement('div');
    title.innerHTML = `<b>${NAMES[type]}</b>`;
    propertiesElement.append(title);
    if (type === 'ground') {
      propertiesElement.append(
        field('left', numberInput(item[0], value => { item[0] = Math.min(value, item[1] - 0.5); })),
        field('right', numberInput(item[1], value => { item[1] = Math.max(value, item[0] + 0.5); })),
        field('height', numberInput(item[2] || 0, value => { item[2] = value; })),
        // Only its top is solid: the boy and monsters go in through its sides (to ledges inside it)
        field('walk through', checkbox(isWalkThrough(item), checked => {
          item[2] = item[2] || 0;
          // (keeping any other option it has, such as its own depth)
          const options = { ...(item[3] || {}) };
          if (checked) options.walkThrough = true;
          else delete options.walkThrough;
          if (Object.keys(options).length) item[3] = options;
          else item.length = 3;
        })),
        // Caramel: the boy can't jump while standing on it (the Candy Factory)
        field('sticky', checkbox(Boolean(item[3] && item[3].sticky), checked => {
          item[2] = item[2] || 0;
          const options = { ...(item[3] || {}) };
          if (checked) options.sticky = true;
          else delete options.sticky;
          if (Object.keys(options).length) item[3] = options;
          else item.length = 3;
        }))
      );
      const hint = document.createElement('div');
      hint.className = 'hint';
      hint.textContent = 'Walk through: only the top is solid; you can go in through its sides. Sticky: no jumping while standing on it.';
      propertiesElement.append(hint);
    } else if (type === 'start') {
      propertiesElement.append(
        field('x', numberInput(item.playerStartX ?? 2, value => { item.playerStartX = value; })),
        field('y', numberInput(startTop(item), value => { item.playerStartY = value; }))
      );
    } else if (type === 'arena') {
      const boss = theme().boss;
      propertiesElement.append(field('start', numberInput(item.start, value => moveArena(value - item.start))));
      if (boss) {
        // How hard the boss fight is (the adventure's usual one for this level unless set)
        const usual = Levels.bossDifficultyFor(state.index + 1, state.levels.length);
        const difficulty = document.createElement('select');
        Levels.BOSS_DIFFICULTIES.forEach(id => difficulty.add(new Option(id.toUpperCase(), id)));
        difficulty.value = level().bossDifficulty || usual;
        difficulty.addEventListener('change', () => edit(() => {
          if (difficulty.value === usual) delete level().bossDifficulty;
          else level().bossDifficulty = difficulty.value;
        }));
        propertiesElement.append(field('boss difficulty', difficulty));
        // How big this level's boss is (its world's usual size unless set)
        propertiesElement.append(field('boss size', numberInput(level().bossSize ?? boss.sizeScale, value => {
          if (value > 0) level().bossSize = Math.round(value * 100) / 100;
        })));
      }
    } else {
      // Which trap it is: the world's own, or one borrowed from another world
      if (type === 'special') {
        const select = document.createElement('select');
        fillTrapKinds(select, trapKind(item));
        select.addEventListener('change', () => edit(() => {
          const wasHanging = trapHangs(item);
          const wasFloating = trapFloats(item);
          if (select.value === theme().trap) delete item.kind;
          else item.kind = select.value;
          // An axe let go of as something that stands drops onto what's below it
          if (wasHanging && !trapHangs(item)) item.y = standingTopBelow(item.x, trapTop(item) + 0.3);
          // A UFO let go of as something that stands drops too; one picked as a UFO floats
          if (trapFloats(item)) settleFloat(item);
          else if (wasFloating && !trapHangs(item)) item.y = standingTopBelow(item.x, trapTop(item));
        }));
        propertiesElement.append(field('trap', select));
      }
      if (type === 'sign') propertiesElement.append(...signFields(item));
      if (type === 'native') propertiesElement.append(...nativeFields(item, state.selection.index), ...nativeQuestFields(item));
      if (type === 'quest') propertiesElement.append(...questItemFields(item));
      if (type === 'lamp') propertiesElement.append(hintElement('Lights up a dark dome (the Darkness impediment): the boy sees around it. In the dungeon it is a brazier.'));
      if (['switch', 'door', 'block'].includes(type)) propertiesElement.append(...puzzleFields(type, item));
      Object.entries(item).forEach(([key, value]) => {
        if (type === 'native' && ['name', 'says', 'lines', 'tribe', 'quest', 'trapped', 'talkAgain', 'waitingLines', ...Object.keys(Forest.Natives.FEATURES)].includes(key)) return;
        if (type === 'quest' && key === 'item') return;
        if (type === 'platform' && ['fake', 'glitch', 'shatter', 'shade'].includes(key)) return;
        if (type === 'sign' && ['text', 'effect', 'size', 'ink', 'width', 'height'].includes(key)) return;
        if (['switch', 'door', 'block'].includes(type) && key !== 'x' && key !== 'y') return;
        if (type === 'special' && key === 'kind') return;
        if (type === 'platform' && (key === 'island' || key === 'bounce' || key === 'thickness')) return;
        if (['spike', 'special'].includes(type) && ['height', 'left', 'right'].includes(key)) return;
        if (key === 'abilities' && type === 'enemy') return; // the ability checkboxes (see abilityChecklist)
        if (key === 'layer') return; // its place in the stack (see stackButtons)
        if (key === 'depth') return; // its own depth (see depthFields)
        if (key === 'kind' && type === 'enemy') {
          propertiesElement.append(field(key, kindSelect(value, kind => {
            item.kind = kind;
            if (kind === 'mutant' && !item.power) item.power = defaultPower(item.x);
            if (kind !== 'mutant') {
              delete item.power;
              delete item.abilities;
              delete item.movement;
            }
          })));
        } else if (key === 'dropOffChance' && type === 'enemy') {
          if (ridesMovingLedge(item)) return;
          propertiesElement.append(field('dropOffChance %', numberInput(value, number => { item.dropOffChance = Math.max(0, Math.min(100, Math.round(number))); }, 5)));
        } else if (typeof value === 'number') {
          propertiesElement.append(field(key, numberInput(value, number => { item[key] = number; })));
        } else if (typeof value === 'boolean') {
          propertiesElement.append(field(key, checkbox(value, checked => { item[key] = checked; })));
        } else if (value && typeof value === 'object') {
          const area = document.createElement('textarea');
          area.value = JSON.stringify(value);
          area.addEventListener('change', () => {
            try {
              const parsed = JSON.parse(area.value);
              edit(() => { item[key] = parsed; });
            } catch (error) {
              say(`${key}: not valid JSON`, 'error');
            }
          });
          propertiesElement.append(field(key, area));
        }
      });
      if (type === 'enemy' && item.kind === 'mutant') propertiesElement.append(abilityChecklist(item));
      // On by default: it may stand on the ledge it's put on (off: it always drops to the ground)
      if (type === 'enemy' && item.allowLedges === undefined) {
        propertiesElement.append(field('allowLedges', checkbox(true, checked => { item.allowLedges = checked; })));
      }
      // How likely it is to step off the end of its ledge onto a lower ledge or the ground (never into a pit)
      if (type === 'enemy' && item.dropOffChance === undefined && !ridesMovingLedge(item)) {
        propertiesElement.append(field('dropOffChance %', numberInput(DROP_OFF_CHANCE, number => { item.dropOffChance = Math.max(0, Math.min(100, Math.round(number))); }, 5)));
      }
      // On a moving ledge it never steps off (the game sees to that)
      if (type === 'enemy' && ridesMovingLedge(item)) {
        const fixed = document.createElement('input');
        fixed.type = 'text';
        fixed.value = '0 (moving ledge)';
        fixed.disabled = true;
        propertiesElement.append(field('dropOffChance %', fixed));
      }
      if (type === 'platform') {
        // Thick: looks like the ground (the world's surface, earth and a stepped bottom), with trees and flowers
        if (canBeThick(item) || item.island) {
          propertiesElement.append(field('thick', checkbox(item.island, checked => {
            if (checked) item.island = true;
            else delete item.island;
            // Every thick ledge is the standard thickness
            delete item.thickness;
          })));
        }
        // How high a trampoline flings the boy: 1 (the usual), 2 or 3
        if (item.bouncy) {
          const select = document.createElement('select');
          [1, 2, 3].forEach(level => select.add(new Option(`${level}${level === 1 ? ' (normal)' : level === 3 ? ' (highest)' : ''}`, String(level))));
          select.value = String(item.bounce || 1);
          select.addEventListener('change', () => edit(() => {
            if (select.value === '1') delete item.bounce;
            else item.bounce = Number(select.value);
          }));
          propertiesElement.append(field('bounce', select));
        }
        ['bouncy', 'crumble'].filter(key => item[key] === undefined && !item.island).forEach(key => {
          propertiesElement.append(field(key, checkbox(false, checked => { item[key] = checked; })));
        });
        // The story's ledges (see Forest.Impediments): fake ones the boy falls through, ones that
        // glitch in and out, ones that shatter on the beat
        [['fake', 'fake (falls through)'], ['glitch', 'glitch (blinks out)'], ['shatter', 'shatter (on the beat)'], ['shade', 'shade (cools him in the heat)']].forEach(([key, label]) => {
          propertiesElement.append(field(label, checkbox(item[key], checked => {
            if (checked) item[key] = true;
            else delete item[key];
          })));
        });
        if (!item.move) {
          const button = document.createElement('button');
          button.textContent = 'Make it move';
          button.addEventListener('click', () => edit(() => { item.move = { dx: 4, dy: 0, period: 4, phase: 0 }; }));
          propertiesElement.append(button);
        } else {
          const button = document.createElement('button');
          button.textContent = 'Stop it moving';
          button.addEventListener('click', () => edit(() => { delete item.move; }));
          propertiesElement.append(button);
        }
      }
    }
    if (LISTS[type] && type !== 'quest' && type !== 'lamp') propertiesElement.append(...depthFields(type, item, state.selection.index));
    if (stacksType(type) && !(type === 'switch' && item.kind === 'button') && !(type === 'platform' && item.island && theme().theme === 'treetops')) {
      propertiesElement.append(stackButtons([state.selection]));
    }
    if (LISTS[type]) {
      const remove = document.createElement('button');
      remove.textContent = 'Delete (Del)';
      remove.style.marginTop = '8px';
      remove.addEventListener('click', deleteSelection);
      propertiesElement.append(document.createElement('br'), remove);
    }
  }

  /** A piece's own depth, if it was given one (a ground stretch keeps it in its options, the 4th entry). */
  function ownDepth(type, item) {
    if (type === 'ground') return Levels.groundDepthOf(item);
    return Number.isFinite(item.depth) ? item.depth : null;
  }

  function setOwnDepth(type, item, depth) {
    if (type === 'ground') {
      item[2] = item[2] || 0;
      const options = { ...(item[3] || {}) };
      if (depth === null) delete options.depth;
      else options.depth = depth;
      if (Object.keys(options).length) item[3] = options;
      else item.length = 3;
      return;
    }
    if (depth === null) delete item.depth;
    else item.depth = depth;
  }

  /**
   * The panel's depth: where the game draws this piece (z, bigger is in front), its own if it was
   * given one, else its kind's usual depth pushed back as far as stacking puts it. Type a number to
   * fix it there; AUTO goes back to the usual one.
   */
  function depthFields(type, item, index) {
    const drawn = Levels.drawnDepths(level(), theme().theme)[LISTS[type]];
    const value = drawn && Number.isFinite(drawn[index]) ? Math.round(drawn[index] * 1000) / 1000 : 0;
    const own = ownDepth(type, item);
    const row = document.createElement('div');
    row.className = 'depth-row';
    const input = numberInput(value, number => setOwnDepth(type, item, Math.round(number * 1000) / 1000), 0.01);
    input.title = 'How far forward the game draws it: bigger is in front';
    row.append(input);
    const auto = document.createElement('button');
    auto.textContent = own === null ? 'auto' : 'auto ⟲';
    auto.disabled = own === null;
    auto.title = own === null ? 'At its usual depth' : 'Back to its usual depth';
    auto.addEventListener('click', () => edit(() => setOwnDepth(type, item, null)));
    row.append(auto);
    const hint = document.createElement('div');
    hint.className = 'hint';
    hint.textContent = (own === null ? 'Usual depth. ' : 'Its own depth. ')
      + 'Bigger is in front: the boy 0.3, coins 0.28, monsters 0.25, natives and traps 0.2, ledges 0.12, the ground 0.1, '
      + 'message boards -0.05; ledges, boards, levers and gates stack further back the more of them overlap.';
    return [field('depth', row), hint];
  }

  /** Move pieces in front of (or behind) every other ledge, board, lever and gate, keeping their own order. */
  function restack(pieces, back) {
    const picked = Levels.stackOrder(level(), null)
      .filter(entry => pieces.some(({ type, index }) => LISTS[type] === entry.list && index === entry.index));
    if (!picked.length) return;
    edit(() => {
      (back ? [...picked].reverse() : picked).forEach(({ piece }) => {
        delete piece.layer;
        piece.layer = Levels.freeLayer(level(), back);
      });
    });
    say(back ? 'Sent to the back.' : 'Brought to the front.');
  }

  /** "Bring to front" and "Send to back" for the picked pieces. */
  function stackButtons(pieces) {
    const row = document.createElement('div');
    row.className = 'field';
    const label = document.createElement('span');
    label.textContent = 'stack';
    const buttons = document.createElement('span');
    [['To front', false, 'Bring to front: covers every ledge, board, lever and gate it overlaps (Ctrl+])'],
      ['To back', true, 'Send to back: behind every ledge, board, lever and gate it overlaps (Ctrl+[)']].forEach(([words, back, tip]) => {
      const button = document.createElement('button');
      button.textContent = words;
      button.title = tip;
      button.style.marginLeft = '4px';
      button.addEventListener('click', () => restack(pieces, back));
      buttons.append(button);
    });
    row.append(label, buttons);
    return row;
  }

  /** A message board's own fields: its message, how it shows it, how big, and in what colour. */
  function signFields(item) {
    const fields = [];
    const message = document.createElement('textarea');
    message.value = item.text || '';
    message.rows = 3;
    message.placeholder = 'Your message (Enter for a new line, <3 for a heart)';
    message.addEventListener('change', () => edit(() => { item.text = message.value; }));
    fields.push(field('message', message));

    const select = (value, options, onChange) => {
      const input = document.createElement('select');
      options.forEach(([id, label]) => input.add(new Option(label, id)));
      input.value = value;
      input.addEventListener('change', () => edit(() => onChange(input.value)));
      return input;
    };
    fields.push(field('effect', select(item.effect || 'still', [['still', 'still'], ['blink', 'blinking'], ['scroll', 'scrolling ⟶']], value => {
      item.effect = value;
      if (value === 'scroll' && !item.width) item.width = 12;
      if (value !== 'scroll') delete item.width;
    })));
    if (item.effect === 'scroll') {
      fields.push(field('letters shown', numberInput(item.width || 12, number => { item.width = Math.max(4, Math.min(40, Math.round(number))); }, 1)));
    }
    fields.push(field('letters', select(String(item.size || 1), [['1', 'small'], ['2', 'big']], value => {
      if (value === '2') item.size = 2;
      else delete item.size;
    })));
    fields.push(field('colour', select(item.ink || '', [
      ['', "the world's own"], ['#ffffff', 'white'], ['#1a1a1a', 'black'], ['#ffd84a', 'gold'],
      ['#ff4d4d', 'red'], ['#5ad06a', 'green'], ['#4fc3ff', 'blue'], ['#ff8af0', 'pink']
    ], value => {
      if (value) item.ink = value;
      else delete item.ink;
    })));
    const hint = document.createElement('div');
    hint.className = 'hint';
    hint.textContent = "Letters, numbers and . , ! ? : - + = ' / ( ) < > * # & % $ @ ~ (small letters show as capitals, <3 is a heart).";
    fields.push(hint);
    return fields;
  }

  /** The world that first brings an ability (laser: Neon Spell City...), by name. */
  function abilityWorldName(id) {
    const world = themeOf(Levels.ABILITY_WORLDS[id]);
    return world ? world.name : Levels.ABILITY_WORLDS[id];
  }

  /**
   * A mutant's abilities as checkboxes. None ticked: the game rolls random ones, as before. Ticked:
   * it gets exactly those. Kept to what a mutant can really have: at most MAX_PICKED, one ranged
   * attack, and moves that fit one way of getting about (Charge walks, Dive Bomb flies). Laser and
   * Blink stay locked until their worlds (see Forest.Levels.ABILITY_WORLDS).
   */
  const ALL_MOVEMENT_NAMES = { walker: 'Walker', hopper: 'Hopper', flyer: 'Flyer' };

  function abilityChecklist(item) {
    const { ABILITIES, RANGED_ATTACKS } = Forest.AbilityCatalog;
    const MAX_PICKED = 4;
    const locked = Levels.lockedAbilities(state.levels.slice(0, state.index + 1).map(entry => entry.world));
    const picked = (item.abilities || []).filter(id => ABILITIES[id]);
    const box = document.createElement('div');
    box.className = 'abilities';
    // How it gets about: random, or walks, hops or flies. Moves that can't go with it are left out.
    const movement = ALL_MOVEMENT_NAMES[item.movement] ? item.movement : '';
    const moveSelect = document.createElement('select');
    moveSelect.add(new Option('random', ''));
    Object.entries(ALL_MOVEMENT_NAMES).forEach(([id, name]) => moveSelect.add(new Option(name, id)));
    moveSelect.value = movement;
    moveSelect.addEventListener('change', () => edit(() => {
      if (!moveSelect.value) {
        delete item.movement;
        return;
      }
      item.movement = moveSelect.value;
      const kept = picked.filter(id => ABILITIES[id].movements.includes(item.movement));
      if (kept.length) item.abilities = kept;
      else delete item.abilities;
    }));
    box.append(field('moves', moveSelect));
    const heading = document.createElement('div');
    heading.innerHTML = `<b>abilities</b> <span class="hint">${picked.length ? `exactly these ${picked.length}` : 'none ticked: random'}</span>`;
    box.append(heading);
    const fits = (a, b) => ABILITIES[a].movements.some(movement => ABILITIES[b].movements.includes(movement));
    const choose = id => edit(() => {
      let next = picked.filter(other => other !== id);
      if (next.length === picked.length) {
        // Ticking one leaves out what can't go with it
        next = next.filter(other => fits(other, id) && !(RANGED_ATTACKS.includes(id) && RANGED_ATTACKS.includes(other)));
        next.push(id);
      }
      if (next.length) item.abilities = next;
      else delete item.abilities;
    });
    ['attack', 'passive'].forEach(group => {
      const list = document.createElement('div');
      list.className = 'ability-list';
      Object.values(ABILITIES).filter(ability => ability.type === group).forEach(ability => {
        const row = document.createElement('label');
        const input = document.createElement('input');
        input.type = 'checkbox';
        input.checked = picked.includes(ability.id);
        const isLocked = locked.includes(ability.id);
        const wrongMoves = Boolean(movement) && !ability.movements.includes(movement);
        input.disabled = !input.checked && (isLocked || wrongMoves || picked.length >= MAX_PICKED);
        input.addEventListener('change', () => choose(ability.id));
        const notes = [ability.cyberOnly ? 'cyber' : '', ability.movements.length === 1 ? `${ability.movements[0]}s` : ability.movements.length === 2 ? 'ground' : '', isLocked ? `from ${abilityWorldName(ability.id)}` : ''].filter(Boolean);
        // Hovering tells why it can't be ticked, or a little more about it
        const why = isLocked ? `Not until ${abilityWorldName(ability.id)}: the game leaves it out before then.`
          : wrongMoves ? `A ${ALL_MOVEMENT_NAMES[movement].toLowerCase()} can't do this.`
            : RANGED_ATTACKS.includes(ability.id) ? 'Ranged attack: only one of these at a time.' : '';
        row.title = [ability.description, why].filter(Boolean).join('\n');
        row.className = isLocked || wrongMoves ? 'locked' : '';
        row.append(input, ` ${ability.label}`);
        if (notes.length) {
          const note = document.createElement('span');
          note.className = 'hint';
          note.textContent = ` (${notes.join(', ')})`;
          row.append(note);
        }
        if (ability.description) {
          const about = document.createElement('span');
          about.className = 'about';
          about.textContent = ability.description;
          row.append(about);
        }
        list.append(row);
      });
      box.append(list);
    });
    if (picked.length) {
      const clear = document.createElement('button');
      clear.textContent = 'Random again';
      clear.addEventListener('click', () => edit(() => { delete item.abilities; }));
      box.append(clear);
    }
    return box;
  }

  function refreshStatus() {
    const lv = level();
    const parts = [
      `x ${state.pointer.x.toFixed(2)}  y ${state.pointer.y.toFixed(2)}`,
      `zoom ${state.zoom}px`,
      lv ? `level ${state.index + 1} of ${state.levels.length}` : ''
    ];
    statusElement.innerHTML = parts.map(part => `<span>${part}</span>`).join('')
      + (isDirty() ? '<span class="dirty">● unsaved changes</span>' : '<span>saved</span>')
      + (state.message ? `<span class="${state.messageClass}">${state.message}</span>` : '');
    document.getElementById('btn-undo').disabled = state.undo.length === 0;
    document.getElementById('btn-redo').disabled = state.redo.length === 0;
  }

  function refreshAll() {
    refreshClipboardButtons();
    refreshLevelPanel();
    refreshStoryPanel();
    refreshQuestPanel();
    refreshProperties();
    refreshStatus();
    draw();
  }

  // ==========================================
  // Levels and monsters
  // ==========================================
  function fillLevelSelect() {
    levelSelect.innerHTML = '';
    state.levels.forEach((entry, index) => {
      const th = themeOf(entry.world);
      levelSelect.add(new Option(`${index + 1}. ${th ? th.icon : '?'} ${th ? th.name : entry.world}`, String(index)));
    });
    levelSelect.value = String(state.index);
  }

  /**
   * Which monsters this level may have: none from a world that comes later in the campaign (each
   * world brings its own creature and boss; see Forest.Levels.metMonsters).
   */
  function monsterMet() {
    return Levels.metMonsters(state.levels.slice(0, state.index + 1).map(entry => entry.world));
  }

  /** Monster kinds already met by this level: the world's own first, then the forest's, then everyone else's. */
  function enemyKinds() {
    const natives = (theme().natives && theme().natives.kinds) || [];
    const all = Object.keys((Forest.SkyCreatureSprites && Forest.SkyCreatureSprites.creatures) || {});
    return [...new Set([...natives, 'mutant', 'mushroom', ...SKY_KINDS, ...all])].filter(monsterMet());
  }

  /** Trap choices: this world's own first, then every other world's (in the order they come). */
  function trapKindOptions() {
    const own = theme().trap;
    const worldName = id => {
      const world = Levels.themes.find(other => other.id === id);
      return world ? world.name.replace(/^THE /, '').toLowerCase() : id;
    };
    const kinds = Levels.TRAP_KINDS.slice().sort((a, b) => (b.kind === own) - (a.kind === own));
    return kinds.map(({ kind, world }) => ({ kind, label: kind === own ? `${kind} (this world's)` : `${kind} (${worldName(world)})` }));
  }

  /** A dropdown of the traps a spot can be. */
  function fillTrapKinds(select, value) {
    select.innerHTML = '';
    trapKindOptions().forEach(({ kind, label }) => select.add(new Option(label, kind)));
    if (value && [...select.options].some(option => option.value === value)) select.value = value;
  }

  function fillEnemyKinds() {
    const previous = enemyKindSelect.value;
    enemyKindSelect.innerHTML = '';
    enemyKinds().forEach(kind => enemyKindSelect.add(new Option(kind, kind)));
    enemyKindSelect.value = enemyKinds().includes(previous) ? previous : enemyKinds()[0];
  }

  /** A Monster Forge monster's power at x, as a generated level would have it. */
  function defaultPower(x) {
    const base = 1 + Math.floor(state.index * 0.55);
    return Math.min(MAX_POWER, base + Math.floor((x / level().arena.start) * 2.5));
  }

  function goToLevel(index, { keepCamera = false } = {}) {
    state.index = Math.max(0, Math.min(state.levels.length - 1, index));
    levelSelect.value = String(state.index);
    state.selection = null;
    if (!keepCamera) {
      state.camX = -12;
      state.camY = -EARTH_DEPTH;
    }
    fillEnemyKinds();
    fillTrapKinds(trapKindSelect, theme().trap); // each level starts on its world's own trap
    giveUsualNatives();
    refreshAll();
  }

  /**
   * A level without natives of its own gets the usual group the game would put at its start (see
   * Natives.defaultSpots), written in, so they can be moved, added to or deleted.
   */
  function giveUsualNatives() {
    const lv = level();
    if (Array.isArray(lv.natives)) return;
    lv.natives = Forest.Natives.defaultSpots(lv, (x, fromY) => {
      // Still ledges only, as the game picks them (moving ones don't count)
      const steady = standingSurfacesAt(x).filter(top => top <= fromY + 0.001
        && (top === groundTopAt(x) || lv.platforms.some(p => !p.move && p.y === top && x > p.x + 0.3 && x < p.x + p.width - 0.3)));
      const tops = steady;
      return tops.length ? tops[tops.length - 1] : null;
    });
  }

  // ==========================================
  // Natives (drawn with the game's art, see Forest.Natives)
  // ==========================================
  const nativePictures = new Map();

  /** The features picked for a native (see Natives.FEATURES), from its level entry. */
  const featuresOf = native => Object.fromEntries(Object.keys(Forest.Natives.FEATURES).filter(key => native[key]).map(key => [key, native[key]]));

  function nativePicture(world, index, native) {
    const features = featuresOf(native);
    const key = `${world}:${index}:${JSON.stringify(features)}`;
    if (!nativePictures.has(key)) nativePictures.set(key, Forest.Natives.paint(world, index, {}, features));
    return nativePictures.get(key);
  }

  function drawNative(native, index) {
    const top = trapTop(native);
    drawDropLine(native.x, top);
    const picture = nativePicture(native.tribe || level().world, index, native);
    const unit = state.zoom / 16; // the game draws a sprite pixel as 1/16 of a unit
    const w = picture.width * unit;
    const h = picture.height * unit;
    context.imageSmoothingEnabled = false;
    // One pixel lower: the outline row under the feet goes into the ground, as in the game
    context.drawImage(picture, toScreenX(native.x) - w / 2, toScreenY(top) - h + unit, w, h);
    const label = native.name ? String(native.name).toUpperCase() : Forest.Natives.nameOf(native.tribe || level().world, index);
    text((native.says || (Array.isArray(native.lines) && native.lines.length)) ? `${label} 💬` : label, native.x, top + 1.75, '#ffe9a8', 'center', 10);
    // Part of the quest (⭐), and trapped in earth until the sword frees it
    // (the game's own block of earth, at its size: 1.5 times a sprite's pixels, over the native)
    if (native.trapped) {
      const earth = Forest.QuestArt.canvas('earth');
      const pixel = state.zoom * PIXEL_SCALE * 1.5;
      context.drawImage(earth, toScreenX(native.x) - (earth.width * pixel) / 2, toScreenY(top - 0.02) - earth.height * pixel, earth.width * pixel, earth.height * pixel);
    }
    if (native.quest) text(native.trapped ? '⭐ TRAPPED' : '⭐ QUEST', native.x, top + 2.1, '#ffd84a', 'center', 10);
  }

  function hintElement(textContent) {
    const hint = document.createElement('div');
    hint.className = 'hint';
    hint.textContent = textContent;
    return hint;
  }

  /** A native's part in the quest: one to find (or free from the earth it's trapped in). */
  function nativeQuestFields(item) {
    const toggle = (key, label) => field(label, checkbox(item[key], checked => {
      if (checked) item[key] = true;
      else delete item[key];
    }));
    const quest = level().quest;
    const waiting = item.quest && quest && quest.kind === 'rescue' && quest.needsTrail ? [
      hintElement('Said while pieces of the trail are still missing ({left}: how many):'),
      linesBox(item.waitingLines, 2, 'e.g. {left} still missing!', lines => {
        if (lines.length) item.waitingLines = lines;
        else delete item.waitingLines;
      })
    ] : [];
    return [
      toggle('quest', '⭐ quest native'),
      toggle('trapped', 'trapped in earth'),
      ...waiting,
      hintElement('Quest native: counts for a Rescue quest when the boy reaches it. Trapped: stuck in a block of earth until the sword breaks it (3 hits).')
    ];
  }

  /** The picture of the quest item a dropdown offers ("the quest's" first). */
  function fillQuestItems(select, value, { usualLabel = "the quest's" } = {}) {
    select.innerHTML = '';
    select.add(new Option(usualLabel, ''));
    Object.entries(Forest.QuestArt.ITEMS).forEach(([key, art]) => select.add(new Option(`${art.name} (${art.use})`, key)));
    select.value = value && Forest.QuestArt.ITEMS[value] ? value : '';
  }

  /** A quest item's panel: which picture it has (the quest's unless set). */
  function questItemFields(item) {
    const select = document.createElement('select');
    fillQuestItems(select, item.item);
    select.addEventListener('change', () => edit(() => {
      if (select.value) item.item = select.value;
      else delete item.item;
    }));
    const quest = level().quest;
    return [
      field('picture', select),
      hintElement(quest
        ? `Part of this level's ${quest.kind} quest (set in the Quest panel below).`
        : 'This level has no quest yet: pick one in the Quest panel below, or it does nothing.')
    ];
  }

  // ==========================================
  // The level's quest, impediments, the boy's look and what's said (see Forest.Quests,
  // Forest.Impediments, Forest.HeroLook, Forest.SpeechBubbles, Forest.Cutscene)
  // ==========================================
  const questPanel = document.getElementById('quest-panel');
  const QUEST_KINDS = {
    collect: 'Collect: pick up the quest items',
    rescue: 'Rescue: reach every ⭐ quest native',
    hit: 'Strike: hit the quest items with the sword',
    catch: 'Catch: falling pieces before they land',
    pacifist: 'Harm none: never defeat one creature kind',
    chase: 'Chase: catch the pixie dust puffs the Pixie Queen drops'
  };
  /** The story moments that get speech bubbles, in the order they come. */
  const SPEECH_MOMENTS = [
    ['arrival', 'Arriving (start of the level)'],
    ['goBack', 'Trying to walk back out (left edge)'],
    ['questDone', 'Quest done'],
    ['arena', 'Entering the boss arena'],
    ['bossDefeated', 'Boss defeated'],
    ['portal', 'From inside the portal (an echo)']
  ];

  function panelLabel(textContent) {
    const label = document.createElement('div');
    label.className = 'story-label';
    label.textContent = textContent;
    return label;
  }

  /** A text box of lines, one per row, kept in level()[key] (or level()[key][sub]); empty removes it. */
  function linesBox(lines, rows, placeholder, onLines) {
    const box = document.createElement('textarea');
    box.className = 'story-text';
    box.rows = rows;
    box.placeholder = placeholder;
    box.value = (Array.isArray(lines) ? lines : lines ? [lines] : []).join('\n');
    box.addEventListener('change', () => {
      const list = box.value.split('\n').map(line => line.trim()).filter(Boolean);
      edit(() => onLines(list));
    });
    return box;
  }

  function refreshQuestPanel() {
    if (!questPanel || !level()) return;
    // Don't rebuild under the typing hand
    if (questPanel.contains(document.activeElement) && document.activeElement.tagName === 'TEXTAREA') return;
    questPanel.innerHTML = '';
    const lv = level();

    // --- The quest
    questPanel.append(panelLabel('Quest (bonus points when the guardian falls, if done)'));
    const kind = document.createElement('select');
    kind.add(new Option('none', ''));
    Object.entries(QUEST_KINDS).forEach(([id, label]) => kind.add(new Option(label, id)));
    kind.value = lv.quest ? lv.quest.kind : '';
    kind.addEventListener('change', () => edit(() => {
      if (!kind.value) delete lv.quest;
      else lv.quest = { ...(lv.quest || {}), kind: kind.value };
      // Harm none needs a creature: the world's own to start with
      if (lv.quest && lv.quest.kind === 'pacifist' && !lv.quest.creature) lv.quest.creature = enemyKinds()[0];
    }));
    questPanel.append(field('kind', kind));
    if (lv.quest) {
      const quest = lv.quest;
      const setOrDrop = (key, value) => {
        if (value === '' || value === null || value === undefined || (typeof value === 'number' && !Number.isFinite(value))) delete quest[key];
        else quest[key] = value;
      };
      if (quest.kind !== 'pacifist') {
        const item = document.createElement('select');
        fillQuestItems(item, quest.item, { usualLabel: quest.kind === 'rescue' ? 'kiss trail (default)' : 'spice bag (default)' });
        item.addEventListener('change', () => edit(() => setOrDrop('item', item.value)));
        questPanel.append(field('item', item));
      }
      const countInput = document.createElement('input');
      countInput.type = 'number';
      countInput.step = '1';
      countInput.min = '1';
      countInput.value = Number.isFinite(quest.count) ? String(quest.count) : '';
      countInput.placeholder = 'all';
      countInput.addEventListener('change', () => edit(() => setOrDrop('count', countInput.value === '' ? '' : Math.max(1, Math.round(Number(countInput.value))))));
      if (quest.kind !== 'pacifist') questPanel.append(field('how many', countInput));
      if (quest.kind === 'catch') {
        questPanel.append(field('pieces falling', numberInput(quest.total ?? 20, value => setOrDrop('total', Math.max(1, Math.round(value))), 1)));
      }
      if (quest.kind === 'rescue') {
        questPanel.append(field('needs the whole trail', checkbox(quest.needsTrail, checked => setOrDrop('needsTrail', checked || null))));
      }
      if (quest.kind === 'pacifist') {
        const creature = document.createElement('select');
        enemyKinds().forEach(id => creature.add(new Option(id, id)));
        if (quest.creature && !enemyKinds().includes(quest.creature)) creature.add(new Option(quest.creature, quest.creature), 0);
        creature.value = quest.creature || enemyKinds()[0];
        creature.addEventListener('change', () => edit(() => { quest.creature = creature.value; }));
        questPanel.append(field('creature', creature));
      }
      if (quest.kind === 'chase') {
        questPanel.append(field('away between puffs (s)', numberInput(quest.every ?? 13, value => setOrDrop('every', Math.max(2, value)), 0.5)));
      }
      const title = document.createElement('input');
      title.type = 'text';
      title.value = quest.title || '';
      title.placeholder = 'auto (e.g. "Collect 8 spice bags")';
      title.addEventListener('change', () => edit(() => setOrDrop('title', title.value.trim())));
      questPanel.append(field('called', title));
      const items = (lv.questItems || []).length;
      const people = (lv.natives || []).filter(native => native.quest).length;
      const notes = {
        collect: `${items} quest item${items === 1 ? '' : 's'} placed (⭐ Quest tool).`,
        hit: `${items} quest item${items === 1 ? '' : 's'} placed (⭐ Quest tool) to strike with the sword.`,
        rescue: `${people} ⭐ quest native${people === 1 ? '' : 's'} (tick "quest native" on a native); ${quest.needsTrail ? `all ${items} quest items must be collected first, each one turns the screen pinker.` : 'quest items are a trail.'}`,
        catch: 'Pieces fall ahead of the boy one after another. With no more falling than he needs, a missed one falls again.',
        pacifist: 'Done as long as no creature of that kind is defeated (it fails on the first one).',
        chase: 'Now and then she flies in high over the boy, drops a pixie dust puff and flies off; only while he keeps moving on, not while he stays on one spot. It must be caught in the air or it bursts on the ground (placed quest items are not used). She stops coming near the arena.'
      };
      questPanel.append(hintElement(notes[quest.kind] || ''));
      // The game never asks for more than there are (see Quests.neededCount)
      const available = quest.kind === 'rescue' ? people : (quest.kind === 'collect' || quest.kind === 'hit') ? items : null;
      if (available !== null && Number.isFinite(quest.count) && quest.count > available) {
        const things = quest.kind === 'rescue' ? 'quest natives' : 'quest items';
        questPanel.append(hintElement(`⚠ "how many" is ${quest.count}, but there are only ${available} ${things}: the game will ask for ${Math.max(available, 1)}. Add more, or lower it.`));
      }
    }

    // --- Impediments
    questPanel.append(panelLabel('Impediments'));
    const list = Array.isArray(lv.impediments) ? lv.impediments : [];
    const KINDS = Forest.Impediments.KINDS;
    // The world's own hazard runs only while the level has no impediments (see Impediments.replacesWorldHazard)
    const worldHazard = { wind: 'wind', lavaBombs: 'falling bombs' }[(theme() || {}).hazard];
    if (worldHazard) {
      questPanel.append(hintElement(list.length
        ? `World hazard (${worldHazard}): off, the impediments below replace it.`
        : `World hazard (${worldHazard}): on while the level has no impediments; picking any turns it off.`));
    }
    Object.entries(KINDS).forEach(([id, kindInfo]) => {
      const entry = list.find(other => other.kind === id);
      const box = document.createElement('div');
      box.className = 'impediment';
      box.append(field(kindInfo.label, checkbox(entry, checked => {
        if (!Array.isArray(lv.impediments)) lv.impediments = [];
        if (checked) lv.impediments.push({ kind: id });
        else lv.impediments = lv.impediments.filter(other => other.kind !== id);
        if (!lv.impediments.length) delete lv.impediments;
      })));
      if (entry) {
        Object.entries(kindInfo.settings).forEach(([key, [fallback, step, meaning]]) => {
          box.append(field(`· ${meaning}`, numberInput(entry[key] ?? fallback, value => {
            if (value === fallback) delete entry[key];
            else entry[key] = value;
          }, step)));
        });
        if (Forest.Impediments.STOPPABLE.includes(id)) {
          box.append(field('· stops when the quest is done', checkbox(entry.untilQuest, checked => {
            if (checked) entry.untilQuest = true;
            else delete entry.untilQuest;
          })));
        }
        if (Forest.Impediments.ARENA_KEEPABLE.includes(id)) {
          box.append(field('· stays on in the boss fight', checkbox(entry.inArena, checked => {
            if (checked) entry.inArena = true;
            else delete entry.inArena;
          })));
        }
      }
      questPanel.append(box);
    });
    const lamps = (lv.lamps || []).length;
    if (list.some(entry => entry.kind === 'darkness')) questPanel.append(hintElement(`${lamps} ${lv.world === 'dungeon' ? 'brazier' : 'lamp'}${lamps === 1 ? '' : 's'} placed (💡 Lamp tool).`));

    // --- How the boy looks
    questPanel.append(panelLabel("Scott's look"));
    const look = lv.look || {};
    const setLook = (key, value) => {
      const next = { ...(lv.look || {}) };
      if (value === undefined || value === null || value === false || value === '') delete next[key];
      else next[key] = value;
      if (Object.keys(next).length) lv.look = next;
      else delete lv.look;
    };
    const skinRow = document.createElement('div');
    skinRow.className = 'depth-row';
    const skin = document.createElement('input');
    skin.type = 'color';
    skin.value = look.skin || '#fcd5b5';
    skin.addEventListener('change', () => edit(() => setLook('skin', skin.value)));
    const ownSkin = document.createElement('button');
    ownSkin.textContent = look.skin ? 'usual ⟲' : 'usual';
    ownSkin.disabled = !look.skin;
    ownSkin.addEventListener('click', () => edit(() => setLook('skin', null)));
    skinRow.append(skin, ownSkin);
    questPanel.append(field('skin', skinRow));
    questPanel.append(field('runny nose', checkbox(look.cold, checked => setLook('cold', checked))));
    if (look.cold) {
      questPanel.append(field('· sneeze chance %', numberInput(look.sneeze ?? 20, value => setLook('sneeze', value === 20 ? null : Math.max(0, Math.min(100, Math.round(value)))), 5)));
    }
    const helmet = document.createElement('select');
    [['', 'none'], ['space', 'space fishbowl'], ['moto', 'motorcycle space helmet'], ['bubble', 'air bowl (under water)']].forEach(([id, label]) => helmet.add(new Option(label, id)));
    helmet.value = look.helmet || '';
    helmet.addEventListener('change', () => edit(() => setLook('helmet', helmet.value)));
    questPanel.append(field('helmet', helmet));

    // --- Speech bubbles
    questPanel.append(panelLabel('Speech bubbles (one per row)'));
    questPanel.append(hintElement('A plain row is Scott. "Name: words" is said by the native of that name (or the one he last met). Notes in (brackets) are left out.'));
    SPEECH_MOMENTS.forEach(([key, label]) => {
      questPanel.append(panelLabel(label));
      questPanel.append(linesBox((lv.speech || {})[key], 2, key === 'portal' ? 'e.g. Glad to be out of here.' : 'Nothing said', lines => {
        const speech = { ...(lv.speech || {}) };
        if (lines.length) speech[key] = lines;
        else delete speech[key];
        if (Object.keys(speech).length) lv.speech = speech;
        else delete lv.speech;
      }));
    });

    // --- A cutscene after the level, and the dome's name sign
    // The interlude: a chapter of its own after this dome, opened by a title card
    questPanel.append(panelLabel('Interlude after the level: a title card, then the scene'));
    [['cutsceneTitle', 'interlude title', 'e.g. THE FACTION'], ['cutsceneSubtitle', 'interlude subtitle', 'e.g. Somewhere in the dark between domes']].forEach(([key, label, placeholder]) => {
      const input = document.createElement('input');
      input.type = 'text';
      input.value = lv[key] || '';
      input.placeholder = placeholder;
      input.addEventListener('change', () => edit(() => {
        const value = input.value.trim();
        if (value) lv[key] = value;
        else delete lv[key];
      }));
      questPanel.append(field(label, input));
    });
    const settingSelect = document.createElement('select');
    [['', 'the faction: eyes in the dark'], ['table', 'the lab: strapped to a table']].forEach(([value, label]) => settingSelect.add(new Option(label, value)));
    settingSelect.value = lv.cutsceneSetting || '';
    settingSelect.addEventListener('change', () => edit(() => {
      if (settingSelect.value) lv.cutsceneSetting = settingSelect.value;
      else delete lv.cutsceneSetting;
    }));
    questPanel.append(field('interlude setting', settingSelect));
    questPanel.append(field('leads straight into the next level (it is its start)', checkbox(Boolean(lv.cutsceneLeadsIn), checked => {
      if (checked) lv.cutsceneLeadsIn = true;
      else delete lv.cutsceneLeadsIn;
    })));
    questPanel.append(panelLabel('Interlude scene (one line per row)'));
    questPanel.append(linesBox(lv.cutscene, 4, 'e.g.\nScary glowing eyes (booming): Who dares...\nScott: Me.\n[Scott raises the sword]', lines => {
      if (lines.length) lv.cutscene = lines;
      else delete lv.cutscene;
    }));
    // Which of its lines are recorded (a line whose words change is silent until it's recorded again)
    const addVoiceHint = script => {
      const spokenLines = (script || []).filter(line => !line.trim().startsWith('['));
      if (!spokenLines.length) return;
      const recorded = Object.keys(Forest.InterludeVoices || {});
      const silent = spokenLines.filter(line => !recorded.some(text => line.replace(/\*/g, '').trim().endsWith(`: ${text}`)));
      questPanel.append(hintElement(`🔊 ${spokenLines.length - silent.length} of ${spokenLines.length} lines have a voice.${silent.length ? ` Silent: ${silent.map(line => `"${line.slice(0, 40)}"`).join(', ')}` : ''}`));
    };
    addVoiceHint(lv.cutscene);
    questPanel.append(hintElement('"Name (manner): words" or "[what happens]". [..raises the sword..] scans it red; [swoosh] / [flash] flashes white; in the lab, [..the straps snap..] breaks him free.'));
    // The final scene goes on after the last level's end text
    if (state.index === state.levels.length - 1 || lv.finalLines) {
      questPanel.append(panelLabel('Final scene, after his first bite of the apple (one line per row; last level only)'));
      questPanel.append(linesBox(lv.finalLines, 6, 'e.g.\nScott: So that is an apple.\n[a red portal opens]\nScott: Oh, great Bob.', lines => {
        if (lines.length) lv.finalLines = lines;
        else delete lv.finalLines;
      }));
      addVoiceHint(lv.finalLines);
      questPanel.append(hintElement('[..a portal opens..] tears the red portal open, and THE END gets its "?". Another [direction] is a silent moment.'));
    }
    questPanel.append(field("dome's name sign", checkbox(lv.domeSign !== false, checked => {
      if (checked) delete lv.domeSign;
      else lv.domeSign = false;
    })));
    questPanel.append(field('checkpoint flag', checkbox(lv.checkpoint !== false, checked => {
      if (checked) delete lv.checkpoint;
      else lv.checkpoint = false;
    })));
    questPanel.append(field("'boss ahead' sign", checkbox(lv.bossSign !== false, checked => {
      if (checked) delete lv.bossSign;
      else lv.bossSign = false;
    })));
  }

  /** The panel's fields for a native: its name, words of its own and which world's people it is. */
  function nativeFields(item, index) {
    const fields = [];
    const name = document.createElement('input');
    name.type = 'text';
    name.maxLength = 16;
    name.value = item.name || '';
    name.placeholder = Forest.Natives.nameOf(item.tribe || level().world, index);
    name.addEventListener('change', () => edit(() => {
      const value = name.value.trim().toUpperCase();
      if (value) item.name = value;
      else delete item.name;
    }));
    fields.push(field('name', name));

    const talks = document.createElement('select');
    talks.add(new Option('just once', ''));
    talks.add(new Option('continuously', 'again'));
    talks.value = item.talkAgain ? 'again' : '';
    talks.addEventListener('change', () => edit(() => {
      if (talks.value) item.talkAgain = true;
      else delete item.talkAgain;
    }));
    fields.push(field('talks', talks));

    // Everything they say, one line per row, in order (MORE in the game moves on to the next one)
    // (Their one usual saying: it depends on who else in the level has no words of their own)
    const spots = level().natives || [item];
    const bare = { ...item, lines: undefined, says: undefined };
    const usual = Forest.Natives.linesFor(bare, level().world, spots.map(spot => (spot === item ? bare : spot)));
    const current = Forest.Natives.linesFor(item, level().world, spots);
    const isOwn = Array.isArray(item.lines) && item.lines.length > 0;
    const sayingsLabel = document.createElement('div');
    sayingsLabel.className = 'native-lines-label';
    sayingsLabel.textContent = `What they say (${current.length} line${current.length === 1 ? '' : 's'}, one per row)`;
    fields.push(sayingsLabel);
    const sayings = document.createElement('textarea');
    sayings.className = 'native-lines';
    sayings.rows = Math.min(12, Math.max(4, current.length + 1));
    sayings.value = current.join('\n');
    sayings.placeholder = 'One thing they say per row';
    sayings.title = '{air} becomes the seconds of air he has left';
    sayings.addEventListener('change', () => edit(() => {
      const lines = sayings.value.split('\n').map(line => line.trim()).filter(Boolean);
      delete item.says;
      // Their people's usual sayings untouched (or emptied): nothing of its own to keep
      if (!lines.length || (lines.length === usual.length && lines.every((line, i) => line === usual[i]))) delete item.lines;
      else item.lines = lines;
    }));
    fields.push(sayings);
    const usualButton = document.createElement('button');
    usualButton.textContent = isOwn || item.says ? "Back to their people's usual saying" : "Their people's usual saying";
    usualButton.disabled = !(isOwn || item.says);
    usualButton.addEventListener('click', () => edit(() => {
      delete item.lines;
      delete item.says;
    }));
    fields.push(usualButton);

    const tribe = document.createElement('select');
    tribe.add(new Option(`this world's (${Forest.Natives.tribeOf(level().world).tribe})`, ''));
    Forest.Natives.tribeChoices().forEach(([world, label]) => {
      if (world !== level().world) tribe.add(new Option(`${label} (${world})`, world));
    });
    tribe.value = item.tribe || '';
    tribe.addEventListener('change', () => edit(() => {
      if (tribe.value) item.tribe = tribe.value;
      else delete item.tribe;
    }));
    fields.push(field('people', tribe));

    // Looks: each left on "auto" is chosen for it (every third native is a woman, hairstyles vary...)
    const labels = {
      gender: 'gender', skin: 'skin', hair: 'hair', hairColor: 'hair colour', facial: 'beard', weapon: 'holds'
    };
    const words = {
      both: 'beard + moustache', darkBrown: 'dark brown', none: 'none', bald: 'bald', buzz: 'buzz cut',
      stoneAxe: 'stone axe', flintKnife: 'flint knife'
    };
    Object.entries(Forest.Natives.FEATURES).forEach(([key, options]) => {
      const select = document.createElement('select');
      select.add(new Option('auto', ''));
      options.forEach(option => select.add(new Option(words[option] || option, option)));
      select.value = item[key] || '';
      select.addEventListener('change', () => edit(() => {
        if (select.value) item[key] = select.value;
        else delete item[key];
      }));
      fields.push(field(labels[key], select));
    });
    const hint = document.createElement('div');
    hint.className = 'hint';
    hint.textContent = 'Hair and beard show on human-faced people (old Earth, and a few others); every people takes the skin you pick.';
    fields.push(hint);
    return fields;
  }

  // ==========================================
  // Changing things
  // ==========================================
  function moveArena(dx) {
    const lv = level();
    lv.arena.start += dx;
    lv.arena.end += dx;
    lv.platforms.forEach(platform => {
      if (platform.arenaLedge) platform.x += dx;
    });
  }

  function deleteSelection() {
    const pieces = pickedPieces();
    if (!pieces.length) return;
    edit(() => {
      // Back to front, so the indexes still left point at the right pieces
      [...pieces].sort((a, b) => b.index - a.index).forEach(({ type, index }) => listOf(type).splice(index, 1));
      state.selection = null;
    });
  }

  /** The height a piece stands at (for lining up a pasted group with where the mouse points). */
  function baseOf(type, item) {
    if (type === 'ground') return item[2] || 0;
    if (type === 'spike') return trapTop(item, item.x + item.width / 2);
    if (STANDS.includes(type)) return trapTop(item);
    if (type === 'enemy') return enemyTop(item);
    return item.y;
  }

  function copySelection({ cut = false } = {}) {
    if (isGroup()) {
      const pieces = state.selection.items.map(({ type, index }) => ({ type, item: clone(listOf(type)[index]) }));
      state.clipboard = { type: 'group', pieces, box: boxAround(pieces), base: Math.min(...pieces.map(({ type, item }) => baseOf(type, item))) };
      if (cut) deleteSelection();
      say(`${cut ? 'Cut' : 'Copied'}: ${pieces.length} pieces. Ctrl+V pastes them where the mouse points (their lowest piece stands there).`);
      refreshClipboardButtons();
      return;
    }
    const { selection } = state;
    if (!selection || !LISTS[selection.type]) {
      say('Select a piece first (the start and the arena cannot be copied).', 'error');
      return;
    }
    state.clipboard = { type: selection.type, item: clone(selected()) };
    if (cut) deleteSelection();
    say(`${cut ? 'Cut' : 'Copied'}: ${NAMES[selection.type]}. Ctrl+V pastes it where the mouse points.`);
    refreshClipboardButtons();
  }

  /** Traps, spikes and eggs that ended up in the air drop onto the ledge (or ground) below; hanging axes stay. */
  function settleTraps(pieces) {
    pieces.forEach(({ type, index }) => {
      const item = listOf(type)[index];
      if (!['spike', ...STANDS].includes(type) || (type === 'special' && trapHangs(item))) return;
      if (type === 'special' && trapFloats(item)) {
        settleFloat(item);
        return;
      }
      const centerX = type === 'spike' ? item.x + item.width / 2 : item.x;
      item.y = standingTopBelow(centerX, trapTop(item, centerX));
    });
  }

  /** Put copies of some pieces into the level, moved by (dx, dy), and pick them all. */
  function addPieces(pieces, dx, dy) {
    edit(() => {
      // Copied switches get ids of their own; copied gates go with the copied switches (and keep the rest)
      const lv = level();
      let nextId = nextSwitchId(lv);
      const newIds = new Map();
      pieces.forEach(({ type, item }) => {
        if (type === 'switch' && item.id != null && (lv.switches || []).some(entry => entry.id === item.id)) newIds.set(item.id, nextId++);
      });
      const added = pieces.map(({ type, item }) => {
        const copy = clone(item);
        if (type === 'switch' && newIds.has(copy.id)) copy.id = newIds.get(copy.id);
        if (type === 'door') {
          ['switches', 'closedBy'].filter(key => Array.isArray(copy[key])).forEach(key => {
            copy[key] = copy[key].map(id => (newIds.has(id) ? newIds.get(id) : id));
          });
        }
        shiftPiece(type, copy, dx, dy);
        const list = listOf(type);
        list.push(copy);
        return { type, index: list.length - 1 };
      });
      putInFront(added.map(({ type, index }) => ({ type, item: listOf(type)[index] })));
      settleTraps(added);
      pick(added);
    });
    return pickedPieces();
  }

  /** Paste a copied group: centred on the mouse with its lowest piece standing there, or (from the button) just to the right. */
  function pasteGroup(clipboard) {
    const { box, base } = clipboard;
    const atPointer = state.pointerInside;
    const { x, y } = state.pointer;
    const dx = atPointer ? snap(x - (box.left + box.right) / 2) : Math.ceil(box.right - box.left + 1);
    const dy = atPointer ? snap(y - base) : 0;
    const added = addPieces(clipboard.pieces, dx, dy);
    // Pasting again from the button carries on along the level
    if (!atPointer) {
      const pieces = added.map(({ type, index }) => ({ type, item: clone(listOf(type)[index]) }));
      state.clipboard = { type: 'group', pieces, box: boxAround(pieces), base: Math.min(...pieces.map(piece => baseOf(piece.type, piece.item))) };
    }
    say(`Pasted ${added.length} pieces.`);
  }

  /** Paste what was copied: where the mouse points, or (from the button) just beside where it came from. */
  function paste() {
    const { clipboard } = state;
    if (!clipboard) return;
    if (clipboard.type === 'group') {
      pasteGroup(clipboard);
      return;
    }
    const { type } = clipboard;
    const item = clone(clipboard.item);
    const atPointer = state.pointerInside;
    const { x, y } = state.pointer;
    if (type === 'ground') {
      const length = item[1] - item[0];
      const left = atPointer ? snap(x - length / 2) : item[0] + length + 1;
      item[0] = left;
      item[1] = left + length;
      if (atPointer) item[2] = Math.max(0, snap(y));
    } else if (type === 'platform') {
      item.x = atPointer ? snap(x - item.width / 2) : item.x + item.width + 1;
      if (atPointer) item.y = snap(y);
    } else if (type === 'spike') {
      item.x = atPointer ? snap(x - item.width / 2) : item.x + item.width + 1;
      item.y = standingTopBelow(item.x + item.width / 2, atPointer ? y : trapTop(clipboard.item, clipboard.item.x + item.width / 2) + 0.3);
      delete item.height;
    } else if (type === 'coin' || type === 'quest') {
      item.x = atPointer ? snap(x) : item.x + 0.7;
      if (atPointer) item.y = snap(y);
    } else if (type === 'heart') {
      item.x = atPointer ? snap(x) : item.x + 1;
      if (atPointer) item.y = snap(y);
    } else {
      item.x = atPointer ? snap(x) : item.x + 1;
      if (type === 'enemy' && atPointer) item.y = snap(y);
      // Traps and eggs stand on the ledge (or ground) under where they go
      if (type === 'special' && trapHangs(item)) item.y = atPointer ? snap(y - HANG_LOW) : trapTop(clipboard.item);
      else if (type === 'special' && trapFloats(item)) {
        item.y = atPointer ? snap(y) : trapTop(clipboard.item);
        settleFloat(item);
      } else if (STANDS.includes(type)) item.y = standingTopBelow(item.x, atPointer ? y : trapTop(clipboard.item) + 0.3);
    }
    edit(() => {
      const list = listOf(type);
      list.push(item);
      putInFront([{ type, item }]);
      state.selection = { type, index: list.length - 1 };
    });
    // Pasting again from the button carries on along the level
    if (!atPointer) state.clipboard = { type, item: clone(item) };
  }

  function refreshClipboardButtons() {
    document.getElementById('btn-copy').disabled = pickedPieces().length === 0;
    document.getElementById('btn-delete').disabled = pickedPieces().length === 0;
    document.getElementById('btn-paste').disabled = !state.clipboard;
    const what = !state.clipboard ? '' : state.clipboard.type === 'group' ? `${state.clipboard.pieces.length} pieces` : NAMES[state.clipboard.type];
    document.getElementById('btn-paste').title = state.clipboard ? `Paste ${what} (Ctrl+V: where the mouse points)` : 'Paste (Ctrl+V)';
  }

  function duplicateSelection() {
    if (isGroup()) {
      const pieces = state.selection.items.map(({ type, index }) => ({ type, item: listOf(type)[index] }));
      const box = boxAround(pieces);
      addPieces(pieces, Math.ceil(box.right - box.left + 1), 0);
      return;
    }
    const { selection } = state;
    if (!selection || !LISTS[selection.type]) return;
    const copy = clone(selected());
    if (selection.type === 'ground') {
      const length = copy[1] - copy[0];
      copy[0] += length + 2;
      copy[1] += length + 2;
    } else {
      copy.x += selection.type === 'platform' ? copy.width + 1 : 1;
    }
    edit(() => {
      const list = listOf(selection.type);
      list.push(copy);
      putInFront([{ type: selection.type, item: copy }]);
      state.selection = { type: selection.type, index: list.length - 1 };
    });
  }

  /** Move the selection by (dx, dy) world units (arrow keys). */
  function nudge(dx, dy) {
    if (isGroup()) {
      edit(() => state.selection.items.forEach(({ type, index }) => shiftPiece(type, listOf(type)[index], dx, dy)));
      return;
    }
    const item = selected();
    if (!item) return;
    const { type } = state.selection;
    edit(() => {
      if (type === 'ground') {
        item[0] += dx;
        item[1] += dx;
        item[2] = (item[2] || 0) + dy;
      } else if (type === 'start') {
        item.playerStartX = (item.playerStartX ?? 2) + dx;
        if (dy) item.playerStartY = snap(startTop(item) + dy);
      } else if (type === 'arena') {
        moveArena(dx);
      } else {
        item.x += dx;
        if (['platform', 'coin', 'heart', 'quest'].includes(type)) item.y += dy;
        // A trap or egg hops to the next surface up or down, or stays on its own as it slides along
        if (type === 'special' && trapHangs(item)) {
          item.y = snap(trapTop(item) + dy);
          delete item.height;
        } else if (type === 'special' && trapFloats(item)) {
          // The UFO goes up or down from where it is shown
          item.y = snap((dy ? saucerTop({ ...item, x: item.x - dx }) : trapTop(item)) + dy);
          settleFloat(item);
        } else if (['spike', ...STANDS].includes(type)) {
          const centerX = type === 'spike' ? item.x + item.width / 2 : item.x;
          item.y = dy ? nextSurface(centerX, trapTop(item, centerX), dy) : standingTopBelow(centerX, trapTop(item, centerX) + 0.3);
          delete item.height;
        }
        // A monster hops to the next surface up or down, or stays on its own as it slides along
        if (type === 'enemy') item.y = snap(enemyTop(item) + dy);
      }
    });
  }

  /** Put a new piece of the current tool's kind at (x, y). */
  function addAt(x, y) {
    const tool = state.tool;
    const top = groundTopAt(x) ?? 0;
    let item;
    if (tool === 'ground') item = [snap(x - 2), snap(x + 2), Math.max(0, snap(y))];
    else if (tool === 'platform') item = { x: snap(x - 1.5), y: snap(y), width: 3 };
    else if (tool === 'coin') item = { x: snap(x), y: snap(y) };
    else if (tool === 'heart') item = { x: snap(x), y: snap(y) };
    else if (tool === 'enemy') {
      const kind = enemyKindSelect.value;
      // It stands on the ledge (or the ground) under where it was put
      // Anywhere: in the game it drops from the sky onto the first surface below this spot
      item = { kind, x: snap(x), y: snap(y), allowLedges: true };
      if (kind === 'mutant') item.power = defaultPower(x);
    } else if (tool === 'spike') item = { x: snap(x - 1), y: standingTopBelow(x, y), width: 2, period: 3.2, phase: Math.round(Math.random() * 100) / 100 };
    else if (tool === 'special') {
      // A hanging axe goes where it was put (that's the bottom of its swing); others stand on what's below
      const kind = trapKindSelect.value || theme().trap;
      // A UFO stays up where it was put, if that's above its usual height (see settleFloat)
      const floats = Boolean((Levels.FLOATING_TRAPS || {})[kind]);
      const spotY = trapsHang(kind) ? snap(y - HANG_LOW) : floats ? snap(y) : standingTopBelow(x, y);
      item = { x: snap(x), y: spotY, phase: Math.round(Math.random() * 100) / 100 };
      if (kind !== theme().trap) item.kind = kind;
      if (floats) settleFloat(item);
    }
    else if (tool === 'egg') item = { x: snap(x), y: standingTopBelow(x, y) };
    else if (tool === 'native') item = { x: snap(x), y: standingTopBelow(x, y) };
    else if (tool === 'sign') item = { x: snap(x), y: standingTopBelow(x, y), text: 'HELLO!', effect: 'still' };
    else if (tool === 'switch') item = { x: snap(x), y: standingTopBelow(x, y), kind: 'lever', color: state.puzzleColor || 'red' };
    else if (tool === 'door') item = { x: snap(x), y: standingTopBelow(x, y), color: state.puzzleColor || 'red' };
    else if (tool === 'block') item = { x: snap(x), y: standingTopBelow(x, y) };
    else if (tool === 'lamp') item = { x: snap(x), y: standingTopBelow(x, y) };
    else if (tool === 'quest') {
      item = { x: snap(x), y: snap(y) };
      if (questItemSelect.value) item.item = questItemSelect.value;
    }
    if (!item) return;
    const type = tool;
    edit(() => {
      const list = listOf(type);
      list.push(item);
      putInFront([{ type, item }]);
      state.selection = { type, index: list.length - 1 };
    });
  }

  function setTool(tool) {
    state.tool = tool;
    document.querySelectorAll('#tools [data-tool]').forEach(button => button.classList.toggle('active', button.dataset.tool === tool));
    canvas.style.cursor = tool === 'select' ? 'default' : 'crosshair';
  }

  // ==========================================
  // Mouse
  // ==========================================
  /** Which end of a resizable piece is under the pointer (px), if any. */
  function edgeUnder(type, item, px, py) {
    // A gate's top (its beam's upper edge): drag it to make the gate taller or shorter
    if (type === 'door') return Math.abs(py - toScreenY(trapTop(item) + doorHeightOf(item))) <= EDGE_GRAB_PX ? 'top' : null;
    let left;
    let right;
    if (type === 'ground') [left, right] = item;
    else if (type === 'platform' || type === 'spike') {
      left = item.x;
      right = item.x + item.width;
    } else return null;
    if (Math.abs(px - toScreenX(left)) <= EDGE_GRAB_PX) return 'left';
    if (Math.abs(px - toScreenX(right)) <= EDGE_GRAB_PX) return 'right';
    return null;
  }

  canvas.addEventListener('pointerdown', event => {
    try {
      canvas.setPointerCapture(event.pointerId);
    } catch (error) {
      // Not a real pointer (e.g. a scripted event): dragging still works while it stays over the canvas
    }
    const x = toWorldX(event.offsetX);
    const y = toWorldY(event.offsetY);
    // Middle or right button always scrolls
    if (event.button !== 0) {
      state.drag = { mode: 'pan', startPx: event.offsetX, startPy: event.offsetY, camX: state.camX, camY: state.camY };
      return;
    }
    if (state.tool !== 'select') {
      addAt(x, y);
      return;
    }
    const hit = hitTest(x, y);
    const adding = event.shiftKey || event.ctrlKey || event.metaKey;
    if (adding) {
      if (hit && LISTS[hit.type]) {
        // Shift/Ctrl+click: add the piece to the picked ones, or take it out again
        const picked = pickedPieces();
        pick(picked.some(piece => samePiece(piece, hit)) ? picked.filter(piece => !samePiece(piece, hit)) : [...picked, hit]);
        refreshAll();
      } else if (!hit) {
        // Shift/Ctrl+drag on empty space: a box picks everything it touches
        state.drag = { mode: 'box', startX: x, startY: y, x, y };
      }
      return;
    }
    if (hit && isGroup() && state.selection.items.some(piece => samePiece(piece, hit))) {
      // Grabbing one of the picked pieces drags them all
      const items = state.selection.items;
      state.drag = { mode: 'group', startX: x, startY: y, before: clone(level()), originals: items.map(({ type, index }) => clone(listOf(type)[index])), moved: false };
      return;
    }
    state.selection = hit;
    if (!hit) {
      state.drag = { mode: 'pan', startPx: event.offsetX, startPy: event.offsetY, camX: state.camX, camY: state.camY };
      refreshAll();
      return;
    }
    const item = selected();
    const edge = edgeUnder(hit.type, item, event.offsetX, event.offsetY);
    state.drag = { mode: edge ? `resize-${edge}` : 'move', startX: x, startY: y, before: clone(level()), original: clone(item), moved: false };
    refreshAll();
  });

  canvas.addEventListener('pointermove', event => {
    const x = toWorldX(event.offsetX);
    const y = toWorldY(event.offsetY);
    state.pointer = { x, y };
    const { drag } = state;
    if (!drag) {
      // Show where an end can be grabbed
      if (state.tool === 'select') {
        const hit = hitTest(x, y);
        const edge = hit && edgeUnder(hit.type, hit.type === 'start' || hit.type === 'arena' ? null : listOf(hit.type)[hit.index], event.offsetX, event.offsetY);
        canvas.style.cursor = edge === 'bottom' || edge === 'top' ? 'ns-resize' : edge ? 'ew-resize' : hit ? 'move' : 'default';
      }
      refreshStatus();
      return;
    }
    if (drag.mode === 'pan') {
      state.camX = drag.camX - (event.offsetX - drag.startPx) / state.zoom;
      state.camY = drag.camY + (event.offsetY - drag.startPy) / state.zoom;
      draw();
      refreshStatus();
      return;
    }
    if (drag.mode === 'box') {
      drag.x = x;
      drag.y = y;
      draw();
      refreshStatus();
      return;
    }
    if (drag.mode === 'group') {
      const shiftX = snap(x - drag.startX);
      const shiftY = snap(y - drag.startY);
      if (!drag.moved && Math.abs(x - drag.startX) * state.zoom < 3 && Math.abs(y - drag.startY) * state.zoom < 3) return;
      drag.moved = true;
      state.selection.items.forEach(({ type, index }, i) => {
        const copy = clone(drag.originals[i]);
        shiftPiece(type, copy, shiftX, shiftY);
        listOf(type)[index] = copy;
      });
      draw();
      refreshStatus();
      return;
    }
    const item = selected();
    if (!item) return;
    const dx = x - drag.startX;
    const dy = y - drag.startY;
    if (!drag.moved && Math.abs(dx) * state.zoom < 3 && Math.abs(dy) * state.zoom < 3) return;
    drag.moved = true;
    applyDrag(state.selection.type, item, drag.original, drag.mode, dx, dy);
    draw();
    refreshStatus();
  });

  /** Where the dragged piece is now: its original place moved (or stretched) by (dx, dy), snapped. */
  function applyDrag(type, item, original, mode, dx, dy) {
    if (mode === 'resize-top') {
      // A gate stays where it stands; its top follows the pointer
      setDoorHeight(item, snap(doorHeightOf(original) + dy));
      return;
    }
    if (mode === 'resize-left' || mode === 'resize-right') {
      if (type === 'ground') {
        if (mode === 'resize-left') item[0] = Math.min(snap(original[0] + dx), item[1] - 0.5);
        else item[1] = Math.max(snap(original[1] + dx), item[0] + 0.5);
      } else if (mode === 'resize-left') {
        const right = original.x + original.width;
        item.x = Math.min(snap(original.x + dx), right - 0.5);
        item.width = right - item.x;
      } else {
        item.width = Math.max(0.5, snap(original.x + original.width + dx) - original.x);
      }
      return;
    }
    switch (type) {
      case 'ground': {
        const shift = snap(original[0] + dx) - original[0];
        item[0] = original[0] + shift;
        item[1] = original[1] + shift;
        item[2] = snap((original[2] || 0) + dy);
        break;
      }
      case 'platform':
      case 'coin':
      case 'quest':
        item.x = snap(original.x + dx);
        item.y = snap(original.y + dy);
        break;
      case 'heart':
        item.x = snap(original.x + dx);
        item.y = snap(original.y + dy);
        break;
      case 'start':
        item.playerStartX = snap((original.playerStartX ?? 2) + dx);
        item.playerStartY = snap(startTop(original) + dy);
        break;
      case 'spike':
      case 'special':
      case 'egg':
      case 'native':
      case 'sign':
      case 'switch':
      case 'door':
      case 'lamp':
      case 'block': {
        // It follows the pointer freely; let go and it drops onto the ledge (or ground) below (see dropTrap)
        item.x = snap(original.x + dx);
        // A UFO is grabbed where it's shown, up in the air
        const from = type === 'special' && trapFloats(original) ? saucerTop(original) : trapTop(original, type === 'spike' ? original.x + original.width / 2 : original.x);
        item.y = snap(from + dy);
        delete item.height;
        break;
      }
      case 'arena': {
        const shift = snap(original.start + dx) - level().arena.start;
        moveArena(shift);
        break;
      }
      case 'enemy':
        // Anywhere, on both axes (it lands on the first surface below, see drawThings)
        item.x = snap(original.x + dx);
        item.y = snap(enemyTop(original) + dy);
        break;
      default:
        item.x = snap(original.x + dx);
    }
  }

  /** A trap or egg let go of drops onto the first ledge or ground below where it is. */
  function dropTrap() {
    const item = selected();
    const type = state.selection && state.selection.type;
    if (!item || !['spike', ...STANDS].includes(type)) return;
    if (type === 'special' && trapHangs(item)) return; // it stays up where it was let go
    if (type === 'special' && trapFloats(item)) {
      settleFloat(item); // up high it stays; lower, it floats at its usual height over the floor
      return;
    }
    const centerX = type === 'spike' ? item.x + item.width / 2 : item.x;
    item.y = standingTopBelow(centerX, trapTop(item, centerX));
  }

  // ==========================================
  // Puzzles: switches, the gates they open, and crates (drawn with the game's art, see Forest.PuzzleArt)
  // ==========================================
  const PuzzleArt = Forest.PuzzleArt;
  /** A gate's height unless set (as in the game, see Forest.Puzzles). */
  const DOOR_HEIGHT = 5;
  /** Levers are drawn bigger than the game's pixels (as in the game); floor buttons at their own size, set into the ground. */
  const SWITCH_SCALE = 1.5;
  const BUTTON_SCALE = 1;
  const puzzlePictures = new Map();
  function puzzlePicture(key, paint) {
    if (!puzzlePictures.has(key)) puzzlePictures.set(key, paint());
    return puzzlePictures.get(key);
  }
  /** The lines from switches that close a gate. */
  const CLOSING_COLOR = '#ff5a5a';
  const doorHeightOf = door => Math.max(1, Number(door.doorHeight) || DOOR_HEIGHT);
  /** Set a gate's height (from the panel, or by dragging its top): 1.5 to 24, to a tenth; the usual 5 is left unsaid. */
  function setDoorHeight(door, value) {
    const height = Math.max(1.5, Math.min(24, Math.round(value * 10) / 10));
    if (height !== DOOR_HEIGHT) door.doorHeight = height;
    else delete door.doorHeight;
  }

  /** The box (world units) of a switch, gate or crate standing at `top`. */
  function puzzleBox(type, item, top) {
    if (type === 'block') {
      const half = (PuzzleArt.BLOCK_PIXELS * PIXEL_SCALE) / 2;
      return { left: item.x - half, right: item.x + half, bottom: top, top: top + half * 2 };
    }
    if (type === 'door') {
      const half = (PuzzleArt.BEAM_SIZE.width * PIXEL_SCALE) / 2;
      return { left: item.x - half, right: item.x + half, bottom: top, top: top + doorHeightOf(item) };
    }
    const isButton = item.kind === 'button';
    const size = isButton ? PuzzleArt.BUTTON_SIZE : PuzzleArt.LEVER_SIZE;
    const scale = isButton ? BUTTON_SCALE : SWITCH_SCALE;
    const half = (size.width * PIXEL_SCALE * scale) / 2;
    return { left: item.x - half, right: item.x + half, bottom: top, top: top + Math.max(0.5, size.height * PIXEL_SCALE * scale) };
  }

  /** Draw a picture `widthPx` x `heightPx` game pixels big, its bottom middle at (x, bottom). */
  function drawPicture(picture, x, bottom, widthPx = picture.width, heightPx = picture.height) {
    const pixel = state.zoom * PIXEL_SCALE;
    context.imageSmoothingEnabled = false;
    context.drawImage(picture, toScreenX(x) - (widthPx * pixel) / 2, toScreenY(bottom) - heightPx * pixel, widthPx * pixel, heightPx * pixel);
  }

  // Which switch opens which gate: the game's own rule (Levels.switchOpensDoor), against the level's gates.
  function switchOpensDoor(entry, door) {
    return Forest.Levels.switchOpensDoor(entry, door, (level() && level().doors) || []);
  }

  function switchClosesDoor(entry, door) {
    return Forest.Levels.switchClosesDoor(entry, door, (level() && level().doors) || []);
  }

  function nextSwitchId(lv) {
    return 1 + Math.max(0, ...(lv.switches || []).map(entry => (Number.isFinite(entry.id) ? entry.id : 0)));
  }

  /** A switch's id, giving it one if it has none yet. */
  function switchIdOf(lv, entry) {
    if (!Number.isFinite(entry.id)) entry.id = nextSwitchId(lv);
    return entry.id;
  }

  /** Link a switch to a gate, or unlink it (the gate stops going by colour and keeps a list). */
  function linkSwitch(lv, entry, door, isLinked) {
    if (!Array.isArray(door.switches)) door.switches = (lv.switches || []).filter(other => Forest.Levels.switchOpensDoor(other, door, lv.doors || [])).map(other => switchIdOf(lv, other));
    const id = switchIdOf(lv, entry);
    door.switches = door.switches.filter(other => other !== id);
    if (isLinked) {
      door.switches.push(id);
      unlinkCloser(door, id); // (it can't do both)
    }
    door.switches.sort((a, b) => a - b);
  }

  function unlinkCloser(door, id) {
    if (!Array.isArray(door.closedBy)) return;
    door.closedBy = door.closedBy.filter(other => other !== id);
    if (!door.closedBy.length) delete door.closedBy;
  }

  /** Make a switch close a gate, or not any more (with no closing switch left it's an ordinary gate again). */
  function linkCloser(lv, entry, door, isLinked) {
    const id = switchIdOf(lv, entry);
    unlinkCloser(door, id);
    if (!isLinked) return;
    // The other gates it opens by colour keep it: they get a list (a closing switch no longer goes by colour)
    const doors = lv.doors || [];
    const opens = gate => (lv.switches || []).filter(other => Forest.Levels.switchOpensDoor(other, gate, doors));
    doors.filter(other => other !== door && !Array.isArray(other.switches) && opens(other).includes(entry))
      .map(gate => [gate, opens(gate).map(other => switchIdOf(lv, other))])
      .forEach(([gate, ids]) => { gate.switches = ids; });
    if (Array.isArray(door.switches)) door.switches = door.switches.filter(other => other !== id);
    door.closedBy = [...(door.closedBy || []), id].sort((a, b) => a - b);
  }

  /** Every switch keeps an id of its own (a pasted copy gets a new one), and gates forget deleted switches. */
  function tidyPuzzleLinks(lv) {
    const switches = lv.switches || [];
    const seen = new Set();
    let nextId = nextSwitchId(lv);
    switches.forEach(entry => {
      if (entry.id == null) return;
      if (!Number.isFinite(entry.id) || seen.has(entry.id)) entry.id = nextId++;
      seen.add(entry.id);
    });
    (lv.doors || []).forEach(door => {
      if (Array.isArray(door.switches)) door.switches = door.switches.filter(id => seen.has(id));
      if (Array.isArray(door.closedBy)) {
        door.closedBy = door.closedBy.filter(id => seen.has(id));
        if (!door.closedBy.length) delete door.closedBy;
      }
    });
  }

  /** How a switch or gate is called in the panel: numbered from left to right, with its colour and place. */
  function puzzleName(type, item) {
    const list = (type === 'switch' ? level().switches : level().doors) || [];
    const number = list.filter(other => other.x < item.x || (other.x === item.x && list.indexOf(other) < list.indexOf(item))).length + 1;
    const kind = type === 'door' ? 'gate' : item.kind === 'button' ? 'button' : 'lever';
    return `${kind} ${number} · ${item.color || 'red'} · x ${Math.round(item.x * 10) / 10}`;
  }

  /** Switches, gates and crates, with a dotted line from each switch to the gates it opens. */
  /** A gate (drawn in its place in the stack, see drawStack). */
  function drawDoor(door) {
    const lv = level();
    const top = trapTop(door);
    drawDropLine(door.x, top);
    const height = doorHeightOf(door);
    const beamPx = PuzzleArt.BEAM_SIZE.height;
    const barsPx = Math.max(1, Math.round((height - beamPx * PIXEL_SCALE) / PIXEL_SCALE));
    // An inverted gate starts open (its bars up in the beam), as the game shows it
    if (door.invert) context.globalAlpha = 0.35;
    drawPicture(puzzlePicture(`bars:${lv.world}:${barsPx}:${door.color}`, () => PuzzleArt.paintBars(barsPx, barsPx, door.color, lv.world)), door.x, top);
    context.globalAlpha = 1;
    if (door.invert) text(door.closedBy ? 'STARTS OPEN' : 'INVERTED', door.x, top + height + 0.75, '#ff9af0', 'center', 10);
    // Its height while its top is being dragged
    if (state.drag && state.drag.mode === 'resize-top' && selected() === door) text(`height ${height}`, door.x, top + height + 1.2, '#9ad0ff', 'center', 11);
    drawPicture(puzzlePicture(`beam:${lv.world}:${door.color}:${Boolean(door.invert)}`, () => PuzzleArt.paintBeam(door.color, lv.world, Boolean(door.invert))), door.x, top + height - (beamPx + PuzzleArt.BEAM_ROOTS) * PIXEL_SCALE);
    if (!(lv.switches || []).some(entry => switchOpensDoor(entry, door))) text('no switch!', door.x, top + height + 0.3, '#ff5a5a', 'center', 10);
  }

  /** A lever (in its place in the stack) or a floor button (with the puzzles, see drawPuzzles). */
  function drawSwitch(entry) {
    const { world } = level();
    const top = trapTop(entry);
    drawDropLine(entry.x, top);
    const picture = entry.kind === 'button'
      ? puzzlePicture(`button:${world}:${entry.color}`, () => PuzzleArt.paintButton(entry.color, false, world))
      : puzzlePicture(`lever:${world}:${entry.color}`, () => PuzzleArt.paintLever(entry.color, false, world));
    if (entry.kind === 'button') {
      // Set into the ground, as in the game: its housing below the grass line
      drawPicture(picture, entry.x, top - PuzzleArt.BUTTON_BURIED * PIXEL_SCALE * BUTTON_SCALE, picture.width * BUTTON_SCALE, picture.height * BUTTON_SCALE);
    } else {
      drawPicture(picture, entry.x, top, picture.width * SWITCH_SCALE, picture.height * SWITCH_SCALE);
    }
    if (entry.timer) text(`${entry.timer}s`, entry.x, top + 1, '#ffcf5a', 'center', 10);
  }

  /** Floor buttons and crates (levers and gates are in the stack), then who opens what, and who closes what (in red, with a cross at the gate). */
  function drawPuzzles() {
    const lv = level();
    const switches = lv.switches || [];
    const doors = lv.doors || [];
    switches.filter(entry => entry.kind === 'button').forEach(drawSwitch);
    (lv.blocks || []).forEach(block => {
      const top = trapTop(block);
      drawDropLine(block.x, top);
      drawPicture(puzzlePicture(`block:${lv.world}`, () => PuzzleArt.paintBlock(lv.world)), block.x, top);
    });
    context.setLineDash([2, 4]);
    context.lineWidth = 1.5;
    switches.forEach(entry => {
      const color = PuzzleArt.colorOf(entry.color).main;
      doors.filter(door => switchOpensDoor(entry, door)).forEach(door => {
        context.strokeStyle = color;
        context.beginPath();
        context.moveTo(toScreenX(entry.x), toScreenY(trapTop(entry) + 0.4));
        context.lineTo(toScreenX(door.x), toScreenY(trapTop(door) + doorHeightOf(door) - 0.2));
        context.stroke();
      });
      doors.filter(door => switchClosesDoor(entry, door)).forEach(door => {
        const x = toScreenX(door.x);
        const y = toScreenY(trapTop(door) + doorHeightOf(door) * 0.5);
        context.strokeStyle = CLOSING_COLOR;
        context.beginPath();
        context.moveTo(toScreenX(entry.x), toScreenY(trapTop(entry) + 0.4));
        context.lineTo(x, y);
        context.stroke();
        context.setLineDash([]);
        context.beginPath();
        context.moveTo(x - 5, y - 5);
        context.lineTo(x + 5, y + 5);
        context.moveTo(x + 5, y - 5);
        context.lineTo(x - 5, y + 5);
        context.stroke();
        context.setLineDash([2, 4]);
      });
    });
    context.setLineDash([]);
    context.lineWidth = 1;
  }

  /** A switch's, gate's or crate's own fields. */
  function puzzleFields(type, item) {
    const fields = [];
    const select = (value, options, onChange) => {
      const input = document.createElement('select');
      options.forEach(([id, label]) => input.add(new Option(label, id)));
      input.value = value;
      input.addEventListener('change', () => edit(() => onChange(input.value)));
      return input;
    };
    const about = words => {
      const hint = document.createElement('div');
      hint.className = 'hint';
      hint.textContent = words;
      return hint;
    };
    if (type === 'switch' || type === 'door') {
      fields.push(field('colour', select(item.color || 'red', PuzzleArt.COLOR_NAMES.map(name => [name, name]), value => {
        item.color = value;
        state.puzzleColor = value;
      })));
    }
    if (type === 'switch') {
      fields.push(field('kind', select(item.kind || 'lever', [['lever', 'lever (hit it with the sword)'], ['button', 'floor button (stand on it, or put a crate on it)']], value => {
        item.kind = value;
      })));
      fields.push(field('timer (s)', numberInput(item.timer || 0, number => {
        const seconds = Math.max(0, Math.min(60, Math.round(number * 10) / 10));
        if (seconds > 0) item.timer = seconds;
        else delete item.timer;
      }, 0.5)));
      fields.push(about(item.kind === 'button'
        ? 'Down while the boy or a crate stands on it. With a timer it stays down that many seconds after it is let go of (0: it springs up at once).'
        : 'The sword throws it, and throws it back. With a timer it springs back by itself after that many seconds (0: it stays).'));
      fields.push(linkChecklist('switch', item), closerChecklist('switch', item));
    }
    if (type === 'door') {
      fields.push(field('height', numberInput(doorHeightOf(item), number => setDoorHeight(item, number), 0.5)));
      fields.push(about('Or drag the gate\'s top up or down. 5 high is more than the boy can jump, even off a crate (in normal gravity: worlds where he jumps higher need taller gates).'));
      fields.push(field('closing speed', numberInput(item.closeSpeed || Forest.Puzzles.DOOR_CLOSE_SPEED, number => {
        const speed = Math.max(0.5, Math.min(40, Math.round(number * 10) / 10));
        if (speed !== Forest.Puzzles.DOOR_CLOSE_SPEED) item.closeSpeed = speed;
        else delete item.closeSpeed;
      }, 0.5)));
      fields.push(about(`How fast the bars come down, in tiles a second (usual: ${Forest.Puzzles.DOOR_CLOSE_SPEED}). Lower is slower: 1 takes about a second for each tile of height.`));
      fields.push(field(item.closedBy ? 'starts open' : `inverted (open until ${item.anySwitch ? 'one of its switches is' : 'its switches are all'} on)`, checkbox(item.invert, checked => {
        if (checked) item.invert = true;
        else delete item.invert;
      })));
      fields.push(field('any one switch opens it (else it needs all)', checkbox(item.anySwitch, checked => {
        if (checked) item.anySwitch = true;
        else delete item.anySwitch;
      })));
      fields.push(about('For a lever on each side: tick this, and tick both levers under "opened by". Give them a timer, or the gate a closing switch, so that it shuts again.'));
      fields.push(linkChecklist('door', item), closerChecklist('door', item));
    }
    if (type === 'block') {
      fields.push(about('The boy pushes it by walking into it. He can stand on it, it holds floor buttons down and stops fireballs. One that falls down a pit, or is smashed with the sword, comes back here.'));
    }
    return fields;
  }

  /** The gates a switch opens, or the switches that open a gate: one checkbox each. */
  function linkChecklist(type, item) {
    const lv = level();
    const others = type === 'switch' ? (lv.doors || []) : (lv.switches || []);
    const box = document.createElement('div');
    box.className = 'abilities';
    const heading = document.createElement('div');
    const byColour = type === 'door' && !Array.isArray(item.switches);
    heading.innerHTML = type === 'switch'
      ? '<b>opens gates</b> <span class="hint">a gate needs ALL its switches on, unless it is set to open with any one of them</span>'
      : `<b>opened by</b> <span class="hint">${byColour ? 'every switch of its colour' : 'only the ticked switches'}, ${item.anySwitch ? 'ANY ONE of them is enough' : 'while ALL are on'}</span>`;
    box.append(heading);
    const list = document.createElement('div');
    list.className = 'ability-list';
    if (!others.length) {
      const none = document.createElement('div');
      none.className = 'hint';
      none.textContent = type === 'switch' ? 'No gates in this level yet.' : 'No switches in this level yet.';
      list.append(none);
    }
    [...others].sort((a, b) => a.x - b.x).forEach(other => {
      const entry = type === 'switch' ? item : other;
      const door = type === 'switch' ? other : item;
      const row = document.createElement('label');
      const input = checkbox(switchOpensDoor(entry, door), isLinked => linkSwitch(lv, entry, door, isLinked));
      row.append(input, ` ${puzzleName(type === 'switch' ? 'door' : 'switch', other)}`);
      list.append(row);
    });
    box.append(list);
    if (type === 'door' && !byColour) {
      const reset = document.createElement('button');
      reset.textContent = 'Go by colour again';
      reset.title = 'Forget the ticks: every switch of the gate\'s colour opens it';
      reset.addEventListener('click', () => edit(() => delete item.switches));
      box.append(reset);
    }
    return box;
  }

  /** The gates a switch closes, or the switches that close a gate: one checkbox each. */
  function closerChecklist(type, item) {
    const lv = level();
    const others = type === 'switch' ? (lv.doors || []) : (lv.switches || []);
    const box = document.createElement('div');
    box.className = 'abilities';
    const heading = document.createElement('div');
    heading.innerHTML = type === 'switch'
      ? '<b>closes gates</b> <span class="hint">such a gate stays open once it is opened, until this is used</span>'
      : '<b>closed by</b> <span class="hint">tick one and the gate stays open once it is opened, until ANY of these is used (none: it closes when its own switches go off)</span>';
    const list = document.createElement('div');
    list.className = 'ability-list';
    [...others].sort((a, b) => a.x - b.x).forEach(other => {
      const entry = type === 'switch' ? item : other;
      const door = type === 'switch' ? other : item;
      const row = document.createElement('label');
      row.append(checkbox(switchClosesDoor(entry, door), isLinked => linkCloser(lv, entry, door, isLinked)), ` ${puzzleName(type === 'switch' ? 'door' : 'switch', other)}`);
      list.append(row);
    });
    box.append(heading, list);
    return box;
  }

  // ==========================================
  // Message boards (drawn with the game's own art, see Forest.SignArt)
  // ==========================================
  const signPictures = new Map();
  /** The board and its text as pictures, for this world (kept while the sign stays the same). */
  function signPicture(sign) {
    const key = JSON.stringify([level().world, sign.text, sign.effect, sign.size, sign.ink, sign.width]);
    if (!signPictures.has(key)) {
      if (signPictures.size > 200) signPictures.clear();
      const box = Forest.SignArt.layout(sign, level().world);
      // A scrolling sign shows its text part way in, so it can be read in the editor
      const scroll = box.effect === 'scroll' ? box.textWidth : 0;
      signPictures.set(key, { box, board: Forest.SignArt.paintBoard(sign, level().world), text: Forest.SignArt.paintText(sign, level().world, scroll) });
    }
    return signPictures.get(key);
  }

  /** A sign's size in world units: the board with its legs. */
  function signSize(sign) {
    const { box } = signPicture(sign);
    return { width: box.width * PIXEL_SCALE, height: box.height * PIXEL_SCALE };
  }

  /** A message board, in its place in the stack (see drawStack). */
  function drawSignPiece(sign) {
    const top = trapTop(sign);
    drawDropLine(sign.x, top);
    drawSign(sign, top);
  }

  function drawSign(sign, top) {
    const { box, board, text: words } = signPicture(sign);
    const left = toScreenX(sign.x - (box.width * PIXEL_SCALE) / 2);
    const topPx = toScreenY(top + box.height * PIXEL_SCALE);
    const pixel = state.zoom * PIXEL_SCALE;
    context.imageSmoothingEnabled = false;
    context.drawImage(board, left, topPx, box.width * pixel, box.height * pixel);
    context.drawImage(words, left + box.textLeft * pixel, topPx + box.textTop * pixel, box.textWidth * pixel, box.textHeight * pixel);
    if (box.effect !== 'still') text(box.effect === 'blink' ? 'blinks' : 'scrolls ⟶', sign.x, top + box.height * PIXEL_SCALE + 0.15, '#ffcf5a');
  }

  /** A swinging axe: its pivot and chain, the arc its blade swings through, and the blade at the bottom. */
  function drawHangingTrap(x, top) {
    const { pivotHeight, length, swing } = Levels.PENDULUM;
    const pivotY = top + pivotHeight;
    const blade = top + HANG_LOW;
    // The arc (dashed)
    context.setLineDash([3, 3]);
    context.strokeStyle = 'rgba(255, 150, 40, 0.6)';
    context.beginPath();
    const steps = 16;
    for (let i = 0; i <= steps; i++) {
      const angle = -swing + (2 * swing * i) / steps;
      const px = toScreenX(x + length * Math.sin(angle));
      const py = toScreenY(pivotY - length * Math.cos(angle));
      if (i === 0) context.moveTo(px, py);
      else context.lineTo(px, py);
    }
    context.stroke();
    context.setLineDash([]);
    // The chain, the pivot and the blade
    context.strokeStyle = '#8a8f99';
    context.beginPath();
    context.moveTo(toScreenX(x) + 0.5, toScreenY(pivotY));
    context.lineTo(toScreenX(x) + 0.5, toScreenY(blade));
    context.stroke();
    rect(x - 0.25, pivotY, x + 0.25, pivotY + 0.25, '#3a3f48', '#8a8f99');
    rect(x - BLADE_HALF, blade - BLADE_HALF, x + BLADE_HALF, blade + BLADE_HALF, 'rgba(255, 150, 40, 0.5)', '#ff9628');
    text('⚠', x, blade - 0.15, '#fff', 'center', Math.max(9, state.zoom * 0.45));
  }

  /** While a trap or egg is held up in the air: a dotted line down to where it will drop. */
  function drawDropLine(x, top) {
    const landing = standingTopBelow(x, top);
    if (top - landing <= 0.05) return;
    context.setLineDash([3, 3]);
    context.strokeStyle = '#ffcf5a';
    context.beginPath();
    context.moveTo(toScreenX(x) + 0.5, toScreenY(top));
    context.lineTo(toScreenX(x) + 0.5, toScreenY(landing));
    context.moveTo(toScreenX(x - 0.4), toScreenY(landing) + 0.5);
    context.lineTo(toScreenX(x + 0.4), toScreenY(landing) + 0.5);
    context.stroke();
    context.setLineDash([]);
  }

  canvas.addEventListener('pointerup', () => {
    const { drag } = state;
    state.drag = null;
    if (drag && drag.mode === 'box') {
      const box = { left: Math.min(drag.startX, drag.x), right: Math.max(drag.startX, drag.x), bottom: Math.min(drag.startY, drag.y), top: Math.max(drag.startY, drag.y) };
      const picked = pickedPieces();
      const found = piecesInBox(box).filter(piece => !picked.some(other => samePiece(other, piece)));
      pick([...picked, ...found]);
      refreshAll();
      return;
    }
    if (drag && drag.mode === 'group' && !drag.moved) {
      // A click (no drag) on one of the picked pieces picks just that one
      const hit = hitTest(drag.startX, drag.startY);
      if (hit) pick([hit]);
      refreshAll();
      return;
    }
    if (!drag || drag.mode === 'pan' || !drag.moved) return;
    if (drag.mode === 'group') settleTraps(state.selection.items);
    else dropTrap();
    // One undo step for the whole drag
    state.undo.push({ index: state.index, level: drag.before });
    if (state.undo.length > UNDO_LIMIT) state.undo.shift();
    state.redo = [];
    // A dragged arena drags its own copy of the selection object, so look it up again
    changed();
  });

  canvas.addEventListener('wheel', event => {
    event.preventDefault();
    if (event.ctrlKey) {
      const before = toWorldX(event.offsetX);
      const index = ZOOM_LEVELS.indexOf(state.zoom);
      const next = ZOOM_LEVELS[Math.max(0, Math.min(ZOOM_LEVELS.length - 1, index + (event.deltaY < 0 ? 1 : -1)))];
      setZoom(next, event.offsetX, before);
      return;
    }
    // The wheel scrolls along the level (Shift or a sideways wheel too)
    const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
    state.camX += delta / state.zoom;
    draw();
  }, { passive: false });

  canvas.addEventListener('contextmenu', event => event.preventDefault());
  canvas.addEventListener('pointerenter', () => { state.pointerInside = true; });
  canvas.addEventListener('pointerleave', () => { state.pointerInside = false; });

  function setZoom(zoom, anchorPx = width() / 2, anchorX = toWorldX(width() / 2)) {
    state.zoom = zoom;
    state.camX = anchorX - anchorPx / zoom;
    draw();
    refreshStatus();
  }

  // ==========================================
  // Keys and buttons
  // ==========================================
  window.addEventListener('keydown', event => {
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(event.target.tagName)) return;
    const ctrl = event.ctrlKey || event.metaKey;
    const step = snapStep() * (event.shiftKey ? 10 : 1);
    if (ctrl && event.key.toLowerCase() === 'z') {
      event.preventDefault();
      if (event.shiftKey) redo();
      else undo();
    } else if (ctrl && event.key.toLowerCase() === 'y') {
      event.preventDefault();
      redo();
    } else if (ctrl && event.key.toLowerCase() === 's') {
      event.preventDefault();
      saveToFile();
    } else if (ctrl && event.key.toLowerCase() === 'c') {
      event.preventDefault();
      copySelection();
    } else if (ctrl && event.key.toLowerCase() === 'x') {
      event.preventDefault();
      copySelection({ cut: true });
    } else if (ctrl && event.key.toLowerCase() === 'v') {
      event.preventDefault();
      paste();
    } else if (ctrl && event.key.toLowerCase() === 'a') {
      event.preventDefault();
      setTool('select');
      pick(piecesInBox({ left: -Infinity, right: Infinity, bottom: -Infinity, top: Infinity }));
      refreshAll();
    } else if (ctrl && event.key.toLowerCase() === 'd') {
      event.preventDefault();
      duplicateSelection();
    } else if (ctrl && (event.code === 'BracketRight' || event.code === 'BracketLeft')) {
      event.preventDefault();
      restack(pickedPieces(), event.code === 'BracketLeft');
    } else if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault();
      deleteSelection();
    } else if (event.key === 'Escape') {
      setTool('select');
      state.selection = null;
      refreshAll();
    } else if (event.key.startsWith('Arrow') && state.selection) {
      event.preventDefault();
      const moves = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
      nudge(...moves[event.key]);
    }
  });

  document.querySelectorAll('#tools [data-tool]').forEach(button => button.addEventListener('click', () => setTool(button.dataset.tool)));
  enemyKindSelect.addEventListener('change', () => setTool('enemy'));
  trapKindSelect.addEventListener('change', () => setTool('special'));
  fillQuestItems(questItemSelect, '', { usualLabel: "the quest's item" });
  levelSelect.addEventListener('change', () => goToLevel(Number(levelSelect.value)));
  document.getElementById('btn-prev-level').addEventListener('click', () => goToLevel(state.index - 1));
  document.getElementById('btn-next-level').addEventListener('click', () => goToLevel(state.index + 1));
  document.getElementById('btn-zoom-in').addEventListener('click', () => setZoom(ZOOM_LEVELS[Math.min(ZOOM_LEVELS.length - 1, ZOOM_LEVELS.indexOf(state.zoom) + 1)]));
  document.getElementById('btn-zoom-out').addEventListener('click', () => setZoom(ZOOM_LEVELS[Math.max(0, ZOOM_LEVELS.indexOf(state.zoom) - 1)]));
  document.getElementById('btn-undo').addEventListener('click', undo);
  document.getElementById('btn-redo').addEventListener('click', redo);
  document.getElementById('btn-copy').addEventListener('click', () => copySelection());
  document.getElementById('btn-delete').addEventListener('click', deleteSelection);
  document.getElementById('btn-paste').addEventListener('click', () => {
    // From the button the mouse is up here, not over the level: it goes beside the original
    state.pointerInside = false;
    paste();
  });
  document.getElementById('btn-save').addEventListener('click', saveToFile);
  document.getElementById('btn-download').addEventListener('click', () => download());
  // Back in the editor: the file may have changed meanwhile
  window.addEventListener('focus', () => catchUpWithFile());
  document.getElementById('btn-play').addEventListener('click', () => playTest(false));
  document.getElementById('btn-play-boss').addEventListener('click', () => playTest(true));
  document.getElementById('btn-coins').addEventListener('click', () => {
    if (!confirm('Throw away every coin in this level and lay them out again automatically?')) return;
    edit(() => { level().coins = Levels.autoCoinsFor(theme(), level()); });
    say(`${level().coins.length} coins laid out.`);
  });
  document.getElementById('btn-regenerate').addEventListener('click', () => {
    if (!confirm('Throw this level away and roll a brand new random one? (Undo brings it back.)')) return;
    const seed = Math.floor(Math.random() * 0x7fffffff);
    const generated = Levels.generate(theme(), { position: state.index, seed });
    edit(() => {
      state.levels[state.index] = { world: level().world, seed, ...Levels.layoutOf(generated) };
      state.selection = null;
    });
    say(`New layout (seed ${seed}).`);
  });
  document.getElementById('btn-revert').addEventListener('click', () => {
    const saved = fileLevels()[state.index];
    if (!saved) return;
    if (!confirm('Undo every unsaved change to this level?')) return;
    edit(() => {
      state.levels[state.index] = saved;
      state.selection = null;
    });
  });
  storyStartInput.addEventListener('change', () => setStory('storyStart', storyStartInput.value));
  storyEndInput.addEventListener('change', () => setStory('storyEnd', storyEndInput.value));
  document.getElementById('btn-level-earlier').addEventListener('click', () => moveLevel(-1));
  document.getElementById('btn-level-later').addEventListener('click', () => moveLevel(1));
  document.getElementById('btn-story-default').addEventListener('click', () => {
    const usual = usualStory();
    edit(() => {
      if (!level().storyStart) level().storyStart = usual.storyStart;
    });
  });
  document.getElementById('btn-story-clear').addEventListener('click', () => {
    if (!level().storyStart && !level().storyEnd) return;
    if (!confirm('Throw away this level\'s own text and use the usual story? (Undo brings it back.)')) return;
    edit(() => {
      delete level().storyStart;
      delete level().storyEnd;
    });
  });
  snapSelect.addEventListener('change', () => snapSelect.blur());
  window.addEventListener('resize', resize);
  window.addEventListener('beforeunload', event => {
    // The draft is kept anyway; this is just a reminder that the file isn't saved yet
    if (isDirty()) event.preventDefault();
  });

  // ==========================================
  // Start
  // ==========================================
  const draft = loadDraft();
  if (draft && draft.levels.length > 0) {
    const draftText = CampaignFormat.toFileText({ version: 1, levels: draft.levels });
    // A draft that is just the file it was made from, unedited, has nothing to keep (the file may be newer)
    const hasEdits = fingerprint(draftText) !== draft.savedFingerprint;
    if (draftText !== savedText && hasEdits) {
      // Unsaved edits from last time, made on top of the file as it is now
      if (draft.savedFingerprint === fingerprint(savedText) || confirm('The browser has unsaved edits, but the level file has changed since they were made. Keep the edits? (Cancel loads the file instead.)')) {
        state.levels = draft.levels;
        say('Unsaved edits from last time are back (Save to keep them in the file).');
      }
    }
  }
  storeDraft(); // so PLAY TEST and the game never find an out-of-date draft
  if (state.levels.length === 0) {
    say('No campaign levels found (src/campaign/campaignLevels.js).', 'error');
  } else {
    fillLevelSelect();
    goToLevel(0);
  }
  setTool('select');
  resize();
  checkSaveServer();
})(window.Forest);

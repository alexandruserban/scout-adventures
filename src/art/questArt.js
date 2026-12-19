/**
 * Pixel art for the story's quest things (see Forest.Quests): what a level's quest asks the boy to
 * collect, strike or follow (spice bags, crypto coins, video tapes, robot parts, pies...), plus a
 * lamp for dark domes and the earth block a trapped native waits inside.
 *
 * Each picture is rows of palette keys ('.' is see-through), painted once into a canvas.
 *   Forest.QuestArt.canvas('spice')   // a canvas
 *   Forest.QuestArt.ITEMS.spice.name  // 'Spice bag'
 */
(function (Forest) {
  /**
   * Every quest item: its name (singular and for the counter), what touching it does (collect:
   * picked up; hit: struck with the sword; trail: a marker that fades as he passes) and its picture.
   */
  const ITEMS = {
    spice: {
      name: 'Spice bag', plural: 'Spice bags', icon: '🌶', use: 'collect',
      palette: { k: '#3a1d0e', b: '#a0612b', l: '#c98a4a', r: '#d8362a', o: '#ff8a2a', t: '#e8d28a' },
      rows: [
        '...kkkk...',
        '..ktttk...',
        '...kkk....',
        '..kbbbbk..',
        '.kblbbbbk.',
        'kbrorbrobk',
        'kbbrobrobk',
        'kblbbbbbbk',
        '.kbbbbbbk.',
        '..kkkkkk..'
      ]
    },
    crypto: {
      name: 'Crypto coin', plural: 'Crypto coins', icon: '₿', use: 'collect',
      palette: { k: '#5a3200', o: '#f7931a', y: '#ffc14d', w: '#fff3cf' },
      rows: [
        '...kkkk...',
        '.kkooook..',
        '.kowwwyok.',
        'kooowoyook',
        'koowwwyook',
        'kooowowyok',
        'koowwwyook',
        '.koowyook.',
        '.kkooook..',
        '...kkkk...'
      ]
    },
    contract: {
      name: 'Contract', plural: 'Contracts signed', icon: '📜', use: 'collect',
      palette: { k: '#3a2a12', p: '#f3e6c4', l: '#9a8a6a', r: '#c8302a' },
      rows: [
        'kkkkkkkk',
        'kppppppk',
        'kpllllpk',
        'kppppppk',
        'kpllllpk',
        'kppppppk',
        'kplrrrpk',
        'kkkkkkkk'
      ]
    },
    video: {
      name: 'Video tape', plural: 'Videos', icon: '📼', use: 'collect',
      palette: { k: '#101014', b: '#2b2b36', w: '#d8d8e8', r: '#ff3b5c', g: '#7a7a8a' },
      rows: [
        'kkkkkkkkkk',
        'kbbbbbbbbk',
        'kbwwbbwwbk',
        'kbwgbbgwbk',
        'kbwwbbwwbk',
        'kbbbbbbbbk',
        'kbrrrrrrbk',
        'kkkkkkkkkk'
      ]
    },
    part: {
      name: 'Robot part', plural: 'Robot parts', icon: '⚙', use: 'collect',
      palette: { k: '#1a1d24', m: '#8a96a8', l: '#c8d2e0', r: '#ff4a3a' },
      rows: [
        '...kk.....',
        '..kmmk.kk.',
        '.kmllmkmk.',
        'kmlrrlmmk.',
        'kmlrrlmk..',
        '.kmllmmk..',
        '..kmmkmmk.',
        '...kk.kmk.',
        '.......k..'
      ]
    },
    pie: {
      name: 'Cream pie', plural: 'Cream pies', icon: '🥧', use: 'collect',
      palette: { k: '#202020', w: '#f8f8f8', l: '#c8c8c8', g: '#888888', d: '#555555' },
      rows: [
        '..kkkkkk..',
        '.kwwwwwwk.',
        'kwwlwwlwwk',
        'kwwwwwwwwk',
        'kgggggggggk',
        '.kdgdgdgdk.',
        '..kkkkkkk..'
      ]
    },
    strand: {
      name: 'Prism strand', plural: 'Prism strands', icon: '🌈', use: 'collect',
      palette: { r: '#ff4a5a', o: '#ff9a2a', y: '#ffe14d', g: '#4fd86a', b: '#4aa8ff', i: '#6a5aff', v: '#c35aff', w: '#ffffff' },
      rows: [
        '....w...',
        '...rw...',
        '...o.w..',
        '..y..w..',
        '..g...w.',
        '.b....w.',
        '.i.....w',
        'v.......'
      ]
    },
    crumb: {
      name: 'Pantry crumb', plural: 'Pantry crumbs', icon: '🍪', use: 'collect',
      palette: { k: '#5a3416', b: '#c88a4a', l: '#e8b56e', c: '#3a2210' },
      rows: [
        '..kkkk...',
        '.kblllk..',
        'kbbcbllk.',
        'kblbbbbbk',
        'kbbbbcbbk',
        '.kbcbbbk.',
        '..kkkkk..'
      ]
    },
    lemon: {
      name: 'Sour-lemon drop', plural: 'Sour-lemon drops', icon: '🍋', use: 'collect',
      palette: { k: '#6a5a00', y: '#ffe14d', l: '#fff6a8', g: '#b8d23a' },
      rows: [
        '...kkk...',
        '.kkyyykk.',
        'kyyllyyyk',
        'kylyyyygk',
        'kyyyyyygk',
        '.kkyyykk.',
        '...kkk...'
      ]
    },
    pick: {
      name: 'Golden guitar pick', plural: 'Guitar picks', icon: '🎸', use: 'collect',
      palette: { k: '#5a3a00', y: '#ffc93a', l: '#fff0a0' },
      rows: [
        'kkkkkkkkk',
        'kyllyyyyk',
        'kylyyyyyk',
        '.kyyyyyk.',
        '.kyyyyyk.',
        '..kyyyk..',
        '...kyk...',
        '....k....'
      ]
    },
    dust: {
      name: 'Pixie dust bag', plural: 'Pixie dust', icon: '✨', use: 'collect',
      palette: { k: '#3a1a4a', p: '#ff7ad9', l: '#ffc2f0', y: '#ffe14d', w: '#ffffff' },
      rows: [
        'y...w...y',
        '...kkk...',
        '..kplpk..',
        '.kppppplk',
        'kpplppppk',
        'kppppyppk',
        '.kppppppk',
        '..kkkkkk.'
      ]
    },
    garbage: {
      name: 'Garbage', plural: 'Garbage caught', icon: '🗑', use: 'catch',
      palette: { k: '#1d2a22', g: '#5a7a5a', l: '#8aa88a', b: '#a06a3a', r: '#c8302a' },
      rows: [
        '..kkkkk..',
        '.kgllggk.',
        'kgglgrggk',
        'kgbgggggk',
        'kggggbggk',
        '.kggggk..',
        '..kkkk...'
      ]
    },
    beacon: {
      name: 'Probe beacon', plural: 'Beacons smashed', icon: '📡', use: 'hit',
      palette: { k: '#101820', m: '#6a7a8a', l: '#a8b8c8', g: '#3aff8a', d: '#1a6a3a' },
      rows: [
        '....gg....',
        '...gddg...',
        '....kk....',
        '...kmmk...',
        '..kmllmk..',
        '..kmggmk..',
        '..kmllmk..',
        '.kmmmmmmk.',
        'kkkkkkkkkk'
      ]
    },
    anchor: {
      name: 'Gravity anchor', plural: 'Anchors tethered', icon: '⚓', use: 'hit',
      palette: { k: '#1a1030', v: '#9a5aff', l: '#d8b8ff', m: '#6a6a7a' },
      rows: [
        '...kvk...',
        '..kvlvk..',
        '...kvk...',
        'kmmmvmmmk',
        '....v....',
        '....v....',
        'k...v...k',
        'mk..v..km',
        '.mmmvmmm.'
      ]
    },
    machine: {
      name: 'Asteroid machine', plural: 'Machines stopped', icon: '☄', use: 'hit',
      palette: { k: '#14141c', m: '#6a6a7a', l: '#a8a8b8', r: '#ff3b3b', y: '#ffd84a', g: '#3a3a48' },
      rows: [
        '.....kk.....',
        '....kllk....',
        '...kmllmk...',
        '..kkkkkkkk..',
        '.kmmmmmmmmk.',
        '.kmryrmyrmk.',
        '.kmmmmmmmmk.',
        '.kmggggggmk.',
        '.kmgllllgmk.',
        '.kmggggggmk.',
        'kkkkkkkkkkkk'
      ]
    },
    fan: {
      name: 'Wind machine', plural: 'Wind machines stopped', icon: '🌀', use: 'hit',
      palette: { k: '#2a1a08', b: '#b8862a', l: '#e8c46a', m: '#6a5a3a', g: '#3a2a12' },
      rows: [
        '...kkkkkk...',
        '..kbbbbbbk..',
        '.kbllbbllbk.',
        'kbbblbblbbbk',
        'kbbbbggbbbbk',
        'kbblbggblbbk',
        'kbbllbbllbbk',
        '.kbbbbbbbbk.',
        '..kbbbbbbk..',
        '...kkmmkk...',
        '....kmmk....',
        '..kkkkkkkk..'
      ]
    },
    kiss: {
      name: 'Kiss mark', plural: 'Kisses', icon: '💋', use: 'trail',
      palette: { k: '#5a0a1a', r: '#ff2a5a', l: '#ff8aa8' },
      rows: [
        '.kk..kk.',
        'krrkkrrk',
        'krlrrrrk',
        '.kkkkkk.',
        'krrrrrrk',
        '.krrrrk.',
        '..kkkk..'
      ]
    }
  };

  /** Things that aren't quest items but belong with them. */
  const EXTRAS = {
    lamp: {
      palette: { k: '#2a1a08', b: '#6a4a2a', y: '#ffd84a', l: '#fff6b0' },
      rows: [
        '..kkkk..',
        '.kbbbbk.',
        'kyyllyyk',
        'kyllllyk',
        'kyyllyyk',
        '.kyyyyk.',
        '..kbbk..',
        '...bb...',
        '...bb...',
        '...bb...',
        '..bbbb..'
      ]
    },
    // The earth a trapped native waits in (Quantum Rift): cracks show more with every hit
    earth: {
      palette: { k: '#2a1a0e', e: '#7a5232', l: '#9a6a42', d: '#5a3a22', g: '#3a8a3a' },
      rows: [
        'ggkgggkgggkggg',
        'keeeleeeedeeek',
        'keldeeeeeeleek',
        'keeeeedeeeeeek',
        'keeleeeeleedek',
        'kdeeeeeeeeeeek',
        'keeeeleeedeeek',
        'keedeeeeeeeelk',
        'keeeeeeleeeeek',
        'kleeedeeeeedek',
        'keeeeeeeeleeek',
        'keeleeeeeeeeek',
        'kdeeeeeldeeeek',
        'keeeedeeeeeelk',
        'keleeeeeeeeeek',
        'kkkkkkkkkkkkkk'
      ]
    },
    // A star over a native the quest needs (rescue, sign, free)
    star: {
      palette: { k: '#5a3a00', y: '#ffd84a', l: '#fff6b0' },
      rows: [
        '...k...',
        '..kyk..',
        'kkylykk',
        '.kyyyk.',
        '.kykyk.',
        'kk...kk'
      ]
    },
    // The Pixie Queen, running ahead with her stash (Holo Fae Garden)
    pixie: {
      palette: { k: '#2a0a3a', p: '#ff7ad9', l: '#ffd2f4', s: '#f6d0b0', h: '#c35aff', y: '#ffe14d', w: '#cfe8ff' },
      rows: [
        '....y.y.y....',
        '....yyyyy....',
        '.ww..hhh..ww.',
        'wwww.hssh.www',
        'wwwwwsksswwww',
        '.wwwkssssw.w.',
        '..ww.ppp.ww..',
        '....kpllpk.yy',
        '....kppppkyy.',
        '...kppllppk..',
        '...kpppppppk.',
        '....s....s...'
      ]
    },
    // A spotlight camera on the Starwizard Station
    camera: {
      palette: { k: '#101014', m: '#6a6a7a', l: '#a8a8b8', r: '#ff3b3b' },
      rows: [
        'kkkkkkkk..',
        'kmmmmmmkk.',
        'kmllllmklk',
        'kmmmmmmkk.',
        'kkkkkkkk..',
        '...kk.....',
        '...kk.....',
        '..rk......'
      ]
    },
    // A robot bird that mugs the boy for his pickings (Mech Dragon Keep)
    robobird: {
      palette: { k: '#101418', m: '#8a96a8', l: '#c8d2e0', r: '#ff3b3b', y: '#ffd84a' },
      rows: [
        'k.........k..',
        'mk.......km..',
        'lmk.....kml..',
        '.lmkkkkkml...',
        '..kmmmmmmkkk.',
        '..kmlllmmryy.',
        '...kmmmmmkk..',
        '....kk.kk....'
      ]
    },
    // A sweeping giant spatula (The Giant's Kitchen)
    spatula: {
      palette: { k: '#202020', m: '#a8b0b8', l: '#d8e0e8', b: '#6a3a1a' },
      rows: [
        'kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkk',
        'kllllllllllllllllllllllllllmmmk',
        'kmlmmlmmlmmlmmlmmlmmlmmlmmlmmmk',
        'kmmmmmmmmmmmmmmmmmmmmmmmmmmmmmk',
        'kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkk'
      ]
    }
  };

  const cache = new Map();

  /** A picture's canvas (painted once). */
  function canvas(key) {
    if (cache.has(key)) return cache.get(key);
    const art = ITEMS[key] || EXTRAS[key] || ITEMS.spice;
    const element = document.createElement('canvas');
    element.width = Math.max(...art.rows.map(row => row.length));
    element.height = art.rows.length;
    const context = element.getContext('2d');
    art.rows.forEach((row, y) => [...row].forEach((code, x) => {
      if (!art.palette[code]) return;
      context.fillStyle = art.palette[code];
      context.fillRect(x, y, 1, 1);
    }));
    cache.set(key, element);
    return element;
  }

  /** Quest items by what touching them does ('collect', 'hit', 'trail', 'catch'). */
  const itemsFor = use => Object.keys(ITEMS).filter(key => ITEMS[key].use === use);

  Forest.QuestArt = Object.freeze({ ITEMS, canvas, itemsFor });
})(window.Forest);

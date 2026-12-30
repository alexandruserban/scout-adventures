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
      // Green, so they're never taken for the usual gold coins
      palette: { k: '#06381f', o: '#16b35f', y: '#5cf09a', w: '#f2fff6' },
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
      // Each part is a different piece of the broken robot, with a bright outline and drawn
      // bigger so it stands out against the steel (see pieceCanvas)
      variants: ['partGear', 'partHead', 'partArm', 'partBattery', 'partSpring', 'partNut', 'partLeg', 'partChip', 'part'],
      glow: '#fff27a', scale: 1.4,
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
      // Each one a solid wound-up skein of one colour of the rainbow, outlined so it stands out
      // against the bright sky (see STRAND_COLORS)
      variants: ['strandRed', 'strandOrange', 'strandYellow', 'strandGreen', 'strandBlue', 'strandIndigo', 'strandViolet'],
      glow: '#ffffff', scale: 1.4,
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
    // The Pixie Queen's pixie dust, in round white puffs
    dust: {
      name: 'Pixie dust puff', plural: 'Pixie dust puffs', icon: '☁', use: 'collect',
      palette: { k: '#9a8cc0', w: '#ffffff', d: '#d9d2ee', s: '#e2dcf4' },
      rows: [
        '.....kkkk.....',
        '..kkkwwwwkkk..',
        '.kwwwkwwkwwwk.',
        '.kwwwwwwwwwwk.',
        '..kwwwwwwwwk..',
        'kkwdwwwwwwdwkk',
        'kwwwdwwwwdwwwk',
        'kwwwwwwwwwwwsk',
        '.kwwwwwwwwwsk.',
        '.kswwdwwdwssk.',
        '.kssssksssssk.',
        '..kkkk.kkkkk..'
      ]
    },
    garbage: {
      name: 'Garbage', plural: 'Garbage caught', icon: '🗑', use: 'catch',
      // The falling pieces take turns through these (see pieceCanvas)
      variants: ['garbage', 'junkCan', 'junkBottle', 'junkFishbone', 'junkBoot', 'junkTire', 'junkBag', 'junkBanana', 'junkCup'],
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
      name: 'Gravity anchor', plural: 'Anchors tethered', icon: '⚓', use: 'hit', touch: true,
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
      name: 'Hammer robot', plural: 'Robots stopped', icon: '🔨', use: 'hit',
      // Painted by Forest.RobotArt at twice the detail; it stands still and swings its arm
      robot: true, scale: 0.5, still: true,
      palette: {}, rows: []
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
    // The rest of the garbage raining on Techno-Atlantis (see ITEMS.garbage.variants)
    junkCan: {
      palette: { k: '#1a1a1a', s: '#c8ccd0', r: '#d8362a', w: '#ffffff', d: '#8a1a14' },
      rows: [
        '.kkkkk.',
        'ksssssk',
        'krrrrrk',
        'krwwrrk',
        'krrwwrk',
        'kdrrrrk',
        'kdrrrdk',
        'ksssssk',
        '.kkkkk.'
      ]
    },
    junkBottle: {
      palette: { k: '#0e2a1a', g: '#3aa86a', l: '#9ae8b8', c: '#d8b04a' },
      rows: [
        '...kk...',
        '...cc...',
        '...kk...',
        '..kggk..',
        '.kglggk.',
        '.kglggk.',
        '.kglggk.',
        '.kggggk.',
        '..kkkk..'
      ]
    },
    junkFishbone: {
      palette: { k: '#2a2a3a', w: '#e8eef4', g: '#a8b4c0' },
      rows: [
        'k.........kk.',
        'gk.k.k.k.kwwk',
        '.wwwwwwwwwwkw',
        'gk.k.k.k.kwwk',
        'k.........kk.'
      ]
    },
    junkBoot: {
      palette: { k: '#1a0e08', b: '#6a3a1a', l: '#8a5a2a', s: '#c8c8c8' },
      rows: [
        '.kkkk....',
        '.kbbk....',
        '.kblk....',
        '.kbbk....',
        '.kbbbkkk.',
        'kbblbbbbk',
        'kssssssss',
        'kkkkkkkkk'
      ]
    },
    junkTire: {
      palette: { k: '#0a0a0a', t: '#3a3a3a', g: '#7a7a7a' },
      rows: [
        '..kkkkk..',
        '.ktttttk.',
        'kttkkkttk',
        'ktk.g.ktk',
        'ktkg.gktk',
        'ktk.g.ktk',
        'kttkkkttk',
        '.ktttttk.',
        '..kkkkk..'
      ]
    },
    junkBag: {
      palette: { k: '#2a2a3a', w: '#f0f0f8', b: '#b8c8e8' },
      rows: [
        '.k...k.',
        'kwk.kwk',
        'kwwkwwk',
        'kwbwwwk',
        'kwwwbwk',
        'kwbwwwk',
        '.kwwwk.',
        '..kkk..'
      ]
    },
    junkBanana: {
      palette: { k: '#3a2a00', y: '#ffd84a', b: '#8a6a1a' },
      rows: [
        'bk.......',
        'byk......',
        '.kyk.....',
        '.kyyk....',
        '..kyyyk..',
        '...kyyyyk',
        '....kkkyb'
      ]
    },
    junkCup: {
      palette: { k: '#2a1a1a', w: '#f4f0e8', r: '#e04a4a', s: '#a0e0ff' },
      rows: [
        '.....s.',
        '....s..',
        'kkkkkkk',
        'kwwwwwk',
        '.krrrk.',
        '.kwwwk.',
        '.kwwwk.',
        '..kkk..'
      ]
    },
    // The broken robot's parts in the Mech Dragon Keep (see ITEMS.part.variants)
    partGear: {
      palette: { k: '#1a1d24', m: '#8a96a8', l: '#c8d2e0' },
      rows: [
        '....k....',
        '.k.kmk.k.',
        '..kmmmk..',
        '.kmmlmmk.',
        'kmmlklmmk',
        '.kmmlmmk.',
        '..kmmmk..',
        '.k.kmk.k.',
        '....k....'
      ]
    },
    partHead: {
      palette: { k: '#1a1d24', m: '#8a96a8', l: '#c8d2e0', r: '#ff4a3a', b: '#3ad8ff' },
      rows: [
        '....r....',
        '....k....',
        '.kkkkkkk.',
        'kmmmmmmmk',
        'kmbbmbbmk',
        'kmbbmbbmk',
        'kmmmmmmmk',
        'kmlkkklmk',
        'kmmmmmmmk',
        '.kkkkkkk.'
      ]
    },
    partArm: {
      palette: { k: '#1a1d24', m: '#8a96a8', l: '#c8d2e0', y: '#ffb02e' },
      rows: [
        '.kk.........',
        'kyyk........',
        'kylykkkkk...',
        '.kkmmmmmmk..',
        '...kkkkkkmk.',
        '.........kmk',
        '........klkk',
        '........k..k'
      ]
    },
    partBattery: {
      palette: { k: '#1a1d24', m: '#8a96a8', g: '#3aff8a', d: '#1a8a4a' },
      rows: [
        '..kk..',
        'kkkkkk',
        'kggggk',
        'kgddgk',
        'kggggk',
        'kgddgk',
        'kmmmmk',
        'kmmmmk',
        'kmmmmk',
        'kkkkkk'
      ]
    },
    partSpring: {
      palette: { k: '#1a1d24', m: '#b86a2a', l: '#f0b070' },
      rows: [
        'kkkkkkk',
        '.lmmml.',
        '..lmmml',
        '.lmmml.',
        'lmmml..',
        '.lmmml.',
        '..lmmml',
        'kkkkkkk'
      ]
    },
    partNut: {
      palette: { k: '#1a1d24', m: '#8a96a8', l: '#c8d2e0' },
      rows: [
        '..kkkk..',
        '.kllmmk.',
        'klmkkmmk',
        'kmk..kmk',
        'kmk..kmk',
        'kmmkkmmk',
        '.kmmmmk.',
        '..kkkk..'
      ]
    },
    partLeg: {
      palette: { k: '#1a1d24', m: '#8a96a8', l: '#c8d2e0', r: '#ff4a3a' },
      rows: [
        '.kkk..',
        'kmlmk.',
        'kmlmk.',
        '.krk..',
        'kmmmk.',
        '.kmk..',
        '.klk..',
        '.kmk..',
        'kmmmkk',
        'kkkkkk'
      ]
    },
    partChip: {
      palette: { k: '#101418', l: '#c8d2e0', d: '#2a3040', y: '#ffd84a', g: '#3aff8a' },
      rows: [
        '.l.l.l.',
        'kkkkkkk',
        'kdgdddk',
        'kdddddk',
        'kdddydk',
        'kkkkkkk',
        '.l.l.l.'
      ]
    },
    // The Pixie Queen with her wings down: she flaps between this and 'pixie'
    pixieFlap: {
      palette: { k: '#2a0a3a', Y: '#ffd84a', y: '#c8901a', r: '#ff3a6a', b: '#3ad8ff', h: '#ffb0e8', s: '#f6d0b0', e: '#2a0a3a', l: '#d04a7a', w: '#ffffff', d: '#2a0a3a', P: '#d06aff', p: '#8a2ad8', W: '#e8f6ff', V: '#8ad0ff', m: '#ffc2f0' },
      rows: [
        '......Y..Y..Y......',
        '......YrYYYbY......',
        '......kYYYYYk......',
        '......hsssssh......',
        '......hsesesh......',
        '.WW...hsssssh...WW.',
        'WVVW...hslsh...WVVW',
        'WmVVWdwwwwwwwdWVVmW',
        'WmmVWkPpYYpPkWVmmW.',
        '.WmVVkPppYppPkVVmW.',
        '..WWWkpPYPpkWWW....',
        '.....kpPYPpk.......',
        '....kpppPYPpppk....',
        '...kppPppYppPppk...',
        '...kpppppYpppppk...',
        '..kppPpppppppPppk..',
        '..kpppppppppppppk..',
        '.kpYpYpYpYpYpYpYpk.',
        '.kYYYYYYYYYYYYYYYk.',
        '..kkkkkkkkkkkkkkk..'
      ]
    },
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
    // The Pixie Queen (Holo Fae Garden): crowned, in a royal purple gown with an ermine collar and gold hem, on butterfly wings
    pixie: {
      palette: { k: '#2a0a3a', Y: '#ffd84a', y: '#c8901a', r: '#ff3a6a', b: '#3ad8ff', h: '#ffb0e8', s: '#f6d0b0', e: '#2a0a3a', l: '#d04a7a', w: '#ffffff', d: '#2a0a3a', P: '#d06aff', p: '#8a2ad8', W: '#e8f6ff', V: '#8ad0ff', m: '#ffc2f0' },
      rows: [
        '......Y..Y..Y......',
        '......YrYYYbY......',
        '......kYYYYYk......',
        '.WW...hsssssh...WW.',
        'WVVW..hsesesh..WVVW',
        'WmVVW.hsssssh.WVVmW',
        '.WmVVW.hslsh.WVVmW.',
        '..WmVVdwwwwwdVVmW..',
        '...WWVkPpYpPkVWW...',
        '..WW..kPpYpPk..WW..',
        '.WmVW.kpPYPpk.WVmW.',
        '.WWVWkppPYPppkWVWW.',
        '..WWkpppPYPpppkWW..',
        '...kppPppYppPppk...',
        '...kpppppYpppppk...',
        '..kppPpppppppPppk..',
        '..kpppppppppppppk..',
        '.kpYpYpYpYpYpYpYpk.',
        '.kYYYYYYYYYYYYYYYk.',
        '..kkkkkkkkkkkkkkk..'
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
    // A sweeping giant spatula (The Giant's Kitchen), blade first
    spatula: { paint: paintSpatula }
  };

  /** The Prism Widow's seven strands: [name, colour, its light, its shadow]. */
  const STRAND_COLORS = [
    ['Red', '#ff3a4a', '#ff9aa4', '#b01a2a'], ['Orange', '#ff8a1a', '#ffc27a', '#b0500a'],
    ['Yellow', '#ffd81a', '#fff29a', '#b08a0a'], ['Green', '#2fc85a', '#9af0b0', '#127a32'],
    ['Blue', '#2a8aff', '#9ac8ff', '#0e4ab0'], ['Indigo', '#4a3aff', '#a09aff', '#22188a'],
    ['Violet', '#b03aff', '#e0a8ff', '#6a1aa0']
  ];
  STRAND_COLORS.forEach(([name, color, light, dark]) => {
    EXTRAS[`strand${name}`] = {
      palette: { k: '#2a1440', c: color, l: light, d: dark },
      rows: [
        '...kkkk...',
        '..kclcck..',
        '.kclccdck.',
        'kcllcccdck',
        'kcclccdcck',
        'kccclcdcck',
        '.kccccdck.',
        '..kcdddkcc',
        '...kkkk..c'
      ]
    };
  });

  /**
   * A slotted steel spatula lying on the floor, its blade to the left (the way it sweeps), then a
   * bent neck and a long red handle with a hole to hang it by. The blade's lower edge is the bottom row.
   */
  function paintSpatula() {
    const element = document.createElement('canvas');
    element.width = 88;
    element.height = 24;
    const context = element.getContext('2d');
    const plot = (x, y, color) => { context.fillStyle = color; context.fillRect(x, y, 1, 1); };
    // The blade: wide at the front edge, its corners rounded, narrowing to the neck
    const inBlade = (x, y) => {
      if (x < 0 || x > 38) return false;
      const inset = x < 3 ? [3, 1, 1][x] : (x > 28 ? Math.ceil((x - 28) * 0.62) : 0);
      return y >= 6 + inset && y <= 23 - inset;
    };
    const isSlot = (x, y) => x >= 7 && x <= 27 && [9, 10, 14, 15, 19, 20].includes(y);
    for (let x = 0; x <= 38; x++) {
      for (let y = 0; y < 24; y++) {
        if (!inBlade(x, y)) continue;
        const isEdge = !inBlade(x - 1, y) || !inBlade(x + 1, y) || !inBlade(x, y - 1) || !inBlade(x, y + 1);
        if (isEdge) plot(x, y, '#20242c');
        else if (isSlot(x, y)) plot(x, y, y % 5 === 4 ? '#20242c' : '#3a404c');
        else if (x < 4) plot(x, y, '#ffffff'); // the sharp front edge
        else if (isSlot(x, y - 1)) plot(x, y, '#f4f8fc');
        else plot(x, y, (x + y) % 23 < 5 ? '#eef3f8' : (y > 17 ? '#98a4b2' : '#bcc6d2'));
      }
    }
    // The neck and the handle, rising gently from the blade
    const NECK = ['#20242c', '#eef3f8', '#aab4c0', '#6e7a88', '#20242c'];
    const HANDLE = ['#2a0c0c', '#ff8a74', '#e2402e', '#d03426', '#d03426', '#a82218', '#7c1610', '#2a0c0c'];
    for (let x = 37; x < 88; x++) {
      const isHandle = x >= 53;
      const middle = 14.5 - Math.min(1, (x - 37) / 14) * 4 - Math.max(0, x - 51) * 0.09;
      const colors = isHandle ? HANDLE : NECK;
      const top = Math.round(middle - colors.length / 2);
      const isEnd = x === 53 || x === 87;
      colors.forEach((color, row) => {
        if (isEnd && (row === 0 || row === colors.length - 1)) return;
        const isHole = x >= 80 && x <= 83 && (row === 3 || row === 4);
        if (isHole) return;
        plot(x, top + row, isEnd ? colors[0] : color);
      });
      if (x === 58 || x === 66) plot(x, top + 3, '#ffd8c8'); // rivets
    }
    return element;
  }

  const cache = new Map();

  /** A picture's canvas (painted once). One with a `glow` colour gets a bright outline round it. */
  function canvas(key, glow = null) {
    const cacheKey = glow ? `${key}|${glow}` : key;
    if (cache.has(cacheKey)) return cache.get(cacheKey);
    const art = ITEMS[key] || EXTRAS[key] || ITEMS.spice;
    if (art.robot) {
      cache.set(cacheKey, Forest.RobotArt.preview());
      return cache.get(cacheKey);
    }
    if (art.paint) {
      cache.set(cacheKey, art.paint());
      return cache.get(cacheKey);
    }
    const pad = glow ? 1 : 0;
    const width = Math.max(...art.rows.map(row => row.length));
    const element = document.createElement('canvas');
    element.width = width + pad * 2;
    element.height = art.rows.length + pad * 2;
    const context = element.getContext('2d');
    const filled = (x, y) => Boolean(art.rows[y] && art.palette[art.rows[y][x]]);
    if (glow) {
      context.fillStyle = glow;
      for (let y = -1; y <= art.rows.length; y++) {
        for (let x = -1; x <= width; x++) {
          if (!filled(x, y) && (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1))) {
            context.fillRect(x + pad, y + pad, 1, 1);
          }
        }
      }
    }
    art.rows.forEach((row, y) => [...row].forEach((code, x) => {
      if (!art.palette[code]) return;
      context.fillStyle = art.palette[code];
      context.fillRect(x + pad, y + pad, 1, 1);
    }));
    cache.set(cacheKey, element);
    return element;
  }

  /**
   * The canvas for the `index`th piece of a quest item: one with `variants` (garbage, robot
   * parts) takes turns through them, and one with `glow` gets its outline.
   */
  function pieceCanvas(key, index = 0) {
    const art = ITEMS[key];
    if (!art) return canvas(key);
    const variants = art.variants && art.variants.length ? art.variants : [key];
    const picture = variants[((index % variants.length) + variants.length) % variants.length];
    return canvas(picture, art.glow || null);
  }

  /** Quest items by what touching them does ('collect', 'hit', 'trail', 'catch'). */
  const itemsFor = use => Object.keys(ITEMS).filter(key => ITEMS[key].use === use);

  Forest.QuestArt = Object.freeze({ ITEMS, canvas, pieceCanvas, itemsFor });
})(window.Forest);

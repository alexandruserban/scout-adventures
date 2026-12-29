/**
 * The native folk of each world: a small group of 3-5 friendly humanoids standing near the start
 * of every level. They stand idle, breathing, weapon in hand, and clicking (or tapping) one opens a
 * pop-up with what they have to tell him. Each world has its own people (see TRIBES): their look,
 * their names and the things they say. They're painted here, pixel by pixel, from a few parts.
 *
 * A level can place its own (the level editor's 🧑 Native tool), as many as it likes:
 *   "natives": [{ "x": 7.1, "y": 0, "name": "KORU", "lines": ["Help us!", "The beetles took our village."], "tribe": "ice" }, ...]
 * x and y (the surface they stand on) are needed; the rest is optional: a name (else one of their
 * people's), what they say (one line after another; else their people's sayings), another world's
 * people to borrow, and "talkAgain": true for one he can talk to over and over (else just once).
 * "{air}" in a line becomes the seconds of air he has left as it's said (levels where it runs out).
 * The first natives along the level, and the ground they stand on, are a haven: no monster comes
 * there or attacks him there (see Natives.havenOf). A level without "natives" gets the usual group at its start (defaultSpots);
 * an empty list means none.
 */
(function (Forest) {
  const { PIXEL_SCALE, GROUND_Y } = Forest.Config;
  const { createSprite, createSpriteMesh, removeMesh } = Forest.Graphics;

  /** With the characters: in front of the ground, its flowers, ledges and gates (up to 0.14), behind the monsters (0.25) and the boy (0.3). */
  const NATIVE_Z = 0.2;
  const SPRITE_WIDTH = 20;
  const SPRITE_HEIGHT = 24;
  /** The group stands ahead of the boy's start, this far along, then a step apart. */
  const FIRST_OFFSET = 2.2;
  const STEP = [1.05, 1.5];
  const SEARCH_DISTANCE = 14;
  /** Breathing: how fast, and half how much taller they stand at the top of a breath (0.02: 4% taller, about a pixel). */
  const BREATH_SPEED = 2.2;
  const BREATH_STRETCH = 0.02;
  /** Natives this close (along the ground, and in height) stand together and are heard in one go. */
  const GROUP_GAP = 2.5;
  const GROUP_HEIGHT = 1.2;
  /** Clicks this far outside a native still count (fingers are big). */
  const HIT_PADDING = 0.35;
  /** Each picture has an outline row under the feet: drawn this much lower, the feet touch the ground. */
  const FEET_SINK = -PIXEL_SCALE;
  /** A sword swing this close (in front of the boy, or just behind him) talks to a native. */
  const SWING_REACH = 1.6;
  const BEHIND_REACH = 0.35;
  /** He's still safe this far past the end of the first natives' ground (his feet half over the edge). */
  const HAVEN_EDGE = 0.3;
  /** Sword hits it takes to break a trapped native out of the earth. */
  const TRAP_HITS = 3;
  /** A hit earth block flickers white and shakes this long, switching every FLICKER_STEP seconds. */
  const FLICKER_SECONDS = 0.32;
  const FLICKER_STEP = 0.05;
  /** The earth's colours, for the clumps that fly off it. */
  const DIRT_COLORS = ['#7a5232', '#9a6a42', '#5a3a22', '#2a1a0e', '#3a8a3a'];

  /** A white copy of a picture's shape: the earth's flicker when hit. */
  function whiteShape(canvas) {
    const copy = document.createElement('canvas');
    copy.width = canvas.width;
    copy.height = canvas.height;
    const context = copy.getContext('2d');
    context.drawImage(canvas, 0, 0);
    context.globalCompositeOperation = 'source-in';
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, copy.width, copy.height);
    return copy;
  }

  /**
   * Each world's people. head: what they wear on their heads (see paintHead); held: what they
   * carry (see paintHeld). skins/cloths: two of each, so a group isn't all alike.
   */
  const TRIBES = {
    // Made to look like the game's maker: light skin, very short dark hair, beard and moustache, in scout clothes
    forest: {
      // Old Earth: humans. Two men (the first like the game's maker: buzz cut, beard and moustache) and a woman
      tribe: 'MOSSKIN', skins: ['#f1c9a5', '#e8b98f', '#f6d8c0'], hair: '#2a1c12', hairs: ['#2a1c12', '#5a3a1e', '#8a3a1a'],
      hairStyles: ['buzz', 'short', 'ponytail', 'curly', 'spiky', 'long'], facials: ['both', 'stubble', 'none', 'moustache'],
      cloths: ['#c8a86a', '#bfa060'], trim: '#c8302a',
      head: 'none', held: 'staff', outfit: 'scout',
      names: ['KORU', 'FENWA', 'ODDLE', 'BRIA', 'TAMSO'],
      lines: [
        'Welcome, little scout! The trees told us you were coming.',
        'The mushrooms here grow angry when the moon is wrong. Watch your step!',
        'Ledges that go up and down? Wait for them. The forest is patient.',
        'We planted every tree you see. Please don\'t chop them.',
        'Collect the shiny coins. The crows steal them otherwise.',
        'Something big lives at the end of the path. Be brave!'
      ]
    },
    treetops: {
      tribe: 'CANOPY FOLK', skins: ['#d9a066', '#b5814c'], hair: '#5a3a1e', cloths: ['#8a5a2b', '#a3742f'], trim: '#e8d28a',
      head: 'feathers', held: 'basket',
      names: ['PIPWI', 'ALORA', 'TIKKET', 'SURI', 'BRANWEL'],
      spare: [2],
      lines: [
        'Never seen anything walk up here without wings. How do you even stay on the clouds? Pure stubbornness?',
        'Look at you—terribly bald! Where are your pinfeathers? Did you lose a fight with a molting season?',
        'Care for a fresh earthworm? Still kicking! Wait—why is your face turning green?',
        'Five of our flock got blown into the storm! Their feathers are soaked—help us bring them home!',
        'Don\'t trust the puffy ledges too long. They look solid right up until they remember they\'re mist.'
      ]
    },
    dungeon: {
      tribe: 'GLOOMWARDS', skins: ['#9aa3a8', '#7f8a90'], hair: '#2b2b33', cloths: ['#4a3f5c', '#5c4a3a'], trim: '#c9a227',
      head: 'hood', held: 'lantern',
      names: ['MOLLOCK', 'DREE', 'SKITCH', 'VANNA', 'OBB'],
      spare: [0],
      lines: [
        'Gob save the Queen! Long live the fuzzy regime!',
        'Lower your voice, two-legs! Everything down here echoes, and our ears are bigger than your head!',
        'Our velvety, magnificent Queen was kidnapped! Do you know how awkward a bat colony gets without dramatic leadership?!',
        'The brute holding her calls himself Malario. Laugh at the name if you want—he still bites like a bear trap.',
        'Hug the glowing braziers if you like your kneecaps. The floor ends wherever the darkness starts.'
      ]
    },
    desert: {
      tribe: 'DUNE STRIDERS', skins: ['#b0703c', '#8f5a30'], hair: '#1e1410', cloths: ['#e3c58a', '#d9a35c'], trim: '#3b7fbf',
      head: 'wrap', held: 'staff',
      names: ['ZAHRI', 'KESSO', 'AMUNE', 'TIRAZ', 'NABU'],
      spare: [1, 3],
      lines: [
        'Greetings, smooth-skin. You\'re about four minutes from becoming dried jerky.',
        'Welcome to Abbabis! Advice from a local: stop breathing through your teeth.',
        'Our caravans got scattered by the wind! Bring back 8 spice bags before the dunes swallow them!',
        'Without spice, food is just... red. Sad, flavorless red. You couldn\'t possibly imagine how bleak that is.',
        'Keep those boots moving! Stand still on soft sand and it\'ll eat you ankles-first.'
      ]
    },
    ice: {
      tribe: 'FROSTLINGS', skins: ['#cfe3f0', '#b4cfe3'], hair: '#ffffff', cloths: ['#3d6fa8', '#5a86b8'], trim: '#ffffff',
      head: 'furHood', held: 'spear',
      names: ['NUKKA', 'SILKI', 'BRRIN', 'AYLA', 'TUVO'],
      spare: [3, 1],
      lines: [
        'Whoa, furless! Your face is dripping! Want us to pack a snowball in there?',
        'Only two arms? How do you carry groceries, swing a sword, and refresh the market charts?!',
        'Our entire retirement fund—10 shiny digital coins—exploded across the mountain when the Big Inflation Monster arrived!',
        'Yesterday we were rich, today our savings are sitting on an icicle. Classic dip.',
        'Careful on the blue ice! Once you start sliding, your dignity stops way before you do.'
      ]
    },
    volcano: {
      tribe: 'EMBERBORN', skins: ['#a8432a', '#8a3320'], hair: '#ffb02e', cloths: ['#3b2a26', '#4f3329'], trim: '#ff7a1a',
      head: 'horns', held: 'staff',
      names: ['PYRO', 'KALDA', 'SCORCH', 'IGNA', 'VULKO'],
      spare: [4],
      lines: [
        'Welcome to the Core! Sign here on the dotted line—don\'t read the small print, it\'s mostly fire clauses!',
        'Our volcano, Glob, is furious because we missed our Tuesday sales target. See those falling rocks? That\'s middle management.',
        'Please! Get 8 of our folks to sign their life insurance policies! Nobody signs unless lava is literally licking their shoes!',
        'Mind the soot! Sign here, initial twice, and jump before the magma reaches your kneecaps!',
        'Tell Blob we\'re hitting Q4 numbers! Wait—did we name him Glob or Blob? Whatever, duck!'
      ]
    },
    moon: {
      tribe: 'LUNARI', skins: ['#d8d8f0', '#bcbce0'], hair: '#8a7ad9', cloths: ['#2e2e5c', '#46467a'], trim: '#f0e68a',
      head: 'antennae', held: 'none',
      names: ['SELA', 'QUOR', 'MIMZ', 'ORBIT', 'NUVA'],
      spare: [0, 1],
      lines: [
        'Whoa! A double-cyclops! Two eyes right next to each other! Is it painful?',
        'Follow the white rabbit, two-eyes. Don\'t ask why a moon has a rabbit—it\'s the only creature here with keys to the sky garden.',
        'Our digging robot went haywire! It pounds the ground with its giant hammer and the whole moon shakes!',
        'Jump gently, visitor. Up here, gravity is more of a vague rumor.'
      ]
    },
    fae: {
      tribe: 'GLIMMERFAE', skins: ['#f0c8e0', '#e0b0d8'], hair: '#9be3c8', cloths: ['#b35ad9', '#5ad9b3'], trim: '#fff2a8',
      head: 'tiara', held: 'wand',
      names: ['TWYLA', 'PEB', 'LUMI', 'FENNIK', 'ROSALEE'],
      lines: [
        'Welcome to the Enchanted Garden! Every petal here glows with old magic.',
        'Life is pure magic here, darling, except... our greedy Queen has hoarded every last speck of pixie dust!',
        'She flutters by way up high to show off her hoard! Catch the pixie dust puffs she drops before they burst on the ground!',
        'Watch out for her wand! One zap and the whole garden goes technicolor—try not to stare!',
        'I saw her stuff a whole sack of dust under her gown. Greedy, greedy, greedy!'
      ]
    },
    crystal: {
      tribe: 'GEMKIN', skins: ['#7fd4e0', '#60b8d0'], hair: '#e07fd4', cloths: ['#3a3f7a', '#5a4a9a'], trim: '#7ff0e0',
      head: 'crystals', held: 'staff',
      names: ['QUARTZ', 'BERYL', 'OPALA', 'JASP', 'TOPAZI'],
      lines: [
        'Gasp! Look at this poor maimed creature—only two arms and two eyes! Who did this to you?!',
        'Our home was once called The Mine. We serve the Crystal Queen—four arms, three luminous eyes, utterly breathtaking.',
        'A colossal Big Rat dragged our Queen into the depths! Our zappers bounced right off its fur!',
        'She left eight red kiss marks up on the ledges. Collect every last one: without them she won\'t come out!',
        'Mind the polished floors! The crystal is slicker than a fresh-cut gem—once you start gliding, you don\'t stop!'
      ]
    },
    atlantis: {
      tribe: 'TIDEFOLK', skins: ['#5fb3a8', '#4a9a94'], hair: '#2a5c8a', cloths: ['#e0c27a', '#3a8ac9'], trim: '#ffffff',
      head: 'fins', held: 'spear',
      names: ['MARINO', 'CORALIE', 'BLUB', 'NERIS', 'KELPTON'],
      spare: [1, 0],
      lines: [
        'You materialized flailing like a panicked sea-cucumber, so we slapped an emergency bubble-face apparatus over your head. Don\'t mention it.',
        'No gills, no scales... honestly, how do land-dwellers survive a light drizzle?',
        'That bowl only holds so much! Catch the big air bubbles, or you\'ll be breathing ocean!',
        'Trash is raining from the upper currents! Catch 10 pieces before they burst open across our streets!'
      ]
    },
    neon: {
      tribe: 'GLOWRUNNERS', skins: ['#e0b090', '#8a5a40'], hair: '#ff2bd6', cloths: ['#1a1a2e', '#2a1a3e'], trim: '#2bfff0',
      head: 'mohawk', held: 'none',
      names: ['ZAPP', 'NEO', 'VOLTA', 'PIXIE', 'GLITCH'],
      spare: [3, 1],
      lines: [
        'Easy, analog traveler! Do not hurt our precious glitch cats—they keep the city\'s frequency aligned.',
        'We\'re a peace-loving cyber-commune. Make love, not war, friend. Well—except that giant neon wyrm at the end of the avenue, wreck that guy.',
        'Heads up: half these platforms aren\'t actually solid. They\'re just your optic nerve improvising.',
        'Whoa, your pupils are bigger than hubcaps. Just breathe through the wobble!'
      ]
    },
    clockwork: {
      tribe: 'COGWRIGHTS', skins: ['#d9b08a', '#b88c64'], hair: '#5a3a1e', cloths: ['#6b4a2b', '#4a3a2b'], trim: '#e0b040',
      head: 'goggles', held: 'wrench',
      names: ['TICKWELL', 'GEARA', 'SPROCKET', 'BOLTIA', 'WINDLE'],
      lines: [
        'Lean into the wind, flesh-arm! The Great Wind Engine is jammed at max RPM!',
        'This metal grit carves right through our brass plating—and don\'t ask what it does to eyeballs!',
        'Everything tastes like licking an old spoon! Shut off the giant fan up ahead before we\'re all ground into confetti!',
        'Whoa—is that a wooden hilt on your sword? Keep it away from the gears!',
        'If that fan ever stops, I am taking a very long, very quiet nap.'
      ]
    },
    mechKeep: {
      tribe: 'IRONWARDENS', skins: ['#a8b0b8', '#8a949e'], hair: '#3a3f44', cloths: ['#5a6470', '#70485a'], trim: '#ff3a3a',
      head: 'helmet', held: 'shield',
      names: ['RIVET', 'ANVIL', 'STEELA', 'BOLTOR', 'CHROMA'],
      lines: [
        'SCAN COMPLETE: SQUISHY ORGANIC DETECTED. THREAT LEVEL: MILDLY CONFUSED. PROCEED.',
        'WE BUILT AUTOMATED ROBO-BIRDS TO PATROL THE KEEP. UNFORTUNATELY, SOMEONE DOWNLOADED MAGPIE.EXE INTO THEIR BRAINS.',
        'NOW THE BIRDS SWOOP DOWN AND MUG US FOR SPARE PARTS. RECOVER 10 COMPONENTS, PLEASE.',
        'IF A BIRD SNATCHES SOMETHING FROM YOUR POCKETS, SMACK IT BEFORE IT FLIES OFF SCREEN! DO NOT LET IT ESCAPE WITH OUR KNEECAPS!'
      ]
    },
    rift: {
      tribe: 'VOIDWALKERS', skins: ['#5a3a7a', '#4a2a6a'], hair: '#c08aff', cloths: ['#1a0a2e', '#2a1a4e'], trim: '#ff8aff',
      head: 'hood', held: 'orb',
      names: ['XYLLA', 'NOTH', 'ESKAR', 'VEYRA', 'UMBO'],
      spare: [2, 4],
      lines: [
        '...we dug up a strange metal ore... the moment we pointed our examination laser at it, big and tiny rifts tore open everywhere...',
        '...the rifts sucked people right off the street... and dropped them straight inside solid earth and stone...',
        '...whole planets vanished through the big tears... dumped inside their own suns...',
        '...and the metal ore itself disappeared into the rift... gone without a trace...',
        '...strange... your blade hums the same note the ore sang... the night the laser fired...'
      ]
    },
    station: {
      tribe: 'ORBITERS', skins: ['#e0c0a0', '#a07858'], hair: '#3a2a1a', cloths: ['#e0e0e8', '#f0a030'], trim: '#3a7aff',
      head: 'spaceHelmet', held: 'none',
      names: ['COMMS', 'JUNO', 'VECTOR', 'STELLA', 'DOCKER'],
      spare: [4, 1, 2],
      lines: [
        'Psst! Hero! Please gather and delete the 10 security tapes scattered across this deck!',
        'The Archmage records everything on this station! Even the bathroom hallways!',
        'Last week he played the time I tripped over my robe and pooped my space-pants on the main jumbotron! In slow motion, with commentary!',
        'Duck out of the spotlights, or hide under a ledge! If a camera catches you, it prints a holographic clone of you whose only hobby is punching your teeth!',
        'Oh, and station oxygen runs out in five minutes. Good luck!'
      ]
    },
    mothership: {
      tribe: 'GREYLINGS', skins: ['#8ad98a', '#6ac06a'], hair: '#3a5a3a', cloths: ['#5a5a7a', '#7a5a8a'], trim: '#ffea3a',
      head: 'bigHead', held: 'none',
      names: ['ZORP', 'BLEEN', 'KLAATA', 'MUUX', 'TEEBO'],
      lines: [
        'Code seven! The specimen just kicked the probe off Exam Table 4! Who forgot to double the anesthesia?!',
        'Hey, don\'t glare at us—we\'re unpaid interns! The Hive Queen makes us log the poking!',
        'Mind the green tractor beams! Auto-retrieval still thinks you\'re supposed to be lying down!',
        'Smash 6 probe beacons along the deck! Scramble the ship\'s vitals grid so we can all pretend you escaped!',
        'Look at him—two nostrils and zero antennae. Like an angry, hairless space-pug.'
      ]
    },
    noir: {
      tribe: 'SHADEFOLK', skins: ['#c8c8c8', '#a0a0a0'], hair: '#202020', cloths: ['#404040', '#585858'], trim: '#e0e0e0',
      head: 'fedora', held: 'none',
      names: ['MUGSY', 'VELMA', 'SAM', 'DOLLY', 'LEFTY'],
      lines: [
        'HELP! THE PIE BANDIT KING HAS ABSCONDED WITH ALL EIGHT OF OUR FINEST CREAM PIES!',
        'MIND THE FLICKER! WHEN THE PROJECTOR BLINKS BLACK, WATCH YOUR BOOTS!',
        'CEASE SPEAKING IN FULL COLOR! IT IS TERRIBLY VULGAR!',
        'CURSES! MY DERBY HAT HAS BLOWN AWAY AT TWELVE FRAMES PER SECOND!'
      ]
    },
    rainbow: {
      tribe: 'PRISMLINGS', skins: ['#ffd0e0', '#d0e8ff'], hair: '#ff5a5a', cloths: ['#ffcc3a', '#5ad9ff'], trim: '#a05aff',
      head: 'rainbowHair', held: 'wand',
      names: ['RED', 'INDIGO', 'SUNNY', 'VIOLA', 'TEALIE'],
      lines: [
        'Careful where you stomp, heavy-foot! Every color of silk spins a different kind of misery!',
        'Red webs burn, blue webs freeze, yellow webs bounce, and the white ones won\'t let go unless you hack yourself loose!',
        'The Prism Widow stole one gleaming strand from each of the seven colors! Gather all 7 before the sky goes grey!',
        'Quit squirming—she\'s only got eight eyes. That\'s barely enough to watch all seven colors at once!'
      ]
    },
    kitchen: {
      tribe: 'CRUMBLINGS', skins: ['#f0d8b0', '#e0c090'], hair: '#8a5a2a', cloths: ['#ffffff', '#f0f0f0'], trim: '#e04040',
      head: 'chefHat', held: 'spoon',
      names: ['CRUMB', 'PEPPA', 'SAGE', 'MUFFIN', 'DUMPLO'],
      lines: [
        'Duck! When the Giant reaches for the spatula, hit the tiles or get flipped like a pancake!',
        'Stay off the glowing red stove coils! We lost Uncle Brioche to medium-high heat last Tuesday!',
        'Please, tall-little-stranger! Gather 10 golden pantry crumbs before the Giant sweeps the counter! One good muffin feeds our village for a month!',
        'The Great Hot Pepper is furious by the spice rack! Watch out for his sneezes!'
      ]
    },
    rising: {
      tribe: 'FLOODWATCHERS', skins: ['#c08a5a', '#9a6a40'], hair: '#1a1a2a', cloths: ['#3a6a8a', '#2a5a7a'], trim: '#f0d040',
      head: 'rainHat', held: 'lantern',
      names: ['BRINE', 'MISTY', 'GULLY', 'RAYNA', 'SPLASH'],
      lines: [
        'Grab your hat—and your ankles! The Gravity Thief snapped the horizon again!',
        'When the air hums violet, gravity flips! Duck under a solid overhang before it turns, unless you\'d like to fall into outer space!',
        'Tether 6 gravity anchors before our whole neighborhood floats into orbit! My cousin\'s porch is already circling a cloud!',
        'Don\'t sneeze while upside down. Terrible manners.'
      ]
    },
    candy: {
      tribe: 'SUGARKIN', skins: ['#ffc8d8', '#f0b0c8'], hair: '#7a3a1a', cloths: ['#ff6ab0', '#6ad0ff'], trim: '#ffffff',
      head: 'candyHat', held: 'lollipop',
      names: ['TAFFY', 'GUMDROP', 'CHOCO', 'SPRINKLE', 'NOUGAT'],
      lines: [
        'Sweet greetings, sugar-free traveler! Watch the caramel puddles—they\'ll glue your boots down so hard you can\'t jump!',
        'Those peppermint ledges taste amazing, right up until they melt out from under your heels!',
        'Find 10 sour-lemon drops, please! Everything here is so aggressively sweet we\'ve all forgotten what normal food tastes like!',
        'Don\'t let the Giant Teddy\'s button eyes fool you! He hugs at three thousand pounds per square inch!'
      ]
    },
    concert: {
      tribe: 'ROCKLINGS', skins: ['#e0b090', '#6a4030'], hair: '#1a1a1a', cloths: ['#2a2a2a', '#5a1a3a'], trim: '#c0c0c0',
      head: 'spikyHair', held: 'guitar',
      names: ['RIFF', 'ROXY', 'DRUMMO', 'TREBLE', 'AMPY'],
      lines: [
        'WELCOME TO THE MAIN STAGE, LITTLE DUDE! FEEL THE BASS IN YOUR RIBS!',
        'JUMP ON THE BEAT! ONE-TWO-THREE-HOP! WATCH THE BASS DROP OR IT\'LL LAUNCH YOU INTO THE CHEAP SEATS!',
        'THE TENTACLE KING FLUNG 8 GOLDEN GUITAR PICKS INTO THE RIGGING! SNAG \'EM BEFORE THE ROADIES DO!',
        'THIS IS THE FINAL ENCORE OF THE VOID, HERO! SHRED IT TO PIECES!'
      ]
    }
  };

  /** For any world without its own people. */
  const WANDERERS = {
    tribe: 'WANDERERS', skins: ['#c98d5a', '#a8703f'], hair: '#3a2614', cloths: ['#7a5a3a', '#5a6a3a'], trim: '#c9a227',
    head: 'wrap', held: 'staff',
    names: ['ROVA', 'TREK', 'MILO', 'ISKA', 'DUNN'],
    lines: [
      'Hello, fellow traveller! The road is long.',
      'We\'ve walked through every world. This one is nice.',
      'Keep your eyes on the path and your feet on the ground.'
    ]
  };

  function tribeOf(world) {
    return TRIBES[world] || WANDERERS;
  }

  /**
   * What each world's people are: old Earth (the first level) has humans; the rest of the galaxy
   * has its own kinds. body: which parts replace the human ones (see paintNative): head (bird,
   * fish, lizard, cat, bear, frog, insect, robot, grey, cyclops, bat, yeti, octo, alienBig, or
   * human), arms ('wings'), extraArms, mechArm, legs (tentacles, hover, birdLegs), tail (lizard,
   * devil, cat), wings ('insect'), thirdEye, glowEyes, cyber, plan ('blob': a slime). Also any of
   * the tribe's skins, head (its headwear) and held to use instead.
   */
  const SPECIES = {
    forest: {},
    treetops: { body: { head: 'bird', arms: 'wings', legs: 'birdLegs' }, skins: ['#4a9ad8', '#3a86c4'], head: 'none' },
    dungeon: { body: { head: 'bat' }, skins: ['#7a6a8a', '#6a5a7c'], head: 'none' },
    desert: { body: { head: 'lizard', tail: 'lizard' }, skins: ['#8aa050', '#7a9244'], head: 'none' },
    ice: { body: { head: 'yeti', extraArms: true }, skins: ['#f4f8ff', '#e6eef8'], head: 'none' },
    volcano: { body: { glowEyes: true, tail: 'devil' } },
    moon: { body: { head: 'cyclops', legs: 'hover' } },
    fae: { body: { head: 'insect', wings: 'insect', extraArms: true }, head: 'none' },
    crystal: { body: { thirdEye: true, extraArms: true } },
    atlantis: { body: { head: 'fish' }, head: 'none' },
    neon: { body: { cyber: true } },
    clockwork: { body: { mechArm: true } },
    mechKeep: { body: { head: 'robot', extraArms: true }, skins: ['#9aa4ae', '#8a96a2'], head: 'none' },
    rift: { body: { thirdEye: true, glowEyes: true, legs: 'tentacles' } },
    station: { body: { head: 'alienBig' }, skins: ['#b8e0a8', '#a8d498'] },
    mothership: { body: { head: 'grey', thirdEye: true, extraArms: true }, head: 'none' },
    noir: { body: { head: 'cat', tail: 'cat' } },
    rainbow: { body: { plan: 'blob' }, head: 'none', held: 'none' },
    kitchen: { body: { head: 'insect', extraArms: true }, skins: ['#b0502a', '#a04420'] },
    rising: { body: { head: 'frog' }, skins: ['#6ab04a', '#5aa03c'], head: 'none' },
    candy: { body: { head: 'bear' }, head: 'none' },
    concert: { body: { head: 'octo', legs: 'tentacles', extraArms: true }, skins: ['#b05ac0', '#a04ab0'], head: 'none' }
  };

  /** Features a level can pick for each native (the level editor's lists); missing ones are chosen for it. */
  const SKIN_TONES = { fair: '#f6d8c0', light: '#f1c9a5', medium: '#d9a57a', tan: '#b67a4e', brown: '#8a5a3a', dark: '#5a3a28' };
  const HAIR_COLORS = { black: '#1a1410', darkBrown: '#2a1c12', brown: '#5a3a1e', auburn: '#8a3a1a', blond: '#d8b050', grey: '#9a9a9a', white: '#e8e8e8' };
  const HAIR_STYLES = ['short', 'buzz', 'bald', 'spiky', 'curly', 'long', 'ponytail', 'bun'];
  const FACIAL_HAIR = ['none', 'beard', 'moustache', 'both', 'stubble'];
  /** Primitive weapons (see paintHeld), handed round a group in turn; the first of them carries their people's own. */
  const WEAPONS = ['spear', 'club', 'bow', 'stoneAxe', 'boomerang', 'sling', 'blowpipe', 'flintKnife'];
  const HELD_THINGS = ['none', ...WEAPONS, 'trident', 'staff', 'lantern', 'basket', 'wand', 'orb', 'wrench', 'shield', 'spoon', 'lollipop', 'guitar'];

  function defaultHeld(world, index, signature) {
    if (world === 'atlantis' && index % 3 === 0) return 'trident';
    if (index === 0 && signature && signature !== 'none') return signature;
    const offset = Object.keys(TRIBES).indexOf(world) + 1;
    return WEAPONS[(index + offset) % WEAPONS.length];
  }

  /**
   * How the index-th native of a world looks (the same in the game and the editor): every third
   * one is a woman, and each gets a hairstyle and beard of their own, unless the level picks them.
   * @param {object} [spot] the level's entry for it (gender, skin, hair, hairColor, facial)
   */
  function lookOf(world, index, spot = {}) {
    const tribe = tribeOf(world);
    const species = SPECIES[world] || {};
    const skins = species.skins || tribe.skins;
    const hairs = tribe.hairs || [tribe.hair];
    const gender = spot.gender === 'female' || spot.gender === 'male' ? spot.gender : (index % 3 === 2 ? 'female' : 'male');
    const defaultHair = tribe.hairStyles
      ? tribe.hairStyles[index % tribe.hairStyles.length]
      : (gender === 'female' ? ['long', 'ponytail', 'bun'][index % 3] : ['short', 'spiky', 'short', 'curly'][index % 4]);
    const defaultFacial = tribe.facials && gender === 'male' ? tribe.facials[index % tribe.facials.length] : 'none';
    return {
      skin: SKIN_TONES[spot.skin] || skins[index % skins.length],
      hair: HAIR_COLORS[spot.hairColor] || hairs[index % hairs.length],
      cloth: tribe.cloths[Math.floor(index / 2) % tribe.cloths.length],
      trim: tribe.trim,
      head: species.head ?? tribe.head,
      held: HELD_THINGS.includes(spot.weapon) ? spot.weapon : (species.held === 'none' ? 'none' : defaultHeld(world, index, species.held ?? tribe.held)),
      outfit: tribe.outfit || 'tunic',
      body: species.body || {},
      gender,
      hairStyle: HAIR_STYLES.includes(spot.hair) ? spot.hair : defaultHair,
      facial: FACIAL_HAIR.includes(spot.facial) ? spot.facial : (gender === 'female' ? 'none' : defaultFacial)
    };
  }

  /** The index-th native's name, when the level doesn't give one (a second KORU is KORU II...). */
  function nameOf(world, index) {
    const names = tribeOf(world).names;
    const round = Math.floor(index / names.length);
    const numerals = ['', ' II', ' III', ' IV', ' V', ' VI', ' VII', ' VIII', ' IX', ' X'];
    return names[index % names.length] + (numerals[round] ?? ` ${round + 1}`);
  }

  /** A tiny seeded random generator, so a level's group is the same each time it's played. */
  function seededRandom(seed) {
    let state = (Math.floor(seed) || 1) >>> 0;
    return () => {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /** [r, g, b, a] of a '#rrggbb', 'rgb(...)' or 'rgba(...)' colour. */
  function parseColor(color) {
    if (color[0] === '#') {
      const value = parseInt(color.slice(1), 16);
      return [(value >> 16) & 255, (value >> 8) & 255, value & 255, 1];
    }
    const parts = color.replace(/[^\d.,]/g, '').split(',').map(Number);
    return [parts[0], parts[1], parts[2], parts.length > 3 ? parts[3] : 1];
  }

  /** The colour made lighter (amount > 0) or darker (amount < 0), e.g. -0.2 is 20% darker. */
  function shade(color, amount) {
    const [r, g, b, a] = parseColor(color);
    const channel = value => Math.max(0, Math.min(255, Math.round(amount >= 0 ? value + (255 - value) * amount * 0.6 + value * amount * 0.4 : value * (1 + amount))));
    return a < 1 ? `rgba(${channel(r)},${channel(g)},${channel(b)},${a})` : `rgb(${channel(r)},${channel(g)},${channel(b)})`;
  }

  // ==========================================
  // Painting
  // ==========================================
  /** A small pixel grid that's outlined and turned into a canvas once painted. */
  class Grid {
    /** @param {number} [originX] painting at x paints this many pixels further right (room for tails and wings) */
    constructor(width, height, originX = 0) {
      this.width = width;
      this.height = height;
      this.originX = originX;
      this.cells = new Array(width * height).fill(null);
    }

    set(x, y, color) {
      this.setRaw(x + this.originX, y, color);
    }

    get(x, y) {
      return this.getRaw(x + this.originX, y);
    }

    setRaw(x, y, color) {
      if (x < 0 || y < 0 || x >= this.width || y >= this.height) return;
      this.cells[y * this.width + x] = color;
    }

    getRaw(x, y) {
      if (x < 0 || y < 0 || x >= this.width || y >= this.height) return null;
      return this.cells[y * this.width + x];
    }

    rect(x, y, w, h, color) {
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, color);
    }

    /**
     * A line round everything painted, so they stand out against any background: a deep shade of
     * the colour it borders (softer than plain black, so they look drawn rather than cut out).
     */
    outline() {
      const edges = [];
      for (let y = 0; y < this.height; y++) {
        for (let x = 0; x < this.width; x++) {
          if (this.getRaw(x, y)) continue;
          const next = this.getRaw(x - 1, y) || this.getRaw(x + 1, y) || this.getRaw(x, y - 1) || this.getRaw(x, y + 1);
          if (next) edges.push([x, y, next]);
        }
      }
      edges.forEach(([x, y, next]) => {
        const [r, g, b] = parseColor(next);
        // Mixed with the plain outline colour, so pale parts still get a firm edge
        const mix = (value, base) => Math.round(value * 0.32 + base * 0.68);
        this.setRaw(x, y, `rgb(${mix(r, 0x14)},${mix(g, 0x10)},${mix(b, 0x18)})`);
      });
    }

    toCanvas() {
      const canvas = document.createElement('canvas');
      canvas.width = this.width;
      canvas.height = this.height;
      const context = canvas.getContext('2d');
      for (let y = 0; y < this.height; y++) {
        for (let x = 0; x < this.width; x++) {
          const color = this.getRaw(x, y);
          if (!color) continue;
          context.fillStyle = color;
          context.fillRect(x, y, 1, 1);
        }
      }
      return canvas;
    }
  }

  const EYE = '#1a1a24';
  const WHITE = '#f6f4ee';

  /**
   * One native's picture, facing the viewer. A human-shaped body: head at rows 7-12 (x 5-10), body
   * rows 13-18, legs 19-22 (x may run from -2 to 17: tails and wings stick out). Other worlds swap
   * parts (see SPECIES): their heads, arms (wings, four arms, a machine arm), legs (tentacles, a
   * hovering tail), tails and wings, or a whole slime body.
   * @param {object} look see lookOf
   * @param {{blink?: boolean, wave?: boolean}} pose
   */
  function paintNative(look, { blink = false, wave = false } = {}) {
    const g = new Grid(SPRITE_WIDTH, SPRITE_HEIGHT, 2);
    const body = look.body || {};

    // Behind the body
    if (body.wings === 'insect') paintInsectWings(g, look);
    if (body.tail) paintTail(g, look, body.tail);

    if (body.plan === 'blob') {
      paintBlob(g, look, blink);
    } else {
      paintLegs(g, look, body.legs);
      paintTorso(g, look);
      paintArms(g, look, body, wave);
      paintFace(g, look, body, blink);
      if (look.outfit === 'scout') paintScoutOutfit(g, look, wave);
      paintHead(g, look);
      paintOverHat(g, look, body);
      if (!wave && body.arms !== 'wings') paintHeld(g, look);
    }
    g.outline();
    return g.toCanvas();
  }

  // ------------------------------------------
  // Legs, body and arms
  // ------------------------------------------
  function paintLegs(g, { cloth, skin, trim }, legs) {
    const clothDark = shade(cloth, -0.3);
    if (legs === 'tentacles') {
      const dark = shade(skin, -0.2);
      g.rect(5, 19, 6, 1, skin);
      [[5, 4, 4], [7, 7, 6], [8, 8, 9], [10, 11, 11]].forEach(([a, b, c]) => {
        g.set(a, 20, skin); g.set(b, 21, skin); g.set(c, 22, skin);
      });
      g.set(5, 20, dark); g.set(10, 20, dark);
      g.set(7, 21, shade(skin, 0.3)); g.set(8, 21, shade(skin, 0.3));
      return;
    }
    if (legs === 'hover') {
      // No legs: a robe trailing into a wisp, hovering
      g.rect(5, 19, 6, 1, cloth);
      g.rect(6, 20, 4, 1, clothDark);
      g.rect(7, 21, 2, 1, clothDark);
      g.set(8, 22, shade(trim, -0.1));
      return;
    }
    if (legs === 'birdLegs') {
      const leg = '#e8962a';
      g.rect(6, 19, 1, 3, leg); g.rect(9, 19, 1, 3, leg);
      g.rect(5, 22, 3, 1, leg); g.rect(8, 22, 3, 1, leg);
      return;
    }
    g.rect(6, 19, 2, 3, clothDark);
    g.rect(9, 19, 2, 3, clothDark);
    g.set(7, 19, shade(cloth, -0.42)); g.set(9, 19, shade(cloth, -0.42));
    g.rect(5, 22, 3, 1, '#3a2a20');
    g.rect(9, 22, 3, 1, '#3a2a20');
    g.set(5, 22, '#5a4434'); g.set(9, 22, '#5a4434');
  }

  function paintTorso(g, { cloth, trim, skin, gender }) {
    const light = shade(cloth, 0.14);
    const dark = shade(cloth, -0.22);
    g.rect(5, 13, 6, 6, cloth);
    // Lit from the top left
    g.rect(5, 13, 1, 4, light);
    g.rect(10, 14, 1, 5, dark);
    g.rect(6, 18, 4, 1, dark);
    // A V neck and a belt
    g.set(7, 13, skin); g.set(8, 13, skin);
    g.rect(5, 16, 6, 1, trim);
    if (gender === 'female') {
      // A little narrower at the waist, flaring at the hem
      g.set(5, 15, null); g.set(10, 15, null);
      g.set(4, 18, dark); g.set(11, 18, dark);
    }
  }

  function paintArms(g, look, body, wave) {
    const { cloth, skin } = look;
    const sleeveDark = shade(cloth, -0.18);
    const hand = shade(skin, -0.08);
    if (body.arms === 'wings') {
      paintWings(g, look, wave);
      return;
    }
    // Left arm (always down)
    g.rect(4, 13, 1, 2, cloth);
    g.set(4, 15, skin);
    g.set(4, 16, hand);
    // Right arm: down, or raised in a wave
    const right = body.mechArm ? '#b48a3a' : skin;
    const rightHand = body.mechArm ? '#8a6420' : hand;
    if (wave) {
      g.rect(11, 12, 1, 2, sleeveDark);
      g.rect(12, 10, 1, 2, right);
      g.set(12, 9, rightHand);
    } else {
      g.rect(11, 13, 1, 2, sleeveDark);
      g.set(11, 15, right);
      g.set(11, 16, rightHand);
    }
    if (body.mechArm) {
      // A brass machine arm with a gear at the elbow and a pincer
      if (wave) { g.set(12, 11, '#6a4a1a'); g.set(13, 9, '#8a6420'); } else { g.set(11, 15, '#6a4a1a'); g.set(12, 17, '#8a6420'); g.set(10, 17, '#8a6420'); }
    }
    if (body.extraArms) {
      // A second, lower pair of arms
      g.set(4, 17, skin); g.set(3, 18, skin); g.set(3, 19, hand);
      g.set(11, 17, skin); g.set(12, 18, skin); g.set(12, 19, hand);
    }
  }

  /** Feathered wings instead of arms (the right one lifts to wave). */
  function paintWings(g, { skin, trim }, wave) {
    const tip = shade(trim, -0.05);
    const left = [[4, 12], [3, 13], [4, 13], [2, 14], [3, 14], [4, 14], [2, 15], [3, 15], [4, 15], [2, 16], [3, 16], [4, 16], [3, 17], [4, 17], [4, 18]];
    left.forEach(([x, y]) => g.set(x, y, skin));
    g.set(2, 16, tip); g.set(3, 17, tip); g.set(4, 18, tip);
    if (wave) {
      [[11, 12], [12, 11], [11, 11], [13, 10], [12, 10], [11, 10], [13, 9], [12, 9], [13, 8], [14, 8], [14, 7]].forEach(([x, y]) => g.set(x, y, skin));
      g.set(14, 7, tip); g.set(14, 8, tip); g.set(13, 8, tip);
    } else {
      left.forEach(([x, y]) => g.set(15 - x, y, skin));
      g.set(13, 16, tip); g.set(12, 17, tip); g.set(11, 18, tip);
    }
  }

  function paintInsectWings(g) {
    const wing = 'rgba(200,240,255,0.7)';
    const vein = 'rgba(150,200,255,0.9)';
    g.rect(1, 8, 3, 5, wing); g.rect(2, 13, 2, 3, wing); g.set(2, 10, vein); g.set(3, 14, vein);
    g.rect(12, 8, 3, 5, wing); g.rect(12, 13, 2, 3, wing); g.set(13, 10, vein); g.set(12, 14, vein);
  }

  function paintTail(g, { skin, trim }, kind) {
    const tip = kind === 'devil' ? shade(skin, -0.3) : shade(skin, -0.15);
    if (kind === 'cat') {
      [[4, 18], [3, 18], [2, 17], [2, 16], [2, 15], [3, 14]].forEach(([x, y]) => g.set(x, y, skin));
      g.set(3, 14, tip);
      return;
    }
    // A lizard's (or a devil's) tail curling out to the left along the ground
    [[4, 18], [3, 19], [2, 19], [1, 20], [0, 20], [-1, 21]].forEach(([x, y]) => g.set(x, y, skin));
    g.set(3, 18, skin); g.set(2, 20, skin);
    if (kind === 'devil') { g.set(-1, 20, tip); g.set(-2, 21, tip); g.set(-1, 22, tip); } else g.set(-1, 21, tip);
    if (kind === 'lizard') g.set(1, 19, trim);
  }

  /** A slime: one body, one big eye and a smile, no arms or legs. */
  function paintBlob(g, { skin, trim }, blink) {
    const light = shade(skin, 0.25);
    const dark = shade(skin, -0.2);
    const rows = [[10, 6, 9], [11, 5, 10], [12, 4, 11], [13, 4, 11], [14, 3, 12], [15, 3, 12], [16, 3, 12], [17, 3, 12], [18, 3, 12], [19, 3, 12], [20, 3, 12], [21, 2, 13], [22, 2, 13]];
    rows.forEach(([y, from, to]) => g.rect(from, y, to - from + 1, 1, skin));
    rows.forEach(([y, , to]) => g.set(to, y, dark));
    g.rect(2, 22, 12, 1, dark);
    g.set(6, 11, light); g.set(5, 12, light); g.set(5, 13, light);
    // A stripe of the rainbow round its middle
    g.rect(3, 18, 10, 1, trim);
    if (blink) g.rect(6, 14, 4, 1, dark);
    else {
      g.rect(6, 13, 4, 3, WHITE);
      g.set(8, 14, EYE); g.set(7, 14, '#5a5aff');
      g.set(6, 13, light);
    }
    g.rect(7, 17, 2, 1, dark); g.set(6, 16, dark); g.set(9, 16, dark);
  }

  // ------------------------------------------
  // Heads and faces
  // ------------------------------------------
  function eyes(g, y, color, blink, closed, xs = [6, 9]) {
    xs.forEach(x => g.set(x, y, blink ? closed : color));
  }

  function paintFace(g, look, body, blink) {
    const { skin } = look;
    const dark = shade(skin, -0.22);
    const light = shade(skin, 0.12);
    switch (body.head || 'human') {
      case 'bird': {
        g.rect(5, 6, 6, 6, skin); g.set(5, 6, null); g.set(10, 6, null);
        g.rect(6, 12, 4, 1, light);
        [[7, 3], [6, 4], [7, 4], [8, 4], [7, 5], [8, 5], [9, 5]].forEach(([x, y]) => g.set(x, y, look.trim));
        if (blink) eyes(g, 8, null, true, dark, [5, 6, 9, 10]);
        else { g.set(5, 8, WHITE); g.set(6, 8, EYE); g.set(10, 8, WHITE); g.set(9, 8, EYE); }
        g.rect(6, 10, 4, 1, '#f0a020'); g.rect(7, 11, 2, 1, '#c87810');
        g.set(6, 10, '#f8c050');
        return;
      }
      case 'fish': {
        g.rect(5, 6, 6, 1, skin); g.rect(4, 7, 8, 5, skin); g.rect(5, 12, 6, 1, light);
        g.set(4, 7, null); g.set(11, 7, null);
        if (blink) { g.rect(5, 9, 2, 1, dark); g.rect(9, 9, 2, 1, dark); } else {
          g.rect(5, 8, 2, 2, WHITE); g.set(6, 9, EYE);
          g.rect(9, 8, 2, 2, WHITE); g.set(9, 9, EYE);
        }
        g.rect(7, 11, 2, 1, '#8a2a4a');
        g.set(4, 10, dark); g.set(4, 9, dark); g.set(11, 10, dark); g.set(11, 9, dark);
        [[7, 3], [7, 4], [8, 4], [6, 5], [7, 5], [8, 5], [9, 5], [3, 9], [2, 8], [12, 9], [13, 8]].forEach(([x, y]) => g.set(x, y, look.trim));
        g.set(5, 7, light); g.set(6, 7, light);
        return;
      }
      case 'lizard': {
        g.rect(5, 7, 6, 4, skin); g.rect(6, 11, 4, 2, skin);
        g.set(8, 8, dark); g.set(6, 11, dark); g.set(10, 9, dark);
        eyes(g, 9, '#f0d030', blink, dark);
        g.set(6, 8, dark); g.set(9, 8, dark);
        g.set(7, 12, dark); g.set(8, 12, dark);
        g.rect(6, 11, 4, 1, shade(skin, -0.12));
        [[6, 6], [8, 5], [10, 6]].forEach(([x, y]) => g.set(x, y, look.trim));
        return;
      }
      case 'cat': {
        g.rect(5, 7, 6, 5, skin); g.rect(6, 12, 4, 1, skin);
        g.rect(7, 11, 2, 2, light);
        eyes(g, 9, '#7ad030', blink, dark);
        g.set(7, 10, '#e080a0'); g.set(8, 10, '#e080a0');
        g.set(6, 11, dark); g.set(9, 11, dark);
        [[3, 10], [4, 10], [11, 10], [12, 10]].forEach(([x, y]) => g.set(x, y, '#c8c8c8'));
        return;
      }
      case 'bear': {
        g.rect(5, 7, 6, 5, skin); g.rect(6, 12, 4, 1, skin);
        [[4, 5], [5, 5], [4, 6], [5, 6], [10, 5], [11, 5], [10, 6], [11, 6]].forEach(([x, y]) => g.set(x, y, skin));
        g.set(5, 6, shade(skin, -0.15)); g.set(10, 6, shade(skin, -0.15));
        g.rect(6, 10, 4, 2, light);
        eyes(g, 9, EYE, blink, dark);
        g.set(7, 10, '#5a2a2a'); g.set(8, 10, '#5a2a2a');
        g.set(6, 8, WHITE);
        return;
      }
      case 'frog': {
        g.rect(4, 8, 8, 4, skin); g.rect(5, 12, 6, 1, light);
        if (blink) { g.rect(4, 7, 2, 1, dark); g.rect(10, 7, 2, 1, dark); } else {
          g.rect(4, 6, 2, 2, WHITE); g.set(5, 7, EYE);
          g.rect(10, 6, 2, 2, WHITE); g.set(10, 7, EYE);
        }
        g.rect(5, 10, 6, 1, dark); g.set(4, 9, dark); g.set(11, 9, dark);
        g.set(6, 9, dark); g.set(9, 9, dark);
        return;
      }
      case 'insect': {
        g.rect(5, 7, 6, 5, skin); g.rect(6, 12, 4, 1, skin);
        const compound = blink ? dark : '#2a1a3a';
        g.rect(5, 8, 2, 3, compound); g.rect(9, 8, 2, 3, compound);
        if (!blink) { g.set(5, 8, '#9a8aff'); g.set(9, 8, '#9a8aff'); }
        g.set(6, 13, dark); g.set(9, 13, dark);
        return;
      }
      case 'robot': {
        const metal = skin;
        g.rect(4, 6, 8, 6, metal); g.rect(4, 6, 1, 6, shade(metal, 0.2)); g.rect(11, 6, 1, 6, shade(metal, -0.2));
        g.rect(5, 7, 6, 4, '#101820');
        if (blink) g.rect(6, 9, 4, 1, look.trim); else { g.set(6, 9, look.trim); g.set(9, 9, look.trim); g.set(6, 8, look.trim); g.set(9, 8, look.trim); }
        g.set(7, 10, shade(look.trim, -0.4)); g.set(8, 10, shade(look.trim, -0.4));
        g.rect(8, 4, 1, 2, metal); g.set(8, 3, '#ff3a3a');
        g.set(3, 8, shade(metal, -0.3)); g.set(12, 8, shade(metal, -0.3));
        g.rect(6, 12, 4, 1, shade(metal, -0.25));
        return;
      }
      case 'grey': {
        g.rect(4, 5, 8, 6, skin); g.set(4, 5, null); g.set(11, 5, null);
        g.rect(5, 11, 6, 1, skin); g.rect(6, 12, 4, 1, skin);
        g.set(5, 6, light); g.set(6, 5, light);
        if (blink) { g.rect(5, 9, 2, 1, dark); g.rect(9, 9, 2, 1, dark); } else {
          g.set(5, 8, EYE); g.set(6, 8, EYE); g.set(6, 9, EYE); g.set(5, 8, '#4a4a6a');
          g.set(10, 8, EYE); g.set(9, 8, EYE); g.set(9, 9, EYE); g.set(10, 8, '#4a4a6a');
        }
        g.set(7, 11, dark); g.set(8, 11, dark);
        break;
      }
      case 'cyclops': {
        g.rect(5, 6, 6, 6, skin); g.set(5, 6, null); g.set(10, 6, null); g.rect(6, 12, 4, 1, skin);
        if (blink) g.rect(6, 9, 4, 1, dark); else {
          g.rect(6, 8, 4, 3, WHITE); g.set(7, 9, '#4a6aff'); g.set(8, 9, EYE); g.set(6, 8, shade(skin, -0.05));
        }
        g.rect(7, 11, 2, 1, dark);
        g.set(5, 7, light);
        return;
      }
      case 'bat': {
        g.rect(5, 7, 6, 5, skin); g.rect(6, 12, 4, 1, skin);
        [[4, 4], [4, 5], [5, 5], [4, 6], [5, 6], [6, 6], [11, 4], [11, 5], [10, 5], [11, 6], [10, 6], [9, 6]].forEach(([x, y]) => g.set(x, y, skin));
        g.set(5, 6, '#d08aa0'); g.set(10, 6, '#d08aa0');
        eyes(g, 9, '#ffd23a', blink, dark);
        g.rect(7, 10, 2, 1, dark);
        g.rect(7, 11, 2, 1, '#3a1a2a'); g.set(7, 12, WHITE); g.set(8, 12, WHITE);
        return;
      }
      case 'yeti': {
        g.rect(4, 6, 8, 7, skin); g.set(4, 6, null); g.set(11, 6, null);
        g.rect(6, 8, 4, 4, '#8ab0d0');
        eyes(g, 9, EYE, blink, '#5a80a0', [6, 9]);
        g.rect(7, 11, 2, 1, '#3a4a6a');
        g.set(6, 12, '#f0e8c8'); g.set(9, 12, '#f0e8c8');
        g.set(5, 7, shade(skin, -0.08)); g.set(10, 7, shade(skin, -0.08)); g.set(4, 10, shade(skin, -0.08));
        return;
      }
      case 'octo': {
        g.rect(5, 4, 6, 1, skin); g.rect(4, 5, 8, 7, skin); g.rect(5, 12, 6, 1, skin);
        g.set(6, 5, shade(skin, 0.3)); g.set(9, 6, shade(skin, 0.3)); g.set(5, 7, shade(skin, 0.2));
        g.set(10, 5, shade(skin, -0.15)); g.set(7, 6, shade(skin, -0.15));
        if (blink) { g.rect(5, 9, 2, 1, dark); g.rect(9, 9, 2, 1, dark); } else {
          g.rect(5, 8, 2, 2, WHITE); g.set(6, 9, EYE); g.rect(9, 8, 2, 2, WHITE); g.set(9, 9, EYE);
        }
        g.rect(7, 11, 2, 1, dark);
        return;
      }
      default:
        paintHumanFace(g, look, body, blink);
    }
    // Extras on any face
    if (body.thirdEye && !blink) { g.set(7, 7, WHITE); g.set(8, 7, EYE); }
  }

  /** A human face (or nearly): rounded, with ears, brows, a nose, and the native's own hair and beard. */
  function paintHumanFace(g, look, body, blink) {
    const { skin, hair, gender } = look;
    const dark = shade(skin, -0.2);
    const light = shade(skin, 0.1);
    g.rect(5, 7, 6, 5, skin);
    g.rect(6, 12, 4, 1, skin);
    g.set(4, 9, skin); g.set(11, 9, shade(skin, -0.12));
    // Light from the top left
    g.set(5, 8, light); g.set(6, 7, light);
    g.rect(10, 9, 1, 3, shade(skin, -0.1));
    g.set(9, 12, dark);
    // Brows, eyes (with lashes for a woman), nose, mouth and cheeks
    const brow = shade(hair, 0.1);
    g.set(6, 8, brow); g.set(9, 8, brow);
    const eyeColor = body.glowEyes ? '#ffd23a' : EYE;
    eyes(g, 9, eyeColor, blink, dark);
    // A woman's lashes: a flick up at the outer corner of each eye
    if (gender === 'female' && !blink) { g.set(5, 8, EYE); g.set(10, 8, EYE); }
    g.set(8, 10, dark);
    const lips = gender === 'female' ? '#d0587a' : shade(skin, -0.32);
    g.rect(7, 11, 2, 1, lips);
    const blush = gender === 'female' ? '#f0909a' : shade(skin, -0.04);
    g.set(6, 10, blush); g.set(9, 10, blush);

    paintHair(g, look);
    paintFacialHair(g, look);

    if (body.cyber) {
      // Half machine: a steel plate over the right of the face with a red eye
      g.rect(9, 7, 2, 5, '#8a94a0'); g.set(10, 7, '#b0bac4'); g.set(9, 12, '#6a747e');
      g.set(9, 9, blink ? '#6a747e' : '#ff2b4a'); g.set(11, 9, '#6a747e');
    }
    if (body.head === 'alienBig' && !blink) {
      g.rect(5, 8, 2, 2, EYE); g.rect(9, 8, 2, 2, EYE); g.set(5, 8, '#5a6a8a'); g.set(9, 8, '#5a6a8a');
    }
    if (body.thirdEye && !blink) { g.set(7, 7, WHITE); g.set(8, 7, EYE); }
  }

  /** Hair styles (see HAIR_STYLES). */
  function paintHair(g, { hair, hairStyle, skin }) {
    const light = shade(hair, 0.3);
    const dark = shade(hair, -0.25);
    const top = () => {
      g.rect(5, 6, 6, 1, hair); g.rect(5, 7, 6, 1, hair);
      g.set(4, 7, hair); g.set(11, 7, hair); g.set(4, 8, hair); g.set(11, 8, dark);
      g.set(6, 6, light); g.set(7, 6, light);
      g.set(10, 7, dark);
    };
    switch (hairStyle) {
      case 'none':
      case 'bald':
        g.set(6, 7, shade(skin, 0.18));
        break;
      case 'buzz':
        // Very short: a shadow of hair over the top, darker round the sides
        for (let x = 5; x <= 10; x++) g.set(x, 6, x % 2 ? dark : shade(hair, 0.15));
        g.set(5, 7, dark); g.set(10, 7, dark); g.set(4, 8, dark); g.set(11, 8, dark);
        break;
      case 'spiky':
        top();
        [[5, 5], [7, 4], [8, 5], [10, 5], [6, 5], [9, 4]].forEach(([x, y]) => g.set(x, y, hair));
        g.set(7, 4, light);
        break;
      case 'curly':
        g.rect(4, 5, 8, 3, hair); g.rect(3, 6, 1, 4, hair); g.rect(12, 6, 1, 4, hair); g.set(4, 8, hair); g.set(11, 8, hair);
        [[5, 5], [8, 6], [10, 5], [6, 7], [3, 8], [12, 7], [9, 7]].forEach(([x, y]) => g.set(x, y, light));
        [[4, 6], [7, 5], [11, 6], [12, 9]].forEach(([x, y]) => g.set(x, y, dark));
        break;
      case 'long':
        top();
        g.rect(4, 9, 1, 6, hair); g.rect(11, 9, 1, 6, dark); g.rect(3, 10, 1, 4, dark);
        g.set(4, 14, dark);
        break;
      case 'ponytail':
        top();
        [[3, 8], [3, 9], [2, 10], [2, 11], [2, 12], [3, 13]].forEach(([x, y]) => g.set(x, y, hair));
        g.set(2, 11, light);
        g.set(4, 8, '#e04a6a');
        break;
      case 'bun':
        top();
        g.rect(7, 4, 2, 2, hair); g.set(6, 5, hair); g.set(9, 5, hair); g.set(7, 4, light);
        break;
      default: // short
        top();
    }
  }

  function paintFacialHair(g, { hair, facial, skin }) {
    const beard = shade(hair, 0.3);
    if (facial === 'beard' || facial === 'both') {
      g.set(5, 11, beard); g.set(6, 11, beard); g.set(9, 11, beard); g.set(10, 11, beard);
      g.rect(6, 12, 4, 1, beard); g.set(5, 10, shade(hair, 0.15)); g.set(10, 10, shade(hair, 0.15));
    }
    if (facial === 'moustache' || facial === 'both') { g.rect(6, 10, 4, 1, beard); g.set(8, 10, shade(hair, 0.1)); }
    if (facial === 'stubble') {
      const dots = shade(skin, -0.28);
      [[5, 11], [6, 12], [8, 12], [10, 11], [9, 12], [6, 10], [9, 10]].forEach(([x, y]) => g.set(x, y, dots));
    }
  }

  /** What shows through a hat: cat ears, insect feelers. */
  function paintOverHat(g, { skin, trim }, body) {
    if (body.head === 'cat') {
      [[5, 5], [5, 6], [6, 6], [10, 5], [10, 6], [9, 6]].forEach(([x, y]) => g.set(x, y, skin));
      g.set(5, 6, '#f0a0b0'); g.set(10, 6, '#f0a0b0');
    }
    if (body.head === 'insect') {
      const feeler = shade(skin, -0.25);
      [[6, 6], [5, 5], [5, 4], [9, 6], [10, 5], [10, 4]].forEach(([x, y]) => g.set(x, y, feeler));
      g.set(4, 3, trim); g.set(11, 3, trim);
    }
  }

  /** A scout's clothes over the body: khaki shirt with pockets, red neckerchief, green shorts and knee socks. */
  function paintScoutOutfit(g, { cloth, trim, skin, gender }, wave) {
    const khakiDark = shade(cloth, -0.22);
    const khakiLight = shade(cloth, 0.12);
    const green = '#4a6a30';
    const greenDark = '#3a5424';
    // Shirt with pockets, light from the left, and a brown belt with a brass buckle
    g.rect(5, 13, 6, 3, cloth);
    g.rect(5, 13, 1, 3, khakiLight);
    g.rect(10, 14, 1, 2, khakiDark);
    g.set(6, 14, khakiDark); g.set(9, 14, khakiDark);
    g.rect(5, 16, 6, 1, '#6a4422');
    g.set(8, 16, '#e0b848');
    // Neckerchief: a red knot at the collar, its point hanging down the chest
    g.rect(6, 13, 4, 1, trim);
    g.set(7, 14, trim); g.set(8, 14, shade(trim, -0.2)); g.set(8, 15, shade(trim, -0.2));
    g.set(7, 13, shade(trim, 0.2));
    // Short sleeves
    g.set(4, 13, khakiLight);
    g.set(4, 14, skin);
    if (!wave) { g.set(11, 13, khakiDark); g.set(11, 14, skin); }
    // Green shorts (a skirt for a woman), bare knees, green knee socks
    if (gender === 'female') {
      g.rect(5, 17, 6, 2, green); g.set(4, 18, green); g.set(11, 18, greenDark); g.rect(9, 17, 2, 2, greenDark);
    } else {
      g.rect(5, 17, 6, 2, green); g.rect(9, 17, 2, 2, greenDark); g.set(8, 18, null);
    }
    g.set(5, 15, cloth); g.set(10, 15, khakiDark);
    g.rect(6, 19, 2, 1, skin); g.rect(9, 19, 2, 1, shade(skin, -0.1));
    g.rect(6, 20, 2, 2, green); g.rect(9, 20, 2, 2, greenDark);
    g.set(6, 20, '#5a7a3a');
  }

  /** What they wear on their heads. */
  function paintHead(g, { head, hair, trim, cloth, skin }) {
    const hairDark = shade(hair, -0.25);
    switch (head) {
      case 'buzzCut':
        // Very short hair: a dark shadow over the top and sides of the head
        g.rect(6, 7, 4, 1, shade(skin, -0.35));
        g.set(5, 8, hair); g.set(10, 8, hair);
        g.rect(5, 7, 1, 1, hair); g.rect(10, 7, 1, 1, hair);
        break;
      case 'leafCrown':
        g.rect(4, 6, 8, 1, '#4caf3a');
        g.set(4, 5, '#6fd24f'); g.set(7, 4, '#6fd24f'); g.set(8, 5, '#4caf3a'); g.set(11, 5, '#6fd24f');
        g.set(6, 5, '#e0405a');
        break;
      case 'feathers':
        g.rect(5, 6, 6, 1, trim);
        g.rect(7, 2, 1, 4, '#e04a3a'); g.rect(9, 3, 1, 3, '#3ab0e0'); g.rect(5, 4, 1, 2, '#f0d03a');
        break;
      case 'hood':
        g.rect(4, 5, 8, 2, cloth); g.rect(4, 7, 1, 5, cloth); g.rect(11, 7, 1, 5, cloth); g.rect(6, 4, 4, 1, cloth);
        break;
      case 'wrap':
        g.rect(4, 5, 8, 3, trim); g.rect(5, 4, 6, 1, trim); g.rect(11, 8, 1, 3, trim);
        break;
      case 'furHood':
        g.rect(4, 5, 8, 2, '#f4f4f4'); g.rect(3, 7, 2, 6, '#f4f4f4'); g.rect(11, 7, 2, 6, '#f4f4f4'); g.rect(5, 4, 6, 1, '#f4f4f4');
        break;
      case 'horns':
        g.rect(5, 5, 6, 2, hair);
        g.set(4, 5, '#e8dcc0'); g.set(3, 4, '#e8dcc0'); g.set(3, 3, '#e8dcc0');
        g.set(11, 5, '#e8dcc0'); g.set(12, 4, '#e8dcc0'); g.set(12, 3, '#e8dcc0');
        g.set(7, 4, '#ff7a1a'); g.set(8, 3, '#ffd03a');
        break;
      case 'antennae':
        g.rect(6, 3, 1, 3, hair); g.rect(9, 3, 1, 3, hair);
        g.set(5, 2, trim); g.set(10, 2, trim);
        break;
      case 'tiara':
        g.rect(4, 5, 8, 2, hair); g.rect(4, 7, 1, 4, hair); g.rect(11, 7, 1, 4, hair);
        g.set(6, 4, trim); g.set(8, 3, trim); g.set(10, 4, trim);
        g.set(1, 13, '#f0f8ff'); g.set(2, 12, '#f0f8ff'); g.set(2, 14, '#f0f8ff'); g.set(3, 13, '#d8f0ff');
        break;
      case 'crystals':
        g.rect(5, 6, 6, 1, hair);
        g.rect(6, 3, 1, 3, trim); g.rect(8, 2, 1, 4, hair); g.rect(10, 4, 1, 2, trim);
        break;
      case 'fins':
        g.rect(5, 5, 6, 2, hair);
        g.set(4, 9, trim); g.set(3, 8, trim); g.set(11, 9, trim); g.set(12, 8, trim);
        g.rect(7, 3, 2, 2, trim);
        break;
      case 'mohawk':
        g.rect(7, 2, 2, 5, hair); g.set(6, 3, hair); g.set(9, 4, hair);
        break;
      case 'goggles':
        g.rect(5, 5, 6, 2, hair);
        g.rect(5, 8, 6, 1, '#5a3a1e'); g.rect(5, 8, 2, 2, trim); g.rect(9, 8, 2, 2, trim);
        g.set(6, 9, '#7fe0ff'); g.set(9, 9, '#7fe0ff');
        break;
      case 'helmet':
        g.rect(4, 4, 8, 3, '#b8c0c8'); g.rect(4, 7, 1, 4, '#b8c0c8'); g.rect(11, 7, 1, 4, '#b8c0c8');
        g.rect(7, 2, 2, 2, trim);
        break;
      case 'spaceHelmet': {
        const glass = 'rgba(190,230,255,0.55)';
        g.rect(4, 4, 8, 1, glass); g.rect(3, 5, 1, 8, glass); g.rect(12, 5, 1, 8, glass); g.rect(4, 5, 1, 2, glass);
        g.rect(11, 5, 1, 2, glass); g.set(10, 5, '#ffffff');
        break;
      }
      case 'bigHead':
        g.rect(4, 4, 8, 4, skin); g.rect(5, 3, 6, 1, skin);
        g.set(7, 5, '#1a1a24'); g.set(8, 5, '#1a1a24');
        break;
      case 'fedora':
        g.rect(3, 6, 10, 1, '#2a2a2a'); g.rect(5, 3, 6, 3, '#2a2a2a'); g.rect(5, 5, 6, 1, '#888888');
        break;
      case 'rainbowHair':
        g.rect(4, 5, 8, 1, '#ff5a5a'); g.rect(4, 4, 8, 1, '#ffb03a'); g.rect(5, 3, 6, 1, '#f0e03a');
        g.rect(4, 6, 1, 4, '#5ad95a'); g.rect(11, 6, 1, 4, '#5a9aff');
        break;
      case 'chefHat':
        g.rect(5, 5, 6, 2, '#ffffff'); g.rect(4, 2, 8, 3, '#ffffff'); g.rect(5, 1, 6, 1, '#ffffff');
        break;
      case 'rainHat':
        g.rect(3, 6, 10, 1, '#f0d040'); g.rect(5, 4, 6, 2, '#f0d040'); g.rect(6, 3, 4, 1, '#f0d040');
        break;
      case 'candyHat':
        g.rect(5, 5, 6, 2, hair);
        g.rect(6, 2, 4, 3, '#ff6ab0'); g.set(7, 3, '#ffffff'); g.set(9, 2, '#ffffff'); g.set(8, 1, '#ff3a3a');
        break;
      case 'spikyHair':
        g.rect(4, 5, 8, 2, hair); g.set(4, 4, hair); g.set(6, 3, hair); g.set(8, 3, hair); g.set(10, 4, hair);
        g.set(11, 4, hairDark); g.rect(4, 7, 1, 3, hair);
        break;
      default:
        break;
    }
  }

  /** What they carry in their right hand. */
  function paintHeld(g, { held, trim }) {
    switch (held) {
      case 'staff':
        g.rect(12, 8, 1, 15, '#7a5230'); g.rect(12, 7, 1, 1, trim);
        break;
      case 'spear':
        // A wooden shaft with a chipped flint point lashed on
        g.rect(12, 7, 1, 16, '#8a6a4a'); g.set(12, 4, '#9a9aa8'); g.rect(11, 5, 3, 1, '#7a7a88'); g.set(12, 6, '#c8a060');
        g.set(12, 5, '#b8b8c4');
        break;
      case 'trident':
        g.rect(12, 7, 1, 16, '#c8a040'); g.rect(11, 6, 3, 1, '#c8a040');
        g.set(11, 5, '#e0c060'); g.set(12, 4, '#e0c060'); g.set(13, 5, '#e0c060'); g.set(12, 5, '#c8a040');
        break;
      case 'club':
        g.rect(12, 12, 1, 5, '#8a5a2a'); g.rect(11, 9, 3, 3, '#7a4a1a'); g.set(12, 8, '#7a4a1a');
        g.set(11, 9, '#9a6a3a'); g.set(13, 10, '#5a3410'); g.set(12, 11, '#5a3410');
        break;
      case 'stoneAxe':
        g.rect(12, 10, 1, 7, '#8a5a2a'); g.rect(13, 10, 2, 2, '#8a8a94'); g.set(14, 12, '#6a6a74'); g.set(13, 10, '#aaaab4');
        g.set(12, 11, '#c8a060');
        break;
      case 'bow':
        [[12, 9], [13, 10], [14, 11], [14, 12], [14, 13], [14, 14], [14, 15], [13, 16], [12, 17]].forEach(([x, y]) => g.set(x, y, '#8a5a2a'));
        g.rect(12, 10, 1, 7, '#e8e0c8');
        g.set(14, 13, '#c8a060');
        break;
      case 'boomerang':
        [[12, 14], [13, 13], [14, 12], [12, 16], [13, 17], [14, 18]].forEach(([x, y]) => g.set(x, y, '#c8803a'));
        g.set(14, 12, '#a0602a'); g.set(14, 18, '#a0602a');
        break;
      case 'sling':
        g.set(12, 16, '#8a6a4a'); g.set(12, 17, '#8a6a4a'); g.set(13, 18, '#8a6a4a');
        g.rect(12, 19, 2, 1, '#6a4422'); g.set(13, 20, '#9a9aa4');
        break;
      case 'blowpipe':
        g.rect(12, 8, 1, 10, '#b8a860'); g.set(12, 11, '#8a7a40'); g.set(12, 14, '#8a7a40'); g.set(12, 8, '#5a5030');
        break;
      case 'flintKnife':
        g.rect(12, 15, 1, 2, '#7a4a1a'); g.rect(12, 12, 1, 3, '#6a6a7a'); g.set(12, 12, '#9a9aaa'); g.set(13, 14, '#c8a060');
        break;
      case 'lantern':
        g.rect(12, 14, 1, 1, '#3a3a3a'); g.rect(11, 15, 3, 3, '#ffd23a'); g.set(12, 16, '#fff8c0');
        break;
      case 'basket':
        g.rect(11, 15, 3, 3, '#b07a3a'); g.set(12, 15, '#e04a3a');
        break;
      case 'wand':
        g.rect(12, 11, 1, 5, '#e8dcc0'); g.set(12, 10, trim); g.set(11, 10, '#ffffff'); g.set(13, 10, '#ffffff'); g.set(12, 9, '#ffffff');
        break;
      case 'orb':
        g.rect(11, 14, 3, 3, trim); g.set(12, 15, '#ffffff');
        break;
      case 'wrench':
        g.rect(12, 12, 1, 5, '#a0a8b0'); g.set(11, 11, '#a0a8b0'); g.set(13, 11, '#a0a8b0');
        break;
      case 'shield':
        g.rect(11, 13, 3, 5, '#7a8590'); g.rect(12, 14, 1, 3, trim);
        break;
      case 'spoon':
        g.rect(12, 11, 1, 6, '#c08a4a'); g.rect(11, 9, 3, 2, '#c08a4a');
        break;
      case 'lollipop':
        g.rect(12, 12, 1, 5, '#ffffff'); g.rect(11, 9, 3, 3, '#ff3a8a'); g.set(12, 10, '#ffffff');
        break;
      case 'guitar':
        g.rect(11, 15, 3, 3, '#c0302a'); g.rect(12, 10, 1, 5, '#5a3a1e'); g.set(12, 16, '#1a1a1a');
        break;
      default:
        break;
    }
  }

  /** A little speech bubble with "..." that floats over anyone who hasn't been talked to yet. */
  function paintBubble() {
    // A free row and column all round, so the outline closes over the top too
    const g = new Grid(11, 10);
    g.rect(1, 2, 9, 5, '#ffffff');
    g.rect(2, 1, 7, 1, '#ffffff');
    g.rect(2, 7, 7, 1, '#ffffff');
    g.rect(3, 8, 2, 1, '#ffffff');
    g.set(3, 4, '#1a1a24'); g.set(5, 4, '#1a1a24'); g.set(7, 4, '#1a1a24');
    g.outline();
    return g.toCanvas();
  }

  // ==========================================
  // The pop-up
  // ==========================================
  let dialog = null;

  function ensureDialog() {
    if (dialog) return dialog;
    const root = document.createElement('div');
    root.id = 'native-dialog';
    root.innerHTML = `
      <div class="overlay-card native-card">
        <div class="native-header">
          <canvas class="native-portrait" width="${SPRITE_WIDTH}" height="${SPRITE_HEIGHT}"></canvas>
          <div class="native-who">
            <div class="native-name"></div>
            <div class="native-tribe"></div>
          </div>
        </div>
        <div class="native-bubble"></div>
        <div class="overlay-buttons">
          <button class="pixel-btn native-next">MORE</button>
          <button class="pixel-btn native-close">BYE 👋</button>
        </div>
      </div>`;
    document.body.appendChild(root);
    dialog = {
      root,
      portrait: root.querySelector('.native-portrait'),
      name: root.querySelector('.native-name'),
      tribe: root.querySelector('.native-tribe'),
      bubble: root.querySelector('.native-bubble'),
      next: root.querySelector('.native-next'),
      close: root.querySelector('.native-close')
    };
    return dialog;
  }

  // ==========================================
  // The natives in a level
  // ==========================================
  class Natives {
    /**
     * @param {object} options
     * @param {THREE.Scene} options.scene
     * @param {THREE.OrthographicCamera} options.camera
     * @param {HTMLCanvasElement} options.canvas the game's canvas (clicks are measured on it)
     * @param {object} options.terrain the level's terrain (where they stand)
     * @param {object} options.level the level (its world, start and seed)
     * @param {function(number, number): number} [options.depthShiftAt] see MessageSigns
     * @param {function(boolean): void} [options.onTalking] called as a pop-up opens (true) and closes (false)
     */
    constructor({ scene, camera, canvas, terrain, level, depthShiftAt = null, onTalking = () => {}, onTalk = () => {}, onFreed = () => {}, airLeft = () => null, particles = null, effects = null }) {
      this.scene = scene;
      this.camera = camera;
      this.canvas = canvas;
      this.onTalking = onTalking;
      /** Called with a native as it has its say (a quest may be waiting for it), and as one is freed from the earth. */
      this.onTalk = onTalk;
      this.onFreed = onFreed;
      /** The seconds of air he has left, or null where it doesn't run out: for "{air}" in a line. */
      this.airLeft = airLeft;
      this.particles = particles;
      this.effects = effects;
      this.time = 0;
      this.talkingTo = null;
      this.world = level.id;
      this.tribe = tribeOf(level.id);
      this.bubbleSprite = createSprite(paintBubble());
      if (level.id === 'training') {
        this.natives = [];
        this.haven = null;
        return;
      }
      // The level's own natives (placed in the level editor), or else the usual group at its start
      const spots = Array.isArray(level.natives) ? level.natives : Natives.defaultSpots(level, (x, fromY) => {
        const surface = terrain.surfaceBelow(x, GROUND_Y + fromY, 0.3);
        const isSteady = surface && !surface.move && !surface.isCrumbly && !surface.isBouncy && !surface.isGone
          && x > surface.left + 0.3 && x < surface.right - 0.3;
        return isSteady ? surface.top - GROUND_Y : null;
      });
      /** Where no monster may come: {left, right}, or null (see havenOf). */
      this.haven = Natives.havenOf(level, spots);
      const random = seededRandom((level.seed || 0) ^ 0xface);
      this.natives = spots.filter(spot => spot && Number.isFinite(spot.x)).map((spot, index) => {
        const top = GROUND_Y + (Number.isFinite(spot.y) ? spot.y : terrain.groundTopAt(spot.x) - GROUND_Y);
        return this.build(spot, index, top, random, depthShiftAt, spots);
      });
      // The whispering voices (see Forest.NativeVoice) go round the men and the women in turn, from another one in every level
      const nextVoice = { male: level.seed || 0, female: level.seed || 0 };
      this.natives.forEach(native => { native.voice = nextVoice[native.look.gender]++; });
    }

    build(spot, index, top, random, depthShiftAt, spots) {
      const x = spot.x;
      const world = spot.tribe && TRIBES[spot.tribe] ? spot.tribe : this.world;
      const tribe = tribeOf(world);
      const look = lookOf(world, index, spot);
      const name = String(spot.name || '').trim().toUpperCase() || nameOf(world, index);
      const frames = {
        idle: createSprite(paintNative(look)),
        blink: createSprite(paintNative(look, { blink: true })),
        // (A waving pose exists too, see paintNative, but its hand would have to let go of the weapon)
      };
      // Like the monsters, they stand in front of whatever they stand on (never pushed back with it)
      const z = Number.isFinite(spot.depth) ? spot.depth : NATIVE_Z;
      const mesh = createSpriteMesh(frames.idle, PIXEL_SCALE);
      mesh.position.set(x, top + FEET_SINK + (SPRITE_HEIGHT * PIXEL_SCALE) / 2, z);
      this.scene.add(mesh);
      const bubble = createSpriteMesh(this.bubbleSprite, PIXEL_SCALE);
      bubble.position.set(x + 0.2, top + SPRITE_HEIGHT * PIXEL_SCALE + 0.25, z + 0.001);
      this.scene.add(bubble);
      // What they say: their own lines if the level editor gave them some, else their people's sayings
      const lines = Natives.linesFor(spot, this.world, spots);
      const native = {
        x, top, z, name, tribe, lines, look, frames, mesh, bubble, spot,
        frame: 'idle',
        facing: random() < 0.5 ? -1 : 1,
        phase: random() * Math.PI * 2,
        blinkTimer: 1 + random() * 3,
        lineIndex: 0,
        hasTalked: false,
        isTrapped: false
      };
      // Trapped inside a block of earth (the Quantum Rift): the sword breaks them out
      if (spot.trapped) {
        native.isTrapped = true;
        native.trapHits = TRAP_HITS;
        native.earthSprite = native.earthSprite || createSprite(Forest.QuestArt.canvas('earth'));
        native.earth = createSpriteMesh(native.earthSprite, PIXEL_SCALE * 1.5);
        native.earth.position.set(x, top + (16 * PIXEL_SCALE * 1.5) / 2 - 0.02, z + 0.005);
        this.scene.add(native.earth);
        // Its white flicker when hit (see hitInArea, update)
        native.earthFlashSprite = createSprite(whiteShape(native.earthSprite.canvas));
        native.earthFlash = createSpriteMesh(native.earthFlashSprite, PIXEL_SCALE * 1.5);
        native.earthFlash.position.copy(native.earth.position);
        native.earthFlash.position.z = z + 0.006;
        native.earthFlash.visible = false;
        this.scene.add(native.earthFlash);
        native.flickerTime = 0;
      }
      return native;
    }

    /**
     * The sword: earth around a trapped native cracks, and after a few hits breaks open.
     * @returns {number} how many blocks were hit
     */
    hitInArea(area) {
      let hits = 0;
      this.natives.forEach(native => {
        if (!native.isTrapped) return;
        const overlaps = Math.abs(native.x - area.centerX) < area.halfWidth + 0.55
          && Math.abs(native.top + 0.6 - area.centerY) < area.halfHeight + 0.6;
        if (!overlaps) return;
        hits++;
        native.trapHits--;
        // It flickers and shakes (see update), and clumps of dirt fly off, away from the blade
        const away = native.x >= area.centerX ? 1 : -1;
        native.flickerTime = FLICKER_SECONDS;
        if (this.particles) this.particles.burst(native.x, native.top + 0.7, 10, '#7a5232', 1.2, 0.45);
        if (this.effects && this.effects.spray) {
          this.effects.spray(native.x - away * 0.3, native.top + 0.9, { count: 9, colors: DIRT_COLORS, direction: away, spreadY: 1 });
          this.effects.spray(native.x, native.top + 1.5, { count: 4, colors: DIRT_COLORS, power: 0.7 });
        }
        if (native.trapHits > 0) {
          // (The blade digs into the earth round him, not into him)
          if (Forest.SoundEffects.swordGround) Forest.SoundEffects.swordGround();
          native.earth.material.color.setScalar(0.6 + 0.4 * (native.trapHits / TRAP_HITS));
          return;
        }
        native.isTrapped = false;
        if (this.effects) this.effects.shatterCanvas(native.earthSprite.canvas, native.x, native.top + 0.6, PIXEL_SCALE * 1.5);
        if (Forest.SoundEffects.crateBreak) Forest.SoundEffects.crateBreak();
        if (this.effects && this.effects.spray) {
          this.effects.spray(native.x, native.top + 0.8, { count: 22, colors: DIRT_COLORS, power: 1.25, spreadX: 1, spreadY: 1.4 });
        }
        this.clearEarth(native);
        this.onFreed(native);
      });
      return hits;
    }

    /** The block of earth around a freed native is gone. */
    clearEarth(native) {
      native.isTrapped = false;
      removeMesh(this.scene, native.earth, { disposeGeometry: true });
      removeMesh(this.scene, native.earthFlash, { disposeGeometry: true });
      native.earth = null;
      native.earthFlash = null;
    }

    /** Who has talked and who is free, for a checkpoint; restore() puts it back in a freshly built level. */
    snapshot() {
      return this.natives.map(({ hasTalked, isTalkedOut, isTrapped }) => ({ hasTalked, isTalkedOut, isTrapped }));
    }

    restore(saved) {
      this.natives.forEach((native, i) => {
        const { hasTalked, isTalkedOut, isTrapped } = saved[i];
        native.hasTalked = hasTalked;
        native.isTalkedOut = isTalkedOut;
        if (native.isTrapped && !isTrapped) this.clearEarth(native);
      });
    }

    get isTalking() {
      return Boolean(this.talkingTo);
    }

    update(deltaSeconds, player) {
      this.time += deltaSeconds;
      this.natives.forEach(native => {
        // They stand idle (weapon in hand), turned towards the boy, now and then blinking
        if (player) native.facing = player.x < native.x ? -1 : 1;
        native.blinkTimer -= deltaSeconds;
        const frame = native.blinkTimer < 0.12 ? 'blink' : 'idle';
        if (native.blinkTimer <= 0) native.blinkTimer = 2 + Math.random() * 3;
        if (frame !== native.frame) {
          native.frame = frame;
          native.mesh.material.map = native.frames[frame].texture;
          native.mesh.material.needsUpdate = true;
        }
        // Breathing: they stretch up and settle back down, feet planted on the ground
        // (those without legs hover, bobbing up and down instead)
        const breath = Math.sin(this.time * BREATH_SPEED + native.phase);
        const hovers = native.look.body && native.look.body.legs === 'hover';
        const stretch = hovers ? 1 : 1 + (breath + 1) * BREATH_STRETCH;
        const bob = hovers ? Math.round((breath + 1) * 1.5 + 2) * PIXEL_SCALE : 0;
        native.mesh.scale.set(native.facing, stretch, 1);
        native.mesh.position.y = native.top + FEET_SINK + (SPRITE_HEIGHT * PIXEL_SCALE * stretch) / 2 + bob;
        // (one he can talk to over and over keeps it)
        native.bubble.visible = !native.hasTalked || Boolean(native.spot.talkAgain);
        // A hit earth block: flickers white and shakes, then settles back
        if (native.earth) {
          native.flickerTime = Math.max(0, native.flickerTime - deltaSeconds);
          const shaking = native.flickerTime / FLICKER_SECONDS;
          native.earthFlash.visible = native.flickerTime > 0 && Math.floor(native.flickerTime / FLICKER_STEP) % 2 === 0;
          native.earth.position.x = native.x + Math.sin(this.time * 90) * 0.09 * shaking;
          native.earthFlash.position.x = native.earth.position.x;
        }
        native.bubble.position.y = native.top + SPRITE_HEIGHT * PIXEL_SCALE + 0.25 + Math.sin(this.time * 3 + native.phase) * 0.06;
      });
    }

    /** The native under a point on the screen, if any (with a little room to spare). */
    nativeAt(clientX, clientY) {
      if (!this.natives.length || !this.canvas) return null;
      const rect = this.canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      const camera = this.camera;
      const worldX = camera.position.x + camera.left + ((clientX - rect.left) / rect.width) * (camera.right - camera.left);
      const worldY = camera.position.y + camera.top - ((clientY - rect.top) / rect.height) * (camera.top - camera.bottom);
      const halfWidth = (SPRITE_WIDTH * PIXEL_SCALE) / 2 + HIT_PADDING;
      let best = null;
      let bestDistance = Infinity;
      this.natives.forEach(native => {
        const dx = Math.abs(worldX - native.x);
        const inside = dx < halfWidth && worldY > native.top - HIT_PADDING
          && worldY < native.top + SPRITE_HEIGHT * PIXEL_SCALE + HIT_PADDING;
        if (inside && dx < bestDistance) {
          best = native;
          bestDistance = dx;
        }
      });
      return best;
    }

    /**
     * The boy swings his sword: a native right in front of him (or overlapping him) talks to him
     * instead of being hit.
     * @param {object} player
     * @param {boolean} [monsterNear] a monster is within reach: those who already had their say let him fight
     * @returns {boolean} true when one did (so the swing doesn't happen)
     */
    handleSwing(player, monsterNear = false) {
      if (this.talkingTo || !player || player.isDefeated) return Boolean(this.talkingTo);
      let best = null;
      let bestDistance = Infinity;
      this.natives.forEach(native => {
        const dx = native.x - player.x;
        const inFront = dx * player.facing > -BEHIND_REACH;
        const level = Math.abs(native.top - player.y) < 1.2;
        // One stuck in the earth can't talk: the swing breaks the earth instead (see hitInArea)
        if (native.isTrapped) return;
        // A native who has had their say talks no more: the swing is an attack again (monsters may be about)
        if (native.isTalkedOut || (monsterNear && native.hasTalked)) return;
        if (inFront && level && Math.abs(dx) < SWING_REACH && Math.abs(dx) < bestDistance) {
          best = native;
          bestDistance = Math.abs(dx);
        }
      });
      if (!best) return false;
      this.open(best);
      return true;
    }

    /**
     * A click or tap on the game: opens the pop-up if it landed on a native.
     * @returns {boolean} true when it was used (so it shouldn't also make the boy attack)
     */
    handleClick(event) {
      if (this.talkingTo) return true;
      if (event.target !== this.canvas) return false;
      const native = this.nativeAt(event.clientX, event.clientY);
      if (!native || native.isTrapped || native.isTalkedOut) return false;
      this.open(native);
      return true;
    }

    /** Those standing together with this one who still have their say to come, itself first. */
    groupOf(first) {
      const waiting = this.natives.filter(native => !native.isTrapped && !native.isTalkedOut);
      const group = new Set([first]);
      group.forEach(member => waiting.forEach(other => {
        if (Math.abs(other.x - member.x) <= GROUP_GAP && Math.abs(other.top - member.top) < GROUP_HEIGHT) group.add(other);
      }));
      // Along the line from the one he went to, then back round to those before it
      const inLine = [...group].sort((a, b) => a.x - b.x);
      const start = inLine.indexOf(first);
      return [...inLine.slice(start), ...inLine.slice(0, start)];
    }

    open(native) {
      const d = ensureDialog();
      /** Who is still to speak in this talk, and who has. */
      this.queue = this.groupOf(native).slice(1);
      this.spoke = new Set();
      native.lineIndex = 0;
      this.show(native);
      d.next.onclick = () => this.sayMore();
      d.close.onclick = () => this.close();
      d.root.onmousedown = event => { if (event.target === d.root) this.close(); };
      this.keyHandler = event => {
        if (!['Escape', 'Enter', 'Space', 'KeyJ', 'KeyZ', 'KeyK'].includes(event.code)) return;
        event.preventDefault();
        event.stopPropagation();
        if (event.type === 'keydown' && !event.repeat) {
          if (event.code === 'Enter' || event.code === 'Space') d.next.click();
          else this.close();
        }
      };
      document.addEventListener('keydown', this.keyHandler, true);
      d.root.classList.add('show');
      this.onTalking(true);
      if (Forest.SoundEffects && Forest.SoundEffects.coin) Forest.SoundEffects.coin();
    }

    /** Put this native in the pop-up: their picture, name, people and their next saying. */
    show(native) {
      const d = ensureDialog();
      this.talkingTo = native;
      native.hasTalked = true;
      this.onTalk(native);
      const context = d.portrait.getContext('2d');
      context.clearRect(0, 0, SPRITE_WIDTH, SPRITE_HEIGHT);
      context.drawImage(native.frames.idle.canvas, 0, 0);
      d.name.textContent = native.name;
      d.tribe.textContent = `OF THE ${native.tribe.tribe}`;
      this.showLine(native);
      this.spoke.add(native);
      d.next.textContent = this.hasMoreToSay(native) ? 'MORE' : 'OK';
    }

    hasMoreToSay(native) {
      return native.lineIndex + 1 < native.lines.length || this.queue.length > 0;
    }

    /** MORE: the rest of what this one says, then whoever stands with them; after the last, the pop-up closes. */
    sayMore() {
      const native = this.talkingTo;
      if (!native) return;
      if (native.lineIndex + 1 < native.lines.length) {
        native.lineIndex++;
        this.show(native);
      } else if (this.queue.length) {
        const next = this.queue.shift();
        next.lineIndex = 0;
        this.show(next);
      } else {
        this.close();
      }
    }

    showLine(native) {
      const d = ensureDialog();
      const air = this.airLeft();
      const line = native.lines[native.lineIndex].replace(/\{air\}/g, Number.isFinite(air) ? Math.ceil(air) : 'a few');
      d.bubble.textContent = `“${line}”`;
      d.bubble.classList.remove('pop');
      void d.bubble.offsetWidth; // restart the little pop animation
      d.bubble.classList.add('pop');
      // They whisper along
      if (Forest.NativeVoice) Forest.NativeVoice.speak(line, native);
    }

    close() {
      if (!this.talkingTo) return;
      // A native talks just the once: after that they say nothing, and a swing near them is an
      // attack; unless they're set to talk again (talkAgain). (Those he closed the pop-up on before
      // their turn keep their bubble.)
      this.spoke.forEach(native => { native.isTalkedOut = !native.spot.talkAgain; });
      this.talkingTo = null;
      this.queue = [];
      if (Forest.NativeVoice) Forest.NativeVoice.stop();
      if (dialog) dialog.root.classList.remove('show');
      if (this.keyHandler) {
        document.removeEventListener('keydown', this.keyHandler, true);
        this.keyHandler = null;
      }
      this.onTalking(false);
    }

    /** Whether x is on the first natives' ground, where no monster attacks him. */
    isInHaven(x) {
      return Boolean(this.haven) && x > this.haven.left - HAVEN_EDGE && x < this.haven.right + HAVEN_EDGE;
    }

    dispose() {
      this.close();
      this.natives.forEach(native => {
        removeMesh(this.scene, native.mesh, { disposeGeometry: true });
        removeMesh(this.scene, native.bubble, { disposeGeometry: true });
        if (native.earth) removeMesh(this.scene, native.earth, { disposeGeometry: true });
        if (native.earthFlash) removeMesh(this.scene, native.earthFlash, { disposeGeometry: true });
        if (native.earthSprite) native.earthSprite.texture.dispose();
        if (native.earthFlashSprite) native.earthFlashSprite.texture.dispose();
        Object.values(native.frames).forEach(sprite => sprite.texture.dispose());
      });
      this.bubbleSprite.texture.dispose();
      this.natives = [];
    }
  }

  /**
   * The usual group for a level without natives of its own: 3-5 of them standing ahead of the
   * boy's start, a step apart, on solid, still ground, to talk to over and over. The game and the level editor both use it.
   * @param {object} level
   * @param {function(number, number): (number|null)} steadyTopAt (x, fromY) => the top of the
   *   still surface at x at or below fromY (level heights, the ground at 0), or null where none is
   * @returns {Array<{x: number, y: number}>}
   */
  Natives.defaultSpots = (level, steadyTopAt) => {
    const random = seededRandom((level.seed || 0) ^ Math.round((level.playerStartX || 0) * 100) ^ 0x5eed);
    const count = 3 + Math.floor(random() * 3);
    const startX = Number.isFinite(level.playerStartX) ? level.playerStartX : 2;
    const startTop = Number.isFinite(level.playerStartY) ? level.playerStartY : (steadyTopAt(startX, 2) ?? 0);
    const spots = [];
    let x = startX + FIRST_OFFSET;
    while (spots.length < count && x < startX + SEARCH_DISTANCE) {
      const top = steadyTopAt(x, startTop + 1.5);
      if (top !== null && top !== undefined) {
        spots.push({ x: Math.round(x * 1000) / 1000, y: Math.round(top * 1000) / 1000, talkAgain: true });
        x += STEP[0] + random() * (STEP[1] - STEP[0]);
      } else {
        x += 0.4;
      }
    }
    return spots;
  };

  /**
   * The haven: the stretch of ground (or the ledge) the first native along the level stands on.
   * The game keeps monsters out of it; the level editor shows it.
   * @param {object} level its ground and platforms
   * @param {Array<{x: number, y?: number}>} spots its natives
   * @returns {{left: number, right: number, top: number}|null}
   */
  Natives.havenOf = (level, spots) => {
    const first = (spots || []).filter(spot => spot && Number.isFinite(spot.x)).sort((a, b) => a.x - b.x)[0];
    if (!first) return null;
    const { x } = first;
    const ledge = Number.isFinite(first.y) && (level.platforms || []).find(platform => !platform.move
      && x >= platform.x && x <= platform.x + platform.width && Math.abs(platform.y - first.y) < 0.1);
    if (ledge) return { left: ledge.x, right: ledge.x + ledge.width, top: ledge.y };
    const ground = (level.ground || []).find(([left, right]) => x >= left && x <= right);
    return ground ? { left: ground[0], right: ground[1], top: ground[2] || 0 } : null;
  };

  /** A native's picture (standing, or waving), for the level editor. */
  Natives.paint = (world, index, { wave = false } = {}, spot = {}) => paintNative(lookOf(world, index, spot), { wave });
  /** The features the level editor can pick for a native. */
  Natives.FEATURES = Object.freeze({
    gender: ['male', 'female'],
    skin: Object.keys(SKIN_TONES),
    hair: HAIR_STYLES,
    hairColor: Object.keys(HAIR_COLORS),
    facial: FACIAL_HAIR,
    weapon: HELD_THINGS
  });
  /** The worlds that have a people of their own, with the people's names, for the editor's list. */
  Natives.tribeChoices = () => Object.entries(TRIBES).map(([world, tribe]) => [world, tribe.tribe]);
  Natives.tribeOf = tribeOf;
  /**
   * Everything a native says, in order: its own lines (a level's "lines", set in the editor, or the
   * older "says"), else one of its people's sayings: each of the level's natives without words of
   * its own gets the next one along. With fewer natives than sayings, the tribe's `spare` ones are
   * left out first.
   * @param {object} spot
   * @param {string} world the level's world
   * @param {object[]} [spots] all the level's natives
   */
  Natives.linesFor = (spot = {}, world, spots = [spot]) => {
    const own = Array.isArray(spot.lines) ? spot.lines.map(line => String(line).trim()).filter(Boolean) : [];
    if (own.length) return own;
    const says = String(spot.says || '').trim();
    if (says) return [says];
    const tribeId = entry => (entry.tribe && TRIBES[entry.tribe] ? entry.tribe : world);
    const tribe = tribeOf(tribeId(spot));
    const silent = spots.filter(entry => entry && tribeId(entry) === tribeId(spot)
      && !(Array.isArray(entry.lines) && entry.lines.length) && !String(entry.says || '').trim())
      .sort((a, b) => a.x - b.x);
    const spare = (tribe.spare || []).slice(0, Math.max(0, tribe.lines.length - silent.length));
    const sayings = tribe.lines.filter((_, i) => !spare.includes(i));
    return [sayings[Math.max(0, silent.indexOf(spot)) % sayings.length]];
  };
  Natives.nameOf = nameOf;
  Natives.TRIBES = TRIBES;
  Forest.Natives = Natives;
})(window.Forest);

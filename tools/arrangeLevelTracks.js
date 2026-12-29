// Arranges each world's short theme (src/level-soundtrack/themes/*.mid, 4 to 16 bars) into a full
// piece of a minute and a half or more (src/level-soundtrack/*.mid), so a level doesn't hear the same
// few bars over and over. The theme stays the main tune; written here for each world are:
//   answer  4 bars that follow the theme's first four (the themes that only repeat themselves)
//   b       8 bars of a second tune over other chords
//   c       8 slow bars for the quiet middle
// The arranger plays them in the theme's own style (its arpeggio, bass line and drum beat) as:
//   theme, second tune, theme with a second voice, quiet middle, theme with ornaments,
//   second tune again on the other instrument, theme in full.
// Usage: node tools/arrangeLevelTracks.js && node tools/buildLevelTracks.js
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const OUTPUT_DIR = path.join(ROOT, 'src', 'level-soundtrack');
const THEMES_DIR = path.join(OUTPUT_DIR, 'themes');
const TICKS_PER_BEAT = 480;
const BAR = 4;
const DRUMS = 9;
/** The channels: the theme's own three, and the two the arranger adds. */
const LEAD = 0, COMP = 1, BASS = 2, SECOND = 3, PAD = 4;

global.window = { Forest: {} };
eval(fs.readFileSync(path.join(ROOT, 'src', 'audio', 'midiPlayer.js'), 'utf8')); // eslint-disable-line no-eval
const { Midi } = global.window.Forest;

// ==========================================
// The new music: melodies as "note:beats" (1 beat if left out, '-' a rest), bars split by '|'
// ==========================================
const SONGS = {
  '01_The_Whispering_Forest': {
    chords: 'Dm7 C A# Cmaj7',
    answer: 'A5:1.5 G5:.5 F5 D5 | E5:1.5 F5:.5 G5:2 | F5 D5 C5 D5 | E5:1.5 C5:.5 D5:2',
    b: ['F C Gm Dm A# F Gm A', 'A5:1.5 C6:.5 A5 F5 | G5:1.5 E5:.5 C5:2 | D5 G5 A#5:1.5 A5:.5 | A5:3 F5 | D5:.5 F5:.5 A#5 A5 G5 | F5:1.5 A5:.5 C6:2 | A#5 A5 G5 D5 | E5:2 C#5 A4'],
    c: ['A# C Dm Dm A# C Am A', 'F5:3 D5 | E5:2 G5:2 | A5:3 G5 | F5:4 | D5:3 F5 | G5:2 E5:2 | E5:2 C5:2 | C#5:3 -']
  },
  '02_The_Sunken_Dungeon': {
    chords: 'C C# C7 A#m',
    answer: 'G4:2 F4 E4 | F4:1.5 G#4:.5 F4:2 | E4 G4 A#4 G4 | F4:1.5 C#4:.5 C4:2',
    b: ['Fm C# C C Fm A#m C# C', 'C5:2 G#4 F4 | G#4:1.5 F4:.5 C#4:2 | E4 G4 C5:1.5 A#4:.5 | G4:3 E4 | F4 G#4 C5 F5 | C#5:1.5 C5:.5 A#4:2 | G#4 F4 C#4 F4 | E4:4'],
    c: ['Fm Fm C# C A#m Fm C# C', 'F4:3 G4 | G#4:4 | F4:2 C#4:2 | C4:4 | C#4:3 F4 | C4:4 | C#4:2 F4:2 | E4:4']
  },
  '03_The_Cloud_Canopy': {
    chords: 'Fmaj7 G Am G',
    answer: 'C6 B5:.5 A5:.5 A5:2 | B5 D6 B5 G5 | C6:1.5 B5:.5 A5 E5 | G5 B5 D6:2',
    b: ['C G Am Em F C Dm G', 'E6:1.5 D6:.5 C6 G5 | D6:1.5 C6:.5 B5:2 | C6 A5 E5 A5 | B5:1.5 G5:.5 E5:2 | A5 C6 F6 E6 | E6:1.5 C6:.5 G5:2 | F5 A5 D6 C6 | B5:2 D6:2'],
    c: ['Am Em F C Am Em F G', 'E5:3 C5 | B4:2 E5:2 | A5:3 G5 | E5:4 | C6:3 B5 | G5:2 E5:2 | F5:2 A5:2 | B5:4']
  },
  '04_The_Scorching_Dunes': {
    chords: 'E F G F',
    answer: 'B5 A5:.5 G#5:.5 E5:2 | A5 F5 C5 F5 | G5:.75 A5:.25 B5 D6 B5 | C6 A5:.5 F5:.5 E5:2',
    b: ['Am Am F E Dm Am F E', 'A5:1.5 B5:.5 C6 E6 | D6:.5 C6:.5 B5 A5:2 | A5 C6 F6:1.5 E6:.5 | E6 D6:.5 B5:.5 G#5:2 | F5 A5 D6 C6 | C6:.5 B5:.5 A5 E5:2 | F5:.5 G5:.5 A5 C6 A5 | G#5:2 B5 G#5'],
    c: ['E F E F Dm E F E', 'E5:3 F5 | A5:2 F5:2 | G#5:2 B5:2 | C6:3 A5 | D5:2 F5:2 | E5:3 G#5 | A5:2 F5:2 | E5:4']
  },
  '05_The_Frozen_Peaks': {
    chords: 'Am F G Em',
    answer: 'E6:2 C6 A5 | C6 A5 F5:2 | D6 B5 G5 B5 | B5 G5 E5:2',
    b: ['C G Am F C G F E', 'G5 C6 E6:2 | D6 B5 G5:2 | E6 C6 A5 C6 | A5:3 C6 | E6 G6 E6 C6 | D6:2 B5 G5 | A5 C6 F6 E6 | E6:2 G#5:2'],
    c: ['F C Dm Am F C E Am', 'A5:4 | G5:2 E5:2 | F5:2 D5:2 | E5:4 | C6:3 A5 | G5:4 | B5:2 G#5:2 | A5:4']
  },
  '06_The_Molten_Core': {
    chords: 'Dm A# A A7',
    answer: 'D5:.5 D5:.5 A4 F4:.5 G4:.5 A4 | A#4:.5 A4:.5 F4 D4:2 | E4 A4 C#5 E5 | G4:1.5 E4:.5 C#4:2',
    b: ['Gm Dm A Dm Gm Dm A# A', 'G4:.5 A4:.5 A#4 D5 A#4 | A4:1.5 F4:.5 D4:2 | E4:.5 G4:.5 A4 C#5 A4 | D5:2 A4:2 | A#4:.5 A4:.5 G4 D5:.5 C5:.5 A#4 | A4 D5 F5:2 | F5:.5 D5:.5 A#4 F4 A#4 | A4:2 C#5:2'],
    c: ['Dm Dm A# A# Gm Gm A A', 'D4:3 F4 | A4:4 | F4:2 A#4:2 | D5:4 | A#4:2 G4:2 | D4:4 | E4:2 G4:2 | C#5:4']
  },
  '07_The_Candy_Kingdom': {
    chords: 'C F Dm G',
    answer: 'G5:.5 E5:.5 C5:.5 E5:.5 G5 C6 | C6:.5 A5:.5 F5:.5 A5:.5 C6:2 | A5:.5 F5:.5 D5:.5 F5:.5 A5 D6 | B5 D6 G5:2',
    b: ['Am Em F C Am D7 Dm G', 'C6 A5:.5 C6:.5 E6:2 | B5 G5:.5 B5:.5 E5:2 | F5:.5 A5:.5 C6 A5 F5 | G5 E5 C5:2 | E6:.5 D6:.5 C6 A5 E5 | F#5:.5 A5:.5 D6 C6:2 | A5 F5:.5 A5:.5 D6 F6 | D6 B5 G5:2'],
    c: ['F C G Am F C Dm G', 'C6:3 A5 | G5:4 | B5:2 D6:2 | C6:4 | A5:2 F5:2 | E5:2 G5:2 | F5:2 A5:2 | G5:4']
  },
  '08_The_Silent_Moon': {
    chords: 'Bm G A F#',
    answer: 'D6:2 C#6 B5 | B5:3 G5 | A5:2 C#6:2 | A#5:2 F#5:2',
    b: ['D A Em Bm G D Em F#', 'F#5 A5 D6:2 | C#6:3 A5 | B5:2 G5 E5 | F#5:4 | B5 D6 G6:2 | F#6:2 D6 A5 | G5 B5 E6:2 | C#6:2 A#5:2'],
    c: ['G G D D Em Em F# F#', 'B5:4 | D5:3 G5 | F#5:4 | A5:4 | G5:3 E5 | B5:4 | A#5:3 C#6 | F#5:4']
  },
  '09_Neon_Spell_City_SciFi': {
    chords: 'F#m D A E',
    answer: 'C#6:.75 B5:.75 A5:.5 F#5:2 | A5:1.5 F#5:.5 D5 F#5 | E5:.75 A5:.75 C#6:.5 E6 C#6 | B5:2 G#5 E5',
    b: ['Bm C#m D E Bm C#m D C#', 'D6:1.5 C#6:.5 B5 F#5 | E6:1.5 C#6:.5 G#5:2 | F#5 A5 D6 F#6 | E6:2 B5:2 | D6:.75 B5:.75 F#5:.5 B5 D6 | C#6:.75 G#5:.75 E5:.5 G#5:2 | A5 D6 F#6:1.5 E6:.5 | F6:2 C#6 G#5'],
    c: ['D E F#m F#m D E A C#', 'F#5:3 A5 | G#5:2 B5:2 | C#6:4 | A5:4 | D6:3 C#6 | B5:2 G#5:2 | A5:2 E5:2 | F5:2 G#5:2']
  },
  '10_The_Circuit_Crystal_Caves_SciFi': {
    chords: 'Em D C D',
    answer: 'B5 G5:.5 E5:.5 G5:2 | F#5 A5 D6:1.5 B5:.5 | C6 G5 E5 G5 | A5:2 F#5:2',
    b: ['G D Am Em C G Am B', 'D6:1.5 B5:.5 G5 B5 | A5:1.5 F#5:.5 D5:2 | C6 A5:.5 C6:.5 E6:2 | B5:2 G5:2 | E6 G6:.5 E6:.5 C6:2 | D6 B5 G5:2 | A5 C6 E6 D6 | D#6:2 B5:2'],
    c: ['C D Em Em C D G B', 'E5:3 G5 | F#5:2 A5:2 | B5:4 | G5:4 | C6:3 B5 | A5:2 F#5:2 | G5:2 D5:2 | F#5:2 D#5:2']
  },
  '11_The_Clockwork_Sky_Citadel_SciFi': {
    chords: 'G F Em F',
    answer: 'D6:.5 B5:.5 G5:.5 B5:.5 D6 G6 | F6:.5 C6:.5 A5:.5 C6:.5 F5:2 | E5:.5 G5:.5 B5:.5 E6:.5 D6 B5 | C6 A5 F5:2',
    b: ['C G Am Em C G Am D', 'E6 C6:.5 E6:.5 G5:2 | D6 B5:.5 D6:.5 G5:2 | C6:.5 B5:.5 A5 C6 E6 | B5:1.5 G5:.5 E5:2 | G5:.5 C6:.5 E6 D6 C6 | B5:.5 D6:.5 G6 D6:2 | E6:.5 C6:.5 A5 C6 A5 | F#5 A5 D6:2'],
    c: ['Em C G D Em C F D', 'B5:3 G5 | E5:4 | D5:2 G5:2 | F#5:4 | G5:3 B5 | C6:2 E6:2 | C6:2 A5:2 | A5:2 D5:2']
  },
  '12_Techno_Atlantis_SciFi': {
    chords: 'Cm7 A#maj7 G#maj7 A#maj7',
    answer: 'G5:1.5 D#5:.5 C5 D#5 | F5:1.5 D5:.5 A#4:2 | C5 D#5 G5 D#5 | F5:2 D5:2',
    b: ['Fm7 Gm7 G#maj7 A# Fm7 Gm7 G#maj7 G', 'G#5:1.5 F5:.5 C5 F5 | A#5:1.5 G5:.5 D5:2 | C6 G5 D#5 G5 | F5:1.5 A#5:.5 D6:2 | C6 G#5 F5 G#5 | D6:1.5 A#5:.5 G5:2 | D#6 C6 G#5 C6 | B5:2 G5:2'],
    c: ['G#maj7 A# Cm7 Cm7 G#maj7 A# D#maj7 G', 'C5:3 D#5 | D5:2 F5:2 | G5:4 | D#5:4 | G5:3 G#5 | A#5:2 F5:2 | G5:4 | D5:2 B4:2']
  },
  '13_The_Holo_Fae_Garden_SciFi': {
    chords: 'Amaj7 B C#m B',
    answer: 'E6:1.5 C#6:.5 A5:2 | D#6 B5 F#5 B5 | E6:.5 C#6:.5 G#5 C#6 E6 | F#6 D#6 B5:2',
    b: ['E B C#m A E B F#m B', 'B5:1.5 E6:.5 G#6:2 | F#6 D#6 B5:2 | E6:.5 D#6:.5 C#6 G#5 C#6 | C#6:1.5 B5:.5 A5:2 | G#5:.5 B5:.5 E6 G#6 E6 | D#6 F#6 B5:2 | A5 C#6 F#6 E6 | D#6:2 B5:2'],
    c: ['A B G#m C#m A B E B', 'C#6:3 A5 | B5:2 D#6:2 | B5:4 | G#5:4 | E5:2 A5:2 | F#5:2 B5:2 | G#5:4 | F#5:4']
  },
  '14_The_Mech_Dragon_Keep_SciFi': {
    chords: 'C#m A G# G#7',
    answer: 'G#5:.5 G#5:.5 C#6 B5:.5 A5:.5 G#5 | A5 E5 C#5:2 | D#5:.5 G#5:.5 C6 D#6 C6 | F#5:1.5 D#5:.5 C5:2',
    b: ['F#m C#m B E F#m C#m A G#', 'F#5:.5 G#5:.5 A5 C#6 A5 | G#5:1.5 E5:.5 C#5:2 | D#5:.5 F#5:.5 B5 D#6 B5 | E6:2 B5:2 | C#6:.5 A5:.5 F#5 A5 C#6 | E6:1.5 C#6:.5 G#5:2 | A5:.5 C#6:.5 E6 C#6 A5 | C6:2 G#5:2'],
    c: ['C#m C#m A A F#m F#m G# G#', 'C#5:3 E5 | G#5:4 | E5:2 A5:2 | C#6:4 | A5:2 F#5:2 | C#5:4 | D#5:2 F#5:2 | C6:4']
  },
  '15_The_Quantum_Rift_SciFi': {
    chords: 'G7b5 A7b5 G7b5 F7b5',
    answer: 'F6:.75 C#6:.75 B5:.5 G5:2 | D#6:.75 C#6:.75 A5:.5 D#5:2 | G5 B5 C#6 F6 | D#6:1.5 B5:.5 A5:2',
    b: ['Gm D#m Gm D#m Bm Gm D# D', 'D6:1.5 A#5:.5 G5 A#5 | A#5:1.5 F#5:.5 D#5:2 | G5 A#5 D6 G6 | F#6:2 D#6:2 | D6 B5:.5 D6:.5 F#6:2 | D6 A#5 G5:2 | G5 A#5 D#6 G6 | F#6:2 A5:2'],
    c: ['G7b5 G7b5 D#m D#m Gm Gm A7b5 A7b5', 'G5:2 C#6:2 | B5:4 | F#5:3 A#5 | D#6:4 | D6:2 A#5:2 | G5:4 | A5:2 C#6:2 | D#6:4']
  },
  '16_The_Starwizard_Station_SciFi': {
    chords: 'Dmaj7 E Bm A',
    answer: 'A5 F#5:.5 A5:.5 D6 E6 | G#5 B5 E6:2 | D6:1.5 C#6:.5 B5 F#5 | E5 A5 C#6:2',
    b: ['G A F#m Bm G A Em A', 'B5:1.5 D6:.5 G6:2 | E6 C#6 A5:2 | C#6:1.5 A5:.5 F#5 A5 | B5:4 | D6 B5:.5 D6:.5 G6 F#6 | E6:1.5 C#6:.5 A5:2 | G5 B5 E6 D6 | C#6:2 E6:2'],
    c: ['Bm G D A Bm G Em A', 'F#5:3 D5 | B5:4 | A5:2 F#5:2 | E5:4 | D6:3 B5 | G5:2 B5:2 | E5:2 G5:2 | A5:4']
  },
  '17_The_Silent_Film': {
    style: 'stride', themeBars: 8, chords: 'C C Am Am Dm G C G',
    b: ['F F C C G G C C7', 'C6:.5 A5:.5 F5 A5:.5 C6:.5 F6 | E6:.5 D6:.5 C6 A5:2 | G5:.5 C6:.5 E6 D6:.5 C6:.5 G5 | E5:.5 G5:.5 C6 G5:2 | B5:.5 D6:.5 F6 D6:.5 B5:.5 G5 | A5:.5 B5:.5 D6 B5:2 | C6:.5 E6:.5 G6 E6:.5 C6:.5 G5 | A#5:2 G5:2'],
    c: ['Am E Am E Dm Am D7 G', 'A5:2 C6:2 | B5:2 G#5:2 | C6:2 E6:2 | D6:2 B5:2 | F5:2 A5:2 | E5:4 | F#5:2 C6:2 | B5:4']
  },
  '18_The_Alien_Mothership': {
    style: 'mothership', themeBars: 16, form: 'theme b c voices b2 finale', chords: 'Dm Dm A# A# Gm Gm A A Dm Dm A# A# Gm Gm A A',
    b: ['A# A# F F Gm Gm A A', 'D5:3 F5 | A#5:4 | A5:3 F5 | C5:4 | D5:2 G5:2 | A#5:2 D6:2 | C#6:3 A5 | E5:4'],
    c: ['Dm Dm D# D# Gm Gm A A', 'F5:4 | D5:4 | G5:3 A#5 | D#5:4 | D5:2 A#4:2 | G4:4 | A4:2 C#5:2 | E5:4']
  },
  '19_The_Rainbow_Of_Webs': {
    style: 'chords', themeBars: 12, chords: 'G C Em D G C Am D D D G D',
    b: ['Em C G D Em C Am D', 'E6 B5 G5 B5 | C6:.5 D6:.5 E6 G6:2 | D6 B5 G5:2 | F#5 A5 D6:2 | G6 E6 B5 E6 | E6:.5 D6:.5 C6 G5:2 | A5 C6 E6 C6 | D6:2 F#5:2'],
    c: ['C G Am Em C G A D', 'E5:3 G5 | B5:4 | C6:2 A5:2 | G5:4 | E6:3 D6 | B5:2 G5:2 | A5:2 C#6:2 | D6:4']
  },
  '20_The_World_That_Falls_Up': {
    style: 'climb', themeBars: 8, form: 'theme b voices c b2 finale', chords: 'E F# G# A B C# D# E',
    b: ['C#m D#m E F# G#m A B B', 'G#5:2 C#6:2 | A#5:2 D#6:2 | B5:2 E6:2 | C#6:2 F#6:2 | D#6:3 B5 | C#6:3 A5 | D#6:2 F#6:2 | B5:4'],
    c: ['A B G#m C#m A B E B', 'E5:4 | F#5:4 | B5:2 G#5:2 | E5:4 | C#6:3 A5 | B5:2 F#5:2 | G#5:4 | B5:4']
  },
  '21_The_Giants_Kitchen': {
    style: 'tiptoe', themeBars: 8, chords: 'F Gm F C A# C F C',
    b: ['Dm A Dm Gm A# F G7 C', 'D5:.5 -:.5 F5:.5 -:.5 A5:.5 F5:.5 D5 | C#5:.5 -:.5 E5:.5 -:.5 A5:.5 E5:.5 C#5 | F5:.5 A5:.5 D6 A5:.5 F5:.5 D5 | G5:.5 A#5:.5 D6 A#5:2 | A#5:.5 -:.5 D6:.5 -:.5 F6:.5 D6:.5 A#5 | C6:.5 A5:.5 F5 A5 C6 | B5:.5 D6:.5 F6 D6:.5 B5:.5 G5 | E5 G5 C6:2'],
    c: ['A# F Gm Dm A# F G C', 'D5:2 F5:2 | A5:4 | G5:2 A#5:2 | A5:4 | F5:2 D5:2 | C5:2 F5:2 | B4:2 D5:2 | C5:4']
  },
  '22_The_Octopus_Rock_Concert': {
    style: 'power', themeBars: 16, form: 'theme b c voices b2 finale', chords: 'Em Em Em C Em Em Em C Em Em Em C Em Em Em C',
    b: ['C D Em Em C D G B', 'E5:1.5 G5:.5 C6 G5 | F#5:1.5 A5:.5 D6:2 | B5:.5 D6:.5 E6 D6 B5 | G5 B5 E5:2 | G5:.5 C6:.5 E6 D6 C6 | A5:.5 D6:.5 F#6 E6 D6 | D6 B5 G5 B5 | D#6:2 F#6:2'],
    c: ['Em Em C C Am Am B B', 'E5:3 G5 | B5:4 | G5:2 E5:2 | C5:4 | E5:2 A5:2 | C6:4 | B5:2 F#5:2 | D#5:4']
  }
};
const DEFAULT_FORM = 'theme b voices c ornaments b2 finale';

// ==========================================
// Notes and chords
// ==========================================
const PITCHES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const CHORD_TYPES = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], '7b5': [0, 4, 6, 10] };

function midiNote(name) {
  const [, pitch, octave] = /^([A-G]#?)(\d)$/.exec(name) || [];
  if (!pitch) throw new Error(`Bad note ${name}`);
  return PITCHES.indexOf(pitch) + 12 * (Number(octave) + 1);
}

function parseChord(name) {
  const [, root, type] = /^([A-G]#?)(.*)$/.exec(name);
  if (!CHORD_TYPES[type]) throw new Error(`Bad chord ${name}`);
  return { root: PITCHES.indexOf(root), steps: CHORD_TYPES[type], name };
}

const chordList = text => text.trim().split(/\s+/).map(parseChord);
const isChordTone = (chord, note) => chord.steps.some(step => (chord.root + step) % 12 === note % 12);

/** The chord's root as a note in the octave that starts at `low`. */
const rootFrom = (chord, low) => low + ((chord.root - low) % 12 + 12) % 12;

/** The nearest chord tone at least `gap` away from a note, down (-1) or up (1). */
function chordToneFrom(chord, note, direction, gap) {
  let tone = note + direction * gap;
  while (!isChordTone(chord, tone)) tone += direction;
  return tone;
}

/** @returns {Array<{time, duration, note}>} with every bar checked to be full */
function melody(text) {
  const notes = [];
  text.split('|').forEach((bar, index) => {
    let time = 0;
    bar.trim().split(/\s+/).forEach(token => {
      const [name, beats = '1'] = token.split(':');
      const duration = Number(beats);
      if (name !== '-') notes.push({ time: index * BAR + time, duration, note: midiNote(name) });
      time += duration;
    });
    if (Math.abs(time - BAR) > 1e-6) throw new Error(`Bar ${index + 1} has ${time} beats: ${bar}`);
  });
  return notes;
}

// ==========================================
// The themes
// ==========================================
function readTheme(key) {
  const bytes = fs.readFileSync(path.join(THEMES_DIR, `${key}.mid`));
  const microsPerBeat = bytes.readUIntBE(bytes.indexOf(Buffer.from([0xff, 0x51, 3])) + 3, 3);
  const beat = microsPerBeat / 1e6;
  const channels = {};
  Midi.parse(bytes).notes.forEach(note => {
    const channel = channels[note.channel] = channels[note.channel]
      || { program: note.program, volume: Math.round(note.volume * 127), notes: [] };
    channel.notes.push({
      time: Math.round((note.time / beat) * 48) / 48, duration: note.duration / beat,
      note: note.note, velocity: Math.round(note.velocity * 127)
    });
  });
  return { microsPerBeat, channels };
}

/** The notes of a stretch of bars, counted from its start. */
function barsOf(notes, from, count) {
  return notes.filter(n => n.time >= from * BAR - 0.01 && n.time < (from + count) * BAR - 0.01)
    .map(n => ({ ...n, time: n.time - from * BAR }));
}

// ==========================================
// Arranging
// ==========================================
class Arranger {
  constructor(key, song) {
    this.key = key;
    this.song = song;
    this.theme = readTheme(key);
    this.style = song.style || 'arpeggio';
    this.themeBars = song.themeBars || 8;
    this.position = 0; // bars written so far
    this.parts = new Map();

    const { channels } = this.theme;
    // Which of the theme's channels is the tune: some have it on another one than the first
    this.leadChannel = { mothership: 3, climb: 1, power: 2 }[this.style] ?? 0;
    this.lead = channels[this.leadChannel];
    this.drumBar = barsOf(channels[DRUMS].notes, 1, 1);
    this.leadVelocity = this.lead.notes[0].velocity;
    this.themeChords = chordList(song.chords);
    while (this.themeChords.length < this.themeBars) this.themeChords.push(...this.themeChords);

    Object.entries(channels).forEach(([channel, { program, volume }]) => this.addPart(Number(channel), program, volume));
    // The second instrument is of another family than the tune's, so the player's voices tell them apart
    const family = Math.floor(this.lead.program / 8);
    this.secondChannel = this.style === 'mothership' ? 5 : SECOND;
    this.addPart(this.secondChannel, family === 1 ? 73 : family === 0 ? 71 : 11, family === 1 || family === 0 ? 92 : 100);
    this.addPart(PAD, 89, 62);
  }

  addPart(channel, program, volume) {
    this.parts.set(channel, { channel, program, volume, notes: [] });
  }

  /** Write notes at the current section. */
  write(channel, notes, { velocity = null, scale = 1, held = 0.92 } = {}) {
    const start = this.position * BAR;
    notes.forEach((n, index) => {
      // A little louder on the beat, and never two notes quite alike
      const accent = n.time % BAR === 0 ? 5 : n.time % 1 === 0 ? 1 : -4;
      const loudness = (n.velocity || velocity || 80) * scale + (n.velocity ? 0 : accent) + ((index * 7) % 5) - 2;
      this.parts.get(channel).notes.push({
        time: start + n.time, duration: n.duration * (n.velocity ? 1 : held), note: n.note,
        velocity: Math.max(1, Math.min(124, Math.round(loudness)))
      });
    });
  }

  // ---- The tunes ----
  themeTune() {
    const bars = barsOf(this.lead.notes, 0, this.themeBars);
    if (!this.song.answer) return bars;
    return [...bars.filter(n => n.time < 4 * BAR), ...melody(this.song.answer).map(n => ({ ...n, time: n.time + 4 * BAR }))]
      .map(({ time, duration, note }) => ({ time, duration, note }));
  }

  /** A second voice under a tune: chord tones below its longer notes. */
  voiceUnder(tune, chords) {
    return tune.filter(n => n.duration >= 0.7).map(n => ({
      time: n.time, duration: n.duration, note: chordToneFrom(chords[Math.floor(n.time / BAR)], n.note, -1, 3)
    }));
  }

  /** The tune with its long notes broken up into turns through the chord. */
  ornamented(tune, chords) {
    const result = [];
    tune.forEach((n, index) => {
      const chord = chords[Math.floor(n.time / BAR)];
      const next = tune[index + 1];
      const direction = next && next.note < n.note ? -1 : 1;
      const step = chordToneFrom(chord, n.note, direction, 2);
      const add = (offset, duration, note) => result.push({ time: n.time + offset, duration, note });
      if (n.duration >= 1.7) {
        add(0, 0.5, n.note);
        add(0.5, 0.5, chordToneFrom(chord, n.note, 1, 2));
        add(1, 0.5, n.note);
        add(1.5, n.duration - 1.5, chordToneFrom(chord, n.note, -1, 2));
      } else if (n.duration >= 0.85 && index % 3 !== 2) {
        add(0, 0.5, n.note);
        add(0.5, n.duration - 0.5, step);
      } else add(0, n.duration, n.note);
    });
    return result;
  }

  // ---- What plays under them, in the theme's own style ----
  /** @param {'up'|'broken'|'wave'|'sparse'} shape the order the arpeggio goes through the chord */
  accompany(chords, { shape = 'up', scale = 1 } = {}) {
    const { channels } = this.theme;
    const sparse = shape === 'sparse';
    chords.forEach((chord, bar) => {
      const at = notes => notes.map(n => ({ ...n, time: n.time + bar * BAR }));
      const tones = [...chord.steps, chord.steps.length === 3 ? 12 : null].filter(step => step !== null);
      if (this.style === 'arpeggio') {
        const comp = barsOf(channels[COMP].notes, 0, 1);
        const low = Math.min(...channels[COMP].notes.map(n => n.note));
        const root = rootFrom(chord, low);
        const order = { up: [0, 1, 2, 3], broken: [0, 2, 1, 3], wave: [0, 1, 2, 3, 2, 1, 2, 1], sparse: [0, 1, 2, 3] }[shape];
        const notes = sparse && comp.length > 4
          ? [0, 1, 2, 3].map(i => ({ time: i, duration: 0.9, note: root + tones[i], velocity: comp[0].velocity }))
          : comp.map((n, i) => ({ ...n, note: root + tones[order[i % order.length]] }));
        this.write(COMP, at(notes), { scale });
        this.bassBar(chord, at, sparse, scale);
      } else if (this.style === 'stride') {
        const root = rootFrom(chord, 43);
        const upper = chord.steps.slice(0, 3).map(step => rootFrom({ root: chord.root + step }, 64));
        const notes = sparse
          ? [{ time: 0, duration: 3.6, note: root }, ...upper.map(note => ({ time: 2, duration: 1.8, note }))]
          : [{ time: 0, duration: 0.9, note: root }, ...upper.map(note => ({ time: 1, duration: 0.8, note })),
            { time: 2, duration: 0.9, note: root + 7 }, ...upper.map(note => ({ time: 3, duration: 0.8, note }))];
        this.write(COMP, at(notes), { velocity: 78, scale });
      } else if (this.style === 'mothership') {
        const pad = chord.steps.map(step => ({ time: 0, duration: 3.8, note: rootFrom(chord, 43) + step }));
        this.write(LEAD, at(pad), { velocity: 55, scale });
        const root = rootFrom(chord, 67);
        const walk = { up: [0, 3, 7, 12, 7, 3, 7, 3], broken: [0, 7, 3, 12, 7, 12, 3, 7], wave: [12, 7, 3, 0, 3, 7, 3, 0], sparse: [0, 7] }[shape];
        const third = chord.steps[1];
        this.write(COMP, at(walk.map((step, i) => ({ time: sparse ? i * 2 : i * 0.5, duration: sparse ? 1.8 : 0.4, note: root + (step === 3 ? third : step) }))), { velocity: 66, scale });
        this.bassBar(chord, at, sparse, scale);
      } else if (this.style === 'chords') {
        this.write(COMP, at(chord.steps.map(step => ({ time: 0, duration: 3.7, note: rootFrom(chord, 50) + step }))), { velocity: 50, scale });
        this.bassBar(chord, at, sparse, scale);
      } else if (this.style === 'climb') {
        const root = rootFrom(chord, 52);
        const ladder = [0, 1, 2].map(octave => chord.steps.map(step => step + 12 * octave)).flat();
        const steps = shape === 'broken' ? [0, 2, 1, 3, 2, 4, 3, 5] : [0, 1, 2, 3, 4, 5, 6, 7];
        const notes = sparse ? [0, 2, 4, 6].map((step, i) => ({ time: i, duration: 0.9, note: root + ladder[step] }))
          : steps.map((step, i) => ({ time: i * 0.5, duration: 0.45, note: root + ladder[step] }));
        this.write(LEAD, at(notes), { velocity: 60, scale });
        this.write(BASS, at([{ time: 0, duration: 3.6, note: rootFrom(chord, 40) }]), { velocity: 90, scale });
      } else if (this.style === 'tiptoe') {
        const root = rootFrom(chord, 41);
        this.write(COMP, at([{ time: 0, duration: sparse ? 3.4 : 1.4, note: root },
          ...(sparse ? [] : [{ time: 2, duration: 1.4, note: root + (bar % 2 ? 7 : chord.steps[1]) }])]), { velocity: 100, scale });
      } else if (this.style === 'power') {
        const root = rootFrom(chord, 47);
        const hits = sparse ? [[0, 3.8]] : bar % 2 ? [[0, 0.5], [0.5, 0.5], [1.5, 0.5], [2, 0.9], [3, 0.9]] : [[0, 0.9], [1, 0.5], [1.5, 0.9], [2.5, 0.5], [3, 0.9]];
        this.write(LEAD, at(hits.flatMap(([time, duration]) => [0, 7, 12].map(step => ({ time, duration, note: root + step })))), { velocity: sparse ? 70 : 104, scale });
        const bass = sparse ? [[0, 3.8]] : [0, 1, 2, 3, 4, 5, 6, 7].map(i => [i * 0.5, 0.45]);
        this.write(COMP, at(bass.map(([time, duration], i) => ({ time, duration, note: root - 12 + (i === 6 ? 7 : 0) }))), { velocity: 108, scale });
      }
    });
  }

  /** The theme's own bass line, moved to a chord. */
  bassBar(chord, at, sparse, scale) {
    const { notes } = this.theme.channels[BASS];
    const line = barsOf(notes, 0, 1);
    const root = rootFrom(chord, Math.min(...notes.map(n => n.note)));
    const fifth = chord.steps[2];
    const played = sparse ? [{ time: 0, duration: 3.7, note: root, velocity: line[0].velocity }]
      : line.map(n => {
        const step = n.note - line[0].note;
        return { ...n, note: root + (step === 6 || step === 7 ? fifth : step) };
      });
    this.write(BASS, at(played), { scale });
  }

  pad(chords, scale = 1) {
    if (this.style === 'mothership') return;
    chords.forEach((chord, bar) => {
      const notes = chord.steps.slice(0, 3).map(step => ({ time: bar * BAR, duration: 3.9, note: rootFrom({ root: chord.root + step }, 55) }));
      this.write(PAD, notes, { velocity: 62, scale });
    });
  }

  /** @param {'theme'|'driving'|'light'|'none'|'building'} feel */
  drums(bars, feel = 'theme', { fill = true } = {}) {
    const base = this.drumBar;
    const isKick = n => n.note === 36;
    const isLoud = n => n.note === 36 || (n.note >= 37 && n.note <= 40);
    const isGentle = base.length <= 6;
    for (let bar = 0; bar < bars; bar++) {
      let notes = base;
      const isLast = bar === bars - 1;
      if (feel === 'none') notes = [];
      if (feel === 'light') notes = base.filter(n => !isLoud(n));
      if (feel === 'building') notes = bar < bars / 2 ? [] : base.filter(n => !isLoud(n) || (isKick(n) && n.time === 0));
      if (feel === 'driving') {
        // An open hat lifts every other bar, and the kick pushes into the next one
        const extra = isGentle ? [{ time: 3.5, note: 42, scale: 0.7 }]
          : [{ time: bar % 2 ? 3.5 : 1.5, note: 46, scale: 0.8 }, ...(bar % 2 ? [{ time: 3.5, note: 36, scale: 0.75 }] : [])];
        notes = [...base.filter(n => !extra.some(e => e.time === n.time && e.note === n.note)),
          ...extra.map(e => ({ time: e.time, duration: 0.2, note: e.note, velocity: Math.round(base[0].velocity * e.scale) }))];
      }
      if (fill && isLast) {
        const roll = isGentle ? [[3, 45], [3.5, 43]] : [[2.5, 38], [3, 48], [3.25, 48], [3.5, 45], [3.75, 43]];
        notes = [...notes.filter(n => n.time < roll[0][0]),
          ...roll.map(([time, note], i) => ({ time, duration: 0.2, note, velocity: Math.round(base[0].velocity * (0.6 + i * 0.07)) }))];
      }
      this.write(DRUMS, notes.map(n => ({ ...n, time: n.time + bar * BAR })));
    }
  }

  crash() {
    if (this.drumBar.length > 6) this.write(DRUMS, [{ time: 0, duration: 0.5, note: 49, velocity: 74 }]);
  }

  /** The theme's own accompaniment, just as it was written. */
  themeBacking({ skipDrums = false } = {}) {
    Object.entries(this.theme.channels).forEach(([channel, { notes }]) => {
      if (Number(channel) === this.leadChannel || (Number(channel) === DRUMS)) return;
      this.write(Number(channel), barsOf(notes, 0, this.themeBars));
    });
    if (!skipDrums) this.drums(this.themeBars);
  }

  // ---- The sections ----
  play(section) {
    const { leadChannel, secondChannel, leadVelocity: velocity, themeChords } = this;
    const tune = this.themeTune();
    const chordsOf = part => chordList(part[0]);
    let bars = 8;
    switch (section) {
      case 'theme':
        bars = this.themeBars;
        this.write(leadChannel, tune, { velocity });
        this.themeBacking();
        break;
      case 'voices':
        bars = this.themeBars;
        this.crash();
        this.write(leadChannel, tune, { velocity });
        this.write(secondChannel, this.voiceUnder(tune, themeChords), { velocity: 62 });
        this.themeBacking({ skipDrums: true });
        this.drums(bars, 'driving');
        break;
      case 'ornaments':
        bars = this.themeBars;
        this.write(leadChannel, this.ornamented(tune, themeChords), { velocity: velocity - 4 });
        this.accompany(themeChords.slice(0, bars), { shape: 'wave' });
        this.drums(bars);
        break;
      case 'finale':
        bars = this.themeBars;
        this.crash();
        this.write(leadChannel, tune, { velocity: velocity + 4 });
        this.write(secondChannel, this.voiceUnder(tune, themeChords), { velocity: 68 });
        this.pad(themeChords.slice(0, bars), 0.8);
        this.accompany(themeChords.slice(0, bars), { shape: 'broken' });
        this.drums(bars, 'driving');
        break;
      case 'b':
        this.crash();
        this.write(leadChannel, melody(this.song.b[1]), { velocity });
        this.accompany(chordsOf(this.song.b), { shape: 'broken' });
        this.pad(chordsOf(this.song.b), 0.7);
        this.drums(bars, 'driving');
        break;
      case 'c':
        this.write(secondChannel, melody(this.song.c[1]), { velocity: 82, held: 0.97 });
        this.accompany(chordsOf(this.song.c), { shape: 'sparse', scale: 0.85 });
        this.pad(chordsOf(this.song.c));
        this.drums(bars, 'building');
        break;
      case 'b2': {
        // The other instrument has it first, then the tune's own joins in for the second half
        const second = melody(this.song.b[1]);
        this.write(secondChannel, second, { velocity: 88 });
        this.write(leadChannel, second.filter(n => n.time >= 4 * BAR), { velocity: velocity - 6 });
        this.accompany(chordsOf(this.song.b), { shape: 'up' });
        this.pad(chordsOf(this.song.b), 0.6);
        this.drums(4, 'light', { fill: false });
        this.position += 4;
        this.drums(4, 'driving');
        this.position -= 4;
        break;
      }
      default: throw new Error(`Unknown section ${section}`);
    }
    this.position += bars;
  }

  arrange() {
    (this.song.form || DEFAULT_FORM).split(' ').forEach(section => this.play(section));
    return this;
  }

  // ==========================================
  // MIDI file writing
  // ==========================================
  toBytes() {
    const end = this.position * BAR * TICKS_PER_BEAT;
    const tempo = [(this.theme.microsPerBeat >> 16) & 255, (this.theme.microsPerBeat >> 8) & 255, this.theme.microsPerBeat & 255];
    // The first track ends right on the last bar line, so the piece repeats without a gap
    const tracks = [trackChunk([
      { tick: 0, order: 0, bytes: [0xff, 0x58, 4, 4, 2, 24, 8] },
      { tick: 0, order: 1, bytes: [0xff, 0x51, 3, ...tempo] }
    ], end)];
    this.parts.forEach(({ channel, program, volume, notes }) => {
      if (!notes.length) return;
      const events = [
        { tick: 0, order: 0, bytes: [0xc0 | channel, program] },
        { tick: 0, order: 1, bytes: [0xb0 | channel, 7, volume] }
      ];
      notes.forEach(({ time, duration, note, velocity }) => {
        const on = Math.round(time * TICKS_PER_BEAT);
        const off = Math.min(end, Math.max(on + 1, Math.round((time + duration) * TICKS_PER_BEAT)));
        events.push({ tick: on, order: 3, bytes: [0x90 | channel, note, velocity] });
        events.push({ tick: off, order: 2, bytes: [0x80 | channel, note, 0] });
      });
      tracks.push(trackChunk(events, null));
    });
    return Buffer.from([...chunk('MThd', [0, 1, 0, tracks.length, (TICKS_PER_BEAT >> 8) & 255, TICKS_PER_BEAT & 255]), ...tracks.flat()]);
  }
}

function variableLength(value) {
  const bytes = [value & 0x7f];
  while ((value >>= 7)) bytes.unshift((value & 0x7f) | 0x80);
  return bytes;
}

function chunk(type, data) {
  const { length } = data;
  return [...Buffer.from(type, 'ascii'), (length >>> 24) & 255, (length >>> 16) & 255, (length >>> 8) & 255, length & 255, ...data];
}

function trackChunk(events, endTick) {
  events.sort((a, b) => a.tick - b.tick || a.order - b.order);
  const data = [];
  let lastTick = 0;
  events.forEach(event => {
    data.push(...variableLength(event.tick - lastTick), ...event.bytes);
    lastTick = event.tick;
  });
  data.push(...variableLength(endTick === null ? 0 : endTick - lastTick), 0xff, 0x2f, 0);
  return chunk('MTrk', data);
}

Object.entries(SONGS).forEach(([key, song]) => {
  const arranger = new Arranger(key, song).arrange();
  fs.writeFileSync(path.join(OUTPUT_DIR, `${key}.mid`), arranger.toBytes());
  const seconds = (arranger.position * BAR * arranger.theme.microsPerBeat) / 1e6;
  console.log(`${key}: ${arranger.position} bars, ${Math.round(seconds)} s`);
  // A tune that sits badly on its chords shows here: its share of long notes that are in the chord
  ['b', 'c'].forEach(part => {
    const chords = chordList(song[part][0]);
    const long = melody(song[part][1]).filter(n => n.duration >= 1);
    const inChord = long.filter(n => isChordTone(chords[Math.floor(n.time / BAR)], n.note)).length / long.length;
    if (chords.length !== 8 || inChord < 0.75) console.log(`  CHECK ${part}: ${chords.length} chords, ${Math.round(inChord * 100)}% in the chord`);
  });
});

/**
 * Every world's own bounce pad, so none of them is left with the plain red trampoline: a vine mat in
 * the forest, a war drum in the dungeon, a leaf in the canopy, a jellyfish in Atlantis...
 * (The fae garden, the rainbow, the kitchen and the concert paint theirs in futureSprites.js and
 * strangeSprites.js; the candy kingdom has the marshmallow.)
 *
 * Same conventions as worldSprites.js: 1 canvas pixel = 1 game pixel, any width (about 19 to 60
 * pixels), the top row is what the boy lands on, and each painter returns { canvas, surfaceRow }.
 * Merged into Forest.WorldSprites.bouncePads, which the level scenery looks in first.
 */
(function (Forest) {
  const { createPixelCanvas } = Forest.PixelCanvas;
  const WorldArt = Forest.WorldSprites;

  // ==========================================
  // Helpers
  // ==========================================
  /** Repeatable pseudo-noise in [0, 1) for a pixel. */
  function noise(x, y) {
    const value = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
    return value - Math.floor(value);
  }

  /** A pad `height` rows tall; colorAt(x, y, w, h) may return null for a see-through pixel. */
  function paintPad(widthPixels, height, colorAt) {
    const { canvas, ctx } = createPixelCanvas(widthPixels, height);
    for (let x = 0; x < widthPixels; x++) {
      for (let y = 0; y < height; y++) {
        const color = colorAt(x, y, widthPixels, height);
        if (!color) continue;
        ctx.fillStyle = color;
        ctx.fillRect(x, y, 1, 1);
      }
    }
    return { canvas, surfaceRow: 0 };
  }

  /** Legs two pixels wide near both ends (and in the middle of a wide pad); 0 or 1 across the leg, else -1. */
  function legColumn(x, w) {
    const legs = [2, w - 4];
    if (w > 30) legs.push(Math.floor(w / 2) - 1);
    const leg = legs.find(left => x === left || x === left + 1);
    return leg === undefined ? -1 : x - leg;
  }

  /** 0 to 1 across the pad. */
  const across = (x, w) => x / Math.max(1, w - 1);
  /** How many pixels in from the nearer end. */
  const fromEdge = (x, w) => Math.min(x, w - 1 - x);
  /** The top of a domed pad: `rise` pixels lower at the ends than in the middle. */
  const domeTop = (x, w, rise) => Math.round((1 - Math.sin(across(x, w) * Math.PI)) * rise);
  /** Alternating light and dark rows, like a coiled spring. */
  const coil = (x, y, light, dark) => ((x + y) % 2 === 0 ? light : dark);

  // ==========================================
  // The pads
  // ==========================================
  const bouncePads = {
    /** A woven mat of leaves on a log frame, standing on mossy stumps. */
    forest: widthPixels => paintPad(widthPixels, 11, (x, y, w, h) => {
      const isEnd = x < 3 || x > w - 4;
      if (y <= 2) {
        if (isEnd) return y === 0 ? '#c8945a' : '#a0703c';
        if (y === 0) return noise(x, y) > 0.9 ? '#ffd84a' : '#8fdc5a';
        return (Math.floor(x / 2) + y) % 2 === 0 ? '#4fa83a' : '#3a8a2e';
      }
      if (y === 3) return x % 7 === 3 ? '#8a5a32' : '#6a4426';
      const leg = legColumn(x, w);
      if (leg < 0) return null;
      if (y === h - 1) return '#4f7a2a';
      if (y <= 6) return coil(x, y, '#5cc24a', '#2f6a24'); // springy vine coils
      return leg === 0 ? '#8a5a32' : '#6a4426';
    }),

    /** An old war drum: a leather skin on a wooden shell with iron bands and a laced rope. */
    dungeon: widthPixels => paintPad(widthPixels, 12, (x, y, w, h) => {
      const edge = fromEdge(x, w);
      if (y === 0) return edge < 1 ? null : '#ecd7a6';
      if (y <= 2) return '#c9a86a';
      if (y === 3 || y === h - 2) return x % 6 === 2 ? '#b4bcc8' : '#5e6573'; // iron bands and rivets
      if (y === h - 1) return edge < 2 ? null : '#2a2420';
      if (edge < 1) return null;
      // Rope laced in a zigzag around the shell
      const zig = (x % 8 < 4 ? x % 8 : 7 - x % 8) + 4;
      if (y === zig) return '#e8d8a8';
      return x % 6 === 0 ? '#5a3418' : '#7a4a26';
    }),

    /** A big springy leaf, its tips curling down, on a curly stem. */
    treetops: widthPixels => paintPad(widthPixels, 11, (x, y, w, h) => {
      const top = domeTop(x, w, 2);
      const mid = Math.floor(w / 2);
      if (y >= top && y <= top + 3) {
        if (y === top) return '#a8e878';
        if (y === top + 3) return '#2f7a2a';
        if (y === top + 1 && fromEdge(x, w) > 2) return '#d9f59a'; // the vein down the middle
        return x % 5 === 0 ? '#4fb043' : '#5cc24a';
      }
      if (y > top + 3 && (x === mid || x === mid - 1)) return '#6a4426';
      if (y === h - 3 && x > mid && x <= mid + 2) return '#6a4426'; // the curl
      if (y === h - 4 && x === mid + 2) return '#6a4426';
      return null;
    }),

    /** A camel-hide drum stretched between bleached bone posts. */
    desert: widthPixels => paintPad(widthPixels, 11, (x, y, w, h) => {
      const isEnd = x < 3 || x > w - 4;
      if (y <= 3 && isEnd) return y === 0 ? '#ffffff' : '#f6efe0';
      if (y === 0) return '#f6d89a';
      if (y <= 2) return noise(x, y) > 0.86 ? '#a86c38' : '#e2ae6a';
      if (y === 3) return x % 3 === 0 ? '#f6efe0' : '#8f5a2e'; // lashing
      const leg = legColumn(x, w);
      if (leg < 0) return null;
      if (y === h - 1) return '#cfc4a8';
      return leg === 0 ? '#f6efe0' : '#cfc4a8';
    }),

    /** A snowdrift heaped on an ice block, on icy springs. */
    ice: widthPixels => paintPad(widthPixels, 11, (x, y, w, h) => {
      const top = domeTop(x, w, 2);
      if (y < top) return null;
      if (y === top) return '#ffffff';
      if (y < 4) return noise(x, y) > 0.9 ? '#ffffff' : '#eef8ff';
      if (y === 4) return '#bfe3ff';
      if (y === 5) return fromEdge(x, w) < 1 ? '#4a7aa6' : '#9fd0f2';
      const leg = legColumn(x, w);
      if (leg < 0) return x % 7 === 3 && y === 6 ? '#cfeaff' : null; // little icicles
      if (y === h - 1) return '#4a7aa6';
      return coil(x, y, '#dff2ff', '#6fa8d8');
    }),

    /** A rubbery basalt cushion with lava glowing through its cracks, on red-hot springs. */
    volcano: widthPixels => paintPad(widthPixels, 11, (x, y, w, h) => {
      const edge = fromEdge(x, w);
      if (y <= 4) {
        if (edge < 2 && (y === 0 || y === 4)) return null;
        if (y === 0) return '#5a3028';
        if (y === 4) return '#0d0606';
        if (y === 2 + Math.round(Math.sin(x * 0.55))) return noise(x, y) > 0.8 ? '#ffd25e' : '#ff6a1f';
        return noise(x, y) < 0.3 ? '#1c100e' : '#2a1714';
      }
      const leg = legColumn(x, w);
      if (leg < 0) return null;
      if (y === h - 1) return '#1c100e';
      return coil(x, y, '#ff8a3a', '#7a2a10');
    }),

    /** A moon-rock pad dimpled with craters, on springs with little thruster lights. */
    moon: widthPixels => paintPad(widthPixels, 11, (x, y, w, h) => {
      const edge = fromEdge(x, w);
      if (y <= 4) {
        if (edge < 2 && (y === 0 || y === 4)) return null;
        if (y === 0) return '#e0e0ea';
        if (y === 4) return '#5a5a66';
        const fromCrater = Math.abs((x % 11) - 5);
        if (fromCrater <= 1 && y === 1) return '#6a6a78';
        if (fromCrater <= 1 && y === 2) return '#d0d0dc';
        return noise(x, y) < 0.2 ? '#a8a8b4' : '#b8b8c4';
      }
      const leg = legColumn(x, w);
      if (leg < 0) return null;
      if (y === h - 1) return '#4fc3ff';
      return coil(x, y, '#e0e4ea', '#8a909a');
    }),

    /** A slab of springy crystal, faceted, with crystal spikes underneath. */
    crystal: widthPixels => paintPad(widthPixels, 11, (x, y, w, h) => {
      if (y === 0) return fromEdge(x, w) < 1 ? null : '#e0fff6';
      if (y <= 3) return (x + y * 2) % 10 < 5 ? '#7fffd4' : '#4fd8c0';
      if (y === 4) return '#2a8f8a';
      // Points hanging below, shorter towards the ends
      const point = x % 6;
      const length = h - 5 - (fromEdge(x, w) < 3 ? 3 : 0);
      if (Math.abs(point - 2.5) < (length - (y - 5)) / 2.5) return point < 3 ? '#2fd8b8' : '#1a7a78';
      return null;
    }),

    /** A bouncy jellyfish dome, trailing its tentacles. */
    atlantis: widthPixels => paintPad(widthPixels, 12, (x, y, w, h) => {
      const top = domeTop(x, w, 3);
      if (y < top) return null;
      if (y === top) return '#e0f8ff';
      if (y < 5) return noise(x, y) > 0.86 ? '#ffffff' : '#7fd8ff';
      if (y === 5) return x % 4 === 0 ? null : '#3a8fd0'; // scalloped rim
      return x % 5 === 1 + (y % 2) ? '#9ae6ff' : null; // wavy tentacles
    }),

    /** A dark pad edged with glowing neon tubes, on thin glowing legs. */
    neon: widthPixels => paintPad(widthPixels, 11, (x, y, w, h) => {
      if (y <= 5) {
        if (y === 0) return '#ffd6f6';
        if (y === 1) return '#ff4fd8';
        if (y === 4) return '#4ff0ff';
        if (y === 5) return '#1a8fa0';
        return fromEdge(x, w) < 1 ? '#ff4fd8' : '#22143a';
      }
      const leg = legColumn(x, w);
      if (leg !== 0) return null;
      return y === h - 1 ? '#ffd6f6' : '#ff4fd8';
    }),

    /** A riveted brass plate on one big coiled spring. */
    clockwork: widthPixels => paintPad(widthPixels, 11, (x, y, w, h) => {
      if (y === 0) return '#ffe08a';
      if (y === 1) return x % 8 === 3 ? '#fff3c0' : '#d4a240';
      if (y === 2) return '#d4a240';
      if (y === 3) return '#8a6420';
      const half = Math.max(3, Math.floor(w / 4));
      const offset = Math.abs(x - (w - 1) / 2);
      if (offset > half) return null;
      if (y === h - 1) return '#6b4a2a';
      if (y % 2 === 0) return offset > half - 1 ? '#8a6420' : '#c8933a'; // the coils
      return offset > half - 1 ? '#c8933a' : null;
    }),

    /** A steel pad with hazard stripes, on pistons. */
    mechKeep: widthPixels => paintPad(widthPixels, 11, (x, y, w, h) => {
      if (y === 0) return '#d6dbe4';
      if (y === 1) return '#9aa3b2';
      if (y <= 3) return Math.floor((x + y) / 3) % 2 === 0 ? '#ffd23f' : '#2a2a2a';
      if (y === 4) return '#3a404c';
      const leg = legColumn(x, w);
      if (leg < 0) return null;
      if (y === h - 1) return '#2a2a2a';
      if (y === 5) return '#ff3b3b'; // warning light
      return y <= 7 ? '#c8ccd4' : '#5e6573';
    }),

    /** A pad of swirling void energy, floating over sparks. */
    rift: widthPixels => paintPad(widthPixels, 10, (x, y, w, h) => {
      const edge = fromEdge(x, w);
      if (y <= 4) {
        if (edge < 2 && (y === 0 || y === 4)) return null;
        if (y === 0) return '#e0b0ff';
        if (y === 4) return '#2a0a50';
        return ['#7a3ad0', '#4a1a8a', '#b06aff'][Math.floor((x + y * 2 + Math.sin(y) * 2) / 3) % 3];
      }
      return noise(x, y) > 0.9 ? '#b06aff' : null;
    }),

    /** A gravity pad: a steel disc with a blue glow ring and the glow shining down. */
    station: widthPixels => paintPad(widthPixels, 10, (x, y, w, h) => {
      const edge = fromEdge(x, w);
      if (y <= 4) {
        if (edge < 1 && (y === 0 || y === 4)) return null;
        if (y === 0) return '#bfefff';
        if (y === 1) return '#4fc3ff';
        if (y === 3 && x % 6 === 2) return '#4fc3ff';
        if (y === 4) return '#3a404c';
        return '#9aa3b2';
      }
      // The glow under it, fading out
      if (edge < 3 || (x + y) % 2 === 1) return null;
      return y < 7 ? '#4fc3ff' : (y < 9 && (x + y) % 4 === 0 ? '#2a7aa6' : null);
    }),

    /** An old circus trampoline in black and white: striped frame, dark mat. */
    noir: widthPixels => paintPad(widthPixels, 10, (x, y, w) => {
      const isEnd = x < 2 || x > w - 3;
      if (y === 0) return isEnd ? '#ffffff' : '#8a8a8a';
      if (y === 1) return isEnd ? '#c8c8c8' : '#3a3a3a';
      if (y === 2) return Math.floor(x / 3) % 2 === 0 ? '#ffffff' : '#111111';
      if (y === 3) return '#111111';
      const leg = legColumn(x, w);
      if (leg < 0) return null;
      if (y === 9) return '#111111';
      if (y <= 6) return coil(x, y, '#ffffff', '#3a3a3a');
      return '#8a8a8a';
    }),

    /** A quivering blob of alien goo, dripping. */
    mothership: widthPixels => paintPad(widthPixels, 10, (x, y, w, h) => {
      const top = domeTop(x, w, 2);
      if (y < top) return null;
      if (y === top) return '#c8ff8a';
      if (y < 5) return noise(x, y) > 0.9 ? '#e0ffc0' : '#7ae04a';
      if (y === 5) return '#3a8a20';
      return x % 5 === 2 && y < 6 + (x % 3) + 1 ? '#4fb030' : null; // drips
    }),

    /** A floating soap bubble with a rainbow sheen. */
    rising: widthPixels => paintPad(widthPixels, 10, (x, y, w, h) => {
      const top = domeTop(x, w, 3);
      const bottom = h - 1 - domeTop(x, w, 3);
      if (y < top || y > bottom) return null;
      if (y === top || y === bottom || fromEdge(x, w) < 1) return '#9ad0ff';
      if (y === top + 1 && across(x, w) > 0.2 && across(x, w) < 0.45) return '#ffffff'; // shine
      if (y === bottom - 1) return across(x, w) < 0.5 ? '#ffd6f6' : '#d6fff0'; // sheen
      return '#e8f4ff';
    }),

    /** The candy kingdom's marshmallow. */
    candy: WorldArt.createMarshmallowPad
  };

  // The worlds that already paint their own keep theirs
  WorldArt.bouncePads = { ...bouncePads, ...(WorldArt.bouncePads || {}) };
})(window.Forest);

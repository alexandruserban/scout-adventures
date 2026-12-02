/**
 * Every world's own bounce pad, so none of them is left with the plain red trampoline. Like the
 * candy kingdom's marshmallow, each is a solid, squishy block, not a trampoline on legs: a moss
 * cushion in the forest, a tufted leather cushion in the dungeon, a sea sponge in Atlantis...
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

  /** 0 to 1 across the pad. */
  const across = (x, w) => x / Math.max(1, w - 1);
  /** How many pixels in from the nearer end. */
  const fromEdge = (x, w) => Math.min(x, w - 1 - x);

  // ==========================================
  // The pads
  // ==========================================
  /**
   * A solid, squishy cushion `height` rows tall with rounded corners, like the candy kingdom's
   * marshmallow: no legs, no frame. colorAt(x, y, w, h) paints the inside.
   */
  function cushion(widthPixels, colorAt, height = 12) {
    return paintPad(widthPixels, height, (x, y, w, h) => {
      const edge = fromEdge(x, w);
      if (edge < 2 && (y < 2 || y > h - 3)) {
        // Rounded corners: just the outermost pixels cut away
        if (edge === 0 || y === 0 || y === h - 1) return null;
      }
      return colorAt(x, y, w, h);
    });
  }

  const bouncePads = {
    /** A springy cushion of thick green moss, with a few tiny flowers. */
    forest: widthPixels => cushion(widthPixels, (x, y, w, h) => {
      if (y <= 1) return noise(x, y) > 0.9 ? '#ffd84a' : (noise(x + 7, y) > 0.5 ? '#a8e878' : '#8fdc5a');
      if (y >= h - 2) return '#2f6a24';
      if (noise(x, y) > 0.85) return '#2f6a24';
      return (Math.floor(x / 3) + Math.floor(y / 2)) % 3 === 0 ? '#4fa83a' : '#5cc24a';
    }),

    /** A fat leather cushion, tufted with brass buttons. */
    dungeon: widthPixels => cushion(widthPixels, (x, y, w, h) => {
      if (y <= 1) return '#c08a54';
      if (y >= h - 2) return '#4a2a14';
      const isButton = y === 5 && x % 8 === 4;
      if (isButton) return '#ffd25e';
      // The creases running out from each button
      if ((y === 4 || y === 6) && x % 8 === 4) return '#5a3418';
      if (y === 5 && (x % 8 === 3 || x % 8 === 5)) return '#5a3418';
      return y < 5 ? '#a0703c' : '#8a5a32';
    }),

    /** A springy heap of fresh leaves. */
    treetops: widthPixels => cushion(widthPixels, (x, y, w, h) => {
      if (y <= 1) return noise(x, y) > 0.5 ? '#c8f08a' : '#a8e878';
      if (y >= h - 2) return '#2f7a2a';
      const leaf = noise(Math.floor(x / 3), Math.floor(y / 2));
      return leaf > 0.66 ? '#4fb043' : (leaf > 0.33 ? '#6fd060' : '#8fdc5a');
    }),

    /** A plump prickly-pear cactus pad, with a pink flower or two. */
    desert: widthPixels => cushion(widthPixels, (x, y, w, h) => {
      if (y === 1 && x % 13 === 6) return '#ff7ab0';
      if (y <= 1) return '#9ad870';
      if (y >= h - 2) return '#3a6a2a';
      if ((x + y * 3) % 7 === 0 && y > 2 && y < h - 3) return '#f6efe0'; // spines
      return y < 5 ? '#6cb04a' : '#5a9a3e';
    }),

    /** A soft, packed snow cushion. */
    ice: widthPixels => cushion(widthPixels, (x, y, w, h) => {
      if (y <= 1) return '#ffffff';
      if (y >= h - 2) return '#9fc8e8';
      if (noise(x, y) > 0.9) return '#ffffff';
      return y < 6 ? '#eef8ff' : '#d6ecfb';
    }),

    /** A rubbery blob of cooled magma, still glowing inside. */
    volcano: widthPixels => cushion(widthPixels, (x, y, w, h) => {
      if (y <= 1) return '#6a3a30';
      if (y >= h - 2) return '#1c100e';
      if (y === 5 + Math.round(Math.sin(x * 0.45) * 2)) return noise(x, y) > 0.7 ? '#ffd25e' : '#ff6a1f';
      return noise(x, y) < 0.3 ? '#3a1d18' : '#4a2620';
    }),

    /** A spongy, porous moon-rock cushion. */
    moon: widthPixels => cushion(widthPixels, (x, y, w, h) => {
      if (y <= 1) return '#e6e6ee';
      if (y >= h - 2) return '#6a6a78';
      const hole = noise(Math.floor(x / 2), Math.floor(y / 2)) > 0.78;
      return hole ? '#8a8a98' : '#c4c4d0';
    }),

    /** A wobbly block of glowing crystal jelly. */
    crystal: widthPixels => cushion(widthPixels, (x, y, w, h) => {
      if (y <= 1) return '#e0fff6';
      if (y >= h - 2) return '#2a8f8a';
      return (x + y * 2) % 12 < 6 ? '#7fffd4' : '#4fd8c0';
    }),

    /** A big yellow sea sponge. */
    atlantis: widthPixels => cushion(widthPixels, (x, y, w, h) => {
      if (y <= 1) return '#fff08a';
      if (y >= h - 2) return '#b08a20';
      const hole = noise(Math.floor(x / 2), Math.floor(y / 2)) > 0.75;
      return hole ? '#c89a28' : '#f0c840';
    }),

    /** A glowing pink gel cube with a cyan rim. */
    neon: widthPixels => cushion(widthPixels, (x, y, w, h) => {
      if (y <= 1) return '#ffd6f6';
      if (y >= h - 2) return '#4ff0ff';
      if (fromEdge(x, w) < 2) return '#4ff0ff';
      return y < 6 ? '#ff7ae0' : '#ff4fd8';
    }),

    /** A red rubber bumper bound with brass bands. */
    clockwork: widthPixels => cushion(widthPixels, (x, y, w, h) => {
      if (y <= 1) return '#ff8a7a';
      if (y >= h - 2) return '#7a1c18';
      if (x % 12 < 2) return y === 5 ? '#fff3c0' : '#d4a240'; // brass bands with a rivet
      return y < 6 ? '#e0443a' : '#c0302a';
    }),

    /** A thick black rubber bumper with hazard stripes. */
    mechKeep: widthPixels => cushion(widthPixels, (x, y, w, h) => {
      if (y <= 1) return '#5e6573';
      if (y >= h - 2) return '#1a1a1a';
      if (y >= 4 && y <= 7) return Math.floor((x + y) / 3) % 2 === 0 ? '#ffd23f' : '#2a2a2a';
      return '#3a3a40';
    }),

    /** A block of swirling void jelly. */
    rift: widthPixels => cushion(widthPixels, (x, y, w, h) => {
      if (y <= 1) return '#e0b0ff';
      if (y >= h - 2) return '#2a0a50';
      return ['#7a3ad0', '#4a1a8a', '#b06aff'][Math.floor((x + y * 2 + Math.sin(y) * 2) / 4) % 3];
    }),

    /** A blue gel cushion in a steel trim. */
    station: widthPixels => cushion(widthPixels, (x, y, w, h) => {
      if (y <= 1) return '#bfefff';
      if (y >= h - 2) return '#3a404c';
      if (fromEdge(x, w) < 2) return '#9aa3b2';
      return y < 6 ? '#6fd4ff' : '#4fc3ff';
    }),

    /** An old striped mattress, in black and white. */
    noir: widthPixels => cushion(widthPixels, (x, y, w, h) => {
      if (y <= 1) return '#ffffff';
      if (y >= h - 2) return '#3a3a3a';
      return Math.floor(x / 3) % 2 === 0 ? '#e0e0e0' : '#8a8a8a';
    }),

    /** A quivering block of alien goo. */
    mothership: widthPixels => cushion(widthPixels, (x, y, w, h) => {
      if (y <= 1) return '#c8ff8a';
      if (y >= h - 2) return '#3a8a20';
      return noise(x, y) > 0.9 ? '#e0ffc0' : (y < 6 ? '#8ae85a' : '#7ae04a');
    }),

    /** A soft, floating balloon cushion with a rainbow sheen. */
    rising: widthPixels => cushion(widthPixels, (x, y, w, h) => {
      if (y <= 1) return '#ffffff';
      if (y >= h - 2) return '#9ad0ff';
      if (y === 3 && across(x, w) > 0.15 && across(x, w) < 0.35) return '#ffffff'; // shine
      return across(x, w) < 0.5 ? '#f0e6ff' : '#e0f6ff';
    }),

    /** The candy kingdom's marshmallow. */
    candy: WorldArt.createMarshmallowPad
  };

  // The worlds that already paint their own keep theirs
  WorldArt.bouncePads = { ...bouncePads, ...(WorldArt.bouncePads || {}) };
})(window.Forest);

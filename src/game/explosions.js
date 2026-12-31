/**
 * How a beaten monster blows up. There are several ways, each with its own physics for the pieces, its
 * own flashes and smoke, and its own recordings (Forest.ExplosionClips): blown apart, thrown up like a
 * fountain, splattered, gone in a puff, crumbled, popped, up in flames or spun away. Monsters with a
 * body that calls for it only use the ways that suit it; the others use any. Never the same way
 * twice in a row, and bosses have a big one of their own.
 */
(function (Forest) {
  const { randomBetween } = Forest.MathUtils;
  const Sfx = Forest.SoundEffects;

  const spin = amount => (Math.random() - 0.5) * amount;
  const FLAME_COLORS = ['#ff8a2a', '#ffd25e', '#e0401f'];
  const DUST_COLORS = ['#b8a58c', '#8d7a64'];

  /** A cloud of soft discs drifting up. */
  function smoke({ effects, x, y, width }, colors, { count = 6, opacity = 0.5, rise = [0.4, 1.1], size = 1.3 } = {}) {
    for (let i = 0; i < count; i++) {
      effects.spawnDisc({
        color: colors[i % colors.length],
        x: x + spin(width), y: y + spin(width * 0.7),
        fromScale: 0.3, toScale: randomBetween(0.7, 1.1) * size * Math.max(0.8, width),
        lifetime: randomBetween(0.6, 1.1), z: 0.4, riseSpeed: randomBetween(...rise), opacity
      });
    }
  }

  function flash({ effects, x, y, width }, color = '#fff4c2', size = 2.2) {
    effects.spawnDisc({ color, x, y, fromScale: 0.6, toScale: width * size, lifetime: 0.12, z: 0.62 });
  }

  function rings({ effects, x, y, width, colors }, size = 1) {
    effects.spawnRing({ color: colors.accent, x, y, fromScale: 0.4, toScale: width * 3.4 * size, lifetime: 0.32, z: 0.61 });
    effects.spawnRing({ color: colors.main, x, y, fromScale: 0.3, toScale: width * 2.4 * size, lifetime: 0.5, z: 0.6 });
  }

  /**
   * sound: which recordings. shake: [strength, seconds]. motion(piece, away): how a piece flies (see
   * EffectsSystem.shatter); away: 1 or -1, the way the last blow sent it. show(blast): flashes and smoke.
   */
  const STYLES = {
    /** Blown apart in every direction, a bit more the way he was hit. */
    burst: {
      sound: 'boom', shake: [0.14, 0.28],
      motion: ({ dirX, dirY }, away) => {
        const power = randomBetween(3.5, 9);
        return { velocityX: dirX * power + away * 1.8, velocityY: dirY * power * 0.6 + randomBetween(3, 7), spinSpeed: spin(20), remainingLife: randomBetween(1.1, 2) };
      },
      show: blast => { flash(blast); rings(blast); }
    },
    /** Straight up, and raining down again. */
    fountain: {
      sound: 'boom', shake: [0.12, 0.26],
      motion: ({ across }) => ({ velocityX: across * randomBetween(0.8, 2.6), velocityY: randomBetween(8, 14.5), spinSpeed: spin(26), remainingLife: randomBetween(1.6, 2.4), bounce: 0.25 }),
      show: blast => {
        flash(blast, '#fff4c2', 1.6);
        smoke(blast, DUST_COLORS, { count: 5, rise: [1.5, 3] });
      }
    },
    /** Wet: low and to the sides, and it sticks where it lands. */
    splat: {
      sound: 'splat', shake: [0.07, 0.18],
      motion: ({ dirX }, away) => ({ velocityX: (dirX + away * 0.45) * randomBetween(1.5, 7), velocityY: randomBetween(0.5, 5.5), gravity: 25, remainingLife: randomBetween(1.5, 2.6), isSticky: true }),
      show: blast => {
        blast.effects.spawnDisc({ color: blast.colors.main, x: blast.x, y: blast.y, fromScale: 0.5, toScale: blast.width * 1.9, lifetime: 0.2, z: 0.5, opacity: 0.8 });
        blast.particles.burst(blast.x, blast.y, 14, blast.colors.main, 2.6, 0.6);
      }
    },
    /** Hardly any weight: a cloud of dust, its flakes floating down. */
    puff: {
      sound: 'puff', shake: [0.03, 0.12],
      motion: ({ dirX, dirY }) => {
        const power = randomBetween(2, 6);
        return { velocityX: dirX * power, velocityY: dirY * power + 1.5, gravity: 2.4, drag: 3, sway: randomBetween(0.4, 1.1), spinSpeed: spin(6), bounce: 0, remainingLife: randomBetween(1.4, 2.5) };
      },
      show: blast => smoke(blast, [blast.colors.main, '#ffffff', blast.colors.accent], { count: 9, opacity: 0.55, size: 1.7 })
    },
    /** Stands a moment longer, then falls to bits from the bottom up. */
    crumble: {
      sound: 'crumble', shake: [0.08, 0.3], chunk: 3,
      motion: ({ across, up }) => ({ velocityX: across * randomBetween(0.3, 1.8), velocityY: randomBetween(-1, 0.8), spinSpeed: spin(9), bounce: 0.22, holdSeconds: (up + 1) * 0.11 + Math.random() * 0.05, remainingLife: randomBetween(1.3, 2.2) }),
      show: blast => smoke({ ...blast, y: blast.y - blast.width * 0.35 }, DUST_COLORS, { count: 7, rise: [0.1, 0.5], size: 1.2 })
    },
    /** Like a balloon: small bouncy pieces everywhere. */
    pop: {
      sound: 'pop', shake: [0.06, 0.14],
      motion: ({ dirX, dirY }) => {
        const power = randomBetween(6, 11);
        return { velocityX: dirX * power, velocityY: dirY * power * 0.8 + 2.5, gravity: 17, spinSpeed: spin(30), bounce: 0.78, remainingLife: randomBetween(1.5, 2.6) };
      },
      show: blast => {
        flash(blast, '#ffffff', 1.5);
        blast.effects.spawnRing({ color: blast.colors.accent, x: blast.x, y: blast.y, fromScale: 0.5, toScale: blast.width * 2.8, lifetime: 0.2, z: 0.61 });
      }
    },
    /** Up in flames: the pieces rise like embers. */
    flame: {
      sound: 'flame', shake: [0.09, 0.3],
      motion: ({ dirX }) => ({ velocityX: dirX * randomBetween(0.5, 3), velocityY: randomBetween(1.5, 5), gravity: -2.2, drag: 1.4, sway: randomBetween(0.6, 1.6), spinSpeed: spin(12), remainingLife: randomBetween(0.6, 1.5) }),
      show: blast => {
        flash(blast, '#ffd25e', 2);
        smoke(blast, FLAME_COLORS, { count: 8, opacity: 0.75, rise: [1.4, 3], size: 1 });
        FLAME_COLORS.forEach(color => blast.particles.burst(blast.x, blast.y, 7, color, 2, 0.7));
      }
    },
    /** Spun away in a whirl. */
    swirl: {
      sound: 'puff', shake: [0.05, 0.2],
      motion: ({ dirX, dirY }, away) => {
        const power = randomBetween(5, 9);
        return { velocityX: (dirY * 0.9 * away + dirX * 0.4) * power, velocityY: (-dirX * 0.9 * away + dirY * 0.4) * power + 3, gravity: 9, drag: 0.8, spinSpeed: -away * randomBetween(14, 28), remainingLife: randomBetween(1.1, 1.9) };
      },
      show: blast => {
        rings(blast, 0.8);
        smoke(blast, ['#ffffff', blast.colors.accent], { count: 5, opacity: 0.4 });
      }
    },
    /** A boss: everything at once, far and high. */
    boss: {
      sound: 'bossBoom', shake: [0.26, 0.7],
      motion: ({ dirX, dirY }, away) => {
        const power = randomBetween(4, 13);
        return { velocityX: dirX * power + away * 1.5, velocityY: dirY * power * 0.6 + randomBetween(4, 12), spinSpeed: spin(22), bounce: randomBetween(0.2, 0.55), remainingLife: randomBetween(1.6, 3.2) };
      },
      show: blast => {
        flash(blast, '#fff4c2', 2.8);
        rings(blast, 1.4);
        smoke(blast, [...DUST_COLORS, '#ff8a2a'], { count: 12, rise: [0.6, 2], size: 1.4 });
      }
    }
  };

  const ANY = Object.keys(STYLES).filter(name => name !== 'boss');
  const SOFT = ['splat', 'pop', 'fountain'];
  const HARD = ['crumble', 'burst', 'fountain'];
  const LIGHT = ['puff', 'swirl', 'pop'];
  const FIERY = ['flame', 'burst', 'swirl'];
  /** What suits a monster's body (see SkyCreature.kind); one that isn't here may go any way. */
  const STYLES_BY_KIND = {
    jelly: SOFT, gummy: SOFT, jetsquid: SOFT, crawler: SOFT, octorocker: SOFT, piebandit: SOFT,
    golem: HARD, shardback: HARD, bonerattler: HARD,
    puffwing: LIGHT, pixie: LIGHT, blinkwisp: LIGHT, gloomwing: LIGHT, puffer: ['pop', 'puff'],
    emberimp: FIERY, drakeling: FIERY, pepper: FIERY,
    mushroom: ['puff', 'splat', 'pop']
  };

  /** A monster this wide sounds as recorded; bigger ones lower, smaller ones higher. */
  const USUAL_WIDTH = 1.2;
  let lastStyle = null;

  function pickStyle(kind, isBoss) {
    if (isBoss) return 'boss';
    const choices = (STYLES_BY_KIND[kind] || ANY).filter(name => name !== lastStyle);
    lastStyle = choices[Math.floor(Math.random() * choices.length)];
    return lastStyle;
  }

  Forest.Explosions = {
    /**
     * Blow a monster up where it is: pieces, flash, smoke, sound and shake.
     * @param {object} blast
     * @param {object} blast.effects the EffectsSystem
     * @param {object} blast.particles
     * @param {object} blast.cameraController
     * @param {string} [blast.kind] which monster (see STYLES_BY_KIND)
     * @param {HTMLCanvasElement} [blast.canvas] its picture,
     * @param {string[]} [blast.rows] ...or its ASCII art
     * @param {number} blast.unitsPerPixel
     * @param {number} blast.x its centre
     * @param {number} blast.y
     * @param {number} blast.width
     * @param {{main:string, accent:string}} blast.colors
     * @param {number} [blast.away] the way the last blow sent it (1 right, -1 left)
     * @param {boolean} [blast.isBoss]
     * @param {string} [blast.style] a certain way, instead of one that suits it
     * @returns {string} the way it went
     */
    explode(blast) {
      const { effects, particles, cameraController, kind, canvas, rows, unitsPerPixel, x, y, width, colors, isBoss = false } = blast;
      const away = blast.away || (Math.random() < 0.5 ? -1 : 1);
      const name = blast.style || pickStyle(kind, isBoss);
      const style = STYLES[name];
      const options = { motion: piece => style.motion(piece, away), chunk: style.chunk };
      if (canvas) effects.shatterCanvas(canvas, x, y, unitsPerPixel, options);
      else effects.shatterSprite(rows, x, y, unitsPerPixel, options);
      style.show(blast);
      particles.burst(x, y, 10, colors.main, 2.0, 0.7);
      particles.burst(x, y, 7, colors.accent, 1.8, 0.6);
      Sfx.monsterExplosion(style.sound, isBoss ? 1 : Math.max(0.8, Math.min(1.2, Math.sqrt(USUAL_WIDTH / width))));
      cameraController.shake(...style.shake);
      return name;
    },
    STYLE_NAMES: Object.freeze(Object.keys(STYLES))
  };
})(window.Forest);

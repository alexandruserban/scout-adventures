/**
 * Retro 8-bit sound effects, generated procedurally, and the recorded ones of the sword, Scott's
 * jumps and exploding monsters (Forest.SwordClips, Forest.JumpClips, Forest.ExplosionClips; should they not be ready, the 8-bit version is heard).
 */
(function (Forest) {
  const synth = Forest.Synth;

  /**
   * The recordings by kind. Sword: swing, hit (flesh: a monster), ground (earth), wood (anything hard).
   * Scott: jump, doubleJump.
   */
  const recordings = Object.fromEntries(Object.entries({ ...Forest.SwordClips, ...Forest.JumpClips })
    .map(([kind, files]) => [kind, { takes: files.map(file => synth.loadClip(file)), last: -1 }]));
  /** A monster blowing up: boom, splat, puff, crumble, pop, flame, bossBoom. */
  Object.entries(Forest.ExplosionClips).forEach(([kind, files]) => {
    recordings[kind] = { takes: files.map(file => synth.loadClip(file, { evenOut: true })), last: -1 };
  });
  /** Each one is a touch higher or lower than recorded. */
  const PITCH_SPREAD = 0.06;
  const EXPLOSION_PITCH_SPREAD = 0.12;
  const EXPLOSION_VOLUMES = { boom: 1, splat: 0.8, puff: 0.8, crumble: 0.85, pop: 0.75, flame: 0.75, bossBoom: 1.2 };

  /** Play one of the recordings of this kind, never the same twice in a row. @returns {boolean} false: none ready */
  function playRecording(kind, volume, pitch = 1, spread = PITCH_SPREAD) {
    const clips = recordings[kind];
    if (!clips) return false;
    const { takes, last } = clips;
    let index = Math.floor(Math.random() * takes.length);
    if (index === last) index = (index + 1) % takes.length;
    clips.last = index;
    return synth.playClip(takes[index], { volume, rate: pitch * (1 + (Math.random() * 2 - 1) * spread) });
  }

  Forest.SoundEffects = {
    /** A creature leaping (Scott has his own: scottJump). */
    jump() {
      synth.playTone({ wave: 'square', frequency: 140, endFrequency: 420, duration: 0.12, volume: 0.12 });
    },

    /** Scott pushing off the ground: he is light, so soft air and a faint scuff. */
    scottJump() {
      if (!playRecording('jump', 0.18)) this.jump();
    },

    /** Scott's somersault in the air: a bright rising puff (8-bit: a two-step chirp). */
    doubleJump() {
      if (playRecording('doubleJump', 0.21)) return;
      synth.playTone({ wave: 'square', frequency: 260, endFrequency: 540, duration: 0.08, volume: 0.12 });
      synth.playTone({ wave: 'square', frequency: 540, endFrequency: 840, duration: 0.1, volume: 0.12, delay: 0.06 });
    },

    /** Heavy two-handed sword swoosh: plain air, no ring of steel. */
    swordSwing() {
      if (playRecording('swing', 0.4)) return;
      synth.playNoise({
        duration: 0.14, filterType: 'bandpass', filterFrequency: 1800, endFilterFrequency: 250,
        resonance: 0.8, volume: 0.24, endVolume: 0.01
      });
    },

    /** The blade coming down on the ground after a swing. */
    swordGround() {
      if (!playRecording('ground', 0.33)) this.slamImpact();
    },

    /** The blade on something hard (armour, a shield, a lever, a machine, a crate): a wooden thunk, never metal. */
    swordWood(volume = 0.5) {
      if (playRecording('wood', volume)) return;
      synth.playTone({ wave: 'triangle', frequency: 260, endFrequency: 120, duration: 0.09, volume: 0.3 });
    },

    /** Something heavy slamming into the ground: low thump plus dirt crunch. */
    slamImpact() {
      synth.playTone({
        wave: 'sine', frequency: 140, endFrequency: 40, sweepDuration: 0.18,
        duration: 0.2, volume: 0.45, endVolume: 0.001
      });
      synth.playNoise({ duration: 0.12, filterType: 'lowpass', filterFrequency: 1400, endFilterFrequency: 200, volume: 0.3 });
    },

    /** The sword's blow, with the mushroom's own high squeak. */
    mushroomHit() {
      if (!playRecording('hit', 0.6)) synth.playTone({ wave: 'triangle', frequency: 260, endFrequency: 70, duration: 0.15, volume: 0.25 });
      synth.playTone({ wave: 'sawtooth', frequency: 550, endFrequency: 280, duration: 0.1, volume: 0.08 });
    },

    /**
     * A monster blowing up.
     * @param {string} kind which recordings (see Forest.ExplosionClips)
     * @param {number} [pitch] lower for a big monster, higher for a small one
     */
    monsterExplosion(kind, pitch = 1) {
      if (!playRecording(kind, EXPLOSION_VOLUMES[kind], pitch, EXPLOSION_PITCH_SPREAD)) this.mushroomExplosion();
    },

    /** Rumbling noise burst with an 8-bit "boom" drop. */
    mushroomExplosion() {
      synth.playNoise({
        duration: 0.6, filterType: 'lowpass', filterFrequency: 3200, endFilterFrequency: 120,
        sweepDuration: 0.55, volume: 0.5
      });
      synth.playTone({ wave: 'square', frequency: 180, endFrequency: 30, duration: 0.35, volume: 0.18, endVolume: 0.001 });
    },

    /** Quick rising C-major arpeggio. */
    mushroomDefeated() {
      const arpeggio = [261.6, 329.6, 392.0, 523.2]; // C4 E4 G4 C5
      arpeggio.forEach((frequency, index) => {
        synth.playTone({ wave: 'sine', frequency, duration: 0.15, volume: 0.12, delay: index * 0.05 });
      });
    },

    playerHurt() {
      synth.playTone({ wave: 'sawtooth', frequency: 210, endFrequency: 90, duration: 0.22, volume: 0.25 });
    },

    /** Gentle chime when a heart is restored. */
    heal() {
      [523.2, 659.3, 784.0].forEach((frequency, index) => {
        synth.playTone({ wave: 'triangle', frequency, duration: 0.18, volume: 0.1, delay: index * 0.07 });
      });
    },

    /** Coin-like double blip for bonus points. */
    bonusPoints() {
      synth.playTone({ wave: 'square', frequency: 988, duration: 0.06, volume: 0.08 });
      synth.playTone({ wave: 'square', frequency: 1319, duration: 0.14, volume: 0.08, delay: 0.06 });
    },

    /** Curious little rising jingle for a new scrapbook entry. */
    newSpecies() {
      [392.0, 523.2, 659.3, 1046.5].forEach((frequency, index) => {
        synth.playTone({ wave: 'square', frequency, duration: 0.1, volume: 0.07, delay: index * 0.08 });
      });
    },

    // ==========================================
    // Waves
    // ==========================================

    /** Ominous minor fanfare announcing a new wave. */
    waveStart() {
      const notes = [220.0, 261.6, 329.6, 311.1]; // A3 C4 E4 Eb4
      notes.forEach((frequency, index) => {
        synth.playTone({ wave: 'square', frequency, duration: 0.2, volume: 0.07, delay: index * 0.13 });
      });
      synth.playTone({ wave: 'triangle', frequency: 110, duration: 0.7, volume: 0.15, delay: 0.39 });
    },

    /** Bright victory arpeggio when a wave is wiped out. */
    waveCleared() {
      const notes = [392.0, 523.2, 659.3, 784.0, 1046.5]; // G4 C5 E5 G5 C6
      notes.forEach((frequency, index) => {
        synth.playTone({ wave: 'square', frequency, duration: 0.14, volume: 0.07, delay: index * 0.07 });
      });
    },

    // ==========================================
    // Levels
    // ==========================================

    /** Bright two-note ping for a coin. */
    coin() {
      synth.playTone({ wave: 'square', frequency: 1319, duration: 0.05, volume: 0.06 });
      synth.playTone({ wave: 'square', frequency: 1760, duration: 0.12, volume: 0.06, delay: 0.05 });
    },

    /** Springy boing off a marshmallow pad. */
    bounce() {
      synth.playTone({ wave: 'sine', frequency: 180, endFrequency: 720, duration: 0.22, volume: 0.18 });
      synth.playTone({ wave: 'square', frequency: 360, endFrequency: 900, duration: 0.12, volume: 0.05, delay: 0.03 });
    },

    /** Long falling whistle into a pit. */
    pitFall() {
      synth.playTone({ wave: 'square', frequency: 880, endFrequency: 110, duration: 0.5, volume: 0.09, endVolume: 0.001 });
    },

    /** Triumphant fanfare when a level's boss is beaten. */
    levelCleared() {
      const notes = [523.2, 523.2, 523.2, 659.3, 784.0, 659.3, 784.0, 1046.5]; // C C C E G E G C
      const delays = [0, 0.1, 0.2, 0.3, 0.45, 0.6, 0.7, 0.85];
      notes.forEach((frequency, index) => {
        synth.playTone({ wave: 'square', frequency, duration: index === notes.length - 1 ? 0.5 : 0.12, volume: 0.07, delay: delays[index] });
      });
      synth.playTone({ wave: 'triangle', frequency: 130.8, duration: 1.2, volume: 0.15, delay: 0.85 });
    },

    // ==========================================
    // Sky creatures
    // ==========================================

    /** Falling whistle as something drops out of the sky. */
    skyWhistle() {
      synth.playTone({ wave: 'sine', frequency: 1500, endFrequency: 420, duration: 0.9, volume: 0.035, endVolume: 0.001 });
    },

    /** Generic heavy landing thump. */
    creatureLand() {
      synth.playTone({ wave: 'sine', frequency: 120, endFrequency: 45, duration: 0.16, volume: 0.3, endVolume: 0.001 });
      synth.playNoise({ duration: 0.08, filterType: 'lowpass', filterFrequency: 900, volume: 0.12 });
    },

    /** The sword lands on a monster. */
    creatureHit() {
      if (playRecording('hit', 0.6)) return;
      synth.playTone({ wave: 'square', frequency: 330, endFrequency: 110, duration: 0.1, volume: 0.13 });
      synth.playNoise({ duration: 0.06, filterType: 'highpass', filterFrequency: 2500, volume: 0.1 });
    },

    /** The acorn shell cracks open. */
    acornCrack() {
      synth.playNoise({ duration: 0.05, filterType: 'highpass', filterFrequency: 3000, volume: 0.16 });
      synth.playTone({ wave: 'square', frequency: 700, endFrequency: 1100, duration: 0.07, volume: 0.06, delay: 0.04 });
    },

    /** Beetle scraping its legs before a charge. */
    beetleGrowl() {
      synth.playTone({ wave: 'sawtooth', frequency: 70, endFrequency: 110, duration: 0.5, volume: 0.12, endVolume: 0.02 });
    },

    beetleCharge() {
      synth.playNoise({ duration: 0.35, filterType: 'bandpass', filterFrequency: 400, endFilterFrequency: 1600, resonance: 3, volume: 0.2 });
    },

    /** Moth unfurls its wings. */
    wingFlutter() {
      synth.playNoise({ duration: 0.18, filterType: 'bandpass', filterFrequency: 2200, resonance: 6, volume: 0.08 });
    },

    /** Moth's shriek as it dives. */
    swoopScreech() {
      synth.playTone({ wave: 'square', frequency: 900, endFrequency: 1700, duration: 0.18, volume: 0.06 });
      synth.playTone({ wave: 'square', frequency: 1700, endFrequency: 700, duration: 0.25, volume: 0.05, delay: 0.16 });
    },

    jellyBoing() {
      synth.playTone({ wave: 'sine', frequency: 180, endFrequency: 520, duration: 0.2, volume: 0.15 });
    },

    /** Lightning crackling along the grass. */
    jellyZap() {
      synth.playNoise({ duration: 0.25, filterType: 'highpass', filterFrequency: 1800, volume: 0.18 });
      synth.playTone({ wave: 'sawtooth', frequency: 1200, endFrequency: 80, duration: 0.25, volume: 0.08 });
    },

    /** Meteor-like impact of the golem. */
    golemLand() {
      synth.playNoise({ duration: 0.9, filterType: 'lowpass', filterFrequency: 2400, endFilterFrequency: 60, volume: 0.55 });
      synth.playTone({ wave: 'sine', frequency: 90, endFrequency: 28, duration: 0.7, volume: 0.5, endVolume: 0.001 });
    },

    golemStep() {
      synth.playTone({ wave: 'sine', frequency: 70, endFrequency: 35, duration: 0.12, volume: 0.22, endVolume: 0.001 });
    },

    golemRoar() {
      synth.playTone({ wave: 'sawtooth', frequency: 95, endFrequency: 55, duration: 0.8, volume: 0.16, endVolume: 0.005 });
      synth.playNoise({ duration: 0.6, filterType: 'bandpass', filterFrequency: 300, resonance: 2, volume: 0.15 });
    },

    fireballLaunch() {
      synth.playNoise({ duration: 0.3, filterType: 'bandpass', filterFrequency: 600, endFilterFrequency: 2400, resonance: 2, volume: 0.18 });
    },

    fireballImpact() {
      synth.playNoise({ duration: 0.25, filterType: 'lowpass', filterFrequency: 1600, endFilterFrequency: 150, volume: 0.22 });
    },

    /** Cyber monsters: a rising whine while a laser charges... */
    laserCharge() {
      synth.playTone({ wave: 'sawtooth', frequency: 300, endFrequency: 1400, duration: 0.6, volume: 0.07, endVolume: 0.03 });
    },

    /** ...and the beam itself. */
    laserFire() {
      synth.playTone({ wave: 'square', frequency: 1800, endFrequency: 220, duration: 0.28, volume: 0.13, endVolume: 0.01 });
      synth.playNoise({ duration: 0.2, filterType: 'highpass', filterFrequency: 2500, volume: 0.1 });
    },

    rocketLaunch() {
      synth.playNoise({ duration: 0.22, filterType: 'bandpass', filterFrequency: 1800, endFilterFrequency: 500, resonance: 3, volume: 0.16 });
      synth.playTone({ wave: 'square', frequency: 520, endFrequency: 880, duration: 0.08, volume: 0.06 });
    },

    /** A sword bouncing off an energy shield. */
    shieldBlock() {
      this.swordWood();
    },

    shieldUp() {
      synth.playTone({ wave: 'sine', frequency: 440, endFrequency: 1320, duration: 0.25, volume: 0.09 });
    },

    /** Spikes snapping up out of the ground. */
    spikesUp() {
      synth.playTone({ wave: 'square', frequency: 900, endFrequency: 1500, duration: 0.06, volume: 0.05 });
      synth.playNoise({ duration: 0.05, filterType: 'highpass', filterFrequency: 3500, volume: 0.05 });
    },

    /** A spore puffball bursting in a cloud. */
    trapPuff() {
      synth.playNoise({ duration: 0.35, filterType: 'bandpass', filterFrequency: 700, endFilterFrequency: 1800, resonance: 2, volume: 0.12 });
      synth.playTone({ wave: 'sine', frequency: 520, endFrequency: 260, duration: 0.3, volume: 0.06 });
    },

    /** Thrown back through a rift. */
    trapWhoosh() {
      synth.playNoise({ duration: 0.4, filterType: 'bandpass', filterFrequency: 400, endFilterFrequency: 3000, resonance: 4, volume: 0.13 });
      synth.playTone({ wave: 'triangle', frequency: 200, endFrequency: 900, duration: 0.35, volume: 0.07 });
    },

    /** Skidding on a banana peel. */
    trapSlip() {
      synth.playTone({ wave: 'square', frequency: 900, endFrequency: 300, duration: 0.25, volume: 0.07 });
      synth.playTone({ wave: 'sine', frequency: 1200, endFrequency: 1800, duration: 0.15, volume: 0.05 });
    },

    /** Air or steam hissing out (airlock vents, hot burners). */
    trapHiss() {
      synth.playNoise({ duration: 0.4, filterType: 'highpass', filterFrequency: 3000, volume: 0.07 });
    },

    /** A speaker's bass thump. */
    trapThump() {
      synth.playTone({ wave: 'sine', frequency: 110, endFrequency: 40, duration: 0.2, volume: 0.16, endVolume: 0.005 });
    },

    /** A crumbling ledge giving way. */
    crumble() {
      synth.playNoise({ duration: 0.3, filterType: 'lowpass', filterFrequency: 900, endFilterFrequency: 200, volume: 0.12 });
      synth.playTone({ wave: 'triangle', frequency: 160, endFrequency: 60, duration: 0.2, volume: 0.08, endVolume: 0.005 });
    },

    /** A lever thrown: a metal clack. */
    leverFlip() {
      synth.playTone({ wave: 'square', frequency: 520, endFrequency: 260, duration: 0.05, volume: 0.1 });
      synth.playNoise({ duration: 0.06, filterType: 'highpass', filterFrequency: 2500, volume: 0.12 });
    },

    /** A floor button pushed down (`isDown`) or springing back up. */
    buttonClick(isDown = true) {
      synth.playTone({ wave: 'square', frequency: isDown ? 300 : 420, endFrequency: isDown ? 180 : 620, duration: 0.06, volume: 0.1 });
    },

    /** A gate's bars grinding up (opening) or down. */
    gateMove(isOpening = true) {
      synth.playNoise({ duration: 0.45, filterType: 'bandpass', filterFrequency: isOpening ? 500 : 700, endFilterFrequency: isOpening ? 900 : 300, resonance: 4, volume: 0.1 });
      synth.playTone({ wave: 'triangle', frequency: isOpening ? 110 : 140, endFrequency: isOpening ? 160 : 80, duration: 0.4, volume: 0.07, endVolume: 0.005 });
    },

    /** A gate opening for the first time: a little "solved!" jingle. */
    puzzleSolved() {
      [523, 659, 784, 1047].forEach((frequency, index) => {
        synth.playTone({ wave: 'square', frequency, duration: 0.1, volume: 0.08, delay: index * 0.08 });
      });
    },

    /** A crate scraping along the ground as it's pushed. */
    cratePush() {
      synth.playNoise({ duration: 0.12, filterType: 'lowpass', filterFrequency: 500, endFilterFrequency: 250, volume: 0.07 });
    },

    /** A crate smashed by the sword: a thunk, a crack and a clatter of splinters. */
    crateBreak() {
      this.swordWood(0.45);
      synth.playNoise({ duration: 0.25, filterType: 'bandpass', filterFrequency: 1800, endFilterFrequency: 400, resonance: 1.5, volume: 0.22 });
      synth.playTone({ wave: 'square', frequency: 220, endFrequency: 70, duration: 0.12, volume: 0.1, endVolume: 0.005 });
    },

    /** A crate landing after a drop. */
    crateLand() {
      synth.playTone({ wave: 'sine', frequency: 120, endFrequency: 50, duration: 0.15, volume: 0.25, endVolume: 0.001 });
      synth.playNoise({ duration: 0.08, filterType: 'lowpass', filterFrequency: 900, volume: 0.12 });
    },

    /** A switch's timer ticking down (`isLast`: the higher tock of its last second). */
    timerTick(isLast = false) {
      synth.playTone({ wave: 'square', frequency: isLast ? 1320 : 990, duration: 0.03, volume: 0.06 });
    },

    /** A dome picked on the map of the void: a soft little two-note blip (a menu sound: heard on the pause menu too). */
    mapSelect() {
      synth.playTone({ wave: 'triangle', frequency: 660, duration: 0.05, volume: 0.1, ui: true });
      synth.playTone({ wave: 'triangle', frequency: 990, duration: 0.07, volume: 0.08, delay: 0.045, ui: true });
    },

    /** A locked dome tapped on the map: a low, dull bump. */
    mapLocked() {
      synth.playTone({ wave: 'square', frequency: 160, endFrequency: 110, duration: 0.09, volume: 0.07, ui: true });
    }
  };
})(window.Forest);

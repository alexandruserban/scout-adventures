/**
 * Music and sound volumes: set with the main menu's two sliders (0 is off), kept between visits.
 * The B and M keys are quick mutes: the music or the sound to off, and back to where it was.
 */
(function (Forest) {
  const { Synth, Music } = Forest;

  /** Where the volumes are kept ('v2': everyone starts again from the defaults below). */
  const VOLUME_KEYS = { music: 'pixelScott.volume.v2.music', sound: 'pixelScott.volume.v2.sound' };
  /** Volumes until the player sets their own. */
  const DEFAULT_VOLUMES = { music: 0.5, sound: 0.8 };
  /** The level a quick mute (B / M) goes back to. */
  const unmutedLevel = { ...DEFAULT_VOLUMES };

  function savedVolume(kind) {
    try {
      const value = localStorage.getItem(VOLUME_KEYS[kind]);
      const number = value === null ? DEFAULT_VOLUMES[kind] : Number(value);
      return Number.isFinite(number) ? Math.max(0, Math.min(1, number)) : DEFAULT_VOLUMES[kind];
    } catch (error) {
      return DEFAULT_VOLUMES[kind];
    }
  }

  /** The music or the sound volume (0 to 1; 0 is off). */
  function volumeOf(kind) {
    return kind === 'music' ? Music.volume : Synth.volume;
  }

  /** Set the music or the sound volume (0 to 1; 0 is off), and remember it. */
  function setVolume(kind, volume) {
    if (kind === 'music') Music.setVolume(volume);
    else Synth.setVolume(volume);
    if (volumeOf(kind) > 0) unmutedLevel[kind] = volumeOf(kind);
    try {
      localStorage.setItem(VOLUME_KEYS[kind], String(volumeOf(kind)));
    } catch (error) {
      // Storage unavailable: the volume just isn't remembered
    }
  }

  /** Quick mute (B / M): off, or back to the level it had. */
  function toggle(kind) {
    setVolume(kind, volumeOf(kind) > 0 ? 0 : unmutedLevel[kind]);
    if (Forest.MainMenu && Forest.MainMenu.refresh) Forest.MainMenu.refresh();
  }

  Music.setVolume(savedVolume('music'));
  Synth.setVolume(savedVolume('sound'));
  ['music', 'sound'].forEach(kind => {
    if (volumeOf(kind) > 0) unmutedLevel[kind] = volumeOf(kind);
  });

  // The music starts with the title screen (see startMusic). The phone app allows that; a browser only
  // lets it sound after the player's first tap or key press, so that wakes it (or starts it).
  // (At volume 0 it plays silently, ready for the slider to bring it up)
  const UNLOCK_EVENTS = ['pointerdown', 'touchend', 'keydown'];
  function startMusicOnFirstInput() {
    UNLOCK_EVENTS.forEach(type => window.removeEventListener(type, startMusicOnFirstInput, true));
    Synth.resume();
    if (!Music.isPlaying) Music.start();
  }
  UNLOCK_EVENTS.forEach(type => window.addEventListener(type, startMusicOnFirstInput, true));

  Forest.AudioControls = {
    /** Play the music from now on (the game has loaded), or as soon as the browser allows it. */
    startMusic() {
      if (!Music.isPlaying) Music.start();
    },
    setVolume,
    volumeOf,
    toggleMusic: () => toggle('music'),
    toggleSound: () => toggle('sound')
  };
})(window.Forest);

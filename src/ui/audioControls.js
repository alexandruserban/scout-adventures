/** Music and sound toggles, shared by the toolbar buttons and the keyboard shortcuts (B and M). */
(function (Forest) {
  const { Synth, Music } = Forest;
  const musicButton = document.getElementById('btn-music');
  const soundButton = document.getElementById('btn-sound');

  function toggleMusic() {
    const isPlaying = Music.toggle();
    musicButton.textContent = isPlaying ? '🎵 MUSIC: ON' : '🎵 MUSIC: OFF';
  }

  function toggleSound() {
    const muted = !Synth.muted;
    Synth.muted = muted;
    Music.setMuted(muted);
    soundButton.textContent = muted ? '🔇 SOUND: OFF' : '🔊 SOUND: ON';
  }

  musicButton.addEventListener('click', toggleMusic);
  soundButton.addEventListener('click', toggleSound);

  // Music is on by default, but browsers only allow audio after the player's first tap or
  // key press, so it starts then. That first press runs before any click or shortcut handler,
  // so tapping the music button (or pressing B) first still turns the music off as expected.
  const UNLOCK_EVENTS = ['pointerdown', 'touchend', 'keydown'];
  function startMusicOnFirstInput() {
    UNLOCK_EVENTS.forEach(type => window.removeEventListener(type, startMusicOnFirstInput, true));
    if (!Music.isPlaying) {
      Synth.resume();
      Music.start();
    }
  }
  UNLOCK_EVENTS.forEach(type => window.addEventListener(type, startMusicOnFirstInput, true));

  // ==========================================
  // Volumes (kept between visits)
  // ==========================================
  const VOLUME_KEYS = { music: 'pixelScott.volume.music', sound: 'pixelScott.volume.sound' };
  /** Volumes until the player sets their own. */
  const DEFAULT_VOLUMES = { music: 0.5, sound: 0.8 };

  function savedVolume(kind) {
    try {
      const value = localStorage.getItem(VOLUME_KEYS[kind]);
      const number = value === null ? DEFAULT_VOLUMES[kind] : Number(value);
      return Number.isFinite(number) ? Math.max(0, Math.min(1, number)) : DEFAULT_VOLUMES[kind];
    } catch (error) {
      return DEFAULT_VOLUMES[kind];
    }
  }

  /** Set the music or the sound volume (0 to 1), and remember it. */
  function setVolume(kind, volume) {
    if (kind === 'music') Music.setVolume(volume);
    else Synth.setVolume(volume);
    try {
      localStorage.setItem(VOLUME_KEYS[kind], String(kind === 'music' ? Music.volume : Synth.volume));
    } catch (error) {
      // Storage unavailable: the volume just isn't remembered
    }
  }

  /** The music or the sound volume (0 to 1). */
  function volumeOf(kind) {
    return kind === 'music' ? Music.volume : Synth.volume;
  }

  Music.setVolume(savedVolume('music'));
  Synth.setVolume(savedVolume('sound'));

  Forest.AudioControls = { toggleMusic, toggleSound, setVolume, volumeOf };
})(window.Forest);

/** Toggles the retro CRT scanline overlay. The choice is kept between visits. */
(function () {
  const STORAGE_KEY = 'pixelScott.crt';
  const scanlines = document.getElementById('scanline-filter');
  const button = document.getElementById('btn-crt');

  function setOn(isOn) {
    scanlines.style.display = isOn ? 'block' : 'none';
    button.textContent = isOn ? '📺 CRT: ON' : '📺 CRT: OFF';
  }

  try {
    if (localStorage.getItem(STORAGE_KEY) === 'off') setOn(false);
  } catch (error) {
    // Storage unavailable: it starts on
  }

  button.addEventListener('click', () => {
    const isOn = scanlines.style.display === 'none';
    setOn(isOn);
    try {
      localStorage.setItem(STORAGE_KEY, isOn ? 'on' : 'off');
    } catch (error) {
      // Storage unavailable: the choice just isn't remembered
    }
  });
})();

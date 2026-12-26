// Loaded just before main.js by run.sh: a fake clock, handles on the game's parts, the start card
// clicked away, and results written into the page (Chrome dumps it when its time budget ends).
(function (F) {
  const t = (window.T = { frames: 0, log: [], shots: {} });
  ['Quests', 'Impediments', 'Player', 'HeroLook', 'Natives', 'Puzzles'].forEach(name => {
    const Base = F[name];
    F[name] = class extends Base { constructor(...a) { super(...a); t[name] = this; } };
  });
  let now = 0;
  const queue = [];
  performance.now = () => now;
  window.requestAnimationFrame = cb => { queue.push(cb); return queue.length; };
  window.cancelAnimationFrame = () => {};
  window.addEventListener('error', e => t.log.push(`ERR ${e.message} ${e.filename}:${e.lineno}`));

  const out = document.createElement('pre');
  out.id = 'res';
  out.style.display = 'none';
  const write = () => {
    if (!out.isConnected) document.body.appendChild(out);
    out.textContent = [...t.log, `frames=${t.frames}`, ...Object.entries(t.shots).map(([k, v]) => `SHOT ${k} ${v}`)].join('\n');
  };
  t.say = (...a) => { t.log.push(a.join(' ')); write(); };
  /** A picture of the game's canvas (call from a probe; saved as shot_<name>.png). */
  t.shot = name => {
    const canvas = t.Impediments && t.Impediments.c.canvas;
    if (canvas && !t.shots[name]) { t.shots[name] = canvas.toDataURL(); write(); }
  };

  function frame() {
    const card = document.getElementById('loading-screen');
    if (card && getComputedStyle(card).display !== 'none') {
      const go = document.getElementById('loading-continue');
      if (go) go.click();
      return;
    }
    if (!t.Player || F.Game.isPaused && !(t.Natives && t.Natives.isTalking)) return;
    t.frames++;
    if (window.probe) {
      try { window.probe(t, t.frames); } catch (e) { t.say('PROBE', e.stack); window.probe = null; }
    }
    if (t.frames % 30 === 0) write();
  }
  setInterval(() => {
    now += 33;
    queue.splice(0).forEach(cb => { try { cb(now); } catch (e) { t.log.push(`ERR ${e.stack}`); } });
    frame();
  }, 20);
})(window.Forest);

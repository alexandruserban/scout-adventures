/**
 * The map of the void, between levels: the worlds are glass domes standing on floating planes, seven
 * to a plane, three planes. Only the next dome can be chosen (the cleared ones are ticked, the ones
 * ahead locked). Tapping a dome selects it, and the button below plays it: the next one, or a
 * cleared one visited again (with `onVisit`).
 * The first plane is there from the start; the others appear at points in the story (REVEAL_AFTER),
 * rising out of the void.
 *
 *   Forest.WorldMap.show({ domes, cleared, onPick, onVisit });   // domes: [{ name, icon, skyColors }] in order
 */
(function (Forest) {
  /** Domes on each plane; the last plane takes any left over. */
  const DOMES_PER_PLANE = 7;
  const PLANE_COUNT = 3;
  /**
   * The story points that reveal each plane: how many domes must be cleared first. The first plane
   * is there from the start; change these to reveal the later ones at other points in the story.
   */
  const REVEAL_AFTER = [0, 7, 14];
  /** Each plane's rock: top, side and shadow. */
  const PLANE_COLORS = [
    { top: '#5d7a4a', side: '#3b4d30', shadow: '#22301c', rim: '#8fb06f' },
    { top: '#4a6a8a', side: '#2e4560', shadow: '#1a2a3d', rim: '#7fb0de' },
    { top: '#6e4a8a', side: '#462e60', shadow: '#2a1a3d', rim: '#b58fde' }
  ];
  const REVEAL_SECONDS = 1.8;
  const PICK_DELAY_MS = 450;
  /** How far from a dome's middle a tap still picks it, in dome radii. */
  const TAP_REACH = 1.5;
  const STAR_COUNT = 140;

  const screen = document.getElementById('world-map');
  const canvas = document.getElementById('map-canvas');
  const subtitleElement = document.getElementById('map-subtitle');
  const goButton = document.getElementById('map-go');
  const backButton = document.getElementById('map-back');
  const confirmDialog = document.getElementById('map-confirm');
  const confirmText = document.getElementById('map-confirm-text');
  const confirmOkButton = document.getElementById('map-confirm-ok');
  const confirmCancelButton = document.getElementById('map-confirm-cancel');
  const context = canvas.getContext('2d');

  /** What's on show: { domes, cleared, onPick, onVisit, selected, revealing, startedAt, picked, shake: {index, at} } */
  let view = null;
  let frameRequest = null;
  /** The selected dome's name and where it goes, found while drawing the domes. */
  let nameLabel = null;
  let layout = [];
  const stars = Array.from({ length: STAR_COUNT }, () => ({ x: Math.random(), y: Math.random(), size: Math.random() < 0.15 ? 2 : 1, phase: Math.random() * 6 }));

  const planeOf = index => Math.min(PLANE_COUNT - 1, Math.floor(index / DOMES_PER_PLANE));
  /** How many planes can be seen once `cleared` domes are done. */
  const planesShown = cleared => REVEAL_AFTER.filter(after => cleared >= after).length;
  /**
   * The planes on show now. While an interlude is waiting to be watched, the domes it tells him
   * about stay out of sight: a plane due at this point rises after it.
   */
  const planesOnShow = () => planesShown(pendingInterlude() >= 0 ? view.cleared - 1 : view.cleared);

  function isOpen() {
    return screen.style.display === 'flex';
  }

  // ==========================================
  // Layout
  // ==========================================
  /** Where each visible plane and dome goes on the canvas (CSS pixels). */
  function computeLayout(width, height) {
    const shown = planesOnShow();
    const slot = height / shown;
    const planes = [];
    for (let p = 0; p < shown; p++) {
      const indices = view.domes.map((_, i) => i).filter(i => planeOf(i) === p);
      const centerY = height - slot * (p + 0.5);
      const left = width * 0.05;
      const right = width * 0.95;
      const depth = Math.min(slot * 0.32, 70);
      planes.push({ index: p, left, right, top: centerY - depth * 0.15, depth, indices });
    }
    const domes = [];
    planes.forEach(plane => {
      const count = plane.indices.length;
      const spacing = (plane.right - plane.left) / (count + 0.5);
      const radius = Math.max(10, Math.min(spacing * 0.36, slot * 0.24));
      plane.indices.forEach((index, k) => {
        // The path zig-zags: every other plane runs right to left, so each starts above where the last ended
        const slotIndex = plane.index % 2 === 1 ? count - 1 - k : k;
        const x = plane.left + spacing * (slotIndex + 0.75);
        // Alternately further back and nearer on the plane's top
        const y = plane.top + plane.depth * (k % 2 === 0 ? 0.3 : 0.62);
        domes.push({ index, plane: plane.index, x, y, radius });
      });
    });
    // A world that isn't a dome (an interlude) floats in the void after the dome it follows, once
    // that dome is free: halfway to the next dome, or just above it if the next isn't in view yet
    const interludes = [];
    domes.forEach(from => {
      if (!interludeAfter(from.index) || from.index >= view.cleared) return;
      const to = domes.find(d => d.index === from.index + 1);
      const radius = from.radius * 0.72;
      interludes.push(to
        ? { interlude: from.index, plane: to.plane, x: (from.x + to.x) / 2 + from.radius * 0.9, y: (from.y + to.y) / 2, radius }
        : { interlude: from.index, plane: from.plane, x: from.x, y: from.y - from.radius * 2.8, radius });
    });
    return { planes, domes, interludes };
  }

  /** The interlude world after dome `index` ({ name, icon }), or null: it is no dome and has no number. */
  function interludeAfter(index) {
    const dome = view.domes[index];
    return (dome && dome.interlude) || null;
  }

  /** The interlude to watch before the next dome opens: the index of the dome it follows, or -1. */
  function pendingInterlude() {
    const after = view.cleared - 1;
    return after >= 0 && interludeAfter(after) && !view.interludeWatched ? after : -1;
  }

  /** Has the interlude after dome `index` been watched? */
  function isInterludeWatched(index) {
    return index < view.cleared - 1 || (index === view.cleared - 1 && view.interludeWatched);
  }

  // ==========================================
  // Drawing
  // ==========================================
  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const { clientWidth, clientHeight } = canvas;
    canvas.width = Math.max(1, Math.round(clientWidth * ratio));
    canvas.height = Math.max(1, Math.round(clientHeight * ratio));
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.imageSmoothingEnabled = false;
  }

  /** How far a plane has risen into view (0 to 1): the one being revealed rises, the rest are there. */
  function riseOf(planeIndex, now) {
    if (view.revealing !== planeIndex) return 1;
    const t = Math.min(1, (now - view.startedAt) / 1000 / REVEAL_SECONDS);
    return 1 - (1 - t) * (1 - t) * (1 - t);
  }

  function drawStars(width, height, now) {
    stars.forEach(star => {
      const twinkle = 0.45 + 0.55 * Math.abs(Math.sin(now / 900 + star.phase));
      context.globalAlpha = twinkle;
      context.fillStyle = star.size > 1 ? '#e7d8ff' : '#9a8fc0';
      context.fillRect(Math.round(star.x * width), Math.round(star.y * height), star.size, star.size);
    });
    context.globalAlpha = 1;
  }

  /** A floating slab of rock: flat top, stepped underside. */
  function drawPlane(plane, rise) {
    const colors = PLANE_COLORS[plane.index];
    const offset = (1 - rise) * 120;
    context.globalAlpha = rise;
    const { left, right, top, depth } = plane;
    const y = top + offset;
    const inset = depth * 0.5;
    // Top face (a flattened hexagon)
    context.fillStyle = colors.top;
    context.beginPath();
    context.moveTo(left + inset, y);
    context.lineTo(right - inset, y);
    context.lineTo(right, y + depth * 0.5);
    context.lineTo(right - inset, y + depth);
    context.lineTo(left + inset, y + depth);
    context.lineTo(left, y + depth * 0.5);
    context.closePath();
    context.fill();
    context.strokeStyle = colors.rim;
    context.lineWidth = 2;
    context.stroke();
    // Underside: rocky steps narrowing downwards
    const steps = 4;
    for (let s = 0; s < steps; s++) {
      const shrink = (s + 1) / (steps + 1);
      const stepLeft = left + inset + (right - left - inset * 2) * shrink * 0.35;
      const stepRight = right - inset - (right - left - inset * 2) * shrink * 0.35;
      context.fillStyle = s % 2 ? colors.shadow : colors.side;
      context.fillRect(Math.round(stepLeft), Math.round(y + depth + s * depth * 0.22), Math.round(stepRight - stepLeft), Math.ceil(depth * 0.22));
    }
    context.globalAlpha = 1;
  }

  /** The dotted path from each dome to the next, bright where it's been walked. */
  function drawPath(domes, interludes, now) {
    for (let i = 0; i + 1 < view.domes.length; i++) {
      const from = domes.find(d => d.index === i);
      const to = domes.find(d => d.index === i + 1);
      const between = interludes.find(w => w.interlude === i);
      const walked = i + 1 < view.cleared;
      if (between && from) {
        // Through the interlude world on the way
        drawPathSegment(from, between, isInterludeWatched(i), now);
        if (to) drawPathSegment(between, to, walked, now);
      } else if (from && to) {
        drawPathSegment(from, to, walked, now);
      }
    }
    context.globalAlpha = 1;
  }

  function drawPathSegment(from, to, walked, now) {
    const fromRise = riseOf(from.plane, now);
    const toRise = riseOf(to.plane, now);
    context.globalAlpha = Math.min(fromRise, toRise);
    context.fillStyle = walked ? '#ffd84a' : '#5a4f80';
    const ax = from.x;
    const ay = from.y + (1 - fromRise) * 120;
    const bx = to.x;
    const by = to.y + (1 - toRise) * 120;
    const length = Math.hypot(bx - ax, by - ay);
    for (let d = from.radius; d < length - to.radius; d += 9) {
      const t = d / length;
      context.fillRect(Math.round(ax + (bx - ax) * t) - 2, Math.round(ay + (by - ay) * t) - 2, 4, 4);
    }
  }

  /** An interlude world: a dark orb with an eye, floating in the void; no glass, no base, no number. */
  function drawInterlude(world, now) {
    const info = interludeAfter(world.interlude);
    const watched = isInterludeWatched(world.interlude);
    const isSelected = world.interlude === view.selectedInterlude;
    const rise = riseOf(world.plane, now);
    const r = world.radius;
    const x = world.x;
    // It drifts a little, as nothing holds it up
    const y = world.y + (1 - rise) * 120 + Math.sin(now / 700) * r * 0.12;
    context.globalAlpha = rise;
    const pulse = 0.5 + 0.5 * Math.sin(now / 300);
    // A dim halo (brighter while it waits to be watched, or is selected)
    const glow = isSelected ? 0.32 + 0.25 * pulse : watched ? 0.12 : 0.2 + 0.2 * pulse;
    context.fillStyle = `rgba(178, 102, 255, ${glow})`;
    context.beginPath();
    context.arc(x, y, r * 1.45, 0, Math.PI * 2);
    context.fill();
    // The orb, in bands from deep violet to black
    context.save();
    context.beginPath();
    context.arc(x, y, r, 0, Math.PI * 2);
    context.clip();
    const bands = ['#3a1f5c', '#2a1545', '#1c0e30', '#12081f', '#08040f'];
    bands.forEach((color, b) => {
      context.fillStyle = color;
      context.fillRect(x - r, y - r + (r * 2 / bands.length) * b, r * 2, r * 2 / bands.length + 1);
    });
    context.restore();
    context.lineWidth = Math.max(2, r * 0.1);
    context.strokeStyle = isSelected ? '#ffd84a' : watched ? '#86efac' : '#c084fc';
    context.beginPath();
    context.arc(x, y, r, 0, Math.PI * 2);
    context.stroke();
    context.font = `${Math.round(r * 0.95)}px sans-serif`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillStyle = '#ffffff';
    context.fillText(info.icon || '👁', x, y + r * 0.05);
    context.font = `${Math.round(r * 0.5)}px sans-serif`;
    if (watched) context.fillText('✔️', x + r * 0.85, y - r * 0.85);
    if (isSelected) {
      const bob = Math.sin(now / 200) * r * 0.12;
      context.fillStyle = '#ffd84a';
      context.font = `${Math.max(10, Math.round(r * 0.6))}px 'Press Start 2P', monospace`;
      context.fillText('▼', x, y - r * 1.6 + bob);
      nameLabel = { name: info.name, x, y: y - r * 1.6 - Math.max(10, r * 0.6), alpha: rise };
    }
    context.globalAlpha = 1;
  }

  function drawDome(dome, now) {
    const info = view.domes[dome.index];
    // (The next dome stays shut until the interlude before it has been watched)
    const state = dome.index < view.cleared ? 'cleared' : dome.index === view.cleared && pendingInterlude() < 0 ? 'next' : 'locked';
    const rise = riseOf(dome.plane, now);
    let x = dome.x;
    const y = dome.y + (1 - rise) * 120;
    const r = dome.radius;
    if (view.shake && view.shake.index === dome.index) {
      const age = (now - view.shake.at) / 1000;
      if (age < 0.4) x += Math.sin(age * 60) * 4 * (1 - age / 0.4);
    }
    context.globalAlpha = rise;
    const isSelected = dome.index === view.selected;
    // Glow under the selected dome
    if (isSelected) {
      const pulse = 0.5 + 0.5 * Math.sin(now / 250);
      context.fillStyle = `rgba(255, 216, 74, ${0.18 + 0.22 * pulse})`;
      context.beginPath();
      context.ellipse(x, y, r * 1.5, r * 0.55, 0, 0, Math.PI * 2);
      context.fill();
    }
    // Inside: the world's sky in bands, and its ground
    context.save();
    context.beginPath();
    context.arc(x, y, r, Math.PI, 0);
    context.closePath();
    context.clip();
    const sky = info.skyColors && info.skyColors.length ? info.skyColors : ['#1b2b4a', '#3a5a8a'];
    const bands = 5;
    for (let b = 0; b < bands; b++) {
      context.fillStyle = sky[Math.min(sky.length - 1, Math.floor((b / bands) * sky.length))];
      context.fillRect(x - r, y - r + (r / bands) * b, r * 2, r / bands + 1);
    }
    context.fillStyle = 'rgba(0, 0, 0, 0.35)';
    context.fillRect(x - r, y - r * 0.28, r * 2, r * 0.28);
    context.font = `${Math.round(r * 0.8)}px sans-serif`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(info.icon || '?', x, y - r * 0.45);
    if (state === 'locked') {
      context.fillStyle = 'rgba(8, 4, 20, 0.62)';
      context.fillRect(x - r, y - r, r * 2, r);
    }
    context.restore();
    // Glass: rim, base and a shine
    context.lineWidth = Math.max(2, r * 0.1);
    context.strokeStyle = isSelected ? '#ffd84a' : state === 'cleared' ? '#86efac' : state === 'next' ? '#ffe9a0' : '#6b6488';
    context.beginPath();
    context.arc(x, y, r, Math.PI, 0);
    context.stroke();
    context.fillStyle = '#2a2440';
    context.fillRect(Math.round(x - r - 2), Math.round(y - 1), Math.round(r * 2 + 4), Math.max(3, Math.round(r * 0.14)));
    context.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    context.lineWidth = Math.max(1, r * 0.06);
    context.beginPath();
    context.arc(x, y, r * 0.78, Math.PI * 1.15, Math.PI * 1.4);
    context.stroke();
    // Its number, and a tick, a lock or a bouncing arrow over it
    context.font = `${Math.max(8, Math.round(r * 0.32))}px 'Press Start 2P', monospace`;
    context.fillStyle = state === 'locked' ? '#8a84a8' : '#f7fff7';
    context.fillText(String(dome.index + 1), x, y + r * 0.42);
    context.font = `${Math.round(r * 0.5)}px sans-serif`;
    if (state === 'cleared') context.fillText('✔️', x + r * 0.75, y - r * 0.85);
    if (state === 'locked') context.fillText('🔒', x, y - r * 0.45);
    if (dome.index === view.current && !isSelected) {
      // Where he is now (another dome is selected): a still white arrow
      context.fillStyle = '#ffffff';
      context.font = `${Math.max(8, Math.round(r * 0.35))}px 'Press Start 2P', monospace`;
      context.fillText('▼', x, y - r * 1.3);
    }
    if (isSelected) {
      const bob = Math.sin(now / 200) * r * 0.12;
      context.fillStyle = '#ffd84a';
      context.font = `${Math.max(10, Math.round(r * 0.45))}px 'Press Start 2P', monospace`;
      context.fillText('▼', x, y - r * 1.35 + bob);
      // (Drawn once every dome is, so none covers it)
      nameLabel = { name: info.name, x, y: y - r * 1.35 - Math.max(10, r * 0.45), alpha: rise };
    }
    context.globalAlpha = 1;
  }

  /** The selected dome's name, over its arrow (kept inside the map's edges). */
  function drawDomeName(name, x, y) {
    const size = Math.max(8, Math.min(12, Math.round(canvas.clientWidth / 60)));
    context.font = `${size}px 'Press Start 2P', monospace`;
    const half = context.measureText(name).width / 2 + 4;
    const left = Math.max(half, Math.min(canvas.clientWidth - half, x));
    const top = Math.max(size, y);
    context.lineWidth = 4;
    context.strokeStyle = '#000000';
    context.lineJoin = 'round';
    context.strokeText(name, left, top);
    context.fillStyle = '#ffd84a';
    context.fillText(name, left, top);
  }

  function draw(now) {
    frameRequest = null;
    if (!isOpen() || !view) return;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    context.clearRect(0, 0, width, height);
    drawStars(width, height, now);
    layout = computeLayout(width, height);
    layout.planes.forEach(plane => drawPlane(plane, riseOf(plane.index, now)));
    drawPath(layout.domes, layout.interludes, now);
    nameLabel = null;
    layout.domes.forEach(dome => drawDome(dome, now));
    layout.interludes.forEach(world => drawInterlude(world, now));
    if (nameLabel) {
      context.globalAlpha = nameLabel.alpha;
      drawDomeName(nameLabel.name, nameLabel.x, nameLabel.y);
      context.globalAlpha = 1;
    }
    frameRequest = requestAnimationFrame(draw);
  }

  // ==========================================
  // Choosing
  // ==========================================
  function domeAt(clientX, clientY) {
    const box = canvas.getBoundingClientRect();
    const x = clientX - box.left;
    const y = clientY - box.top;
    // The nearest dome, within a forgiving reach (fingers are bigger than mouse pointers)
    let nearest = null;
    let nearestDistance = Infinity;
    layout.domes.concat(layout.interludes || []).forEach(dome => {
      const lift = dome.interlude === undefined ? dome.radius * 0.4 : 0;
      const distance = Math.hypot(x - dome.x, y - (dome.y - lift)) / dome.radius;
      if (distance <= TAP_REACH && distance < nearestDistance) {
        nearest = dome;
        nearestDistance = distance;
      }
    });
    return nearest;
  }

  /** Leave the map for a dome: the next one (onPick), or a cleared one visited again (onVisit). */
  function leaveFor(choose) {
    if (!view || view.picked) return;
    view.picked = true;
    goButton.disabled = true;
    setTimeout(() => {
      hide();
      if (choose) choose();
    }, PICK_DELAY_MS);
  }

  /**
   * The big button: play the selected dome (the next one, or a cleared one as a dry run). With
   * `confirmVisit`, a dry run asks "are you sure?" first.
   */
  function pickNext() {
    if (!view || view.picked || isConfirming()) return;
    const { selected, selectedInterlude, cleared, current, onResume, onPick, onVisit, onInterlude, confirmVisit, confirmPick, confirmResume } = view;
    if (selectedInterlude >= 0) {
      if (onInterlude) leaveFor(() => onInterlude(selectedInterlude));
    } else if (selected === current && onResume) {
      if (confirmResume) askToConfirm(confirmResume, () => leaveFor(onResume));
      else leaveFor(onResume);
    } else if (selected < cleared && onVisit) {
      if (confirmVisit) askToConfirm(confirmVisit, () => leaveFor(() => onVisit(selected)));
      else leaveFor(() => onVisit(selected));
    } else if (confirmPick) {
      askToConfirm(confirmPick, () => leaveFor(onPick));
    } else {
      leaveFor(onPick);
    }
  }

  // --- "Are you sure?" ---
  let onConfirmed = null;

  function isConfirming() {
    return confirmDialog.style.display === 'flex';
  }

  function askToConfirm(text, then) {
    confirmText.textContent = text;
    onConfirmed = then;
    confirmDialog.style.display = 'flex';
    confirmCancelButton.focus({ preventScroll: true });
  }

  function closeConfirm(confirmed) {
    confirmDialog.style.display = 'none';
    const then = onConfirmed;
    onConfirmed = null;
    if (confirmed && then) then();
  }

  confirmOkButton.addEventListener('click', () => closeConfirm(true));
  confirmCancelButton.addEventListener('click', () => closeConfirm(false));
  // A tap on the dark backdrop says no
  confirmDialog.addEventListener('click', event => {
    if (event.target === confirmDialog) closeConfirm(false);
  });

  /** Select a dome (the button below then plays it), and label the button for it. */
  function select(index) {
    view.selected = index;
    view.selectedInterlude = -1;
    const dome = view.domes[index];
    if (!dome) {
      goButton.textContent = view.pickLabel || '▶ GO';
      return;
    }
    if (index === view.current) {
      // The level being played (pause menu's map): back into it, just where it was left
      goButton.textContent = '▶ RESUME';
      subtitleElement.textContent = view.currentIsDryRun ? `DRY RUN IN ${dome.name}` : `YOU ARE IN ${dome.name}`;
    } else if (index === view.cleared) {
      goButton.textContent = view.pickLabel || `▶ ${dome.icon || ''} ${dome.name}`;
      subtitleElement.textContent = view.subtitle || 'CHOOSE THE NEXT DOME';
    } else {
      goButton.textContent = `▶ ${dome.icon || ''} ${dome.name} · DRY RUN`;
      subtitleElement.textContent = `${dome.name}: A DRY RUN, NOTHING COUNTS`;
    }
  }

  /** Select the interlude world after dome `index`: the button below then plays it. */
  function selectInterlude(index) {
    const info = interludeAfter(index);
    view.selected = -1;
    view.selectedInterlude = index;
    if (isInterludeWatched(index)) {
      goButton.textContent = `▶ ${info.icon || ''} ${info.name} · DRY RUN`;
      subtitleElement.textContent = `${info.name}: A DRY RUN, NOTHING COUNTS`;
    } else {
      goButton.textContent = `▶ ${info.icon || ''} ${info.name}`;
      subtitleElement.textContent = 'A STRANGE WORLD HAS APPEARED IN THE VOID';
    }
  }

  // Taps and clicks (pointer events: on phones, the game's touch handling can swallow clicks)
  canvas.addEventListener('pointerup', event => {
    if (!view || view.picked || isConfirming()) return;
    event.preventDefault();
    const dome = domeAt(event.clientX, event.clientY);
    if (!dome) return;
    const Sfx = Forest.SoundEffects;
    if (dome.interlude !== undefined) {
      if (view.onInterlude) {
        if (Sfx) Sfx.mapSelect();
        selectInterlude(dome.interlude);
      } else {
        subtitleElement.textContent = interludeAfter(dome.interlude).name;
      }
      return;
    }
    const waiting = pendingInterlude();
    if (dome.index === view.cleared && waiting >= 0) {
      if (Sfx) Sfx.mapLocked();
      view.shake = { index: dome.index, at: performance.now() };
      subtitleElement.textContent = `DOME ${dome.index + 1} IS LOCKED: VISIT ${interludeAfter(waiting).name} FIRST`;
    } else if (dome.index > view.cleared) {
      if (Sfx) Sfx.mapLocked();
      view.shake = { index: dome.index, at: performance.now() };
      subtitleElement.textContent = `DOME ${dome.index + 1} IS LOCKED: CLEAR DOME ${view.cleared + 1} FIRST`;
    } else if (dome.index === view.cleared || view.onVisit) {
      if (Sfx) Sfx.mapSelect();
      select(dome.index);
    } else {
      subtitleElement.textContent = `${view.domes[dome.index].name} IS ALREADY FREE`;
    }
  });
  canvas.addEventListener('pointermove', event => {
    const dome = view && domeAt(event.clientX, event.clientY);
    const canChoose = dome && (dome.interlude !== undefined ? Boolean(view.onInterlude) : (dome.index === view.cleared && pendingInterlude() < 0) || (dome.index < view.cleared && view.onVisit));
    canvas.style.cursor = canChoose ? 'pointer' : 'default';
  });
  function goBack() {
    if (!view || view.picked || !view.onBack || isConfirming()) return;
    const { onBack } = view;
    hide();
    onBack();
  }

  goButton.addEventListener('click', pickNext);
  backButton.addEventListener('click', goBack);
  window.addEventListener('keydown', event => {
    if (!isOpen() || event.repeat) return;
    // The "are you sure?" takes Esc (no) and Enter (yes) while it's up
    if (isConfirming()) {
      if (event.code === 'Escape') closeConfirm(false);
      else if (event.key === 'Enter') closeConfirm(true);
      else return;
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    if (event.code === 'Escape' && view && view.onBack) {
      event.preventDefault();
      event.stopImmediatePropagation();
      goBack();
      return;
    }
    if (!['Enter', 'Space', 'KeyJ'].includes(event.code)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    pickNext();
  }, true);
  window.addEventListener('resize', () => {
    if (isOpen()) resize();
  });

  // ==========================================
  // Showing it
  // ==========================================
  /**
   * Put the map up.
   * @param {object} options
   * @param {Array<{name:string, icon:string, skyColors:string[]}>} options.domes every level, in order
   * @param {number} options.cleared how many are done (the next one is domes[cleared])
   * @param {() => void} options.onPick the next dome was chosen (the map has gone)
   * @param {(index:number) => void} [options.onVisit] a cleared dome was chosen, to visit it again
   * @param {string} [options.confirmVisit] ask "are you sure?" (with this text) before a dry run starts
   * @param {string} [options.confirmPick] ask "are you sure?" (with this text) before the next dome starts
   * @param {number} [options.current] the dome being played now (pause menu's map): selected at first, and RESUME goes back to it
   * @param {() => void} [options.onResume] RESUME was chosen (the map has gone)
   * @param {string} [options.confirmResume] ask "are you sure?" (with this text) before RESUME
   * @param {boolean} [options.currentIsDryRun] the dome being played is a dry run
   * @param {() => void} [options.onBack] opened from the menu: a BACK button (and Esc) closes it again
   * @param {string} [options.subtitle] the line under the title instead of CHOOSE DOME n
   * @param {string} [options.pickLabel] the big button's label instead of the next dome's name
   * @param {boolean} [options.interludeWatched] the interlude world after the last cleared dome
   *   (a dome's `interlude: { name, icon }`) has been visited: until then the next dome is locked
   * @param {(index:number) => void} [options.onInterlude] the interlude world after dome `index` was chosen (the map has gone)
   */
  function show({ domes, cleared, onPick, onVisit = null, confirmVisit = '', confirmPick = '', confirmResume = '', current = -1, onResume = null, currentIsDryRun = false, onBack = null, subtitle = '', pickLabel = '', interludeWatched = false, onInterlude = null, settled = false }) {
    // A plane whose story point has just been reached rises into view
    const revealing = REVEAL_AFTER.indexOf(cleared) > 0 ? REVEAL_AFTER.indexOf(cleared) : -1;
    view = { domes, cleared, onPick, onVisit, confirmVisit, confirmPick, confirmResume, current, onResume, currentIsDryRun, onBack, subtitle, pickLabel, interludeWatched, onInterlude, selected: current >= 0 ? current : cleared, selectedInterlude: -1, revealing, startedAt: performance.now(), picked: false, shake: null };
    // Opened from the menu, or back from watching an interlude again (`settled`), a plane is just
    // there: it has risen already. One held back by an interlude isn't shown yet
    if (onBack || settled || view.revealing >= planesOnShow()) view.revealing = -1;
    const waiting = pendingInterlude();
    if (current < 0 && waiting >= 0) selectInterlude(waiting);
    else select(view.selected);
    if (view.revealing > 0 && !subtitle) subtitleElement.textContent = 'A NEW PLANE RISES OUT OF THE VOID!';
    backButton.style.display = onBack ? '' : 'none';
    goButton.disabled = false;
    screen.style.display = 'flex';
    resize();
    if (!frameRequest) frameRequest = requestAnimationFrame(draw);
  }

  function hide() {
    confirmDialog.style.display = 'none';
    onConfirmed = null;
    screen.style.display = 'none';
    if (frameRequest) cancelAnimationFrame(frameRequest);
    frameRequest = null;
    view = null;
  }

  Forest.WorldMap = {
    show,
    hide,
    DOMES_PER_PLANE,
    REVEAL_AFTER,
    get isOpen() {
      return isOpen();
    }
  };
})(window.Forest);

/**
 * The Silent Moon's hammer robot: a heavy industrial walker, painted with twice the detail of the
 * other quest things (32 pixels to a world unit), in two parts so its hammer arm can really swing:
 *
 *   Forest.RobotArt.body()     the robot without its hammer arm, facing right, feet at the bottom
 *   Forest.RobotArt.arm()      the arm and sledgehammer, pointing right from the shoulder (PIVOT)
 *   Forest.RobotArt.preview()  both together, hammer held up (the level editor's picture)
 */
(function (Forest) {
  const BODY = { width: 72, height: 84 };
  /** The shoulder on the body's picture, and the same spot on the arm's. */
  const SHOULDER = { x: 40, y: 30 };
  const PIVOT = { x: 10, y: 18 };
  /** The arm's angle (radians) with the hammer on the ground, and raised to strike. */
  const STRIKE_ANGLE = -37 * Math.PI / 180;
  const RAISED_ANGLE = 112 * Math.PI / 180;
  /** How high it holds the hammer (0 to 1) when it isn't striking. */
  const IDLE_LIFT = 0.5;

  const INK = '#10121a';
  const PAINT = ['#ffd766', '#e3a21f', '#8a5a10'];
  const STEEL = ['#c9d1de', '#79839a', '#3b4254'];
  const DARK = ['#6d768a', '#414959', '#232834'];

  function makeCanvas(width, height) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas;
  }

  /** A shaded metal panel through these corners, lit from the upper left. */
  function plate(context, points, colors) {
    const xs = points.map(point => point[0]);
    const ys = points.map(point => point[1]);
    const shade = context.createLinearGradient(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys));
    shade.addColorStop(0, colors[0]);
    shade.addColorStop(0.45, colors[1]);
    shade.addColorStop(1, colors[2]);
    context.beginPath();
    points.forEach(([x, y], i) => (i ? context.lineTo(x, y) : context.moveTo(x, y)));
    context.closePath();
    context.fillStyle = shade;
    context.fill();
    context.lineWidth = 1.5;
    context.strokeStyle = INK;
    context.stroke();
  }

  const box = (context, x, y, width, height, colors) =>
    plate(context, [[x, y], [x + width, y], [x + width, y + height], [x, y + height]], colors);

  /** A limb: a thick shaded strut between two points. */
  function strut(context, x1, y1, x2, y2, thick, colors) {
    const length = Math.hypot(x2 - x1, y2 - y1);
    const nx = -((y2 - y1) / length) * thick / 2;
    const ny = ((x2 - x1) / length) * thick / 2;
    plate(context, [[x1 + nx, y1 + ny], [x2 + nx, y2 + ny], [x2 - nx, y2 - ny], [x1 - nx, y1 - ny]], colors);
  }

  /** A hydraulic piston: a chrome rod sliding out of a dark sleeve. */
  function piston(context, x1, y1, x2, y2) {
    const line = (fromX, fromY, toX, toY, width, color) => {
      context.beginPath();
      context.moveTo(fromX, fromY);
      context.lineTo(toX, toY);
      context.lineWidth = width;
      context.strokeStyle = color;
      context.stroke();
    };
    const midX = (x1 + x2) / 2;
    const midY = (y1 + y2) / 2;
    line(x1, y1, x2, y2, 3.5, INK);
    line(midX, midY, x2, y2, 1.8, '#eef4ff');
    line(x1, y1, midX, midY, 2.2, DARK[0]);
  }

  function disc(context, x, y, radius, color) {
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fillStyle = color;
    context.fill();
  }

  /** A round joint with a bolt in the middle. */
  function joint(context, x, y, radius) {
    disc(context, x, y, radius + 1, INK);
    const shade = context.createRadialGradient(x - radius / 3, y - radius / 3, 0.5, x, y, radius);
    shade.addColorStop(0, STEEL[0]);
    shade.addColorStop(1, STEEL[2]);
    disc(context, x, y, radius, shade);
    disc(context, x, y, radius * 0.35, INK);
  }

  function rivets(context, spots) {
    spots.forEach(([x, y]) => {
      disc(context, x, y, 1.1, INK);
      disc(context, x - 0.3, y - 0.3, 0.5, '#fff0c0');
    });
  }

  /** Something lit: a soft halo round a bright core. */
  function glow(context, x, y, radius, color) {
    const halo = context.createRadialGradient(x, y, 0, x, y, radius * 2);
    halo.addColorStop(0, color);
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    disc(context, x, y, radius * 2, halo);
    disc(context, x, y, radius, color);
    disc(context, x - radius * 0.3, y - radius * 0.3, radius * 0.35, '#ffffff');
  }

  /** One leg: thigh, knee, shin with its piston, and a broad iron foot. */
  function leg(context, hipX, kneeX, ankleX, paint, metal) {
    strut(context, hipX, 54, kneeX, 66, 9, paint);
    strut(context, kneeX, 66, ankleX, 77, 7, metal);
    piston(context, hipX - 3, 57, ankleX - 2, 75);
    joint(context, kneeX, 66, 4.5);
    plate(context, [[ankleX - 7, 77], [ankleX + 6, 76], [ankleX + 13, 80], [ankleX + 13, 83.3], [ankleX - 8, 83.3]], metal);
    context.fillStyle = INK;
    [0, 5, 10].forEach(offset => context.fillRect(ankleX - 5 + offset, 81.5, 2, 2));
  }

  function body() {
    const canvas = makeCanvas(BODY.width, BODY.height);
    const context = canvas.getContext('2d');

    // Far side first: exhaust pipes, the other arm and leg, in shadow
    box(context, 13, 9, 6, 26, DARK);
    box(context, 12, 6, 8, 4, STEEL);
    box(context, 20, 13, 4, 12, DARK);
    strut(context, 22, 28, 12, 42, 7, DARK);
    strut(context, 12, 42, 17, 53, 6, DARK);
    joint(context, 12, 42, 3);
    box(context, 14, 52, 7, 6, DARK);
    leg(context, 29, 22, 26, DARK, DARK);

    // Hips and the near leg
    plate(context, [[24, 48], [48, 48], [45, 58], [28, 58]], STEEL);
    leg(context, 42, 51, 46, PAINT, STEEL);
    joint(context, 41, 55, 4);

    // Waist, with warning stripes
    context.save();
    context.beginPath();
    context.rect(26, 44, 21, 5);
    context.clip();
    context.fillStyle = '#ffd766';
    context.fillRect(26, 44, 21, 5);
    context.fillStyle = INK;
    for (let x = 22; x < 50; x += 6) {
      context.beginPath();
      context.moveTo(x, 49);
      context.lineTo(x + 5, 44);
      context.lineTo(x + 8, 44);
      context.lineTo(x + 3, 49);
      context.fill();
    }
    context.restore();
    context.strokeStyle = INK;
    context.lineWidth = 1;
    context.strokeRect(26, 44, 21, 5);

    // Chest: armour, a vent grille and the glowing core
    plate(context, [[19, 22], [26, 17], [48, 19], [52, 28], [47, 44], [25, 44]], PAINT);
    box(context, 21, 24, 9, 8, DARK);
    context.fillStyle = INK;
    [26, 29].forEach(y => context.fillRect(23, y, 5, 1.5));
    disc(context, 27, 38, 4.6, INK);
    glow(context, 27, 38, 2.7, '#ff8a2a');
    rivets(context, [[22, 22], [27, 20], [46, 22], [34, 41], [46, 41], [35, 22]]);
    // Scratches in the paint
    context.strokeStyle = 'rgba(255,255,255,0.55)';
    context.lineWidth = 0.7;
    [[33, 34, 37, 39], [34, 33, 36, 35], [37, 40, 42, 42]].forEach(([x1, y1, x2, y2]) => {
      context.beginPath();
      context.moveTo(x1, y1);
      context.lineTo(x2, y2);
      context.stroke();
    });

    // Neck cables and a low, flat sensor head
    box(context, 33, 14, 9, 5, DARK);
    piston(context, 32, 19, 34, 13);
    plate(context, [[29, 7], [46, 5], [53, 9], [53, 14], [31, 16]], STEEL);
    box(context, 40, 8.5, 13, 4, DARK);
    glow(context, 46, 10.5, 1.8, '#ff3b3b');
    glow(context, 51, 10.5, 1, '#ff3b3b');
    context.fillStyle = INK;
    [32, 35, 38].forEach(x => context.fillRect(x, 9, 1.2, 5));
    context.strokeStyle = STEEL[0];
    context.lineWidth = 1.2;
    context.beginPath();
    context.moveTo(31, 7);
    context.lineTo(28, 1.5);
    context.stroke();
    disc(context, 28, 1.8, 1.6, '#ff3b3b');
    return canvas;
  }

  function arm() {
    const canvas = makeCanvas(84, 36);
    const context = canvas.getContext('2d');
    // The hammer: a steel shaft with a wrapped grip, and a heavy banded head
    box(context, 30, 16, 30, 4.5, STEEL);
    context.fillStyle = INK;
    [33, 36, 39].forEach(x => context.fillRect(x, 16, 1.5, 4.5));
    plate(context, [[56, 4], [59, 1], [73, 1], [76, 4], [76, 32], [73, 35], [59, 35], [56, 32]], STEEL);
    [[55, 7], [55, 26]].forEach(([x, y]) => box(context, x, y, 22, 3.5, DARK));
    box(context, 58, 0.8, 16, 3, DARK);
    box(context, 58, 32.2, 16, 3, DARK);
    box(context, 62, 14, 9, 8, PAINT);
    rivets(context, [[59, 12], [73, 12], [59, 23], [73, 23]]);
    // Upper arm, forearm and the gripping claw
    strut(context, PIVOT.x, PIVOT.y, 29, 23, 10, PAINT);
    strut(context, 29, 23, 43, 18.5, 8, STEEL);
    piston(context, 14, 24, 37, 23);
    joint(context, 29, 23, 4.5);
    box(context, 42, 12.5, 7, 12, DARK);
    context.fillStyle = INK;
    [15.5, 18.5, 21.5].forEach(y => context.fillRect(42, y, 7, 0.8));
    // The shoulder's armour
    disc(context, PIVOT.x, PIVOT.y, 8, INK);
    const shade = context.createRadialGradient(PIVOT.x - 3, PIVOT.y - 3, 1, PIVOT.x, PIVOT.y, 9);
    shade.addColorStop(0, PAINT[0]);
    shade.addColorStop(1, PAINT[2]);
    disc(context, PIVOT.x, PIVOT.y, 7, shade);
    joint(context, PIVOT.x, PIVOT.y, 3.5);
    return canvas;
  }

  /** The arm's angle with the hammer this high (0: on the ground, 1: raised all the way). */
  const armAngle = lift => STRIKE_ANGLE + (RAISED_ANGLE - STRIKE_ANGLE) * lift;

  /** The whole robot, its body in the middle of the picture (so the editor places it rightly). */
  function preview() {
    const canvas = makeCanvas(140, 180);
    const context = canvas.getContext('2d');
    const left = (canvas.width - BODY.width) / 2;
    const top = (canvas.height - BODY.height) / 2;
    context.drawImage(body(), left, top);
    context.translate(left + SHOULDER.x, top + SHOULDER.y);
    context.rotate(-armAngle(IDLE_LIFT));
    context.drawImage(arm(), -PIVOT.x, -PIVOT.y);
    return canvas;
  }

  Forest.RobotArt = Object.freeze({ BODY, SHOULDER, PIVOT, IDLE_LIFT, armAngle, body, arm, preview });
})(window.Forest);

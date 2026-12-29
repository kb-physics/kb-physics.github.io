/* The cartoon above the moving picture on the welcome page: the life cycle of a phenomenologist.

   Theorist: dark sweater, glasses, pen, paper and computer. Experimentalist: lab coat, goggles, oscilloscope and detector signals.
   Phenomenologist: both at once, one half each. The clothes change behind a folding screen.
   At the end of the story the phenomenologist thinks about the next step: how to narrow the error band.

   The cartoon has no clock of its own. phenomenology.js sends a `story` event with the moment and its TIMES, and the cartoon draws
   that moment. It stands on top of the part where things happen, and its clothes always go with the name of that part (SCENES).

   The cartoon is a quantum particle too, |ψ⟩ = α |theorist⟩ + β |experimentalist⟩, and this file draws the two kets with the same figure.
   While the cartoon runs or thinks, both are possible. Where it sits down to work it is measured: the place decides which ket it is.
   Over phenomenology it stays both. A `runner` event tells wave-particle.js the same moment, so ψ spreads and collapses in step.

   To take the cartoon away, delete this file and wave-particle.js, their <script> lines and the three <canvas> in index.html. */
(function () {
  'use strict';
  const root = document.getElementById('meeting'), canvas = document.getElementById('cartoon');
  if (!root || !canvas) return;
  const stage = canvas.getContext('2d'), css = getComputedStyle(document.documentElement), color = (name) => css.getPropertyValue('--' + name).trim();
  const INK = color('ink'), BLUE = color('accent'), NEW = color('new'), SOFT = color('soft'), WHITE = '#fff';
  const TALL = 160;       // the height of the stage in units of the drawing; the cartoon is about 134 units tall
  const LINE = 2.2;       // the thickness of the outlines

  const board = document.getElementById('ket'), ket = board && board.getContext('2d');
  let c = stage;          // where the helpers draw: on the stage or on the kets

  // ---------- helpers ----------
  const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
  const part = (t, from, to) => { const u = clamp((t - from) / (to - from)); return u * u * (3 - 2 * u); };
  const mix = (a, b, u) => a + (b - a) * u;
  const chance = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };  // a fixed "random" number for every n
  const P = (d) => new Path2D(d);
  const at = (x, y, draw, angle = 0, sx = 1, sy = sx) => { c.save(); c.translate(x, y); if (angle) c.rotate(angle); if (sx !== 1 || sy !== 1) c.scale(sx, sy); draw(); c.restore(); };
  const shape = (path, fill, line = INK, width = LINE) => { if (fill) { c.fillStyle = fill; c.fill(path); } if (line) { c.strokeStyle = line; c.lineWidth = width; c.stroke(path); } };
  const stroke = (pts, width, line = INK) => { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.lineWidth = width; c.strokeStyle = line; c.stroke(); };
  const disc = (x, y, r, fill, line = INK, width = LINE) => { c.beginPath(); c.arc(x, y, r, 0, 7); if (fill) { c.fillStyle = fill; c.fill(); } if (line) { c.strokeStyle = line; c.lineWidth = width; c.stroke(); } };
  const box = (x, y, w, h, r, fill, line = INK, width = LINE) => { c.beginPath(); if (c.roundRect) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h); if (fill) { c.fillStyle = fill; c.fill(); } if (line) { c.strokeStyle = line; c.lineWidth = width; c.stroke(); } };

  // The elbow or knee between two ends. An end that is out of reach comes closer.
  const reach = (a, b, l1, l2) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]), u = Math.min(1, (l1 + l2 - 0.05) / (d || 1)); return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; };
  const joint = (a, b, l1, l2, bend) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1, k = (d * d + l1 * l1 - l2 * l2) / (2 * d), h = bend * Math.sqrt(Math.max(0, l1 * l1 - k * k));
    return [a[0] + (dx * k - dy * h) / d, a[1] + (dy * k + dx * h) / d];
  };

  // ---------- the figure ----------
  const HAIR = P('M-19 4C-25 -5 -24 -14 -18 -18C-20 -25 -11 -30 -5 -26C-2 -33 10 -32 12 -25C20 -27 25 -17 21 -11C24 -6 22 1 19 4C19 -3 17 -7 13 -9C8 -5 2 -6 -1 -10C-5 -5 -11 -4 -14 -7C-17 -4 -18 0 -19 4Z');
  const SWEATER = P('M-9 -43C-15 -42 -18 -39 -18 -33L-16 1C-8 4 8 4 16 1L18 -33C18 -39 15 -42 9 -43Z');
  const COAT = P('M-9 -43C-15 -42 -19 -39 -19 -33L-20 17C-10 20 10 20 20 17L19 -33C19 -39 15 -42 9 -43Z');
  const SHOE = P('M-6 0V-6C-2 -9 1 -7 4 -6C9 -5 12 -4 12 0Z');
  const LEG = 19.5, UPPER = 20, FORE = 19;

  function arm(from, to, bend, lab) {
    const hand = reach(from, to, UPPER, FORE), elbow = joint(from, hand, UPPER, FORE, bend);
    const past = (u) => [mix(elbow[0], hand[0], u), mix(elbow[1], hand[1], u)];
    c.lineCap = c.lineJoin = 'round';
    disc(hand[0], hand[1], 4.8, lab ? BLUE : WHITE);
    c.lineCap = 'butt';
    if (lab) { stroke([past(0.7), past(0.87)], 13); stroke([from, elbow, past(0.75)], 12.5); disc(from[0], from[1], 6.25, INK, null); stroke([from, elbow, past(0.8)], 8.2, WHITE); disc(from[0], from[1], 4.1, WHITE, null); }
    else { stroke([from, elbow, past(0.86)], 13, WHITE); disc(from[0], from[1], 6.5, WHITE, null); stroke([from, elbow, past(0.82)], 10); disc(from[0], from[1], 5, INK, null); disc(elbow[0], elbow[1], 3.1, BLUE, null); }
    c.lineCap = 'round';
    return hand;
  }

  function leg(hip, foot, bend, facing, far) {
    const ankle = reach(hip, [foot[0], foot[1] - 5], LEG, LEG), knee = joint(hip, ankle, LEG, LEG, bend);
    c.lineCap = c.lineJoin = 'round';
    stroke([hip, knee, ankle], 11); stroke([hip, knee, ankle], 6.8, far ? '#9dacb6' : SOFT);
    at(ankle[0], ankle[1] + 3.8, () => { shape(SHOE, NEW); stroke([[-6, -0.6], [11.6, -0.6]], 1.6, WHITE); stroke([[-6, 0.6], [11.8, 0.6]], 1.4); }, foot[2] || 0, facing, 1);
  }

  function torso(lab, turn, sway) {
    const f = turn * 5; c.save(); c.scale(1 - 0.14 * Math.abs(turn), 1);
    if (lab) {
      c.transform(1, 0, sway, 1, sway * 33, 0); shape(COAT, WHITE);
      shape(P(`M${f - 7} -43L${f} -24L${f + 7} -43Z`), BLUE);
      shape(P(`M${f - 7} -43L${f - 9} -31L${f} -24L${f + 9} -31L${f + 7} -43`), null, INK, 1.7);
      stroke([[f, -24], [f, 17]], 1.7); disc(f + 3.6, -13, 0.8, INK, null); disc(f + 3.6, -5, 0.8, INK, null);
      box(f - 14.5, -21, 7.5, 7, 1, WHITE, INK, 1.5); stroke([[f - 11, -21], [f - 11, -26]], 1.9, NEW);
    } else {
      shape(SWEATER, INK);
      shape(P(`M${f - 8} -44L${f - 1} -34L${f} -36L${f + 1} -34L${f + 8} -44Z`), BLUE, WHITE, 1.3);
      stroke([[-15, -3], [15, -3]], 1.1, '#6c7780');
    }
    c.restore();
  }

  function head(p, half) {
    const f = p.turn * 6.5, s = 1 - 0.13 * Math.abs(p.turn), eyes = [f - 6.6 * s, f + 6.6 * s], y = p.nod * 3.2, near = -Math.sign(p.turn || 1), side = Math.abs(p.turn) > 0.3, dir = p.turn < 0 ? -1 : 1;
    if (!side) [-18, 18].forEach((x) => disc(x, 4, 3.4, WHITE));
    c.beginPath(); c.ellipse(0, 1, 18, 18.6, 0, 0, 7); c.fillStyle = WHITE; c.fill(); c.lineWidth = LINE; c.strokeStyle = INK; c.stroke();
    if (side) shape(P(`M${near * 15} ${1 + y * 0.3}c${-near * 1.5} -4.6 ${-near * 7.4} -3.4 ${-near * 6.4} 1.6c${near * 0.8} 4 ${near * 5} 4.6 ${near * 6} 1.4`), WHITE, INK, 1.7);
    shape(P(`M${f * 1.35 - 0.5} ${y + 1}q${2.6 * dir} 3.4 ${-0.6 * dir} 4.2`), null, INK, 1.7);
    const [mx, my] = [f * 1.05, y + 10.5];
    if (p.mouth === 'grin') shape(P(`M${mx - 5.5} ${my - 1.5}h11c0 7.5 -11 7.5 -11 0Z`), INK, INK, 1.6);
    else if (p.mouth === 'oh') disc(mx, my + 0.6, 2.4, INK, null);
    else if (p.mouth === 'flat') stroke([[mx - 3.4, my + 0.9], [mx + 3.6, my - 0.1]], 1.9);
    else if (p.mouth === 'hmm') shape(P(`M${mx - 4} ${my + 1.2}q3.5 -2.6 8 -1.2`), null, INK, 1.9);
    else if (p.mouth === 'effort') { box(mx - 5, my - 2, 10, 4.6, 1.6, WHITE, INK, 1.6); stroke([[mx - 4, my + 0.3], [mx + 4, my + 0.3]], 1.1); }
    else shape(P(`M${mx - 4.5} ${my - 0.6}q4.5 4 9 0`), null, INK, 1.9);
    half((lab) => {  // the goggles or the glasses
      if (lab) box(f - 14.5 * s, y - 6.6, 29 * s, 11.6, 5, '#bdeaff', INK, 2);
      else { eyes.forEach((x) => disc(x, y - 0.8, 5.9, WHITE, INK, 1.7)); stroke([[eyes[0] + 5.6, y - 1.6], [eyes[1] - 5.6, y - 1.6]], 1.6); }
    });
    eyes.forEach((x) => { if (p.blink) stroke([[x - 2, y - 0.6], [x + 2, y - 0.6]], 1.7); else disc(x + p.look[0] * 1.6, y - 0.8 + p.look[1] * 1.6, 2.1, INK, null); });
    at(p.turn * -1.2, 0, () => shape(HAIR, INK, INK, 1));
    half((lab) => { if (lab) (side ? [near] : [-1, 1]).forEach((k) => stroke(side ? [[f + near * 14.5 * s, y - 1.5], [near * 18.5, -4]] : [[k * 14.8, -1], [k * 18.6, -3]], 4.2, NEW)); });
    eyes.forEach((x, i) => { const k = i ? 1 : -1; stroke([[x - 3.2, y - 9.6 - p.brow * 2.4 + k * p.frown * 1.8], [x + 3.2, y - 9.6 - p.brow * 2.4 - k * p.frown * 1.8]], 1.9, p.brow > 0.5 ? WHITE : INK); });
  }

  // p: where the figure is and what it does. `wear` is theory, experiment or both.
  function figure(p) {
    const turned = Math.abs(p.turn), hip = [p.x, -p.hip - p.up], cos = Math.cos(p.lean), sin = Math.sin(p.lean), on = (x, y) => [hip[0] + x * cos - y * sin, hip[1] + x * sin + y * cos];
    const A = on(-14 + 8 * turned, -35), B = on(14 - 8 * turned, -35), facing = p.turn < -0.3 ? [-1, -1] : p.turn > 0.3 ? [1, 1] : [-1, 1];
    const labA = p.wear === 'experiment', labB = p.wear !== 'theory', bothSides = p.wear === 'both', nearA = p.turn >= 0;
    const hands = [], armA = () => { hands[0] = arm(A, [p.x + p.handA[0], p.handA[1] - p.up], p.bendA, labA); }, armB = () => { hands[1] = arm(B, [p.x + p.handB[0], p.handB[1] - p.up], p.bendB, labB); };
    const legs = [[-6 + 3 * turned, p.footA, facing[0]], [6 - 3 * turned, p.footB, facing[1]]].map(([x, foot, dir], i) => (far) => leg(on(x, 1), [p.x + foot[0], foot[1] - p.up, foot[2]], -dir, dir, far));
    const side = turned > 0.3; if (side) (nearA ? armB : armA)();
    if (nearA) { legs[1](turned > 0.3); legs[0](false); } else { legs[0](turned > 0.3); legs[1](false); }
    const half = (draw) => {  // half of each outfit when both are worn
      if (!bothSides) { draw(labA); return; }
      const middle = p.turn * 5;
      [[-90, middle + 90.3, false], [middle, 90, true]].forEach(([x, w, lab]) => { c.save(); c.beginPath(); c.rect(x, -120, w, 200); c.clip(); draw(lab); c.restore(); });
    };
    at(hip[0], hip[1], () => {
      box(-4.5, -48, 9, 9, 2, WHITE); half((lab) => torso(lab, p.turn, p.sway));
      at(0, -61, () => head(p, half), -p.lean * 0.7 + p.tilt);
    }, p.lean);
    if (!side) { armA(); armB(); } else (nearA ? armA : armB)();
    return hands;
  }

  // ---------- the furniture ----------
  const lying = (x, y, draw) => { c.save(); c.translate(x, y); c.transform(1, 0, -0.72, 0.84, 0, 0); draw(); c.restore(); };  // things that lie on a table top
  const GRAY = '#8b9aa5';

  function table(x, y, long, deep) {
    [[x + 4 + deep * 0.72, y - deep * 0.84], [x + long - 8 + deep * 0.72, y - deep * 0.84]].forEach(([u, v]) => stroke([[u + 3, v], [u + 3, 1]], 3, GRAY));
    [x + 5, x + long - 5].forEach((u) => stroke([[u, y], [u, 1]], 3.6));
    c.lineJoin = 'round'; lying(x, y, () => { c.beginPath(); c.rect(0, -deep, long, deep); c.fillStyle = WHITE; c.fill(); c.lineWidth = LINE; c.strokeStyle = INK; c.stroke(); });
    box(x, y, long, 4.2, 1, WHITE);
  }

  function chair(x) {
    stroke([[x, -20], [x, -7]], 3.4); stroke([[x - 13, -5.4], [x + 13, -5.4]], 3); [-13, 0, 13].forEach((u) => disc(x + u, -3.2, 2.5, INK, null));
    shape(P(`M${x - 18} -40Q${x - 19} -24 ${x - 8} -23`), null, INK, 3); box(x - 22.5, -66, 6.5, 30, 3.2, SOFT); box(x - 16, -26.5, 32, 6.5, 3.2, SOFT);
  }

  // Pen, paper and a computer. `lines` is how much is written, `plot` draws the computer's screen.
  function desk(x, lines, plot, steam) {
    table(x, -42, 94, 13);
    lying(x + 7, -43, () => {
      box(0, -10.5, 25, 10.5, 0.6, WHITE, INK, 1.7);
      for (let i = 0; i < 3; i++) { const w = clamp(lines - i) * 19; if (w > 0.5) { c.beginPath(); for (let u = 0; u <= w; u += 1.2) { const v = -8 + i * 2.9 + (i + Math.floor(u / 1.2)) % 2 * 1.3 * (chance(i * 40 + Math.floor(u / 6)) > 0.2 ? 1 : 0); if (u) c.lineTo(3 + u, v); else c.moveTo(3, v); } c.lineWidth = 1; c.strokeStyle = INK; c.stroke(); } }
    });
    lying(x + 40, -43, () => { box(0, -9.5, 29, 9.5, 1.2, SOFT, INK, 1.8); box(3, -8, 23, 4.2, 0.5, GRAY, null); });
    at(x + 47.5, -51.5, () => { c.transform(1, 0, -0.14, 1, 0, 0); box(0, -24, 31, 24, 1.8, SOFT, INK, 2); box(2.3, -21.7, 26.4, 19.4, 0.6, WHITE, null); c.save(); c.beginPath(); c.rect(2.3, -21.7, 26.4, 19.4); c.clip(); c.translate(2.3, -2.3); plot(26.4, 19.4); c.restore(); });
    at(x + 84, -44, () => {
      shape(P('M7.5 -8.5c5.5 -1.5 5.5 6 0 5'), null, INK, 1.8); box(0, -10, 8, 10, 1.2, NEW, INK, 1.8);
      [2, 5.6].forEach((u, i) => { c.globalAlpha = 0.75; shape(P(`M${u} -13q${2.2 * Math.sin(steam + i)} -2.6 0 -5t0 -5`), null, GRAY, 1.3); c.globalAlpha = 1; });
    });
  }

  // Oscilloscope and detector computer. `pulse` counts the triggers, `spectrum` draws what the detector has counted.
  function bench(x, pulse, noise, spectrum, turnKnob) {
    table(x, -50, 104, 13);
    box(x + 58, -35, 34, 32, 2, SOFT, INK, 2); [0, 1, 2].forEach((i) => { box(x + 61.5, -31 + i * 9, 27, 6.4, 1, INK, null); [0, 1, 2].forEach((k) => disc(x + 65 + k * 4.4, -27.8 + i * 9, 1.1, chance(Math.floor(pulse * 1.7) * 3 + i * 7 + k * 31) > 0.45 ? [BLUE, NEW, WHITE][k] : '#55616a', null)); });
    shape(P(`M${x + 92} -20c14 2 12 -26 -2 -34`), null, INK, 2); shape(P(`M${x + 20} -58c-10 12 -2 44 22 44h16`), null, BLUE, 2.2);
    // the oscilloscope
    at(x + 9, -53, () => {
      box(1, 0, 6, 2.6, 1, INK, null); box(37, 0, 6, 2.6, 1, INK, null); shape(P('M10 -42v-4h24v4'), null, INK, 2.4); box(0, -42, 44, 42, 3.4, SOFT); box(4, -38, 36, 23.5, 1.6, INK, null);
      c.save(); c.beginPath(); c.rect(5, -37, 34, 21.5); c.clip();
      for (let i = 1; i < 6; i++) stroke([[5 + i * 5.7, -37], [5 + i * 5.7, -15]], 0.5, '#4a555d'); for (let i = 1; i < 4; i++) stroke([[5, -37 + i * 5.4], [39, -37 + i * 5.4]], 0.5, '#4a555d');
      [2, 1, 0].forEach((back) => {
        const n = Math.floor(pulse) - back, high = 7 + 10 * chance(n * 3), pts = [];
        for (let u = 0; u <= 34; u += 0.8) { const w = u - 9; pts.push([5 + u, -19.5 - (w > 0 ? high * (1 - Math.exp(-w / 0.9)) * Math.exp(-w / 8.5) : 0) - noise * (chance(n * 91 + u * 7) - 0.5)]); }
        c.globalAlpha = [1, 0.4, 0.18][back]; stroke(pts, 1.5, BLUE); c.globalAlpha = 1;
      });
      c.restore();
      [6.5, 17, 27.5].forEach((u, i) => { disc(u, -7.4, 4, WHITE, INK, 1.8); const a = i ? 0.7 + i : turnKnob; stroke([[u, -7.4], [u + 3 * Math.sin(a), -7.4 - 3 * Math.cos(a)]], 1.6); }); disc(37.5, -7.4, 2.6, INK, null); disc(37.5, -7.4, 1, BLUE, null);
    });
    // the computer with the detector signals
    at(x + 59, -54, () => { shape(P('M15 -10h12l2 10h-16Z'), INK, INK, 1.4); box(0, -43, 43, 33.5, 2.4, INK); c.save(); c.beginPath(); c.rect(2.4, -40.6, 38.2, 28.7); c.clip(); c.translate(2.4, -11.9); spectrum(38.2, 28.7); c.restore(); });
  }

  // The folding screen for changing clothes, in the blue of the middle part
  function folding(x) {
    const w = 27, X0 = x - 1.5 * w, high = [-113, -108], low = [1, -3];
    [0, 1, 2].forEach((i) => {
      const a = i % 2, b = 1 - a, u = X0 + i * w, d = `M${u} ${low[a]}V${high[a]}L${u + w} ${high[b]}V${low[b]}Z`;
      c.lineJoin = 'round'; shape(P(d), BLUE); if (i === 1) { c.globalAlpha = 0.13; shape(P(d), INK, null); c.globalAlpha = 1; }
      let wave = ''; for (let v = 0; v <= 1; v += 0.02) wave += (v ? 'L' : 'M') + (u + w / 2 + 5 * Math.sin(v * 15.7 + i * 1.6)).toFixed(1) + ' ' + (-98 + v * 84).toFixed(1); shape(P(wave), null, WHITE, 2.2);
    });
  }
  const hung = {  // clothes over the edge of the screen: (0, 0) is where they bend
    theory: () => { shape(P('M-12 1C-12 -3 12 -3 12 1L13 25H-13Z'), INK, WHITE, 1.4); stroke([[-8, 3], [-10, 34]], 9.4, WHITE); stroke([[-8, 3], [-10, 34]], 7); disc(-9.3, 21, 2.5, BLUE, null); },
    experiment: () => { shape(P('M-12 1C-12 -3 12 -3 12 1L15 42Q0 45 -15 42Z'), WHITE); stroke([[0, 0], [0, 42]], 1.6); stroke([[8, 3], [11, 31]], 10); stroke([[8, 3], [10.8, 29.5]], 6, WHITE); box(-10.5, 20, 7, 7, 1, WHITE, INK, 1.4); }
  };

  // Sheets of paper: a curve from theory, points from experiment, or one on top of the other
  const CURVE = { misses: P('M-12 6.5C-7 -3 -2 -7 2 -6.5S9 0 12.5 6'), fits: P('M-12 6.5C-9.5 1.5 -8 -0.5 -7 -1.6L-5.4 -8L-3.8 -3.8C0 -7 6 -7.4 12.5 -4.4') };
  const DOTS = { misses: [[-9.5, 3], [-5.6, -2.4], [-1.6, -6], [2.6, -6.6], [6.8, -6.2], [10.8, -4.4]], fits: [[-9.8, 2.2], [-5.4, -7.6], [-1.6, -5], [2.6, -6.6], [6.8, -6.4], [10.8, -5]] };
  function sheet(x, y, angle, story, curve, dots, big = 1) {
    at(x, y, () => {
      box(-15, -11, 30, 21, 0.8, WHITE, INK, 1.9);
      if (curve && dots && story === 'misses') [4, 5].forEach((i) => stroke([DOTS.misses[i], [DOTS.misses[i][0], [0, 0, 0, 0, -1.4, 3.6][i]]], 2.6, NEW));
      if (curve) shape(CURVE[story], null, story === 'fits' ? NEW : INK, 1.7);
      if (dots) DOTS[story].forEach(([u, v]) => { stroke([[u, v - 2.8], [u, v + 2.8]], 1); disc(u, v, 1.5, INK, null); });
    }, angle, big);
  }
  function bulb(x, y, fill, u) {  // an idea
    if (u > 0) at(x, y, () => {
      for (let i = -2; i <= 2; i++) stroke([[12 * Math.sin(i * 0.75), -12 * Math.cos(i * 0.75)], [15.5 * Math.sin(i * 0.75), -15.5 * Math.cos(i * 0.75)]], 1.7);
      shape(P('M-3.4 8V5.4C-8.6 1.6 -8.4 -7.6 0 -7.9C8.4 -7.6 8.6 1.6 3.4 5.4V8Z'), fill, INK, 1.9); stroke([[-2.6, 10.8], [2.6, 10.8]], 2);
    }, 0, u);
  }
  // A thought next to the head: the error band of the graph, which gets narrower when new data are fitted too
  const CLOUD = [[-34, -6, 17], [-16, -17, 16], [7, -19, 17], [28, -12, 17], [35, 7, 16], [18, 19, 14], [-4, 20, 14], [-27, 13, 15], [0, 0, 24], [-18, 0, 18], [18, 0, 18]];
  function thought(x, near, u, less, data) {
    if (near > 0) { disc(x - 28.5, -98, 2.2 * near, WHITE, INK, 1.8); disc(x - 35.5, -103.5, 3.6 * near, WHITE, INK, 2); }
    if (u > 0) at(x - 90, -119, () => {
      CLOUD.forEach(([v, w, r]) => disc(v, w, r + LINE / 2, INK, null)); CLOUD.forEach(([v, w, r]) => disc(v, w, r - LINE / 2, WHITE, null));
      const X = (q) => -40 + 80 * q, Y = (q) => -6 + 9 * Math.pow(q, 1.7), half = (q) => 1.6 + mix(17, 2.8, less) * q * q, line = Array.from({ length: 21 }, (_, i) => i / 20);
      c.beginPath(); line.forEach((q) => c.lineTo(X(q), Y(q) - half(q))); line.slice().reverse().forEach((q) => c.lineTo(X(q), Y(q) + half(q))); c.globalAlpha = 0.6; c.fillStyle = NEW; c.fill(); c.globalAlpha = 1;
      stroke(line.map((q) => [X(q), Y(q)]), 2.2);
      [[0.34, 1.4], [0.56, -1.7], [0.76, 1.5], [0.94, -1]].forEach(([q, off], i) => { const v = clamp(data - i); if (v) at(X(q), Y(q) + off, () => { stroke([[0, -5], [0, 5]], 1.5); disc(0, 0, 2.5, INK, null); }, 0, v); });
    }, 0, u);
  }
  function mark(x, y, sign, fill, u) { if (u > 0) at(x, y, () => { c.font = '800 30px ' + FONT; c.textAlign = 'center'; c.fillStyle = fill; c.fillText(sign, 0, 0); }, 0.14, u); }

  // ---------- SCENES ----------
  // Where the cartoon is, from when to when, in which clothes, and what it does. T are the TIMES of the graph.
  // The clothes go with the name of that part of the graph. Between two scenes the cartoon runs, and changes behind the folding screen.
  const SCENES = (T) => [
    { place: 'left', wear: 'theory', from: 0, to: T.extend - 1.3, does: deskwork, write: [T.fit - 0.4, T.band - 0.3], type: T.band - 0.2 },
    { place: 'right', wear: 'experiment', from: T.extend + 1.35, to: T.misses + 0.15, does: labwork, wow: T.misses - 0.4 },
    { place: 'middle', wear: 'both', from: T.misses + 1.25, to: T.models - 0.55, does: compare, story: 'misses' },
    { place: 'right', wear: 'theory', from: T.models + 0.95, to: T.arrive - 0.25, does: deskwork, write: [T.models + 1, T.models + 2.5], type: T.models + 2.6, ideas: [T.models + 1.1, T.models + 2.4] },
    { place: 'left', wear: 'experiment', from: T.arrive + 2.4, to: T.modify - 1.1, does: labwork, wow: T.bump + 0.1 },
    { place: 'left', wear: 'theory', from: T.modify - 0.3, to: T.modify + 1.7, does: deskwork, write: [T.modify, T.modify + 1.5] },
    { place: 'middle', wear: 'both', from: T.modify + 2.85, to: T.next - 0.5, does: compare, story: 'fits' },
    { place: 'press', wear: 'both', from: T.next + 0.55, to: T.end - 3.15, does: ponder },  // above the error band, where the arrows press
    { place: 'left', wear: 'theory', from: T.end - 0.5, to: T.end + 9, does: deskwork, write: [T.end + 9, T.end + 10] }
  ];
  const STOP = 0.35;  // how long the cartoon stops behind the screen when it only runs past
  const ROLL = 22;    // how far the chair rolls from the paper to the computer
  const BESIDE = { theory: -42, experiment: -52, both: 0 };  // from the middle of the part to the figure, so that figure and furniture together stand in the middle

  // ---------- poses ----------
  const BASE = { up: 0, hip: 43.4, lean: 0, turn: 0, nod: 0, tilt: 0, look: [0, 0], brow: 0, frown: 0, mouth: 'smile', sway: 0, bendA: 1, bendB: -1, handA: [-20, -40], handB: [20, -40], footA: [-7, 0, 0], footB: [7, 0, 0] };
  const stand = (d) => ({ ...BASE, turn: d, look: [d, 0], bendA: d, bendB: d, handA: [d > 0 ? -4 : -6, -42], handB: [d > 0 ? 6 : 4, -42], footA: [-5, 0, 0], footB: [5, 0, 0] });
  const blend = (p, q, u) => { const r = {}; for (const k in p) r[k] = typeof q[k] === 'number' ? mix(p[k], q[k], u) : Array.isArray(q[k]) ? q[k].map((v, i) => mix(p[k][i], v, u)) : u > 0.5 ? q[k] : p[k]; return r; };

  // One moment of running (or walking, when it is slow): `cycle` counts double steps, `power` is 0 at rest and 1 in full run, `d` is the direction
  function run(d, cycle, power, fast) {
    const p = stand(d), wide = mix(17, 27, fast) * power, foot = (turnOf) => {
      const a = 2 * Math.PI * (cycle + turnOf), air = Math.max(0, Math.sin(a));
      return [d * -wide * Math.cos(a) + (turnOf ? 1 : -1) * 4 * (1 - power), -air * (1 + 0.5 * Math.cos(a)) * mix(7, 19, fast) * power, d * power * (air * (0.35 + 0.75 * Math.cos(a)) * mix(0.6, 1, fast))];
    };
    const swing = Math.cos(2 * Math.PI * cycle), arm = (k) => [d * (mix(1, 3, fast) + k * mix(12, 17, fast) * power), mix(-42, -54 - 7 * k, fast * power)];
    return { ...p, footA: foot(0.5), footB: foot(0), handA: arm(-swing), handB: arm(swing), up: Math.abs(swing) * 5.5 * fast * power, hip: mix(43.4, 41, fast * power), lean: d * 0.19 * fast * power, sway: -d * (0.05 + 0.15 * fast) * power, mouth: fast * power > 0.5 ? 'grin' : 'smile' };
  }

  // Theorist: thinks, writes, rolls over to the computer and types
  function deskwork(t, s) {
    const [w0, w1] = s.write, written = 3 * clamp((t - w0) / (w1 - w0)), roll = s.type ? part(t, s.type - 0.25, s.type + 0.25) : 0;
    const sit = { ...BASE, turn: 1, hip: 29, footA: [17, 0, 0], footB: [22, 0, 0], bendA: 1, bendB: 1, nod: 1, look: [1, 1] }, line = Math.min(2, Math.floor(written)), along = part(written - line, 0.1, 1) * 19 * (written < 3 ? 1 : 0.98);
    const v = -8 + 2.9 * line, tip = [11 + 3 + along - 0.72 * v, -43 + 0.84 * v + (written > 0 && written < 3 ? Math.sin(t * 31) * 0.8 : 0)];
    const thinks = 1 - part(t, w0 - 0.35, w0), tap = (k) => 1.8 * Math.max(0, Math.sin(t * 17 + k * 2.4) * Math.sin(t * 5.3 + k));
    const write = { ...sit, handA: [mix(tip[0] + 2, 15, thinks), mix(tip[1] - 5.5, -68, thinks)], handB: [mix(14, 24, thinks), -46], nod: mix(1, 0.1, thinks), look: [1, mix(1, -0.7, thinks)], mouth: thinks > 0.5 ? 'flat' : 'smile', brow: 0.4 * thinks };
    const type = { ...sit, handA: [30, -47 - tap(0)], handB: [35, -48 - tap(1)], nod: 0.3, look: [1, 0.3] };
    const p = blend(write, type, roll);
    return { ...p, slide: ROLL * roll, written, pen: roll < 0.1, brow: s.ideas && s.ideas.some((q) => t > q && t < q + 0.7) ? 1 : p.brow };
  }

  // Experimentalist: one hand on the oscilloscope, eyes on the signals
  function labwork(t, s) {
    const wow = part(t, s.wow, s.wow + 0.25), knob = Math.sin(t * 2.6) * 0.9;
    return { ...BASE, turn: 1, bendA: 1, bendB: 1, footA: [-5, 0, 0], footB: [9, 0, 0], handA: [mix(33 + knob, 23, wow), mix(-60, -97, wow)], handB: [29, -56], knob: 0.3 + knob, lean: 0.03 + 0.07 * wow, nod: mix(0.2 + 0.2 * Math.sin(t * 1.9), -0.1, wow), look: [1, mix(0.4, 0, wow)], brow: wow, mouth: wow > 0.5 ? 'oh' : 'smile' };
  }

  // Phenomenologist: holds the curve in one hand and the data in the other, and lays one over the other
  function compare(t, s) {
    const show = part(t, s.from + 0.35, s.from + 0.65), join = part(t, s.from + 1, s.from + 1.35), fits = s.story === 'fits', away = part(t, s.to - 0.25, s.to), seen = part(t, s.from + 1.4, s.from + 1.6) * (1 - away);
    const joy = fits ? clamp((t - s.from - 1.7) / 1.5) : 0, hop = joy > 0 && joy < 1 ? Math.abs(Math.sin(joy * 3 * Math.PI)) : 0, high = part(joy, 0, 0.08) * (1 - part(joy, 0.92, 1));
    const wave = Math.sin(t * 7) * 0.05, out = [mix(24, 36, show), mix(-52, -80, show)], together = [18, mix(-54, -112, high)];
    const hand = (k) => [k * mix(out[0], together[0], join), mix(out[1], together[1], join)];
    const p = { ...BASE, handA: hand(-1), handB: hand(1), bendA: mix(1, high > 0.5 ? -1 : 1, join), bendB: mix(-1, high > 0.5 ? 1 : -1, join), up: 10 * hop, hip: 43.4 - 2.6 * high * (1 - hop), look: [join < 0.5 ? Math.sin((t - s.from) * 6.5) : 0, mix(0, 1, join) * (1 - 0.8 * seen)], nod: 0.5 * join * (1 - high) * (1 - 0.7 * seen), tilt: fits ? wave * high : 0.13 * seen * Math.sin(t * 5), brow: seen, frown: fits ? 0 : -0.7 * seen, mouth: seen > 0.5 ? (fits ? 'grin' : 'hmm') : 'smile' };
    return { ...p, sheets: { story: s.story, join, show: show * (1 - away), high } };
  }

  // Phenomenologist: what next? Looks at the error band below, walks up and down in thought, and gets an idea
  function ponder(t, s) {
    const q = t - s.from, idea = part(t, s.to - 1.25, s.to - 1), down = 1 - part(q, 1, 1.35), tap = Math.max(0, Math.sin(q * 8)) * (1 - idea), hop = Math.sin(Math.PI * clamp((t - s.to + 1.2) / 0.35));
    const think = { ...BASE, handA: [4, -58], handB: [2, -82], bendA: 1, bendB: -1, footB: [7, 0, -0.35 * tap], nod: down, look: [mix(-1, 0, down), mix(-0.7, 1, down)], tilt: -0.07 * (1 - down) + 0.02 * Math.sin(q * 2.3), frown: 0.45, mouth: 'flat' };
    const walk = (d, from, to) => { const u = clamp((q - from) / (to - from)); return { ...run(d, 0.25 + glide(u), clamp(Math.min(u, 1 - u) / 0.12), 0), handA: d < 0 ? [10, -50] : [8, -83], handB: d < 0 ? [-8, -83] : [-10, -50], nod: 0.6, look: [d, 0.7], frown: 0.45, mouth: 'flat' }; };
    const on = (from, to) => part(q, from - 0.15, from + 0.1) * (1 - part(q, to - 0.1, to + 0.15)), far = glide(clamp((q - 1.5) / 1.7)) - glide(clamp((q - 3.6) / 1.7));
    const p = blend(blend(think, walk(-1, 1.5, 3.2), on(1.5, 3.2)), walk(1, 3.6, 5.3), on(3.6, 5.3));
    const aha = { ...think, handA: [-19, -44], handB: [25, -113], bendB: 1, nod: -0.4, look: [0.8, -1], tilt: 0.05, brow: 1, frown: 0, mouth: 'grin' };
    return { ...blend(p, aha, idea), up: 7 * hop, slide: -76 * far, finger: idea > 0.6 && t < s.to - 0.2 };
  }

  // ---------- the stage ----------
  let FONT = 'sans-serif', wide = 0, k = 1, shown = null;
  const glide = (u, a = 0.24) => (u <= 0 ? 0 : u >= 1 ? 1 : u < a ? u * u / (2 * a * (1 - a)) : u > 1 - a ? 1 - (1 - u) * (1 - u) / (2 * a * (1 - a)) : (u - a / 2) / (1 - a));
  const pop = (t, from, to, quick = 0.4) => { const b = 1.6, back = (u) => 1 + (b + 1) * Math.pow(u - 1, 3) + b * (u - 1) * (u - 1); return t < from || t > to ? 0 : Math.min(back(clamp((t - from) / quick)), back(clamp((to - t) / (quick * 0.8)))); };

  // What happens where: the scenes, their places, and when the folding screen is up. It changes only with the size of the page.
  let plan = null;
  function prepare({ times: T, spots }) {
    const scenes = SCENES(T), X = (s) => clamp(spots[s.place] / k + BESIDE[s.place === 'press' ? 'both' : s.wear], 34, wide / k - (s.wear === 'both' ? 34 : 126)), middle = spots.middle / k;   // never beyond the edge of a small screen
    const changes = scenes.slice(1).map((next, n) => {  // the folding screen: where, when it stands there, and when the clothes change
      const old = scenes[n]; if (old.wear === next.wear) return null;
      const stays = old.place === next.place, spot = stays ? Math.max(45, (X(old) + X(next)) / 2) : middle;
      if (stays) return { spot, up: old.to - 0.1, change: old.to + 0.22, down: next.from + 0.02, old, next };
      if (old.place === 'middle') return { spot, up: old.to - 0.3, change: old.to + 0.05, leave: old.to + 0.45, down: old.to + 0.85, old, next };
      if (next.place === 'middle') return { spot, up: next.from - 0.75, change: next.from + 0.02, down: next.from + 0.3, old, next };
      const half = (next.from - old.to - STOP) / 2; return { spot, up: old.to + half - 0.7, change: old.to + half - 0.08, arrive: old.to + half, leave: old.to + half + STOP, down: old.to + half + STOP + 0.75, old, next };
    }).filter(Boolean);
    plan = { T, spots, scenes, X, middle, changes, work: scenes.filter((s) => s.wear !== 'both') };
  }

  // The moment t: the scene, where the figure is, and what it does
  function act(t) {
    const { T, scenes, X, middle, changes } = plan;
    let i = scenes.length - 1; while (i > 0 && t < scenes[i - 1].to) i--;
    const s = scenes[i], before = scenes[i - 1];
    let p, x;
    if (t >= s.from || !before) {
      p = s.does(t, s, T); x = X(s) + (p.slide || 0);
      const come = before ? part(t, s.from, s.from + 0.3) : 1, go = i < scenes.length - 1 ? 1 - part(t, s.to - 0.22, s.to) : 1, next = scenes[i + 1], way = (a, b) => (Math.abs(b - a) < 25 ? 1 : Math.sign(b - a));
      if (come < 1) p = { ...p, ...blend(stand(way(X(before), X(s))), p, come) };
      if (go < 1) p = { ...p, ...blend(stand(way(X(s), X(next))), p, go) };
    } else {
      const change = changes.find((q) => q.next === s), legs = [];
      if (change && change.arrive) legs.push([before.to, change.arrive, X(before) + (before.type ? ROLL : 0), middle], [change.leave, s.from, middle, X(s)]);
      else if (change && change.leave) legs.push([change.leave, s.from, middle, X(s)]);
      else legs.push([before.to, s.from, X(before) + (before.type ? ROLL : 0), X(s)]);
      const leg = legs.find((q) => t <= q[1]) || legs[legs.length - 1], [t0, t1, a, b] = leg, u = clamp((t - t0) / (t1 - t0)), far = Math.abs(b - a), speed = far / (t1 - t0), fast = part(speed, 130, 260);
      const steps = Math.max(1, Math.round(far / mix(38, 82, fast))), power = clamp(Math.min(u, 1 - u) / 0.16);
      x = mix(a, b, glide(u)); p = far < 25 ? stand(1) : run(Math.sign(b - a), 0.25 + glide(u) * steps / 2, power, fast);
      p.speed = u > 0 && u < 1 ? speed * Math.sign(b - a) : 0;
    }
    return { s, before, p, x };
  }

  function draw({ t, times: T, spots }) {
    if (!plan || plan.spots !== spots) prepare({ times: T, spots });
    const { scenes, X, changes, work } = plan, scene = act(t), { s, before, p } = scene;
    let x = scene.x;
    root.dispatchEvent(new CustomEvent('runner', { detail: { t, work, where: (q) => act(q).x * k, end: T.end } }));  // the wavefunction behind the cartoon follows
    kets(t);
    const now = changes.find((q) => t > q.up && t < q.down + 0.4), last = changes.filter((q) => t > q.change + 0.22).pop(), wear = last ? last.next.wear : scenes[0].wear;
    if (now && t > now.change && t < now.change + 0.45 && !p.speed) x += 2.6 * Math.sin(t * 40);  // busy behind the screen
    p.blink = (t + 1.3) % 3.7 < 0.12;

    // ---------- draw, from back to front ----------
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, canvas.width, canvas.height);
    c.setTransform(canvas.width / wide * k, 0, 0, canvas.width / wide * k, 0, canvas.height); c.lineCap = c.lineJoin = 'round';

    scenes.forEach((q, n) => {  // the furniture rises before the cartoon arrives, and sinks when it has gone
      if (q.wear === 'both') return;
      const first = n === 0, late = n === scenes.length - 1, same = scenes[n - 1] && scenes[n - 1].place === q.place, then = scenes[n + 1] && scenes[n + 1].place === q.place;
      const u = first && t < q.from + 1 ? 1 : pop(t, q.from - (same ? 0.35 : 0.65), late ? 1e9 : q.to + (then ? 0.42 : 0.6)); if (u <= 0) return;
      const fx = X(q);
      at(0, (1 - u) * 118, () => {
        if (q.does === deskwork) { const d = t < q.from ? deskwork(q.from, q) : deskwork(Math.min(t, q.to), q); chair(fx + d.slide); desk(fx + 4, d.written, plotOf(t, T, n), t * 4); }
        else { const d = labwork(clamp(t, q.from, q.to), q); bench(fx + 18, t * 3.1, n < 3 ? 3.4 : 1, signalsOf(t, T, q, n > 3), d.knob); }
      });
    });

    if (now) {  // clothes that are taken from the screen, or thrown over it, on their way behind it
      const g = garments(now, t); at(now.spot, 0, () => { c.beginPath(); c.rect(-60, -200, 120, 95); c.clip(); if (g.taken) at(0, -109 + g.taken.y, hung[g.taken.name]); if (g.thrown && !g.thrown.front) at(0, -109 + g.thrown.y, hung[g.thrown.name], g.thrown.angle); });
    }
    if (p.speed && Math.abs(p.speed) > 200) [0, 1, 2].forEach((n) => { const d = -Math.sign(p.speed), y = -36 - n * 24, from = x + d * (30 + 6 * chance(n + Math.floor(t * 14))); c.globalAlpha = 0.5; stroke([[from, y], [from + d * (10 + 12 * chance(n * 7 + Math.floor(t * 14))), y]], 2, GRAY); c.globalAlpha = 1; });

    const hands = figure({ ...p, x, wear });
    if (p.pen && (t >= s.from + 0.15 || !before) && t < s.to - 0.15) { const [u, v] = hands[0]; stroke([[u - 2, v + 5.5], [u + 4, v - 8.5]], 2.6, NEW); stroke([[u - 2, v + 5.5], [u - 1, v + 3.2]], 1.6); }
    if (p.sheets && p.sheets.show > 0.05) {
      const q = p.sheets, y = (n) => hands[n][1] - 7 * q.show;
      if (q.join < 0.97) { sheet(hands[0][0] - 3, y(0), -0.1, q.story, true, false); sheet(hands[1][0] + 3, y(1), 0.1, q.story, false, true); }
      else sheet(x, (hands[0][1] + hands[1][1]) / 2 - 8 - 9 * q.high, p.tilt * 0.5, q.story, true, true, 1.3);
      hands.forEach((h, n) => disc(h[0], h[1], 4.8, n ? BLUE : WHITE));
    }
    if (p.finger) { const [u, v] = hands[1]; stroke([[u + 0.5, v - 3], [u + 1.5, v - 9.5]], 6.6); stroke([[u + 0.5, v - 2], [u + 1.5, v - 9.5]], 2.6, BLUE); }

    // what comes to mind
    if (s.does === deskwork && s.ideas) s.ideas.forEach((q, n) => bulb(X(s) + 30 + 24 * n, -120, color(n ? 'model-b' : 'model-a'), pop(t, q, q + 1.5, 0.3)));
    if (s.does === compare) mark(x + 31, s.story === 'fits' ? -116 : -112, s.story === 'fits' ? '!' : '?', s.story === 'fits' ? NEW : INK, pop(t, s.from + 1.45, s.to - 0.15, 0.3));
    if (s.does === labwork) mark(x - 27, -112, '!', NEW, pop(t, s.wow, s.to - 0.1, 0.3));
    if (s.does === ponder) {
      thought(x, pop(t, s.from + 0.75, s.to - 0.1, 0.3), pop(t, s.from + 0.95, s.to, 0.4), part(t, T.shrink, T.shrink + 2.6), (t - T.shrink + 0.3) / 0.6);
      mark(x + 31, -112, '?', INK, pop(t, s.from + 0.35, s.to - 1.3, 0.3)); bulb(x + 37, -132, BLUE, pop(t, s.to - 1.15, s.to + 0.1, 0.3));
    }

    if (now) {
      const u = pop(t, now.up, now.down + 0.32, 0.34), g = garments(now, t);
      at(now.spot, (1 - u) * 122, () => { folding(0); if (g.hangs) at(0, -110, hung[g.hangs]); if (g.thrown && g.thrown.front) at(0, -110 + g.thrown.y, hung[g.thrown.name], g.thrown.angle); });
    }
  }

  // ---------- |ψ⟩ = α |theorist⟩ + β |experimentalist⟩ ----------
  // Each ket is filled as high as the probability to find that one: |α|² and |β|². Blue while both are possible, the other color once it is measured.
  const LETTERS = {
    psi: P('M161 441Q202 441 226 417T250 358Q250 338 218 252T187 127Q190 85 214 61Q235 43 257 37Q275 29 288 29H289L371 360Q455 691 456 692Q459 694 472 694Q492 694 492 687Q492 678 411 356Q329 28 329 27T335 26Q421 26 498 114T576 278Q576 302 568 319T550 343T532 361T524 384Q524 405 541 424T583 443Q602 443 618 425T634 366Q634 337 623 288T605 220Q573 125 492 57T329 -11H319L296 -104Q272 -198 272 -199Q270 -205 252 -205H239Q233 -199 233 -197Q233 -192 256 -102T279 -9Q272 -8 265 -8Q106 14 106 139Q106 174 139 264T173 379Q173 380 173 381Q173 390 173 393T169 400T158 404H154Q131 404 112 385T82 344T65 302T57 280Q55 278 41 278H27Q21 284 21 287Q21 299 34 333T82 404T161 441Z'),
    alpha: P('M34 156Q34 270 120 356T309 442Q379 442 421 402T478 304Q484 275 485 237V208Q534 282 560 374Q564 388 566 390T582 393Q603 393 603 385Q603 376 594 346T558 261T497 161L486 147L487 123Q489 67 495 47T514 26Q528 28 540 37T557 60Q559 67 562 68T577 70Q597 70 597 62Q597 56 591 43Q579 19 556 5T512 -10H505Q438 -10 414 62L411 69L400 61Q390 53 370 41T325 18T267 -2T203 -11Q124 -11 79 39T34 156ZM208 26Q257 26 306 47T379 90L403 112Q401 255 396 290Q382 405 304 405Q235 405 183 332Q156 292 139 224T121 120Q121 71 146 49T208 26Z'),
    beta: P('M29 -194Q23 -188 23 -186Q23 -183 102 134T186 465Q208 533 243 584T309 658Q365 705 429 705H431Q493 705 533 667T573 570Q573 465 469 396L482 383Q533 332 533 252Q533 139 448 65T257 -10Q227 -10 203 -2T165 17T143 40T131 59T126 65L62 -188Q60 -194 42 -194H29ZM353 431Q392 431 427 419L432 422Q436 426 439 429T449 439T461 453T472 471T484 495T493 524T501 560Q503 569 503 593Q503 611 502 616Q487 667 426 667Q384 667 347 643T286 582T247 514T224 455Q219 439 186 308T152 168Q151 163 151 147Q151 99 173 68Q204 26 260 26Q302 26 349 51T425 137Q441 171 449 214T457 279Q457 337 422 372Q380 358 347 358H337Q258 358 258 389Q258 396 261 403Q275 431 353 431Z')
  };
  const LOOKS = {  // the two in the kets, from the head to the chest
    theory: (t) => ({ ...BASE, handA: [-15, -44], handB: [9, -76], bendB: -1, look: [0.5, -0.5], tilt: -0.05 + 0.03 * Math.sin(t * 1.3) }),
    experiment: (t) => ({ ...BASE, handA: [-15, -44], handB: [15, -44], look: [0, 0.1], tilt: 0.05 + 0.03 * Math.sin(t * 1.3 + 2) })
  };
  const KETS = { wide: 322, tall: 84, half: 36, ket: 66, size: 0.86 };  // the size of the drawing, half the height of a ket and its width, and the size of the figures

  function kets(t) {
    if (!ket) return;
    const { work } = plan; let i = work.length - 1; while (i > 0 && t < work[i].from) i--;
    const s = work[i], seen = t <= s.to, open = !seen ? part(t, s.to, s.to + 0.5) : i ? 1 - part(t, s.from, s.from + 0.2) : 0;  // 1 when both are possible, 0 when one is measured
    const hit = seen && i ? 1 + 0.09 * Math.sin(Math.PI * clamp((t - s.from) / 0.4)) : 1;                                       // the measurement hits that ket
    const mid = KETS.tall / 2, { half, ket: w, size: k } = KETS, ends = (x, h, w) => P(`M${x} ${mid - h}h${w}l${0.36 * h} ${h}l${-0.36 * h} ${h}h${-w}Z`);
    const bracket = (x, h, w) => { stroke([[x, mid - h], [x, mid + h]], 2.6); stroke([[x + w, mid - h], [x + w + 0.36 * h, mid], [x + w, mid + h]], 2.6); };
    const letter = (name, x) => at(x, mid + 8, () => { c.fillStyle = INK; c.fill(LETTERS[name]); }, 0, 0.034, -0.034);
    const veil = (x, wide, u) => { c.globalAlpha = u; c.fillStyle = WHITE; c.fillRect(x, 0, wide, KETS.tall); c.globalAlpha = 1; };  // what is not found grows pale
    c = ket; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, board.width, board.height);
    c.setTransform(board.width / KETS.wide, 0, 0, board.height / KETS.tall, 0, 0); c.lineCap = c.lineJoin = 'round';
    letter('psi', 5); bracket(2, 22, 27); [-4, 4].forEach((y) => stroke([[47, mid + y], [60, mid + y]], 2.6));
    [['alpha', 'theory', 70, 100], ['beta', 'experiment', 209, 235]].forEach(([name, wear, x, u]) => {
      const mine = s.wear === wear, chance = mix(mine ? 1 : 0, 0.5, open), gone = 0.8 * (1 - open);
      if (wear === 'experiment') { stroke([[188, mid], [202, mid]], 2.6); stroke([[195, mid - 7], [195, mid + 7]], 2.6); }
      letter(name, x); veil(wear === 'theory' ? x - 6 : 186, wear === 'theory' ? 34 : 46, gone);
      at(u + w / 2, mid, () => at(-u - w / 2, -mid, () => {
        c.save(); c.clip(ends(u, half, w)); c.fillStyle = mine && open < 0.5 ? NEW : BLUE; c.fillRect(u, mid + half - 2 * half * chance, w + 20, 2 * half * chance);
        at(u + w / 2 + 2, mid - half + 140 * k, () => figure({ ...LOOKS[wear](t), x: 0, wear, blink: (t + (mine ? 0.4 : 1.9)) % 3.7 < 0.12 }), 0, k); c.restore();
        bracket(u, half, w);
      }), 0, mine ? hit : 1);
      if (!mine) veil(u - 2, w + 20, gone);
    });
    c = stage;
  }

  // What hangs over the folding screen: first the clothes that will be put on, then the ones that were taken off
  function garments({ change, old, next }, t) {
    const put = old.wear === 'both' ? null : next.wear === 'both' ? (old.wear === 'theory' ? 'experiment' : 'theory') : next.wear, off = next.wear === 'both' ? null : old.wear === 'both' ? (next.wear === 'theory' ? 'experiment' : 'theory') : old.wear;
    const a = clamp((t - change) / 0.22), b = clamp((t - change - 0.18) / 0.46), g = {};
    if (put && a <= 0) g.hangs = put;
    if (put && a > 0 && a < 1) g.taken = { name: put, y: a < 0.3 ? -20 * a : -6 + 95 * (a - 0.3) };
    if (off && b > 0 && b < 1) g.thrown = { name: off, y: mix(60, 0, b) - 4 * 42 * b * (1 - b) * (1 - 0.3 * b), angle: (1 - b) * (1 - b) * -1.4, front: b > 0.62 };
    if (off && b >= 1) g.hangs = off;
    return g;
  }

  // The computer of the theorist shows the same step as the graph below
  function plotOf(t, T, n) {
    return (w, h) => {
      stroke([[2, -h + 2], [2, -2], [w - 1.5, -2]], 1.1);
      const f = (u) => -3 - 11.5 * Math.pow(Math.sin(Math.PI * (0.08 + 0.72 * u)), 1.1), curve = (g, width, line, upTo = 1, dash) => { const pts = []; for (let u = 0; u <= upTo + 1e-6; u += 0.02) pts.push([2.6 + u * (w - 5), g(u)]); if (dash) c.setLineDash(dash); if (pts.length > 1) stroke(pts, width, line); c.setLineDash([]); };
      if (n === 0) {
        const open = part(t, T.band, T.band + 1.2); if (open) { c.beginPath(); [1, -1].forEach((q) => { for (let i = 0; i <= 25; i++) { const u = q > 0 ? i / 25 : 1 - i / 25; c.lineTo(2.6 + u * (w - 5), f(u) - q * open * (0.7 + 3.2 * u * u)); } }); c.fillStyle = SOFT; c.fill(); }
        curve(f, 1.5, INK, part(t, T.fit, T.fit + 2)); [0.06, 0.25, 0.44, 0.63, 0.82].forEach((u, i) => { if (t > T.first + i * 0.3) disc(2.6 + u * (w - 5), f(u) + [1.2, -1.6, 1.4, -1.2, 1][i], 1.2, INK, null); });
      } else if (n === 3) {
        const up = (u) => f(u) - 5 * u * u; curve((u) => up(u) - 1.6 * u, 1.7, color('model-a'), part(t, T.models + 1.2, T.models + 2.4), [3, 2.6]); curve((u) => up(u) + 1.9 * u, 2, color('model-b'), part(t, T.models + 2.6, T.models + 3.8), [0.1, 3]);
      } else if (n === 5) curve((u) => f(u) - 5 * u * u - 6 * Math.exp(-Math.pow((u - 0.36) / 0.045, 2)), 1.6, NEW, part(t, T.modify, T.modify + 1.4));
    };
  }

  // The computer of the experimentalist: the detector signal above, and the spectrum that it adds up to below
  function signalsOf(t, T, s, precise) {
    return (w, h) => {
      const n = precise ? 17 : 8, step = (w - 3) / n, grow = part(t, s.from - 0.3, precise ? T.bump + 0.3 : s.to - 0.2), pts = [];
      for (let u = 0; u <= w; u += 0.7) { const v = u * 0.1 + t * 2.2, slot = Math.floor(v), late = v - slot; pts.push([u, -h + 10 - (chance(slot * 13) > 0.25 ? 8 * chance(slot * 5 + 2) * Math.exp(-late * 4.5) * Math.min(1, late * 14) : 0)]); }
      stroke(pts, 1.1, WHITE);
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5) / n, bump = precise && Math.abs(u - 0.56) < 0.045, high = (3.5 + 9 * Math.pow(Math.sin(Math.PI * (0.1 + 0.68 * u)), 1.2) * (1 + (precise ? 0.02 : 0.16) * (chance(i * 9 + 4) - 0.5))) * grow + (bump ? 4 * grow : 0);
        c.fillStyle = bump && t > T.bump ? NEW : BLUE; c.fillRect(1.5 + i * step + step * 0.09, -1.4 - high, step * 0.82, high);
      }
    };
  }

  // ---------- size, and the story ----------
  function size() {
    const box = canvas.getBoundingClientRect(); if (!box.width) return;
    const dense = Math.min(window.devicePixelRatio || 1, 2.5);
    wide = box.width; k = box.height / TALL; FONT = getComputedStyle(canvas).fontFamily; plan = null;
    canvas.width = Math.round(box.width * dense); canvas.height = Math.round(box.height * dense);
    if (board) { const b = board.getBoundingClientRect(); board.width = Math.round(b.width * dense); board.height = Math.round(b.height * dense); }
  }
  const redraw = () => { size(); if (shown && wide) draw(shown); };
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  root.addEventListener('story', (e) => { shown = { ...e.detail }; if (still && shown.t === shown.times.fade - 1) shown.t = shown.times.next + 2; if (!wide) size(); if (wide) draw(shown); });
  if ('ResizeObserver' in window) new ResizeObserver(redraw).observe(canvas); else window.addEventListener('resize', redraw);
})();

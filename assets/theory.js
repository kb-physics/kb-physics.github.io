/* Charts that carry the theory of neutron beta decay into the Nab experiment.
   Natural units, energies in MeV. The formulas are the ones cited on the page. */
(function () {
  'use strict';
  // ---------- physics ----------
  const ME = 0.51099895, MP = 938.27209, MN = 939.56542, M = (MP + MN) / 2, ALPHA = 1 / 137.035999;
  const KAPPA = 3.7058901, LAMBDA = -1.2753, E0 = (MN * MN - MP * MP + ME * ME) / (2 * MN), TMAX = E0 - ME;
  const beta = (E) => Math.sqrt(1 - ME * ME / (E * E));
  const coefficients = (l) => { const n = 1 + 3 * l * l; return { a: (1 - l * l) / n, A: -2 * l * (1 + l) / n, B: -2 * l * (1 - l) / n }; };
  const li2 = (z) => { let s = 0; const n = 400; for (let i = 0; i < n; i++) { const x = (i + 0.5) / n * z; s -= Math.log(1 - x) / x * z / n; } return s; };
  // Coulomb attraction between electron and proton, nonrelativistic form
  const coulomb = (E) => { const x = 2 * Math.PI * ALPHA / beta(E); return x / (1 - Math.exp(-x)) - 1; };
  // Outer radiative correction to the rate (Sirlin)
  const photonRate = (E) => {
    const b = beta(E), A = Math.atanh(b), q = E0 - E;
    return ALPHA / Math.PI * (1.5 * Math.log(MP / ME) - 3 / 8 + 2 * (A / b - 1) * (Math.log(2 * q / ME) - 1.5 + q / (3 * E))
      - 2 / b * li2(2 * b / (1 + b)) + A / b * (1 + b * b + q * q / (12 * E * E) - 2 * A));
  };
  // Radiative correction to a, relative
  const photonA = (E) => {
    const b = beta(E), A = Math.atanh(b), q = (E0 - E) / E;
    return ALPHA / Math.PI * (2 / 3 * q * (1 + q / 8) * (1 - b * b) / (b * b) * (A / b - 1) - q * q / 12 + (1 - b * b) / b * A);
  };
  // Proton recoil and weak magnetism, to first order in 1/M
  const recoilRate = (E, l) => { const k = l - (KAPPA + 1); return (-2 * l * k * (E0 + ME * ME / E) + (10 * l * l - 4 * (KAPPA + 1) * l + 2) * E) / (M * (1 + 3 * l * l)); };
  const recoilA = (E, l) => {
    const a = coefficients(l).a, n = M * (1 + 3 * l * l);
    return (2 * l * (l - KAPPA - 1) * E0 - 4 * l * (3 * l - KAPPA - 1) * E) / (n * a) - recoilRate(E, l);
  };
  if (typeof module !== 'undefined') { module.exports = { ME, E0, coulomb, photonRate, photonA, recoilRate, recoilA, coefficients, beta }; return; }
  if (!document.getElementById('theory-charts')) return;

  // ---------- drawing ----------
  const NS = 'http://www.w3.org/2000/svg', INK = 'var(--ink)', COULOMB = 'var(--coulomb)', PHOTONS = 'var(--photons)', RECOIL = 'var(--recoil)';
  const make = (tag, attrs, parent, words) => {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (words !== undefined) n.textContent = words;
    if (parent) parent.appendChild(n);
    return n;
  };
  const minus = (s) => String(s).replace('-', '−');
  const line = (pts) => 'M' + pts.map((p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L');

  // A chart frame that redraws at the width it is given, so its words keep their size
  function chart(id, height, x, y, draw, hover) {
    const box = document.getElementById(id); if (!box) return () => {};
    const svg = make('svg', { role: 'img', 'aria-label': box.dataset.label }, box);
    const tip = document.createElement('p'); tip.className = 'chart-tip'; tip.setAttribute('aria-hidden', 'true'); if (hover) box.appendChild(tip);
    let g, W = 0, cross;
    const m = { l: y.left || 56, r: 20, t: 12, b: 46 };
    const X = (v) => m.l + (v - x.min) / (x.max - x.min) * (W - m.l - m.r), Y = (v) => height - m.b - (v - y.min) / (y.max - y.min) * (height - m.t - m.b);
    function render() {
      W = Math.max(260, box.clientWidth);
      svg.setAttribute('viewBox', '0 0 ' + W + ' ' + height); svg.setAttribute('width', W); svg.setAttribute('height', height);
      if (g) g.remove();
      g = make('g', {}, svg);
      y.ticks.forEach((v) => { make('line', { x1: m.l, x2: W - m.r, y1: Y(v), y2: Y(v), class: 'grid' }, g); make('text', { x: m.l - 8, y: Y(v) + 5, 'text-anchor': 'end' }, g, minus(y.format(v))); });
      x.ticks.forEach((v) => make('text', { x: X(v), y: height - m.b + 20, 'text-anchor': 'middle' }, g, x.format ? x.format(v) : v));
      make('text', { x: m.l + (W - m.l - m.r) / 2, y: height - 4, 'text-anchor': 'middle' }, g, x.label);
      draw(g, X, Y, W);
      cross = make('line', { y1: m.t, y2: height - m.b, stroke: INK, 'stroke-width': 1, visibility: 'hidden' }, g);
    }
    if (hover) {
      const leave = () => { cross.setAttribute('visibility', 'hidden'); tip.textContent = ''; };
      svg.addEventListener('pointermove', (e) => {
        const r = svg.getBoundingClientRect(), v = x.min + ((e.clientX - r.left) - m.l) / (W - m.l - m.r) * (x.max - x.min);
        if (v < x.min || v > x.max) return leave();
        cross.setAttribute('x1', X(v)); cross.setAttribute('x2', X(v)); cross.setAttribute('visibility', 'visible'); tip.textContent = hover(v);
      });
      svg.addEventListener('pointerleave', leave);
    }
    if ('ResizeObserver' in window) new ResizeObserver(() => { if (Math.max(260, box.clientWidth) !== W) render(); }).observe(box); else window.addEventListener('resize', render);
    render();
    return render;
  }
  const keV = { min: 0, max: 800, ticks: [0, 200, 400, 600, 800], label: 'Electron kinetic energy (keV)' };
  const curve = (g, X, Y, f, from, to, attrs) => {
    const pts = [];
    for (let i = 0; i <= 160; i++) { const T = from + (to - from) * i / 160; pts.push([X(T), Y(f(T / 1000 + ME))]); }
    return make('path', Object.assign({ d: line(pts), fill: 'none', 'stroke-width': 2.5, 'stroke-linejoin': 'round' }, attrs), g);
  };
  const END = TMAX * 1000;

  // How each correction changes the decay rate
  const pc = (v) => minus((100 * v).toFixed(2)) + '%';
  chart('chart-rate', 300, keV, { min: -0.01, max: 0.08, ticks: [0, 0.02, 0.04, 0.06, 0.08], format: (v) => (v * 100).toFixed(0) + '%' }, (g, X, Y) => {
    let lo = 1; while (coulomb(lo / 1000 + ME) > 0.08) lo += 1;
    curve(g, X, Y, coulomb, lo, END, { stroke: COULOMB });
    curve(g, X, Y, photonRate, 1, END - 6, { stroke: PHOTONS });
    curve(g, X, Y, (E) => recoilRate(E, LAMBDA), 1, END, { stroke: RECOIL });
    [['Coulomb attraction', 330, 0.0375], ['Photons', 330, 0.0195], ['Recoil and weak magnetism', 120, -0.0062]].forEach((q) => make('text', { x: X(q[1]), y: Y(q[2]), class: 'name' }, g, q[0]));
  }, (T) => { if (T < 2 || T > END - 2) return ''; const E = T / 1000 + ME; return Math.round(T) + ' keV: Coulomb ' + pc(coulomb(E)) + ', photons ' + pc(photonRate(E)) + ', recoil ' + pc(recoilRate(E, LAMBDA)); });

  // The coefficient a, term by term
  const tree = coefficients(LAMBDA).a, aPhoton = (E) => tree * (1 + photonA(E)), aFull = (E) => tree * (1 + photonA(E) + recoilA(E, LAMBDA));
  chart('chart-a', 300, keV, { min: -0.114, max: -0.105, ticks: [-0.114, -0.112, -0.11, -0.108, -0.106], format: (v) => v.toFixed(3), left: 66 }, (g, X, Y) => {
    const up = [], dn = [];
    for (let i = 0; i <= 80; i++) { const T = 1 + (END - 1) * i / 80, a = aFull(T / 1000 + ME); up.push([X(T), Y(a * 1.001)]); dn.unshift([X(T), Y(a * 0.999)]); }
    make('path', { d: line(up.concat(dn)) + 'Z', fill: RECOIL, opacity: 0.28 }, g);
    curve(g, X, Y, () => tree, 1, END, { stroke: INK, 'stroke-dasharray': '6 5', 'stroke-width': 2 });
    curve(g, X, Y, aPhoton, 1, END, { stroke: PHOTONS });
    curve(g, X, Y, aFull, 1, END, { stroke: RECOIL, 'stroke-width': 2 });
    [['W exchange alone', 470, -0.10635, 'start'], ['with photons', 470, -0.10716, 'start'], ['with photons and recoil', 20, -0.1122, 'start']].forEach((q) => make('text', { x: X(q[1]), y: Y(q[2]), 'text-anchor': q[3], class: 'name' }, g, q[0]));
  }, (T) => { if (T < 2 || T > END - 2) return ''; const E = T / 1000 + ME; return minus(Math.round(T) + ' keV: a = ' + aFull(E).toFixed(4) + ', against ') + minus(tree.toFixed(4)) + ' for W exchange alone'; });

  // ---------- from theory to what Nab records ----------
  const lam = document.getElementById('set-lambda'), en = document.getElementById('set-energy'), out = (id, s) => { const e = document.getElementById(id); if (e) e.textContent = s; };
  const seen = [];
  const span = (E) => { const p = E * beta(E), q = E0 - E; return [(p - q) * (p - q), (p + q) * (p + q)]; };
  const P2 = [0, 0.5, 1, 1.5];
  const drawDrop = chart('chart-drop', 330, keV, { min: 0, max: 1.5, ticks: P2, format: (v) => v.toFixed(1), left: 44 }, (g, X, Y) => {
    const n = 78, top = 0.36, lowEdge = [], highEdge = [];
    const clip = make('path', {}, make('clipPath', { id: 'drop-shape' }, g)), fill = make('g', { 'clip-path': 'url(#drop-shape)', 'shape-rendering': 'crispEdges' }, g);
    for (let i = 0; i < n; i++) {
      const T = END * (i + 0.5) / n, E = T / 1000 + ME, s = [span(Math.min(E0, E + 0.005)), span(Math.max(ME, E - 0.005))].reduce((u, v) => [Math.min(u[0], v[0]), Math.max(u[1], v[1])]), w = E * (E0 - E), x0 = Math.round(X(END * i / n));
      make('rect', { x: x0, width: Math.round(X(END * (i + 1) / n)) - x0, y: Y(s[1]), height: Y(s[0]) - Y(s[1]), fill: INK, opacity: (0.465 * w / top).toFixed(3) }, fill);
    }
    for (let i = 0; i <= 120; i++) { const T = END * (i / 120) * (i / 120), s = span(Math.min(E0, T / 1000 + ME + 1e-9)); highEdge.push([X(T), Y(s[1])]); lowEdge.unshift([X(T), Y(s[0])]); }
    clip.setAttribute('d', line(highEdge.concat(lowEdge)) + 'Z');
    make('path', { d: line(highEdge.concat(lowEdge)) + 'Z', fill: 'none', stroke: INK, 'stroke-width': 2 }, g);
    const s = span(+en.value / 1000 + ME), x = X(+en.value);
    make('line', { x1: x, x2: x, y1: Y(s[0]), y2: Y(s[1]), stroke: '#fff', 'stroke-width': 7 }, g);
    make('line', { x1: x, x2: x, y1: Y(s[0]), y2: Y(s[1]), stroke: INK, 'stroke-width': 3 }, g);
    seen.forEach((q, i) => make('circle', { cx: X(q.Te), cy: Y(q.p2), r: i === seen.length - 1 ? 7 : 4.5, fill: '#fff', stroke: INK, 'stroke-width': 2 }, g));
  });
  const drawSlice = chart('chart-slice', 330, { min: 0, max: 1.5, ticks: P2, format: (v) => v.toFixed(1), label: 'Proton momentum squared (MeV²/c²)' }, { min: 0.88, max: 1.12, ticks: [0.9, 1, 1.1], format: (v) => v.toFixed(1), left: 44 }, (g, X, Y) => {
    const E = +en.value / 1000 + ME, s = span(E), b = beta(E), draw = (l, attrs) => { const a = coefficients(l).a; make('path', Object.assign({ d: line([[X(s[0]), Y(1 - a * b)], [X(s[1]), Y(1 + a * b)]]), fill: 'none' }, attrs), g); };
    [[s[0], 'Back to back', 'start'], [s[1], 'Same way', 'end']].forEach((q) => {
      make('line', { x1: X(q[0]), x2: X(q[0]), y1: Y(1.105), y2: Y(0.88), stroke: INK, 'stroke-dasharray': '3 4' }, g);
      make('text', { x: X(q[0]) + (q[2] === 'start' ? 6 : -6), y: Y(0.888), 'text-anchor': q[2] }, g, q[1]);
    });
    draw(LAMBDA, { stroke: INK, 'stroke-width': 2, 'stroke-dasharray': '6 5' });
    draw(+lam.value, { stroke: INK, 'stroke-width': 4 });
  });
  function update() {
    const l = +lam.value, c = coefficients(l);
    out('out-lambda', minus(l.toFixed(3))); out('out-energy', en.value + ' keV');
    out('out-a', minus(c.a.toFixed(4))); out('out-A', minus(c.A.toFixed(4))); out('out-B', minus(c.B.toFixed(4)));
    drawDrop(); drawSlice();
  }
  lam.addEventListener('input', update); en.addEventListener('input', update); update();

  // Each decay that finishes in the animation above lands on the teardrop below it
  document.addEventListener('nab:event', (e) => {
    seen.push(e.detail); if (seen.length > 40) seen.shift();
    out('out-count', seen.length === 1 ? 'One decay from the animation above has landed here.' : 'The last ' + seen.length + ' decays from the animation above have landed here.');
    drawDrop();
  });
})();

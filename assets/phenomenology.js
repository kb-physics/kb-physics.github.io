/* The moving picture on the welcome page: how phenomenology joins theory and experiment, told with one spectrum.

   1. Left: a smooth curve is fitted to data with large error bars, and an error band opens around it. THEORY on the left.
   2. Left to right: the energy range is extended. The band grows quickly there, and the existing theory/model still misses the new data.
      EXPERIMENT on the right comes in with the new data, and PHENOMENOLOGY in the middle when the two are compared.
   3. Right: New Model A and New Model B fit the new data. THEORY on the right.
   4. Right to left: new data arrive with high precision. Their error bars are small, so a small bump shows. EXPERIMENT on the left.
   5. The whole range: one modified theoretical model fits the bump, with a smaller error band. Beyond the old range the band
      grows quickly again, but this time it captures the new data. THEORY on the left, then PHENOMENOLOGY in the middle.
   6. Right: arrows press on that band. It shrinks to what the next studies can reach when they fit the extended data as well.

   The parts are three ranges of the energy. None of them belongs to theory or to experiment for good: a name comes in
   with what happens there, and leaves when that is over (TAGS).

   Everything here is made up to show the idea, but it follows the rules of real data. All three experiments measure
   the same spectrum. Error bars grow with the square root of the rate, and points scatter as far as their error bars say.
   The error bands are not drawn by hand: `propagate` calculates them from the error bars. Bars and bands show one standard deviation.
   Change SHAPES, TIMES or TAGS to change the picture.
   The captions are in index.html. The colors are at the top of style.css. The cartoon on top of the graph is in life-cycle.js. */
(function () {
  'use strict';
  const root = document.getElementById('meeting');
  if (!root) return;

  // ---------- SHAPES ----------
  // Heights are parts of the graph's height. The bump's place and width are parts of the left column.
  const TOP = 0.66;        // the top of the existing model's curve, in the middle column
  const MISSED = 0.42;     // how far the new data end up above the existing model
  const SPREAD = 0.034;    // how far the two new models end up on either side of the new data
  const BUMP = { at: 4 / 7, width: 0.03, height: 0.2 };
  const ERROR = { first: 0.1, extended: 0.056, precise: 0.0326 };  // error bars at the top of the spectrum, half their length
  const MISSING = { powers: [5, 6, 7, 8, 9, 10, 11, 12], size: 0.1 };  // what the models leave out: higher powers of the energy, each about this large at the right end
  const NEW_MODELS = [
    { name: 'New Model A', color: 'var(--model-a)', width: 3, dash: '11 8', side: 1 },
    { name: 'New Model B', color: 'var(--model-b)', width: 4, dash: '0.1 8.5', side: -1 }
  ];
  const OLD = ['Existing', 'theory/model'], MODIFIED = ['Modified', 'theoretical model'];  // on two lines where room is short

  // ---------- TIMES, in seconds of the story ----------
  // Each sentence stays for 10 seconds or more, about 115 words per minute, so that people can read it and look at the graph too
  const SPEED = 0.75;      // how fast the story is told: 1 is a second of the story per second, less gives more time to read
  const TIMES = { first: 0.3, fit: 2.1, band: 4.6, extend: 8.2, misses: 11.6, models: 18.3, arrive: 26, bump: 31, modify: 33.3, next: 43.3, shrink: 46.1, fade: 52.9, end: 53.9 };
  const CAPTIONS = [0, 7.4, 17.4, 25, 32.4, 42.5];  // when each sentence comes: a little before the graph starts to show it
  const TAGS = [  // the names of the parts: each comes in with the first curve or point that it stands for
    { word: 'Theory', place: 'left', from: TIMES.fit + 0.1, to: TIMES.models - 1 },
    { word: 'Experiment', place: 'right', from: TIMES.extend + 1.6, to: TIMES.models - 1 },
    { word: 'Phenomenology', place: 'middle', from: TIMES.misses, to: TIMES.models - 1 },
    { word: 'Theory', place: 'right', from: TIMES.models + 0.8, to: TIMES.modify - 1.2 },
    { word: 'Experiment', place: 'left', from: TIMES.arrive + 2.1, to: TIMES.modify - 1.2 },
    { word: 'Theory', place: 'left', from: TIMES.modify + 0.1, to: TIMES.end },
    { word: 'Phenomenology', place: 'middle', from: TIMES.modify + 1.5, to: TIMES.end }
  ];

  // ---------- helpers ----------
  const NS = 'http://www.w3.org/2000/svg', INK = 'var(--ink)', NEW = 'var(--new)', PAPER = 'var(--paper)';
  const svg = root.querySelector('svg'), left = root.querySelector('.meet-left'), right = root.querySelector('.meet-right');
  const captions = Array.from(root.querySelectorAll('.story li')), playButton = document.getElementById('story-play'), againButton = document.getElementById('story-again');
  const set = (nodes, attrs) => [].concat(nodes).forEach((n) => { for (const k in attrs) { const v = String(attrs[k]); if (n.now[k] !== v) { n.now[k] = v; n.setAttribute(k, v); } } });
  const make = (tag, attrs, parent, words) => {
    const n = document.createElementNS(NS, tag); n.now = {};
    if (words !== undefined) n.textContent = words;
    set(n, attrs); parent.appendChild(n); return n;
  };
  const part = (t, from, to) => { const u = Math.min(1, Math.max(0, (t - from) / (to - from))); return u * u * (3 - 2 * u); };
  const clamp = (v, low, high) => Math.min(high, Math.max(low, v));
  const range = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);
  const line = (pts) => 'M' + pts.map((p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L');
  const bend = (P, u) => [0, 1].map((k) => (1 - u) * (1 - u) * P[0][k] + 2 * u * (1 - u) * P[1][k] + u * u * P[2][k]);

  // The points scatter by chance, but the same way in every play, so that the points and curves are always the same
  const SEED = 11;
  let seed;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const normal = () => Math.sqrt(-2 * Math.log(random())) * Math.cos(2 * Math.PI * random());

  // Error propagation. A model is a sum of terms with unknown strengths. The data limit the strengths, `size` is how large one can be
  // before any data (nothing: no limit), and what the data leave open makes the band. The result is half the band's height at an energy v.
  function propagate(terms, data) {
    const n = terms.length, M = terms.map((p, i) => terms.map((q, j) => data.reduce((s, d) => s + p.f(d.v) * q.f(d.v) / (d.err * d.err), i === j && p.size ? 1 / (p.size * p.size) : 0)).concat(terms.map((q, j) => +(i === j))));
    for (let i = 0; i < n; i++) {  // the inverse matrix, column by column
      let top = i; for (let j = i + 1; j < n; j++) if (Math.abs(M[j][i]) > Math.abs(M[top][i])) top = j;
      [M[i], M[top]] = [M[top], M[i]];
      const lead = M[i][i]; M[i] = M[i].map((q) => q / lead);
      for (let j = 0; j < n; j++) if (j !== i) { const w = M[j][i]; M[j] = M[j].map((q, k) => q - w * M[i][k]); }
    }
    return (v) => { const f = terms.map((q) => q.f(v)); let s = 0; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) s += f[i] * M[i][n + j] * f[j]; return Math.sqrt(Math.max(0, s)); };
  }

  // ---------- drawing ----------
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let G, el;

  function layout() {
    const box = svg.getBoundingClientRect(), W = box.width, H = box.height;
    if (!W || !H) return;
    const xa = left.getBoundingClientRect().right - box.left, xb = right.getBoundingClientRect().left - box.left;
    const side = parseFloat(getComputedStyle(root.querySelector('.meet-story')).paddingLeft), wide = W > 1023, phone = W < 560;
    svg.replaceChildren(); seed = SEED;
    const probe = make('text', { class: 'tag' }, svg, 'T'), big = parseFloat(getComputedStyle(probe).fontSize), top = phone ? 14 : 20;  // the names: their size, and the space above them
    probe.remove();
    const longest = make('text', { class: 'name' }, svg, wide ? MODIFIED[1] : NEW_MODELS[0].name), size = parseFloat(getComputedStyle(longest).fontSize), z = phone ? 1 : size / 15, room = longest.getComputedTextLength() + 12;
    longest.remove();
    const x0 = side + 1, x1 = W - side - (wide ? room : 2), y0 = H - 34, y1 = top + 1.05 * big + 30;
    const X = (v) => x0 + v * (x1 - x0), Y = (h) => y0 - h * (y0 - y1), at = (x) => (x - x0) / (x1 - x0);
    const a = at(xa), b = at(xb), p = a + (b - a) / 4;

    // The curves. The energy runs from 0 to 1 over the whole graph, with the top of the spectrum at p.
    const foot = 0.09, end = 1.14, n = 1.3, m = n * (end - p) / (p + foot);
    const existing = (v) => TOP * Math.pow((v + foot) / (p + foot), n) * Math.pow((end - v) / (end - p), m);
    // Where the middle column begins, the new data and the new models start to leave the existing one. All of them start off along the same curve.
    const beyond = (v) => Math.max(0, (v - a) / (1 - a)), measured = (v) => { const u = beyond(v); return existing(v) + MISSED * u * u * (2.6 - 1.6 * u); };
    const proposed = NEW_MODELS.map((q) => (v) => measured(v) + q.side * SPREAD * part(beyond(v), 0, 0.8));
    const half = Math.max(BUMP.width * a, 6.5 / (x1 - x0)), bump = (v) => BUMP.height / (1 + Math.pow((v - BUMP.at * a) / half, 2));
    G = { a, X, x0, x1, existing };

    // The measurements: where they are, and their error bars. `real` is the spectrum behind all of them.
    const tall = y0 - y1, small = phone ? 2 : 3 * z, real = (v) => measured(v) + bump(v);
    const planned = (places, size, least = 0) => places.map((v) => ({ v, err: Math.max(size * Math.sqrt(real(v) / TOP), least) }));
    const places = (from, to, k) => range(0, k - 1, k - 1 || 1).slice(0, k).map((i) => at(from + (i + 0.5) * (to - from) / k));
    const gap = Math.max(21, (x1 - x0) / 23), many = (from, to) => places(from, to, Math.max(1, Math.round((to - from) / gap)));
    const every = Math.max(7, (xa - x0) / 36), spots = range(-60, 60, 120).map((i) => BUMP.at * a + i * every / (x1 - x0)).filter((v) => X(v) > x0 + 3 && X(v) < xa - 3);
    const plan = { first: planned(places(x0, xa, 7), ERROR.first), extended: planned(many(xa, xb).concat(many(xb, x1)), ERROR.extended), precise: planned(spots, ERROR.precise, (small + 2.5) / tall) };

    // The error bands. Both models are fitted in the old range, the existing one to the first data and the modified one to the precise data,
    // and then extended to higher energy. These data cannot hold them there: the missing terms grow with the energy, and the new term is open
    // by half the distance between New Model A and New Model B. The next studies fit the extended data as well, so their band is smaller.
    const missing = MISSING.powers.map((k) => ({ f: (v) => MISSING.size * Math.pow(v, k), size: 1 }));
    const open = { f: (v) => (proposed[0](v) - proposed[1](v)) / 2, size: 1 };
    const oldBand = propagate([{ f: existing }, ...missing], plan.first);
    const modified = [{ f: existing }, { f: bump }, open, ...missing], newBand = propagate(modified, plan.precise), nextBand = propagate(modified, plan.precise.concat(plan.extended));

    // The points scatter around the spectrum. `fair` turns down the odd draw that would blur the story.
    const measure = (plans, fair, rate = real) => {
      let points;
      for (let i = 0; i < 1000; i++) { points = plans.map(({ v, err }) => ({ v, err, h: rate(v) + err * normal() })); if (fair(points)) break; }
      return points;
    };
    const misses = (points, f) => points.map((q) => (q.h - f(q.v)) / q.err), add = (list) => list.reduce((s, q) => s + q, 0);
    const misfit = (points, f) => add(misses(points, f).map((q) => q * q)) / points.length, worst = (points, f) => Math.max(...misses(points, f).map(Math.abs));

    // Two copies of everything that crosses the columns: dark lines on the first two columns, light lines on the dark one
    const clip = (id, attrs) => make('rect', attrs, make('clipPath', { id }, svg));
    clip('meet-light', { x: 0, y: 0, width: xb, height: H }); clip('meet-dark', { x: xb, y: 0, width: W - xb, height: H });
    const wipe = (id, from) => clip(id, { x: from, y: 0, width: 0, height: H });
    const light = make('g', { 'clip-path': 'url(#meet-light)', color: INK }, svg), dark = make('g', { 'clip-path': 'url(#meet-dark)', color: '#fff' }, svg);
    const layer = () => [make('g', {}, light), make('g', {}, dark)];
    const pair = (tag, attrs, parents, words) => parents.map((g) => make(tag, attrs, g, words));
    const base = layer(), curves = layer(), dots = layer(), names = layer();
    el = { fading: [curves, dots, names].flat() };
    const around = (places, f, width, open) => (open ? line(places.map((v, i) => [X(v), Y(f(v) + open * width[i])]).concat(places.map((v, i) => [X(v), Y(Math.max(0, f(v) - open * width[i]))]).reverse())) + 'Z' : '');

    // axes
    el.front = wipe('meet-front', 0);
    const ticks = range(x0, x1, Math.round((x1 - x0) / 70)).slice(1).map((x) => `M${x.toFixed(1)} ${y0}v-6`).join('') + range(y0, y1, 4).slice(1).map((y) => `M${x0} ${y.toFixed(1)}h6`).join('');
    pair('path', { d: `M${x0} ${y1}V${y0}H${x1}` + ticks, fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'square', 'clip-path': 'url(#meet-front)' }, base);
    make('text', { x: x0, y: y1 - 10 }, base[0], 'Rate');
    el.energy = pair('text', { y: y0 + size + 8, 'text-anchor': 'end' }, base, 'Energy');
    el.unseen = make('g', {}, base[1]); (phone ? ['Not measured', 'yet'] : ['Not measured yet']).forEach((line, i) => make('text', { x: (xb + W - (phone ? 0 : side)) / 2, y: Y(0.42) + 1.3 * size * i, 'text-anchor': 'middle', class: 'soft' }, el.unseen, line));

    // the existing model, and the bands behind all lines
    const all = range(0, 1, 220), fine = all.concat(range(a * (BUMP.at - 0.4), a * (BUMP.at + 0.4), 200)).sort((q, r) => q - r), oldWidth = all.map(oldBand), newWidth = fine.map(newBand), nextWidth = fine.map(nextBand);
    el.oldBand = curves.map((g, i) => make('path', { fill: 'currentColor', opacity: i ? 0.27 : 0.18, 'clip-path': 'url(#meet-old)' }, g));
    [el.newBand, el.nextBand] = [0, 1].map(() => curves.map((g) => make('path', { fill: NEW, 'clip-path': 'url(#meet-modified)' }, g)));
    el.old = pair('path', { fill: 'none', stroke: 'currentColor', 'stroke-width': 2.6, 'stroke-linejoin': 'round', 'clip-path': 'url(#meet-old)' }, curves);
    el.oldWipe = wipe('meet-old', x0 - 2); el.drawOld = (f, open) => { set(el.old, { d: line(all.map((v) => [X(v), Y(f(v))])) }); set(el.oldBand, { d: around(all, f, oldWidth, open) }); };

    // the new models
    el.proposed = NEW_MODELS.map((q, i) => {
      const f = proposed[i], d = line(range(a, 1, 160).map((v) => [X(v), Y(f(v))])), w = wipe('meet-new-' + i, X(a) - 3);
      const look = { d, fill: 'none', 'stroke-dasharray': q.dash, 'stroke-linecap': 'round', 'clip-path': `url(#meet-new-${i})` };
      return { wipe: w, f, lines: [make('path', { ...look, stroke: INK, 'stroke-width': 3 }, curves[0]), make('path', { ...look, stroke: q.color, 'stroke-width': q.width }, curves[1])] };
    });

    // the modified model: one curve for all the data
    el.modified = curves.map((g, i) => make('path', { fill: 'none', stroke: 'currentColor', 'stroke-width': i ? 3 : 2.4, 'stroke-linejoin': 'round', 'clip-path': 'url(#meet-modified)' }, g));
    el.modifiedWipe = wipe('meet-modified', x0 - 2);
    el.drawModified = (g, open) => { const f = (v) => measured(v) + g * bump(v); set(el.modified, { d: line(fine.map((v) => [X(v), Y(f(v))])) }); set(el.newBand, { d: around(fine, f, newWidth, open) }); };
    el.drawNext = (u) => set(el.nextBand, { d: around(fine, real, newWidth.map((q, i) => q + (nextWidth[i] - q) * u), u) });

    // points
    const dot = (parents, r, look, size, cap, thick) => {
      const g = pair('g', { visibility: 'hidden' }, parents);
      const err = pair('path', { d: `M0 ${-size}V${size}M${-cap} ${-size}H${cap}M${-cap} ${size}H${cap}`, stroke: 'currentColor', 'stroke-width': thick, fill: 'none' }, g);
      return { g, err, disc: pair('circle', { r, ...look }, g), r };
    };
    // The first steps are so wide that the bump is spread over two of them. The curve is the best fit: the points lean neither up, down nor to one side.
    const step = a / 7, area = (v) => BUMP.height * half * Math.atan((v - BUMP.at * a) / half), coarse = (v) => existing(v) + (area(v + step / 2) - area(v - step / 2)) / step;
    const fitted = (points) => { const z = misses(points, existing), m = misfit(points, existing); return Math.abs(add(z)) < 1 && Math.abs(add(z.map((q, i) => q * (i - 3)))) < 2 && m > 0.45 && m < 1 && worst(points, existing) < 1.8; };
    el.first = measure(plan.first, fitted, coarse).map((q) => {
      const d = dot([dots[0]], phone ? 4 : 5.5 * z, { fill: PAPER, stroke: INK, 'stroke-width': 2.5 * z }, q.err * tall, phone ? 4 : 6 * z, 2 * z);
      d.at = [X(q.v), Y(q.h)]; return d;
    });
    el.gaps = make('g', { stroke: NEW, 'stroke-width': phone ? 4 : 6 * z }, dots[1]);
    // Both new models fit equally well, and every error bar reaches the band of the modified model
    const reach = plan.extended.map((q) => q.err + newBand(q.v));
    const both = (points) => { const [m, n] = proposed.map((f) => misfit(points, f)); return Math.min(m, n) > 0.6 && Math.max(m, n) < 1.4 && Math.abs(m - n) * points.length < 4 && points.every((q, i) => Math.abs(q.h - real(q.v)) < reach[i]); };
    el.extended = measure(plan.extended, both).map(({ v, err, h }) => {
      const d = dot([dots[X(v) < xb ? 0 : 1]], phone ? 3.4 : 5 * z, { fill: 'currentColor' }, err * tall, phone ? 3 : 4.5 * z, 2 * z);
      d.v = v; d.at = [X(v), Y(h)];
      if (X(v) > xb && h - err > existing(v) + oldBand(v)) make('path', { d: `M${d.at[0]} ${d.at[1]}V${Y(existing(v) + oldBand(v))}` }, el.gaps);
      return d;
    });

    // The way of the precise points: along the lower arrow into the left column. They start in the middle, because at that moment the right column stands for theory.
    const cx = (xa + xb) / 2, low = Y(0.43), arch = phone ? 32 : 46, back = [[xb, low], [cx, low + arch], [xa, low]];
    const exact = (points) => { const m = misfit(points, real); return m > 0.75 && m < 1.25 && worst(points, real) < 2.4; };
    el.precise = measure(plan.precise, exact).map(({ v, err, h }, i) => {
      const d = dot(dots, small, { fill: 'currentColor', stroke: 'currentColor', 'stroke-width': phone ? 1.2 : 1.8 * z }, err * tall, phone ? 2 : 3 * z, phone ? 1.2 : 1.8 * z);
      d.at = [X(v), Y(h)]; d.top = Y(h + err);
      d.off = [-(phone ? 8 : 30) * random(), (phone ? 14 : 22) * (random() - 0.5)];
      d.high = bump(v) > 0.18 * BUMP.height; d.ring = make('circle', { fill: 'none', stroke: INK, 'stroke-width': 2, opacity: 0 }, d.g[0]);
      d.way = route(back, d.at); d.s = TIMES.arrive + i * 2.7 / spots.length; return d;
    });

    // names
    const h = size + 3, text = (g, x, y, anchor, lines) => lines.forEach((words, i) => make('text', { x, y: y + i * h, 'text-anchor': anchor, class: 'name' }, g, words));
    const name = (g, x, y, anchor, lines) => { const n = make('g', { opacity: 0 }, g); text(n, x, y, anchor, lines); return n; };
    const v1 = a * BUMP.at, old = phone ? OLD : [OLD.join(' ')], foot1 = y0 - (phone ? 0.05 * tall : Math.min(15 * z, 0.055 * tall)) - old.length * h;
    el.oldName = make('g', { opacity: 0 }, names[0]);
    text(el.oldName, X(v1), foot1, 'middle', old);
    el.bandName = name(el.oldName, X(v1), foot1 + old.length * h, 'middle', ['and its error band']);
    const beside = xa - X(v1) - el.oldName.getBBox().width / 2, right1 = phone ? Math.min(0, beside - 4) : clamp(beside - 10, 0, 0.1 * (xa - x0));  // a little to the right, where the points are farther above it. On phones it only has to stay in its column
    make('path', { d: `M${X(v1)} ${foot1 - size}V${Y(existing(v1 + right1 / (x1 - x0))) + 6}`, stroke: INK, 'stroke-width': 1.5, fill: 'none' }, el.oldName); set(el.oldName, { transform: `translate(${right1} 0)` });
    const peak = Y(existing(BUMP.at * a) + BUMP.height), above = Math.min(peak - 12, ...el.precise.filter((d) => d.high).map((d) => d.top - 7));
    el.newName = name(names[0], X(BUMP.at * a) - 18, peak + 6, 'end', [MODIFIED.join(' ')]);
    if (X(BUMP.at * a) - 18 - el.newName.getBBox().width < x0 + 14) { el.newName.remove(); el.newName = name(names[0], x0 + (phone ? 3 : 14), above - h, 'start', MODIFIED); }  // no room beside the bump: above it
    if (wide) {
      // at the right end; New Model A and B make room when the modified model comes between them
      const far = (y, lines) => name(names[1], x1 + 10, y + 0.35 * size - (lines.length - 1) * h / 2, 'start', lines), center = Y(measured(1));
      el.missName = far(Y(existing(1)), OLD); el.farName = far(center, MODIFIED);
      el.proposed.forEach((q, i) => { const up = NEW_MODELS[i].side, away = Math.max(h / 2, up * (center - Y(q.f(1)))); q.name = far(center - up * away, [NEW_MODELS[i].name]); q.aside = -up * Math.max(0, 1.55 * h - away); });
    } else {
      el.proposed.forEach((q, i) => {
        const look = NEW_MODELS[i], x = W - side - room - (phone ? 16 : 24), y = y1 + (phone ? 17 * i - 8 : 21 * i); q.name = name(names[1], x + (phone ? 27 : 34), y, 'start', [look.name]);
        make('path', { d: `M${x} ${y - 5}h${phone ? 18 : 24}`, 'stroke-linecap': 'round', fill: 'none', stroke: look.color, 'stroke-width': look.width, 'stroke-dasharray': i ? look.dash : phone ? '6.5 5' : '9 6' }, q.name);
      });
    }

    // where the next studies come in: arrows between the last points press on the band from both sides, until it is as small as theirs
    const late = plan.extended.map((q) => q.v).filter((v) => X(v) > xb), between = late.slice(1).map((v, i) => (v + late[i]) / 2);
    el.next = make('g', { opacity: 0, color: 'var(--accent)' }, names[1]);
    el.press = between.filter((v, i) => (between.length - i) % 2).flatMap((v) => [1, -1].map((from) => {
      const g = make('g', {}, el.next), [y, end] = [newBand, nextBand].map((band) => Y(measured(v) + from * band(v))), head = phone ? 4.5 : 6.5 * z;
      const long = Math.min(phone ? 20 : 34 * z, from > 0 && !wide ? Math.max(12, y - y1 - (phone ? 26 : 38)) : Infinity);  // it stays below the names on smaller screens
      make('path', { d: `M0 ${-long * from}V${-6 * from}`, stroke: 'currentColor', 'stroke-width': phone ? 2 : 3 * z, fill: 'none' }, g); make('path', { d: `M0 0L${-head} ${-1.8 * head * from}H${head}Z`, fill: 'currentColor' }, g);
      return { g, x: X(v), y, end, from };
    }));

    // the names of the parts, each in the middle of its part
    const tags = make('g', {}, svg); el.fading.push(tags);
    el.tags = TAGS.map((q) => {
      const g = make('g', { opacity: 0, color: q.place === 'right' ? '#fff' : INK }, tags);
      make('text', { x: { left: xa / 2, middle: cx, right: (xb + W) / 2 }[q.place], y: top + 0.875 * big, 'text-anchor': 'middle', class: 'tag' }, g, q.word); return { ...q, g };
    });

    // the two arrows in the middle. On phones their words have two lines
    const mid = make('g', {}, svg); el.fading.push(mid);
    const high = phone ? y1 + 2 : Math.max(Y(0.93), y1 + 21), rise = phone ? 28 : 36, arrow = (P, lines, y) => {
      const path = make('path', { d: `M${P[0]}Q${P[1]} ${P[2]}`, pathLength: 1, 'stroke-dasharray': 1, 'stroke-dashoffset': 1, fill: 'none', stroke: INK, 'stroke-width': phone ? 2 : 2.5 }, mid);
      const dir = Math.atan2(P[2][1] - P[1][1], P[2][0] - P[1][0]) * 180 / Math.PI, tip = bend(P, 0.97);
      return { path, head: make('path', { d: 'M5 0L-9 -7V7Z', fill: INK, opacity: 0, transform: `translate(${tip}) rotate(${dir}) scale(${phone ? 0.8 : z})` }, mid), words: name(mid, cx, y, 'middle', lines) };
    };
    el.there = arrow([[xa, high], [cx, high - rise], [xb, high]], phone ? ['Extended', 'energy range'] : ['Extended energy range'], phone ? high + 4 : high - 28);
    el.back = arrow(back, phone ? ['New data with', 'high precision'] : ['New data with high precision'], low + arch / 2 + 8 + size);
    G.spots = { left: xa / 2, middle: cx, right: (xb + W) / 2, press: el.press.length ? el.press.reduce((s, q) => s + q.x, 0) / el.press.length : (xb + W) / 2 };  // where the cartoon stands
  }

  function route(along, to) {
    const cubic = (q, r, s, e, u) => [0, 1].map((k) => Math.pow(1 - u, 3) * q[k] + 3 * u * (1 - u) * (1 - u) * r[k] + 3 * u * u * (1 - u) * s[k] + u * u * u * e[k]);
    const [, m, b] = along, toward = (q, r, far) => { const d = Math.hypot(r[0] - q[0], r[1] - q[1]) || 1; return [q[0] + (r[0] - q[0]) / d * far, q[1] + (r[1] - q[1]) / d * far]; };
    const into = Math.hypot(to[0] - b[0], to[1] - b[1]) * 0.45, after = toward(b, [2 * b[0] - m[0], 2 * b[1] - m[1]], into);
    const pts = range(0.05, 1, 19).map((u) => bend(along, u)).concat(range(0, 1, 24).slice(1).map((u) => cubic(b, after, toward(to, after, into * 0.5), to, u)));
    const far = [0]; for (let i = 1; i < pts.length; i++) far.push(far[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    return (u) => {
      const s = u * far[far.length - 1]; let i = 1; while (i < far.length - 1 && far[i] < s) i++;
      const v = (s - far[i - 1]) / (far[i] - far[i - 1] || 1); return [0, 1].map((k) => pts[i - 1][k] + (pts[i][k] - pts[i - 1][k]) * v);
    };
  }

  function draw(t) {
    if (!el) return;
    const T = TIMES, { a, X, x0, x1, existing } = G;
    set(el.fading, { opacity: 1 - part(t, T.fade, T.end - 0.1) });

    el.tags.forEach(({ g, from, to }) => { const come = part(t, from, from + 0.5); set(g, { opacity: come * (1 - part(t, to, to + 0.5)), transform: `translate(0 ${(12 * (1 - come)).toFixed(1)})` }); });

    // 1. the first data, and a line that bends until it fits them
    const pop = (d, u, bars) => { set(d.g, { transform: `translate(${d.at})`, visibility: u ? 'visible' : 'hidden' }); set(d.disc, { transform: `scale(${u})` }); set(d.err, { transform: `scale(1 ${bars})` }); };
    el.first.forEach((d, i) => { const s = T.first + i * 0.2; pop(d, part(t, s, s + 0.3), part(t, s + 0.15, s + 0.55)); set(d.g, { opacity: 1 - 0.82 * part(t, T.arrive + 1.6, T.arrive + 3.6) - 0.18 * part(t, T.modify, T.modify + 1) }); });
    const s = t - T.fit - 0.7, u = s < 0 ? 0 : s > 2.4 ? 1 : 1 - Math.exp(-3.4 * s) * Math.cos(5.5 * s), flat = 0.33;
    el.drawOld((v) => flat + (existing(v) - flat) * u, part(t, T.band, T.band + 1.2));
    set(el.oldName, { opacity: part(t, T.fit + 1.8, T.fit + 2.4) }); set(el.bandName, { opacity: part(t, T.band + 0.3, T.band + 0.9) });

    // 2. the energy range grows to the right, with new data; the existing model follows and misses them
    const front = a + (1.04 - a) * part(t, T.extend, T.extend + 3.3), last = Math.min(1, front);
    set(el.front, { width: X(last) + 2 }); set(el.energy, { x: X(last) - 10 * (1 - part(t, T.extend, T.extend + 1)) });
    set(el.oldWipe, { width: (X(a) - x0 + 2) * part(t, T.fit, T.fit + 0.7) + (x1 - X(a) + 4) * part(t, T.extend + 0.4, T.extend + 3.8) });
    set(el.unseen, { opacity: part(t, 0, 0.6) * (1 - part(t, T.extend + 0.3, T.extend + 0.9)) });
    el.extended.forEach((d) => { const q = clamp((front - d.v) / 0.035, 0, 1); pop(d, q, q); });
    set(el.gaps, { opacity: part(t, T.misses, T.misses + 0.6) * (1 - part(t, T.models + 1, T.models + 2.4)) });
    if (el.missName) set(el.missName, { opacity: part(t, T.misses - 0.2, T.misses + 0.4) });
    set(el.old[1], { opacity: 1 - 0.4 * part(t, T.models + 1, T.models + 2.4) });

    // 3. the new models
    const later = part(t, T.modify + 1.6, T.modify + 2.8);  // they step back when the modified model comes
    el.proposed.forEach((q, i) => { const from = T.models + i * 1.2; set(q.wipe, { width: (x1 - X(a) + 6) * part(t, from, from + 1.8) }); set(q.lines, { opacity: 1 - 0.5 * later }); set(q.name, { opacity: (1 - 0.35 * later) * part(t, from + 1.3, from + 1.9), transform: `translate(0 ${(q.aside || 0) * later})` }); });

    // 4. the precise data cross to the left
    el.precise.forEach((d) => {
      const go = part(t, d.s, d.s + 2.1), land = part(t, d.s + 2, d.s + 2.4), ring = (t - T.bump) / 0.8;
      const [x, y] = d.way(go), off = 1 - go;
      set(d.g, { transform: `translate(${x + d.off[0] * off} ${y + d.off[1] * off})`, visibility: t > d.s - 0.3 ? 'visible' : 'hidden' });
      set(d.disc, { transform: `scale(${part(t, d.s - 0.3, d.s)})` }); set(d.err, { transform: `scale(1 ${land})`, opacity: land ? 1 : 0 });
      if (d.high) { set(d.disc[0], { fill: t > T.bump ? NEW : 'currentColor' }); set(d.ring, { r: d.r + 15 * clamp(ring, 0, 1), opacity: ring > 0 && ring < 1 ? 1 - ring : 0 }); }
    });

    // 5. the modified model, first over the bump and then on through the extended range
    const wobble = t - T.modify - 1.1, grow = wobble < 0 ? 0 : wobble > 2.4 ? 1 : 1 - Math.exp(-3 * wobble) * Math.cos(6 * wobble);
    el.drawModified(grow, part(t, T.modify + 2.2, T.modify + 3.6)); set(el.modifiedWipe, { width: (X(a) - x0) * part(t, T.modify, T.modify + 1.2) + (x1 - X(a) + 8) * part(t, T.modify + 0.8, T.modify + 2.8) });
    set([el.newName, el.farName].filter(Boolean), { opacity: part(t, T.modify + 2.2, T.modify + 2.8) });

    // 6. what the next studies will do: the arrows press on the band, and it shrinks. What it was stays behind as a pale shade.
    const press = still ? 0 : 4 - 4 * Math.cos((t - T.next) * 3.6), less = part(t, T.shrink, T.shrink + 2.6), SHADE = [[0.95, 0.4], [0.6, 0.25]];
    el.drawNext(less); SHADE.forEach(([full, pale], i) => { set(el.newBand[i], { opacity: less ? pale : full }); set(el.nextBand[i], { opacity: 1 - (1 - full) / (1 - pale) }); });
    set(el.next, { opacity: part(t, T.next, T.next + 0.6) }); el.press.forEach((q) => set(q.g, { transform: `translate(${q.x} ${q.y + (q.end - q.y) * less - q.from * (3 + press)})` }));

    // the arrows in the middle
    [[el.there, T.extend], [el.back, T.arrive - 0.5]].forEach(([q, from]) => { const w = part(t, from, from + 1.3); set(q.path, { 'stroke-dashoffset': 1 - w, opacity: w ? 1 : 0 }); set(q.head, { opacity: part(t, from + 1.1, from + 1.4) }); set(q.words, { opacity: part(t, from, from + 0.5) }); });
    const now = CAPTIONS.filter((q) => t >= q).length - 1;
    captions.forEach((c, i) => c.classList.toggle('now', i === now));
    root.dispatchEvent(new CustomEvent('story', { detail: { t, times: TIMES, spots: G.spots } }));  // the cartoon in life-cycle.js follows
  }

  // ---------- playing ----------
  let t = still ? TIMES.fade - 1 : 0, playing = !still, near = true, last = 0, waiting = false;
  function step(now) {
    waiting = false;
    if (!playing || !near) return;
    t += Math.min(0.1, (now - last) / 1000) * SPEED; last = now;
    if (t >= TIMES.end) t = 0;
    draw(t); go();
  }
  function go() { if (!waiting && playing && near) { waiting = true; requestAnimationFrame(step); } }
  function play(on) { playing = on; last = performance.now(); playButton.textContent = on ? 'Pause' : 'Play'; root.classList.toggle('paused', !on); go(); }
  function restart() { t = 0; draw(0); play(true); }
  playButton.addEventListener('click', () => (!playing && t >= TIMES.fade - 1 ? restart() : play(!playing)));
  againButton.addEventListener('click', restart);
  if ('IntersectionObserver' in window) new IntersectionObserver((e) => {   // the story waits until half of it is in view, or until it fills most of the window
    const { intersectionRatio, intersectionRect } = e[e.length - 1];
    near = intersectionRatio >= 0.5 || intersectionRect.height >= 0.6 * window.innerHeight; last = performance.now(); go();
  }, { threshold: Array.from({ length: 21 }, (_, i) => i / 20) }).observe(root);
  const redraw = () => { layout(); draw(t); };
  if ('ResizeObserver' in window) new ResizeObserver(redraw).observe(root); else window.addEventListener('resize', redraw);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(redraw);

  root.classList.add('ready');
  redraw(); play(playing);
})();

/* "Neither Wave Nor Particle": the wavefunction behind the cartoon on the home page.

   The cartoon is the particle. While it runs or thinks, nobody has measured where it is, and its wavefunction ψ follows the
   Schrödinger equation: ψ goes along with the cartoon and spreads out, and the faster the cartoon runs, the shorter is the wave.
   Where the cartoon sits down to work it is measured, and ψ collapses there to a narrow spike. It stays a spike as long as the
   work goes on, because every further look finds the cartoon in the same place. Then the cartoon leaves, and ψ spreads again.

   ψ is not drawn by hand: `psi` is the exact solution for a wave packet that a uniform force pushes along the way of the cartoon.
   The line is the real part of ψ, and the shade behind it is its size |ψ|. The heights are compressed, or the spike would be far too tall.

   It has no clock of its own: life-cycle.js sends a `runner` event with the moment and the way of the cartoon.
   To take the wave away, delete this file, its <script> line and the <canvas id="psi"> in index.html. */
(function () {
  'use strict';
  const root = document.getElementById('meeting'), canvas = document.getElementById('psi'), title = document.getElementById('duality');
  if (!root || !canvas || !title) return;
  const c = canvas.getContext('2d'), css = getComputedStyle(document.documentElement);
  const color = (name) => { const v = css.getPropertyValue('--' + name).trim(); return [1, 3, 5].map((i) => parseInt(v.slice(i, i + 2), 16)); };
  const INK = color('ink'), BLUE = color('accent'), NEW = color('new');

  // Lengths in pixels, times in seconds of the story
  const WAVELET = [22, 32];  // the wavelength at full speed, on phones and on wide screens. It sets the mass of the particle.
  const SPIKE = 0.064;       // the width right after a measurement: one standard deviation of |ψ|², as a part of the height of the stage
  const SNAP = 0.24;         // how long the collapse takes on the screen
  const FLAT = 0.62;         // how much the heights are compressed: 0 not at all, 1 every height the same
  const BASE = 0.6;          // where the axis is, from the top of the stage
  const STEP = 1 / 40;       // how finely the way of the cartoon is followed

  const clamp = (v, low, high) => Math.min(high, Math.max(low, v)), ease = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
  const paint = (a, b = a, u = 0, alpha = 1) => `rgba(${a.map((v, i) => Math.round(v + (b[i] - v) * u))}, ${alpha})`;

  let W = 0, H = 0, M, step, way = null, shown = null;

  // The way of the cartoon through the whole story: its speed, the mass that gives the right wavelength, and the phase that ψ collects
  function follow({ work, where, end }) {
    const x = [], phase = [0]; for (let t = 0; t <= end + STEP; t += STEP) x.push(where(t));
    const speed = x.map((v, i) => (i ? (v - x[i - 1]) / STEP : 0)), top = Math.max(...speed.map(Math.abs)), [least, most] = WAVELET;
    const pace = (least + (most - least) * clamp((W - 390) / 900, 0, 1)) * top / (2 * Math.PI);  // ħ/m: a particle with the speed v has the wave number v / pace
    for (let i = 1; i < x.length; i++) phase.push(phase[i - 1] + speed[i] * speed[i] * STEP / (2 * pace));
    way = { work, where, pace, spike: SPIKE * H, phase: (t) => { const u = clamp(t / STEP, 0, x.length - 1.001), i = Math.floor(u); return phase[i] + (phase[i + 1] - phase[i]) * (u - i); } };
  }

  // ψ at the moment t when it was last measured until the moment `free`: its size and its phase at the place x. The size is 1 at the center.
  function psi(t, free) {
    const d = 0.02, at = way.where(t), k = (way.where(t + d) - way.where(t - d)) / (2 * d) / way.pace, turned = way.phase(t) - way.phase(free);
    const s = way.pace * (t - free) / (2 * way.spike * way.spike), width = way.spike * Math.hypot(1, s);
    return { at, width, of: (x) => { const u = (x - at) / (2 * width); return [Math.exp(-u * u), u * u * s + k * (x - at) + turned - Math.atan(s) / 2]; } };
  }

  // What is drawn: the line and the shade, in pixels. `near` squeezes it toward the place `to`: 1 not at all, 0 completely.
  function shape({ at, width, of }, to = 0, near = 1) {
    const line = new Float32Array(M), shade = new Float32Array(M), tall = (H * BASE - 5) * Math.pow(way.spike / width, (1 - FLAT) / 2);
    for (let i = 0; i < M; i++) { const [size, phase] = of(to + (i * step - to) / near); shade[i] = tall * size; line[i] = shade[i] * Math.cos(phase); }
    return { line, shade, at: to + (at - to) * near, width: width * near };
  }

  function draw({ t, work }) {
    c.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0); c.clearRect(0, 0, W, H); c.lineCap = c.lineJoin = 'round';
    let i = work.length - 1; while (i > 0 && t < work[i].from) i--;
    const { from, to } = work[i], seen = t <= to, u = !seen ? 0 : i && t < from + SNAP ? 1 - Math.pow(1 - (t - from) / SNAP, 2.4) : 1;  // u: how far the collapse has come
    const base = H * BASE, low = H - 1, place = way.where(t);
    const run = (list, sign, back) => { for (let j = 0; j < M; j++) { const n = back ? M - 1 - j : j; c.lineTo(n * step, Math.min(low, base - sign * list[n])); } };
    const wave = ({ line, shade, at, width }, tint, below, ink) => {
      c.beginPath(); run(shade, 1); run(shade, -below, true); c.closePath(); c.fillStyle = paint(BLUE, NEW, tint, clamp(0.3 * Math.pow(0.2 * W / width, 0.35), 0.13, 0.34) * (1 - tint) + tint); c.fill();  // the wider, the paler
      if (ink < 0.02) return;
      const fade = c.createLinearGradient(0, 0, W, 0); for (let q = 0; q <= 24; q++) { const v = (q / 24 * W - at) / (2 * width); fade.addColorStop(q / 24, paint(INK, INK, 0, ink * Math.min(1, 2.5 * Math.exp(-v * v)))); }
      c.beginPath(); run(line, 1); c.lineWidth = 1.8; c.strokeStyle = fade; c.stroke();
    };
    const spiky = seen ? 1 : 1 - ease((t - to) / 0.5);
    if (seen) {  // the old wave runs together into the place, and the spike comes up there
      if (u < 1) wave(shape(psi(from, work[i - 1].to), place, 1 - u), u, 1 - u, 1 - 1.4 * u);
      const spike = shape(psi(t, t)); if (u < 1) spike.shade.forEach((v, n) => { spike.shade[n] = v * u; });
      wave(spike, 1, 0, 0);
    } else wave(shape(psi(t, to)), spiky, 1 - spiky, 1);
    const click = i && seen ? (t - from - 0.1) / 0.6 : 0;  // the click of the detector: a ring around the place
    if (click > 0 && click < 1) { c.beginPath(); c.arc(place, base, 10 + 0.5 * H * ease(click), 0, 7); c.lineWidth = 5 * (1 - click); c.strokeStyle = paint(NEW, NEW, 0, 1 - click); c.stroke(); }
    title.dataset.now = spiky > 0.5 && (u > 0.5 || !seen) ? 'particle' : 'wave';
  }

  function size() {
    const box = canvas.getBoundingClientRect(), sharp = Math.min(2.5, window.devicePixelRatio || 1); if (!box.width || !box.height) return;
    W = box.width; H = box.height; canvas.width = Math.round(W * sharp); canvas.height = Math.round(H * sharp); M = Math.ceil(W / 2) + 1; step = W / (M - 1); way = null;
  }
  const redraw = () => { size(); if (shown && W) { follow(shown); draw(shown); } };
  root.addEventListener('runner', (e) => { shown = e.detail; if (!W) size(); if (!W) return; if (!way || way.work !== shown.work) follow(shown); draw(shown); });
  if ('ResizeObserver' in window) new ResizeObserver(redraw).observe(canvas); else window.addEventListener('resize', redraw);
})();

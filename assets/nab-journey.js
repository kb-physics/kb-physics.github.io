/* One neutron decay in the Nab experiment, told by scrolling.
   Two hidden canvases hold the spectrometer and the electronics. The visible canvas is a camera that
   moves over them: each step of the page picks a part of the picture and a stretch of the time t. */
(function () {
  'use strict';
  const root = document.getElementById('journey');
  if (!root) return;

  // The two particle colors are set at the top of style.css
  const fromCss = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const C = { ink: '#17181a', box: '#25272b', line: '#5a5f67', soft: '#c9c6bd', white: '#ffffff',
    proton: fromCss('--proton'), electron: fromCss('--electron'), copper: '#c98a5e' };

  // Start time of each step, and the end of the loop
  const T = { beam: 0, decay: 2.4, flight: 3.6, detect: 10.6, digitize: 11.5, logic: 14, display: 16.8, end: 22 };
  const E_HIT = 4.9, P_GO = 6.5;  // when the electron lands, and when the close-up returns to the proton

  // ---------- helpers ----------
  const clamp = (x) => Math.max(0, Math.min(1, x));
  const prog = (t, a, b) => clamp((t - a) / (b - a));
  const ease = (x) => x * x * (3 - 2 * x);
  // ---------- physics ----------
  // Heights z are in centimeters above the magnetic filter, as in arXiv:1811.10047, figure 2.
  const ME = 0.511, E0 = 1.293, MP = 938.272, LIGHT = 29979.2; // MeV, centimeters per microsecond
  const Z_DECAY = -13.2, Z_UP = 497, Z_LOW = -123, B0 = 1.7;
  const FIELD = [[-160, 0.2], [Z_LOW, 1.3], [-98, 1.05], [-70, 0.82], [-45, 0.95], [-26, 1.45], [Z_DECAY, B0], [-7, 1.85],
    [-3, 3], [0, 4], [4, 3], [8, 1.6], [15, 0.8], [26, 0.42], [45, 0.23], [70, 0.2], [400, 0.2], [440, 0.23], [462, 0.38], [480, 0.85], [Z_UP, 1.3], [530, 0.6], [560, 0.1]];
  function field(z) {                             // tesla, on the axis
    if (z <= FIELD[0][0]) return FIELD[0][1];
    for (let i = 1; i < FIELD.length; i++) if (z <= FIELD[i][0]) {
      const a = FIELD[i - 1], b = FIELD[i], u = (z - a[0]) / (b[0] - a[0]);
      return Math.exp(Math.log(a[1]) * (1 - u) + Math.log(b[1]) * u);
    }
    return FIELD[FIELD.length - 1][1];
  }
  const spread = (z) => Math.sqrt(B0 / field(z)); // a flux tube widens as the field weakens
  const SHOWN = 4;                                // spirals are drawn four times wider than they are

  /* Follow one particle. p is its momentum (MeV/c), cos the cosine of its angle to the field,
     (x, y) its field line in the decay volume, spin the sense of rotation. The magnetic moment is
     conserved, so particles with too much sideways motion turn back at the filter. */
  function track(p, cos, x, y, spin, mass) {
    const s2 = 1 - cos * cos, out = []; let z = Z_DECAY, phi = Math.random() * 6.28, time = 0, dir = cos > 0 ? 1 : -1, s = 0;
    const E = Math.sqrt(p * p + mass * mass);
    for (let n = 0; n < 60000; n++) {
      const B = field(z), acc = spin > 0 ? 2 * mass * 0.03 * ease(clamp((z - 460) / 30)) : 0; // −30 kV in front of the upper detector
      const pz = Math.sqrt(Math.max(p * p * (1 - B / B0 * s2) + acc, 1e-5));
      const near = Math.min(clamp(s / 3), clamp((Z_UP - z) / 18), clamp((z - Z_LOW) / 18));
      const r = p * Math.sqrt(s2 * B / B0) / (2.998 * B) * (1 + (SHOWN - 1) * near) * clamp(s / 3), g = spread(z);
      out.push({ z: z, x: x * g + r * Math.cos(phi), y: y * g + r * Math.sin(phi), t: time });
      if (z >= Z_UP || z <= Z_LOW) break;
      const dz = Math.min(0.5, 0.35 * pz / (2.998 * B));
      if (dir > 0 && z < 0 && p * p * (1 - field(z + dz) / B0 * s2) <= 1e-5) { dir = -1; }
      z = Math.max(Z_LOW, Math.min(Z_UP, z + dir * dz)); s += dz;
      phi += spin * 2.998 * B * dz / pz; time += dz * E / pz / LIGHT;
    }
    return out;
  }
  // Neutron decay kinematics with the electron-antineutrino correlation a = -0.105
  function simulate() {
    for (;;) {
      const E = ME + Math.random() * (E0 - ME), p = Math.sqrt(E * E - ME * ME), q = E0 - E, c = 2 * Math.random() - 1;
      if (Math.random() * 0.32 > p * E * q * q * (1 - 0.105 * p / E * c)) continue;
      const p2 = p * p + q * q + 2 * p * q * c;
      if (p2 < 0.09) continue;                     // very slow protons take too long to show
      return { Te: (E - ME) * 1000, pe: p, p2: p2, toProton: -(p + q * c) / Math.sqrt(p2) };
    }
  }

  // ---------- left picture: spectrometer, and a close-up that follows the particles ----------
  const cv = document.createElement('canvas'), dq = document.createElement('canvas');
  const g = cv.getContext('2d'), W = 620, H = 720;
  let back = null, unit = 1;                      // unit: canvas pixels per drawing unit
  const FONT = getComputedStyle(root).fontFamily;
  let small = 1;
  const text = (c, s, x, y, o) => {
    o = o || {}; c.font = (o.w || 400) + ' ' + (o.size || 18) * small + 'px ' + FONT; c.fillStyle = o.fill || C.soft; c.textAlign = o.align || 'left'; c.fillText(s, x, y);
  };
  const tone = (hex, k) => {                       // lighter (k > 0) or darker (k < 0)
    const n = parseInt(hex.slice(1), 16), f = (v) => Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k));
    return 'rgb(' + f(n >> 16) + ',' + f(n >> 8 & 255) + ',' + f(n & 255) + ')';
  };
  const glass = (hex, a) => tone(hex, 0).replace('rgb(', 'rgba(').replace(')', ',' + a + ')');
  const round = (c, x0, x1, hex) => {              // paint for a cylinder lit from the upper left
    const p = c.createLinearGradient(x0, 0, x1, 0);
    [[0, -0.72], [0.12, -0.3], [0.3, 0.32], [0.42, 0.08], [0.75, -0.42], [0.95, -0.76], [1, -0.66]].forEach((s) => p.addColorStop(s[0], tone(hex, s[1])));
    return p;
  };
  const PAINT = { green: '#3f8f45', yoke: '#97398f', steel: '#a9afb6', copper: '#c98a5e', gold: '#d8b26a', concrete: '#6f7378' };

  // The whole instrument, in its real proportions
  const OX = 150, OS = 0.638, oy = (z) => 14 + (724 - z) * OS, ox = (x) => OX + x * OS;
  function drum(c, zTop, zBottom, r, hex, cap) {    // upright cylinder seen slightly from above
    const x0 = ox(-r), x1 = ox(r), y0 = oy(zTop), y1 = oy(zBottom), e = r * OS * 0.13;
    c.fillStyle = round(c, x0, x1, hex);
    c.beginPath(); c.moveTo(x0, y0); c.lineTo(x0, y1); c.ellipse(OX, y1, x1 - OX, e, 0, Math.PI, 0, true); c.lineTo(x1, y0); c.closePath(); c.fill();
    if (cap) { const p = c.createLinearGradient(x0, 0, x1, 0); p.addColorStop(0, tone(hex, 0.12)); p.addColorStop(0.35, tone(hex, 0.45)); p.addColorStop(1, tone(hex, -0.25));
      c.fillStyle = p; c.beginPath(); c.ellipse(OX, y0, x1 - OX, e, 0, 0, 7); c.fill(); }
  }
  function flange(c, z, r, hex, h) {
    drum(c, z + (h || 5), z, r, hex, true);
    c.fillStyle = 'rgba(0,0,0,.55)';
    for (let i = 1; i < 12; i++) { const a = Math.PI * i / 12; c.beginPath(); c.arc(OX - Math.cos(a) * r * OS * 0.94, oy(z + (h || 5) / 2) + Math.sin(a) * r * OS * 0.13, 0.9, 0, 7); c.fill(); }
  }
  function post(c, x, z1, z0, r) {
    c.fillStyle = round(c, ox(x - r), ox(x + r), PAINT.yoke); c.fillRect(ox(x - r), oy(z1), 2 * r * OS, (z1 - z0) * OS);
  }
  function hall(c) {
    // walls, floor and pit
    let p = c.createRadialGradient(OX - 40, 170, 30, OX, 300, 460);
    p.addColorStop(0, '#454b54'); p.addColorStop(0.55, '#2a2d32'); p.addColorStop(1, '#1b1c1f');
    c.save(); c.beginPath(); c.roundRect(0, 0, 334, H, 10); c.clip();
    c.fillStyle = p; c.fillRect(0, 0, 334, H);
    c.strokeStyle = 'rgba(255,255,255,.045)'; c.lineWidth = 1;
    for (let y = 60; y < oy(-200); y += 88) { c.beginPath(); c.moveTo(0, y); c.lineTo(334, y); c.stroke(); }
    for (let x = 28; x < 334; x += 122) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, oy(-200)); c.stroke(); }
    const yF = oy(-208), yP = oy(-372);
    [[0, ox(-128)], [ox(128), 334]].forEach((s) => {
      p = c.createLinearGradient(0, yF, 0, H); p.addColorStop(0, '#85898e'); p.addColorStop(0.04, '#5d6166'); p.addColorStop(1, '#34373b');
      c.fillStyle = p; c.fillRect(s[0], yF, s[1] - s[0], H - yF);
    });
    p = c.createLinearGradient(0, yF, 0, yP); p.addColorStop(0, '#141517'); p.addColorStop(1, '#2b2d31');
    c.fillStyle = p; c.fillRect(ox(-128), yF, 256 * OS, yP - yF);
    c.fillStyle = '#4b4e53'; c.fillRect(ox(-128), yP, 256 * OS, H - yP);
    // rear posts of the flux return, then the beamline, the magnet and the front of the frame
    [-91, 91].forEach((x) => { post(c, x, 588, -200, 15); });
    const beam = (x0, x1, r, hex) => {
      const y = oy(-10), q = c.createLinearGradient(0, y - r * OS, 0, y + r * OS);
      q.addColorStop(0, tone(hex, -0.45)); q.addColorStop(0.3, tone(hex, 0.4)); q.addColorStop(1, tone(hex, -0.7));
      c.fillStyle = q; c.fillRect(ox(x0), y - r * OS, (x1 - x0) * OS, 2 * r * OS);
    };
    beam(-240, 300, 11, '#8fa3bd'); beam(-215, -128, 19, '#c3ccd6'); [-215, -172, -132].forEach((x) => beam(x, x + 5, 24, '#8d949c'));
    c.fillStyle = '#24455a'; c.fillRect(ox(198), oy(52), 100, 128 * OS); c.fillStyle = '#35637f'; c.fillRect(ox(198), oy(52), 100, 5);
    const yoke = (z, h) => { const q = c.createLinearGradient(0, oy(z), 0, oy(z - h)); q.addColorStop(0, tone(PAINT.yoke, 0.45)); q.addColorStop(0.3, PAINT.yoke); q.addColorStop(1, tone(PAINT.yoke, -0.6)); c.fillStyle = q; c.fillRect(ox(-108), oy(z), 216 * OS, h * OS); };
    drum(c, -186, -250, 13, PAINT.steel);
    yoke(-184, 10);
    drum(c, -57, -164, 51, PAINT.green); flange(c, -168, 54, PAINT.steel);
    drum(c, 61, -57, 71, PAINT.green, true); flange(c, -60, 72, PAINT.green, 4);
    drum(c, 440, 61, 51, PAINT.green); drum(c, 538, 440, 71, PAINT.green, true); flange(c, 442, 72, PAINT.green, 4); flange(c, 536, 73, PAINT.steel, 4);
    drum(c, 64, 60, 60, PAINT.steel, true);
    drum(c, 600, 538, 16, PAINT.steel, true); flange(c, 556, 24, PAINT.steel, 4);
    // side ports
    [[-30, -70], [-30, 70], [492, 70]].forEach((s) => { c.fillStyle = tone(PAINT.green, -0.25); c.beginPath(); c.ellipse(ox(s[1]), oy(s[0]), 6, 8, 0, 0, 7); c.fill(); c.fillStyle = tone(PAINT.steel, -0.3); c.beginPath(); c.ellipse(ox(s[1]) + Math.sign(s[1]) * 2, oy(s[0]), 3.5, 5.5, 0, 0, 7); c.fill(); });
    [-91, 91].forEach((x) => [205, 190, 168].forEach((z) => { c.fillStyle = round(c, ox(x - 21), ox(x + 21), PAINT.yoke); c.fillRect(ox(x - 21), oy(z), 42 * OS, 4); }));
    [[-108, -52], [52, 108]].forEach((s) => { c.fillStyle = tone(PAINT.yoke, -0.15); c.fillRect(ox(s[0]), oy(186), (s[1] - s[0]) * OS, 12); });
    yoke(593, 11);
    // cutaway: the bore with its field lines
    const b0 = ox(-16), b1 = ox(16); p = c.createLinearGradient(b0, 0, b1, 0);
    p.addColorStop(0, '#050607'); p.addColorStop(0.5, '#23303d'); p.addColorStop(1, '#0a0b0d');
    c.fillStyle = '#d5d9dd'; c.fillRect(b0 - 1.5, oy(520), b1 - b0 + 3, 665 * OS); c.fillStyle = p; c.fillRect(b0, oy(520), b1 - b0, 665 * OS);
    c.strokeStyle = 'rgba(150,200,255,.5)'; c.lineWidth = 0.7;
    [-1, -0.5, 0, 0.5, 1].forEach((k) => { c.beginPath(); for (let z = Z_LOW; z <= Z_UP; z += 4) c.lineTo(ox(k * 3.4 * spread(z)), oy(z)); c.stroke(); });
    // detectors, and the high-voltage cages that hold the electronics
    [Z_UP, Z_LOW].forEach((z) => { const s = z > 0 ? 1 : -1; c.fillStyle = PAINT.gold; c.fillRect(ox(-13), oy(z) - 2 - s * 2, 26 * OS, 4); c.fillStyle = round(c, ox(-8), ox(8), '#d9c04a'); c.fillRect(ox(-8), Math.min(oy(z), oy(z + s * 60)) - s * 3, 16 * OS, 60 * OS); });
    [[720, 600], [-250, -368]].forEach((s) => {
      const x = ox(-58), w = 116 * OS, y = oy(s[0]), h = (s[0] - s[1]) * OS;
      c.fillStyle = '#2f3236'; c.fillRect(x, y, w, h); c.fillStyle = '#17181a'; c.fillRect(x + 5, y + 5, w - 10, h - 10);
      c.strokeStyle = 'rgba(200,205,212,.28)'; c.lineWidth = 0.6;
      for (let i = 0; i <= w; i += 5) { c.beginPath(); c.moveTo(x + i, y); c.lineTo(x + i, y + h); c.stroke(); }
      for (let i = 0; i <= h; i += 5) { c.beginPath(); c.moveTo(x, y + i); c.lineTo(x + w, y + i); c.stroke(); }
      c.fillStyle = '#b9bec4'; c.fillRect(x + 14, y + h * 0.36, w - 28, 22); c.fillStyle = '#3a3e44'; for (let i = 0; i < 11; i++) c.fillRect(x + 17 + i * 4, y + h * 0.36 + 3, 2.6, 16);
      c.strokeStyle = '#9aa1a8'; c.lineWidth = 2; c.strokeRect(x, y, w, h);
    });
    // a person, for scale
    const px = ox(92), py = yP + 4, k = 176 * OS / 100;
    c.fillStyle = '#0e0f10'; c.globalAlpha = 0.5; c.beginPath(); c.ellipse(px, py, 15, 3, 0, 0, 7); c.fill(); c.globalAlpha = 1;
    const part = (col, d) => { c.fillStyle = col; c.fill(new Path2D(d)); };
    c.save(); c.translate(px, py - 100 * k); c.scale(k, k);
    part('#26324a', 'M-9 50H9L8 97H2L0 60L-2 97H-8Z'); part('#d9762f', 'M-11 17Q0 13 11 17L10 52H-10Z');
    part('#c9a27e', 'M-11 18L-16 48L-12 50L-7 26ZM11 18L16 48L12 50L7 26Z'); part('#c9a27e', 'M0 1A6 7 0 1 0 .1 1Z'); part('#e9e4d2', 'M-7 6A7 7 0 0 1 7 6Z');
    c.restore();
    // soft light from above and a darker edge
    p = c.createLinearGradient(0, 0, 334, 0); p.addColorStop(0, 'rgba(0,0,0,.28)'); p.addColorStop(0.3, 'rgba(0,0,0,0)'); p.addColorStop(0.75, 'rgba(0,0,0,0)'); p.addColorStop(1, 'rgba(0,0,0,.35)');
    c.fillStyle = p; c.fillRect(0, 0, 334, H);
    const L = { fill: '#fff', w: 600, size: 16 };
    text(c, 'Upper', 226, oy(Z_UP) + 0, L); text(c, 'detector', 226, oy(Z_UP) + 18 * small, L); 
    text(c, 'Lower', 226, oy(Z_LOW) - 4, L); text(c, 'detector', 226, oy(Z_LOW) + 14 * small, L);
    text(c, 'Neutron', 6, oy(-10) - 40 - 18 * (small - 1), L); text(c, 'beam', 6, oy(-10) - 22, L);
    text(c, '5 m', 226, oy(250), { fill: C.soft, size: 16 });
    c.strokeStyle = C.soft; c.lineWidth = 1.2; c.beginPath(); c.moveTo(218, oy(Z_UP) + 34); c.lineTo(218, oy(Z_DECAY)); c.moveTo(214, oy(Z_DECAY)); c.lineTo(222, oy(Z_DECAY)); c.stroke();
    c.restore();
  }

  // The close-up. Its camera tilts towards each detector so that the pixels can be seen.
  const LX = 350, LW = 262, LC = LX + LW / 2, LY = 372;
  let cam = { z: Z_DECAY, s: 9, sin: 0, cos: 1 };
  function aim(z) {
    const near = (d) => ease(clamp(1 - (Math.abs(z - d) - 4) / 46)), u = near(Z_UP), l = near(Z_LOW), d = Math.max(u, l);
    const wide = 6.9 - 0.5 * ease(clamp((Math.abs(z + 8) - 14) / 60));
    const tilt = (0.16 * (1 - clamp((z + 60) / 260)) - 0.14 * clamp((z - 100) / 300)) * (1 - d) + 0.92 * l - 0.92 * u;
    cam = { z: z, s: wide * (1 - d) + 19.5 * d, sin: Math.sin(tilt), cos: Math.cos(tilt), d: d };
  }
  const at = (x, y, z) => [LC + cam.s * x, LY - cam.s * (z - cam.z) * cam.cos + cam.s * y * cam.sin];
  const seenZ = () => (H / 2 + 60) / cam.s / cam.cos;
  // A thin round shell, given as heights and radii, cut open towards the viewer
  function shell(prof, thick, hex, alpha) {
    const z0 = prof[0][0], z1 = prof[prof.length - 1][0], v = seenZ();
    if (z1 < cam.z - v || z0 > cam.z + v) return;
    const rm = Math.max.apply(null, prof.map((q) => q[1])), p = g.createLinearGradient(LC - rm * cam.s, 0, LC + rm * cam.s, 0);
    [[0, -0.62], [0.3, -0.25], [0.5, 0.05], [0.68, -0.2], [1, -0.72]].forEach((s) => p.addColorStop(s[0], tone(hex, s[1])));
    g.globalAlpha = alpha || 1; g.fillStyle = p; g.beginPath();
    prof.forEach((q) => { const a = at(-q[1], 0, q[0]); g.lineTo(a[0], a[1]); });
    const top = prof[prof.length - 1], bot = prof[0], c1 = at(0, 0, top[0]), c0 = at(0, 0, bot[0]), e = Math.abs(cam.sin) * cam.s;
    g.ellipse(c1[0], c1[1], top[1] * cam.s, top[1] * e, 0, Math.PI, 0, cam.sin < 0);
    prof.slice().reverse().forEach((q) => { const a = at(q[1], 0, q[0]); g.lineTo(a[0], a[1]); });
    g.ellipse(c0[0], c0[1], bot[1] * cam.s, bot[1] * e, 0, 0, Math.PI, cam.sin > 0);
    g.fill(); g.globalAlpha = 1;
    [-1, 1].forEach((s) => {
      g.beginPath(); prof.forEach((q) => { const a = at(s * q[1], 0, q[0]); g.lineTo(a[0], a[1]); }); prof.slice().reverse().forEach((q) => { const a = at(s * (q[1] + thick), 0, q[0]); g.lineTo(a[0], a[1]); });
      g.closePath(); g.fillStyle = tone(hex, s < 0 ? 0.35 : 0.1); g.fill();
    });
  }
  // 127 hexagonal pixels of 70 square millimeters. The array has one pixel at the top and one at the bottom.
  const PIX = [], PITCH = 0.9, near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < PITCH * 1.1;
  for (let q = -6; q <= 6; q++) for (let r = Math.max(-6, -q - 6); r <= Math.min(6, -q + 6); r++) PIX.push([PITCH * r * Math.sqrt(3) / 2, PITCH * (q + r / 2)]);
  const RING = PIX.filter((h) => near(h, [0, 0]) && Math.hypot(h[0], h[1]) > 0.1);   // the six pixels around the center
  const hexagon = (x, y, z, R) => { g.beginPath(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, p = at(x + R * Math.cos(a), y + R * Math.sin(a), z); g.lineTo(p[0], p[1]); } g.closePath(); };
  function detector(z, hits, region) {
    if (Math.abs(z - cam.z) > seenZ()) return;
    const disc = (r, fill) => { const p = at(0, 0, z); g.fillStyle = fill; g.beginPath(); g.ellipse(p[0], p[1], r * cam.s, Math.max(1.5, r * cam.s * Math.abs(cam.sin)), 0, 0, 7); g.fill(); };
    const p = at(0, 0, z), sweep = (hex, r) => { const q = g.createLinearGradient(p[0] - r * cam.s, p[1] - r * cam.s, p[0] + r * cam.s, p[1] + r * cam.s); [[0, 0.5], [0.35, -0.1], [0.55, 0.3], [1, -0.6]].forEach((s) => q.addColorStop(s[0], tone(hex, s[1]))); return q; };
    disc(15.8, sweep('#4d5258', 15)); disc(9.2, 'rgba(0,0,0,.45)'); disc(8.4, sweep('#b8bdc3', 8)); disc(7.1, sweep('#ded3bd', 7)); disc(6.35, '#0d1016');
    if (Math.abs(cam.sin) < 0.12) return;
    for (let i = 0; i < 18; i++) { const a = i * Math.PI / 9, q = at(7.75 * Math.cos(a), 7.75 * Math.sin(a), z); g.fillStyle = '#4a4f55'; g.beginPath(); g.arc(q[0], q[1], cam.s * 0.17, 0, 7); g.fill(); }
    // silicon mirrors the light, so the pixels shade from violet grey to blue
    const q = g.createLinearGradient(p[0] - 6 * cam.s, p[1] - 5 * cam.s, p[0] + 5 * cam.s, p[1] + 5 * cam.s);
    q.addColorStop(0, '#8b93b8'); q.addColorStop(0.35, '#4b5278'); q.addColorStop(0.6, '#343a59'); q.addColorStop(1, '#23273d');
    PIX.forEach((h) => { hexagon(h[0], h[1], z, 0.49); g.fillStyle = q; g.fill(); });
    if (region) {                                  // where the proton may land: the pixel opposite the electron and its six neighbors
      region.forEach((h) => { hexagon(h[0], h[1], z, 0.49); g.fillStyle = glass(C.proton, 0.34); g.fill(); g.strokeStyle = C.proton; g.lineWidth = 1.4; g.stroke(); });
      if (cam.d > 0.9) { g.globalAlpha = clamp((cam.d - 0.9) / 0.1); text(g, 'Search region: 7 pixels', LC, p[1] - 9.15 * cam.s * Math.abs(cam.sin), { fill: tone(C.proton, 0.5), w: 600, size: 16, align: 'center' }); g.globalAlpha = 1; }
    }
    const opposite = () => { if (region) { hexagon(region[0][0], region[0][1], z, 0.42); [['rgba(23,24,26,.75)', 5], [C.electron, 2.6]].forEach((q) => { g.strokeStyle = q[0]; g.lineWidth = q[1]; g.stroke(); }); } };
    opposite();
    hits.forEach((h) => {
      const c = at(h.pix[0], h.pix[1], z), R = cam.s * (1.2 + 3 * h.flash), glow = g.createRadialGradient(c[0], c[1], 0, c[0], c[1], R);
      hexagon(h.pix[0], h.pix[1], z, 0.5); g.fillStyle = h.color; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.stroke();
      glow.addColorStop(0, h.color + 'cc'); glow.addColorStop(1, h.color + '00'); g.globalCompositeOperation = 'lighter'; g.fillStyle = glow; g.beginPath(); g.arc(c[0], c[1], R, 0, 7); g.fill(); g.globalCompositeOperation = 'source-over';
    });
    opposite();
  }
  function ball(x, y, r, hex, glow) {
    if (glow) { const q = g.createRadialGradient(x, y, 0, x, y, r * 4); q.addColorStop(0, hex + '99'); q.addColorStop(1, hex + '00'); g.globalCompositeOperation = 'lighter'; g.fillStyle = q; g.beginPath(); g.arc(x, y, r * 4, 0, 7); g.fill(); g.globalCompositeOperation = 'source-over'; }
    const p = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r); p.addColorStop(0, '#ffffff'); p.addColorStop(0.35, hex); p.addColorStop(1, tone(hex, -0.6));
    g.fillStyle = p; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
  // Part of the magnet around the bore: cryostat, windings, tube
  const COILS = [[-140, -106], [-64, -30], [-22, -17], [-9, -5], [-3.5, 3.5], [5, 10], [480, 512]];
  function bore() {
    const v = seenZ(), R = 16, x0 = LC - R * cam.s, x1 = LC + R * cam.s;
    let p = g.createLinearGradient(x0, 0, x1, 0);
    [[0, '#1c1f23'], [0.16, '#4c525a'], [0.42, '#8a929b'], [0.55, '#6b727a'], [0.85, '#33383e'], [1, '#121416']].forEach((s) => p.addColorStop(s[0], s[1]));
    g.fillStyle = p; g.fillRect(x0, 0, x1 - x0, H);
    g.fillStyle = 'rgba(10,14,20,.52)'; g.fillRect(x0, 0, x1 - x0, H);
    for (let z = Math.ceil((cam.z - v - 9) / 25) * 25; z < cam.z + v + 9; z += 25) { // weld seams along the tube
      const c = at(0, 0, z); g.lineWidth = z % 100 ? 1 : 2.5; g.strokeStyle = 'rgba(215,225,235,' + (z % 100 ? 0.13 : 0.24) + ')';
      g.beginPath(); g.ellipse(c[0], c[1], R * cam.s, R * cam.s * Math.abs(cam.sin), 0, Math.PI, 0, cam.sin < 0); g.stroke();
    }
    [-1, 1].forEach((s) => {
      const X = (r) => LC + s * r * cam.s, a = Math.min(X(17.5), X(60)), w = 42.5 * cam.s;
      p = g.createLinearGradient(X(17.5), 0, X(24), 0); p.addColorStop(0, tone(PAINT.green, -0.45)); p.addColorStop(1, tone(PAINT.green, -0.05)); g.fillStyle = p; g.fillRect(a, 0, w, H);
      g.fillStyle = '#111315'; const t0 = at(0, 0, 440)[1], t1 = at(0, 0, 20)[1];
      if (t1 > 0 && t0 < H) { g.fillStyle = tone(PAINT.copper, -0.25); g.fillRect(Math.min(X(18), X(18.8)), t0, 0.8 * cam.s, t1 - t0); }
      COILS.forEach((k) => {
        const y0 = at(0, 0, k[1])[1], y1 = at(0, 0, k[0])[1]; if (y1 < 0 || y0 > H) return;
        const l = Math.min(X(18), X(26)); g.fillStyle = tone(PAINT.copper, -0.55); g.fillRect(l, y0, 8 * cam.s, y1 - y0); g.fillStyle = PAINT.copper;
        const d = Math.max(4, cam.s * 0.75); for (let y = Math.max(y0, -d); y < Math.min(y1, H) - d * 0.6; y += d) for (let x = l; x < l + 8 * cam.s; x += d) if (x > LX - d && x < LX + LW) { g.beginPath(); g.arc(x + d / 2, y + d / 2 + ((y0 - y) % 1), d * 0.36, 0, 7); g.fill(); }
      });
      p = g.createLinearGradient(X(16), 0, X(17.5), 0); p.addColorStop(0, '#eef1f4'); p.addColorStop(1, '#8d949b'); g.fillStyle = p; g.fillRect(Math.min(X(16), X(17.5)), 0, 1.5 * cam.s, H);
      const b0 = at(0, 0, Z_DECAY + 5)[1], b1 = at(0, 0, Z_DECAY - 5)[1], l = Math.min(X(16), X(40)), w1 = 24 * cam.s; // the beam pipe enters and leaves here
      if (b1 > 0 && b0 < H) { p = g.createLinearGradient(0, b0, 0, b1); p.addColorStop(0, '#dfe3e7'); p.addColorStop(0.12, '#6d747c'); p.addColorStop(0.2, '#23282e'); p.addColorStop(0.8, '#1b1f24'); p.addColorStop(0.88, '#6d747c'); p.addColorStop(1, '#9aa1a8'); g.fillStyle = p; g.fillRect(l, b0, w1, b1 - b0); }
    });
  }
  function lines() {
    const v = seenZ(), lo = Math.max(Z_LOW, cam.z - v), hi = Math.min(Z_UP, cam.z + v); g.lineWidth = 1.2;
    [[-1, 0], [-0.5, -0.5], [0, -1], [0.5, -0.5], [1, 0], [0.5, 0.5], [-0.5, 0.5], [0, 0]].forEach((k) => {
      g.strokeStyle = 'rgba(160,205,255,' + (0.24 + 0.1 * k[1]) + ')'; g.beginPath();
      for (let z = lo; z <= hi + 0.5; z += 1.5) { const f = 3.4 * spread(Math.min(z, hi)), p = at(k[0] * f, k[1] * f, Math.min(z, hi)); g.lineTo(p[0], p[1]); } g.stroke();
    });
  }
  function spiral(path, i, hex) {                  // the track so far: brighter near the particle and near the viewer
    const v = seenZ() + 5, tail = 85; g.lineCap = 'round';
    for (let j = i; j > 0; j -= 2) {
      const a = path[j], b = path[Math.max(0, j - 2)], far = Math.abs(a.z - path[i].z);
      if (Math.abs(a.z - cam.z) > v) continue;
      const g0 = 3.4 * spread(a.z), front = clamp(0.5 + a.y / g0 / 2), o = (0.3 + 0.7 * front) * (0.35 + 0.65 * clamp(1 - far / tail)), p = at(a.x, a.y, a.z), q = at(b.x, b.y, b.z);
      g.globalAlpha = o; g.strokeStyle = hex; g.lineWidth = 1.4 + 1.8 * front; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke();
    }
    g.globalAlpha = 1;
  }
  const FUNNEL = [[-1, 3.1], [1, 3.1], [5, 4], [9, 6.2], [14, 9.4]], BOX = [[-23, 5.6], [-18.5, 5.6]], BOX2 = [[-8, 5.6], [-3, 5.2], [-1, 3.1]];
  const indexAt = (path, time) => { let a = 0, b = path.length - 1; while (a < b) { const m = a + b + 1 >> 1; if (path[m].t <= time) a = m; else b = m - 1; } return a; };
  const beamlet = Array.from({ length: 16 }, (_, i) => ({ y: (i * 7 % 16) / 16 * 2 - 1, z: (i * 5 % 16) / 16 * 2 - 1, s: i / 16 }));

  function place(z, B) {
    return z > 455 ? 'Upper detector, −30 kV' : z > 30 ? 'Flight region' : z > -5 ? 'Magnetic filter' : z > -40 ? 'Decay volume' : z > -100 ? 'Lower flight region' : 'Lower detector';
  }
  function draw() {
    if (!back) return;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); g.drawImage(back, 0, 0); g.setTransform(unit, 0, 0, unit, 0, 0);
    const on = t >= T.decay;
    // where everything is now
    const tE = ev.ePath[ev.ePath.length - 1].t * (0.02 * prog(t, T.decay, T.flight) + 0.98 * prog(t, T.flight, E_HIT));
    const iE = indexAt(ev.ePath, tE), iP = indexAt(ev.pPath, protonTime()), E = ev.ePath[iE], P = ev.pPath[iP];
    const zDet = ev.eSide === 'low' ? Z_LOW : Z_UP;
    let focus = -8;
    if (t >= T.flight - 0.2) focus = -8 + (E.z + 8) * ease(prog(t, T.flight - 0.2, T.flight + 0.3));
    if (t >= E_HIT) focus = zDet;
    if (t >= P_GO - 0.6) focus = zDet + (P.z + 4 - zDet) * ease(prog(t, P_GO - 0.6, P_GO));
    if (t >= P_GO) focus = Math.min(Z_UP, P.z + 4 * (1 - prog(t, P_GO, T.detect)));
    if (t >= T.detect - 0.8) focus += (Z_UP - focus) * ease(prog(t, T.detect - 0.8, T.detect - 0.25));   // wait for the proton at the detector
    aim(focus);

    // overview: beam, tracks and the frame of the close-up
    const y0 = oy(Z_DECAY), flow = g.createLinearGradient(0, 0, 334, 0);
    flow.addColorStop(0, 'rgba(235,240,255,.75)'); flow.addColorStop(0.45, 'rgba(235,240,255,.4)'); flow.addColorStop(1, 'rgba(235,240,255,.12)');
    g.globalCompositeOperation = 'lighter'; g.fillStyle = flow; g.fillRect(0, y0 - 1.8, 276, 3.6);
    for (let i = 0; i < 7; i++) { const x = (t * 95 + i * 41) % 287; g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.arc(x, y0 + (i % 3 - 1) * 1.6, 1.5, 0, 7); g.fill(); }
    g.globalCompositeOperation = 'source-over';
    if (on) [[ev.ePath, iE, C.electron, E_HIT], [ev.pPath, iP, C.proton, T.detect]].forEach((k) => {
      g.strokeStyle = k[2]; g.lineWidth = 1.8; g.globalAlpha = 0.85; g.beginPath(); for (let j = 0; j <= k[1]; j += 6) g.lineTo(ox(k[0][j].x), oy(k[0][j].z)); g.stroke(); g.globalAlpha = 1;
      if (t < k[3] + 0.4) ball(ox(k[0][k[1]].x), oy(k[0][k[1]].z), 4.2, k[2], true);
    }); else { const u = prog(t, 0.2, T.decay); ball(-6 + (OX + 6) * u, y0, 4.2, '#e8ebf0', true); }
    const half = H / 2 / cam.s / cam.cos, fy0 = Math.max(4, oy(cam.z + half * 0.96)), fy1 = Math.min(H - 4, oy(cam.z - half * 0.96)), fw = Math.max(30, LW / cam.s * OS);
    g.strokeStyle = '#fff'; g.lineWidth = 1.6; g.strokeRect(OX - fw / 2, fy0, fw, fy1 - fy0);
    g.globalAlpha = 0.35; g.lineWidth = 1; g.beginPath(); g.moveTo(OX + fw / 2, fy0); g.lineTo(LX, 10); g.moveTo(OX + fw / 2, fy1); g.lineTo(LX, H - 10); g.stroke(); g.globalAlpha = 1;

    // close-up
    g.save(); g.beginPath(); g.roundRect(LX, 1, LW, H - 2, 10); g.clip();
    bore();
    if (Math.abs(cam.z - Z_UP) < 90) shell([[455, 10], [Z_UP - 4, 10]], 0.7, PAINT.copper, 0.8);
    if (cam.z < -20) { shell([[-116, 10], [Z_LOW + 3, 10]].reverse(), 0.7, PAINT.copper, 0.8); [-1, 1].forEach((s) => { const a = at(s * 11, 0, -30), b = at(s * 11, 0, -100); g.fillStyle = tone(PAINT.gold, s < 0 ? 0.1 : -0.25); g.fillRect(a[0] - 3, a[1], 6, b[1] - a[1]); }); }
    const flashE = t >= E_HIT ? 1 - prog(t, E_HIT, E_HIT + 0.7) : 0, flashP = 1 - prog(t, T.detect, T.detect + 0.9);
    const hits = { up: [], low: [] };
    if (t >= E_HIT) hits[ev.eSide].push({ pix: ev.ePix, color: C.electron, flash: flashE }); if (t >= T.detect) hits.up.push({ pix: ev.pPix, color: C.proton, flash: flashP });
    detector(Z_UP, hits.up, t >= E_HIT ? ev.region : null); detector(Z_LOW, hits.low);
    shell(BOX, 0.7, PAINT.gold, 0.9); shell(BOX2, 0.7, PAINT.gold, 0.9); shell(FUNNEL, 0.7, PAINT.gold, 0.9);
    lines();
    // neutrons crossing the decay volume
    if (Math.abs(cam.z - Z_DECAY) < seenZ()) {
      const a = at(0, 0, Z_DECAY), q = g.createLinearGradient(0, a[1] - 3.6 * cam.s, 0, a[1] + 3.6 * cam.s);
      q.addColorStop(0, 'rgba(225,235,255,0)'); q.addColorStop(0.5, 'rgba(225,235,255,.17)'); q.addColorStop(1, 'rgba(225,235,255,0)'); g.fillStyle = q; g.fillRect(LX, a[1] - 3.6 * cam.s, LW, 7.2 * cam.s);
      beamlet.forEach((n) => { const x = ((t * 0.42 + n.s) % 1) * 42 - 21, p = at(x, n.y * 2.5, Z_DECAY + n.z * 3.2); g.globalAlpha = 0.5 + 0.3 * n.y; ball(p[0], p[1], 3.2 + n.y, '#c9d0da'); g.globalAlpha = 1; });
      const v = at(ev.x, ev.y, Z_DECAY);
      if (!on) { const x = -21 + (ev.x + 21) * prog(t, 0.5, T.decay), p = at(x, ev.y, Z_DECAY); ball(p[0], p[1], 10, '#e8ebf0', true); if (p[0] > LX + 14) text(g, 'neutron', p[0] - 26, p[1] + 34, { fill: '#fff', w: 600 }); }
      else {
        const f = prog(t, T.decay, T.decay + 0.8), nu = ease(prog(t, T.decay, T.flight + 0.4)), o = 1 - prog(t, T.flight, T.flight + 0.5);
        if (o > 0) { const e = [v[0] - 95 * nu, v[1] + 150 * nu]; g.globalAlpha = o; g.strokeStyle = '#fff'; g.lineWidth = 2; g.setLineDash([3, 7]); g.beginPath(); g.moveTo(v[0], v[1]); g.lineTo(e[0], e[1]); g.stroke(); g.setLineDash([]); if (nu > 0.5) text(g, 'antineutrino', LX + 14, Math.max(e[1] + 26, v[1] + 130), { fill: '#fff' }); g.globalAlpha = 1; }
        if (f < 1) { const R = 14 + 120 * f, w = g.createRadialGradient(v[0], v[1], 0, v[0], v[1], R); w.addColorStop(0, 'rgba(255,255,255,' + (1 - f) + ')'); w.addColorStop(0.3, 'rgba(255,225,170,' + 0.6 * (1 - f) + ')'); w.addColorStop(1, 'rgba(255,200,120,0)'); g.globalCompositeOperation = 'lighter'; g.fillStyle = w; g.beginPath(); g.arc(v[0], v[1], R, 0, 7); g.fill(); g.globalCompositeOperation = 'source-over'; }
      }
    }
    if (on) {
      spiral(ev.ePath, iE, C.electron); spiral(ev.pPath, iP, C.proton);
      const e = at(E.x, E.y, E.z), p = at(P.x, P.y, P.z), lab = t > T.decay + 0.5;
      if (t < E_HIT) { ball(e[0], e[1], 5.5, C.electron, true); if (lab) text(g, 'electron', Math.min(e[0] + 18, LX + LW - 76 * small), e[1] + (E.z < P.z ? 22 : -10), { fill: C.electron, w: 600 }); }
      if (t < T.detect) { ball(p[0], p[1], 8, C.proton, true); if (lab) text(g, 'proton', p[0] + 20, p[1] + (E.z < P.z ? -10 : 22), { fill: C.proton, w: 600 }); }
    }
    const shade = g.createLinearGradient(0, 0, 0, H); [[0, 0.82], [0.13, 0.3], [0.22, 0], [0.8, 0], [1, 0.6]].forEach((s) => shade.addColorStop(s[0], 'rgba(8,9,11,' + s[1] + ')')); g.fillStyle = shade; g.fillRect(LX, 0, LW, H);
    const who = t < T.decay ? Z_DECAY : t < P_GO - 0.3 ? E.z : P.z;
    text(g, place(who), LX + 14, 32 + 4 * (small - 1), { fill: '#fff', w: 700, size: 19 / small * Math.min(small, 1.05) }); text(g, field(who).toFixed(1) + ' tesla', LX + 14, 32 + 24 * small, { size: 17 });
    g.restore();
    g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 1.5; g.beginPath(); g.roundRect(LX, 1, LW, H - 2, 10); g.stroke();
    // signals leave for the chassis
    const out = (side, a, b, hex) => {
      const u = prog(t, a, b), Y = side === 'up' ? 187 : 194; g.strokeStyle = '#3b4046'; g.lineWidth = 4; g.beginPath(); g.moveTo(LX + LW, Y); g.lineTo(W, Y); g.stroke();
      if (u > 0 && u < 1) { const pix = side === 'up' && hex === C.proton ? ev.pPix : ev.ePix, s = at(pix[0], pix[1], side === 'up' ? Z_UP : Z_LOW), k = ease(u); g.strokeStyle = hex; g.lineWidth = 2.5; g.globalAlpha = 0.6; g.beginPath(); g.moveTo(s[0], s[1]); const ex = s[0] + (W - s[0]) * k, ey = s[1] + (Y - s[1]) * k; g.lineTo(ex, ey); g.stroke(); g.globalAlpha = 1; ball(ex, ey, 6, hex, true); }
    };
    out('low', E_HIT + 0.1, E_HIT + 0.7, C.electron); out('up', T.detect + 0.1, T.detect + 0.6, C.proton);
    if (ev.eSide === 'up') out('up', E_HIT + 0.1, E_HIT + 0.7, C.electron);
  }
  function fit() {
    unit = sharp; small = stacked() ? 1.3 : 1;
    cv.width = Math.round(W * unit); cv.height = Math.round(H * unit);
    back = document.createElement('canvas'); back.width = cv.width; back.height = cv.height;
    const c = back.getContext('2d'); c.scale(unit, unit); hall(c);
    unitB = sharp; small = stacked() ? 1.2 : 1;
    dq.width = Math.round(DW * unitB); dq.height = Math.round(H * unitB); backB = document.createElement('canvas'); backB.width = dq.width; backB.height = dq.height;
    const b = backB.getContext('2d'); b.scale(unitB, unitB); hallB(b); screenBack(b);
  }
  const protonTime = () => ev.tof * (0.006 * prog(t, T.decay, T.flight) + 0.994 * Math.pow(prog(t, P_GO, T.detect), 1.35));

  // ---------- right picture: data acquisition ----------
  // A PXIe-1085 and a PXIe-1095 chassis, one digitizer card, its signal, the global logic and the DAQ computer
  const h = dq.getContext('2d'), DW = 670; let backB = null, unitB = 1;
  const ROW = [26, 222, 494], CH = 232, X2 = 340, PW = 318, SW = 330;
  const slab = (c, x, y, w, hh, r, fill, line) => { c.beginPath(); c.roundRect(x, y, w, hh, r || 0); if (fill) { c.fillStyle = fill; c.fill(); } if (line) { c.strokeStyle = line; c.lineWidth = 1; c.stroke(); } };
  const fade = (c, x0, y0, x1, y1, stops) => { const p = c.createLinearGradient(x0, y0, x1, y1); stops.forEach((k) => p.addColorStop(k[0], k[1])); return p; };
  const dotAt = (c, x, y, r, fill) => { c.fillStyle = fill; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
  const TITLE = { fill: '#fff', w: 600, size: 17 };

  /* Chassis front: three blank covers, then slot 1 (PXIe-8381 fiber link), slots 2 to 9 and 11 to 18
     (PXIe-5171R digitizers), slot 10 (timing). Slots are counted from 0 in the code. */
  const SLOT = 14.16, slotX = (x, i) => x + 53.9 + i * SLOT, FH = 130, MODY = 16, MODH = 94;
  const SMAY = (k) => ROW[0] + 34 + k * 7.9, GOLD = ['#7d5d20', '#efc765', '#4a3510', '#ffe9ad'], STEEL = ['#6c675b', '#dcd8cc', '#57534a', '#f7f5ee'];
  function sma(c, x, y, r, m) { dotAt(c, x + 0.5, y + 0.8, r + 0.5, 'rgba(40,34,20,.5)'); dotAt(c, x, y, r, m[0]); dotAt(c, x - 0.3, y - 0.3, r * 0.82, m[1]); dotAt(c, x, y, r * 0.5, m[2]); dotAt(c, x, y, r * 0.22, m[3]); }
  function ejector(c, X, w, y) { c.fillStyle = fade(c, 0, y, 0, y + 17, [[0, '#3a3a38'], [0.3, '#1b1b1a'], [1, '#0c0c0c']]); c.beginPath(); c.moveTo(X - 1.5, y); c.lineTo(X + w + 1, y); c.lineTo(X + w + 1, y + 5); c.lineTo(X + w - 2, y + 17); c.lineTo(X + 2, y + 17); c.lineTo(X - 1.5, y + 6); c.closePath(); c.fill(); }
  const tiny = (c, s, x, y, size, o) => text(c, s, x, y, Object.assign({ size: size / small, w: 600 }, o));
  const NEWER = 'up';                              // which detector is read by the PXIe-1095: 'up' or 'low'
  function chassis(c, x, y, master, newer) {
    c.fillStyle = 'rgba(0,0,0,.5)'; c.beginPath(); c.ellipse(x + PW / 2, y + FH + 3, PW / 2 - 8, 4, 0, 0, 7); c.fill();
    // frame: grey-green with the name below for the PXIe-1095, light with a blue edge for the PXIe-1085
    if (newer) {
      [30, PW - 42].forEach((q) => { c.fillStyle = '#17191a'; c.beginPath(); c.moveTo(x + q, y + FH - 2); c.lineTo(x + q + 13, y + FH - 2); c.lineTo(x + q + 10, y + FH + 5); c.lineTo(x + q + 3, y + FH + 5); c.closePath(); c.fill(); });
      slab(c, x + 1, y, PW - 2, FH, 6, fade(c, 0, y, 0, y + FH, [[0, '#75807b'], [0.05, '#4d5753'], [0.88, '#434c49'], [1, '#2e3533']]), '#8d9894');
      c.fillStyle = fade(c, 0, y + 5, 0, y + 14, [[0, '#f4f5f3'], [0.6, '#c3c7c4'], [1, '#8b918e']]); c.fillRect(x + 5, y + 5, PW - 10, 10);
      for (let i = 0; i < 62; i++) dotAt(c, x + 9 + i * 4.9, y + 9.5, 1, '#3a403d');
    } else {
    slab(c, x + 1, y, PW - 2, FH, 7, fade(c, 0, y, 0, y + FH, [[0, '#3c536b'], [0.5, '#22344a'], [1, '#17232f']]), '#5d7690');
    slab(c, x + 4, y + 3, PW - 8, FH - 6, 5, fade(c, 0, y, 0, y + FH, [[0, '#efeadd'], [0.5, '#d8d2c2'], [1, '#c6bfae']]));
    tiny(c, 'NI', x + 9, y + 12, 10, { w: 800, fill: '#20497a' }); tiny(c, 'PXIe-1085', x + PW - 9, y + 12, 9.5, { fill: '#20497a', align: 'right' }); tiny(c, '10 MHz REF', x + PW - 90, y + 11, 6, { fill: '#6a6455', align: 'right' });
    [84, 70].forEach((q) => sma(c, x + PW - q, y + 8.6, 3.6, STEEL));
    }
    // opening, card guides and modules
    slab(c, x + 5, y + 14.5, PW - 10, 100, 1, '#1a2836'); c.fillStyle = '#b9b2a0'; c.fillRect(x + 6.5, y + MODY, PW - 13, MODH + 2);
    const plate = (X, w) => { c.fillStyle = fade(c, X, 0, X + w, 0, [[0, '#a59e8c'], [0.08, '#f0ebdf'], [0.85, '#ddd7c8'], [1, '#97907f']]); c.fillRect(X, y + MODY, w - 0.5, MODH + 2); };
    const screw = (X, Y) => { dotAt(c, X, Y, 1.8, '#7b7566'); dotAt(c, X - 0.3, Y - 0.3, 1.2, '#f1eee6'); };
    [[7, 23], [30, 12], [42, 11.4]].forEach((q) => { plate(x + q[0], q[1]); screw(x + q[0] + 3, y + 20); screw(x + q[0] + 3, y + 108); });
    for (let i = 0; i < 18; i++) {
      const X = slotX(x, i), w = SLOT, m = X + w / 2; plate(X, w); screw(X + 4, y + 19.5); dotAt(c, X + 10.2, y + 20, 1.5, '#2a2822');
      c.fillStyle = '#2a5a94'; c.fillRect(X + 2, y + 24, 5, 2); c.fillStyle = '#8a8474'; c.fillRect(X + 2, y + 27, 9, 1);
      if (i === 0) {                               // fiber link: one transceiver, white with a black boot
        ejector(c, X, w, y + 95); c.fillStyle = 'rgba(60,54,40,.4)'; c.fillRect(X - 1, y + 57, w - 1, 37);
        c.beginPath(); c.moveTo(X - 5, y + 63); c.lineTo(X + 2, y + 54); c.lineTo(X + 11, y + 54); c.lineTo(X + 11, y + 84); c.lineTo(X + 4, y + 93); c.lineTo(X - 5, y + 93); c.closePath(); c.fillStyle = fade(c, X - 5, 0, X + 11, 0, [[0, '#aeb3b8'], [0.45, '#ffffff'], [1, '#cfd3d7']]); c.fill();
        slab(c, X + 2, y + 66, 5, 14, 1, '#24272a'); dotAt(c, X - 4, y + 84, 1.8, '#17191b');
      } else if (i === 9) {                        // timing module
        for (let k = 0; k < 8; k++) sma(c, m + (master ? (k % 2 ? -2.4 : 2.4) : 0), y + 34 + k * 7.9, 3.4, GOLD);
        if (master) ejector(c, X, w, y + 95); else { slab(c, X + 3, y + 98, w - 6, 5, 1, '#3a372e'); }
      } else {                                     // eight inputs in a zigzag, and the auxiliary connector
        for (let k = 0; k < 8; k++) sma(c, m + (k % 2 ? 2.1 : -2.1), y + 34 + k * 7.9, 3.3, STEEL);
        dotAt(c, X + 3.4, y + 101, 1.5, '#b08a3a'); slab(c, X + 6.4, y + 96.5, 4, 9.5, 1.4, '#161616'); screw(X + 6, y + 109);
      }
    }
    // bottom rail: power switch and slot numbers
    if (newer) {
      tiny(c, 'NI', x + 9, y + 125, 9.5, { w: 800, fill: '#35c98a' }); tiny(c, 'PXI', x + 25, y + 121.5, 5.5, { w: 800, fill: '#fff' }); slab(c, x + 25, y + 123, 9, 4, 1, '#59625e', '#a5aeaa'); [39, 43, 47].forEach((q) => dotAt(c, x + q, y + 124.5, 0.9, '#6fe0a0'));
      for (let i = 1; i < 18; i++) { const m = slotX(x, i) + SLOT / 2; if (i === 9) slab(c, m - 3.6, y + 114.6, 7.2, 7.2, 0.5, null, '#fff'); else dotAt(c, m, y + 118.2, 3.8, '#e9ecea'); tiny(c, String(i + 1), m, y + 120.2, 5.6, { fill: i === 9 ? '#fff' : '#1d2220', align: 'center' }); }
      tiny(c, 'PXIe-1095', x + PW - 8, y + 128, 7, { fill: '#fff', align: 'right' });
    } else {
    slab(c, x + 21, y + 117, 14, 7, 1.5, '#e9e4d6', '#6e6858'); tiny(c, 'PXI', x + 7, y + 124, 7, { w: 800, fill: '#1c1a16' }); [39, 43, 47].forEach((q) => dotAt(c, x + q, y + 120.5, 1, '#2f8a4a'));
    for (let i = 1; i < 18; i++) { dotAt(c, slotX(x, i) + SLOT / 2, y + 120.6, 3.9, i === 9 ? '#5a5444' : '#1b1a17'); tiny(c, String(i + 1), slotX(x, i) + SLOT / 2, y + 122.7, 5.6, { fill: '#fff', align: 'center' }); }
    }
  }

  // Clock and trigger cables from the PXIe-6674T to the PXIe-6672: clock (through a tee), start, sync
  const bend = (a, b, q, d) => Array.from({ length: 41 }, (_, i) => { const u = i / 40, v = 1 - u; return [0, 1].map((n) => v * v * v * a[n] + 3 * v * v * u * b[n] + 3 * v * u * u * q[n] + u * u * u * d[n]); });
  const TM = slotX(0, 9) + SLOT / 2, TS = slotX(X2, 9) + SLOT / 2, TEE = [244, ROW[0] + 44];
  const CLOCK = [
    bend([TEE[0] + 4, TEE[1] + 1], [300, ROW[0] + 60], [430, ROW[0] + 110], [TS, SMAY(1)]),
    bend([TM + 2.4, SMAY(2)], [TM + 60, ROW[0] + 90], [430, ROW[0] + 118], [TS, SMAY(2)]),
    bend([TM + 2.4, SMAY(6)], [TM + 50, ROW[0] + 114], [430, ROW[0] + 124], [TS, SMAY(4)])
  ];
  function timing(c) {
    const loops = [bend([TM + 2.4, SMAY(0)], [TM + 24, SMAY(0) - 3], [TEE[0] - 14, TEE[1] - 8], TEE), bend([TM - 2.4, SMAY(1)], [TM + 22, SMAY(1) + 16], [TEE[0] - 10, TEE[1] + 16], TEE), bend([TM + 2.4, SMAY(6)], [TM + 20, SMAY(6) + 2], [TM + 20, SMAY(4) - 2], [TM + 2.4, SMAY(4)])];
    loops.concat(CLOCK).forEach((q) => [['rgba(20,16,8,.45)', 3, 1.6], ['#c9760c', 2.4, 0], ['#ffb84d', 1, -0.4]].forEach((k) => { c.strokeStyle = k[0]; c.lineWidth = k[1]; c.lineCap = 'round'; c.beginPath(); q.forEach((p) => c.lineTo(p[0], p[1] + k[2])); c.stroke(); }));
    c.save(); c.translate(TEE[0], TEE[1]); c.rotate(0.35); slab(c, -5, -2, 11, 4, 1, '#2f62c9'); slab(c, -2, -1, 4, 8, 1, '#2350aa'); c.restore(); c.lineCap = 'butt';
  }

  // One PXIe-5171R card: inputs, signal conditioning, converters, FPGA and the two DRAM banks
  const CY = (k) => ROW[1] + 27 + k * 21.6, FP = { x: 170, y: ROW[1] + 78, s: 76 };
  function card(c) {
    const y = ROW[1]; slab(c, 0, y, PW, CH, 6, fade(c, 0, y, PW, y + CH, [[0, '#33373c'], [1, '#17191b']]), '#4a4f56');
    c.save(); c.shadowColor = 'rgba(0,0,0,.7)'; c.shadowBlur = 12 * unitB; c.shadowOffsetY = 5 * unitB; slab(c, 32, y + 10, 272, 212, 3, fade(c, 32, y, 304, y + CH, [[0, '#1f7a53'], [0.5, '#125438'], [1, '#0b3b28']])); c.restore();
    c.save(); c.beginPath(); c.rect(32, y + 10, 272, 212); c.clip(); c.strokeStyle = 'rgba(120,215,165,.26)'; c.lineWidth = 0.8;
    for (let i = 0; i < 30; i++) { const a = 30 + (i * 53) % 260, b = y + 14 + (i * 37) % 196; c.beginPath(); c.moveTo(a, b); c.lineTo(a + 26, b); c.lineTo(a + 38, b + (i % 2 ? 12 : -12)); c.lineTo(a + 70, b + (i % 2 ? 12 : -12)); c.stroke(); }
    c.restore();
    c.strokeStyle = 'rgba(232,196,110,.75)'; c.lineWidth = 1.2;
    for (let k = 0; k < 8; k++) { c.beginPath(); track8(k).forEach((p) => c.lineTo(p[0], p[1])); c.stroke(); }
    for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(FP.x + 10 + i * 11, FP.y); c.lineTo(FP.x + 10 + i * 11, y + 46); c.moveTo(FP.x + 10 + i * 11, FP.y + FP.s); c.lineTo(FP.x + 10 + i * 11, y + 184); c.stroke(); }
    for (let i = 0; i < 7; i++) { c.beginPath(); c.moveTo(FP.x + FP.s, FP.y + 20 + i * 6); c.lineTo(290, FP.y + 20 + i * 6); c.stroke(); }
    for (let i = 0; i < 60; i++) { const a = 44 + (i * 71) % 244, b = y + 14 + (i * 43) % 200; if (b > y + 18 && b < y + 214 && a < 262) continue; c.fillStyle = i % 3 ? '#c9b48a' : '#26282a'; c.fillRect(a, b, 5, 2.6); c.fillStyle = '#dfe3e5'; c.fillRect(a - 1, b, 1.3, 2.6); c.fillRect(a + 5, b, 1.3, 2.6); }
    const chip = (a, b, w, q, s, z) => { for (let i = 3; i < q - 1; i += 4) { c.fillStyle = '#cfd4d7'; c.fillRect(a - 2.5, b + i, w + 5, 1.6); } slab(c, a, b, w, q, 1.5, fade(c, a, b, a + w, b + q, [[0, '#4a4e53'], [0.35, '#232629'], [1, '#101214']])); if (s) tiny(c, s, a + w / 2, b + q / 2 + z * 0.35, z * Math.min(small, 1.1), { align: 'center', fill: '#e6eaec' }); };
    for (let k = 0; k < 8; k++) { slab(c, 48, CY(k) - 6.5, 28, 13, 1.5, fade(c, 48, CY(k) - 7, 76, CY(k) + 7, [[0, '#eef1f2'], [0.5, '#a3aaae'], [1, '#737a7f']])); chip(98, CY(k) - 8, 32, 16, 'ADC', 11.5); }
    [y + 18, y + 185].forEach((b) => [0, 1].forEach((i) => chip(158 + i * 54, b, 48, 27, 'DRAM', 13)));
    [[262, 60], [262, 156]].forEach((q) => { slab(c, q[0], y + q[1], 20, 18, 2, '#5c6166'); slab(c, q[0] + 2, y + q[1] + 2, 16, 14, 5, '#3a3e42'); });
    for (let i = 0; i < 16; i++) { c.fillStyle = '#d8dcdf'; c.fillRect(FP.x + 1.5 + i * 4.8, FP.y - 2.5, 2, FP.s + 5); c.fillRect(FP.x - 2.5, FP.y + 1.5 + i * 4.8, FP.s + 5, 2); }
    // front plate with its inputs, and the connectors to the chassis
    c.fillStyle = fade(c, 20, 0, 34, 0, [[0, '#f5f1e6'], [0.6, '#cfc9ba'], [1, '#8d8777']]); c.fillRect(22, y + 5, 11, 222);
    for (let k = 0; k < 8; k++) { c.fillStyle = fade(c, 0, CY(k) - 6, 0, CY(k) + 6, [[0, '#77736a'], [0.35, '#f7f5ee'], [1, '#5c584e']]); c.fillRect(7, CY(k) - 4.5, 16, 9); c.fillRect(17, CY(k) - 6.5, 5, 13); }
    slab(c, 15, y + 197, 8, 17, 1.5, '#121313', '#55524a');
    [[56, 50], [126, 50]].forEach((q) => { slab(c, 288, y + q[0], 20, q[1], 2, fade(c, 288, 0, 308, 0, [[0, '#e5e8e9'], [1, '#8f969a']])); for (let i = 0; i < 7; i++) { c.fillStyle = '#d9b35c'; c.fillRect(291, y + q[0] + 4 + i * 6.4, 15, 2.4); } });
  }
  const track8 = (k) => { const b = FP.y + 9 + k * 8.2; return [[22, CY(k)], [76, CY(k)], [98, CY(k)], [130, CY(k)], [142 + Math.abs(k - 3.5) * 3, CY(k)], [156, b], [FP.x, b]]; };
  // The metal cover of the module. It lifts when a pulse arrives, to show the board.
  function cover(c, open) {
    if (open >= 1) return; const y = ROW[1] + 9 - 26 * open; c.save(); c.beginPath(); c.rect(1, ROW[1] + 1, PW - 2, CH - 2); c.clip(); c.globalAlpha = 1 - open;
    slab(c, 34, y, 262, 214, 3, fade(c, 34, y, 296, y + 214, [[0, '#f3efe4'], [0.35, '#d6d0c1'], [0.6, '#e9e4d7'], [1, '#a9a292']]), '#8f8878');
    for (let i = 0; i < 9; i++) { c.fillStyle = '#1d1d1b'; c.fillRect(206 + i * 9, y + 1, 5, 212); c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(211 + i * 9, y + 1, 1, 212); }
    [[46, 14], [46, 200], [192, 14], [192, 200], [225, 107], [277, 107]].forEach((q) => { dotAt(c, q[0], y + q[1], 5, '#8a8372'); dotAt(c, q[0] - 0.4, y + q[1] - 0.4, 4, '#f2efe6'); c.strokeStyle = '#6b6555'; c.lineWidth = 1.1; c.beginPath(); c.moveTo(q[0] - 2.4, y + q[1]); c.lineTo(q[0] + 2.4, y + q[1]); c.moveTo(q[0], y + q[1] - 2.4); c.lineTo(q[0], y + q[1] + 2.4); c.stroke(); });
    const D = { fill: '#26241e' }; text(c, 'PXIe-5171R', 48, y + 72, { fill: '#20497a', w: 700, size: 19 / small * Math.min(small, 1.1) });
    ['8 channels', '14 bits', '250 million', 'samples a second'].forEach((q, i) => text(c, q, 48, y + 96 + i * 19 * Math.min(small, 1.1), Object.assign({ size: 14.5 / small * Math.min(small, 1.1) }, D)));
    c.restore();
  }
  function lid(hot, glow) {                        // the FPGA, lit while it filters a pulse
    const c = h, x = FP.x, y = FP.y, z = FP.s;
    if (glow > 0) { const q = c.createRadialGradient(x + z / 2, y + z / 2, 10, x + z / 2, y + z / 2, 74); q.addColorStop(0, hot + 'aa'); q.addColorStop(1, hot + '00'); c.globalAlpha = glow; c.globalCompositeOperation = 'lighter'; c.fillStyle = q; c.fillRect(x - 40, y - 40, z + 80, z + 80); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; }
    slab(c, x, y, z, z, 2, '#2a3b33'); slab(c, x + 5, y + 5, z - 10, z - 10, 3, fade(c, x, y, x + z, y + z, [[0, '#f0f2f3'], [0.4, '#b3b9bd'], [0.55, '#d6dadc'], [1, '#7d8488']]));
    if (glow > 0) { c.globalAlpha = 0.55 * glow; slab(c, x + 5, y + 5, z - 10, z - 10, 3, hot); c.globalAlpha = 1; }
    const f = Math.min(small, 1.1); tiny(c, 'FPGA', x + z / 2, y + 34, 18 * f, { fill: '#16181a', w: 700, align: 'center' }); tiny(c, 'Kintex-7', x + z / 2, y + 49, 12.5 * f, { fill: '#2a2e31', align: 'center' }); tiny(c, '410T', x + z / 2, y + 62, 12 * f, { fill: '#2a2e31', align: 'center' });
  }

  // The host computer: a tower workstation that receives both fibers
  const TW = { x: 238, y: ROW[2] + 12, w: 72, h: 198 };
  function tower(c) {
    const x = TW.x, y = TW.y, w = TW.w, q = TW.h, f = 50;
    c.fillStyle = 'rgba(0,0,0,.55)'; c.beginPath(); c.ellipse(x + w / 2, y + q + 1, w / 2 + 3, 4, 0, 0, 7); c.fill();
    c.beginPath(); c.moveTo(x + f, y); c.lineTo(x + w, y + 14); c.lineTo(x + w, y + q - 12); c.lineTo(x + f, y + q); c.closePath(); c.fillStyle = fade(c, x + f, 0, x + w, 0, [[0, '#4a423d'], [1, '#26211e']]); c.fill();
    slab(c, x, y + 1, f, q - 1, 2, fade(c, x, 0, x + f, 0, [[0, '#5a514b'], [0.3, '#413934'], [1, '#2a2522']]), '#6d635c');
    slab(c, x + 17, y, f - 17, 17, 2, fade(c, x, y, x + f, y + 17, [[0, '#f2f3f4'], [0.5, '#a9adb0'], [1, '#d6d9db']]));
    slab(c, x + 18, y + 19, f - 20, q - 24, 1, '#0e0d0c'); c.save(); c.beginPath(); c.rect(x + 18, y + 19, f - 20, q - 24); c.clip(); c.strokeStyle = '#4b443f'; c.lineWidth = 1;
    for (let i = -8; i < 48; i++) { c.beginPath(); c.moveTo(x + 18, y + 19 + i * 5); c.lineTo(x + f - 2, y + 19 + i * 5 + 24); c.moveTo(x + 18, y + 19 + i * 5 + 24); c.lineTo(x + f - 2, y + 19 + i * 5); c.stroke(); } c.restore();
    slab(c, x + 3, y + 6, 11, 5, 1, '#181614', '#8d837b'); for (let i = 0; i < 4; i++) slab(c, x + 2.5 + i * 3.2, y + 17, 2, 8, 0.5, '#0c0b0a', '#7c726a');
    slab(c, x + 2, y + 32, 13, 60, 1, '#37302c', '#6d635c'); slab(c, x + 2, y + 32, 13, 9, 1, null, '#6d635c');
  }

  function monitor(c) {
    const x = X2, y = ROW[2], w = SW, hh = 196;
    c.fillStyle = 'rgba(0,0,0,.5)'; c.beginPath(); c.ellipse(x + w / 2, y + 221, 92, 5, 0, 0, 7); c.fill();
    c.fillStyle = fade(c, x + w / 2 - 22, 0, x + w / 2 + 22, 0, [[0, '#4c5155'], [0.35, '#c3c8cb'], [1, '#3f4447']]); c.fillRect(x + w / 2 - 20, y + hh - 2, 40, 20);
    slab(c, x + w / 2 - 74, y + 212, 148, 8, 4, fade(c, 0, y + 212, 0, y + 220, [[0, '#d4d8da'], [1, '#5b6165']]));
    slab(c, x, y, w, hh, 8, fade(c, 0, y, 0, y + hh, [[0, '#3c4043'], [0.04, '#1d2022'], [1, '#0f1112']]), '#6d7478'); dotAt(c, x + w - 14, y + hh - 6, 1.8, '#5be07c');
    slab(c, x + 8, y + 8, w - 16, hh - 20, 2, '#0a1016');
  }
  function hallB(c) {
    text(c, 'Upper chassis, at −30 kV', 0, 16, TITLE); text(c, 'Lower chassis', X2, 16, TITLE);
    text(c, 'One digitizer module', 0, 212, TITLE); text(c, 'Waveform and trigger checks', X2, 212, TITLE);
    text(c, 'Global logic on the host', 0, 484, TITLE); text(c, 'DAQ computer', X2, 484, TITLE);
    c.strokeStyle = '#3b4046'; c.lineWidth = 4; c.lineJoin = 'round'; [WIRE.up, WIRE.low].forEach((q) => { c.beginPath(); q.forEach((p) => c.lineTo(p[0], p[1])); c.stroke(); });
    c.strokeStyle = '#d8792b'; c.lineWidth = 2; [FIBER.up, FIBER.low].forEach((q) => { c.beginPath(); q.forEach((p) => c.lineTo(p[0], p[1])); c.stroke(); });
    c.strokeStyle = '#3b4046'; c.lineWidth = 4; c.beginPath(); LINK.forEach((p) => c.lineTo(p[0], p[1])); c.stroke();
    chassis(c, 0, ROW[0], true, NEWER === 'up'); chassis(c, X2, ROW[0], false, NEWER === 'low'); card(c); monitor(c);
    [FIBER.up, FIBER.low].forEach((q) => { c.strokeStyle = '#7a3f10'; c.lineWidth = 3; c.beginPath(); q.slice(0, 4).forEach((p) => c.lineTo(p[0], p[1])); c.stroke(); c.strokeStyle = '#ff9a3c'; c.lineWidth = 1.8; c.stroke(); });
    timing(c);
    const M = { size: 12.5, align: 'center', fill: '#e4e0d6' }; [0, X2].forEach((x, i) => { text(c, 'PXIe-8381', slotX(x, 0) + 7, 171, M); text(c, i ? 'PXIe-6672' : 'PXIe-6674T', slotX(x, 9) + 7, 171, M); });
    slab(c, X2, ROW[1], SW, CH, 6, '#0b1218', '#4a4f56');
    c.strokeStyle = 'rgba(130,165,190,.16)'; c.lineWidth = 1; for (let i = 0; i <= 14; i += 2) { c.beginPath(); c.moveTo(SX(i), ROW[1] + 10); c.lineTo(SX(i), ROW[1] + 204); c.stroke(); } for (let i = -1; i <= 1; i += 0.5) { c.beginPath(); c.moveTo(SX(0), SY(i)); c.lineTo(SX(14), SY(i)); c.stroke(); }
    [0, 4, 8, 12].forEach((i) => text(c, i + (i === 12 ? ' µs' : ''), SX(i), ROW[1] + 222, { size: 13, align: i ? 'center' : 'left' }));
    slab(c, 0, ROW[2], PW, 222, 6, fade(c, 0, ROW[2], 0, ROW[2] + 222, [[0, '#2b2f33'], [1, '#17191b']]), '#4a4f56');
    tower(c);
  }
  const WIRE = { up: [[0, 187], [117, 187], [117, 157]], low: [[0, 194], [X2 + 117, 194], [X2 + 117, 157]] };
  const FIBER = { up: [[50, 111], [36, 113], [25, 124], [22, 158], [22, 180], [325, 180], [325, 540], [TW.x + TW.w, 540]], low: [[X2 + 50, 111], [X2 + 36, 113], [X2 + 25, 124], [X2 + 22, 158], [X2 + 22, 180], [333, 180], [333, 556], [TW.x + TW.w, 556]] };
  const LINK = [[TW.x + TW.w, 640], [X2 + 2, 640]];
  const SX = (us) => X2 + 12 + us / 14 * (SW - 24), SY = (v) => ROW[1] + 107 - v * 80, THR = 0.2;

  /* The signal of one pixel: 14 µs sampled every 20 ns here (4 ns in Nab), with a 40 ns rise and a
     5 µs decay. The filter undoes the decay, then subtracts two trapezoids, 1.6 µs rise and 0.4 µs flat. */
  const N = 700, STEP = 0.02, L1 = 80, G1 = 20;
  function record(height) {
    const raw = [], x = [], out = []; let sum = 0, slow = 0;
    for (let i = 0; i < N; i++) {
      const q = i * STEP - 4, gauss = (Math.random() + Math.random() + Math.random() + Math.random() - 2) * 1.7; slow = 0.9 * slow + gauss * 1.4;
      const v = (q > 0 ? height * (1 - Math.exp(-q / 0.018)) * Math.exp(-q / 5) : 0) + gauss * 3 + slow; raw.push(v); sum += v * STEP / 5; x.push(v + sum);
    }
    const mean = (n) => { let a = 0; for (let k = 0; k < L1; k++) a += n - k >= 0 ? x[n - k] : 0; return a / L1; };
    const trapz = (n) => n < 0 ? 0 : mean(n) - mean(n - L1 - G1);
    for (let i = 0; i < N; i++) out.push(i < 2 * L1 + G1 ? 0 : trapz(i - L1 - G1) - trapz(i));
    let zero = 0; for (let i = 280; i < 480; i++) if (out[i] < 0 && out[i + 1] >= 0) zero = i;
    // the three checks: below the threshold, through zero, above the threshold again
    const cut = THR * height * 1.12; let first = zero, second = zero; while (first > 0 && out[first] > -cut) first--; while (first > 0 && out[first] <= -cut) first--; while (second < N - 1 && out[second] < cut) second++;
    return { raw: raw, out: out, top: height, first: first, second: second, zero: zero, read: zero + L1 / 2 + 0.75 * G1 };
  }
  const quiet = Array.from({ length: 512 }, () => (Math.random() + Math.random() + Math.random() - 1.5) * 0.07);

  function run(pts, u) {                           // a point at the fraction u along a polyline
    let L = 0; const seg = []; for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(l); L += l; }
    let d = clamp(u) * L, i = 0; while (i < seg.length - 1 && d > seg[i]) { d -= seg[i]; i++; }
    const f = seg[i] ? d / seg[i] : 0; return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f];
  }
  function spark(c, pts, u, hex, r) {
    if (u <= 0 || u >= 1) return; const p = run(pts, u), q = c.createRadialGradient(p[0], p[1], 0, p[0], p[1], r * 3.2);
    q.addColorStop(0, '#ffffff'); q.addColorStop(0.25, hex); q.addColorStop(1, hex + '00'); c.globalCompositeOperation = 'lighter'; c.fillStyle = q; c.beginPath(); c.arc(p[0], p[1], r * 3.2, 0, 7); c.fill(); c.globalCompositeOperation = 'source-over';
  }

  // Screen of the DAQ computer
  const MX = X2 + 16, MY = ROW[2] + 14, DX = (Te) => MX + 6 + Te / 782 * 188, DY = (p2) => ROW[2] + 160 - p2 / (E0 * E0 - ME * ME) * 76;
  const past = Array.from({ length: 900 }, simulate).map((e) => [e.Te, e.p2]), kept = [];
  const EDGE = (function () { const a = [], b = []; for (let i = 0; i <= 60; i++) { const E = ME + (E0 - ME) * i / 60, p = Math.sqrt(Math.max(E * E - ME * ME, 0)), q = E0 - E; a.push([(E - ME) * 1000, (p + q) * (p + q)]); b.push([(E - ME) * 1000, (p - q) * (p - q)]); } return a.concat(b.reverse()); })();
  const spectrum = (Te) => { const E = Te / 1000 + ME, q = E0 - E; return Math.sqrt(E * E - ME * ME) * E * q * q / 0.31; };   // shape of the electron spectrum
  function screenBack(c) {
    c.beginPath(); EDGE.forEach((q) => c.lineTo(DX(q[0]), DY(q[1]))); c.closePath(); c.fillStyle = '#10222f'; c.fill(); c.strokeStyle = '#7f98a9'; c.lineWidth = 1.2; c.stroke();
    past.forEach((q) => { c.fillStyle = ['#2f6f9d', '#3d9fb0', '#7fd0a8', '#d9d36a'][Math.floor(clamp(spectrum(q[0])) * 3.99)]; c.globalAlpha = 0.75; c.fillRect(DX(q[0]) - 0.9, DY(q[1]) - 0.9, 1.8, 1.8); }); c.globalAlpha = 1;
    text(c, 'electron energy', DX(391), ROW[2] + 177, { size: 13, align: 'center' });
    [['upper', MY + 88], ['lower', MY + 142]].forEach((q) => PIX.forEach((k) => { c.beginPath(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; c.lineTo(HX(k[0]) + 2 * Math.cos(a), q[1] + k[1] * 3.9 + 2 * Math.sin(a)); } c.fillStyle = '#26404f'; c.fill(); }));
  }
  const HX = (x) => MX + 262 + x * 3.9;

  function drawDaq() {
    if (!backB) return; const c = h;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, dq.width, dq.height); c.drawImage(backB, 0, 0); c.setTransform(unitB, 0, 0, unitB, 0, 0); c.lineJoin = 'round'; c.lineCap = 'butt';
    const e0 = E_HIT + 1, p0 = T.digitize, isP = t >= p0, isE = !isP && t >= e0, busy = isP || isE;
    const hot = isP ? C.proton : C.electron, side = isP ? 'up' : ev.eSide, from = isP ? p0 : e0, slot = isP ? ev.pCard : ev.eCard, chan = PIX.indexOf(isP ? ev.pPix : ev.ePix) % 8, sig = isP ? ev.pSig : ev.eSig;
    const xOf = (k) => k === 'up' ? 0 : X2;
    // chassis: status lights, and the card that took the hit
    ['up', 'low'].forEach((k, n) => { for (let i = 0; i < 18; i++) if (Math.sin(t * 8 + i * 2.3 + n) > -0.5) dotAt(c, slotX(xOf(k), i) + 10.2, ROW[0] + 20, 1.3, '#4be36f'); });
    CLOCK.forEach((q, i) => { const p = run(q, (t * 0.7 + i * 0.37) % 1); dotAt(c, p[0], p[1], 1.7, '#fff'); });
    const mark = (k, i, hex, o) => { const x = slotX(xOf(k), i), y = ROW[0] + MODY; c.globalAlpha = 0.45 * o; c.fillStyle = hex; c.fillRect(x, y, SLOT - 0.5, MODH + 2); c.globalAlpha = o; c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.strokeRect(x, y, SLOT - 0.5, MODH + 2); c.globalAlpha = 1; };
    if (t >= e0) mark(ev.eSide, ev.eCard, C.electron, isP ? 0.6 : 1); if (isP) mark('up', ev.pCard, C.proton, 1);
    spark(c, WIRE[ev.eSide], prog(t, E_HIT + 0.7, e0), C.electron, 5); spark(c, WIRE.up, prog(t, T.detect + 0.6, p0), C.proton, 5);
    if (busy) { const x = slotX(xOf(side), slot), y = ROW[0] + MODY + MODH + 2; c.globalAlpha = 0.4 * prog(t, from, from + 0.3); c.strokeStyle = hot; c.lineWidth = 1.4; c.beginPath(); c.moveTo(x, y); c.lineTo(1, ROW[1]); c.moveTo(x + SLOT, y); c.lineTo(PW - 1, ROW[1]); c.stroke(); slab(c, 0, ROW[1], PW, CH, 6, null, hot); c.globalAlpha = 1; }
    // samples stream through the card all the time; the pulse stands out
    for (let k = 0; k < 8; k++) for (let i = 0; i < 2; i++) { const p = run(track8(k), (t * 0.55 + k * 0.13 + i * 0.5) % 1); if (p[0] < 95 || p[0] > 133) dotAt(c, p[0], p[1], 1.5, 'rgba(190,255,215,.8)'); }
    for (let i = 0; i < 4; i++) { const u = (t * 0.8 + i * 0.25) % 1, x = FP.x + 10 + i * 11; dotAt(c, x, FP.y - u * 30, 1.3, 'rgba(190,255,215,.8)'); dotAt(c, x + 11, FP.y + FP.s + u * 28, 1.3, 'rgba(190,255,215,.8)'); }
    const d = t - from, busyLid = busy ? prog(d, 0.6, 0.9) * (1 - prog(d, 2.2, 2.6)) : 0;
    if (busy) { c.strokeStyle = hot; c.lineWidth = 2.4; c.globalAlpha = 0.9 * (1 - prog(d, 2.2, 2.8)); const q = track8(chan), n = prog(d, 0.05, 0.75); c.beginPath(); for (let i = 0; i <= 40; i++) { const p = run(q, n * i / 40); c.lineTo(p[0], p[1]); } c.stroke(); c.globalAlpha = 1; spark(c, q, n, hot, 5);
      const w = prog(d, 0.75, 1.1); if (w > 0) { c.globalAlpha = 0.85 * (1 - prog(d, 2.2, 2.8)); c.strokeStyle = hot; [[-1, 0], [1, FP.s]].forEach((s) => { c.beginPath(); c.moveTo(FP.x + 36, FP.y + s[1]); c.lineTo(FP.x + 36, FP.y + s[1] + s[0] * 30 * w); c.stroke(); }); c.globalAlpha = 1; } }
    lid(hot, busyLid);
    // every sample also goes to the ring buffer; a request from the host reads the event back
    const ask = T.logic + 2, back = prog(t, ask, ask + 0.3) * (1 - prog(t, ask + 0.8, ask + 1.1));
    if (back > 0) { c.globalAlpha = back; [ROW[1] + 18, ROW[1] + 185].forEach((b) => slab(c, 156, b - 2, 106, 31, 3, 'rgba(255,255,255,.22)', '#fff')); c.globalAlpha = 1; }
    slab(c, 158, ROW[1] + 50, 102, 15, 2, 'rgba(8,44,29,.92)');
    tiny(c, 'ring buffer, 402 ms', 211, ROW[1] + 61, 11 * Math.min(small, 1.05), { fill: '#fff', align: 'center' });
    if (busy) spark(c, [[FP.x + FP.s, FP.y + 36], [300, FP.y + 36]], prog(d, 1.95, 2.3), hot, 5);
    cover(c, ease(prog(t, E_HIT + 0.35, E_HIT + 0.95)) * (1 - ease(prog(t, T.display + 0.2, T.display + 0.9))));
    // waveform and filter
    const base = SY(0); c.lineWidth = 1.4;
    if (!busy) { c.strokeStyle = '#9fb2c0'; c.beginPath(); const o = Math.floor(t * 60); for (let i = 0; i < 300; i++) c.lineTo(SX(i * 14 / 299), base - 80 * quiet[(i + o) % 512]); c.stroke(); text(c, 'Waiting for a pulse', SX(0) + 6, ROW[1] + 30, { size: 15 }); }
    else {
      const end = Math.floor(prog(d, 0.1, 1.9) * (N - 1)), S = 1 / sig.top / 1.12;
      c.strokeStyle = 'rgba(255,255,255,.35)'; c.setLineDash([4, 4]); c.beginPath(); [-THR, THR].forEach((q) => { c.moveTo(SX(0), SY(q)); c.lineTo(SX(14), SY(q)); }); c.stroke(); c.setLineDash([]);
      c.save(); c.beginPath(); c.rect(X2 + 2, ROW[1] + 4, SW - 4, 202); c.clip();
      c.strokeStyle = '#d5dde3'; c.beginPath(); for (let i = 0; i <= end; i += 2) c.lineTo(SX(i * STEP), SY(sig.raw[i] * S)); c.stroke();
      c.strokeStyle = hot; c.lineWidth = 2.6; c.beginPath(); for (let i = 0; i <= end; i += 2) c.lineTo(SX(i * STEP), SY(sig.out[i] * S)); c.stroke(); c.restore();
      const note = (i, s, dx, dy, al, shape) => {
        if (end < i) return; const x = SX(i * STEP), y = SY(sig.out[Math.round(i)] * S), n = shape || 0;
        c.beginPath(); if (n) for (let k = 0; k < n; k++) c.lineTo(x + 6.5 * Math.sin(k * 2 * Math.PI / n), y - 6.5 * Math.cos(k * 2 * Math.PI / n)); else c.arc(x, y, 5, 0, 7);
        c.closePath(); c.fillStyle = '#0b1218'; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke();
        c.strokeStyle = '#0b1218'; c.lineWidth = 4; c.lineJoin = 'round'; c.font = '600 ' + 14 * small + 'px ' + FONT; c.textAlign = al; c.strokeText(s, x + dx, y + dy); text(c, s, x + dx, y + dy, { size: 14, w: 600, fill: '#fff', align: al });
      };
      note(sig.first, 'threshold', -11, 14, 'right'); note(sig.zero, 'zero crossing', 12, 15, 'left', 4); note(sig.second, 'threshold again', 12, 2, 'left', 3);
      if (end >= sig.read) { const x = SX(sig.read * STEP), y = SY(sig.out[Math.round(sig.read)] * S); dotAt(c, x, y, 4.5, '#fff'); dotAt(c, x, y, 2.6, hot); text(c, 'energy', x + 12, y + 4, { size: 14, w: 600, fill: '#fff' }); }
      text(c, 'signal', SX(0.2), ROW[1] + 26, { size: 14, fill: '#d5dde3' }); text(c, 'filter', SX(0.2), ROW[1] + 26 + 18 * small, { size: 14, w: 600, fill: hot });
    }
    // triggers travel by fiber to the host
    const eIn = e0 + 2.6, pIn = T.logic + 0.4; spark(c, FIBER[ev.eSide], prog(t, e0 + 2.1, eIn), C.electron, 4.5); spark(c, FIBER.up, prog(t, T.logic - 0.3, pIn), C.proton, 4.5);
    logic(c, eIn, pIn);
    screen(c);
  }

  // Triggers on a time axis that starts at the electron, and the steps the host computer takes
  const TX = (us) => 62 + us / 60 * 162;
  function logic(c, eIn, pIn) {
    const y = ROW[2], yU = y + 30, yL = y + 58, seenE = t >= eIn, seenP = t >= pIn, match = t >= pIn + 1.1;
    text(c, 'upper', 10, yU + 5, { size: 14 }); text(c, 'lower', 10, yL + 5, { size: 14 });
    if (seenP) { const a = Math.max(0, ev.tof - 60), b = ev.tof - 12, u = ease(prog(t, pIn + 0.2, pIn + 0.9)); c.fillStyle = glass(C.proton, 0.2); c.fillRect(TX(b - (b - a) * u) - 5, yU - 15, (TX(b) - TX(b - (b - a) * u)) + 5, yL - yU + 30); }
    c.strokeStyle = '#6a7178'; c.lineWidth = 1.2; [yU, yL].forEach((q) => { c.beginPath(); c.moveTo(60, q); c.lineTo(228, q); c.stroke(); });
    const tick = (us, k, hex, hh) => { c.strokeStyle = hex; c.lineWidth = hh > 9 ? 3.5 : 1.5; const q = k === 'up' ? yU : yL; c.beginPath(); c.moveTo(TX(us), q - hh); c.lineTo(TX(us), q + hh); c.stroke(); };
    const now = !seenE ? -1 : seenP ? ev.tof : Math.min(ev.tof, t < T.detect ? protonTime() : ev.tof);
    ev.stray.forEach((q) => { if (q[0] < now || seenP) tick(q[0], q[1], '#7c848c', 6); });
    if (seenE) tick(0, ev.eSide, C.electron, 12); if (seenP) tick(ev.tof, 'up', C.proton, 12);
    if (seenE && !seenP) { c.strokeStyle = 'rgba(255,255,255,.65)'; c.lineWidth = 1; c.beginPath(); c.moveTo(TX(now), yU - 14); c.lineTo(TX(now), yL + 14); c.stroke(); }
    text(c, 'Fiber link: PCIe-8381', 10, y + 206, { size: 13 });
    [0, 20, 40].forEach((q) => text(c, q + (q === 40 ? ' µs' : ''), TX(q), yL + 32, { size: 13, align: 'center' }));
    if (match) { c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.moveTo(TX(0), (ev.eSide === 'up' ? yU : yL) - 13); c.quadraticCurveTo((TX(0) + TX(ev.tof)) / 2, yU - 34, TX(ev.tof), yU - 13); c.stroke(); }
    const lines = [[seenE, 'Electron, ' + ev.Te.toFixed(0) + ' keV', C.electron], [seenP, 'Proton, ' + ev.tof.toFixed(1) + ' µs later', C.proton], [match, 'Read waveforms', '#fff']];
    lines.forEach((q, i) => { const Y = y + 116 + i * 23; dotAt(c, 17, Y - 5, 5, q[0] ? q[2] : '#3b4046'); text(c, q[0] ? q[1] : ['Sort the triggers in time', 'Find a proton', 'Look back 12 to 60 µs'][i], 30, Y, { size: 15.5, w: q[0] ? 600 : 400, fill: q[0] ? q[2] : '#8f969c' }); });
    dotAt(c, TW.x + 8.5, TW.y + 8.5, 1.6, '#ffffff'); dotAt(c, TW.x + 8.5, TW.y + 50, 1.5, Math.sin(t * 13) > 0 ? '#4be36f' : '#24523a');
    // the request goes back to the cards, and the waveforms return
    [['up', C.proton], [ev.eSide, C.electron]].forEach((q, i) => { spark(c, FIBER[q[0]].slice().reverse(), prog(t, pIn + 1.2 + i * 0.1, pIn + 1.6 + i * 0.1), '#ffffff', 3.5); spark(c, FIBER[q[0]], prog(t, pIn + 1.7 + i * 0.12, pIn + 2.2 + i * 0.12), q[1], 4.5); });
    spark(c, LINK, prog(t, T.display - 0.1, T.display + 0.2), '#ffffff', 4);
  }
  function screen(c) {
    const y0 = MY + 42, u = prog(t, T.display + 0.1, T.display + 1.7), X = (us) => MX + 4 + (us + 4) / 54 * 290;
    kept.forEach((q) => dotAt(c, DX(q[0]), DY(q[1]), 2.4, tone(C.proton, 0.5)));
    if (u <= 0) { text(c, t < T.display ? 'Run in progress' : '', MX + 4, MY + 18, { size: 15, fill: '#9fb2c0' }); c.strokeStyle = '#3d5260'; c.lineWidth = 1; c.beginPath(); c.moveTo(X(-4), y0); c.lineTo(X(50), y0); c.stroke(); return; }
    const wave = (at, sig, hh, hex) => { c.strokeStyle = hex; c.lineWidth = 1.8; c.beginPath(); for (let us = -4; us <= -4 + 54 * u; us += 0.12) { const i = Math.round((us - at + 4) / STEP), v = i < 0 ? 0 : i < N ? sig.raw[i] / sig.top : Math.exp((at - us) / 5); c.lineTo(X(us), y0 - v * hh); } c.stroke(); };
    wave(0, ev.eSig, 38, C.electron); wave(ev.tof, ev.pSig, 20, C.proton);
    const v = prog(t, T.display + 1.8, T.display + 2.6);
    if (v > 0) {
      ev.region.forEach((k) => { c.beginPath(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; c.lineTo(HX(k[0]) + 2 * Math.cos(a), MY + 88 + k[1] * 3.9 + 2 * Math.sin(a)); } c.fillStyle = tone(C.proton, -0.4); c.fill(); });
      const mark = (pix, yy, hex) => { dotAt(c, HX(pix[0]), yy + pix[1] * 3.9, 2.7, hex); }; mark(ev.pPix, MY + 88, C.proton); mark(ev.ePix, ev.eSide === 'up' ? MY + 88 : MY + 142, C.electron);
      const x = DX(ev.Te), y = DY(ev.p2); c.strokeStyle = C.proton; c.lineWidth = 2.5; c.globalAlpha = 1 - 0.6 * v; c.beginPath(); c.arc(x, y, 5 + 20 * v, 0, 7); c.stroke(); c.globalAlpha = 1; dotAt(c, x, y, 5, '#fff'); dotAt(c, x, y, 3.6, C.proton);
    }
  }

  // ---------- one event ----------
  /* Each replay is a new decay. Both particles land in the ring around the central pixel, at random:
     the electron on any of the six pixels, the proton on the opposite pixel or on one of its two
     neighbors in the ring. A pixel is not used twice in a row. */
  let ev = {};
  const pixel = (q) => PIX.reduce((b, h) => Math.hypot(h[0] - q.x, h[1] - q.y) < Math.hypot(b[0] - q.x, b[1] - q.y) ? h : b);
  const oneOf = (list) => list[Math.floor(Math.random() * list.length)];
  const angle = (h) => Math.atan2(h[1], h[0]), sixth = (a) => ((Math.round(a / (Math.PI / 3)) % 6) + 6) % 6;
  function newEvent() {
    const wantE = oneOf(RING.filter((h) => h !== ev.ePix)), wantP = oneOf(RING.filter((h) => h !== ev.pPix && (h === wantE || near(h, wantE))));
    const step = sixth(angle(wantP) - angle(wantE));
    for (;;) {
      ev = simulate();
      if (ev.Te < 100) continue;                    // electrons below about 90 keV do not trigger the lower detector
      const cp = 0.78 + 0.21 * Math.random(), sp = Math.sqrt(1 - cp * cp), ca = ev.toProton;  // protons inside the filter's upward cone
      const ce = cp * ca + sp * Math.sqrt(1 - ca * ca) * Math.cos(Math.random() * 6.283);
      if (ce > -0.15) continue;                     // the electron goes to the lower detector
      const a = Math.random() * 6.283, d = 1.6 * Math.sqrt(Math.random());
      ev.x = d * Math.cos(a); ev.y = d * Math.sin(a);
      ev.ePath = track(ev.pe, ce, ev.x, ev.y, -1, ME);
      const e = pixel(ev.ePath[ev.ePath.length - 1]); if (ev.ePath[ev.ePath.length - 1].z !== Z_LOW || !RING.includes(e)) continue;
      ev.pPath = track(Math.sqrt(ev.p2), cp, ev.x, ev.y, 1, MP);
      const q = ev.pPath[ev.pPath.length - 1]; if (q.t > 45 || q.z !== Z_UP) continue;
      // a different starting phase turns the whole spiral about its field line: find one that ends on the wanted pixel
      const spun = (o, f) => { const m = spread(o.z), x = o.x - ev.x * m, y = o.y - ev.y * m; return { x: ev.x * m + x * Math.cos(f) - y * Math.sin(f), y: ev.y * m + x * Math.sin(f) + y * Math.cos(f) }; };
      for (let i = 0; i < 40 && !ev.pPix; i++) {
        const f = Math.random() * 6.283, h = pixel(spun(q, f));
        if (RING.includes(h) && sixth(angle(h) - angle(e)) === step) { ev.pPix = h; ev.pPath.forEach((o) => Object.assign(o, spun(o, f))); }
      }
      if (!ev.pPix) continue;
      // the magnet looks the same from every side, so turn the whole decay until the electron lands on its pixel
      const w = sixth(angle(wantE) - angle(e)) * Math.PI / 3, cw = Math.cos(w), sw = Math.sin(w), turn = (q) => { const x = q.x; q.x = x * cw - q.y * sw; q.y = x * sw + q.y * cw; };
      turn(ev); ev.ePath.forEach(turn); ev.pPath.forEach(turn); break;
    }
    ev.tof = ev.pPath[ev.pPath.length - 1].t; ev.eSide = 'low'; ev.ePix = wantE; ev.pPix = wantP;
    ev.region = [wantE].concat(PIX.filter((h) => h !== wantE && near(h, wantE)));
    const slot = (h) => { const i = Math.floor(PIX.indexOf(h) / 8); return i < 8 ? i + 1 : i + 2; };  // eight pixels to a card
    ev.eCard = slot(ev.ePix); ev.pCard = slot(ev.pPix);
    ev.eSig = record(ev.Te * 3); ev.pSig = record(48 + 12 * Math.random());   // about 3 ADC counts per keV
    ev.stray = Array.from({ length: 5 }, () => [4 + 52 * Math.random(), Math.random() < 0.3 ? 'up' : 'low']);
  }

  // ---------- the camera and the steps ----------
  // box: the part of the 1290 by 720 picture to show, with a second choice for narrow screens
  const STEPS = {
    whole: { from: 0, to: 22, rate: 1, box: [0, 0, 1290, 720], go: true },
    beam: { from: 0.1, to: 2.38, rate: 0.7, box: [0, 330, 610, 390], tall: [0, 330, 335, 390] },
    decay: { from: 2.2, to: 3.95, rate: 0.45, box: [348, 130, 265, 420] },
    electron: { from: 4.35, to: 5.85, rate: 0.5, box: [348, 130, 265, 420], tall: [348, 170, 265, 340] },
    flight: { from: 5.9, to: 10.55, rate: 1, box: [0, 0, 614, 720] },
    detector: { from: 10.2, to: 11.5, rate: 0.45, box: [348, 130, 265, 420], tall: [348, 170, 265, 340] },
    chassis: { from: 10.9, to: 13, rate: 0.6, box: [619, 0, 671, 174], tall: [619, 0, 330, 174] },
    module: { from: 11.4, to: 14, rate: 0.6, box: [619, 197, 321, 259] },
    trigger: { from: 11.4, to: 13.8, rate: 0.55, box: [959, 197, 331, 259] },
    logic: { from: 13.6, to: 16.75, rate: 0.7, box: [619, 469, 321, 251] },
    computer: { from: 16.7, to: 21.9, rate: 0.9, box: [959, 469, 331, 251] }
  };
  const view = document.getElementById('journey-view'), v2 = view.getContext('2d'), clock = document.getElementById('journey-clock'), btn = document.getElementById('journey-play');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let sharp = 2, wide = 1, high = 1, dpr = 1, now = 'whole', t = 0, hold = 0, playing = !reduced.matches, seen = true, last = 0;
  let from = null, look = null, glide = 1, cap = 2, slow = 0, was = null;

  const tour = document.getElementById('parts'), cards = {}, first = root.querySelector('.first');
  document.querySelectorAll('[data-step]').forEach((p) => { cards[p.dataset.step] = p.firstElementChild; });
  // On a phone the first screen shows the electronics below the spectrometer, so that both stay readable
  const stacked = () => tour.hidden && wide < 600;

  /* Where the picture goes: a = [scale, x, y] for the spectrometer, d = the same for the electronics.
     The whole chain sits below its words. A part sits beside its words, or above them on a narrow screen. */
  function frameOf(name) {
    const s = STEPS[name], narrow = wide < 860, b = narrow && s.tall ? s.tall : s.box, pad = narrow ? 12 : 36, card = cards[name].offsetHeight;
    if (name === 'whole' && stacked()) {
      const k = (wide - 24) / 620, m = (wide - 24) / 670, y = 72 + card;
      return { b: b, stack: true, a: [k, 12, y], d: [m, 12, y + 720 * k + 14] };
    }
    const area = name === 'whole' ? [pad, 72 + card + 12, wide - 2 * pad, high - card - 84 - (narrow ? 90 : 72)] : narrow ? [pad, 60, wide - 2 * pad, Math.max(high * 0.2, high - card - 84 - 72)] : [wide * 0.4, 72, wide * 0.6 - pad, high - 72 - 76];
    const k = Math.min(area[2] / b[2], area[3] / b[3]), x = area[0] + area[2] / 2 - (b[0] + b[2] / 2) * k, y = area[1] + area[3] / 2 - (b[1] + b[3] / 2) * k;
    return { b: b, a: [k, x, y], d: [k, x + 620 * k, y] };
  }
  // Between two places: keep the middle of the screen on a straight path while the scale changes
  function between(p, q, u) {
    const k = Math.exp(Math.log(p[0]) * (1 - u) + Math.log(q[0]) * u), mid = (f) => [(wide / 2 - f[1]) / f[0], (high / 2 - f[2]) / f[0]], m = mid(p), n = mid(q);
    return [k, wide / 2 - (m[0] + (n[0] - m[0]) * u) * k, high / 2 - (m[1] + (n[1] - m[1]) * u) * k];
  }
  function render() {
    const q = look, [k, x, y] = q.a, [m, dx, dy] = q.d, still = glide === 1, b = q.b, end = b[0] + b[2], crop = !q.stack, hole = [b[0] * k + x, b[1] * k + y, b[2] * k, b[3] * k];
    v2.setTransform(dpr, 0, 0, dpr, 0, 0); v2.fillStyle = C.ink; v2.fillRect(0, 0, wide, high); v2.imageSmoothingQuality = 'medium';
    // once the camera is still, only the chosen part is drawn
    const only = (c, left, scale, paint) => { c.save(); if (still) { c.setTransform(scale, 0, 0, scale, 0, 0); c.beginPath(); c.rect(b[0] - left - 2, b[1] - 2, b[2] + 4, b[3] + 4); c.clip(); } paint(); c.restore(); };
    v2.save(); if (still && crop) { v2.beginPath(); v2.rect(...hole); v2.clip(); }
    if (still ? b[0] < 615 : 620 * k + x > 0) { only(g, 0, unit, draw); v2.drawImage(cv, x, y, 620 * k, 720 * k); }
    if (still ? end > 621 : dx < wide) { only(h, 620, unitB, drawDaq); v2.drawImage(dq, dx, dy, 670 * m, 720 * m); }
    v2.restore();
    // while it moves, the rest of the picture fades in and out
    if (!still && crop && glide > 0.5) { v2.globalAlpha = glide * 2 - 1; v2.beginPath(); v2.rect(0, 0, wide, high); v2.rect(...hole); v2.fill('evenodd'); v2.globalAlpha = 1; }
    clock.textContent = t < T.decay ? 'Before the decay' : t < E_HIT ? 'A few nanoseconds after the decay' : t < P_GO ? 'The proton has barely moved' : t < T.detect ? protonTime().toFixed(1) + ' µs after the decay' : 'Proton arrived after ' + ev.tof.toFixed(1) + ' µs';
    if (t > T.display + 1.8 && !ev.sent) { ev.sent = true; document.dispatchEvent(new CustomEvent('nab:event', { detail: { Te: ev.Te, p2: ev.p2 } })); }
  }
  function size() {
    wide = view.clientWidth;
    root.style.setProperty('--stage', tour.hidden && wide < 860 ? Math.ceil(72 + cards.whole.offsetHeight + (stacked() ? (wide - 24) * 720 * (1 / 620 + 1 / 670) + 14 + 128 : (wide - 24) * 720 / 1290 + 102)) + 'px' : '');
    high = view.clientHeight; dpr = Math.min(cap, window.devicePixelRatio || 1);
    view.width = Math.round(wide * dpr); view.height = Math.round(high * dpr);
    const most = Math.max(...Object.keys(STEPS).filter((n) => n === 'whole' || !tour.hidden).map((n) => frameOf(n).a[0])), next = Math.max(1.3, Math.min(1.5 * cap, most * dpr));
    const kind = stacked(); if (!back || kind !== was || Math.abs(next - sharp) > 0.15) { sharp = next; was = kind; fit(); }
    look = frameOf(now); glide = 1; render();
  }
  function nextNeutron() { kept.push([ev.Te, ev.p2]); if (kept.length > 60) kept.shift(); newEvent(); }
  function show(name) {
    if (name === now) return; now = name; hold = 0; view.parentNode.classList.toggle('beside', name !== 'whole');
    t = reduced.matches ? STEPS[name].to : STEPS[name].from;
    if (reduced.matches) { look = frameOf(name); render(); } else { from = look; glide = 0; }
  }
  function frame(ms) {
    const dt = Math.min(0.05, (ms - last) / 1000), s = STEPS[now], gap = ms - last; last = ms;
    // a slow computer gets a coarser picture, so that the motion stays smooth
    if (seen && playing && gap < 500) { slow = Math.max(0, slow + (gap > 28 ? 1 : -1)); if (slow > 30 && cap > 1) { cap = cap > 1.4 ? 1.4 : 1; slow = 0; size(); } }
    if (seen) {
      const moving = glide < 1;
      if (moving) { glide = Math.min(1, glide + dt / 0.9); const u = ease(glide), b = frameOf(now); look = glide === 1 ? b : { b: b.b, a: between(from.a, b.a, u), d: between(from.d, b.d, u) }; }
      if (playing) {
        if (t < s.to) t = Math.min(s.to, t + dt * s.rate); else if ((hold += dt) > 1.4) { hold = 0; if (s.go) nextNeutron(); t = s.from; }
      }
      if (playing || moving) render();
    }
    requestAnimationFrame(frame);
  }
  const label = () => { btn.textContent = playing ? 'Pause' : 'Play'; };
  btn.addEventListener('click', () => { playing = !playing; if (playing && t >= STEPS[now].to) t = STEPS[now].from; label(); });
  document.getElementById('journey-next').addEventListener('click', () => { nextNeutron(); t = 0; hold = 0; playing = true; label(); });
  newEvent(); if (reduced.matches) t = T.end; label(); size();
  // ---------- the tour, part by part ----------
  const parts = Array.from(tour.querySelectorAll('[data-step]')), back1 = document.getElementById('part-back'), next1 = document.getElementById('part-next');
  const middle = (p) => { const q = p.getBoundingClientRect(); return Math.abs(q.top + q.height / 2 - high / 2); };
  const nearest = () => [first].concat(tour.hidden ? [] : parts).reduce((a, p) => middle(p) < middle(a) ? p : a);
  const pick = () => { const p = nearest(), i = parts.indexOf(p); show(p.dataset.step); back1.disabled = i < 0; next1.disabled = i === parts.length - 1; };
  const go = (p) => window.scrollTo({ top: p.getBoundingClientRect().top + window.scrollY, behavior: reduced.matches ? 'instant' : 'smooth' });
  function open() { if (tour.hidden) { tour.hidden = false; root.classList.add('open'); size(); } go(parts[0]); }
  function close() {
    if (location.hash === '#parts') history.replaceState(null, '', location.pathname + location.search);
    if (tour.hidden) return;
    window.scrollTo({ top: 0, behavior: 'instant' }); tour.hidden = true; root.classList.remove('open'); now = 'whole'; root.querySelector('.view').classList.remove('beside');
    t = reduced.matches ? T.end : 0; hold = 0; size(); document.getElementById('parts-open').focus({ preventScroll: true });
  }
  document.getElementById('parts-open').addEventListener('click', (e) => { e.preventDefault(); if (location.hash !== '#parts') history.pushState(null, '', '#parts'); open(); });
  root.querySelectorAll('.parts-close').forEach((b) => b.addEventListener('click', close));
  window.addEventListener('popstate', () => { if (location.hash === '#parts') open(); else if (!location.hash) close(); });
  back1.addEventListener('click', () => { const i = parts.indexOf(nearest()); go(i > 0 ? parts[i - 1] : first); });
  next1.addEventListener('click', () => { const i = parts.indexOf(nearest()); if (i < parts.length - 1) go(parts[i + 1]); });
  window.addEventListener('scroll', pick, { passive: true }); pick();
  if (location.hash === '#parts') history.scrollRestoration = 'manual';
  if (location.hash === '#parts') window.addEventListener('load', () => setTimeout(() => { open(); window.scrollTo({ top: window.scrollY + parts[0].getBoundingClientRect().top, behavior: 'instant' }); }, 60));
  new IntersectionObserver((e) => { seen = e[0].isIntersecting; }).observe(root);
  new ResizeObserver(() => { if (view.clientWidth !== wide || view.clientHeight !== high) { size(); pick(); } }).observe(view);
  if (document.fonts) document.fonts.ready.then(() => { fit(); size(); });
  requestAnimationFrame(frame);
})();

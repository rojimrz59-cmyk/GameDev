/* core.js : socle du moteur (maths, animation, couleurs, formes, caméra, transitions, assemblage SVG).
   Tout est exposé sur l'objet global `h`. Coordonnées : pixels de la sortie (1080 x 1920 par défaut). */
(function () {
  const h = (window.h = window.h || {});
  h.W = 1080; h.H = 1920;
  const R2 = (x) => Math.round(x * 100) / 100;
  h.n = R2;

  // ---------------------------------------------------------------- maths
  h.PI = Math.PI;
  h.clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
  h.lerp = (a, b, k) => a + (b - a) * k;
  h.map = (x, a, b, c, d, cl = true) => { let k = (x - a) / (b - a); if (cl) k = h.clamp(k); return c + (d - c) * k; };
  h.rad = (d) => (d * Math.PI) / 180;
  h.dist = (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1);
  h.fract = (x) => x - Math.floor(x);
  h.hash = (n) => h.fract(Math.sin(n * 127.1 + 311.7) * 43758.5453123);
  h.rand = function (seed = 1) { // PRNG déterministe : const r = h.rand(42); r() -> [0,1)
    let a = (Math.floor(seed * 9973) ^ 0x9e3779b9) >>> 0;
    return function () { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  };
  h.noise = (x, seed = 0) => { // bruit lisse 1D dans [-1, 1]
    const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
    return (h.lerp(h.hash(i + seed * 57.3), h.hash(i + 1 + seed * 57.3), u)) * 2 - 1;
  };
  h.wiggle = (t, freq = 1, amp = 1, seed = 0) => (h.noise(t * freq, seed) * 0.65 + h.noise(t * freq * 2.13, seed + 9) * 0.35) * amp;

  // ---------------------------------------------------------------- easing / animation
  const E = (h.ease = {
    linear: (x) => x,
    in: (x) => x * x * x,
    out: (x) => 1 - Math.pow(1 - x, 3),
    inOut: (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2),
    sine: (x) => -(Math.cos(Math.PI * x) - 1) / 2,
    smooth: (x) => x * x * (3 - 2 * x),
    expo: (x) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * x)),
    back: (x) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); },
    backIn: (x) => { const c1 = 1.70158, c3 = c1 + 1; return c3 * x * x * x - c1 * x * x; },
    elastic: (x) => (x <= 0 ? 0 : x >= 1 ? 1 : Math.pow(2, -10 * x) * Math.sin((x * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1),
    bounce: (x) => { const n1 = 7.5625, d1 = 2.75; if (x < 1 / d1) return n1 * x * x; if (x < 2 / d1) return n1 * (x -= 1.5 / d1) * x + 0.75; if (x < 2.5 / d1) return n1 * (x -= 2.25 / d1) * x + 0.9375; return n1 * (x -= 2.625 / d1) * x + 0.984375; },
    spring: (x) => 1 - Math.exp(-6 * x) * Math.cos(12 * x),
  });
  const easeFn = (e) => (typeof e === 'function' ? e : E[e || 'inOut'] || E.inOut);
  h.k = (t, t0, t1, ease = 'linear') => easeFn(ease)(h.clamp((t - t0) / (t1 - t0 || 1e-9)));
  h.tween = (t, t0, t1, a, b, ease = 'inOut') => h.mix(a, b, h.k(t, t0, t1, ease));
  h.keys = function (t, frames) { // frames : [[temps, valeur], [temps, valeur, 'out'], ...]
    if (t <= frames[0][0]) return frames[0][1];
    for (let i = 1; i < frames.length; i++) {
      const [t1, v1, e] = frames[i];
      if (t <= t1) { const [t0, v0] = frames[i - 1]; return h.mix(v0, v1, easeFn(e || 'inOut')(h.clamp((t - t0) / (t1 - t0 || 1e-9)))); }
    }
    return frames[frames.length - 1][1];
  };
  h.pop = (t, t0 = 0, dur = 0.35) => (t < t0 ? 0 : E.back(h.clamp((t - t0) / dur))); // apparition avec dépassement
  h.fade = (t, t0, t1) => h.clamp((t - t0) / (t1 - t0));
  h.inout = (t, t0, t1, d = 0.25) => Math.min(h.clamp((t - t0) / d), h.clamp((t1 - t) / d)); // 0->1 puis 1->0
  h.loop = (t, period = 1) => h.fract(t / period);
  h.pulse = (t, freq = 1, a = 0, b = 1) => h.lerp(a, b, 0.5 - 0.5 * Math.cos(t * freq * Math.PI * 2));
  h.osc = (t, freq = 1, amp = 1, phase = 0) => Math.sin((t * freq + phase) * Math.PI * 2) * amp;
  h.stepT = (t, fps) => Math.floor(t * fps + 1e-6) / fps;
  h.jump = function (t, t0, dur = 0.6, height = 160) { // saut avec écrasement à la réception
    const k = (t - t0) / dur; if (k < -0.15 || k > 1.25) return { y: 0, sx: 1, sy: 1 };
    if (k < 0) { const q = Math.sin((k / -0.15) * Math.PI); return { y: 0, sx: 1 + 0.12 * q, sy: 1 - 0.12 * q }; }
    if (k > 1) { const q = Math.sin(((k - 1) / 0.25) * Math.PI); return { y: 0, sx: 1 + 0.15 * q, sy: 1 - 0.15 * q }; }
    const y = -4 * height * k * (1 - k); const st = 1 + 0.12 * Math.cos(k * Math.PI * 2) * -1;
    return { y, sx: 2 - st, sy: st };
  };
  h.shakeXY = (t, t0, dur = 0.4, amp = 18, freq = 28) => { const k = h.clamp(1 - (t - t0) / dur); if (t < t0 || k <= 0) return [0, 0]; return [h.noise(t * freq, 3) * amp * k, h.noise(t * freq, 7) * amp * k]; };
  h.along = function (pts, k) { // position sur une polyligne [[x,y],...] pour k dans [0,1]
    k = h.clamp(k); const L = []; let tot = 0;
    for (let i = 1; i < pts.length; i++) { const d = h.dist(...pts[i - 1], ...pts[i]); L.push(d); tot += d; }
    let s = k * tot;
    for (let i = 0; i < L.length; i++) { if (s <= L[i] || i === L.length - 1) { const q = L[i] ? s / L[i] : 0; return [h.lerp(pts[i][0], pts[i + 1][0], q), h.lerp(pts[i][1], pts[i + 1][1], q), Math.atan2(pts[i + 1][1] - pts[i][1], pts[i + 1][0] - pts[i][0]) * 180 / Math.PI]; } s -= L[i]; }
    return [...pts[pts.length - 1], 0];
  };

  // ---------------------------------------------------------------- couleurs
  const NAMED = {
    red: '#ef4b4b', orange: '#ff9a3c', yellow: '#ffd23f', lime: '#a8e05f', green: '#5cc85c', darkgreen: '#2f8f4e', teal: '#2ec4b6', cyan: '#4cc9f0',
    blue: '#3a86ff', navy: '#22348c', purple: '#8e5cf7', violet: '#b98cf5', pink: '#ff7eb6', magenta: '#e0389b', brown: '#9c6b43', darkbrown: '#5e3b25',
    tan: '#d9b38c', beige: '#f3e2c4', cream: '#fff4dc', white: '#ffffff', black: '#2b2b33', gray: '#9aa0a6', grey: '#9aa0a6', darkgray: '#5f6368',
    lightgray: '#d9dce1', gold: '#f6c445', silver: '#c7ccd6', sky: '#8fd3ff', grass: '#6cc551', water: '#3fa7d6', wood: '#b07a4f', sand: '#f2d49b',
    skin1: '#ffe3cf', skin2: '#f9cda5', skin3: '#e5ad80', skin4: '#c98a5a', skin5: '#9a6340', skin6: '#6b4128',
    blond: '#f3cf5a', ginger: '#d9692b', chestnut: '#7a4a2a', darkhair: '#3b2a28', blackhair: '#25212b', grayhair: '#b9bcc4', mouth: '#5b1f2b', tongue: '#ff8a9a',
    jeans: '#3b5b92', denim: '#3b5b92', khaki: '#b5a36a', olive: '#7a8a3a', maroon: '#8a2b3a', coral: '#ff7f6b', mint: '#9be3c4', lavender: '#c9b6f2', peach: '#ffc4a3', turquoise: '#2ec4b6', crimson: '#c8203c',
  };
  // noms français -> mêmes couleurs (top: 'rouge', hairColor: 'roux'...)
  Object.assign(NAMED, { rouge: NAMED.red, bleu: NAMED.blue, vert: NAMED.green, jaune: NAMED.yellow, rose: NAMED.pink, noir: NAMED.black, blanc: NAMED.white, gris: NAMED.gray, marron: NAMED.brown, orange: NAMED.orange, violet: NAMED.violet, turquoise: NAMED.teal, ciel: NAMED.sky, or: NAMED.gold, argent: NAMED.silver, beige: NAMED.beige, creme: NAMED.cream, 'crème': NAMED.cream, bordeaux: NAMED.maroon, kaki: NAMED.khaki, roux: NAMED.ginger, blonde: NAMED.blond, chatain: NAMED.chestnut, 'châtain': NAMED.chestnut, brun: NAMED.darkhair, bleu_marine: NAMED.navy, marine: NAMED.navy, herbe: NAMED.grass, eau: NAMED.water, bois: NAMED.wood, sable: NAMED.sand });
  h.NAMED = NAMED;
  function parse(c) {
    if (Array.isArray(c)) return c;
    if (typeof c !== 'string') return [0, 0, 0];
    c = c.trim();
    if (NAMED[c]) c = NAMED[c];
    if (c[0] === '#') {
      if (c.length === 4) return [1, 2, 3].map((i) => parseInt(c[i] + c[i], 16));
      return [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
    }
    const m = c.match(/rgba?\(([^)]+)\)/); if (m) return m[1].split(',').slice(0, 3).map(Number);
    const css = cssName(c); if (css) return parse(css);
    return [128, 128, 128];
  }
  const cssCache = new Map(); let cssCtx = null;
  function cssName(c) { // noms CSS (salmon, gold, hotpink...) -> #rrggbb via le navigateur ; null si inconnu
    if (!/^[a-z]+$/i.test(c)) return null; if (cssCache.has(c)) return cssCache.get(c);
    let r = null;
    try { cssCtx = cssCtx || document.createElement('canvas').getContext('2d'); cssCtx.fillStyle = '#010203'; cssCtx.fillStyle = c; if (cssCtx.fillStyle !== '#010203') r = cssCtx.fillStyle; } catch (e) { r = null; }
    if (!r) console.warn('Couleur inconnue : « ' + c + ' » (gris utilisé). Utilise #rrggbb ou un nom : ' + Object.keys(NAMED).slice(0, 40).join(', ') + '…');
    cssCache.set(c, r); return r;
  }
  const hex = (r) => '#' + r.map((v) => Math.round(h.clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
  h.rgb = parse; h.hex = (c) => hex(parse(c));
  h.isColor = (c) => typeof c === 'string' && (c[0] === '#' || NAMED[c] !== undefined || /^rgb/.test(c) || (/^[a-z]+$/i.test(c) && c !== 'none' && c !== 'transparent' && c !== 'currentColor'));
  h.cmix = (a, b, k) => { const A = parse(a), B = parse(b); return hex(A.map((v, i) => v + (B[i] - v) * k)); };
  h.lighten = (c, k = 0.2) => h.cmix(c, '#ffffff', k);
  h.darken = (c, k = 0.2) => h.cmix(c, '#000000', k);
  h.lum = (c) => { const [r, g, b] = parse(c); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; };
  h.rgba = (c, a) => { const [r, g, b] = parse(c); return `rgba(${r},${g},${b},${a})`; };
  h.toHsl = function (c) {
    let [r, g, b] = parse(c).map((v) => v / 255); const mx = Math.max(r, g, b), mn = Math.min(r, g, b); let H = 0, S = 0; const L = (mx + mn) / 2;
    if (mx !== mn) { const d = mx - mn; S = L > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); H = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; H *= 60; }
    return [H, S, L];
  };
  h.hsl = function (H, S, L) {
    H = ((H % 360) + 360) % 360; S = h.clamp(S); L = h.clamp(L);
    const C = (1 - Math.abs(2 * L - 1)) * S, X = C * (1 - Math.abs(((H / 60) % 2) - 1)), m = L - C / 2;
    const [r, g, b] = H < 60 ? [C, X, 0] : H < 120 ? [X, C, 0] : H < 180 ? [0, C, X] : H < 240 ? [0, X, C] : H < 300 ? [X, 0, C] : [C, 0, X];
    return hex([(r + m) * 255, (g + m) * 255, (b + m) * 255]);
  };
  h.saturate = (c, k = 0.2) => { const [H, S, L] = h.toHsl(c); return h.hsl(H, S + k, L); };
  h.hueShift = (c, d) => { const [H, S, L] = h.toHsl(c); return h.hsl(H + d, S, L); };
  h.nearest = function (c, pal) { const A = parse(c); let best = pal[0], bd = 1e9; for (const p of pal) { const B = parse(p); const d = 2 * (A[0] - B[0]) ** 2 + 4 * (A[1] - B[1]) ** 2 + 3 * (A[2] - B[2]) ** 2; if (d < bd) { bd = d; best = p; } } return best; };
  h.mix = function (a, b, k) {
    if (typeof a === 'number') return a + (b - a) * k;
    if (Array.isArray(a)) return a.map((v, i) => h.mix(v, b[i], k));
    if (typeof a === 'string' && h.isColor(a)) return h.cmix(a, b, k);
    return k < 0.5 ? a : b;
  };

  // ---------------------------------------------------------------- chemins (renvoient l'attribut d)
  const P = (h.P = {});
  P.ell = (cx, cy, rx, ry = rx) => `M${R2(cx - rx)},${R2(cy)}a${R2(rx)},${R2(ry)} 0 1,0 ${R2(2 * rx)},0a${R2(rx)},${R2(ry)} 0 1,0 ${R2(-2 * rx)},0Z`;
  P.circle = (cx, cy, r) => P.ell(cx, cy, r, r);
  P.rect = function (x, y, w, hh, r = 0) {
    r = Math.max(0, Math.min(r, w / 2, hh / 2)); if (!r) return `M${R2(x)},${R2(y)}h${R2(w)}v${R2(hh)}h${R2(-w)}Z`;
    return `M${R2(x + r)},${R2(y)}H${R2(x + w - r)}A${R2(r)},${R2(r)} 0 0 1 ${R2(x + w)},${R2(y + r)}V${R2(y + hh - r)}A${R2(r)},${R2(r)} 0 0 1 ${R2(x + w - r)},${R2(y + hh)}H${R2(x + r)}A${R2(r)},${R2(r)} 0 0 1 ${R2(x)},${R2(y + hh - r)}V${R2(y + r)}A${R2(r)},${R2(r)} 0 0 1 ${R2(x + r)},${R2(y)}Z`;
  };
  P.crect = (cx, cy, w, hh, r = 0) => P.rect(cx - w / 2, cy - hh / 2, w, hh, r); // rectangle centré
  P.poly = (pts, closed = true) => 'M' + pts.map((p) => R2(p[0]) + ',' + R2(p[1])).join('L') + (closed ? 'Z' : '');
  P.smooth = function (pts, closed = true, tension = 1) { // courbe lisse passant par tous les points (Catmull-Rom)
    const n = pts.length; if (n < 3) return P.poly(pts, closed);
    const get = (i) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
    let d = `M${R2(pts[0][0])},${R2(pts[0][1])}`; const last = closed ? n : n - 1;
    for (let i = 0; i < last; i++) {
      const p0 = get(i - 1), p1 = get(i), p2 = get(i + 1), p3 = get(i + 2), k = tension / 6;
      d += `C${R2(p1[0] + (p2[0] - p0[0]) * k)},${R2(p1[1] + (p2[1] - p0[1]) * k)} ${R2(p2[0] - (p3[0] - p1[0]) * k)},${R2(p2[1] - (p3[1] - p1[1]) * k)} ${R2(p2[0])},${R2(p2[1])}`;
    }
    return d + (closed ? 'Z' : '');
  };
  P.roundPoly = function (pts, r = 12) { // polygone aux coins arrondis
    const n = pts.length; let d = '';
    for (let i = 0; i < n; i++) {
      const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n];
      const v1 = [p0[0] - p1[0], p0[1] - p1[1]], v2 = [p2[0] - p1[0], p2[1] - p1[1]];
      const l1 = Math.hypot(...v1), l2 = Math.hypot(...v2), rr = Math.min(r, l1 / 2, l2 / 2);
      const a = [p1[0] + (v1[0] / l1) * rr, p1[1] + (v1[1] / l1) * rr], b = [p1[0] + (v2[0] / l2) * rr, p1[1] + (v2[1] / l2) * rr];
      d += (i ? 'L' : 'M') + R2(a[0]) + ',' + R2(a[1]) + 'Q' + R2(p1[0]) + ',' + R2(p1[1]) + ' ' + R2(b[0]) + ',' + R2(b[1]);
    }
    return d + 'Z';
  };
  P.blob = function (cx, cy, r, n = 7, wob = 0.18, seed = 1, ry) {
    const rnd = h.rand(seed); ry = ry || r; const pts = [];
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, k = 1 + (rnd() * 2 - 1) * wob; pts.push([cx + Math.cos(a) * r * k, cy + Math.sin(a) * ry * k]); }
    return P.smooth(pts, true);
  };
  P.star = function (cx, cy, R, r, n = 5, rot = -90) {
    const pts = []; for (let i = 0; i < n * 2; i++) { const a = h.rad(rot + (i * 180) / n), rr = i % 2 ? r : R; pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]); }
    return P.poly(pts);
  };
  P.burst = function (cx, cy, R, r, n = 12, seed = 3) {
    const rnd = h.rand(seed), pts = [];
    for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * Math.PI * 2 + (rnd() - 0.5) * 0.2, rr = (i % 2 ? r : R) * (0.85 + rnd() * 0.3); pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]); }
    return P.poly(pts);
  };
  P.heart = (cx, cy, s = 50) => `M${R2(cx)},${R2(cy + s * 0.9)}C${R2(cx - s * 1.25)},${R2(cy + s * 0.1)} ${R2(cx - s * 1.05)},${R2(cy - s * 0.95)} ${R2(cx)},${R2(cy - s * 0.35)}C${R2(cx + s * 1.05)},${R2(cy - s * 0.95)} ${R2(cx + s * 1.25)},${R2(cy + s * 0.1)} ${R2(cx)},${R2(cy + s * 0.9)}Z`;
  P.drop = (cx, cy, s = 30) => `M${R2(cx)},${R2(cy - s * 1.3)}C${R2(cx + s * 0.35)},${R2(cy - s * 0.6)} ${R2(cx + s)},${R2(cy - s * 0.1)} ${R2(cx + s)},${R2(cy + s * 0.35)}A${R2(s)},${R2(s)} 0 1 1 ${R2(cx - s)},${R2(cy + s * 0.35)}C${R2(cx - s)},${R2(cy - s * 0.1)} ${R2(cx - s * 0.35)},${R2(cy - s * 0.6)} ${R2(cx)},${R2(cy - s * 1.3)}Z`;
  P.cloud = function (cx, cy, w = 300, hh = 120, seed = 2) {
    const rnd = h.rand(seed), n = Math.max(3, Math.round(w / 90)), pts = [];
    for (let i = 0; i <= n; i++) { const x = cx - w / 2 + (w * i) / n; pts.push([x, cy - hh * (0.35 + 0.35 * Math.sin((i / n) * Math.PI) + rnd() * 0.25)]); }
    let d = `M${R2(cx - w / 2)},${R2(cy)}`;
    for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; d += `C${R2(x0)},${R2(Math.min(y0, y1) - hh * 0.45)} ${R2(x1)},${R2(Math.min(y0, y1) - hh * 0.45)} ${R2(x1)},${R2(i === pts.length - 1 ? cy : y1)}`; }
    return d + 'Z';
  };
  P.arc = function (cx, cy, r, a0, a1, ry) { ry = ry || r; const p = (a) => [cx + Math.cos(h.rad(a)) * r, cy + Math.sin(h.rad(a)) * ry]; const [x0, y0] = p(a0), [x1, y1] = p(a1); const large = Math.abs(a1 - a0) > 180 ? 1 : 0, sweep = a1 > a0 ? 1 : 0; return `M${R2(x0)},${R2(y0)}A${R2(r)},${R2(ry)} 0 ${large} ${sweep} ${R2(x1)},${R2(y1)}`; };
  P.line = (x1, y1, x2, y2) => `M${R2(x1)},${R2(y1)}L${R2(x2)},${R2(y2)}`;
  P.curve = (x1, y1, cx, cy, x2, y2) => `M${R2(x1)},${R2(y1)}Q${R2(cx)},${R2(cy)} ${R2(x2)},${R2(y2)}`;
  P.through = (x1, y1, mx, my, x2, y2) => P.curve(x1, y1, 2 * mx - (x1 + x2) / 2, 2 * my - (y1 + y2) / 2, x2, y2); // courbe passant par (mx,my)
  P.wave = function (x0, x1, y, amp = 12, len = 80, phase = 0) { let d = `M${R2(x0)},${R2(y + Math.sin(phase) * amp)}`; for (let x = x0 + 10; x <= x1 + 10; x += 10) d += `L${R2(x)},${R2(y + Math.sin(phase + ((x - x0) / len) * Math.PI * 2) * amp)}`; return d; };
  P.trap = function (cx, top, wTop, wBot, hh, r = 20) { return P.roundPoly([[cx - wTop / 2, top], [cx + wTop / 2, top], [cx + wBot / 2, top + hh], [cx - wBot / 2, top + hh]], r); };
  P.moon = (cx, cy, r, k = 0.55) => `M${R2(cx)},${R2(cy - r)}A${R2(r)},${R2(r)} 0 1 0 ${R2(cx)},${R2(cy + r)}A${R2(r * k)},${R2(r)} 0 1 1 ${R2(cx)},${R2(cy - r)}Z`;
  P.capsule = function (x1, y1, x2, y2, r) { const a = Math.atan2(y2 - y1, x2 - x1), nx = -Math.sin(a) * r, ny = Math.cos(a) * r; return `M${R2(x1 + nx)},${R2(y1 + ny)}L${R2(x2 + nx)},${R2(y2 + ny)}A${R2(r)},${R2(r)} 0 0 0 ${R2(x2 - nx)},${R2(y2 - ny)}L${R2(x1 - nx)},${R2(y1 - ny)}A${R2(r)},${R2(r)} 0 0 0 ${R2(x1 + nx)},${R2(y1 + ny)}Z`; };
  P.spiral = function (cx, cy, r, turns = 2.5) { let d = ''; for (let i = 0; i <= 60; i++) { const k = i / 60, a = k * turns * Math.PI * 2, rr = r * k; d += (i ? 'L' : 'M') + R2(cx + Math.cos(a) * rr) + ',' + R2(cy + Math.sin(a) * rr); } return d; };
  P.zigzag = function (x0, y0, x1, y1, n = 6, amp = 10) { const pts = []; for (let i = 0; i <= n; i++) { const k = i / n; const nx = -(y1 - y0), ny = x1 - x0, L = Math.hypot(nx, ny) || 1; const s = i % 2 ? amp : -amp; pts.push([h.lerp(x0, x1, k) + (i && i < n ? (nx / L) * s : 0), h.lerp(y0, y1, k) + (i && i < n ? (ny / L) * s : 0)]); } return P.poly(pts, false); };

  // ---------------------------------------------------------------- groupes / transformations
  h.g = function (m, o = {}) { // groupe : {x,y,s,sx,sy,r,o(opacité),flip,origin:[ox,oy],filter,clip,attrs}
    const tr = [];
    if (o.x || o.y) tr.push(`translate(${R2(o.x || 0)} ${R2(o.y || 0)})`);
    if (o.r) tr.push(`rotate(${R2(o.r)})`);
    let sx = (o.sx ?? 1) * (o.s ?? 1), sy = (o.sy ?? 1) * (o.s ?? 1); if (o.flip) sx = -sx;
    if (sx !== 1 || sy !== 1) tr.push(`scale(${R2(sx * 1000) / 1000} ${R2(sy * 1000) / 1000})`);
    if (o.origin) { tr.unshift(`translate(${o.origin[0]} ${o.origin[1]})`); tr.push(`translate(${-o.origin[0]} ${-o.origin[1]})`); }
    let a = tr.length ? ` transform="${tr.join(' ')}"` : '';
    const op = o.o ?? o.opacity; if (op !== undefined && op < 1) a += ` opacity="${R2(Math.max(0, op))}"`;
    if (o.filter) a += ` filter="${o.filter}"`;
    if (o.clip) a += ` clip-path="${o.clip}"`;
    if (o.attrs) a += ' ' + o.attrs;
    return `<g${a}>${m}</g>`;
  };
  h.at = (x, y, m, o = {}) => h.g(m, Object.assign({}, o, { x, y }));
  h.ff = (f) => `'${String(f).replace(/['"]/g, '')}', 'Fredoka', sans-serif`; // famille de police CSS sûre (« Press Start 2P » commence par un chiffre)
  h.esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  // ---------------------------------------------------------------- defs, identifiants, mesures
  h.uid = (p = 'u') => `${p}${++h._idc}`;
  h.def = function (key, markupOrFn) { if (!h._defKeys.has(key)) { h._defKeys.add(key); h._defs.push(typeof markupOrFn === 'function' ? markupOrFn() : markupOrFn); } return key; };
  const bbCache = new Map();
  h.bbox = function (d) { // boîte englobante d'un chemin (mesurée par le navigateur, en cache)
    let b = bbCache.get(d); if (b) return b;
    const el = document.getElementById('__measure');
    if (!el) return { x: 0, y: 0, width: 100, height: 100 };
    el.setAttribute('d', d); const r = el.getBBox(); b = { x: r.x, y: r.y, width: r.width, height: r.height };
    if (bbCache.size > 20000) bbCache.clear(); bbCache.set(d, b); return b;
  };
  const twCache = new Map(); let ctx2d;
  h.textWidth = function (str, size = 60, font = 'Fredoka', weight = 700) {
    const key = str + '|' + size + '|' + font + '|' + weight; let w = twCache.get(key); if (w !== undefined) return w;
    ctx2d = ctx2d || document.createElement('canvas').getContext('2d');
    ctx2d.font = `${weight} ${size}px "${font}", "Fredoka", sans-serif`; w = ctx2d.measureText(str).width; twCache.set(key, w); return w;
  };
  h.wrap = function (str, maxW, size, font, weight) { // découpe un texte en lignes (renvoie un tableau)
    const out = [];
    for (const para of String(str).split('\n')) {
      const words = para.split(/\s+/).filter(Boolean); let line = '';
      for (const w of words) { const test = line ? line + ' ' + w : w; if (line && h.textWidth(test.replace(/\*/g, ''), size, font, weight) > maxW) { out.push(line); line = w; } else line = test; }
      out.push(line);
    }
    return out;
  };

  // ---------------------------------------------------------------- caméra, calques, interface
  h.camera = function (o = {}) { // à appeler en début de draw() : {x,y,zoom,rot,shake:[dx,dy]}
    h._cam = Object.assign({ x: h.W / 2, y: h.H / 2, zoom: 1, rot: 0, sx: 0, sy: 0 }, o);
    if (o.shake) { h._cam.sx = o.shake[0]; h._cam.sy = o.shake[1]; }
    return '';
  };
  function camStr(c, p = 1) {
    const z = 1 + (c.zoom - 1) * p, x = h.W / 2 + (c.x - h.W / 2) * p, y = h.H / 2 + (c.y - h.H / 2) * p;
    return `translate(${R2(h.W / 2 + c.sx * p)} ${R2(h.H / 2 + c.sy * p)}) rotate(${R2(c.rot * p)}) scale(${R2(z * 10000) / 10000}) translate(${R2(-x)} ${R2(-y)})`;
  }
  function camInv(c) { return `translate(${R2(c.x)} ${R2(c.y)}) scale(${R2(10000 / c.zoom) / 10000}) rotate(${R2(-c.rot)}) translate(${R2(-h.W / 2 - c.sx)} ${R2(-h.H / 2 - c.sy)})`; }
  h.layer = function (p, m) { // parallaxe : p=0 fixé à l'écran (ciel), p=1 monde normal, p>1 premier plan
    const c = h._cam; if (!c || (c.zoom === 1 && !c.rot && c.x === h.W / 2 && c.y === h.H / 2 && !c.sx && !c.sy) || p === 1) return m;
    return `<g transform="${camInv(c)} ${camStr(c, p)}">${m}</g>`;
  };
  h.scrollX = function (m, t, speed = 600, period = h.W + 840) { // décor qui défile à l'infini (course, voiture) : deux copies côte à côte
    const off = -((((t * speed) % period) + period) % period);
    return h.g(m, { x: off }) + h.g(m, { x: off + period });
  };
  h.ui = function (m) { h._ui.push(m); return ''; }; // calque d'interface net, au-dessus de tout (titres, sous-titres)

  // ---------------------------------------------------------------- transitions entre plans
  h.TRANSITIONS = {
    cut: (k, A, B) => B,
    fade: (k, A, B) => A + h.g(B, { o: E.smooth(k) }),
    flash: (k, A, B) => (k < 0.5 ? A : B) + `<rect x="-50" y="-50" width="${h.W + 100}" height="${h.H + 100}" fill="#fff" opacity="${R2(1 - Math.abs(k - 0.5) * 2)}"/>`,
    dip: (k, A, B) => (k < 0.5 ? A : B) + `<rect x="-50" y="-50" width="${h.W + 100}" height="${h.H + 100}" fill="#000" opacity="${R2(1 - Math.abs(k - 0.5) * 2)}"/>`,
    slide: (k, A, B) => { const q = E.inOut(k); return h.g(A, { x: -h.W * q }) + h.g(B, { x: h.W * (1 - q) }); },
    whip: (k, A, B) => { const q = E.inOut(k), id = h.def('f_whip', `<filter id="f_whip" x="-20%" y="0" width="140%" height="100%"><feGaussianBlur stdDeviation="60 0"/></filter>`); const blur = Math.sin(k * Math.PI) > 0.25 ? 'url(#f_whip)' : undefined; return h.g(h.g(A, { x: -h.W * q }) + h.g(B, { x: h.W * (1 - q) }), { filter: blur }); },
    zoom: (k, A, B) => (k < 0.5 ? h.g(A, { s: 1 + k * 3, origin: [h.W / 2, h.H / 2], o: 1 - k * 1.2 }) : h.g(B, { s: 0.6 + 0.4 * E.out((k - 0.5) * 2), origin: [h.W / 2, h.H / 2], o: (k - 0.5) * 2.5 })),
    iris: (k, A, B) => { const id = h.uid('iris'), r = E.inOut(k) * Math.hypot(h.W, h.H) * 0.6; h.def(id, `<clipPath id="${id}"><circle cx="${h.W / 2}" cy="${h.H / 2}" r="${R2(r)}"/></clipPath>`); return A + h.g(B, { clip: `url(#${id})` }); },
    wipe: (k, A, B) => { const id = h.uid('wipe'), x = E.inOut(k) * (h.W + h.H * 0.6); h.def(id, `<clipPath id="${id}"><path d="M${R2(x - h.H * 0.6)},${h.H + 20} L${R2(x)},-20 L-60,-20 L-60,${h.H + 20}Z"/></clipPath>`); return A + h.g(B, { clip: `url(#${id})` }); },
    spin: (k, A, B) => (k < 0.5 ? h.g(A, { r: k * 180, s: 1 - k, origin: [h.W / 2, h.H / 2] }) : h.g(B, { r: (k - 1) * 180, s: k, origin: [h.W / 2, h.H / 2] })),
  };

  // ---------------------------------------------------------------- scène et assemblage d'une image
  window.scene = function (def) { h._scene = def; return def; };
  h.opts = { transparent: false, greenscreen: false, guides: false };
  h.data = window.__DATA || {};

  function shotsOf(sc) {
    if (sc.shots && sc.shots.length) { let t = 0; return sc.shots.map((s) => { const o = Object.assign({ dur: 2, transition: 'cut', trDur: 0.35 }, s, { start: t }); o.dur = s.dur ?? s.duration ?? 2; t += o.dur; return o; }); }
    return [{ dur: h.duration(), start: 0, draw: sc.draw, transition: 'cut' }];
  }
  h.duration = function () { const sc = h._scene, D = sc.duration ?? sc.dur; if (sc.shots && sc.shots.length) return sc.shots.reduce((a, s) => a + (s.dur ?? s.duration ?? 2), 0); if (D === 'audio' || (!D && h.audio)) return h.audio ? h.audio.dur : 5; return D || 5; }; // dur et duration acceptés partout

  function drawShot(shot, t, T, idx) {
    h.setStyle(h.opts.style || shot.style || h._scene.style || 'cartoon'); // un plan peut avoir son propre style
    h._cam = { x: h.W / 2, y: h.H / 2, zoom: 1, rot: 0, sx: 0, sy: 0 }; h._bubbles = [];
    h.shot = idx; h.lt = t;
    let m = shot.draw ? shot.draw(t, h, T) : '';
    if (m == null) m = '';
    if (h._checkBubbles) h._checkBubbles(t);
    return `<g transform="${camStr(h._cam)}">${m}</g>`;
  }

  h._begin = function (T) { h._defs = []; h._defKeys = new Set(); h._ui = []; h._idc = 0; h.T = T; };

  h._render = function (Traw) {
    const sc = h._scene; if (!sc) throw new Error('scene() non appelée dans le fichier de scène');
    h.setStyle(h.opts.style || sc.style || 'cartoon');
    const S = h.S;
    const T = S.step ? h.stepT(Traw, S.step) : Traw;
    h._begin(T); h.Traw = Traw; h.frame = Math.round(Traw * (h.fps || 30));
    const shots = shotsOf(sc);
    let i = shots.findIndex((s) => T < s.start + s.dur); if (i < 0) i = shots.length - 1;
    const sh = shots[i];
    let content = drawShot(sh, T - sh.start, T, i);
    if (i > 0 && sh.transition && sh.transition !== 'cut' && T - sh.start < sh.trDur) {
      const prev = shots[i - 1], k = (T - sh.start) / sh.trDur;
      const ui = h._ui; h._ui = [];
      const A = drawShot(prev, T - prev.start, T, i - 1);
      h._ui = k < 0.5 ? h._ui : ui;
      content = (h.TRANSITIONS[sh.transition] || h.TRANSITIONS.fade)(k, A, content);
      h.setStyle(h.opts.style || sh.style || sc.style || 'cartoon');
    }
    return h.assemble(content);
  };

  h.assemble = function (content) {
    const S = h.S, W = h.W, H = h.H, tr = h.opts.transparent || h.opts.greenscreen;
    const post = S.postFilter ? S.postFilter(h) : '';
    const jitter = S.jitter ? `translate(${R2(h.noise(h.T * 31, 1) * S.jitter)} ${R2(h.noise(h.T * 31, 2) * S.jitter)})` : '';
    const under = !tr && S.underlay ? S.underlay(h) : '';
    const over = !tr && S.overlay ? S.overlay(h) : '';
    const bg = h.opts.greenscreen ? `<rect width="${W}" height="${H}" fill="#00ff00"/>` : '';
    const guides = h.opts.guides ? h.guides() : '';
    const body = `${under}<g${post ? ' filter="url(#post)"' : ''}${jitter ? ` transform="${jitter}"` : ''}>${content}</g>`;
    const sc = h.opts.scale || 1;
    return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${R2(W * sc)}" height="${R2(H * sc)}" viewBox="0 0 ${W} ${H}"${S.crisp ? ' shape-rendering="crispEdges"' : ''}><defs>${post}${h._defs.join('')}</defs>${bg}${body}${over}<g shape-rendering="auto">${h._ui.join('')}</g>${guides}</svg>`;
  };

  h.guides = function () { // zones cachées par l'interface TikTok (aperçu seulement)
    const W = h.W, H = h.H, c = 'rgba(255,0,80,0.28)';
    return `<g><rect x="0" y="0" width="${W}" height="${R2(H * 0.075)}" fill="${c}"/><rect x="0" y="${R2(H * 0.80)}" width="${W}" height="${R2(H * 0.2)}" fill="${c}"/><rect x="${R2(W * 0.865)}" y="${R2(H * 0.38)}" width="${R2(W * 0.135)}" height="${R2(H * 0.42)}" fill="${c}"/><text x="20" y="${R2(H * 0.80) + 50}" font-family="Fredoka" font-size="36" fill="#fff">zone UI TikTok</text></g>`;
  };

  window.__frame = function (T) {
    const svg = h._render(T);
    document.getElementById('stage').innerHTML = svg;
    return svg.length;
  };
  window.__svg = (T) => h._render(T);
})();

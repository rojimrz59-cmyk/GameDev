/* chars.js : personnages paramétriques.
   h.char({...})  humain ou animal (kind), h.face({...}) visage seul (à poser sur n'importe quel objet),
   h.stick({...}) bonhomme bâton. Origine d'un personnage = milieu des pieds, au sol. */
(function () {
  const h = window.h, R2 = h.n, P = h.P;
  const rad = (d) => (d * Math.PI) / 180;

  // ---------------------------------------------------------------- expressions
  const EXPR = (h.EXPR = {
    neutral: { eyes: 'open', brow: [0, 0], mouth: { c: 0.18 } },
    happy: { eyes: 'open', brow: [-6, -0.03], mouth: { c: 0.75, o: 0.45, w: 1.12, tongue: 1 }, blush: 1 },
    smile: { eyes: 'happy', brow: [-4, -0.02], mouth: { c: 0.65 }, blush: 1 },
    laugh: { eyes: 'happy', brow: [-10, -0.05], mouth: { c: 0.8, o: 1, w: 1.3, tongue: 1 }, blush: 1, bob: 1 },
    excited: { eyes: 'star', brow: [-8, -0.06], mouth: { c: 0.75, o: 0.75, w: 1.2, tongue: 1 }, extras: ['sparkle'] },
    sad: { eyes: 'sad', brow: [-20, 0.01], mouth: { c: -0.6 } },
    cry: { eyes: 'cry', brow: [-22, 0], mouth: { c: -0.65, o: 0.6, w: 1.15 }, extras: ['tears'] },
    angry: { eyes: 'angry', brow: [26, 0.04], mouth: { c: -0.45, o: 0.3, w: 1.05, teeth: 1 }, extras: ['anger'] },
    furious: { eyes: 'angry', brow: [32, 0.06], mouth: { c: -0.5, o: 0.85, w: 1.3, teeth: 1 }, extras: ['anger', 'steam'], red: 1 },
    surprised: { eyes: 'wide', brow: [-6, -0.13], mouth: { shape: 'o', o: 0.6 } },
    shocked: { eyes: 'tiny', brow: [-14, -0.15], mouth: { c: -0.3, o: 1, w: 1.05 }, extras: ['shock', 'sweat'] },
    scared: { eyes: 'tiny', brow: [-24, -0.07], mouth: { c: -0.35, o: 0.3, wavy: 1 }, extras: ['sweat'], tremble: 1, pale: 1 },
    love: { eyes: 'heart', brow: [-6, -0.04], mouth: { c: 0.65, o: 0.3 }, blush: 1, extras: ['hearts'] },
    smug: { eyes: 'half', brow: [12, 0, -14], mouth: { shape: 'smirk' } },
    wink: { eyes: ['open', 'happy'], brow: [-4, -0.02, -10], mouth: { c: 0.7, o: 0.3, tongue: 1 } },
    sleepy: { eyes: 'closed', brow: [-10, 0.03], mouth: { shape: 'o', o: 0.15 }, extras: ['zzz'] },
    thinking: { eyes: 'open', look: [0.7, -0.8], brow: [6, 0, -16], mouth: { shape: 'side' } },
    confused: { eyes: 'open', brow: [14, 0.02, -18], mouth: { c: -0.05, wavy: 1 }, extras: ['question'] },
    dizzy: { eyes: 'spiral', brow: [-12, 0], mouth: { c: -0.1, o: 0.3, wavy: 1 }, extras: ['dizzy'] },
    ko: { eyes: 'x', brow: null, mouth: { c: -0.15, o: 0.35, tongue: 2 } },
    disgusted: { eyes: 'half', brow: [18, 0.03], mouth: { c: -0.5, o: 0.2, wavy: 1, tongue: 2 } },
    embarrassed: { eyes: 'happy', brow: [-20, 0], mouth: { c: 0.15, wavy: 1 }, blush: 2, extras: ['sweat'] },
    determined: { eyes: 'focus', brow: [20, 0.03], mouth: { c: -0.1, w: 0.9 } },
    crazy: { eyes: 'crazy', brow: [-12, -0.12, 16], mouth: { c: 0.85, o: 0.65, w: 1.45, teeth: 1 } },
  });
  const ALIAS = { neutre: 'neutral', content: 'happy', heureux: 'happy', joie: 'happy', sourire: 'smile', rire: 'laugh', mdr: 'laugh', excite: 'excited', 'excité': 'excited', triste: 'sad', pleure: 'cry', pleurer: 'cry', colere: 'angry', 'colère': 'angry', fache: 'angry', 'fâché': 'angry', furieux: 'furious', rage: 'furious', surpris: 'surprised', choque: 'shocked', 'choqué': 'shocked', peur: 'scared', effraye: 'scared', 'effrayé': 'scared', amoureux: 'love', amour: 'love', malin: 'smug', fier: 'smug', clin: 'wink', endormi: 'sleepy', fatigue: 'sleepy', 'fatigué': 'sleepy', dort: 'sleepy', reflechit: 'thinking', 'réfléchit': 'thinking', pense: 'thinking', perdu: 'confused', confus: 'confused', etourdi: 'dizzy', 'étourdi': 'dizzy', mort: 'ko', degoute: 'disgusted', 'dégoûté': 'disgusted', gene: 'embarrassed', 'gêné': 'embarrassed', timide: 'embarrassed', determine: 'determined', 'déterminé': 'determined', fou: 'crazy' };
  h.EXPRESSIONS = Object.keys(EXPR);
  const exprOf = (e) => (e && typeof e === 'object' ? Object.assign({}, EXPR.neutral, e) : EXPR[ALIAS[e] || e] || EXPR.neutral);

  // ---------------------------------------------------------------- parole, clignement
  h.voice = function (t) { const A = h.audio; if (!A || !A.env) return 0; const f = t * A.fps, i = Math.floor(f), k = f - i; const a = A.env[i] || 0, b = A.env[i + 1] || 0; return a + (b - a) * k; };
  h.talk = function (t, spec = true, seed = 0) { // ouverture de bouche 0..1
    if (!spec) return 0; if (typeof spec === 'number') return h.clamp(spec);
    let gate = 1;
    if (Array.isArray(spec)) { gate = 0; for (const [a, b] of spec) if (t >= a && t <= b) gate = Math.max(gate, Math.min(1, (t - a) / 0.06, (b - t) / 0.06)); if (gate <= 0) return 0; }
    if (spec === 'voice' || (h.audio && h.audio.env && spec !== 'fake')) return h.voice(t) * gate;
    const syl = Math.abs(Math.sin(t * 9.6 + seed * 1.3)) * (0.6 + 0.4 * h.noise(t * 3.3, seed + 3));
    const pause = h.noise(t * 1.25, seed + 7) > 0.6 ? 0.15 : 1;
    return h.clamp(syl * pause) * gate;
  };
  h.blink = function (t, seed = 0) { // 0 ouvert, 1 fermé (cligne toutes les 2 à 4,5 s)
    const tt = t + seed * 1.37, per = 3.3, i = Math.floor(tt / per), off = 0.3 + h.hash(i * 1.7 + seed * 13) * (per - 0.7), l = tt - i * per - off;
    if (l < 0 || l > 0.16) return 0; return Math.sin((l / 0.16) * Math.PI);
  };

  // ---------------------------------------------------------------- yeux
  const EYE = {
    cartoon: { ex: 0.37, ey: 0.06, rx: 0.19, ry: 0.245, pr: 0.105, my: 0.5, mw: 0.36, by: 0.34, ny: 0.29 },
    kawaii: { ex: 0.44, ey: 0.17, rx: 0.125, ry: 0.16, pr: 0, my: 0.52, mw: 0.26, by: 0.29, ny: 0.35 },
    anime: { ex: 0.4, ey: 0.1, rx: 0.165, ry: 0.205, pr: 0.055, my: 0.57, mw: 0.22, by: 0.35, ny: 0.37 },
    dot: { ex: 0.34, ey: 0.06, rx: 0.058, ry: 0.078, pr: 0, my: 0.48, mw: 0.3, by: 0.25, ny: 0.27 },
    pie: { ex: 0.2, ey: -0.02, rx: 0.088, ry: 0.17, pr: 0, my: 0.5, mw: 0.4, by: 0.3, ny: 0.25 },
    googly: { ex: 0.36, ey: 0.02, rx: 0.2, ry: 0.2, pr: 0.085, my: 0.54, mw: 0.38, by: 0.34, ny: 0.31 },
    bead: { ex: 0.33, ey: 0.06, rx: 0.15, ry: 0.15, pr: 0.085, my: 0.5, mw: 0.32, by: 0.3, ny: 0.27 },
    robot: { ex: 0.36, ey: 0.0, rx: 0.17, ry: 0.13, pr: 0, my: 0.45, mw: 0.42, by: 0.3, ny: 0.25 },
    none: { ex: 0.36, ey: 0.05, rx: 0.1, ry: 0.1, pr: 0, my: 0.48, mw: 0.32, by: 0.3, ny: 0.27 },
  };
  h.EYE_TYPES = Object.keys(EYE);

  function lidPaint(skin) { const m = h.S.fillMode; return m === 'clay' || m === 'scribble' || m === 'chalk' ? h.c(skin) : h.paint(skin); }

  function lids(ex, ey, rx, ry, side, v, open, skin, clipD) { // paupières : polygone couleur peau + trait, découpés par l'œil
    let inner = 0, outer = 0;
    if (v === 'angry') inner = 0.55; else if (v === 'focus') inner = 0.3; else if (v === 'sad') outer = 0.45;
    if (v === 'half') open = Math.min(open, 0.5); else if (v === 'angry' || v === 'focus') open = Math.min(open, 0.88);
    if (open >= 0.99 && !inner && !outer) return '';
    const ly = ey - ry + 2 * ry * (1 - open), lx = ex - rx * 1.5, rxx = ex + rx * 1.5;
    const yL = ly + ry * (side < 0 ? outer : inner), yR = ly + ry * (side < 0 ? inner : outer);
    const id = h.uid('lid'); h._defs.push(`<clipPath id="${id}"><path d="${clipD}"/></clipPath>`);
    return `<g clip-path="url(#${id})"><path d="${P.poly([[lx, ey - ry * 2], [rxx, ey - ry * 2], [rxx, yR], [lx, yL]])}" fill="${lidPaint(skin)}"/>${h.line(P.line(lx, yL, rxx, yR), { w: 1.15, noSketch: true })}</g>`;
  }

  function eyeShape(type, v, ex, ey, R, side, open, lk, sx, o, t) {
    const L = EYE[type] || EYE.cartoon, skin = o.skin || 'skin2', ink = h.S.ink;
    const k = type === 'kawaii' ? 0.8 : type === 'dot' ? 0.6 : 1;
    // variantes communes à tous les types
    if (v === 'happy') return h.line(`M${R2(ex - 0.16 * R * k)},${R2(ey + 0.04 * R)} Q${R2(ex)},${R2(ey - 0.17 * R * k)} ${R2(ex + 0.16 * R * k)},${R2(ey + 0.04 * R)}`, { w: 1.3 });
    if (v === 'closed' || (open < 0.14 && !['heart', 'star', 'spiral', 'x', 'cry'].includes(v))) return h.line(`M${R2(ex - 0.16 * R * k)},${R2(ey)} Q${R2(ex)},${R2(ey + 0.1 * R * k)} ${R2(ex + 0.16 * R * k)},${R2(ey)}`, { w: 1.2 });
    if (v === 'cry') { const d = -side; return h.line(`M${R2(ex - d * 0.13 * R)},${R2(ey - 0.09 * R)} L${R2(ex + d * 0.1 * R)},${R2(ey)} L${R2(ex - d * 0.13 * R)},${R2(ey + 0.09 * R)}`, { w: 1.3 }); }
    if (v === 'heart') return h.shape(P.heart(ex, ey + 0.02 * R, 0.165 * R * k * 1.2), '#ff3b5c', { shade: false, lw: 0.8 }) + h.flat(P.circle(ex - 0.06 * R, ey - 0.06 * R, 0.035 * R), 'white');
    if (v === 'star') return h.shape(P.star(ex, ey, 0.22 * R * k * 1.15, 0.1 * R * k * 1.15), '#ffd23f', { shade: false, lw: 0.8 });
    if (v === 'x') return h.line(`M${R2(ex - 0.12 * R)},${R2(ey - 0.12 * R)}L${R2(ex + 0.12 * R)},${R2(ey + 0.12 * R)}M${R2(ex + 0.12 * R)},${R2(ey - 0.12 * R)}L${R2(ex - 0.12 * R)},${R2(ey + 0.12 * R)}`, { w: 1.3 });
    if (v === 'spiral') return h.shape(P.circle(ex, ey, 0.19 * R), 'white', { shade: false, lw: 0.8 }) + h.line(P.spiral(ex, ey, 0.16 * R, 2.5), { w: 0.8 });

    if (type === 'robot') { const hh = Math.max(0.15, open) * L.ry * 2 * R; return h.flat(P.crect(ex, ey, L.rx * 2 * R * sx, hh, Math.min(hh / 2, L.ry * R * 0.8)), o.eyeColor || '#62f5ff') + h.flat(P.crect(ex - L.rx * R * 0.35, ey - hh * 0.2, L.rx * R * 0.5, hh * 0.22, 4), 'white', { opacity: 0.8 }); }

    if (type === 'kawaii' || type === 'dot' || type === 'pie') {
      let rx = L.rx * R * sx, ry = L.ry * R;
      if (v === 'wide') { rx *= 1.18; ry *= 1.18; }
      if (v === 'tiny' || v === 'crazy') {
        const big = v === 'crazy' && side > 0 ? 1.3 : 1;
        return h.shape(P.ell(ex, ey, 0.16 * R * big * sx, 0.18 * R * big), 'white', { shade: false, lw: 0.8 }) + h.flat(P.circle(ex + lk[0] * 0.04 * R, ey + lk[1] * 0.04 * R, (v === 'crazy' ? 0.035 : 0.045) * R), '#1b1a22');
      }
      const cx = ex + lk[0] * rx * 0.3, cy = ey + lk[1] * ry * 0.25, d = P.ell(cx, cy, rx, ry);
      let s = h.flat(d, '#1b1a22');
      if (type === 'pie') { const pc = h.uid('pie'); h._defs.push(`<clipPath id="${pc}"><path d="${d}"/></clipPath>`); s += `<g clip-path="url(#${pc})">${h.flat(P.poly([[cx + rx * 0.1, cy - ry * 0.05], [cx + rx * 1.3, cy - ry * 0.55], [cx + rx * 0.6, cy - ry * 1.3]]), 'white')}</g>`; }
      if (type === 'kawaii') s += h.flat(P.ell(cx - rx * 0.32, cy - ry * 0.36, rx * 0.42, ry * 0.36), 'white') + h.flat(P.circle(cx + rx * 0.32, cy + ry * 0.38, rx * 0.19), 'white');
      else if (type === 'dot') s += h.flat(P.circle(cx - rx * 0.28, cy - ry * 0.34, rx * 0.3), 'white');
      return s + lids(cx, cy, rx * 1.05, ry * 1.05, side, v, open, skin, P.ell(cx, cy, rx * 1.08, ry * 1.08));
    }

    // types avec blanc de l'œil : cartoon, anime, googly, bead
    let rx = L.rx * R * sx, ry = L.ry * R, pr = (L.pr || 0.1) * R;
    if (type === 'googly') { const g = side > 0 ? 1.15 : 0.9; rx = ry = L.rx * R * g; }
    if (v === 'wide' || v === 'tiny') { rx *= 1.12; ry *= 1.12; } else if (v === 'crazy') { const k = side > 0 ? 1.32 : 0.9; rx *= k; ry *= k; }
    if (v === 'tiny') pr *= 0.42; else if (v === 'crazy') pr *= side > 0 ? 0.35 : 0.65; else if (v === 'wide') pr *= 0.8;
    const sclera = type === 'anime' ? P.smooth([[ex - rx, ey + ry * 0.1], [ex - rx * 0.55, ey - ry * 0.85], [ex + rx * 0.55, ey - ry * 0.85], [ex + rx, ey + ry * 0.1], [ex + rx * 0.5, ey + ry * 0.92], [ex - rx * 0.5, ey + ry * 0.92]]) : P.ell(ex, ey, rx, ry);
    let s = h.shape(sclera, 'white', { shade: false, lw: type === 'anime' ? 0.55 : 0.85, hl: false });
    let px = ex + lk[0] * (rx - pr * 1.15) * 0.75, py = ey + lk[1] * (ry - pr * 1.15) * 0.7 + (type === 'anime' ? ry * 0.12 : ry * 0.06);
    if (type === 'googly') { px += h.noise(t * 2.2, side + 4) * rx * 0.3; py += h.noise(t * 2.2, side + 9) * ry * 0.3; }
    const cid = h.uid('ey'); h._defs.push(`<clipPath id="${cid}"><path d="${sclera}"/></clipPath>`);
    let iris = '';
    if (type === 'anime') {
      const ic = h.c(o.eyeColor || '#4a7bd8'), ir = 0.12 * R * sx, iry = 0.16 * R;
      iris = `<path d="${P.ell(px, py, ir, iry)}" fill="${h.S.fillMode === 'tone' ? h.paint(ic) : h.grad(h.darken(ic, 0.55), h.lighten(ic, 0.1))}"/>` + h.flat(P.ell(px, py + iry * 0.05, ir * 0.48, iry * 0.55), '#15121c') + h.flat(P.ell(px - ir * 0.4, py - iry * 0.42, ir * 0.42, iry * 0.3), 'white') + h.flat(P.circle(px + ir * 0.42, py + iry * 0.45, ir * 0.17), 'white');
    } else {
      if (o.eyeColor) iris += h.flat(P.ell(px, py, pr * 1.45 * sx, pr * 1.6), o.eyeColor);
      iris += h.flat(P.ell(px, py, pr * sx, pr * 1.12), '#1b1a22') + h.flat(P.circle(px - pr * 0.38, py - pr * 0.48, pr * 0.4), 'white') + h.flat(P.circle(px + pr * 0.42, py + pr * 0.5, pr * 0.17), 'white');
    }
    s += `<g clip-path="url(#${cid})">${iris}</g>`;
    s += lids(ex, ey, rx, ry, side, v, open, skin, sclera);
    if (type === 'anime' && open > 0.2 && v !== 'half') { // cils
      const xi = ex - side * rx * 0.98, xo = ex + side * rx * 1.02, lt = ey - ry * (v === 'angry' ? 0.45 : 0.62);
      s += h.line(`M${R2(xi)},${R2(ey - ry * 0.35)} Q${R2(ex)},${R2(lt - ry * 0.55)} ${R2(xo)},${R2(ey - ry * 0.25)} l${R2(side * R * 0.07)},${R2(-R * 0.05)}`, { w: 2.1, noSketch: true });
      s += h.line(`M${R2(xo - side * rx * 0.2)},${R2(ey + ry * 0.82)} Q${R2(ex)},${R2(ey + ry * 1.0)} ${R2(ex - side * rx * 0.4)},${R2(ey + ry * 0.9)}`, { w: 0.6, opacity: 0.6, noSketch: true });
    }
    return s;
  }

  // ---------------------------------------------------------------- bouche
  function mouth(mx, my, R, M, talk, base, t, seed, side, talking) {
    const S = h.S; let open = talking ? Math.max((M.o || 0) * 0.2, talk * 0.92) : M.o || 0, shape = M.shape || 'arc'; // en parlant, l'ouverture suit la voix (pauses = bouche fermée)
    let w = base * R * (M.w || 1);
    if (talk > 0.08 && h.noise(t * 6.5 + seed, 5) > 0.25) w *= 0.74; // syllabes en « o »
    const c = M.c ?? 0.18, mc = h.c('mouth');
    if ((shape === 'arc' || shape === 'side' || shape === 'smirk' || shape === 'cat') && open > 0.07) shape = 'open';
    if (shape === 'o') {
      const rx = w * 0.3 * (0.75 + open * 0.5), ry = R * (0.055 + 0.13 * open);
      return h.shape(P.ell(mx, my + ry * 0.2, rx, ry), mc, { shade: false, lw: 0.75 }) + (open > 0.4 ? h.flat(P.ell(mx, my + ry * 0.75, rx * 0.6, ry * 0.35), 'tongue') : '');
    }
    if (shape === 'side') return h.line(`M${R2(mx - w * 0.1)},${R2(my + 0.01 * R)} Q${R2(mx + w * 0.18)},${R2(my + 0.03 * R)} ${R2(mx + w * 0.42)},${R2(my - 0.03 * R)}`, { w: 0.95 });
    if (shape === 'smirk') return h.line(`M${R2(mx - w / 2)},${R2(my + 0.02 * R)} Q${R2(mx + w * 0.12)},${R2(my + 0.09 * R)} ${R2(mx + w / 2)},${R2(my - 0.1 * R)}`, { w: 0.95 });
    if (shape === 'cat') return h.line(`M${R2(mx - w * 0.45)},${R2(my - 0.02 * R)} Q${R2(mx - w * 0.22)},${R2(my + 0.11 * R)} ${R2(mx)},${R2(my - 0.01 * R)} Q${R2(mx + w * 0.22)},${R2(my + 0.11 * R)} ${R2(mx + w * 0.45)},${R2(my - 0.02 * R)}`, { w: 0.9 });
    if (shape === 'beak') { // bec qui s'ouvre
      const bw = 0.24 * R, o2 = open * 0.22 * R;
      return h.shape(P.roundPoly([[mx - bw, my - 0.02 * R], [mx + bw, my - 0.02 * R], [mx, my - 0.02 * R - 0.2 * R]], 6), '#ff9f2e', { shade: false, lw: 0.8 }) + h.shape(P.roundPoly([[mx - bw * 0.85, my + o2 * 0.2], [mx + bw * 0.85, my + o2 * 0.2], [mx, my + 0.16 * R + o2]], 6), '#f08a1c', { shade: false, lw: 0.8 });
    }
    if (shape === 'arc') {
      const y0 = my - c * 0.08 * R;
      if (M.wavy) return h.line(P.zigzag(mx - w / 2, my, mx + w / 2, my, 6, 0.035 * R), { w: 0.9 });
      let s = h.line(`M${R2(mx - w / 2)},${R2(y0)} Q${R2(mx)},${R2(my + c * 0.2 * R)} ${R2(mx + w / 2)},${R2(y0)}`, { w: 0.95 });
      if (M.tongue === 2) s = h.shape(`M${R2(mx - w * 0.18)},${R2(my + 0.02 * R)} L${R2(mx + w * 0.2)},${R2(my + 0.02 * R)} Q${R2(mx + w * 0.22)},${R2(my + 0.22 * R)} ${R2(mx)},${R2(my + 0.21 * R)} Q${R2(mx - w * 0.2)},${R2(my + 0.22 * R)} ${R2(mx - w * 0.18)},${R2(my + 0.02 * R)}Z`, 'tongue', { shade: false, lw: 0.7 }) + s;
      if (M.buck) s += h.shape(P.rect(mx - 0.07 * R, y0 + 0.01 * R, 0.065 * R, 0.1 * R, 0.015 * R), 'white', { shade: false, lw: 0.6 }) + h.shape(P.rect(mx + 0.005 * R, y0 + 0.01 * R, 0.065 * R, 0.1 * R, 0.015 * R), 'white', { shade: false, lw: 0.6 });
      return s;
    }
    // bouche ouverte
    const cy = my - c * 0.08 * R, up = my - c * 0.035 * R - open * 0.05 * R, lo = my + c * 0.2 * R + open * 0.5 * R * (0.55 + 0.45 * Math.max(0, c));
    const d = M.wavy ? `M${R2(mx - w / 2)},${R2(cy)} Q${R2(mx - w / 4)},${R2(up - 0.04 * R)} ${R2(mx)},${R2(up)} Q${R2(mx + w / 4)},${R2(up + 0.04 * R)} ${R2(mx + w / 2)},${R2(cy)} Q${R2(mx)},${R2(lo)} ${R2(mx - w / 2)},${R2(cy)}Z` : `M${R2(mx - w / 2)},${R2(cy)} Q${R2(mx)},${R2(up)} ${R2(mx + w / 2)},${R2(cy)} Q${R2(mx)},${R2(lo)} ${R2(mx - w / 2)},${R2(cy)}Z`;
    const cid = h.uid('mo'); h._defs.push(`<clipPath id="${cid}"><path d="${d}"/></clipPath>`);
    const bottom = (cy + lo) / 2; let inner = '';
    if (M.teeth) inner += h.flat(P.rect(mx - w / 2, Math.min(cy, up) - 0.06 * R, w, 0.1 * R + (cy - Math.min(cy, up)), 0), 'white') + (open > 0.5 ? h.flat(P.rect(mx - w / 2, bottom - 0.06 * R, w, 0.1 * R, 0), 'white') : '');
    if (M.tongue || open > 0.45) inner += h.flat(P.ell(mx + w * 0.06, bottom + 0.01 * R, w * 0.3, Math.max(0.03, (bottom - cy) * 0.45)), 'tongue');
    let s = h.shape(d, mc, { shade: false, line: false }) + `<g clip-path="url(#${cid})">${inner}</g>` + h.line(d, { w: 0.85, noSketch: true });
    if (M.tongue === 2) s += h.shape(`M${R2(mx - w * 0.15)},${R2(bottom - 0.02 * R)} Q${R2(mx - w * 0.18)},${R2(bottom + 0.2 * R)} ${R2(mx + w * 0.02)},${R2(bottom + 0.19 * R)} Q${R2(mx + w * 0.2)},${R2(bottom + 0.18 * R)} ${R2(mx + w * 0.16)},${R2(bottom - 0.02 * R)}Z`, 'tongue', { shade: false, lw: 0.7 });
    return s;
  }

  // ---------------------------------------------------------------- effets autour de la tête
  function extras(list, R, t, o) {
    let s = ''; const S = h.S, font = S.fonts.sfx;
    for (const e of list) {
      if (e === 'sweat') { const dy = h.loop(t, 1.6) * 0.12 * R; s += h.shape(P.drop(0.95 * R, -0.42 * R + dy, 0.12 * R), '#8fd8ff', { shade: false, lw: 0.7 }) + h.flat(P.ell(0.92 * R, -0.36 * R + dy, 0.03 * R, 0.05 * R), 'white'); }
      else if (e === 'anger') { const k = 1 + 0.12 * Math.sin(t * 12), x = -0.74 * R, y = -0.7 * R, a = 0.2 * R * k; let v = ''; for (let q = 0; q < 4; q++) { const m = rad(45 + q * 90), dq = rad(30); v += `M${R2(x + Math.cos(m - dq) * a)},${R2(y + Math.sin(m - dq) * a)} Q${R2(x + Math.cos(m) * a * 0.3)},${R2(y + Math.sin(m) * a * 0.3)} ${R2(x + Math.cos(m + dq) * a)},${R2(y + Math.sin(m + dq) * a)}`; } s += h.line(v, { w: 1.5, color: '#ff2d3c', noSketch: true }); }
      else if (e === 'tears') { for (const sd of [-1, 1]) { const ex = sd * (EYE[o.eyeType] || EYE.cartoon).ex * R; s += `<path d="M${R2(ex)},${R2(0.2 * R)} Q${R2(ex + sd * 0.12 * R)},${R2(0.7 * R)} ${R2(ex + sd * 0.05 * R)},${R2(1.25 * R)}" fill="none" stroke="${h.c('#7fd3ff')}" stroke-width="${R2(0.1 * R)}" stroke-linecap="round" stroke-dasharray="${R2(0.22 * R)} ${R2(0.1 * R)}" stroke-dashoffset="${R2(-t * R * 1.6)}" opacity="0.9"/>`; } }
      else if (e === 'hearts') { for (let i = 0; i < 3; i++) { const k = h.loop(t + i * 0.55, 1.6), x = 0.75 * R + Math.sin(k * 6 + i) * 0.15 * R, y = -0.8 * R - k * 0.9 * R; s += h.shape(P.heart(x, y, 0.1 * R * (1 - k * 0.3)), '#ff3b6b', { shade: false, lw: 0.6, opacity: R2(1 - k) }); } }
      else if (e === 'sparkle') { for (let i = 0; i < 3; i++) { const k = Math.abs(Math.sin(t * 4 + i * 2.1)), x = (i === 1 ? -1.05 : 1.0) * R + i * 4, y = (-0.75 + i * 0.22) * R; s += h.shape(P.star(x, y, 0.13 * R * (0.4 + k * 0.6), 0.035 * R, 4), '#ffe14d', { shade: false, lw: 0.5 }); } }
      else if (e === 'steam') { for (let q = 0; q < 4; q++) { const sd = q % 2 ? 1 : -1, k = h.loop(t + q * 0.37, 0.9); s += h.shape(P.blob(sd * (0.82 + k * 0.45) * R, (-0.7 - k * 0.6) * R, 0.1 * R * (0.8 + k * 1.3), 6, 0.22, q + 3), '#ffffff', { shade: false, lw: 0.6, opacity: R2(1 - k) }); } }
      else if (e === 'question' || e === 'exclaim') { const y = -1.15 * R + Math.sin(t * 5) * 0.04 * R; s += `<text x="${R2(0.95 * R)}" y="${R2(y)}" font-family="${h.ff(font)}" font-size="${R2(0.62 * R)}" text-anchor="middle" fill="${h.c(e === 'question' ? '#ffd23f' : '#ff3b3b')}" stroke="${S.ink}" stroke-width="${R2(Math.max(2, S.lineW * 0.9))}" paint-order="stroke" font-weight="700">${e === 'question' ? '?' : '!'}</text>`; }
      else if (e === 'zzz') { for (let i = 0; i < 3; i++) { const k = h.loop(t + i * 0.7, 2.1); s += `<text x="${R2(0.8 * R + k * 0.45 * R)}" y="${R2(-0.85 * R - k * 0.8 * R)}" font-family="${h.ff(font)}" font-size="${R2(0.26 * R * (0.6 + k * 0.7))}" fill="${h.c('#7f8cff')}" stroke="${S.ink}" stroke-width="2" paint-order="stroke" opacity="${R2(1 - k * 0.8)}">Z</text>`; } }
      else if (e === 'dizzy') { for (let i = 0; i < 3; i++) { const a = t * 4 + i * 2.094, x = Math.cos(a) * 0.95 * R, y = -1.02 * R + Math.sin(a) * 0.2 * R; s += h.shape(P.star(x, y, 0.1 * R, 0.045 * R), '#ffd23f', { shade: false, lw: 0.6 }); } }
      else if (e === 'shock') { let v = ''; for (let i = 0; i < 7; i++) { const a = rad(200 + i * 23); v += `M${R2(Math.cos(a) * 1.22 * R)},${R2(Math.sin(a) * 1.22 * R)}L${R2(Math.cos(a) * 1.5 * R)},${R2(Math.sin(a) * 1.5 * R)}`; } s += h.line(v, { w: 1.2 }); }
      else if (e === 'gloom') { let v = ''; for (let i = 0; i < 6; i++) { const x = (-0.55 + i * 0.22) * R; v += `M${R2(x)},${R2(-0.75 * R)}L${R2(x)},${R2(-0.3 * R)}`; } s += h.line(v, { w: 0.8, color: '#6c5fb0', opacity: 0.7 }); }
      else if (e === 'notes') { for (let i = 0; i < 2; i++) { const k = h.loop(t + i * 0.8, 1.6); s += `<text x="${R2(0.85 * R + k * 0.3 * R)}" y="${R2(-0.7 * R - k * 0.8 * R)}" font-size="${R2(0.35 * R)}" fill="${h.c('#2b2b33')}" opacity="${R2(1 - k)}">♪</text>`; } }
    }
    return s;
  }

  // ---------------------------------------------------------------- visage complet
  h.face = function (o = {}) { // {x,y,R,expr,eyes,look,blink,talk,turn,skin,eyeColor,blush,nose,t,seed,mouth,split}
    const S = h.S, C = S.char, R = o.R ?? o.size ?? 100, x0 = o.x ?? 0, y0 = o.y ?? 0;
    const E = exprOf(o.expr || 'neutral'), t = o.t ?? h.T ?? 0, seed = o.seed ?? 0;
    const type = o.eyes || C.eyes || 'cartoon', L = EYE[type] || EYE.cartoon;
    const turn = h.clamp(o.turn ?? 0, -1, 1), at = Math.abs(turn), sg = turn >= 0 ? 1 : -1;
    const look = o.look || E.look || [0, 0], lk = [h.clamp(look[0] + turn * 0.6, -1, 1), h.clamp(look[1], -1, 1)];
    const blink = o.blink === false ? 0 : typeof o.blink === 'number' ? o.blink : h.blink(t, seed), open = 1 - blink;
    const talk = o.talk === undefined || o.talk === false ? 0 : h.talk(t, o.talk, seed);
    const fx = x0 + turn * R * 0.32, profile = at > 0.85;
    let base = '', top = '';
    // joues
    const blushK = o.blush ?? (E.blush || (C.blush ? 0.6 : 0));
    if (blushK && type !== 'robot') for (const sd of [-1, 1]) { if (profile && sd !== sg) continue; const bx = profile ? x0 + sg * 0.42 * R : fx + sd * 0.6 * R * (1 - at * 0.3); base += h.flat(P.ell(bx, y0 + (L.ey + 0.26) * R, 0.14 * R, 0.075 * R), '#ff7f9f', { opacity: blushK > 1 ? 0.8 : 0.5 }); if (blushK > 1 || type === 'kawaii') base += h.line(`M${R2(bx - 0.07 * R)},${R2(y0 + (L.ey + 0.29) * R)}l${R2(0.035 * R)},${R2(-0.05 * R)}M${R2(bx)},${R2(y0 + (L.ey + 0.29) * R)}l${R2(0.035 * R)},${R2(-0.05 * R)}M${R2(bx + 0.07 * R)},${R2(y0 + (L.ey + 0.29) * R)}l${R2(0.035 * R)},${R2(-0.05 * R)}`, { w: 0.5, color: '#e0607f', noSketch: true }); }
    if (E.red) base += `<ellipse cx="${R2(x0)}" cy="${R2(y0 - 0.3 * R)}" rx="${R2(0.95 * R)}" ry="${R2(0.8 * R)}" fill="${h.radial('#ff2020', '#ff2020', { a: 0 })}" opacity="0.55"/>`;
    if (E.pale) base += h.line([0, 1, 2, 3, 4].map((i) => `M${R2(x0 + (-0.32 + i * 0.16) * R)},${R2(y0 - 0.68 * R)}L${R2(x0 + (-0.32 + i * 0.16) * R)},${R2(y0 - 0.38 * R)}`).join(''), { w: 0.6, color: '#6b7fd6', opacity: 0.7 });
    if (o.patches) for (const sd of [-1, 1]) { const px = fx + sd * (L.ex + 0.03) * R, py = y0 + (L.ey + 0.05) * R; base += h.flat(P.ell(px, py, 0.3 * R, 0.37 * R), o.patches, { attrs: `transform="rotate(${sd * -32} ${R2(px)} ${R2(py)})"` }); }
    // yeux
    if (type !== 'none') for (const sd of [-1, 1]) {
      const far = sd !== sg && at > 0.05; if (profile && far) continue;
      const v = Array.isArray(E.eyes) ? E.eyes[sd < 0 ? 0 : 1] : E.eyes;
      const sx = far ? 1 - at * 0.35 : 1;
      const ex = profile ? x0 + sg * 0.45 * R : fx + sd * (o.eyeX ?? L.ex) * R * (1 - at * 0.28), ey = y0 + (o.eyeY ?? L.ey) * R;
      base += eyeShape(type, v === 'open' ? (o.eyeVariant || 'open') : v, ex, ey, R, sd, open, lk, sx, o, t);
    }
    // nez
    const nose = o.nose ?? C.nose ?? 'arc', nx = profile ? x0 + sg * 0.62 * R : fx + turn * 0.05 * R, ny = y0 + L.ny * R;
    if (nose === 'arc') base += h.line(`M${R2(nx - 0.045 * R)},${R2(ny)} Q${R2(nx)},${R2(ny + 0.055 * R)} ${R2(nx + 0.045 * R)},${R2(ny)}`, { w: 0.8 });
    else if (nose === 'button') base += h.flat(P.ell(nx, ny, 0.075 * R, 0.055 * R), '#1b1a22') + h.flat(P.circle(nx - 0.025 * R, ny - 0.02 * R, 0.018 * R), 'white');
    else if (nose === 'tiny') base += h.line(`M${R2(nx)},${R2(ny - 0.02 * R)}l${R2(0.02 * R * sg)},${R2(0.03 * R)}`, { w: 0.7 });
    else if (nose === 'ball') base += h.shape(P.circle(nx, ny - 0.02 * R, 0.11 * R), o.skin || 'skin2', { lw: 0.8 });
    else if (nose === 'cat') base += h.shape(P.roundPoly([[nx - 0.07 * R, ny - 0.03 * R], [nx + 0.07 * R, ny - 0.03 * R], [nx, ny + 0.05 * R]], 4), '#ff8fa8', { shade: false, lw: 0.6 });
    else if (nose === 'dog' || nose === 'bear') base += h.shape(P.roundPoly([[nx - 0.11 * R, ny - 0.07 * R], [nx + 0.11 * R, ny - 0.07 * R], [nx, ny + 0.05 * R]], 9), '#2b2228', { shade: false, lw: 0.6 }) + h.flat(P.ell(nx - 0.03 * R, ny - 0.045 * R, 0.035 * R, 0.02 * R), 'white', { opacity: 0.7 });
    // barbe (avant la bouche)
    if (o.beard) base += beard(o.beard, R, x0, y0, o.beardColor || o.hairColor || 'darkhair', turn);
    // bouche
    if (o.mouth !== false) {
      const M = Object.assign({}, E.mouth, o.mouth || {});
      const mx = profile ? x0 + sg * 0.55 * R : fx + turn * 0.02 * R;
      base += mouth(mx, y0 + (o.mouthY ?? L.my) * R, R, M, talk, L.mw, t, seed, sg, o.talk !== undefined && o.talk !== false);
    }
    // sourcils + effets (au-dessus de la frange)
    const brow = o.brow !== undefined ? o.brow : E.brow;
    if (brow && type !== 'robot' && o.brows !== false) for (const sd of [-1, 1]) {
      const far = sd !== sg && at > 0.05; if (profile && far) continue;
      const ang = rad(sd > 0 && brow[2] !== undefined ? brow[2] : brow[0]), bx = profile ? x0 + sg * 0.45 * R : fx + sd * (o.eyeX ?? L.ex) * R * (1 - at * 0.28), by = y0 + ((o.eyeY ?? L.ey) - L.by + (brow[1] || 0)) * R;
      const hl = (type === 'kawaii' ? 0.08 : type === 'dot' ? 0.1 : 0.12) * R * (far ? 1 - at * 0.35 : 1);
      const ix = bx - sd * hl * Math.cos(ang), iy = by + hl * Math.sin(ang), ox = bx + sd * hl * Math.cos(ang), oy = by - hl * Math.sin(ang);
      top += h.line(`M${R2(ox)},${R2(oy)} Q${R2(bx)},${R2(by - 0.035 * R)} ${R2(ix)},${R2(iy)}`, { w: type === 'anime' ? 0.9 : type === 'kawaii' ? 1.05 : 1.35 });
    }
    const ex = (o.extras || E.extras || []).filter((e) => o.extrasOff !== true);
    if (ex.length) top += h.g(extras(ex, R, t, { eyeType: type }), { x: x0, y: y0 });
    if (o.split) return { base, top };
    return base + top;
  };

  function beard(kind, R, x0, y0, col, turn) {
    const fx = x0 + turn * 0.25 * R;
    if (kind === 'stubble') return h.flat(`M${R2(x0 - 0.8 * R)},${R2(y0 + 0.15 * R)} Q${R2(x0 - 0.75 * R)},${R2(y0 + 0.95 * R)} ${R2(x0)},${R2(y0 + 0.96 * R)} Q${R2(x0 + 0.75 * R)},${R2(y0 + 0.95 * R)} ${R2(x0 + 0.8 * R)},${R2(y0 + 0.15 * R)} Q${R2(x0)},${R2(y0 + 0.55 * R)} ${R2(x0 - 0.8 * R)},${R2(y0 + 0.15 * R)}Z`, col, { opacity: 0.3 });
    if (kind === 'full') return h.shape(`M${R2(x0 - 0.95 * R)},${R2(y0 + 0.05 * R)} Q${R2(x0 - 0.95 * R)},${R2(y0 + 1.25 * R)} ${R2(x0)},${R2(y0 + 1.28 * R)} Q${R2(x0 + 0.95 * R)},${R2(y0 + 1.25 * R)} ${R2(x0 + 0.95 * R)},${R2(y0 + 0.05 * R)} Q${R2(x0 + 0.62 * R)},${R2(y0 + 0.5 * R)} ${R2(fx)},${R2(y0 + 0.38 * R)} Q${R2(x0 - 0.62 * R)},${R2(y0 + 0.5 * R)} ${R2(x0 - 0.95 * R)},${R2(y0 + 0.05 * R)}Z`, col, { lw: 0.8 });
    if (kind === 'mustache') return h.shape(`M${R2(fx)},${R2(y0 + 0.36 * R)} Q${R2(fx - 0.2 * R)},${R2(y0 + 0.3 * R)} ${R2(fx - 0.36 * R)},${R2(y0 + 0.46 * R)} Q${R2(fx - 0.2 * R)},${R2(y0 + 0.44 * R)} ${R2(fx)},${R2(y0 + 0.44 * R)} Q${R2(fx + 0.2 * R)},${R2(y0 + 0.44 * R)} ${R2(fx + 0.36 * R)},${R2(y0 + 0.46 * R)} Q${R2(fx + 0.2 * R)},${R2(y0 + 0.3 * R)} ${R2(fx)},${R2(y0 + 0.36 * R)}Z`, col, { lw: 0.7, shade: false });
    if (kind === 'goatee') return h.shape(P.smooth([[fx - 0.14 * R, y0 + 0.7 * R], [fx + 0.14 * R, y0 + 0.7 * R], [fx + 0.08 * R, y0 + 1.02 * R], [fx, y0 + 1.1 * R], [fx - 0.08 * R, y0 + 1.02 * R]]), col, { lw: 0.7, shade: false });
    return '';
  }

  // ---------------------------------------------------------------- cheveux
  const arcPts = (a0, a1, n, kx, ky, cy = 0) => { const p = []; for (let i = 0; i <= n; i++) { const a = rad(a0 + ((a1 - a0) * i) / n); p.push([Math.cos(a) * kx, cy + Math.sin(a) * ky]); } return p; };
  const scaleP = (pts, R, flip = 1) => pts.map(([x, y]) => [x * R * flip, y * R]);
  const NOBANGS = [[0.94, 0.1], [0.9, -0.3], [0.6, -0.58], [0.2, -0.68], [-0.2, -0.68], [-0.6, -0.58], [-0.9, -0.3], [-0.94, 0.1]];
  const HAIR = {
    short: (R) => ({ front: P.smooth(scaleP(arcPts(168, 372, 12, 1.08, 1.12).concat([[0.93, 0.12], [0.88, -0.22], [0.66, -0.42], [0.42, -0.34], [0.2, -0.5], [-0.08, -0.4], [-0.34, -0.56], [-0.62, -0.42], [-0.86, -0.2], [-0.95, 0.12]]), R)) }),
    spiky: (R) => { const o = []; for (let i = 0; i <= 14; i++) { const a = rad(160 + (i * 220) / 14), r = i % 2 ? 1.12 : 1.42; o.push([Math.cos(a) * r, Math.sin(a) * r]); } return { front: P.roundPoly(scaleP(o.concat([[0.95, 0.1], [0.82, -0.38], [0.64, -0.22], [0.46, -0.5], [0.27, -0.3], [0.06, -0.54], [-0.16, -0.32], [-0.38, -0.55], [-0.58, -0.3], [-0.8, -0.45], [-0.95, 0.1]]), R), 5) }; },
    bob: (R) => ({ back: P.rect(-1.2 * R, -1.12 * R, 2.4 * R, 1.74 * R, 0.95 * R), front: P.smooth(scaleP(arcPts(162, 378, 12, 1.12, 1.14).concat([[1.08, 0.62], [0.9, 0.6], [0.86, 0.05], [0.76, -0.33], [0.4, -0.36], [0, -0.39], [-0.4, -0.36], [-0.76, -0.33], [-0.86, 0.05], [-0.9, 0.6], [-1.08, 0.62]]), R)) }),
    long: (R) => ({ back: P.smooth(scaleP([[-1.15, -0.6], [-1.25, 0.4], [-1.32, 1.3], [-1.05, 1.88], [-0.5, 1.72], [0, 1.82], [0.5, 1.72], [1.05, 1.88], [1.32, 1.3], [1.25, 0.4], [1.15, -0.6], [0.8, -1.1], [0, -1.22], [-0.8, -1.1]], R)), front: P.smooth(scaleP(arcPts(160, 380, 12, 1.1, 1.13).concat([[1.06, 0.72], [0.9, 0.58], [0.86, 0.02], [0.72, -0.38], [0.45, -0.55], [0.15, -0.62], [-0.12, -0.42], [-0.4, -0.22], [-0.66, 0.02], [-0.86, 0.5], [-1.06, 0.78]]), R)) }),
    ponytail: (R, t) => ({ back: null, tail: P.smooth(scaleP([[0.55, -0.95], [1.2, -0.75], [1.42 + h.osc(t, 0.6, 0.05), -0.1], [1.32 + h.osc(t, 0.6, 0.08, 0.2), 0.45]], R), false), front: P.smooth(scaleP(arcPts(168, 372, 12, 1.07, 1.1).concat(NOBANGS), R)) }),
    bun: (R) => ({ back: P.circle(0, -1.1 * R, 0.38 * R), front: P.smooth(scaleP(arcPts(168, 372, 12, 1.07, 1.1).concat(NOBANGS), R)) }),
    pigtails: (R, t) => ({ back: [-1, 1].map((sd) => P.smooth(scaleP([[sd * 0.85, -0.35], [sd * 1.35, -0.05 + h.osc(t, 0.7, 0.03)], [sd * 1.45, 0.55], [sd * 1.22, 0.95], [sd * 1.0, 0.45]], R))).join(''), front: P.smooth(scaleP(arcPts(168, 372, 12, 1.07, 1.1).concat([[0.94, 0.1], [0.86, -0.25], [0.6, -0.42], [0.3, -0.36], [0, -0.48], [-0.3, -0.36], [-0.6, -0.42], [-0.86, -0.25], [-0.94, 0.1]]), R)), ties: [[-1.05, -0.2], [1.05, -0.2]] }),
    curly: (R) => { const o = []; for (let i = 0; i <= 18; i++) { const a = rad(162 + (i * 216) / 18), r = i % 2 ? 1.12 : 1.3; o.push([Math.cos(a) * r, Math.sin(a) * r]); } return { front: P.smooth(scaleP(o.concat([[0.95, 0.1], [0.85, -0.3], [0.65, -0.5], [0.45, -0.36], [0.25, -0.56], [0, -0.42], [-0.25, -0.56], [-0.45, -0.36], [-0.65, -0.5], [-0.85, -0.3], [-0.95, 0.1]]), R)) }; },
    afro: (R) => { const o = []; for (let i = 0; i < 22; i++) { const a = rad((i * 360) / 22), r = i % 2 ? 1.5 : 1.62; o.push([Math.cos(a) * r, -0.3 + Math.sin(a) * r * 0.95]); } return { back: P.smooth(scaleP(o, R)), front: P.smooth(scaleP(arcPts(200, 340, 6, 1.02, 1.05).concat([[0.8, -0.5], [0.55, -0.42], [0.3, -0.55], [0, -0.45], [-0.3, -0.55], [-0.55, -0.42], [-0.8, -0.5]]), R)) }; },
    mohawk: (R) => ({ shaved: true, front: P.roundPoly(scaleP([[-0.22, -0.72], [-0.28, -1.15], [-0.12, -1.02], [-0.1, -1.52], [0, -1.22], [0.1, -1.56], [0.14, -1.06], [0.28, -1.2], [0.22, -0.72], [0, -0.95]], R), 6) }),
    buzz: (R) => ({ front: P.smooth(scaleP(arcPts(176, 364, 12, 1.03, 1.05).concat([[0.98, 0.05], [0.82, -0.42], [0, -0.52], [-0.82, -0.42], [-0.98, 0.05]]), R)), op: 0.92 }),
    side: (R) => ({ front: P.smooth(scaleP(arcPts(168, 372, 12, 1.08, 1.12).concat([[0.95, 0.1], [0.88, -0.25], [0.6, -0.5], [0.25, -0.6], [-0.1, -0.52], [-0.45, -0.28], [-0.72, -0.02], [-0.9, 0.25], [-1.0, 0.18]]), R)) }),
    bald: () => ({ shine: true }),
    hijab: (R) => ({ drape: true, back: P.smooth(scaleP([[-1.25, -0.2], [-1.32, 0.6], [-1.5, 1.55], [0, 1.7], [1.5, 1.55], [1.32, 0.6], [1.25, -0.2], [0.95, -1.05], [0, -1.32], [-0.95, -1.05]], R)), front: P.ell(0, -0.02 * R, 1.18 * R, 1.22 * R) + P.ell(0, 0.1 * R, 0.86 * R, 0.9 * R), evenodd: true }),
    none: () => ({}),
  };
  h.HAIR_STYLES = Object.keys(HAIR);

  // ---------------------------------------------------------------- chapeaux et lunettes
  const HATS = {
    cap: (R, c, turn) => h.shape(`M${R2(-1.04 * R)},${R2(-0.42 * R)} Q${R2(-1.05 * R)},${R2(-1.3 * R)} 0,${R2(-1.32 * R)} Q${R2(1.05 * R)},${R2(-1.3 * R)} ${R2(1.04 * R)},${R2(-0.42 * R)} Z`, c) + h.dot(0, -1.32 * R, 0.08 * R, c, { shade: false }) + h.shape(`M${R2(-0.9 * R + turn * 0.4 * R)},${R2(-0.46 * R)} Q${R2(turn * 0.55 * R)},${R2(-0.66 * R)} ${R2(0.9 * R + turn * 0.4 * R)},${R2(-0.46 * R)} Q${R2(turn * 0.6 * R)},${R2(-0.2 * R)} ${R2(-0.9 * R + turn * 0.4 * R)},${R2(-0.46 * R)}Z`, h.darken(h.c(c), 0.12), { lw: 0.9, shade: false }),
    beanie: (R, c) => h.dot(0, -1.25 * R, 0.2 * R, 'white') + h.shape(`M${R2(-1.0 * R)},${R2(-0.45 * R)} Q${R2(-1.0 * R)},${R2(-1.3 * R)} 0,${R2(-1.3 * R)} Q${R2(1.0 * R)},${R2(-1.3 * R)} ${R2(1.0 * R)},${R2(-0.45 * R)} Z`, c) + h.shape(P.rect(-1.06 * R, -0.62 * R, 2.12 * R, 0.3 * R, 0.14 * R), h.darken(h.c(c), 0.12)),
    crown: (R, c = 'gold') => h.shape(P.roundPoly([[-0.62 * R, -0.72 * R], [-0.7 * R, -1.45 * R], [-0.35 * R, -1.12 * R], [0, -1.55 * R], [0.35 * R, -1.12 * R], [0.7 * R, -1.45 * R], [0.62 * R, -0.72 * R]], 6), c) + h.dot(0, -0.92 * R, 0.08 * R, 'red', { shade: false }) + h.dot(-0.36 * R, -0.9 * R, 0.06 * R, 'blue', { shade: false }) + h.dot(0.36 * R, -0.9 * R, 0.06 * R, 'green', { shade: false }),
    top: (R, c = 'black') => h.shape(P.ell(0, -0.78 * R, 0.95 * R, 0.16 * R), c) + h.shape(P.rect(-0.58 * R, -1.85 * R, 1.16 * R, 1.08 * R, 0.08 * R), c) + h.shape(P.rect(-0.58 * R, -1.02 * R, 1.16 * R, 0.18 * R, 0), 'red', { shade: false }),
    party: (R, c = 'pink') => h.g(h.shape(P.roundPoly([[-0.45 * R, -0.82 * R], [0.45 * R, -0.82 * R], [0, -1.95 * R]], 8), h.pat.stripes(c, 'yellow', { w: 14, angle: 30 }), { shade: false }) + h.dot(0, -1.98 * R, 0.13 * R, 'yellow'), { r: 14, origin: [0, -0.85 * R] }),
    cowboy: (R, c = 'brown') => h.shape(`M${R2(-1.55 * R)},${R2(-0.75 * R)} Q0,${R2(-0.35 * R)} ${R2(1.55 * R)},${R2(-0.75 * R)} Q${R2(1.2 * R)},${R2(-0.5 * R)} 0,${R2(-0.5 * R)} Q${R2(-1.2 * R)},${R2(-0.5 * R)} ${R2(-1.55 * R)},${R2(-0.75 * R)}Z`, c) + h.shape(`M${R2(-0.75 * R)},${R2(-0.68 * R)} Q${R2(-0.8 * R)},${R2(-1.55 * R)} ${R2(-0.3 * R)},${R2(-1.5 * R)} Q0,${R2(-1.3 * R)} ${R2(0.3 * R)},${R2(-1.5 * R)} Q${R2(0.8 * R)},${R2(-1.55 * R)} ${R2(0.75 * R)},${R2(-0.68 * R)}Z`, c),
    chef: (R) => h.shape(P.cloud(0, -1.05 * R, 1.7 * R, 0.7 * R, 4), 'white') + h.shape(P.rect(-0.82 * R, -1.08 * R, 1.64 * R, 0.42 * R, 0.08 * R), 'white'),
    helmet: (R, c = 'yellow') => h.shape(P.ell(0, -0.55 * R, 1.25 * R, 0.13 * R), c) + h.shape(`M${R2(-1.02 * R)},${R2(-0.55 * R)} Q${R2(-1.02 * R)},${R2(-1.35 * R)} 0,${R2(-1.36 * R)} Q${R2(1.02 * R)},${R2(-1.35 * R)} ${R2(1.02 * R)},${R2(-0.55 * R)}Z`, c) + h.line(P.line(0, -1.34 * R, 0, -0.6 * R), { w: 1.2 }),
    bow: (R, c = 'pink') => h.g(h.shape(P.roundPoly([[0, 0], [-0.42 * R, -0.25 * R], [-0.42 * R, 0.25 * R]], 8), c) + h.shape(P.roundPoly([[0, 0], [0.42 * R, -0.25 * R], [0.42 * R, 0.25 * R]], 8), c) + h.dot(0, 0, 0.1 * R, c), { x: 0.55 * R, y: -0.95 * R, r: 20 }),
    headphones: (R, c = 'red') => h.tube(`M${R2(-1.02 * R)},${R2(-0.1 * R)} Q${R2(-1.1 * R)},${R2(-1.42 * R)} 0,${R2(-1.42 * R)} Q${R2(1.1 * R)},${R2(-1.42 * R)} ${R2(1.02 * R)},${R2(-0.1 * R)}`, '#333344', 0.14 * R) + h.shape(P.crect(-1.04 * R, 0.05 * R, 0.3 * R, 0.5 * R, 0.12 * R), c) + h.shape(P.crect(1.04 * R, 0.05 * R, 0.3 * R, 0.5 * R, 0.12 * R), c),
    santa: (R, t = 0) => h.shape(`M${R2(-1.0 * R)},${R2(-0.6 * R)} Q${R2(-0.6 * R)},${R2(-1.75 * R)} ${R2(0.5 * R)},${R2(-1.55 * R)} Q${R2(1.25 * R)},${R2(-1.4 * R)} ${R2(1.3 * R + h.osc(t, 0.8, 0.04 * R))},${R2(-0.95 * R)} Q${R2(0.75 * R)},${R2(-1.2 * R)} ${R2(1.0 * R)},${R2(-0.6 * R)}Z`, 'red') + h.dot(1.3 * R + h.osc(t, 0.8, 0.04 * R), -0.9 * R, 0.17 * R, 'white') + h.shape(P.rect(-1.1 * R, -0.78 * R, 2.2 * R, 0.32 * R, 0.16 * R), 'white'),
    witch: (R, c = '#3b2a5a') => h.shape(P.ell(0, -0.7 * R, 1.5 * R, 0.2 * R), c) + h.shape(`M${R2(-0.72 * R)},${R2(-0.72 * R)} L${R2(-0.1 * R)},${R2(-2.0 * R)} Q${R2(0.2 * R)},${R2(-2.25 * R)} ${R2(0.55 * R)},${R2(-2.05 * R)} Q${R2(0.15 * R)},${R2(-1.9 * R)} ${R2(0.72 * R)},${R2(-0.72 * R)}Z`, c) + h.shape(P.rect(-0.7 * R, -0.98 * R, 1.4 * R, 0.2 * R, 0), 'purple', { shade: false }),
    halo: (R, c, t = 0) => `<ellipse cx="0" cy="${R2(-1.45 * R + h.osc(t, 0.6, 0.04 * R))}" rx="${R2(0.62 * R)}" ry="${R2(0.16 * R)}" fill="none" stroke="${h.c('#ffd84d')}" stroke-width="${R2(0.11 * R)}"/>`,
    catears: (R, c = 'pink') => [-1, 1].map((sd) => h.shape(P.roundPoly([[sd * 0.35 * R, -0.95 * R], [sd * 0.6 * R, -1.5 * R], [sd * 0.88 * R, -0.75 * R]], 7), c)).join('') + h.tube(`M${R2(-0.98 * R)},${R2(-0.45 * R)} Q0,${R2(-1.4 * R)} ${R2(0.98 * R)},${R2(-0.45 * R)}`, c, 0.08 * R),
    grad: (R) => h.shape(P.poly([[-1.15 * R, -1.15 * R], [0, -1.5 * R], [1.15 * R, -1.15 * R], [0, -0.82 * R]]), 'black') + h.shape(`M${R2(-0.7 * R)},${R2(-0.95 * R)} L${R2(-0.7 * R)},${R2(-0.55 * R)} Q0,${R2(-0.35 * R)} ${R2(0.7 * R)},${R2(-0.55 * R)} L${R2(0.7 * R)},${R2(-0.95 * R)}Z`, 'black') + h.line(`M0,${R2(-1.15 * R)} L${R2(0.85 * R)},${R2(-1.05 * R)} L${R2(0.9 * R)},${R2(-0.55 * R)}`, { color: '#ffd23f', w: 1.2 }),
    flower: (R, c = 'pink') => h.g([0, 72, 144, 216, 288].map((a) => h.dot(Math.cos(rad(a)) * 0.16 * R, Math.sin(rad(a)) * 0.16 * R, 0.13 * R, c, { shade: false })).join('') + h.dot(0, 0, 0.1 * R, 'yellow', { shade: false }), { x: 0.62 * R, y: -0.82 * R }),
  };
  h.HATS = Object.keys(HATS);
  function glasses(kind, R, L, turn) {
    const fx = turn * R * 0.32, ey = L.ey * R, gap = L.ex * R * (1 - Math.abs(turn) * 0.28);
    const lens = (x) => kind === 'round' ? P.circle(x, ey, 0.24 * R) : kind === 'heart' ? P.heart(x, ey + 0.02 * R, 0.22 * R) : kind === 'star' ? P.star(x, ey, 0.32 * R, 0.15 * R) : P.crect(x, ey, 0.5 * R, 0.36 * R, 0.08 * R);
    const fill = kind === 'sun' ? '#1b1a22' : kind === 'heart' ? '#ff4f8b' : kind === 'star' ? '#ffd23f' : 'none';
    let s = '';
    for (const sd of [-1, 1]) { const x = fx + sd * gap; s += fill === 'none' ? h.line(lens(x), { w: 1.1 }) : h.shape(lens(x), fill, { shade: false, lw: 0.9 }) + (kind === 'sun' ? h.flat(P.rect(x - 0.15 * R, ey - 0.12 * R, 0.1 * R, 0.05 * R, 2), 'white', { opacity: 0.7 }) : ''); }
    return s + h.line(`M${R2(fx - gap + 0.24 * R)},${R2(ey - 0.04 * R)} Q${R2(fx)},${R2(ey - 0.12 * R)} ${R2(fx + gap - 0.24 * R)},${R2(ey - 0.04 * R)}`, { w: 1 });
  }

  // ---------------------------------------------------------------- corps
  const BODY = (h.BODY = {
    chibi: { R: 106, neck: 0, tH: 112, tTop: 108, tBot: 130, legL: 74, legW: 36, a1: 56, a2: 52, armW: 28, handR: 20, footW: 56, footH: 30, hipX: 24, hx: 1.06, hy: 0.94 },
    normal: { R: 90, neck: 16, tH: 160, tTop: 128, tBot: 140, legL: 148, legW: 34, a1: 76, a2: 70, armW: 26, handR: 18, footW: 54, footH: 28, hipX: 27, hx: 1, hy: 0.96 },
    tall: { R: 74, neck: 20, tH: 196, tTop: 140, tBot: 130, legL: 212, legW: 32, a1: 96, a2: 90, armW: 24, handR: 16, footW: 52, footH: 26, hipX: 28, hx: 0.98, hy: 1 },
  });
  const OFF = (sd) => [14, -10];
  const short = (B) => B && B.a1 + B.a2 < 125; // bras courts (chibi) : poses levées plus horizontales
  const POSES = (h.POSES = {
    idle: (t, sd, s) => [14 + h.osc(t, 0.3, 2, s + sd * 0.2), -10],
    down: () => [6, -4],
    wave: (t, sd, s, ph, B) => (sd > 0 ? (short(B) ? [88, 60 + 25 * Math.sin(t * 13), 'open'] : [118, 40 + 28 * Math.sin(t * 13), 'open']) : OFF(sd)),
    up: (t, sd, s, ph, B) => (short(B) ? [112, 30, 'open'] : [150, 8, 'open']), hi: (t, sd, s, ph, B) => POSES.up(t, sd, s, ph, B),
    cheer: (t, sd, s, ph, B) => (short(B) ? [108 + 6 * Math.sin(t * 9), 34, 'fist'] : [138 + 6 * Math.sin(t * 9), 16, 'fist']),
    point: (t, sd) => (sd > 0 ? [93, -3, 'point'] : OFF(sd)),
    pointUp: (t, sd) => (sd > 0 ? [135, 30, 'point'] : OFF(sd)),
    hips: () => [40, -73],
    think: (t, sd) => (sd > 0 ? [-30, 200, 'fist'] : [34, -112]),
    shrug: () => [50, 60, 'open'],
    cross: () => [30, -120],
    hold: () => [20, -78],
    holdUp: () => [158, -26, 'open'],
    facepalm: (t, sd) => (sd > 0 ? [160, 110, 'open'] : OFF(sd)),
    clap: (t) => [26, -98 + 12 * Math.sin(t * 22), 'open'],
    flex: () => [64, 122, 'fist'],
    fist: (t, sd) => (sd > 0 ? [64, 122, 'fist'] : OFF(sd)),
    phone: (t, sd) => (sd > 0 ? [125, 80, 'fist'] : OFF(sd)),
    selfie: (t, sd) => (sd > 0 ? [126, -16, 'fist'] : OFF(sd)),
    scared: () => [100, 70, 'open'],
    hug: () => [84, 8, 'open'],
    heart: () => [22, 226, 'open'],
    salute: (t, sd) => (sd > 0 ? [159, 52, 'open', true] : OFF(sd)),
    give: (t, sd) => (sd > 0 ? [75, -10, 'open'] : OFF(sd)),
    pray: () => [24, -118, 'open'],
    dance: (t, sd) => { const k = Math.sin(t * 6 + (sd > 0 ? 0 : Math.PI)); return [95 + 60 * k, 25 * k, 'open']; },
    run: (t, sd, s, ph) => [32 + 34 * Math.sin(ph * Math.PI * 2 + (sd > 0 ? 0 : Math.PI)), 78, 'fist'],
    walk: (t, sd, s, ph) => [12 + 16 * Math.sin(ph * Math.PI * 2 + (sd > 0 ? 0 : Math.PI)), -8],
  });
  h.POSE_NAMES = Object.keys(POSES);
  const POSE_ALIAS = { repos: 'idle', salut: 'wave', coucou: 'wave', bras_leves: 'up', victoire: 'cheer', montre: 'point', pointe: 'point', mains_hanches: 'hips', reflechit: 'think', 'réfléchit': 'think', haussement: 'shrug', croises: 'cross', 'croisés': 'cross', tient: 'hold', presente: 'holdUp', applaudit: 'clap', muscle: 'flex', telephone: 'phone', 'téléphone': 'phone', peur: 'scared', calin: 'hug', 'câlin': 'hug', coeur: 'heart', 'cœur': 'heart', donne: 'give', prie: 'pray', danse: 'dance', court: 'run', marche: 'walk' };

  // poses à un seul bras actif (le bras droit par défaut) : avec arms:{l:'point'} le geste passe sur le bras gauche
  const ONE_SIDED = new Set(['wave', 'point', 'pointUp', 'think', 'facepalm', 'fist', 'phone', 'selfie', 'salute', 'give']);
  const oneSided = (spec) => typeof spec === 'string' && ONE_SIDED.has(POSE_ALIAS[spec] || spec);
  function poseOf(spec, sd, t, seed, ph, B) { // [angle épaule, angle coude, main, devant la tête ?]
    if (Array.isArray(spec)) return spec;
    if (typeof spec === 'function') return spec(t, sd, seed, ph, B);
    const f = POSES[POSE_ALIAS[spec] || spec] || POSES.idle; return f(t, sd, seed, ph, B);
  }

  // ---------------------------------------------------------------- animaux et créatures
  const KINDS = (h.KINDS = {
    human: {},
    cat: { fur: '#f4a259', belly: '#ffe7cc', ears: 'cat', inner: '#ff9fb2', nose: 'cat', whiskers: 1, tail: 'cat', mouth: 'cat' },
    dog: { fur: '#d29a63', belly: '#f8e2c8', ears: 'floppy', earColor: '#8a5a3a', muzzle: '#f8e2c8', nose: 'dog', tail: 'dog' },
    bunny: { fur: '#f3f1f7', belly: '#ffffff', ears: 'bunny', inner: '#ffb3c6', nose: 'cat', tail: 'puff', buck: 1 },
    bear: { fur: '#a0703f', belly: '#e9c79c', ears: 'round', inner: '#e9c79c', muzzle: '#e9c79c', nose: 'bear', tail: 'stub' },
    panda: { fur: '#f6f6f6', limbs: '#2b2b33', ears: 'round', earColor: '#2b2b33', inner: '#2b2b33', patches: '#2b2b33', muzzle: '#ffffff', nose: 'bear', tail: 'stub' },
    fox: { fur: '#f07f2e', belly: '#fff3e6', ears: 'fox', inner: '#2b2b33', cheeks: '#fff3e6', nose: 'bear', tail: 'fox' },
    pig: { fur: '#ffb3c6', belly: '#ffd0dc', ears: 'pig', snout: 1, tail: 'curly' },
    mouse: { fur: '#b5b9c4', belly: '#eceef2', ears: 'mouse', inner: '#ffb3c6', nose: 'cat', whiskers: 1, tail: 'thin', buck: 1 },
    frog: { fur: '#79c35a', belly: '#d8f0b0', ears: 'none', frog: 1 },
    chick: { fur: '#ffd84d', blob: 1, beak: 1, tuft: 1, wings: 1 },
    penguin: { fur: '#2e2f3e', belly: '#ffffff', blob: 1, beak: 1, wings: 1, mask: 1 },
    blob: { fur: '#7fd1ff', blob: 1 },
    ghost: { fur: '#f6f4ff', blob: 1, ghost: 1 },
    monster: { fur: '#8e5cf7', blob: 1, horns: 1, fangs: 1, spots: 1 },
    robot: { fur: '#c7ccd6', robot: 1 },
  });
  h.KIND_NAMES = Object.keys(KINDS);

  function animalEars(K, R, fur) {
    const ec = K.earColor || fur, ic = K.inner || h.lighten(h.c(fur), 0.3); let s = '';
    for (const sd of [-1, 1]) {
      if (K.ears === 'cat') s += h.shape(P.roundPoly(scaleP([[sd * 0.92, -0.3], [sd * 0.8, -1.2], [sd * 0.22, -0.82]], R), 0.12 * R), ec) + h.flat(P.roundPoly(scaleP([[sd * 0.78, -0.45], [sd * 0.72, -1.0], [sd * 0.38, -0.78]], R), 0.08 * R), ic);
      else if (K.ears === 'fox') s += h.shape(P.roundPoly(scaleP([[sd * 0.98, -0.2], [sd * 0.88, -1.38], [sd * 0.16, -0.78]], R), 0.1 * R), ec) + h.flat(P.roundPoly(scaleP([[sd * 0.9, -1.0], [sd * 0.88, -1.36], [sd * 0.6, -1.08]], R), 0.05 * R), ic);
      else if (K.ears === 'round') s += h.shape(P.circle(sd * 0.72 * R, -0.72 * R, 0.3 * R), ec) + h.flat(P.circle(sd * 0.72 * R, -0.72 * R, 0.16 * R), ic);
      else if (K.ears === 'mouse') s += h.shape(P.circle(sd * 0.82 * R, -0.7 * R, 0.48 * R), ec) + h.flat(P.circle(sd * 0.82 * R, -0.7 * R, 0.3 * R), ic);
      else if (K.ears === 'bunny') s += h.g(h.shape(P.ell(0, -0.62 * R, 0.21 * R, 0.66 * R), ec) + h.flat(P.ell(0, -0.6 * R, 0.1 * R, 0.5 * R), ic), { x: sd * 0.4 * R, y: -0.8 * R, r: sd * 10 });
      else if (K.ears === 'pig') s += h.shape(P.roundPoly(scaleP([[sd * 0.85, -0.5], [sd * 0.82, -1.08], [sd * 0.38, -0.82]], R), 0.1 * R), ec);
    }
    return s;
  }
  function animalFront(K, R, fur, turn) { // éléments devant le visage (oreilles tombantes, museau, moustaches)
    let s = ''; const fx = turn * R * 0.3;
    if (K.ears === 'floppy') for (const sd of [-1, 1]) s += h.g(h.shape(P.ell(0, 0.4 * R, 0.22 * R, 0.5 * R), K.earColor || fur), { x: sd * 1.0 * R, y: -0.5 * R, r: sd * 8 });
    if (K.muzzle) s += h.shape(P.ell(fx, 0.38 * R, 0.4 * R, 0.29 * R), K.muzzle, { shade: false, lw: 0.6 });
    if (K.cheeks) for (const sd of [-1, 1]) s += h.flat(P.ell(fx + sd * 0.48 * R, 0.45 * R, 0.42 * R, 0.3 * R), K.cheeks);
    if (K.snout) s += h.shape(P.ell(fx, 0.32 * R, 0.25 * R, 0.17 * R), h.darken(h.c(fur), 0.08), { lw: 0.7, shade: false }) + h.flat(P.ell(fx - 0.08 * R, 0.32 * R, 0.04 * R, 0.065 * R), '#8a3a52') + h.flat(P.ell(fx + 0.08 * R, 0.32 * R, 0.04 * R, 0.065 * R), '#8a3a52');
    return s;
  }
  function whiskers(R, turn) { const fx = turn * R * 0.3; let v = ''; for (const sd of [-1, 1]) for (let i = 0; i < 3; i++) v += `M${R2(fx + sd * 0.5 * R)},${R2(0.34 * R + i * 0.06 * R)}L${R2(fx + sd * 1.15 * R)},${R2(0.22 * R + i * 0.14 * R)}`; return h.line(v, { w: 0.45, opacity: 0.8 }); }
  function tail(K, B, fur, hipY, t, sd) {
    const W = B.tBot * 0.5, y = hipY - 12;
    switch (K.tail) {
      case 'cat': return h.tube(P.smooth([[sd * W * 0.6, y], [sd * W * 1.25, y - 10 + h.osc(t, 0.5, 6)], [sd * W * 1.55, y - 80], [sd * W * 1.3 + h.osc(t, 0.7, 14), y - 140]], false), fur, B.R * 0.16);
      case 'dog': { const a = h.osc(t, 2.6, 18); return h.g(h.tube(P.curve(0, 0, sd * 30, -10, sd * 46, -58), fur, B.R * 0.15), { x: sd * W * 0.7, y, r: a }); }
      case 'fox': return h.g(h.shape(P.smooth([[0, 0], [sd * 70, -10], [sd * 120, -70], [sd * 105, -130], [sd * 60, -100], [sd * 20, -40]]), fur) + h.flat(P.smooth([[sd * 112, -95], [sd * 105, -130], [sd * 80, -118], [sd * 92, -96]]), 'white'), { x: sd * W * 0.6, y, r: h.osc(t, 0.6, 6), s: B.R / 118 });
      case 'puff': return h.dot(sd * W * 0.95, y - 10, B.R * 0.16, 'white');
      case 'stub': return h.dot(sd * W * 0.95, y - 6, B.R * 0.1, fur);
      case 'curly': return h.tube(P.spiral(sd * W * 1.05, y - 20, B.R * 0.12, 1.6), fur, B.R * 0.05);
      case 'thin': return h.tube(P.smooth([[sd * W * 0.6, y], [sd * W * 1.4, y + 10], [sd * W * 1.9, y - 30 + h.osc(t, 0.6, 10)], [sd * W * 2.1, y - 80]], false), h.darken(h.c(fur), 0.05), B.R * 0.045);
    }
    return '';
  }

  // ---------------------------------------------------------------- bras et jambes
  function armGeom(sx, sy, sd, a1, a2, L1, L2) {
    const d1 = [sd * Math.sin(rad(a1)), Math.cos(rad(a1))], d2 = [sd * Math.sin(rad(a1 + a2)), Math.cos(rad(a1 + a2))];
    const e = [sx + d1[0] * L1, sy + d1[1] * L1], hd = [e[0] + d2[0] * L2, e[1] + d2[1] * L2];
    return { s: [sx, sy], e, hd, dir: d2 };
  }
  function hand(x, y, r, col, kind, dir, sd, glove) {
    const c = glove ? 'white' : col; let s = '';
    if (glove) s += h.shape(P.ell(x - dir[0] * r * 0.9, y - dir[1] * r * 0.9, r * 0.75, r * 0.75), 'white', { shade: false, lw: 0.9 });
    if (kind === 'point') s += h.tube(P.line(x, y, x + dir[0] * r * 1.75, y + dir[1] * r * 1.75), c, r * 0.62);
    s += h.shape(P.circle(x, y, r), c, { lw: 0.95 });
    if (kind === 'open' || kind === 'mitt' || !kind) s += h.shape(P.ell(x - sd * r * 0.75, y - r * 0.35, r * 0.42, r * 0.34), c, { shade: false, lw: 0.8 });
    return s;
  }

  // ---------------------------------------------------------------- tenue
  const LONG = { hoodie: 1, jacket: 1, suit: 1, sweater: 1, coat: 1, none: 1 }, NOSLEEVE = { tank: 1 };
  function torso(o, B, sY, hY, top, outfit, skin, t) {
    const W1 = B.tTop, W2 = B.tBot, H = hY - sY + 14; let s = '', back = '';
    const trap = (w1, w2, hh) => P.trap(0, sY, w1, w2, hh, w1 * 0.3);
    if (outfit === 'dress') s += h.shape(P.trap(0, sY, W1 * 0.92, W2 * 1.65, H + B.legL * 0.48, W1 * 0.25), top) + h.line(`M${R2(-W1 * 0.42)},${R2(sY + B.tH * 0.42)} Q0,${R2(sY + B.tH * 0.48)} ${R2(W1 * 0.42)},${R2(sY + B.tH * 0.42)}`, { w: 0.7 });
    else if (outfit === 'coat') s += h.shape(P.trap(0, sY, W1, W2 * 1.18, H + B.legL * 0.5, W1 * 0.28), top) + h.line(P.line(0, sY + 8, 0, hY + B.legL * 0.45), { w: 0.7 }) + [0.25, 0.45, 0.65].map((k) => h.dot(W1 * 0.12, sY + (H + B.legL * 0.4) * k, 5, 'gold', { shade: false, lw: 0.5 })).join('');
    else if (outfit === 'none') { s += h.shape(trap(W1, W2, H), top); if (o.belly) s += h.flat(P.ell(0, sY + H * 0.56, W1 * 0.32, H * 0.36), o.belly); }
    else s += h.shape(trap(NOSLEEVE[outfit] ? W1 * 0.85 : W1, W2, H), top);
    const inner = o.inner || 'white';
    if (outfit === 'tee' || outfit === 'tank') s += h.line(`M${R2(-W1 * 0.16)},${R2(sY + 2)} Q0,${R2(sY + W1 * 0.2)} ${R2(W1 * 0.16)},${R2(sY + 2)}`, { w: 0.7 });
    if (outfit === 'hoodie') { back += h.shape(P.ell(0, sY - 4, W1 * 0.46, W1 * 0.26), h.darken(h.c(top), 0.1)); s += h.line(P.rect(-W1 * 0.3, sY + H * 0.55, W1 * 0.6, H * 0.28, 12), { w: 0.6 }) + h.line(`M${R2(-W1 * 0.08)},${R2(sY + 6)}l-3,${R2(H * 0.25)}M${R2(W1 * 0.08)},${R2(sY + 6)}l3,${R2(H * 0.25)}`, { w: 0.6 }); }
    if (outfit === 'jacket' || outfit === 'suit' || outfit === 'coat') s += h.shape(P.poly([[-W1 * 0.2, sY], [W1 * 0.2, sY], [0, sY + H * (outfit === 'suit' ? 0.5 : 0.62)]]), inner, { shade: false, lw: 0.7 });
    if (outfit === 'suit') s += h.shape(P.roundPoly([[-W1 * 0.05, sY + 8], [W1 * 0.05, sY + 8], [W1 * 0.075, sY + H * 0.42], [0, sY + H * 0.5], [-W1 * 0.075, sY + H * 0.42]], 3), o.tie || 'red', { shade: false, lw: 0.6 });
    if (outfit === 'jacket') s += h.line(P.line(0, sY + H * 0.62, 0, sY + H), { w: 0.7 });
    if (outfit === 'overalls') s += h.shape(P.rect(-W1 * 0.34, sY + H * 0.35, W1 * 0.68, H * 0.66, 10), o.bottom || 'blue', { lw: 0.8 }) + h.line(`M${R2(-W1 * 0.3)},${R2(sY + H * 0.38)}L${R2(-W1 * 0.36)},${R2(sY + 4)}M${R2(W1 * 0.3)},${R2(sY + H * 0.38)}L${R2(W1 * 0.36)},${R2(sY + 4)}`, { w: 1.4, color: o.bottom || 'blue' }) + h.dot(-W1 * 0.26, sY + H * 0.42, 4, 'gold', { shade: false, lw: 0.4 }) + h.dot(W1 * 0.26, sY + H * 0.42, 4, 'gold', { shade: false, lw: 0.4 });
    if (o.chain) s += h.line(`M${R2(-W1 * 0.2)},${R2(sY + 2)} Q0,${R2(sY + H * 0.36)} ${R2(W1 * 0.2)},${R2(sY + 2)}`, { w: 1.1, color: 'gold' });
    if (o.print) { const fs = W1 * 0.3; s += `<text x="0" y="${R2(sY + H * 0.5)}" font-family="${h.ff(h.S.fonts.title)}" font-size="${R2(fs)}" text-anchor="middle" fill="${h.c(o.printColor || 'white')}" stroke="${h.S.ink}" stroke-width="${R2(Math.max(1.5, h.S.lineW * 0.6))}" paint-order="stroke">${h.esc(o.print)}</text>`; }
    return { s, back };
  }

  // ---------------------------------------------------------------- personnage
  const OUTFIT_ALIAS = { tshirt: 'tee', 't-shirt': 'tee', teeshirt: 'tee', robe: 'dress', sweat: 'hoodie', capuche: 'hoodie', veste: 'jacket', costume: 'suit', manteau: 'coat', salopette: 'overalls', debardeur: 'tank', 'débardeur': 'tank', nu: 'none' };
  h.OUTFITS = ['tee', 'tank', 'hoodie', 'jacket', 'suit', 'coat', 'dress', 'overalls', 'none'];
  // apparence variée et reproductible (figurants, foule, casting) : h.char({ ...h.look(3), x, y, s, t })
  // h.look(seed, { fem: true|false, ...forcé }) ; les options passées en 2e argument gagnent
  h.look = function (seed = 0, o = {}) {
    const r = h.rand(9173 + seed * 7919), pick = (a) => a[Math.floor(r() * a.length)];
    const fem = o.fem ?? r() < 0.5;
    const L = {
      hair: fem ? pick(['long', 'long', 'bob', 'ponytail', 'bun', 'pigtails', 'curly', 'afro', 'hijab']) : pick(['short', 'short', 'spiky', 'side', 'curly', 'buzz', 'afro', 'mohawk', 'bald']),
      hairColor: pick(['chestnut', 'chestnut', 'darkhair', 'darkhair', 'blackhair', 'blond', 'ginger', 'grayhair']),
      skin: pick(['skin1', 'skin2', 'skin2', 'skin3', 'skin3', 'skin4', 'skin5', 'skin6']),
      top: pick(['red', 'orange', 'yellow', 'green', 'teal', 'blue', 'purple', 'pink', 'coral', 'mint', 'lavender', 'white', 'black', 'crimson', 'olive']),
      bottom: pick(['jeans', 'jeans', 'navy', 'black', 'khaki', 'gray', 'darkbrown', 'olive']),
      outfit: pick(fem ? ['tee', 'tee', 'hoodie', 'jacket', 'dress', 'dress', 'tank', 'overalls'] : ['tee', 'tee', 'tee', 'hoodie', 'jacket', 'tank', 'overalls', 'coat']),
      seed,
    };
    if (L.hair === 'hijab') L.hairColor = pick(['purple', 'navy', 'maroon', 'teal', 'black', 'beige', 'coral']);
    if (!fem && r() < 0.22) L.beard = pick(['full', 'stubble', 'goatee', 'mustache']);
    if (r() < 0.18) L.glasses = pick([true, 'round', 'round', 'sun']);
    if (r() < 0.12) { L.hat = pick(['cap', 'beanie', 'headphones', 'cowboy']); L.hatColor = pick(['red', 'blue', 'black', 'yellow', 'green']); }
    const out = Object.assign(L, o); delete out.fem; return out;
  };
  h.char = function (o = {}) {
    if (o.beard === true || o.cape === true || o.scarf === true || o.backpack === true) { // true -> valeur par défaut
      o = Object.assign({}, o); if (o.beard === true) o.beard = 'full'; if (o.cape === true) o.cape = 'red'; if (o.scarf === true) o.scarf = 'red'; if (o.backpack === true) o.backpack = 'orange';
    }
    const S = h.S, C = S.char, kind = o.kind || 'human', K = KINDS[kind] || KINDS.human;
    if (K.blob) return blobChar(o, K);
    if (K.robot) return robotChar(o, K);
    const isH = kind === 'human';
    const bt = o.body || (isH ? C.body : 'chibi') || 'normal';
    const B = Object.assign({}, BODY[bt] || BODY.normal, o.bodyOpts || {});
    if (C.thin || o.thin) { B.armW *= 0.62; B.legW *= 0.7; }
    if (K.frog) { B.hx = 1.2; B.hy = 0.82; }
    const t = o.t ?? h.T ?? 0, seed = o.seed ?? 0, R = B.R;
    const E = exprOf(o.expr || 'neutral');
    const turn = h.clamp(o.turn ?? 0, -1, 1), at = Math.abs(turn), sg = turn >= 0 ? 1 : -1, side = at > 0.7;
    const skin = o.skin || K.fur || 'skin2', fur = K.fur;
    const outfit = OUTFIT_ALIAS[o.outfit] || o.outfit || (isH ? 'tee' : 'none');
    const top = isH ? o.top || 'teal' : o.top || fur, bottom = isH ? o.bottom || 'navy' : o.bottom || K.limbs || fur, shoes = isH ? o.shoes || '#3b3b48' : o.shoes || K.limbs || h.darken(h.c(fur), 0.08);
    const hairCol = o.hairColor || o.hairCol || 'chestnut', hairStyle = o.hair ?? (isH ? 'short' : 'none');
    const walk = o.walk || 0, ph = o.phase ?? t * walk, legs = o.legs || (walk ? (o.run || walk > 1.3 ? 'run' : 'walk') : 'stand');
    const talkV = o.talk ? h.talk(t, o.talk, seed) : 0;
    // jambes
    const sit = legs === 'sit', hop = o.hop || (legs === 'jump' ? 1 : 0);
    let hipY = sit ? -B.legL * 0.5 : -B.legL; let liftMax = 0; const legParts = [];
    for (const sd of [-1, 1]) {
      const psi = ph * Math.PI * 2 + (sd > 0 ? Math.PI : 0); let lift = 0, swing = 0;
      if (legs === 'walk' || legs === 'run') { const amp = legs === 'run' ? 0.36 : 0.2; lift = Math.max(0, Math.sin(psi)) * B.legL * amp; swing = Math.cos(psi) * B.legL * (legs === 'run' ? 0.42 : 0.3) * at * sg; liftMax = Math.max(liftMax, lift); }
      lift += hop * B.legL * 0.32;
      const hx = side ? sg * 4 + sd * 6 : sd * B.hipX, hy = hipY - 6;
      let fx = (side ? sg * 4 + sd * 4 : sd * (B.hipX + 4)) + swing, fy = -lift - B.footH * 0.42;
      let kx = (hx + fx) / 2 + (side ? sg * lift * 0.5 : sd * (lift * 0.4 + hop * 14)), ky = (hy + fy) / 2;
      if (sit) { kx = hx + sd * 8; ky = hy + B.legL * 0.14; fx = sd * (B.hipX + 10); }
      legParts.push({ sd, d: P.through(hx, hy, kx, ky, fx, fy), fx, fy, far: side && sd !== sg });
    }
    const bob = (legs === 'walk' || legs === 'run' ? -liftMax * 0.2 : 0) + h.osc(t, 0.29, 1.2, seed) + (E.bob ? -Math.abs(Math.sin(t * 14)) * 6 : 0);
    const sY = hipY - B.tH + bob, neckY = sY - B.neck, hcy = neckY - R * 0.82 + (talkV ? -talkV * 3 : 0);
    const tremble = E.tremble ? [h.noise(t * 40, 1) * 3, h.noise(t * 40, 2) * 2] : [0, 0];
    // bras
    const armsSpec = o.arms || (legs === 'run' ? 'run' : legs === 'walk' ? 'walk' : 'idle');
    const sh = (sd) => (side ? [sg * 6 - sd * 4, sY + B.armW * 0.55] : [sd * (B.tTop / 2 - B.armW * 0.4), sY + B.armW * 0.55]);
    const sleeve = NOSLEEVE[outfit] ? 0 : LONG[outfit] ? 1 : outfit === 'dress' ? 0.25 : 0.42;
    const sleeveCol = isH ? top : K.limbs || fur, handCol = isH ? skin : K.limbs || fur;
    const crossed = !side && ['cross', 'croises', 'croisés'].includes(armsSpec);
    const armOf = (sd) => {
      const perSide = typeof armsSpec === 'object' && !Array.isArray(armsSpec), spec = perSide ? armsSpec[sd < 0 ? 'l' : 'r'] || 'idle' : armsSpec;
      const [a1, a2, hk, frontF] = poseOf(spec, perSide && oneSided(spec) ? 1 : side ? sg : sd, t, seed, ph + (side && sd !== sg ? 0.5 : 0), B);
      const [sx, sy] = sh(sd); let g = armGeom(sx, sy, side ? sg : sd, a1, a2, B.a1, B.a2);
      let d = P.through(g.s[0], g.s[1], g.e[0], g.e[1], g.hd[0], g.hd[1]);
      if (crossed) { // coudes sur les côtés, avant-bras croisés devant le torse
        const ey = sY + B.tH * 0.46, e = [sd * (B.tTop / 2 + B.armW * 0.15), ey], hd = [-sd * B.tTop * 0.3, ey - B.armW * 0.25 + sd * 5];
        g = { s: [sx, sy], e, hd, dir: [-sd, 0] }; d = `M${R2(sx)},${R2(sy)} Q${R2(e[0] + sd * 6)},${R2((sy + ey) / 2)} ${R2(e[0])},${R2(ey)} L${R2(hd[0])},${R2(hd[1])}`;
      }
      const dx = g.hd[0] / (R * B.hx + B.handR), dy = (g.hd[1] - hcy) / (R * B.hy + B.handR);
      const front = frontF !== undefined ? frontF : dx * dx + dy * dy < 1;
      let s = '';
      if (sleeve >= 1) s += h.tube(d, sleeveCol, B.armW);
      else { s += h.tube(d, handCol, B.armW * 0.9); if (sleeve > 0) s += h.tube(P.line(sx, sy, sx + (g.e[0] - sx) * sleeve * 1.6, sy + (g.e[1] - sy) * sleeve * 1.6), sleeveCol, B.armW * 1.08); }
      const item = sd > 0 ? o.holdR : o.holdL;
      if (item) s += h.at(g.hd[0], g.hd[1], item);
      s += hand(g.hd[0], g.hd[1], B.handR, handCol, hk || 'mitt', g.dir, side ? sg : sd, C.glove || o.gloves);
      return { s, hd: g.hd, far: side && sd !== sg, front: front && !(side && sd !== sg) };
    };
    const arms = [armOf(-1), armOf(1)];
    // tête
    const HS = (HAIR[hairStyle] || HAIR.none)(R, t);
    const headD = K.frog ? P.ell(0, 0, R * 1.2, R * 0.82) : P.ell(0, 0, R * B.hx, R * B.hy);
    const fo = { R, expr: o.expr, eyes: o.eyes, look: o.look, blink: o.blink, talk: o.talk, turn, skin, eyeColor: o.eyeColor, blush: o.blush, nose: o.nose ?? (isH ? undefined : K.nose || 'none'), t, seed, split: true, beard: o.beard, beardColor: o.beardColor, hairColor: hairCol, mouth: Object.assign({}, !isH && K.mouth && !o.expr ? { shape: K.mouth } : {}, K.buck ? { buck: 1 } : {}, o.mouth || {}), patches: K.patches, extras: o.extras };
    if (K.frog) { fo.eyeY = -0.5; fo.eyeX = 0.55; fo.mouthY = 0.3; }
    const F = h.face(fo);
    let head = '', hairBack = '', drape = '';
    if (HS.back) { if (HS.drape) drape = h.shape(HS.back, hairCol); else hairBack += h.shape(HS.back, hairCol); }
    if (HS.tail) hairBack += h.tube(HS.tail, hairCol, R * 0.4) + h.dot(0.62 * R, -0.92 * R, R * 0.1, o.tieColor || 'pink', { shade: false });
    if (!isH) head += animalEars(K, R, fur);
    if (isH && !['bob', 'long', 'hijab'].includes(hairStyle)) for (const sd of [-1, 1]) { if (side && sd !== -sg) continue; const ex = side ? -sg * 0.2 * R : sd * R * B.hx * 0.97 - turn * R * 0.25; head += h.shape(P.circle(ex, 0.08 * R, 0.2 * R), skin, { lw: 0.85 }) + h.line(P.arc(ex, 0.08 * R, 0.09 * R, sd > 0 ? -60 : 120, sd > 0 ? 60 : 240), { w: 0.5 }); }
    head += h.shape(headD, isH ? skin : fur, { lw: 1, shadeK: S.shadeK * 0.75 });
    if (K.frog) for (const sd of [-1, 1]) head += h.shape(P.ell(sd * 0.55 * R, -0.48 * R, 0.34 * R, 0.3 * R), fur, { shade: false });
    if (K.mask) head += h.flat(P.smooth(scaleP([[0, -0.25], [0.45, -0.6], [0.85, -0.1], [0.7, 0.55], [0, 0.85], [-0.7, 0.55], [-0.85, -0.1], [-0.45, -0.6]], R)), 'white');
    if (HS.shaved) head += h.flat(P.smooth(scaleP(arcPts(176, 364, 10, 1.0, 1.0).concat([[0.95, 0.05], [0, -0.55], [-0.95, 0.05]]), R)), '#3a2c2c', { opacity: 0.16 });
    if (HS.shine) head += h.flat(P.ell(-0.35 * R, -0.62 * R, 0.2 * R, 0.1 * R), 'white', { opacity: 0.45, attrs: `transform="rotate(-25 ${R2(-0.35 * R)} ${R2(-0.62 * R)})"` });
    if (!isH) head += animalFront(K, R, fur, turn);
    head += F.base;
    if (K.whiskers) head += whiskers(R, turn);
    if (o.glasses) head += glasses(o.glasses, R, EYE[o.eyes || C.eyes] || EYE.cartoon, turn);
    if (HS.front) head += h.shape(HS.front, hairCol, { evenodd: HS.evenodd, opacity: HS.op });
    if (HS.ties) for (const [tx, ty] of HS.ties) head += h.dot(tx * R, ty * R, R * 0.09, o.tieColor || 'pink', { shade: false });
    head += F.top;
    if (o.hat && HATS[o.hat]) head += HATS[o.hat](R, o.hatColor || ({ cap: 'red', beanie: 'red', party: 'pink', bow: 'pink', headphones: 'red', catears: 'pink', flower: 'pink' })[o.hat], o.hat === 'santa' || o.hat === 'halo' ? t : turn);
    const tilt = (o.tilt || 0) + h.wiggle(t, 0.35, 2.2, seed + 1) + (talkV ? Math.sin(t * 7) * 1.5 * talkV : 0);
    // assemblage (ordre de dessin)
    let s = o.shadow === false ? '' : h.shadow(0, 0, B.tBot * 1.7 * (1 - hop * 0.3));
    if (o.cape) s += h.shape(`M${R2(-B.tTop * 0.42)},${R2(sY + 6)} Q${R2(-B.tBot * 1.0 + h.osc(t, 0.8, 8))},${R2(sY + B.tH * 0.8)} ${R2(-B.tBot * 0.95 + h.osc(t, 0.9, 14))},${R2(-8)} L${R2(B.tBot * 0.95 + h.osc(t, 0.9, 14, 0.3))},${R2(-8)} Q${R2(B.tBot * 1.0 + h.osc(t, 0.8, 8, 0.2))},${R2(sY + B.tH * 0.8)} ${R2(B.tTop * 0.42)},${R2(sY + 6)}Z`, o.cape);
    if (!isH && K.tail) s += tail(K, B, fur, hipY, t, -sg || -1);
    const headT = (m) => (m ? h.g(m, { x: tremble[0], y: hcy + tremble[1], r: tilt }) : '');
    s += headT(hairBack);
    const T = torso(Object.assign({}, o, { belly: K.belly }), B, sY, hipY, top, outfit, skin, t);
    s += T.back;
    if (o.backpack) s += h.shape(P.rect(-B.tTop * 0.62, sY + 10, B.tTop * 1.24, B.tH * 0.8, 26), o.backpack);
    arms.filter((a) => a.far).forEach((a) => (s += h.g(a.s, { attrs: 'opacity="0.92"' })));
    legParts.filter((l) => l.far).concat(legParts.filter((l) => !l.far)).forEach((l) => {
      const shortK = o.shorts ? 0.42 : 0;
      if (o.shorts || o.skirt || outfit === 'dress') { s += h.tube(l.d, skin, B.legW * 0.86); if (o.shorts) s += h.tube(P.line(l.sd * B.hipX, hipY - 6, l.sd * B.hipX + (l.fx - l.sd * B.hipX) * shortK, hipY - 6 + (l.fy - hipY) * shortK), bottom, B.legW * 1.15); }
      else s += h.tube(l.d, bottom, B.legW);
      const fdx = side ? sg * B.footW * 0.22 : l.sd * B.footW * 0.12 + turn * 6;
      s += h.shape(P.ell(l.fx + fdx, l.fy, B.footW / 2 * (side ? 1.12 : 1), B.footH / 2), shoes, { lw: 0.95 });
    });
    if (B.neck) s += h.tube(P.line(0, sY + 10, 0, neckY - R * 0.4), skin, R * 0.36);
    s += T.s;
    if (o.skirt) s += h.shape(P.trap(0, hipY - 18, B.tBot * 0.95, B.tBot * 1.5, B.legL * 0.4, 14), bottom);
    if (o.scarf) s += h.tube(`M${R2(-B.tTop * 0.38)},${R2(sY + 4)} Q0,${R2(sY + 22)} ${R2(B.tTop * 0.38)},${R2(sY + 4)}`, o.scarf, 26) + h.tube(P.line(B.tTop * 0.22, sY + 12, B.tTop * 0.3 + h.osc(t, 0.8, 4), sY + B.tH * 0.6), o.scarf, 22);
    if (o.backpack) s += h.line(`M${R2(-B.tTop * 0.36)},${R2(sY + 4)}L${R2(-B.tTop * 0.3)},${R2(sY + B.tH * 0.7)}M${R2(B.tTop * 0.36)},${R2(sY + 4)}L${R2(B.tTop * 0.3)},${R2(sY + B.tH * 0.7)}`, { w: 2.4, color: h.darken(h.c(o.backpack), 0.2) });
    s += headT(drape);
    arms.filter((a) => !a.far && !a.front).forEach((a) => (s += a.s));
    if (o.hold) { const m = [(arms[0].hd[0] + arms[1].hd[0]) / 2, (arms[0].hd[1] + arms[1].hd[1]) / 2 - B.handR * 0.4]; s += h.at(m[0], m[1], o.hold) + arms.map((a) => hand(a.hd[0], a.hd[1], B.handR, handCol, 'mitt', [0, 1], a.hd[0] < 0 ? -1 : 1, C.glove || o.gloves)).join(''); }
    s += headT(head);
    arms.filter((a) => a.front).forEach((a) => (s += a.s));
    // transformation globale
    const lean = (o.lean || 0) + (legs === 'run' ? sg * 7 : 0);
    let inner = lean ? h.g(s, { r: lean, origin: [0, hipY] }) : s;
    const sx = (o.sx ?? 1) * (o.flip ? -1 : 1), sy2 = o.sy ?? 1;
    const sc = o.s ?? 1, X = o.x ?? 0, Y = o.y ?? 0;
    h.last = { x: X, y: Y, s: sc, R: R * sc, head: [X + 0, Y + hcy * sc], top: [X, Y + (hcy - R * 1.2) * sc], mouth: [X + turn * 0.32 * R * sc * (o.flip ? -1 : 1), Y + (hcy + 0.5 * R) * sc], handR: [X + arms[1].hd[0] * sc * sx, Y + arms[1].hd[1] * sc], handL: [X + arms[0].hd[0] * sc * sx, Y + arms[0].hd[1] * sc], height: -(hcy - R) * sc };
    let out = h.g(inner, { x: X, y: Y, s: sc, sx, sy: sy2, r: o.r, o: o.o });
    if (S.sticker && o.sticker !== false) out = h.sticker(out);
    return out;
  };
  h.person = (o = {}) => h.char(Object.assign({ kind: 'human' }, o));
  h.animal = (kind, o = {}) => h.char(Object.assign({}, o, { kind }));

  // ---------------------------------------------------------------- créatures « blob » (poussin, pingouin, blob, fantôme, monstre)
  function blobChar(o, K) {
    const S = h.S, C = S.char, t = o.t ?? h.T ?? 0, seed = o.seed ?? 0, R = 100;
    const col = o.color || o.skin || K.fur, turn = h.clamp(o.turn ?? 0, -1, 1);
    const float = K.ghost ? Math.sin(t * 2.2 + seed) * 14 - 40 : 0, sq = 1 + h.osc(t, 0.6, 0.02, seed) + (o.hop ? -0.08 * o.hop : 0);
    const Hh = 2.55 * R, Wd = 1.1 * R;
    let body;
    if (K.ghost) { let wv = ''; const n = 6; for (let i = 0; i <= n; i++) { const x = Wd - (2 * Wd * i) / n, y = (i % 2 ? -18 : 0) + Math.sin(t * 5 + i) * 6; wv += `L${R2(x)},${R2(y)}`; } body = `M${R2(-Wd)},0 L${R2(-Wd)},${R2(-Hh * 0.55)} C${R2(-Wd)},${R2(-Hh * 1.05)} ${R2(Wd)},${R2(-Hh * 1.05)} ${R2(Wd)},${R2(-Hh * 0.55)} ${wv.replace(/^L/, 'L')}Z`; }
    else body = P.smooth([[0, -Hh], [Wd * 0.82, -Hh * 0.86], [Wd * 1.02, -Hh * 0.45], [Wd * 0.92, -Hh * 0.1], [Wd * 0.5, 0], [-Wd * 0.5, 0], [-Wd * 0.92, -Hh * 0.1], [-Wd * 1.02, -Hh * 0.45], [-Wd * 0.82, -Hh * 0.86]]);
    const shd = o.shadow === false ? '' : h.shadow(0, 0, Wd * 1.6 * (K.ghost ? 0.6 + float / 300 : 1)); let s = '';
    const armsSpec = o.arms || 'idle'; const hands = [];
    const armOf = (sd) => { const perSide = typeof armsSpec === 'object' && !Array.isArray(armsSpec), spec = perSide ? armsSpec[sd < 0 ? 'l' : 'r'] || 'idle' : armsSpec; const [a1, a2] = poseOf(spec, perSide && oneSided(spec) ? 1 : sd, t, seed, 0); const g = armGeom(sd * Wd * 0.86, -Hh * 0.42, sd, a1, a2 * 0.6, 48, 34); hands.push(g.hd); const hd = K.wings ? h.shape(P.ell(0, 26, 16, 34), K.mask ? col : h.darken(h.c(col), 0.06)) : ''; if (K.wings) return h.g(hd, { x: g.s[0], y: g.s[1], r: -sd * (a1 - 10) }); return h.tube(P.through(g.s[0], g.s[1], g.e[0], g.e[1], g.hd[0], g.hd[1]), col, 22) + h.shape(P.circle(g.hd[0], g.hd[1], 16), col, { lw: 0.9 }); };
    if (K.horns) for (const sd of [-1, 1]) s += h.shape(P.roundPoly([[sd * 0.25 * Wd, -Hh * 0.96], [sd * 0.75 * Wd, -Hh * 1.22], [sd * 0.58 * Wd, -Hh * 0.88]], 8), '#fff4dc');
    s += h.shape(body, col, { lw: 1 });
    if (K.mask) s += h.flat(P.ell(0, -Hh * 0.36, Wd * 0.68, Hh * 0.34), K.belly) + h.flat(P.smooth([[0, -Hh * 0.62], [Wd * 0.5, -Hh * 0.82], [Wd * 0.72, -Hh * 0.62], [Wd * 0.5, -Hh * 0.45], [0, -Hh * 0.5], [-Wd * 0.5, -Hh * 0.45], [-Wd * 0.72, -Hh * 0.62], [-Wd * 0.5, -Hh * 0.82]]), K.belly);
    if (K.spots) [[0.45, 0.3, 0.12], [-0.5, 0.45, 0.09], [0.2, 0.15, 0.07]].forEach(([x, y, r]) => (s += h.flat(P.circle(x * Wd, -y * Hh, r * Hh), h.darken(h.c(col), 0.15))));
    if (!K.ghost) for (const sd of [-1, 1]) { const ph = (o.walk ? t * o.walk : 0) * Math.PI * 2 + (sd > 0 ? Math.PI : 0), lift = o.walk ? Math.max(0, Math.sin(ph)) * 18 : 0; s += h.shape(P.ell(sd * Wd * 0.4, -6 - lift, 32, 15), K.beak ? '#ff9f2e' : h.darken(h.c(col), 0.12), { shade: false }); }
    if (K.tuft) s += h.shape(P.smooth([[-8, -Hh + 4], [-20, -Hh - 30], [0, -Hh - 14], [14, -Hh - 36], [10, -Hh + 4]]), col);
    s += armOf(-1) + armOf(1);
    const F = h.face({ R: R * 0.9, x: turn * 20, y: -Hh * 0.62, expr: o.expr, eyes: o.eyes, look: o.look, blink: o.blink, talk: o.talk, turn, skin: col, t, seed, nose: 'none', blush: o.blush, mouth: Object.assign({}, K.beak ? { shape: 'beak' } : {}, o.mouth || {}), extras: o.extras });
    s += F;
    if (K.fangs) s += h.shape(P.poly([[-18 + turn * 20, -Hh * 0.62 + 52], [-8 + turn * 20, -Hh * 0.62 + 52], [-13 + turn * 20, -Hh * 0.62 + 70]]), 'white', { shade: false, lw: 0.6 }) + h.shape(P.poly([[8 + turn * 20, -Hh * 0.62 + 52], [18 + turn * 20, -Hh * 0.62 + 52], [13 + turn * 20, -Hh * 0.62 + 70]]), 'white', { shade: false, lw: 0.6 });
    if (o.hat && HATS[o.hat]) s += h.g(HATS[o.hat](R * 0.9, o.hatColor, o.hat === 'santa' || o.hat === 'halo' ? t : turn), { y: -Hh * 0.62 - 20 });
    if (o.hold) s += h.at((hands[0][0] + hands[1][0]) / 2, (hands[0][1] + hands[1][1]) / 2, o.hold);
    if (o.holdR) s += h.at(hands[1][0], hands[1][1], o.holdR);
    const sc = o.s ?? 1, X = o.x ?? 0, Y = (o.y ?? 0) + float * sc;
    h.last = { x: X, y: Y, s: sc, R: R * sc, head: [X, Y - Hh * 0.62 * sc], top: [X, Y - Hh * 1.02 * sc], mouth: [X, Y + (-Hh * 0.62 + 45) * sc], handR: [X + hands[1][0] * sc, Y + hands[1][1] * sc], handL: [X + hands[0][0] * sc, Y + hands[0][1] * sc], height: Hh * sc };
    let out = h.g(shd, { x: X, y: o.y ?? 0, s: sc, o: o.o }) + h.g(h.g(s, { sy: sq, sx: 2 - sq }), { x: X, y: Y, s: sc, flip: o.flip, r: o.r, o: o.o });
    if (S.sticker && o.sticker !== false) out = h.sticker(out);
    return out;
  }

  // ---------------------------------------------------------------- robot
  function robotChar(o, K) {
    const S = h.S, t = o.t ?? h.T ?? 0, seed = o.seed ?? 0, col = o.color || K.fur, R = 92, turn = h.clamp(o.turn ?? 0, -1, 1);
    const walk = o.walk || 0, ph = t * walk; const legL = 120, tH = 150, hipY = -legL, sY = hipY - tH + h.osc(t, 0.4, 1.5);
    let s = o.shadow === false ? '' : h.shadow(0, 0, 230);
    for (const sd of [-1, 1]) { const lift = walk ? Math.max(0, Math.sin(ph * 6.283 + (sd > 0 ? Math.PI : 0))) * 24 : 0; s += h.tube(P.line(sd * 36, hipY, sd * 38, -24 - lift), h.darken(h.c(col), 0.12), 28) + h.shape(P.crect(sd * 40, -16 - lift, 76, 32, 10), h.darken(h.c(col), 0.25)); }
    s += h.shape(P.rect(-88, sY, 176, tH + 10, 26), col) + h.shape(P.rect(-50, sY + 30, 100, 64, 12), '#2b3040', { shade: false }) + [0, 1, 2].map((i) => h.flat(P.circle(-26 + i * 26, sY + 62, 9), ['#ff5d5d', '#ffd23f', '#5ce17a'][i], { opacity: 0.5 + 0.5 * Math.abs(Math.sin(t * 3 + i)) })).join('');
    const hands = [];
    for (const sd of [-1, 1]) { const spec = typeof o.arms === 'object' ? o.arms[sd < 0 ? 'l' : 'r'] : o.arms || 'idle'; const [a1, a2] = poseOf(spec, sd, t, seed, ph); const g = armGeom(sd * 96, sY + 24, sd, a1, a2, 72, 66); hands.push(g.hd); s += h.tube(P.through(g.s[0], g.s[1], g.e[0], g.e[1], g.hd[0], g.hd[1]), h.darken(h.c(col), 0.1), 24) + h.dot(g.e[0], g.e[1], 15, h.darken(h.c(col), 0.2)) + h.shape(P.circle(g.hd[0], g.hd[1], 22), h.darken(h.c(col), 0.2)) + h.line(`M${R2(g.hd[0] - 10)},${R2(g.hd[1] + 8)}l10,10l10,-10`, { w: 0.8 }); }
    const hy = sY - 112; let head = h.tube(P.line(0, -R * 0.85, 0, -R * 1.3), '#7a8090', 7) + h.dot(0, -R * 1.34, 13, o.lightColor || (Math.sin(t * 6) > 0 ? '#ff5d5d' : '#ffb3b3'));
    head += h.shape(P.crect(0, 0, 2.15 * R, 1.75 * R, 0.4 * R), col) + h.shape(P.crect(turn * 14, 4, 1.7 * R, 1.25 * R, 0.28 * R), '#20263a', { shade: false }) + [-1, 1].map((sd) => h.dot(sd * 1.1 * R, 0, 12, h.darken(h.c(col), 0.2))).join('');
    const talkV = o.talk ? h.talk(t, o.talk, seed) : 0;
    head += h.face({ R, eyes: 'robot', expr: o.expr || 'neutral', t, seed, blink: o.blink, turn, eyeColor: o.eyeColor, nose: 'none', mouth: false, brows: false, blush: 0, extras: o.extras });
    const bars = 7; let eq = ''; for (let i = 0; i < bars; i++) { const k = talkV ? 0.25 + 0.75 * Math.abs(h.noise(t * 14 + i * 1.7, i)) * talkV : 0.12; eq += h.flat(P.crect(turn * 14 - 42 + i * 14, 0.42 * R, 8, Math.max(4, k * 0.42 * R), 3), o.eyeColor || '#62f5ff'); }
    head += eq;
    s += h.g(head, { y: hy, r: (o.tilt || 0) + h.wiggle(t, 0.3, 1.5, seed) });
    if (o.holdR) s += h.at(hands[1][0], hands[1][1], o.holdR);
    const sc = o.s ?? 1, X = o.x ?? 0, Y = o.y ?? 0;
    h.last = { x: X, y: Y, s: sc, R: R * sc, head: [X, Y + hy * sc], top: [X, Y + (hy - R * 1.4) * sc], mouth: [X, Y + (hy + 0.42 * R) * sc], handR: [X + hands[1][0] * sc, Y + hands[1][1] * sc], handL: [X + hands[0][0] * sc, Y + hands[0][1] * sc], height: -(hy - R * 1.4) * sc };
    let out = h.g(s, { x: X, y: Y, s: sc, flip: o.flip, r: o.r, o: o.o });
    if (S.sticker && o.sticker !== false) out = h.sticker(out);
    return out;
  }

  // ---------------------------------------------------------------- bonhomme bâton
  h.stick = function (o = {}) {
    const S = h.S, t = o.t ?? h.T ?? 0, seed = o.seed ?? 0, R = 62, walk = o.walk || 0, ph = t * walk;
    const legL = 150, bodyL = 150, hipY = -legL, sY = hipY - bodyL + h.osc(t, 0.3, 1.5, seed), w = Math.max(S.lineW, S.lw) * 1.25;
    const col = o.color ? h.c(o.color) : S.ink;
    let v = '';
    for (const sd of [-1, 1]) { const psi = ph * Math.PI * 2 + (sd > 0 ? Math.PI : 0), lift = walk ? Math.max(0, Math.sin(psi)) * 40 : (o.hop || 0) * 50; const fx = sd * 40 + (walk ? Math.cos(psi) * 30 * (o.turn ? 1 : 0) : 0); v += P.through(0, hipY, sd * 22 + sd * lift * 0.4, hipY + legL * 0.5 - lift * 0.4, fx, -lift); }
    v += P.line(0, hipY, 0, sY);
    const hands = [];
    for (const sd of [-1, 1]) { const spec = typeof o.arms === 'object' ? o.arms[sd < 0 ? 'l' : 'r'] : o.arms || (walk ? 'walk' : 'idle'); const [a1, a2] = poseOf(spec, sd, t, seed, ph); const g = armGeom(0, sY + 18, sd, a1, a2, 72, 66); hands.push(g.hd); v += P.through(g.s[0], g.s[1], g.e[0], g.e[1], g.hd[0], g.hd[1]); }
    let s = o.shadow === false ? '' : h.shadow(0, 0, 120);
    s += `<path d="${v}" fill="none" stroke="${col}" stroke-width="${R2(w)}" stroke-linecap="round" stroke-linejoin="round"/>`;
    if (o.holdR) s += h.at(hands[1][0], hands[1][1], o.holdR);
    const hy = sY - R - 4;
    s += h.g(`<path d="${P.circle(0, 0, R)}" fill="${h.paint(o.headColor || 'white')}" stroke="${col}" stroke-width="${R2(w)}"/>` + h.face({ R: R * 0.95, expr: o.expr, eyes: o.eyes || 'dot', look: o.look, blink: o.blink, talk: o.talk, t, seed, nose: 'none', turn: o.turn, extras: o.extras }) + (o.hat && HATS[o.hat] ? HATS[o.hat](R, o.hatColor, t) : ''), { y: hy, r: (o.tilt || 0) + h.wiggle(t, 0.3, 2, seed) });
    const sc = o.s ?? 1, X = o.x ?? 0, Y = o.y ?? 0;
    h.last = { x: X, y: Y, s: sc, R: R * sc, head: [X, Y + hy * sc], top: [X, Y + (hy - R) * sc], mouth: [X, Y + (hy + 0.5 * R) * sc], handR: [X + hands[1][0] * sc, Y + hands[1][1] * sc], handL: [X + hands[0][0] * sc, Y + hands[0][1] * sc], height: -(hy - R) * sc };
    return h.g(s, { x: X, y: Y, s: sc, flip: o.flip, r: o.r, o: o.o });
  };
})();

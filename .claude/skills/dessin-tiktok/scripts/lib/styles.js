/* styles.js : primitives sensibles au style (shape, line, tube, flat) + 24 styles graphiques.
   Principe : on dessine avec h.shape()/h.line()/h.tube() ; le style décide du rendu
   (contour, ombrage, texture, palette, filtres). Une même scène change donc de style en une ligne. */
(function () {
  const h = window.h, R2 = h.n;

  // ---------------------------------------------------------------- motifs (patterns) générés à la volée
  const pid = (s) => String(s).replace(/[^a-zA-Z0-9]/g, '');
  h.pat = {
    hatch(color = '#222', o = {}) {
      const a = o.angle ?? 45, g = o.gap ?? 11, w = o.w ?? 2.2, op = o.op ?? 1, id = `ph${pid(color)}${a}${g}${pid(w)}${pid(op)}`;
      h.def(id, `<pattern id="${id}" patternUnits="userSpaceOnUse" width="${g}" height="${g}" patternTransform="rotate(${a})"><line x1="0" y1="${g / 2}" x2="${g}" y2="${g / 2}" stroke="${color}" stroke-width="${w}" opacity="${op}"/></pattern>`);
      return `url(#${id})`;
    },
    cross(color = '#222', o = {}) {
      const g = o.gap ?? 11, w = o.w ?? 2, id = `px${pid(color)}${g}${pid(w)}`;
      h.def(id, `<pattern id="${id}" patternUnits="userSpaceOnUse" width="${g}" height="${g}" patternTransform="rotate(45)"><path d="M0,${g / 2}H${g}M${g / 2},0V${g}" stroke="${color}" stroke-width="${w}"/></pattern>`);
      return `url(#${id})`;
    },
    dots(color = '#222', o = {}) { // trame de points (halftone / Ben-Day)
      const s = o.size ?? 13, r = o.r ?? s * 0.3, bg = o.bg, id = `pd${pid(color)}${s}${pid(r)}${pid(bg || '')}`;
      h.def(id, `<pattern id="${id}" patternUnits="userSpaceOnUse" width="${s}" height="${s}" patternTransform="rotate(${o.angle ?? 45})">${bg ? `<rect width="${s}" height="${s}" fill="${bg}"/>` : ''}<circle cx="${s / 2}" cy="${s / 2}" r="${R2(r)}" fill="${color}"/></pattern>`);
      return `url(#${id})`;
    },
    stripes(c1 = 'red', c2 = 'white', o = {}) {
      const w = o.w ?? 26, a = o.angle ?? 0, A = h.c(c1, o), B = h.c(c2, o), id = `ps${pid(A)}${pid(B)}${w}${a}`;
      h.def(id, `<pattern id="${id}" patternUnits="userSpaceOnUse" width="${w * 2}" height="${w * 2}" patternTransform="rotate(${a})"><rect width="${w * 2}" height="${w * 2}" fill="${B}"/><rect width="${w * 2}" height="${w}" fill="${A}"/></pattern>`);
      return `url(#${id})`;
    },
    polka(c1 = 'pink', c2 = 'white', o = {}) {
      const s = o.size ?? 44, A = h.c(c1, o), B = h.c(c2, o), id = `pp${pid(A)}${pid(B)}${s}`;
      h.def(id, `<pattern id="${id}" patternUnits="userSpaceOnUse" width="${s}" height="${s}"><rect width="${s}" height="${s}" fill="${B}"/><circle cx="${s / 4}" cy="${s / 4}" r="${s / 8}" fill="${A}"/><circle cx="${(s * 3) / 4}" cy="${(s * 3) / 4}" r="${s / 8}" fill="${A}"/></pattern>`);
      return `url(#${id})`;
    },
    checker(c1 = 'black', c2 = 'white', o = {}) {
      const s = o.size ?? 40, A = h.c(c1), B = h.c(c2), id = `pc${pid(A)}${pid(B)}${s}`;
      h.def(id, `<pattern id="${id}" patternUnits="userSpaceOnUse" width="${s * 2}" height="${s * 2}"><rect width="${s * 2}" height="${s * 2}" fill="${B}"/><rect width="${s}" height="${s}" fill="${A}"/><rect x="${s}" y="${s}" width="${s}" height="${s}" fill="${A}"/></pattern>`);
      return `url(#${id})`;
    },
    scribble(color) { // remplissage au crayon de couleur / feutre
      const id = `pk${pid(color)}`;
      h.def(id, () => {
        const rnd = h.rand(parseInt(color.slice(1), 16) % 997 + 3); let s = `<rect width="150" height="150" fill="${color}" opacity="0.30"/>`;
        for (let i = 0; i < 9; i++) { const y = i * 17 + rnd() * 6; s += `<path d="M-12,${R2(y)} L162,${R2(y + rnd() * 10 - 5)}" stroke="${color}" stroke-width="${R2(11 + rnd() * 4)}" stroke-linecap="round" opacity="${R2(0.7 + rnd() * 0.25)}"/>`; }
        return `<pattern id="${id}" patternUnits="userSpaceOnUse" width="150" height="150" patternTransform="rotate(-32)">${s}</pattern>`;
      });
      return `url(#${id})`;
    },
    chalk(color) {
      const id = `pq${pid(color)}`;
      h.def(id, () => {
        const rnd = h.rand(parseInt(color.slice(1), 16) % 991 + 5); let s = `<rect width="96" height="96" fill="${color}" opacity="0.22"/>`;
        for (let i = 0; i < 16; i++) { const x = rnd() * 96, y = rnd() * 96, l = 20 + rnd() * 34; s += `<path d="M${R2(x)},${R2(y)} l${R2(l)},${R2(-l * 0.55)}" stroke="${color}" stroke-width="${R2(4 + rnd() * 3)}" stroke-linecap="round" opacity="${R2(0.45 + rnd() * 0.4)}"/>`; }
        return `<pattern id="${id}" patternUnits="userSpaceOnUse" width="96" height="96">${s}</pattern>`;
      });
      return `url(#${id})`;
    },
    tone(level, bg) { // trame manga : level 1 clair, 2 moyen, 3 sombre
      const r = [0, 1.7, 2.7, 3.7][level] || 2.7, id = `pt${level}${bg ? 'w' : ''}`;
      h.def(id, `<pattern id="${id}" patternUnits="userSpaceOnUse" width="9" height="9" patternTransform="rotate(45)">${bg ? `<rect width="9" height="9" fill="${bg}"/>` : ''}<circle cx="4.5" cy="4.5" r="${r}" fill="#111"/></pattern>`);
      return `url(#${id})`;
    },
    lines(level, bg, ink = '#1a1410') { // gravure : densité de traits selon le niveau
      const g = [0, 12, 8, 5][level] || 8, w = [0, 1.6, 2.2, 2.6][level] || 2, id = `pl${level}${pid(bg || '')}${pid(ink)}`;
      h.def(id, `<pattern id="${id}" patternUnits="userSpaceOnUse" width="${g}" height="${g}" patternTransform="rotate(-35)">${bg ? `<rect width="${g}" height="${g}" fill="${bg}"/>` : ''}<line x1="0" y1="${g / 2}" x2="${g}" y2="${g / 2}" stroke="${ink}" stroke-width="${w}"/></pattern>`);
      return `url(#${id})`;
    },
  };
  h.grad = function (c1, c2, o = {}) { // dégradé linéaire (vertical par défaut) : fill="${h.grad('sky','white')}"
    const A = h.c(c1, o), B = h.c(c2, o), ang = o.angle ?? 90, id = `gl${pid(A)}${pid(B)}${ang}`;
    const x2 = R2(0.5 + Math.cos(h.rad(ang)) * 0.5), y2 = R2(0.5 + Math.sin(h.rad(ang)) * 0.5), x1 = R2(1 - x2), y1 = R2(1 - y2);
    h.def(id, `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"><stop offset="0" stop-color="${A}"/><stop offset="1" stop-color="${B}"/></linearGradient>`);
    return `url(#${id})`;
  };
  h.radial = function (c1, c2, o = {}) {
    const A = h.c(c1, o), B = h.c(c2, o), id = `gr${pid(A)}${pid(B)}${pid(o.a ?? 1)}`;
    h.def(id, `<radialGradient id="${id}"><stop offset="0" stop-color="${A}"/><stop offset="1" stop-color="${B}" stop-opacity="${o.a ?? 1}"/></radialGradient>`);
    return `url(#${id})`;
  };
  function clayGrad(c) {
    const id = `gc${pid(c)}`;
    h.def(id, `<radialGradient id="${id}" cx="0.4" cy="0.34" r="0.78" fx="0.34" fy="0.27"><stop offset="0" stop-color="${h.lighten(c, 0.38)}"/><stop offset="0.45" stop-color="${c}"/><stop offset="1" stop-color="${h.darken(c, 0.32)}"/></radialGradient>`);
    return `url(#${id})`;
  }

  // ---------------------------------------------------------------- couleur selon le style
  h.c = function (col, o = {}) {
    const S = h.S;
    if (col == null) col = 'white';
    if (typeof col !== 'string') return col;
    if (col === 'none' || col.startsWith('url(')) return col;
    if (S.palette && S.palette[col]) col = S.palette[col];
    if (!h.isColor(col)) return col;
    col = h.hex(col);
    return S.tone ? S.tone(col, o) : col;
  };
  h.light = (c, k = 0.2) => h.lighten(h.c(c), k);
  h.dark = (c, k = 0.2) => h.darken(h.c(c), k);

  // ---------------------------------------------------------------- primitives
  function fillPaint(col, o) {
    const S = h.S;
    if (!h.isColor(col)) return col;
    switch (S.fillMode) {
      case 'scribble': return h.pat.scribble(col);
      case 'chalk': return o.bg ? h.rgba(col, 0.18) : h.pat.chalk(h.lighten(col, 0.25));
      case 'clay': return o.bg ? col : clayGrad(col);
      case 'neon': return o.bg ? h.cmix(col, '#07021a', 0.78) : h.cmix(col, '#0b0420', 0.8);
      case 'wash': return h.cmix(S.paper, col, o.bg ? S.wash * 0.6 : S.wash);
      case 'paper': return S.paper;
      case 'tone': {
        const L = h.lum(col);
        if (S.keepRed && h.toHsl(col)[1] > 0.55 && (h.toHsl(col)[0] < 18 || h.toHsl(col)[0] > 340) && L < 0.75) return S.keepRed;
        if (L > 0.82) return S.paper;
        if (S.toneKind === 'lines') return L > 0.62 ? h.pat.lines(1, S.paper, S.ink) : L > 0.42 ? h.pat.lines(2, S.paper, S.ink) : L > 0.2 ? h.pat.lines(3, S.paper, S.ink) : S.ink;
        return L > 0.62 ? h.pat.tone(1, S.paper) : L > 0.4 ? h.pat.tone(2, S.paper) : L > 0.18 ? h.pat.tone(3, S.paper) : '#111';
      }
      default: return col;
    }
  }
  function shadePaint(col) {
    const S = h.S;
    switch (S.shadeMode) {
      case 'hatch': return h.pat.hatch(S.hatchInk || S.ink, { gap: 9, w: 2, op: 0.8 });
      case 'cross': return h.pat.cross(S.hatchInk || S.ink, { gap: 9, w: 1.8 });
      case 'halftone': return h.pat.dots(S.shadeColor(col), { size: 14, r: 4.6 });
      case 'tone': return h.pat.tone(2);
      default: return S.shadeColor(col);
    }
  }
  function lineColor(col, o) {
    const S = h.S;
    if (o.ink) return h.c(o.ink);
    if (!h.isColor(col)) return S.ink;
    switch (S.inkMode) {
      case 'dark': return h.cmix(col, S.ink, 0.72);
      case 'neon': return neon(col);
      case 'light': return S.ink;
      default: return S.ink;
    }
  }
  function neon(col) { const [H, Sa, L] = h.toHsl(col); return Sa < 0.12 ? (L > 0.5 ? '#f4f0ff' : '#c8b8ff') : h.hsl(H, 1, 0.64); }
  h.neon = neon;

  function shadeMarkup(d, col, o) {
    const S = h.S; if (!S.shadeMode || S.shadeMode === 'none') return '';
    const b = h.bbox(d), sz = Math.min(b.width, b.height);
    if (sz < 10 || b.width > h.W * 0.92 || b.height > h.H * 0.62) return '';
    const k = (o.shadeK ?? S.shadeK) * Math.min(sz, 260) * (sz > 260 ? 1 : 1), L = o.light || S.light;
    const cid = h.uid('c'), mid = h.uid('m'), pad = k * 2 + 6;
    const rect = `x="${R2(b.x - pad)}" y="${R2(b.y - pad)}" width="${R2(b.width + pad * 2)}" height="${R2(b.height + pad * 2)}"`;
    h._defs.push(`<clipPath id="${cid}"><path d="${d}"/></clipPath><mask id="${mid}" maskUnits="userSpaceOnUse" ${rect}><rect ${rect} fill="#fff"/><path d="${d}" transform="translate(${R2(L[0] * k)} ${R2(L[1] * k)})" fill="#000"/></mask>`);
    let s = `<g clip-path="url(#${cid})"><rect ${rect} fill="${shadePaint(col)}" mask="url(#${mid})"${S.shadeOpacity ? ` opacity="${S.shadeOpacity}"` : ''}/>`;
    if (S.hl && o.hl !== false) {
      const hid = h.uid('m'), q = S.hl * Math.min(sz, 260);
      h._defs.push(`<mask id="${hid}" maskUnits="userSpaceOnUse" ${rect}><rect ${rect} fill="#fff"/><path d="${d}" transform="translate(${R2(-L[0] * q)} ${R2(-L[1] * q)})" fill="#000"/></mask>`);
      s += `<rect ${rect} fill="${h.lighten(col, 0.42)}" opacity="0.75" mask="url(#${hid})"/>`;
    }
    return s + '</g>';
  }

  h.shape = function (d, fill = 'white', o = {}) { // forme pleine : contour + remplissage + ombrage selon le style
    const S = h.S;
    if (fill === 'none') return h.line(d, o);
    if (o.bg && S.bgMode === 'outline') return o.sky ? '' : `<path d="${d}" fill="none" stroke="${S.ink}" stroke-width="${R2(S.lw * 0.8)}" stroke-linejoin="round" opacity="0.7"/>`;
    const col = h.c(fill, o), paint = fillPaint(col, o);
    let out = '';
    if (!o.bg && o.shadow !== false) {
      if (S.paperShadow) out += `<path d="${d}" fill="#1a1020" opacity="0.26" transform="translate(5 8)"/>`;
      if (S.softShadow) { h.def('f_soft', `<filter id="f_soft" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="7"/></filter>`); out += `<path d="${d}" fill="#2a1a10" opacity="0.28" transform="translate(7 11)" filter="url(#f_soft)"/>`; }
    }
    const shift = S.fillShift && !o.bg ? ` transform="translate(${S.fillShift[0]} ${S.fillShift[1]})"` : '';
    const fop = S.fillOpacity && !o.bg ? ` fill-opacity="${S.fillOpacity}"` : '';
    const fr = o.evenodd ? ' fill-rule="evenodd"' : '';
    const lwU = (o.lw ?? 1) * S.lw; // o.union : sous-chemins qui se chevauchent (feuillage, nuage) -> un seul contour extérieur
    if (o.union && lwU > 0 && o.line !== false) out += `<path d="${d}" fill="none" stroke="${lineColor(col, o)}" stroke-width="${R2(lwU * 2)}" stroke-linejoin="round"/>`;
    out += `<path d="${d}" fill="${paint}"${fr}${shift}${fop}/>`;
    if (S.fillMode === 'watercolor' && !o.bg && h.isColor(col)) out += `<path d="${d}" fill="none" stroke="${h.darken(col, 0.18)}" stroke-width="7" opacity="0.32"${shift}/>`;
    if (o.shade !== false && !o.bg && h.isColor(col)) out += shadeMarkup(d, col, o);
    if (o.shine && !o.bg) { const b = h.bbox(d); out += `<ellipse cx="${R2(b.x + b.width * 0.3)}" cy="${R2(b.y + b.height * 0.27)}" rx="${R2(b.width * 0.1)}" ry="${R2(b.height * 0.065)}" transform="rotate(-35 ${R2(b.x + b.width * 0.3)} ${R2(b.y + b.height * 0.27)})" fill="#fff" opacity="${S.fillMode === 'tone' ? 1 : 0.8}"/>`; }
    const lw = (o.lw ?? 1) * S.lw * (o.bg ? 0.75 : 1);
    if (lw > 0 && o.line !== false && !o.union) {
      const lc = lineColor(col, o);
      out += `<path d="${d}" fill="none" stroke="${lc}" stroke-width="${R2(lw)}" stroke-linejoin="round" stroke-linecap="round"${S.lineOpacity < 1 ? ` opacity="${S.lineOpacity}"` : ''}/>`;
      if (S.sketchy && !o.bg) out += `<path d="${d}" fill="none" stroke="${lc}" stroke-width="${R2(lw * 0.55)}" opacity="0.55" transform="translate(2.5 -1.8) rotate(0.6)"/>`;
    }
    return o.opacity != null ? `<g opacity="${o.opacity}">${out}</g>` : out;
  };

  h.line = function (d, o = {}) { // trait (bouche, sourcils, détails) : o.w = facteur d'épaisseur, o.color
    const S = h.S, w = (o.w ?? 1) * S.lineW; if (w <= 0) return '';
    const c = o.color ? (S.inkMode === 'neon' ? neon(h.c(o.color)) : h.c(o.color)) : S.ink;
    let s = `<path d="${d}" fill="none" stroke="${c}" stroke-width="${R2(w)}" stroke-linecap="${o.cap || 'round'}" stroke-linejoin="round"${o.opacity != null ? ` opacity="${o.opacity}"` : S.lineOpacity < 1 ? ` opacity="${S.lineOpacity}"` : ''}${o.dash ? ` stroke-dasharray="${o.dash}"` : ''}/>`;
    if (S.sketchy && !o.noSketch) s += `<path d="${d}" fill="none" stroke="${c}" stroke-width="${R2(w * 0.5)}" opacity="0.5" transform="translate(2 -1.5)" stroke-linecap="round"/>`;
    return s;
  };

  h.tube = function (d, fill, width, o = {}) { // membre / tuyau : trait épais contouré (bras, jambes, queues, cheveux)
    const S = h.S, col = h.c(fill, o), lw = (o.lw ?? 1) * S.lw;
    let paint = fillPaint(col, o); let out = '';
    if (S.fillMode === 'clay') paint = col;
    if (S.paperShadow && o.shadow !== false) out += `<path d="${d}" fill="none" stroke="#1a1020" stroke-width="${R2(width + lw * 2)}" stroke-linecap="round" opacity="0.26" transform="translate(5 8)"/>`;
    if (lw > 0) out += `<path d="${d}" fill="none" stroke="${lineColor(col, o)}" stroke-width="${R2(width + lw * 2)}" stroke-linecap="${o.cap || 'round'}" stroke-linejoin="round"/>`;
    out += `<path d="${d}" fill="none" stroke="${paint}" stroke-width="${R2(width)}" stroke-linecap="${o.cap || 'round'}" stroke-linejoin="round"${S.fillOpacity ? ` stroke-opacity="${S.fillOpacity}"` : ''}/>`;
    if (S.fillMode === 'clay') out += `<path d="${d}" fill="none" stroke="${h.lighten(col, 0.35)}" stroke-width="${R2(width * 0.28)}" stroke-linecap="round" opacity="0.55" transform="translate(${R2(-width * 0.18)} ${R2(-width * 0.2)})"/>`;
    return out;
  };

  h.paint = (col, o = {}) => fillPaint(h.c(col, o), o); // peinture de remplissage du style pour une couleur
  h.flat = function (d, fill, o = {}) { // aplat sans contour ni ombre (joues, reflets, ombres portées)
    const col = h.c(fill, o); const p = o.raw ? col : fillPaint(col, o);
    return `<path d="${d}" fill="${p}"${o.opacity != null ? ` opacity="${o.opacity}"` : ''}${o.attrs ? ' ' + o.attrs : ''}/>`;
  };
  h.dot = (x, y, r, fill = 'white', o = {}) => h.shape(h.P.circle(x, y, r), fill, o);
  h.ellipse = (x, y, rx, ry, fill = 'white', o = {}) => h.shape(h.P.ell(x, y, rx, ry), fill, o);
  h.box = (x, y, w, hh, r, fill = 'white', o = {}) => h.shape(h.P.rect(x, y, w, hh, r), fill, o);
  h.shadow = function (x, y, w = 160, o = {}) { // ombre portée au sol (ellipse)
    const S = h.S; if (S.fillMode === 'neon' || S.bgMode === 'outline') return `<ellipse cx="${R2(x)}" cy="${R2(y)}" rx="${R2(w / 2)}" ry="${R2(w * 0.1)}" fill="none" stroke="${S.ink}" stroke-width="2" opacity="0.4"/>`;
    const c = S.fillMode === 'tone' ? h.pat.tone(2) : S.shadowColor || 'rgba(20,10,40,0.2)';
    return `<ellipse cx="${R2(x)}" cy="${R2(y)}" rx="${R2(w / 2)}" ry="${R2(w * 0.11)}" fill="${c}" opacity="${o.o ?? 1}"/>`;
  };
  h.sticker = function (m, o = {}) { // contour blanc épais + ombre (look autocollant)
    const w = o.w ?? 12; const id = `f_stk${w}`;
    h.def(id, `<filter id="${id}" x="-15%" y="-15%" width="130%" height="130%"><feMorphology in="SourceAlpha" operator="dilate" radius="${w}" result="d"/><feFlood flood-color="#ffffff"/><feComposite in2="d" operator="in" result="wb"/><feGaussianBlur in="d" stdDeviation="6" result="bl"/><feOffset in="bl" dx="6" dy="10" result="so"/><feFlood flood-color="#000" flood-opacity="0.28"/><feComposite in2="so" operator="in" result="sh"/><feMerge><feMergeNode in="sh"/><feMergeNode in="wb"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`);
    return `<g filter="url(#${id})">${m}</g>`;
  };

  // ---------------------------------------------------------------- textures statiques (créées une fois)
  h.initTextures = function () {
    if (document.getElementById('__static')) return;
    const mk = (w, hh, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = hh; const x = c.getContext('2d'); fn(x, w, hh); return c.toDataURL('image/png'); };
    const rnd = h.rand(11);
    const paper = mk(512, 512, (x, w, hh) => {
      const im = x.createImageData(w, hh); for (let i = 0; i < w * hh; i++) { const v = 238 + rnd() * 17; im.data[i * 4] = v; im.data[i * 4 + 1] = v - 2; im.data[i * 4 + 2] = v - 7; im.data[i * 4 + 3] = 255; } x.putImageData(im, 0, 0);
      x.filter = 'blur(0.7px)'; x.drawImage(x.canvas, 0, 0); x.filter = 'none';
      for (let i = 0; i < 260; i++) { x.strokeStyle = `rgba(120,100,80,${0.04 + rnd() * 0.06})`; x.lineWidth = 0.6 + rnd(); x.beginPath(); const px = rnd() * w, py = rnd() * hh; x.moveTo(px, py); x.quadraticCurveTo(px + rnd() * 30 - 15, py + rnd() * 30 - 15, px + rnd() * 40 - 20, py + rnd() * 40 - 20); x.stroke(); }
      for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(150,130,100,${0.025 + rnd() * 0.03})`; x.beginPath(); x.arc(rnd() * w, rnd() * hh, 10 + rnd() * 50, 0, 7); x.fill(); }
    });
    const grains = [0, 1, 2, 3].map(() => mk(256, 256, (x, w, hh) => { const im = x.createImageData(w, hh); for (let i = 0; i < w * hh; i++) { const v = 128 + (rnd() + rnd() + rnd() - 1.5) * 150; im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255; } x.putImageData(im, 0, 0); }));
    const board = mk(512, 512, (x, w, hh) => { x.fillStyle = '#2f3d36'; x.fillRect(0, 0, w, hh); for (let i = 0; i < 90; i++) { x.fillStyle = `rgba(230,240,230,${0.012 + rnd() * 0.025})`; x.beginPath(); x.ellipse(rnd() * w, rnd() * hh, 20 + rnd() * 90, 8 + rnd() * 30, rnd() * 3, 0, 7); x.fill(); } const im = x.getImageData(0, 0, w, hh); for (let i = 0; i < w * hh; i++) { const n = (rnd() - 0.5) * 10; im.data[i * 4] += n; im.data[i * 4 + 1] += n; im.data[i * 4 + 2] += n; } x.putImageData(im, 0, 0); });
    let defs = `<pattern id="tx_paper" patternUnits="userSpaceOnUse" width="512" height="512"><image href="${paper}" width="512" height="512"/></pattern><pattern id="tx_board" patternUnits="userSpaceOnUse" width="512" height="512"><image href="${board}" width="512" height="512"/></pattern>`;
    grains.forEach((g, i) => { defs += `<pattern id="tx_grain${i}" patternUnits="userSpaceOnUse" width="256" height="256"><image href="${g}" width="256" height="256"/></pattern>`; });
    const div = document.createElement('div');
    div.innerHTML = `<svg id="__static" width="0" height="0" style="position:absolute;left:-10px;top:-10px"><defs>${defs}</defs><path id="__measure" d="M0,0"/></svg>`;
    document.body.appendChild(div.firstChild);
  };

  // ---------------------------------------------------------------- sous-couches et sur-couches
  const UNDER = {
    plain: (S) => `<rect x="-60" y="-60" width="${h.W + 120}" height="${h.H + 120}" fill="${S.paper}"/>`,
    paper: (S) => `<rect x="-60" y="-60" width="${h.W + 120}" height="${h.H + 120}" fill="${S.paper}"/>`,
    notebook: (S) => { let s = `<rect x="-60" y="-60" width="${h.W + 120}" height="${h.H + 120}" fill="${S.paper}"/>`; for (let y = 210; y < h.H; y += 64) s += `<line x1="-60" y1="${y}" x2="${h.W + 60}" y2="${y}" stroke="#9cc3ec" stroke-width="2.5"/>`; return s + `<line x1="128" y1="-60" x2="128" y2="${h.H + 60}" stroke="#ef8a8a" stroke-width="3"/>`; },
    board: () => `<rect x="-60" y="-60" width="${h.W + 120}" height="${h.H + 120}" fill="url(#tx_board)"/>`,
    blueprint: (S) => { let s = `<rect x="-60" y="-60" width="${h.W + 120}" height="${h.H + 120}" fill="${S.paper}"/>`; for (let x = 0; x <= h.W; x += 36) s += `<line x1="${x}" y1="0" x2="${x}" y2="${h.H}" stroke="#ffffff" stroke-width="${x % 180 ? 0.8 : 2}" opacity="${x % 180 ? 0.18 : 0.3}"/>`; for (let y = 0; y <= h.H; y += 36) s += `<line x1="0" y1="${y}" x2="${h.W}" y2="${y}" stroke="#ffffff" stroke-width="${y % 180 ? 0.8 : 2}" opacity="${y % 180 ? 0.18 : 0.3}"/>`; return s; },
    dark: (S) => `<rect x="-60" y="-60" width="${h.W + 120}" height="${h.H + 120}" fill="${h.grad('#0a0322', '#2a0838', { raw: true })}"/>`,
  };
  const OVER = {
    paper: (a) => `<rect width="${h.W}" height="${h.H}" fill="url(#tx_paper)" style="mix-blend-mode:multiply" opacity="${a}"/>`,
    grain: (a) => { const i = h.frame % 4; return `<rect x="-256" y="-256" width="${h.W + 512}" height="${h.H + 512}" fill="url(#tx_grain${i})" transform="translate(${Math.floor(h.hash(h.frame) * 256)} ${Math.floor(h.hash(h.frame + 7) * 256)})" style="mix-blend-mode:overlay" opacity="${a}"/>`; },
    vignette: (a) => { h.def('g_vig', `<radialGradient id="g_vig" cx="0.5" cy="0.5" r="0.75"><stop offset="0.55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="1"/></radialGradient>`); return `<rect width="${h.W}" height="${h.H}" fill="url(#g_vig)" opacity="${a}"/>`; },
    flicker: (a) => `<rect width="${h.W}" height="${h.H}" fill="${h.hash(h.frame * 3.1) > 0.5 ? '#fff' : '#000'}" opacity="${R2(h.hash(h.frame) * a)}"/>`,
    scratches: (a) => { let s = ''; const r = h.rand(h.frame + 1); const n = Math.floor(r() * 3); for (let i = 0; i < n; i++) { const x = r() * h.W, y0 = r() * h.H * 0.5; s += `<line x1="${R2(x)}" y1="${R2(y0)}" x2="${R2(x + r() * 6 - 3)}" y2="${R2(y0 + 300 + r() * 900)}" stroke="${r() > 0.5 ? '#fff' : '#000'}" stroke-width="${R2(1 + r() * 2)}" opacity="${R2(a * (0.4 + r() * 0.6))}"/>`; } for (let i = 0; i < 6; i++) s += `<circle cx="${R2(r() * h.W)}" cy="${R2(r() * h.H)}" r="${R2(1 + r() * 3)}" fill="${r() > 0.5 ? '#fff' : '#111'}" opacity="${R2(a * 0.6)}"/>`; return s; },
    scanlines: (a) => { h.def('p_scan', `<pattern id="p_scan" patternUnits="userSpaceOnUse" width="6" height="6"><rect width="6" height="3" fill="#000"/></pattern>`); return `<rect width="${h.W}" height="${h.H}" fill="url(#p_scan)" opacity="${a}"/>`; },
    tint: (a, c) => `<rect width="${h.W}" height="${h.H}" fill="${c}" style="mix-blend-mode:multiply" opacity="${a}"/>`,
  };
  h.OVER = OVER; h.UNDER = UNDER;

  function postFilter(S) { // filtre appliqué au contenu (tremblé du trait, craie, lueur néon)
    const parts = []; let last = 'SourceGraphic', n = 0;
    const seedBase = S.boil ? Math.floor(h.Traw * S.boil) : 0;
    if (S.wobble) { const sd = (seedBase % 97) + 1; parts.push(`<feTurbulence type="fractalNoise" baseFrequency="${S.wobble.freq}" numOctaves="2" seed="${sd}" result="wn"/><feDisplacementMap in="${last}" in2="wn" scale="${S.wobble.scale}" xChannelSelector="R" yChannelSelector="G" result="r${++n}"/>`); last = 'r' + n; }
    if (S.rough) { parts.push(`<feTurbulence type="fractalNoise" baseFrequency="0.75" numOctaves="2" seed="5" result="rn"/><feColorMatrix in="rn" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 ${-6 * S.rough} ${1 + 2.6 * S.rough}" result="ra"/><feComposite in="${last}" in2="ra" operator="in" result="r${++n}"/>`); last = 'r' + n; }
    if (S.glow) { parts.push(`<feGaussianBlur in="${last}" stdDeviation="${8 * S.glow + 2}" result="gb"/><feComponentTransfer in="gb" result="gb2"><feFuncA type="linear" slope="${1 + S.glow}"/></feComponentTransfer><feMerge result="r${++n}"><feMergeNode in="gb2"/><feMergeNode in="${last}"/></feMerge>`); last = 'r' + n; }
    if (!parts.length) return '';
    return `<filter id="post" x="-4%" y="-4%" width="108%" height="108%" color-interpolation-filters="sRGB">${parts.join('')}</filter>`;
  }

  // ---------------------------------------------------------------- tons (transformations de palette)
  const T = (h.TONES = {
    pastel: (c) => h.cmix(c, '#ffffff', 0.26),
    boost: (c) => h.saturate(c, 0.15),
    gray: (c) => { const v = Math.round(h.lum(c) * 255); return h.hex([v, v, v]); },
    sepia: (c) => { const L = h.lum(c), q = Math.round(L * 5) / 5; return h.cmix('#241a12', '#f5e8cc', 0.06 + q * 0.94); },
    muted: (c) => { const [H, S, L] = h.toHsl(c); return h.cmix(h.hsl(H, S * 0.72, L), '#e9dcc2', 0.12); },
  });
  const PAL_PIXEL = ['#1a1c2c', '#5d275d', '#b13e53', '#ef7d57', '#ffcd75', '#a7f070', '#38b764', '#257179', '#29366f', '#3b5dc9', '#41a6f6', '#73eff7', '#f4f4f4', '#94b0c2', '#566c86', '#333c57', '#8b5a3c', '#d6a274', '#f2c7a5', '#ff9ec7', '#b55088', '#e4a672', '#6b3e2e', '#c0cbdc'];
  const PAL_PAINT = ['#000000', '#7f7f7f', '#880015', '#ed1c24', '#ff7f27', '#fff200', '#22b14c', '#00a2e8', '#3f48cc', '#a349a4', '#ffffff', '#c3c3c3', '#b97a57', '#ffaec9', '#ffc90e', '#efe4b0', '#b5e61d', '#99d9ea', '#7092be', '#c8bfe7'];

  // ---------------------------------------------------------------- définition des styles
  const BASE = {
    label: '', desc: '', palette: {}, tone: null,
    ink: '#1e1b2e', inkMode: 'fixed', lw: 6, lineW: 5, lineOpacity: 1,
    fillMode: 'flat', wash: 0.14, paper: '#ffffff', fillOpacity: null, fillShift: null,
    shadeMode: 'cel', shadeK: 0.2, shadeOpacity: null, shadeColor: (c) => { const [r, g, b] = h.rgb(c); return h.hex([r * 0.85, g * 0.79, b * 0.88]); }, hl: 0, light: [-0.6, -0.8],
    paperShadow: false, softShadow: false, sketchy: false, crisp: false, bgMode: 'normal',
    step: 0, boil: 8, jitter: 0, pixel: 0, wobble: null, rough: 0, glow: 0,
    under: 'plain', over: [],
    char: { eyes: 'cartoon', body: 'normal', nose: 'arc', blush: false, glove: false },
    fonts: { title: 'Luckiest Guy', text: 'Fredoka', sfx: 'Bangers' },
    text: { fill: '#ffffff', stroke: '#1e1b2e', hl: '#ffd23f' },
    sky: null,
  };
  const ST = (h.STYLES = {
    cartoon: { label: 'Cartoon TV', desc: 'Contours noirs épais, couleurs vives, ombrage cel. Le style par défaut.' },
    flat: { label: 'Flat vectoriel', desc: 'Sans contour, aplats doux, ombres franches, grain léger (explainer, motion design).', lw: 0, lineW: 5, ink: '#2d2a3e', shadeK: 0.16, shadeColor: (c) => h.cmix(c, '#2a2350', 0.14), over: [['grain', 0.07]], char: { eyes: 'dot', body: 'normal', nose: 'none', blush: true }, fonts: { title: 'Fredoka', text: 'Fredoka', sfx: 'Luckiest Guy' }, palette: { red: '#ff6b6b', orange: '#ff9f43', yellow: '#feca57', green: '#1dd1a1', teal: '#10ac84', blue: '#2e86de', cyan: '#48dbfb', purple: '#5f27cd', pink: '#ff9ff3', navy: '#222f5b', sky: '#9ad8ff' } },
    kawaii: { label: 'Kawaii / chibi', desc: 'Pastel, gros yeux brillants, joues roses, proportions chibi.', lw: 5, lineW: 4.5, ink: '#5a3d4a', tone: T.pastel, shadeK: 0.16, shadeColor: (c) => h.cmix(c, '#c86f98', 0.2), hl: 0.05, char: { eyes: 'kawaii', body: 'chibi', nose: 'none', blush: true }, fonts: { title: 'Fredoka', text: 'Fredoka', sfx: 'Luckiest Guy' }, text: { fill: '#ffffff', stroke: '#5a3d4a', hl: '#ff7eb6' } },
    anime: { label: 'Anime couleur', desc: 'Traits fins colorés, ombres froides en aplat, grands yeux détaillés, léger bloom.', lw: 4, lineW: 3.6, inkMode: 'dark', ink: '#22142e', shadeK: 0.27, shadeColor: (c) => h.cmix(h.darken(c, 0.1), '#4b3a8c', 0.3), hl: 0.05, glow: 0.25, tone: T.boost, char: { eyes: 'anime', body: 'tall', nose: 'tiny', blush: true }, fonts: { title: 'Bangers', text: 'Fredoka', sfx: 'Bangers' } },
    manga: { label: 'Manga N&B', desc: 'Encre noire, trames de points, papier blanc, lignes de vitesse.', lw: 5, lineW: 4, ink: '#111111', tone: T.gray, fillMode: 'tone', shadeMode: 'tone', shadeK: 0.24, paper: '#ffffff', over: [['paper', 0.18]], char: { eyes: 'anime', body: 'normal', nose: 'tiny', blush: false }, fonts: { title: 'Bangers', text: 'Comic Neue', sfx: 'Bangers' }, text: { fill: '#ffffff', stroke: '#111', hl: '#ffffff' } },
    'ligne-claire': { label: 'Ligne claire (BD franco-belge)', desc: 'Trait noir fin et régulier, aplats sans ombre, couleurs franches.', lw: 3.6, lineW: 3.4, ink: '#141414', shadeMode: 'none', tone: (c) => h.saturate(c, -0.05), char: { eyes: 'dot', body: 'normal', nose: 'arc', blush: false }, fonts: { title: 'Comic Neue', text: 'Comic Neue', sfx: 'Bangers' } },
    comics: { label: 'Comics pop art', desc: 'Contours épais, trames Ben-Day, couleurs primaires, onomatopées.', lw: 7.5, lineW: 5.5, ink: '#111111', tone: T.boost, shadeMode: 'halftone', shadeK: 0.3, paper: '#fff8e7', over: [['paper', 0.25]], fonts: { title: 'Bangers', text: 'Comic Neue', sfx: 'Bangers' }, text: { fill: '#ffe14d', stroke: '#111', hl: '#ff3b3b' } },
    rubberhose: { label: 'Rubber hose 1930', desc: 'Dessin animé vintage noir et blanc sépia, bras en tuyau, yeux en part de tarte, grain de film.', lw: 6, lineW: 5, ink: '#121010', tone: T.sepia, shadeMode: 'none', step: 15, boil: 15, jitter: 2.2, over: [['grain', 0.28], ['vignette', 0.6], ['scratches', 0.6], ['flicker', 0.07]], char: { eyes: 'pie', body: 'normal', nose: 'button', blush: false, glove: true, thin: true }, fonts: { title: 'Luckiest Guy', text: 'Comic Neue', sfx: 'Luckiest Guy' }, text: { fill: '#f5e8cc', stroke: '#121010', hl: '#f5e8cc' } },
    crayon: { label: 'Crayon / feutre enfant', desc: 'Remplissage gribouillé, trait qui tremble, papier : dessin d’enfant.', lw: 5, lineW: 5, inkMode: 'dark', ink: '#2b2233', fillMode: 'scribble', shadeMode: 'none', paper: '#fffdf8', wobble: { scale: 7, freq: 0.022 }, boil: 6, step: 10, over: [['paper', 0.45]], char: { eyes: 'dot', body: 'chibi', nose: 'none', blush: true }, fonts: { title: 'Patrick Hand', text: 'Patrick Hand', sfx: 'Patrick Hand' }, text: { fill: '#ffffff', stroke: '#2b2233', hl: '#ff7eb6' } },
    aquarelle: { label: 'Aquarelle', desc: 'Lavis transparents débordant du trait, bords pigmentés, papier grain.', lw: 2.6, lineW: 2.8, ink: '#5b4b45', lineOpacity: 0.75, fillMode: 'watercolor', fillOpacity: 0.82, fillShift: [5, 4], shadeK: 0.22, shadeOpacity: 0.45, shadeColor: (c) => h.cmix(h.darken(c, 0.2), '#5a5aa0', 0.25), paper: '#fbf8f1', wobble: { scale: 6, freq: 0.012 }, boil: 0, over: [['paper', 0.6]], tone: (c) => h.cmix(c, '#ffffff', 0.08), char: { eyes: 'dot', body: 'normal', nose: 'arc', blush: true }, fonts: { title: 'Patrick Hand', text: 'Patrick Hand', sfx: 'Patrick Hand' }, text: { fill: '#ffffff', stroke: '#5b4b45', hl: '#e86a5a' } },
    croquis: { label: 'Croquis crayon', desc: 'Graphite sur papier, traits doublés, hachures d’ombre, lavis très léger.', lw: 3, lineW: 3, ink: '#3c3c40', sketchy: true, fillMode: 'wash', wash: 0.14, paper: '#f7f5ef', shadeMode: 'hatch', shadeK: 0.3, wobble: { scale: 3, freq: 0.03 }, boil: 6, over: [['paper', 0.55]], char: { eyes: 'cartoon', body: 'normal', nose: 'arc', blush: false }, fonts: { title: 'Patrick Hand', text: 'Patrick Hand', sfx: 'Patrick Hand' }, text: { fill: '#f7f5ef', stroke: '#3c3c40', hl: '#3c3c40' } },
    trait: { label: 'Line art minimal', desc: 'Trait noir sur blanc, aucun remplissage : élégant, façon coloriage.', lw: 3.4, lineW: 3.2, ink: '#111111', fillMode: 'wash', wash: 0, paper: '#ffffff', shadeMode: 'none', char: { eyes: 'dot', body: 'normal', nose: 'arc', blush: false }, fonts: { title: 'Fredoka', text: 'Fredoka', sfx: 'Fredoka' }, text: { fill: '#ffffff', stroke: '#111', hl: '#111' } },
    doodle: { label: 'Doodle stylo bille', desc: 'Stylo bleu sur cahier ligné, traits doublés, hachures : griffonnage de marge.', lw: 3.4, lineW: 3.2, ink: '#1f3fbf', sketchy: true, fillMode: 'wash', wash: 0, paper: '#fdfcf6', shadeMode: 'hatch', shadeK: 0.3, under: 'notebook', wobble: { scale: 3.5, freq: 0.03 }, boil: 8, over: [['paper', 0.3]], char: { eyes: 'dot', body: 'chibi', nose: 'none', blush: false }, fonts: { title: 'Patrick Hand', text: 'Patrick Hand', sfx: 'Patrick Hand' }, text: { fill: '#fdfcf6', stroke: '#1f3fbf', hl: '#1f3fbf' } },
    craie: { label: 'Craie sur tableau', desc: 'Tableau noir-vert, craies pastel granuleuses, décor en simple trait.', lw: 5, lineW: 4.5, ink: '#f2efe6', fillMode: 'chalk', shadeMode: 'none', under: 'board', bgMode: 'outline', rough: 0.35, wobble: { scale: 3, freq: 0.04 }, boil: 8, tone: (c) => h.cmix(c, '#ffffff', 0.25), char: { eyes: 'cartoon', body: 'normal', nose: 'arc', blush: false }, fonts: { title: 'Patrick Hand', text: 'Patrick Hand', sfx: 'Patrick Hand' }, text: { fill: '#f2efe6', stroke: '#2f3d36', hl: '#ffe680' } },
    pixel: { label: 'Pixel art 16 bits', desc: 'Basse résolution, palette limitée, pixels nets, animation saccadée de jeu rétro.', pixel: 6, crisp: true, lw: 7, lineW: 7, ink: '#1a1c2c', tone: (c) => h.nearest(c, PAL_PIXEL), shadeK: 0.24, shadeColor: (c) => h.nearest(h.darken(c, 0.3), PAL_PIXEL), step: 10, char: { eyes: 'kawaii', body: 'chibi', nose: 'none', blush: false }, fonts: { title: 'Press Start 2P', text: 'Press Start 2P', sfx: 'Press Start 2P' }, text: { fill: '#f4f4f4', stroke: '#1a1c2c', hl: '#ffcd75' } },
    neon: { label: 'Néon synthwave', desc: 'Fond nuit, tubes lumineux, halo, magenta et cyan.', lw: 5, lineW: 4.5, ink: '#7ff6ff', inkMode: 'neon', fillMode: 'neon', shadeMode: 'none', glow: 0.7, under: 'dark', tone: T.boost, sky: 'synth', char: { eyes: 'cartoon', body: 'normal', nose: 'none', blush: false }, fonts: { title: 'Tilt Neon', text: 'Tilt Neon', sfx: 'Tilt Neon' }, text: { fill: '#ffffff', stroke: '#ff2bd6', hl: '#7ff6ff' } },
    papier: { label: 'Papier découpé', desc: 'Formes en papier superposées avec ombres, bords irréguliers, animation image par image.', lw: 0, lineW: 4.5, ink: '#2a2230', paperShadow: true, shadeMode: 'none', tone: T.muted, wobble: { scale: 3, freq: 0.06 }, boil: 0, step: 10, jitter: 1.4, paper: '#efe6d6', over: [['paper', 0.5]], char: { eyes: 'dot', body: 'chibi', nose: 'none', blush: true }, fonts: { title: 'Luckiest Guy', text: 'Fredoka', sfx: 'Luckiest Guy' } },
    pate: { label: 'Pâte à modeler', desc: 'Volumes en dégradé, ombres douces, aucun contour, saccade de stop-motion.', lw: 0, lineW: 6, ink: '#2a1d18', fillMode: 'clay', shadeMode: 'none', softShadow: true, step: 12, jitter: 1.2, over: [['grain', 0.05], ['vignette', 0.3]], tone: (c) => h.saturate(c, 0.05), char: { eyes: 'bead', body: 'chibi', nose: 'ball', blush: false }, fonts: { title: 'Fredoka', text: 'Fredoka', sfx: 'Luckiest Guy' } },
    silhouette: { label: 'Silhouette / ombres chinoises', desc: 'Formes noires sur ciel de coucher de soleil, décors en couches de profondeur.', lw: 0, lineW: 0, ink: '#120a1c', shadeMode: 'none', sky: 'sunset', tone: (c, o) => (o && (o.text || o.ui) ? c : o && o.bg ? h.cmix('#120a1c', '#9a4a6a', (1 - h.clamp(o.depth ?? 0.4)) * 0.85) : '#120a1c'), char: { eyes: 'cartoon', body: 'normal', nose: 'none', blush: false }, fonts: { title: 'Luckiest Guy', text: 'Fredoka', sfx: 'Luckiest Guy' } },
    blueprint: { label: 'Plan technique', desc: 'Traits blancs sur bleu quadrillé, façon schéma d’ingénieur.', lw: 3, lineW: 3, ink: '#eef6ff', fillMode: 'paper', paper: '#1d5aa6', shadeMode: 'none', under: 'blueprint', bgMode: 'outline', char: { eyes: 'dot', body: 'normal', nose: 'arc', blush: false }, fonts: { title: 'Patrick Hand', text: 'Patrick Hand', sfx: 'Patrick Hand' }, text: { fill: '#eef6ff', stroke: '#1d5aa6', hl: '#ffe680' } },
    gravure: { label: 'Gravure / linogravure', desc: 'Encre noire sur papier crème, ombres en hachures croisées, rouge d’imprimerie.', lw: 6, lineW: 5, ink: '#1a1410', fillMode: 'tone', toneKind: 'lines', keepRed: '#b3261e', tone: (c) => c, paper: '#efe4cc', shadeMode: 'cross', shadeK: 0.26, hatchInk: '#1a1410', wobble: { scale: 2.5, freq: 0.05 }, boil: 0, over: [['paper', 0.45]], char: { eyes: 'dot', body: 'normal', nose: 'arc', blush: false }, fonts: { title: 'Luckiest Guy', text: 'Comic Neue', sfx: 'Bangers' }, text: { fill: '#efe4cc', stroke: '#1a1410', hl: '#b3261e' } },
    meme: { label: 'Meme MS Paint', desc: 'Dessin volontairement moche : pixels crénelés, couleurs de Paint, trait à la souris.', crisp: true, lw: 4, lineW: 4, ink: '#000000', tone: (c) => h.nearest(c, PAL_PAINT), shadeMode: 'none', wobble: { scale: 10, freq: 0.01 }, boil: 3, char: { eyes: 'googly', body: 'normal', nose: 'none', blush: false }, fonts: { title: 'Comic Neue', text: 'Comic Neue', sfx: 'Comic Neue' }, text: { fill: '#ffffff', stroke: '#000', hl: '#fff200' } },
    sticker: { label: 'Sticker', desc: 'Cartoon détouré d’un épais liseré blanc avec ombre, comme un autocollant.', sticker: true, lw: 6, hl: 0.04, fonts: { title: 'Luckiest Guy', text: 'Fredoka', sfx: 'Bangers' } },
    estampe: { label: 'Estampe japonaise', desc: 'Trait d’encre, aplats indigo/vermillon/ocre, ciel en dégradé, papier washi.', lw: 4, lineW: 3.6, ink: '#2b2420', tone: T.muted, shadeMode: 'none', paper: '#efe3c8', wobble: { scale: 1.8, freq: 0.05 }, boil: 0, over: [['paper', 0.6]], palette: { blue: '#2e4a7d', navy: '#1f2f55', red: '#d0452b', orange: '#d9783a', yellow: '#d9a441', green: '#6f8f5e', sky: '#9fb8c8', pink: '#e3a29a', purple: '#6c5a8a', water: '#3d6a8f', grass: '#7d9a5e' }, sky: 'bokashi', char: { eyes: 'dot', body: 'normal', nose: 'arc', blush: false }, fonts: { title: 'Luckiest Guy', text: 'Fredoka', sfx: 'Bangers' } },
  });
  h.STYLE_IDS = Object.keys(ST);

  const cache = new Map();
  function resolve(s) {
    if (typeof s === 'string') { if (!ST[s]) { console.warn('Style inconnu : ' + s + ' (styles : ' + h.STYLE_IDS.join(', ') + ')'); s = 'cartoon'; } const d = Object.assign({}, ST[s]); d.id = s; return d; }
    const b = s.base ? resolve(s.base) : { id: 'custom' }; const o = Object.assign({}, b, s); o.char = Object.assign({}, b.char || {}, s.char || {}); o.fonts = Object.assign({}, b.fonts || {}, s.fonts || {}); o.text = Object.assign({}, b.text || {}, s.text || {}); o.palette = Object.assign({}, b.palette || {}, s.palette || {}); return o;
  }
  h.setStyle = function (s) {
    const key = typeof s === 'string' ? s : JSON.stringify(s, (k, v) => (typeof v === 'function' ? String(v) : v));
    let S = cache.get(key);
    if (!S) {
      const r = resolve(s);
      S = Object.assign({}, BASE, r);
      S.char = Object.assign({}, BASE.char, r.char || {}); S.fonts = Object.assign({}, BASE.fonts, r.fonts || {}); S.text = Object.assign({}, BASE.text, r.text || {}); S.palette = Object.assign({}, r.palette || {});
      S.postFilter = () => postFilter(S);
      S.underlay = S.under ? () => UNDER[S.under](S) : null;
      S.overlay = S.over && S.over.length ? () => S.over.map(([k, a, c]) => OVER[k](a, c)).join('') : null;
      cache.set(key, S);
    }
    h.S = S; return S;
  };
  h.setStyle('cartoon');
})();

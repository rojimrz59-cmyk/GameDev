/* text.js : textes (titres animés, sous-titres TikTok, karaoké, bulles, onomatopées, compteurs, étiquettes).
   *mot* = mot surligné (couleur d'accent du style). Les sous-titres vont sur le calque d'interface (net, hors caméra). */
(function () {
  const h = window.h, R2 = h.n, P = h.P;
  const rad = (d) => (d * Math.PI) / 180;

  // ---------------------------------------------------------------- mise en page mot à mot
  const PUNCT = /^[?!:;»%…]+$/;
  h.splitWords = (str) => { const out = []; for (const w of String(str).split(/\s+/).filter(Boolean)) { if (PUNCT.test(w.replace(/\*/g, '')) && out.length) out[out.length - 1] += '\u00a0' + w; else out.push(w); } return out; };
  // largeur relative des polices : les tailles sont pensées pour Luckiest Guy ; une police large (pixel) est réduite
  const FONT_K = { 'Press Start 2P': 0.6, Bangers: 1.06, 'Patrick Hand': 1.08 };
  h.fontK = (f) => FONT_K[String(f).replace(/['"]/g, '')] || 1;
  function tokens(str) { // découpe en mots, repère *surlignage* (peut couvrir plusieurs mots)
    const out = []; let on = false, pre = '';
    for (const para of String(str).split('\n')) {
      const ws = para.split(/\s+/).filter(Boolean);
      ws.forEach((w, i) => {
        let hl = on, txt = w;
        if (txt.startsWith('*')) { hl = true; on = true; txt = txt.slice(1); }
        if (txt.endsWith('*')) { txt = txt.slice(0, -1); on = false; }
        else if (txt.includes('*')) { txt = txt.replace(/\*/g, ''); on = false; }
        if (txt && PUNCT.test(txt) && out.length && !out[out.length - 1].br) { out[out.length - 1].text += '\u00a0' + txt; return; } // « ? » collé au mot (typo française)
        if (txt && pre) { txt = pre + '\u00a0' + txt; pre = ''; }
        if (txt === '«' || txt === '¿' || txt === '¡') { pre = txt; return; }
        if (txt) out.push({ text: txt, hl, br: false });
      });
      if (out.length) out[out.length - 1].br = true;
    }
    if (out.length) out[out.length - 1].br = false;
    return out;
  }
  h.layoutText = function (str, o = {}) { // -> {lines:[{words:[{text,hl,x,w,i}],w,y}], w, h, size}
    const size = o.size || 80, font = o.font || h.S.fonts.title, weight = o.weight ?? 400, maxW = o.maxW || h.W * 0.84, lh = (o.lh || 1.12) * size;
    const toks = tokens(o.upper ? String(str).toUpperCase() : str), sp = Math.max(h.textWidth(' ', size, font, weight), size * (o.space ?? 0.27)) + (o.sw || 0) * 0.75; // le contour mange l'espace
    const ws = toks.map((tk) => h.textWidth(tk.text, size, font, weight));
    const lay = (mw) => {
      const out = []; let cur = { words: [], w: 0 };
      toks.forEach((tk, i) => {
        const w = ws[i], nw = cur.words.length ? cur.w + sp + w : w;
        if (cur.words.length && nw > mw) { out.push(cur); cur = { words: [], w: 0 }; }
        cur.words.push(Object.assign({ w, i }, tk)); cur.w = cur.words.length > 1 ? cur.w + sp + w : w;
        if (tk.br) { out.push(cur); cur = { words: [], w: 0 }; }
      });
      if (cur.words.length) out.push(cur);
      return out;
    };
    let lines = lay(maxW);
    if (lines.length > 1 && o.balance !== false) { // lignes équilibrées : plus petite largeur qui garde le même nombre de lignes (pas de mot orphelin)
      const n = lines.length; let hi = Math.max(...lines.map((l) => l.w)), lo = Math.max(hi * 0.4, ...ws);
      if (lay(lo).length <= n) hi = lo; else for (let k = 0; k < 10; k++) { const mid = (lo + hi) / 2; if (lay(mid).length > n) lo = mid; else hi = mid; }
      lines = lay(hi + 0.5);
    }
    const align = o.align || 'middle';
    lines.forEach((L, li) => { let x = align === 'start' ? 0 : align === 'end' ? -L.w : -L.w / 2; L.y = li * lh; for (const wd of L.words) { wd.x = x; x += wd.w + sp; } });
    const W = Math.max(0, ...lines.map((l) => l.w));
    return { lines, w: W, h: lines.length * lh, lh, size, font, weight, n: toks.length };
  };

  function fitLayout(str, o, st) { // réduit la taille tant que le texte dépasse o.fit lignes (min 55 %)
    let L = h.layoutText(str, Object.assign({}, o, st));
    if (o.fit) { const s0 = st.size; while (L.lines.length > o.fit && st.size > s0 * 0.55) { st.size *= 0.92; st.sw *= 0.92; L = h.layoutText(str, Object.assign({}, o, st)); } }
    return L;
  }
  const base0 = (yc, L) => yc - ((L.lines.length - 1) * L.lh + 1.08 * L.size) / 2 + 0.86 * L.size; // ligne de base de la 1re ligne pour centrer le bloc sur yc
  const midY = (L) => ((L.lines.length - 1) * L.lh) / 2 - 0.32 * L.size; // centre vertical du bloc (repère local)
  h._base0 = base0; h._midY = midY;
  const TX = { text: true, ui: true }; // couleurs d'interface : le style silhouette ne les noircit pas
  function wordSvg(wd, x, y, st) {
    const fill = wd.hl ? st.hl : st.fill;
    return `<text x="${R2(x)}" y="${R2(y)}" font-family="${h.ff(st.font)}" font-weight="${st.weight}" font-size="${R2(st.size)}" fill="${fill}"${st.sw ? ` stroke="${st.stroke}" stroke-width="${R2(st.sw)}" stroke-linejoin="round" paint-order="stroke"` : ''}>${h.esc(wd.text)}</text>`;
  }
  function styleOf(o, kind) {
    const S = h.S, T = S.text, size = o.size || (kind === 'caption' ? 84 : kind === 'sfx' ? 170 : kind === 'small' ? 46 : 104);
    const font = o.font || (kind === 'caption' ? S.fonts.title : kind === 'sfx' ? S.fonts.sfx : kind === 'small' ? S.fonts.text : S.fonts.title);
    const weight = o.weight ?? (/Fredoka|Comic|Patrick/.test(font) ? 700 : 400);
    return { size: size * h.fontK(font), font, weight, fill: h.c(o.color || T.fill, TX), hl: h.c(o.hl || T.hl, TX), stroke: h.c(o.stroke || T.stroke, TX), sw: o.sw ?? Math.max(4, size * (kind === 'sfx' ? 0.12 : 0.15)) };
  }

  // ---------------------------------------------------------------- texte de base
  h.text = function (str, o = {}) { // {x,y,size,font,weight,color,hl,stroke,sw,align,maxW,lh,r,o,upper,shadow,box}
    const st = styleOf(o, o.kind || 'title'), L = fitLayout(str, o, st);
    const x0 = o.x ?? h.W / 2, y0 = base0(o.y ?? h.H / 2, L);
    let s = '';
    if (o.box) { const pad = st.size * 0.28, c = o.box === true ? '#ffffff' : o.box; for (const ln of L.lines) { const bx = ln.words[0].x - pad, by = ln.y - st.size * 0.86 - pad * 0.4; s += `<rect x="${R2(bx)}" y="${R2(by)}" width="${R2(ln.w + pad * 2)}" height="${R2(st.size * 1.08 + pad * 0.8)}" rx="${R2(st.size * 0.22)}" fill="${h.c(c, TX)}"/>`; } }
    if (o.shadow) for (const ln of L.lines) for (const wd of ln.words) s += wordSvg(wd, wd.x + st.size * 0.05, ln.y + st.size * 0.07, Object.assign({}, st, { fill: '#000', hl: '#000', stroke: '#000' })).replace('<text', '<text opacity="0.35"');
    for (const ln of L.lines) for (const wd of ln.words) s += wordSvg(wd, wd.x, ln.y, st);
    return h.g(s, { x: x0, y: y0, r: o.r, s: o.s, o: o.o });
  };

  // ---------------------------------------------------------------- titre animé
  // anim : pop | drop | slide | zoom | type | wave | bounce | shake | words | none ; t0 = début, out = fin (disparition)
  h.title = function (str, o = {}) {
    const t = o.t ?? h.T ?? 0, t0 = o.t0 ?? 0, anim = o.anim || 'pop', dur = o.dur ?? 0.45, kind = o.kind || 'title';
    const st = styleOf(o, kind), L = fitLayout(str, o, st), k = h.clamp((t - t0) / dur);
    const x0 = o.x ?? h.W / 2, yc = o.y ?? h.H * 0.2, y0 = base0(yc, L);
    if (o.ui && h._bubbles) { const hh = (L.lines.length - 1) * L.lh + 1.08 * L.size + st.sw, ax = (o.align === 'start' ? 0 : o.align === 'end' ? -L.w : -L.w / 2) - st.sw / 2; // le hook occupe cette zone : les bulles l'évitent
      const [wx0, wy0] = toWorld(x0 + ax, yc - hh / 2), [wx1, wy1] = toWorld(x0 + ax + L.w + st.sw, yc + hh / 2); // écran -> monde (les bulles suivent la caméra)
      h._bubbles.push({ x0: wx0, x1: wx1, y0: wy0, y1: wy1, t0, t1: o.out != null ? o.out + 0.25 : 1e9, what: 'texte « ' + String(str).replace(/\*/g, '').slice(0, 28) + ' »', ui: true }); }
    if (t < t0) return '';
    let out = 1; if (o.out != null) out = 1 - h.clamp((t - o.out) / 0.25); if (out <= 0) return '';
    let s = '', g = { x: x0, y: y0, r: o.r, o: out };
    const perWord = anim === 'words' || anim === 'wave' || anim === 'bounce' || anim === 'type';
    if (o.box) { const pad = st.size * 0.28, c = o.box === true ? '#ffffff' : o.box; for (const ln of L.lines) { const bx = ln.words[0].x - pad, by = ln.y - st.size * 0.86 - pad * 0.4; s += `<rect x="${R2(bx)}" y="${R2(by)}" width="${R2(ln.w + pad * 2)}" height="${R2(st.size * 1.08 + pad * 0.8)}" rx="${R2(st.size * 0.22)}" fill="${h.c(c, TX)}"/>`; } }
    for (const ln of L.lines) for (const wd of ln.words) {
      if (!perWord) { s += wordSvg(wd, wd.x, ln.y, st); continue; }
      const cx = wd.x + wd.w / 2, cy = ln.y - st.size * 0.35;
      if (anim === 'type') { const per = (o.wps ? 1 / o.wps : 0.12), kk = h.clamp((t - t0 - wd.i * per) / 0.08); if (kk <= 0) continue; s += h.g(wordSvg(wd, wd.x, ln.y, st), { o: kk }); continue; }
      if (anim === 'words') { const per = o.wps ? 1 / o.wps : 0.14, kk = h.clamp((t - t0 - wd.i * per) / 0.22); if (kk <= 0) continue; const sc = h.ease.back(kk); s += h.g(wordSvg(wd, wd.x, ln.y, st), { origin: [cx, cy], s: Math.max(0.01, sc) }); continue; }
      if (anim === 'wave') { const dy = Math.sin(t * 6 - wd.i * 0.7) * st.size * 0.08; s += h.g(wordSvg(wd, wd.x, ln.y, st), { y: dy }); continue; }
      if (anim === 'bounce') { const kk = h.clamp((t - t0 - wd.i * 0.08) / 0.5); if (kk <= 0) continue; const dy = -(1 - h.ease.bounce(kk)) * st.size * 2.2; s += h.g(wordSvg(wd, wd.x, ln.y, st), { y: dy }); continue; }
    }
    if (!perWord) {
      const c = [0, midY(L)];
      if (anim === 'pop') { g.origin = c; g.s = Math.max(0.01, h.ease.back(k)); }
      else if (anim === 'zoom') { g.origin = c; g.s = h.lerp(2.6, 1, h.ease.out(k)); g.o = out * k; }
      else if (anim === 'drop') { g.y = y0 - (1 - h.ease.bounce(k)) * (yc + L.h); }
      else if (anim === 'slide') { g.x = x0 + (1 - h.ease.out(k)) * h.W * (o.from === 'right' ? 1 : -1); }
      else if (anim === 'shake') { const [dx, dy] = h.shakeXY(t, t0, 0.5, 16); g.x = x0 + dx; g.y = y0 + dy; g.origin = c; g.s = Math.max(0.01, h.ease.back(k)); }
    }
    if (o.pulse) { g.origin = g.origin || [0, midY(L)]; g.s = (g.s ?? 1) * (1 + 0.04 * Math.sin(t * 8)); }
    const m = h.g(s, g);
    return o.ui ? h.ui(m) : m;
  };
  h.hook = (str, o = {}) => h.title(str, Object.assign({ y: h.H * 0.17, anim: 'pop', size: 92, ui: true, fit: 2, maxW: h.W * 0.8 }, o)); // accroche en haut (sous la zone UI TikTok)

  // ---------------------------------------------------------------- sous-titres
  // h.caption(texte, {t, t0, t1, y, mode}) : mode 'words' (mots qui apparaissent), 'karaoke' (mot courant surligné), 'pop' (bloc entier)
  h.caption = function (str, o = {}) {
    const t = o.t ?? h.T ?? 0, t0 = o.t0 ?? 0, t1 = o.t1 ?? t0 + 2, mode = o.mode || 'karaoke';
    if (t < t0 || t > t1 + (o.hold ?? 0)) return '';
    const st = styleOf(o, 'caption'), L = fitLayout(str, Object.assign({ maxW: h.W * 0.8, upper: o.upper ?? true, fit: 2 }, o), st);
    const n = Math.max(1, L.n), span = Math.max(0.2, t1 - t0) * 0.92, cur = Math.min(n - 1, Math.floor(((t - t0) / span) * n));
    const yc = o.y ?? h.H * 0.66, y0 = base0(yc, L), appear = h.ease.back(h.clamp((t - t0) / 0.18));
    let s = '';
    if (o.box) { const pad = st.size * 0.25, c = o.box === true ? 'rgba(0,0,0,0.55)' : o.box; for (const ln of L.lines) s += `<rect x="${R2(ln.words[0].x - pad)}" y="${R2(ln.y - st.size * 0.86 - pad * 0.4)}" width="${R2(ln.w + pad * 2)}" height="${R2(st.size * 1.08 + pad * 0.8)}" rx="${R2(st.size * 0.2)}" fill="${c}"/>`; }
    for (const ln of L.lines) for (const wd of ln.words) {
      const cx = wd.x + wd.w / 2, cy = ln.y - st.size * 0.35;
      if (mode === 'words') { const per = Math.min((Math.max(0.2, t1 - t0) * 0.7) / n, o.wps ? 1 / o.wps : 0.22), ts = t0 + wd.i * per, kk = h.clamp((t - ts) / 0.14); if (kk <= 0) continue; s += h.g(wordSvg(wd, wd.x, ln.y, st), { origin: [cx, cy], s: Math.max(0.01, h.ease.back(kk)) }); } // rythme de lecture : phrase complète sur le dernier tiers
      else if (mode === 'karaoke') { // mot courant : pastille de couleur derrière (les *mots* gardent leur couleur d'accent)
        if (wd.i === cur) { const p = st.size * 0.16; s += h.g(`<rect x="${R2(wd.x - p)}" y="${R2(ln.y - st.size * 0.84)}" width="${R2(wd.w + p * 2)}" height="${R2(st.size * 1.02)}" rx="${R2(st.size * 0.2)}" fill="${o.boxColor ? h.c(o.boxColor, TX) : st.hl}" stroke="${st.stroke}" stroke-width="${R2(st.sw * 0.45)}"/>` + wordSvg(Object.assign({}, wd, { hl: false }), wd.x, ln.y, Object.assign({}, st, { fill: '#ffffff' })), { origin: [cx, cy], s: 1.06 }); }
        else s += wordSvg(wd, wd.x, ln.y, st);
      }
      else s += wordSvg(wd, wd.x, ln.y, st);
    }
    const m = h.g(s, { x: o.x ?? h.W / 2, y: y0, origin: [0, midY(L)], s: mode === 'pop' || mode === 'karaoke' ? Math.max(0.01, appear) : 1 });
    if (o.ui === false) return m; h.ui(m); return '';
  };
  h.captions = function (list, t, o = {}) { // list : [[t0, t1, 'texte'], ...]
    t = t ?? h.T ?? 0; for (const [a, b, txt] of list) if (t >= a && t < b) return h.caption(txt, Object.assign({}, o, { t, t0: a, t1: b }));
    return '';
  };
  h.chunkWords = function (text, per = 3) { // morceaux de sous-titres : coupe aux fins de phrase (et aux virgules), tailles équilibrées
    const phrases = []; let cur = [];
    for (const w of h.splitWords(text)) { cur.push(w); const bare = w.replace(/\*/g, ''); if (/[.!?…]$/.test(bare) || (/[,;:]$/.test(bare) && cur.length >= 2)) { phrases.push(cur); cur = []; } }
    if (cur.length) phrases.push(cur);
    const out = [];
    for (const p of phrases) { const n = p.length === per + 1 ? 1 : Math.ceil(p.length / per), base = Math.floor(p.length / n), extra = p.length % n; let i = 0; for (let k = 0; k < n; k++) { const len = base + (k < extra ? 1 : 0); out.push(p.slice(i, i + len).join(' ')); i += len; } }
    return out;
  };
  h.subsAuto = function (text, t, o = {}) { // répartit le texte sur les passages parlés de la voix (--audio)
    t = t ?? h.T ?? 0; const key = text + '|' + (o.words || 3);
    h._subsCache = h._subsCache || new Map(); let list = h._subsCache.get(key);
    if (!list) {
      const chunks = h.chunkWords(text, o.words || 3);
      const A = h.audio; let segs = [];
      if (A && A.env) { const thr = o.threshold ?? 0.12, fps = A.fps; let st = -1; for (let i = 0; i <= A.env.length; i++) { const v = A.env[i] || 0; if (v > thr && st < 0) st = i; else if (v <= thr && st >= 0) { segs.push([st / fps, i / fps]); st = -1; } } const merged = []; for (const s of segs) { const l = merged[merged.length - 1]; if (l && s[0] - l[1] < 0.3) l[1] = s[1]; else merged.push(s.slice()); } segs = merged.filter((s) => s[1] - s[0] > 0.12); }
      if (!segs.length) segs = [[0, h.duration()]];
      const total = segs.reduce((a, s) => a + s[1] - s[0], 0), wts = chunks.map((c) => c.replace(/\*/g, '').length + 3), wsum = wts.reduce((a, b) => a + b, 0);
      const toAbs = (x) => { for (const s of segs) { const l = s[1] - s[0]; if (x <= l) return s[0] + x; x -= l; } return segs[segs.length - 1][1]; };
      list = []; let acc = 0; chunks.forEach((c, i) => { const a = toAbs(acc), b = toAbs(acc + (wts[i] / wsum) * total); list.push([a, Math.max(b, a + 0.25), c]); acc += (wts[i] / wsum) * total; });
      for (let i = 0; i < list.length - 1; i++) if (list[i + 1][0] - list[i][1] < 0.6) list[i][1] = list[i + 1][0]; // garde le texte pendant les petites pauses
      if (list.length) { const L = list[list.length - 1], end = h.duration(); L[1] = Math.max(L[1], end - L[1] < 2.5 ? end : L[1] + 1.2); } // le dernier morceau reste affiché
      h._subsCache.set(key, list);
    }
    return h.captions(list, t, o);
  };

  // ---------------------------------------------------------------- bulles de dialogue
  // h.bubble('Salut !', {x, y, to:[x,y] (pointe), kind:'speech'|'thought'|'shout'|'whisper'|'box', size, maxW, t, t0, type:true})
  const bubbleBox = function (str, o) { // taille de la bulle (sans la dessiner)
    const kind = o.kind || 'speech', font = o.font || h.S.fonts.text, size = (o.size || 62) * h.fontK(font), weight = /Fredoka|Comic|Patrick/.test(font) ? 700 : 400;
    const full = h.layoutText(str, { size, font, weight, maxW: o.maxW || 640 }), mw = full.w + 1; // largeur des lignes équilibrées : la frappe (type) coupe aux mêmes endroits
    const padX = size * 0.75, padY = size * 0.55, bw = Math.max(full.w + padX * 2, size * 3), bh = full.h + padY * 2;
    const ext = kind === 'shout' ? [1.4, 1.55] : kind === 'thought' ? [1.15, 1.25] : [1, 1]; // encombrement réel autour du texte
    return { kind, font, size, weight, full, mw, bw, bh, ew: bw * ext[0], eh: bh * ext[1] };
  };
  const toWorld = (x, y) => { const c = h._cam || { x: h.W / 2, y: h.H / 2, zoom: 1 }; return [c.x + (x - h.W / 2) / c.zoom, c.y + (y - h.H / 2) / c.zoom]; }; // sans la secousse : décision stable
  const screenY = (y) => { const c = h._cam || { y: h.H / 2, zoom: 1 }; return h.H / 2 + (y - c.y) * c.zoom; };
  const overlaps = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1 && a.t0 < b.t1 && b.t0 < a.t1;
  const boxAt = (B, cx, cy, o, m = 14) => ({ x0: cx - B.ew / 2 - m, x1: cx + B.ew / 2 + m, y0: cy - B.eh / 2 - m, y1: cy + B.eh / 2 + m, t0: o.t0 ?? -1e9, t1: o.t1 != null ? o.t1 + 0.2 : 1e9 });
  h.bubble = function (str, o = {}) {
    const S = h.S, t = o.t ?? h.T ?? 0, t0 = o.t0 ?? -1e9;
    const B = bubbleBox(str, o), { kind, font, size, weight, full, mw, bw, bh } = B;
    const cx = o.x ?? h.W / 2, cy = o.y ?? h.H * 0.3, to = o.to || [cx - bw * 0.2, cy + bh / 2 + 110];
    if (h._bubbles && o.register !== false) h._bubbles.push(Object.assign(boxAt(B, cx, cy, o, 0), { what: 'bulle « ' + String(str).slice(0, 28) + ' »', bubble: true })); // mémorisée même invisible : h.say évite ce qui est affiché en même temps
    if (t < t0) return '';
    if (o.t1 != null && t > o.t1 + 0.2) return '';
    let txt = String(str);
    if (o.type) { const n = Math.floor((t - t0) * (o.cps || 22)); txt = txt.slice(0, Math.max(0, n)); }
    const L = h.layoutText(txt || ' ', { size, font, weight, maxW: mw, balance: false });
    const fill = o.color || 'white', k = h.clamp((t - t0) / 0.28), sc = t0 < -1e8 ? 1 : Math.max(0.01, h.ease.back(k));
    const out = o.t1 != null ? 1 - h.clamp((t - o.t1) / 0.2) : 1;
    let shape = '', extra = '';
    const x0 = cx - bw / 2, y0 = cy - bh / 2;
    // pointe : triangle de la bulle vers la cible
    const dx = to[0] - cx, dy = to[1] - cy, horiz = Math.abs(dx) / bw > Math.abs(dy) / bh;
    let base;
    if (horiz) { const ex = dx > 0 ? x0 + bw - 12 : x0 + 12, by = h.clamp(to[1], y0 + 30, y0 + bh - 30); base = [[ex, by - 26], [ex, by + 26]]; }
    else { const ey = dy > 0 ? y0 + bh - 12 : y0 + 12, bx = h.clamp(cx + dx * 0.35, x0 + 40, x0 + bw - 40); base = [[bx - 28, ey], [bx + 28, ey]]; }
    const tri = [base[0], [to[0], to[1]], base[1]], cross = (tri[1][0] - tri[0][0]) * (tri[2][1] - tri[0][1]) - (tri[2][0] - tri[0][0]) * (tri[1][1] - tri[0][1]);
    const tail = P.poly(cross < 0 ? tri.reverse() : tri); // même sens de parcours que le corps : sinon la zone commune devient un trou (règle nonzero)
    if (kind === 'speech' || kind === 'whisper' || kind === 'box') {
      const body = P.rect(x0, y0, bw, bh, kind === 'box' ? 10 : Math.min(bh / 2, size * 0.9));
      if (kind === 'box') shape = h.shape(body, o.color || '#fff6c8', { shade: false, ui: true });
      else shape = h.shape(body + tail, fill, { union: true, shade: false, ui: true, lw: kind === 'whisper' ? 0.6 : 1 });
      if (kind === 'whisper') extra = `<path d="${body}" fill="none" stroke="${S.ink}" stroke-width="3" stroke-dasharray="14 10" opacity="0.6"/>`;
    } else if (kind === 'thought') {
      let d = P.ell(cx, cy, bw / 2, bh / 2); const n = Math.max(8, Math.round((bw + bh) / 70));
      for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; d += P.circle(cx + Math.cos(a) * bw * 0.48, cy + Math.sin(a) * bh * 0.46, Math.min(bw, bh) * 0.2); }
      shape = h.shape(d, fill, { union: true, shade: false, ui: true });
      for (let i = 1; i <= 3; i++) { const q = i / 4; extra += h.shape(P.circle(h.lerp(cx + dx * 0.45, to[0], q), h.lerp(cy + dy * 0.55, to[1], q), size * (0.34 - i * 0.07)), fill, { shade: false, ui: true }); }
    } else if (kind === 'shout') {
      const pts = [], n = 22; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, r = i % 2 ? 1.0 : 1.22; pts.push([cx + Math.cos(a) * bw * 0.56 * r, cy + Math.sin(a) * bh * 0.62 * r]); }
      shape = h.shape(P.poly(pts) + tail, o.color || '#fff36b', { union: true, shade: false, ui: true });
    }
    let s = shape + extra;
    const ty = base0(cy, full);
    const st = { size, font, weight, fill: h.c(o.textColor || S.ink, TX), hl: h.c(o.hl || '#e8343b', TX), stroke: 'none', sw: 0 };
    for (const ln of L.lines) for (const wd of ln.words) s += wordSvg(wd, cx + wd.x, ty + ln.y, st);
    h.lastBubble = { x: cx, y: cy, w: bw, h: bh };
    return h.g(s, { origin: [to[0], to[1]], s: sc, o: out });
  };
  h._checkBubbles = function (t) { // appelé à la fin de chaque plan : signale bulle/bulle et bulle/hook qui se chevauchent à l'écran
    const L = h._bubbles || []; if (L.length < 2) return;
    const vis = L.filter((b) => t >= b.t0 && t <= b.t1);
    for (let i = 0; i < vis.length; i++) for (let j = i + 1; j < vis.length; j++) {
      const a = vis[i], b = vis[j]; if (!a.bubble && !b.bubble) continue;
      const ix = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0), iy = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
      if (ix > 24 && iy > 24) console.warn(`Chevauchement : ${a.what} recouvre ${b.what}. Raccourcis le texte, éloigne le personnage du haut de l'image, décale le hook (y) ou place la bulle avec x, y.`);
    }
  };
  h.say = function (who, str, o = {}) { // bulle placée au-dessus du personnage (who = h.last juste après h.char, ou null = dernier dessiné)
    const L = who && who.head ? who : h.last || {}, hd = L.head || [h.W / 2, h.H / 2], R = L.R || 100, side = o.side ?? (hd[0] > h.W / 2 ? -1 : 1);
    const B = bubbleBox(str, o), c = h._cam || { x: h.W / 2, zoom: 1 }, z = c.zoom || 1; // bornes calculées à l'écran (la caméra peut zoomer)
    const xMin = c.x - h.W / (2 * z) + B.ew / 2 + 40 / z, xMax = c.x + h.W / (2 * z) - B.ew / 2 - 40 / z, inX = (x) => x >= xMin - 0.5 && x <= xMax + 0.5;
    const X = (sd) => (xMin > xMax ? c.x : h.clamp(hd[0] + sd * R * 1.2, xMin, xMax)), Y = hd[1] - R * 1.5 - 30 - B.eh / 2;
    let bx = o.x ?? X(side), by = o.y ?? Y;
    if (o.x == null && o.y == null && h._bubbles && h._bubbles.length) { // évite les bulles et le hook déjà posés dans le plan, aux mêmes instants
      const zone = (sx0, sy0, sx1, sy1) => { const [x0, y0] = toWorld(sx0, sy0), [x1, y1] = toWorld(sx1, sy1); return { x0, y0, x1, y1, t0: -1e9, t1: 1e9 }; };
      const obst = h._bubbles.concat([zone(h.W * 0.865, h.H * 0.38, h.W, h.H * 0.8), zone(0, h.H * 0.8, h.W, h.H)]); // + boutons et légende TikTok
      const cost = (x, y) => { const a = boxAt(B, x, y, o); let c = 0; for (const b of obst) if (overlaps(a, b)) c += (Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * (Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0)); return c; };
      const cands = [[X(side), Y], [X(-side), Y], [X(0), Y]];
      for (const b of h._bubbles) cands.push([X(side), b.y0 - 24 - B.eh / 2], [X(-side), b.y0 - 24 - B.eh / 2]);
      for (const sd of [side, -side]) { const x = hd[0] + sd * (R * 1.25 + B.ew / 2 + 20); if (inX(x)) cands.push([x, hd[1] - R * 0.9]); } // à côté de la tête, si elle tient à l'écran
      const ok = cands.filter(([, y]) => screenY(y - B.eh / 2) > h.H * 0.075).map(([x, y]) => [x, y, cost(x, y)]);
      if (ok.length) { const best = ok.find((c) => c[2] === 0) || ok.reduce((m, c) => (c[2] < m[2] ? c : m)); [bx, by] = best; }
    }
    const dx = bx - hd[0], dy = by - hd[1], d = Math.hypot(dx, dy) || 1, to = [hd[0] + (dx / d) * R * 1.12, hd[1] + (dy / d) * R * 1.12];
    return h.bubble(str, Object.assign({ to }, o, { x: bx, y: by }));
  };

  // ---------------------------------------------------------------- onomatopées
  h.sfx = function (str, o = {}) { // h.sfx('BOUM !', {x,y,t,t0,size,color,color2,r,burst:true,dur})
    const t = o.t ?? h.T ?? 0, t0 = o.t0 ?? 0, dur = o.dur ?? 1.2; if (t < t0 || t > t0 + dur) return '';
    const S = h.S, k = (t - t0) / dur, size = o.size || 170, font = o.font || S.fonts.sfx;
    const pop = h.ease.back(h.clamp((t - t0) / 0.2)), fade = 1 - h.clamp((k - 0.8) / 0.2), [sx, sy] = h.shakeXY(t, t0, 0.35, size * 0.06);
    const fill = h.c(o.color || '#ffe14d', TX), ext = h.c(o.color2 || '#ff4f3b', TX), ink = S.ink, sw = Math.max(6, size * 0.1);
    const L = h.layoutText(str, { size, font, weight: 400, maxW: h.W * 0.9 });
    let s = '';
    if (o.burst !== false) s += h.shape(P.burst(0, -size * 0.3, Math.max(L.w * 0.62, size * 1.1), Math.max(L.w * 0.42, size * 0.75), 14, 6), o.burstColor || 'white', { shade: false, ui: true });
    const y0 = base0(0, L);
    for (const ln of L.lines) for (const wd of ln.words) {
      const tx = `x="${R2(wd.x)}" y="${R2(y0 + ln.y)}" font-family="${h.ff(font)}" font-size="${size}"`;
      for (let d = 5; d >= 1; d--) s += `<text ${tx} fill="${ext}" stroke="${ink}" stroke-width="${R2(sw)}" stroke-linejoin="round" paint-order="stroke" transform="translate(${R2(d * size * 0.012)} ${R2(d * size * 0.016)})">${h.esc(wd.text)}</text>`;
      s += `<text ${tx} fill="${fill}" stroke="${ink}" stroke-width="${R2(sw * 0.7)}" stroke-linejoin="round" paint-order="stroke">${h.esc(wd.text)}</text>`;
    }
    return h.g(h.g(s, { s: Math.max(0.01, pop) * (1 + 0.04 * Math.sin(t * 20)), r: o.r ?? -8 }), { x: (o.x ?? h.W / 2) + sx, y: (o.y ?? h.H * 0.4) + sy, o: fade });
  };

  // ---------------------------------------------------------------- compteur, étiquette, emoji, barre de progression
  const fmt = (v, dec = 0) => { const s = Math.abs(v).toFixed(dec).split('.'); s[0] = s[0].replace(/\B(?=(\d{3})+(?!\d))/g, ' '); return (v < 0 ? '-' : '') + s.join(','); };
  h.counter = function (t, o = {}) { const v = h.lerp(o.from ?? 0, o.to ?? 100, h.ease.out(h.k(t, o.t0 ?? 0, o.t1 ?? 1.5, 'linear'))); return h.text((o.prefix || '') + fmt(v, o.decimals || 0) + (o.suffix || ''), Object.assign({ size: 130 }, o)); };
  h.label = function (str, o = {}) { // petite étiquette + flèche vers une cible
    const font = h.S.fonts.text, size = (o.size || 44) * h.fontK(font), w = h.textWidth(str, size, font, 700) + size * 1.1, hh = size * 1.6, x = o.x ?? h.W / 2, y = o.y ?? h.H / 2;
    let s = '';
    if (o.to) { const [tx, ty] = o.to, ang = Math.atan2(ty - y, tx - x), ex = tx - Math.cos(ang) * 20, ey = ty - Math.sin(ang) * 20; s += h.line(`M${R2(x)},${R2(y)} Q${R2((x + ex) / 2 + 40)},${R2((y + ey) / 2 - 40)} ${R2(ex)},${R2(ey)}`, { w: 1.2 }) + h.shape(P.poly([[tx, ty], [ex - Math.cos(ang - 0.5) * 30, ey - Math.sin(ang - 0.5) * 30], [ex - Math.cos(ang + 0.5) * 30, ey - Math.sin(ang + 0.5) * 30]]), h.S.ink, { shade: false, lw: 0.4 }); }
    s += h.shape(P.rect(x - w / 2, y - hh / 2, w, hh, hh / 2), o.color || '#ffd23f', { shade: false, ui: true }) + `<text x="${R2(x)}" y="${R2(y + size * 0.36)}" font-family="${h.ff(font)}" font-weight="700" font-size="${size}" text-anchor="middle" fill="${h.c(o.textColor || h.S.ink, TX)}">${h.esc(str)}</text>`;
    return s;
  };
  h.emoji = (ch, o = {}) => `<text x="${R2(o.x ?? h.W / 2)}" y="${R2((o.y ?? h.H / 2) + (o.size || 120) * 0.36)}" font-family="Noto Color Emoji, Apple Color Emoji, Segoe UI Emoji, sans-serif" font-size="${o.size || 120}" text-anchor="middle"${o.r ? ` transform="rotate(${o.r} ${o.x ?? h.W / 2} ${o.y ?? h.H / 2})"` : ''}>${ch}</text>`;
  h.progress = (t, o = {}) => { const k = h.clamp(t / (o.dur ?? h.duration())), y = o.y ?? h.H * 0.075 + 14; return h.ui(`<rect x="60" y="${y}" width="${h.W - 120}" height="14" rx="7" fill="#000" opacity="0.25"/><rect x="60" y="${y}" width="${R2((h.W - 120) * k)}" height="14" rx="7" fill="${h.c(o.color || h.S.text.hl, TX)}"/>`); };
})();

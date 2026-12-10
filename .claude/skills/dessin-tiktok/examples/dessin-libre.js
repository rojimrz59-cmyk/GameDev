// Exemple 3 : dessin libre. Ce qui n'existe pas dans la bibliothèque se dessine avec les primitives :
// P.* fabrique des chemins, h.shape / h.line / h.tube / h.box / h.dot les rendent dans le style choisi.
// Sujet : un phare la nuit (faisceau tournant, mer, bateau qui tangue, mouettes). Le même code marche dans les 24 styles.
// Rendu :  node scripts/render.js examples/dessin-libre.js
//          node scripts/render.js examples/dessin-libre.js --gallery cartoon,aquarelle,pixel,estampe,neon,gravure --still 2

const LAMP = [540, 520]; // centre de la lanterne

function phare(h, t) { // tour conique rayée, balcon, lanterne, toit
  const { P } = h, cx = 540, top = 640, bot = 1270, wT = 150, wB = 260;
  const wAt = (y) => wT + ((wB - wT) * (y - top)) / (bot - top); // largeur de la tour à la hauteur y
  let s = h.shape(P.trap(cx, top, wT, wB, bot - top, 8), 'white');
  for (let i = 0; i < 3; i++) { // bandes rouges qui suivent la conicité
    const y0 = top + 100 + i * 190, y1 = y0 + 85;
    s += h.shape(P.poly([[cx - wAt(y0) / 2, y0], [cx + wAt(y0) / 2, y0], [cx + wAt(y1) / 2, y1], [cx - wAt(y1) / 2, y1]]), 'red', { lw: 0.6 });
  }
  s += h.shape(P.rect(cx - 32, bot - 120, 64, 120, 30), '#6b4a3a'); // porte
  s += h.box(cx - 130, top - 40, 260, 40, 8, '#3d4258'); // balcon
  let rail = P.line(cx - 125, top - 95, cx + 125, top - 95);
  for (let i = 0; i < 7; i++) rail += P.line(cx - 120 + i * 40, top - 40, cx - 120 + i * 40, top - 95);
  s += h.line(rail, { w: 1.2 }); // rambarde
  const glow = 0.5 + 0.5 * Math.sin(t * 9);
  s += h.fx.glow(LAMP[0], LAMP[1], 230, '#fff3a0', 0.55 + 0.2 * glow);
  s += h.box(cx - 70, top - 175, 140, 135, 12, h.cmix('#ffd36b', '#fff6c8', glow)); // lanterne
  s += h.shape(P.poly([[cx - 98, top - 175], [cx + 98, top - 175], [cx, top - 265]]), '#d94a3a'); // toit
  s += h.dot(cx, top - 268, 14, '#3d4258');
  return s;
}

function faisceau(h, t) { // faisceau qui balaie : un triangle dont la longueur suit cos(t)
  const c = Math.cos(t * 1.3); if (Math.abs(c) < 0.04) return '';
  const len = 1500 * c, spread = 40 + 160 * Math.abs(c), id = c > 0 ? 'beamR' : 'beamL';
  h.def(id, `<linearGradient id="${id}" x1="${c > 0 ? 0 : 1}" y1="0" x2="${c > 0 ? 1 : 0}" y2="0"><stop offset="0" stop-color="#fff6c8" stop-opacity="0.85"/><stop offset="1" stop-color="#fff6c8" stop-opacity="0"/></linearGradient>`);
  const d = h.P.poly([[LAMP[0], LAMP[1] - 22], [LAMP[0] + len, LAMP[1] - spread], [LAMP[0] + len, LAMP[1] + spread], [LAMP[0], LAMP[1] + 22]]);
  return `<path d="${d}" fill="url(#${id})" opacity="${h.n(0.35 + 0.65 * Math.abs(c))}"/>`;
}

function bateau(h, t) { // coque + mât + voile, posé sur l'eau et qui tangue
  const { P } = h;
  const m = h.shape(P.poly([[-110, -40], [110, -40], [75, 20], [-75, 20]]), '#b5643c') // coque
    + h.line(P.line(0, -40, 0, -230), { w: 1.4 }) // mât
    + h.shape(P.poly([[8, -220], [8, -55], [110, -55]]), 'white') // voile
    + h.shape(P.poly([[-8, -200], [-8, -60], [-80, -60]]), '#ffd23f');
  return h.g(m, { x: 230 + h.osc(t, 0.1, 30), y: 1395 + h.osc(t, 0.45, 10), r: h.osc(t, 0.45, 6, 0.25) });
}

function mouette(h, x, y, t, k = 1) { // deux arcs qui battent des ailes
  const f = 14 * Math.sin(t * 9 + x) * k;
  return h.line(h.P.through(x - 34 * k, y + f, x - 16 * k, y - 16 * k, x, y) + h.P.through(x, y, x + 16 * k, y - 16 * k, x + 34 * k, y + f), { w: 1.3 });
}

scene({
  duration: 6,
  style: 'cartoon',
  draw(t, h) {
    const { P } = h;
    h.camera({ zoom: h.tween(t, 0, 6, 1.0, 1.08, 'inOut'), y: h.H / 2 - 40 });
    let s = h.layer(0, h.sky('night') + h.stars(t, { n: 90 })); // ciel fixé à l'écran
    s += h.layer(0.3, h.prop('moon', { x: 870, y: 720, s: 0.85, sticker: false }));
    s += faisceau(h, t);
    s += h.water(1260, t, { color: '#1d3b6e' }); // mer (forme de fond, profondeur 0,6)
    s += h.shape(P.blob(540, 1345, 360, 9, 0.14, 4, 120), '#4a4e63', { depth: 0.8 }); // rocher
    s += phare(h, t);
    s += bateau(h, t);
    for (let i = 0; i < 4; i++) { // vagues d'écume au premier plan
      const y = 1480 + i * 110;
      s += h.line(P.wave(-200, h.W + 200, y, 12 + i * 3, 160 + i * 30, t * (2 + i * 0.4) + i), { w: 1.1, color: '#9ec9ff', opacity: 0.7 });
    }
    for (let i = 0; i < 3; i++) s += mouette(h, ((t * (90 + i * 30) + i * 300) % 1400) - 150, 820 + i * 90 + h.osc(t, 0.4, 20, i), t + i, 0.8 + i * 0.15);
    s += h.title('Chaque nuit, le phare *veille*…', { t, t0: 0.3, anim: 'words', y: h.H * 0.17, size: 84, ui: true });
    return s;
  },
});

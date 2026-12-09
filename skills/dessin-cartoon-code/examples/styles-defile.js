// Exemple 4 : format TikTok « mon perso dans N styles ». Chaque plan a son propre style (shots[i].style).
// Montre : style par plan, transitions rapides, saut, étiquette du style, compteur.
// Rendu :  node scripts/render.js examples/styles-defile.js
const STYLES = ['cartoon', 'anime', 'pixel', 'crayon', 'aquarelle', 'neon', 'pate', 'comics', 'rubberhose', 'estampe'];
const DUR = 0.9;
const PERSO = { hair: 'bun', hairColor: 'brown', outfit: 'dress', top: 'teal', skin: 'skin2', hat: 'flower', seed: 7 };

scene({
  shots: STYLES.map((style, i) => ({
    style, dur: i === 0 ? 1.6 : DUR, transition: i === 0 ? 'cut' : 'whip', trDur: 0.22,
    draw(t, h) {
      const T0 = i === 0 ? 0.6 : 0; // le premier plan laisse le temps de lire l'accroche
      let s = h.bg('studio', t, { color: '#fff0d6', color2: '#ffc59e' });
      const jump = h.jump(t, T0, 0.55, 90);
      s += h.char({ ...PERSO, x: 540, y: 1360 + jump.y, sy: jump.sy, sx: jump.sx, s: 1.55, t,
        expr: ['happy', 'excited', 'laugh', 'love', 'wink'][i % 5], arms: i % 2 ? 'cheer' : 'wave', shadow: jump.y > -5 });
      h.ui(h.label(`${i + 1}/${STYLES.length} · ${h.S.label}`, { x: 540, y: 1470, size: 48, color: '#ffd23f' })); // au-dessus de la zone basse de TikTok
      if (i === 0) s += h.hook('Mon perso dans *10 styles*', { t, t0: 0.05 });
      return s;
    },
  })),
});

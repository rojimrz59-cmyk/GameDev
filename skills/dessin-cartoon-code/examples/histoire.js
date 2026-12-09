// Exemple 2 : mini-histoire en 4 plans (accroche, gros plan choc, course, chute comique).
// Montre : plans + transitions, caméra (zoom, secousse), décor qui défile, objets tenus, effets, sous-titres.
// Rendu :  node scripts/render.js examples/histoire.js            (9,9 s, MP4 + planche de contrôle)
//          node scripts/render.js examples/histoire.js --sheet 12 (aperçu rapide)
const HERO = { hair: 'spiky', hairColor: 'black', outfit: 'tshirt', top: 'red', bottom: 'jeans', skin: 'skin3', seed: 4 };
const PHONE = (h) => h.prop('phone', { s: 0.42, r: -10, sticker: false }); // le téléphone qu'il tient... depuis le début

scene({
  style: 'cartoon',
  shots: [
    { // 1. Il arrive, cherche son téléphone (qu'il a dans la main)
      dur: 2.6,
      draw(t, h) {
        let s = h.bg('park', t);
        const x = h.tween(t, 0, 1.3, -160, 520, 'out'), walking = t < 1.3, lost = t > 1.5;
        s += h.char({ ...HERO, x, y: 1440, s: 1.7, t, walk: walking ? 2.2 : 0,
          expr: lost ? 'confused' : 'happy', look: lost ? [-0.4, 0.5] : [0, 0],
          arms: lost ? { l: 'think', r: 'down' } : undefined, holdR: PHONE(h) });
        if (t > 1.7) s += h.prop('question', { x: 760, y: 560, s: 1.1 * h.pop(t, 1.7), t });
        s += h.hook('POV : ton téléphone a *disparu*', { t, t0: 0.15 });
        return s;
      },
    },
    { // 2. Gros plan : panique
      dur: 1.5, transition: 'flash',
      draw(t, h) {
        h.camera({ zoom: 2.2, y: 800, shake: h.shakeXY(t, 0.05, 0.6, 24) });
        let s = h.bg('burst', t, { color: '#ffd23f', color2: '#ff9f1c' });
        s += h.fx.speedLines(t, { x: 540, y: 800 });
        s += h.char({ ...HERO, x: 540, y: 1440, s: 1.4, t, expr: 'shocked', arms: 'scared', holdR: PHONE(h) });
        h.ui(h.sfx('QUOI ?!', { t, t0: 0.12, x: 540, y: 420, size: 190 }));
        return s;
      },
    },
    { // 3. Il court partout (le décor défile)
      dur: 2.6, transition: 'whip',
      draw(t, h) {
        let s = h.sky('day') + h.clouds(t, { n: 3, y: 170, spread: 300 });
        s += h.scrollX(h.city(1180, { seed: 3, scale: 0.8, depth: 0.25, colors: ['#b8c6e3', '#c9d4ec', '#a8b8da'], lw: 0.6 }), t, 260);
        s += h.scrollX(h.city(1330, { seed: 8, depth: 0.5 }), t, 700);
        s += h.ground(1440, '#565b6e', { flat: true, depth: 0.95 });
        s += h.fx.actionLines(t, { y: 1000 });
        s += h.char({ ...HERO, x: 500, y: 1440, s: 1.7, t, walk: 3.4, expr: 'scared', lean: 10, holdR: PHONE(h) });
        s += h.fx.dust(t, h.loop(t, 0.3) < 0.5 ? Math.floor(t / 0.3) * 0.3 : 99, { x: 380, y: 1440 });
        s += h.caption('Le bus, la boulangerie, le parc…', { t, t0: 0.3, t1: 2.5, y: h.H * 0.7 }); // sous-titre : calque d'interface
        return s;
      },
    },
    { // 4. Le téléphone sonne... dans sa main
      dur: 3.2, transition: 'zoom',
      draw(t, h) {
        let s = h.bg('city', t);
        const ring = t > 0.35 && t < 1.3, [vx] = ring ? h.shakeXY(t, 0.35, 0.95, 8, 40) : [0];
        const facepalm = t > 1.35;
        s += h.char({ ...HERO, x: 540, y: 1440, s: 1.7, t,
          expr: facepalm ? 'embarrassed' : ring ? 'surprised' : 'sad', look: ring ? [0.6, 0.3] : [0, 0],
          arms: facepalm ? { l: 'facepalm', r: 'down' } : { l: 'down', r: 'give' },
          holdR: h.g(PHONE(h), { x: vx }) });
        const hand = h.last.handR;
        if (ring) s += h.fx.ring(t, 0.35, { x: hand[0], y: hand[1], size: 220 }) + h.fx.ring(t, 0.75, { x: hand[0], y: hand[1], size: 220 });
        if (ring) h.ui(h.sfx('DRIIING', { t, t0: 0.35, x: 600, y: 520, size: 120, dur: 1 }));
        s += h.caption('…il était dans ma *main*.', { t, t0: 1.4, t1: 3.2, y: h.H * 0.7, mode: 'words' });
        if (facepalm) s += h.fx.sparkle(t, { x: h.last.head[0] + 120, y: h.last.head[1] - 100 });
        return s;
      },
    },
  ],
});

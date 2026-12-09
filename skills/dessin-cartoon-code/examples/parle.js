// Exemple 1 : un personnage qui parle face caméra, bouche synchronisée sur la voix off.
// Rendu :  node scripts/render.js examples/parle.js --audio voix.mp3
// Sans audio, la bouche parle « en faux » pendant les intervalles de talk.
const TEXTE = "Tu savais que les *chats* dorment seize heures par jour ? Moi aussi, je veux cette vie !";

scene({
  duration: 'audio', // durée = durée de la voix (sinon 5 s)
  style: 'cartoon',
  draw(t, h) {
    const dur = h.duration();
    // caméra : léger zoom avant continu + petit choc sur le mot clé
    const [sx, sy] = h.shakeXY(t, 2.2, 0.3, 10);
    h.camera({ zoom: h.tween(t, 0, dur, 1.0, 1.12, 'linear'), y: h.H / 2 + 60, shake: [sx, sy] });

    let s = h.bg('room', t, { wall: '#ffd9c2' });
    // le personnage : parle quand la voix parle (talk:true utilise l'audio s'il est fourni)
    const expr = t > 4.2 ? 'excited' : t > 2.2 ? 'surprised' : 'happy';
    s += h.char({
      x: 420, y: 1720, s: 2.0, t, // décalé à gauche : la main tendue reste hors de la colonne de boutons TikTok
      hair: 'curly', hairColor: 'ginger', outfit: 'hoodie', top: 'purple', skin: 'skin2',
      expr, talk: true,
      arms: t > 4.2 ? 'cheer' : t > 2.2 ? { r: 'point', l: 'hips' } : 'idle',
      look: [0, 0],
    });
    // un chat endormi apparaît en « pop » quand on en parle
    const k = h.pop(t, 1.0);
    if (k > 0) s += h.g(h.char({ kind: 'cat', x: 0, y: 0, s: 0.55, t, expr: 'sleepy', shadow: false }) + h.fx.zzz(t, { x: 60, y: -240 }), { x: 810, y: 1520, s: k });

    // accroche en haut (hors zone UI TikTok) et sous-titres calés sur la voix
    s += h.hook('Le savais-tu ?', { t, t0: 0.1, size: 96 });
    s += h.subsAuto(TEXTE, t, { words: 3, y: h.H * 0.7 });
    return s;
  },
});

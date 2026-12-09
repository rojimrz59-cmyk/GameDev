# Dessiner n'importe quoi

La bibliothèque couvre les personnages, 87 objets et 22 décors. Tout le reste se construit avec les chemins `P.*` et les fonctions de rendu stylé (`h.shape`, `h.line`, `h.tube`, `h.flat`, `h.box`, `h.dot`).
Le style s'applique tout seul : un objet dessiné une fois existe dans les 24 styles.

## 1. Méthode en 6 étapes

1. **Silhouette d'abord.** Un dessin cartoon se reconnaît à sa silhouette noire. Choisir l'angle le plus lisible : profil pour une voiture, face pour un visage, trois quarts pour un objet.
2. **Décomposer en formes simples.**
   - cercles et ellipses : têtes, roues, fruits ;
   - capsules et tubes : membres, tiges, câbles ;
   - trapèzes : tours, tasses, robes ;
   - polygones arrondis : carrosseries, toits, rochers ;
   - `P.blob` : buissons, nuages, flaques ;
   - `P.smooth` : tout contour organique.
3. **Empiler du fond vers l'avant.** Ce qui est derrière est dessiné d'abord (aile du fond, queue), puis le corps, puis ce qui est devant (aile avant, bras, visage).
4. **Laisser le style faire les volumes.** Ne pas dessiner les ombres à la main : `h.shape` ajoute l'ombre, le contour et la texture du style. Ajouter seulement les ombres portées (`h.shadow`) et quelques reflets (`h.flat` blanc).
5. **Détails au trait.** `h.line` pour les plis, coutures, fissures, moustaches et bouches. Peu de détails, gros et lisibles sur téléphone.
6. **Animer une ou deux choses.** Roues qui tournent, ailes qui battent, vapeur, clignements. Une image fixe paraît morte sur TikTok.

## 2. Dessiner en repère local

Chaque élément est une fonction qui dessine autour de (0, 0) et renvoie du SVG. On la place avec `h.g` :

```js
function lampadaire(h, t) { /* dessine autour de (0, 0), base au sol en y = 0 */ }
s += h.g(lampadaire(h, t), { x: 200, y: 1440, s: 1.2 });          // posé au sol
s += h.g(lampadaire(h, t), { x: 880, y: 1440, s: 1.2, flip: true });
```

- Convention conseillée : origine au point de contact avec le sol pour ce qui est posé ; au centre pour ce qui flotte ou est tenu.
- Taille de travail : 200 à 600 px. Le contour de `h.shape` suit l'échelle du groupe. Un objet réduit à `s: 0.4` a donc un trait plus fin. Pour garder la même épaisseur, dessiner directement à la bonne taille, ou compenser avec `{ lw: 1 / s }`.
- `h.g(svg, { origin: [ox, oy], r })` fait tourner autour d'un point (charnière d'une porte, pivot d'une aiguille).

## 3. Règles de lisibilité cartoon

- **Formes.** Grosses formes simples, contrastes de taille (grande tête et petit corps, gros nez et petits yeux), angles arrondis.
- **Valeurs et couleurs.**
  - 3 valeurs par élément (clair, moyen, foncé). Le style ajoute la valeur foncée.
  - Sujet saturé, fond plus doux : passer `{ bg: true, depth }` aux formes de décor.
  - Chaque sujet a sa couleur dominante. Éviter deux éléments voisins de la même couleur : ils fusionnent.
- **Exagération.** Une voiture rapide se penche et laisse des traits de vitesse ; un objet lourd s'écrase en tombant ; une émotion passe par les yeux et la bouche (`h.face`).
- **Contour unique.** Pour une forme faite de plusieurs morceaux qui se chevauchent (nuage, bulle, buisson), utiliser `h.shape(d1 + d2 + d3, couleur, { union: true })`. Les traits intérieurs disparaissent.

## 4. Gabarits testés

Ces 4 fonctions ont été rendues et vérifiées dans les styles cartoon, kawaii et crayon. Les copier et les adapter.

### Véhicule : caisse, vitres, roues qui tournent

```js
function voiture(h, t, couleur = 'red') {
  const { P } = h, angle = t * 720; // degrés : 2 tours par seconde
  const roue = (x) => h.g(h.dot(0, 0, 46, '#2b2b33') + h.dot(0, 0, 20, 'silver')
    + h.line(P.line(-20, 0, 20, 0) + P.line(0, -20, 0, 20), { w: 0.7 }), { x, y: 30, r: angle });
  return h.shape(P.roundPoly([[-215, 30], [-205, -45], [-120, -55], [-70, -130], [80, -130], [140, -55], [210, -40], [215, 30]], 26), couleur)
    + h.shape(P.roundPoly([[-55, -62], [-30, -112], [15, -112], [15, -62]], 8), '#bfe8ff', { lw: 0.6 })
    + h.shape(P.roundPoly([[35, -62], [35, -112], [70, -112], [110, -62]], 8), '#bfe8ff', { lw: 0.6 })
    + h.dot(198, -12, 13, 'yellow', { lw: 0.6 })
    + roue(-125) + roue(130);
}
// s += h.g(voiture(h, t), { x: h.tween(t, 0, 2, -300, 1400), y: 1400 }) + h.fx.actionLines(t, { y: 1350 });
```

### Créature : petit dragon (queue, ailes qui battent, ventre, visage)

```js
function dragon(h, t, couleur = 'green') {
  const { P } = h, bat = h.osc(t, 2.2, 22);
  const aile = (sd) => h.g(h.shape(P.roundPoly([[0, 0], [70, -150], [120, -60], [160, -110], [170, 10]], 14), 'teal'),
    { x: sd * 50, y: -150, flip: sd < 0, r: sd * -bat });
  return aile(-1)                                                                    // aile du fond
    + h.tube(P.through(60, -30, 170, 10, 230, -80), couleur, 40)                     // queue
    + h.shape(P.poly([[215, -95], [262, -110], [240, -60]]), 'orange')               // pointe de la queue
    + h.shape(P.ell(0, -90, 115, 120), couleur) + h.shape(P.ell(0, -60, 70, 75), 'yellow', { lw: 0.6 }) // corps, ventre
    + aile(1)                                                                        // aile de devant
    + h.shape(P.poly([[-55, -205], [-35, -255], [-15, -205]]), 'orange') + h.shape(P.poly([[15, -205], [35, -255], [55, -205]]), 'orange') // cornes
    + h.face({ x: 0, y: -150, R: 70, expr: 'happy', t })                             // visage complet (yeux, bouche, clignements)
    + h.shape(P.ell(-45, 25, 38, 22), couleur) + h.shape(P.ell(45, 25, 38, 22), couleur); // pieds
}
```

### Objet vivant : tasse kawaii avec vapeur

```js
function tasse(h, t) {
  const { P } = h; let s = '';
  for (let i = 0; i < 3; i++) { // vapeur : trois traits qui montent et s'effacent en boucle
    const x = -40 + i * 40, k = h.loop(t + i * 0.4, 1.6);
    s += h.line(P.smooth([[x, -150], [x + 14, -185], [x - 14, -220], [x, -255]], false), { w: 1.1, opacity: h.n(0.8 * (1 - k)) });
  }
  return s + h.tube(P.arc(100, -55, 52, -70, 80), 'white', 24)   // anse
    + h.shape(P.trap(0, -130, 220, 170, 200, 26), 'white')       // tasse (trapèze arrondi)
    + h.shape(P.ell(0, -128, 104, 20), '#7a4a2a', { lw: 0.6 })   // café
    + h.face({ x: 0, y: -40, R: 75, expr: 'happy', t, eyes: 'kawaii', blush: true });
}
```

`h.face` marche sur n'importe quoi : soleil, nuage, croissant, téléphone, planète. Elle dessine yeux, sourcils, bouche, joues, et prend en charge `talk` (synchro labiale) et les clignements.

### Bâtiment : immeuble aux fenêtres qui s'allument

```js
function immeuble(h, t, w = 260, hh = 620, couleur = '#7d8fb3') { // origine : pied de l'immeuble
  let s = h.box(-w / 2, -hh, w, hh, 10, couleur);
  for (let r = 0; r < Math.floor((hh - 160) / 70); r++) for (let c = 0; c < Math.floor((w - 40) / 60); c++) {
    const on = h.hash(r * 7 + c * 13 + Math.floor(t * 2)) > 0.5; // hasard déterministe, change 2 fois par seconde
    s += h.box(-w / 2 + 30 + c * 60, -hh + 40 + r * 70, 36, 44, 6, on ? '#ffe680' : '#3d4a6b', { lw: 0.5, shade: false });
  }
  return s + h.box(-40, -110, 80, 110, 10, '#5b4636'); // porte
}
```

Exemple complet d'un sujet entier (phare, faisceau tournant, mer, bateau, mouettes) : `examples/dessin-libre.js`.

## 5. Recettes rapides

| Sujet | Construction |
|---|---|
| Arbre stylisé | `h.tube` pour le tronc, `h.shape(P.blob(...), 'green')` pour 2 ou 3 boules de feuillage, avec `union: true` |
| Rocher | `P.blob(cx, cy, r, 7, 0.2, seed, ry)` gris, avec `depth` s'il est au fond |
| Flaque, ombre | `h.flat(P.ell(...), couleur, { opacity: 0.3 })` |
| Montagne | `P.roundPoly` triangulaire + calotte de neige blanche ; ou `h.mountains` |
| Eau, vagues | `h.water(y, t)`, ou des `h.line(P.wave(x0, x1, y, amp, len, t * 2))` superposées |
| Feu, magie | `h.fx.fire`, `h.fx.glow`, `h.fx.sparkle` ; `P.drop` pour une flamme stylisée |
| Lumière | `h.fx.glow(x, y, r, couleur)` ; faisceau : triangle rempli d'un `linearGradient` (voir `examples/dessin-libre.js`) |
| Ciel sur mesure | `h.sky(['#couleur haut', '#couleur milieu', '#couleur bas'])` |
| Écran (téléphone, TV) | `h.prop('phone', { screen: svg })`, où `svg` est dessiné dans le repère du téléphone : l'écran va de x = -48 à 48 et de y = -90 à 78 (à `s: 1`) |
| Texte dans le décor | `h.prop('sign', { text: 'OUVERT' })`, `h.prop('board', { text: '2 + 2 = 5' })`, ou `h.text(..., { kind: 'small' })` |
| Carte, schéma | `h.line` pour les routes, `h.dot` pour les points, `h.label(texte, { to: [x, y] })` pour légender |
| Foule | Boucle sur `h.char({ seed: i, hair: ..., top: ... })` à des x et des échelles différents. Les plus petits en premier (au fond) |

## 6. Pièges

- **Ordre.** Une forme dessinée après en recouvre une autre. Le visage passe après la tête ; l'aile du fond avant le corps.
- **Formes de décor.** Leur passer `{ bg: true, depth: 0..1 }` (0 = lointain). Les styles silhouette, craie et blueprint les traitent à part.
- **Couleurs.** Toujours par `h.shape(..., couleur)` ou `h.c(couleur)`, jamais de `fill="#..."` écrit à la main, sinon le style (palette pixel, sépia, gris manga) ne s'applique pas. Les SVG bruts restent possibles pour la lumière et les dégradés.
- **Hasard.** `h.rand(seed)` ou `h.hash(n)`, jamais `Math.random()`.
- **Performance.** Plusieurs milliers de formes par image restent rapides. Éviter les filtres SVG lourds dans les boucles (flou sur des centaines d'éléments).

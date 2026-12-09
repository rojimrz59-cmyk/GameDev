# Référence de l'API

Sommaire :
1. Scène et rendu
2. Repères et conventions
3. Personnages : `h.char`, `h.face`, `h.stick`, `h.last`
4. Objets : `h.prop`
5. Décors : `h.bg` et briques
6. Effets : `h.fx`
7. Textes
8. Caméra, calques, plans
9. Temps et mouvement
10. Couleurs
11. Formes et rendu stylé : `P.*`, `h.shape`, etc.
12. Audio et synchro labiale
13. Ligne de commande

---

## 1. Scène et rendu

```js
scene({
  style: 'cartoon',          // id de style, ou objet { base: 'anime', ...surcharges } (voir styles.md)
  duration: 6,               // secondes ; 'audio' = durée du fichier --audio ; défaut 5 (ou durée de l'audio)
  size: [1080, 1920],        // facultatif ; --size le remplace
  draw(t, h) { return '...svg...'; },   // un seul plan
  // ou plusieurs plans :
  shots: [{ dur: 2, transition: 'fade', trDur: 0.35, style: 'pixel', draw(t, h, T) {...} }],
});
```

- `draw` est appelé pour chaque image. `t` est le temps du plan en secondes, `T` le temps global. La fonction renvoie une chaîne SVG.
- Le fichier est exécuté dans le navigateur. `h` est aussi global (`window.h`). Pas de `require`. `h.data` contient le JSON passé avec `--data`.
- Durée totale : `h.duration()`. Image courante : `h.frame`. Images par seconde : `h.fps`.

## 2. Repères et conventions

- Le cadre fait 1080 × 1920 (`h.W`, `h.H`). L'origine est en haut à gauche, y vers le bas, les angles en degrés.
- Le sol des décors est vers y = 1420 à 1470 (`h.GROUND_Y = 1440`). Les décors débordent de 420 px autour du cadre, pour permettre les mouvements de caméra.
- L'origine d'un personnage est le milieu de ses pieds. Avec `s: 1`, un humain `normal` mesure environ 560 px, un `chibi` environ 470 px.
- `h.g(svg, { x, y, s, sx, sy, r, o, flip, origin: [ox, oy], filter, clip })` : groupe transformé. `o` est l'opacité. `flip: true` donne un miroir horizontal. `r` et `s` s'appliquent autour de `origin`, qui vaut (0, 0) par défaut, c'est-à-dire l'origine locale.
- `h.at(x, y, svg)` est un raccourci de translation.
- Hasard déterministe : `const r = h.rand(42); r()` renvoie une valeur dans [0, 1[. Bruit lisse : `h.noise(x, seed)` dans [-1, 1]. Ne jamais utiliser `Math.random()`.

## 3. Personnages

### `h.char(o)` (alias `h.person(o)`, `h.animal(kind, o)`)

**Placement**

| Option | Valeurs |
|---|---|
| `x, y, s, t, seed` | Position des pieds, échelle, temps (toujours passer `t`). `seed` décale seulement les clignements et le balancement ; l'apparence vient des options ou de `h.look` |
| `flip` | Regarde vers la gauche |
| `sx, sy, r, o` | Écrasement ou étirement, rotation, opacité |
| `lean`, `tilt` | Inclinaison du corps (degrés), inclinaison de la tête |
| `shadow` | `false` pour retirer l'ombre au sol |
| `sticker` | Liseré blanc d'autocollant |

**Espèce et corps**

| Option | Valeurs |
|---|---|
| `kind` | human, cat, dog, bunny, bear, panda, fox, pig, mouse, frog, chick, penguin, blob, ghost, monster, robot |
| `body` | chibi, normal, tall. Le défaut dépend du style (chibi en kawaii, tall en anime). Ajustements fins avec `bodyOpts: { R, tH, legL, a1, a2, armW... }` |
| `thin` | Membres fins |

**Visage**

| Option | Valeurs |
|---|---|
| `expr` | neutral, happy, smile, laugh, excited, sad, cry, angry, furious, surprised, shocked, scared, love, smug, wink, sleepy, thinking, confused, dizzy, ko, disgusted, embarrassed, determined, crazy |
| `eyes` | cartoon, kawaii, anime, dot, pie, googly, bead, robot, none. Le défaut dépend du style |
| `look` | `[x, y]` dans [-1, 1] : direction du regard |
| `blink` | `false` pour ne pas cligner. Les clignements sont automatiques |
| `talk` | `true` (suit la voix `--audio`, sinon des syllabes simulées), un nombre de 0 à 1, ou `[[t0, t1], ...]` (parle seulement dans ces intervalles) |
| `turn` | -1 à 1 : trois quarts ou profil |
| `eyeColor, blush, nose, mouth, brows` | `nose` : none, tiny, arc, button, ball |

**Apparence**

| Option | Valeurs |
|---|---|
| `skin` | skin1 (clair) à skin6 (foncé), ou toute couleur |
| `hair` | short, spiky, bob, long, ponytail, bun, pigtails, curly, afro, mohawk, buzz, side, bald, hijab, none |
| `hairColor` | Couleur. Noms utiles : blond, ginger (roux), chestnut, darkhair, blackhair, grayhair |
| `outfit` | tee, tank, hoodie, jacket, suit, coat, dress, overalls, none. Alias : tshirt, robe, sweat, veste, costume, manteau, salopette |
| `top, bottom, shoes` | Couleurs du haut, du bas, des chaussures. Avec `shorts: true` ou `skirt: true`, le bas devient un short ou une jupe. Pour un costume, `inner` (chemise) |
| `print`, `printColor` | Texte imprimé sur le haut (« A », « 42 », « ★ ») et sa couleur |
| `tie, chain` | Cravate (couleur), chaîne |
| `hat` | cap, beanie, crown, top, party, cowboy, chef, helmet, bow, headphones, santa, witch, halo, catears, grad, flower. Couleur : `hatColor` |
| `glasses` | true (carrées), 'round', 'sun' (solaires), 'heart', 'star' |
| `beard` | true ou 'full', 'stubble', 'mustache', 'goatee'. Couleur : `beardColor` (sinon celle des cheveux) |
| `cape, scarf, backpack` | Couleur (true = couleur par défaut) |
| `gloves` | Gants blancs façon 1930 |

**Pose et mouvement**

`arms` accepte :
- un nom de pose : idle, down, wave, up, hi, cheer, point, pointUp, hips, think, shrug, cross, hold, holdUp, facepalm, clap, flex, fist, phone, selfie, scared, hug, heart, salute, give, pray, dance, run, walk. Alias français : salut, victoire, montre, mains_hanches, réfléchit...
- un objet `{ l: 'hips', r: 'point' }`. Les poses à un seul bras (wave, point, pointUp, think, facepalm, fist, phone, selfie, salute, give) se font du côté demandé ;
- un angle `[épaule, coude, main]`, avec main = 'open', 'fist' ou 'point'. L'épaule vaut 0 bras le long du corps, 90 à l'horizontale vers l'extérieur, 180 vers le haut ; une valeur négative croise devant le corps.

Pour la droite et la gauche, `r` est le bras situé à droite de l'écran.

| Option | Effet |
|---|---|
| `walk` | Pas par seconde (environ 2 pour marcher, plus de 3 pour courir). Les bras suivent sauf si `arms` est donné |
| `run` | Force la course |
| `legs` | stand, walk, run, sit, jump |
| `phase` | Décalage du cycle de marche |
| `hop` | Écrasement de saut (0 à 1). Voir `h.jump` |
| `holdR`, `holdL` | SVG placé dans la main, en coordonnées du personnage, par exemple `h.prop('coffee', { s: 0.45 })`. `hold` : objet tenu à deux mains |
| `extras` | SVG ajouté en coordonnées locales, au-dessus de tout |

### `h.look(seed, o)` : apparence variée et reproductible

Renvoie `{ hair, hairColor, skin, top, bottom, outfit, seed }`, avec parfois `beard`, `glasses` ou `hat`. La même graine donne toujours le même personnage. Pour une foule, des figurants ou un casting : `h.char({ ...h.look(3), x, y, s, t })`.
- `h.look(5, { fem: true })` : coiffures et tenues plutôt féminines ; `fem: false` l'inverse.
- Les options passées en second argument gagnent : `h.look(5, { top: 'red' })`.

### `h.last` (rempli après chaque `h.char`)

`{ x, y, s, R, head: [x, y], top: [x, y], mouth: [x, y], handR: [x, y], handL: [x, y], height }` en coordonnées écran.
Sert à accrocher une bulle (`h.say(h.last, ...)`), un objet, une larme, des étoiles ou un effet au bon endroit, même quand le personnage bouge.

### `h.face(o)`

Visage seul, à poser sur n'importe quoi (un soleil, une tasse, une voiture) : `{ x, y, R, expr, eyes, look, blink, talk, turn, skin, eyeColor, blush, nose, t, seed }`.
Exemple : `h.face({ x: 540, y: 900, R: 120, expr: 'happy', t })` sur un rond jaune.

### `h.stick(o)`

Bonhomme bâton : `{ x, y, s, t, walk, arms, expr, eyes, look, talk, hat, hatColor, color, headColor, holdR, flip, hop }`.

## 4. Objets : `h.prop(nom, o)`

Options communes : `x, y, s, r, flip, o, t, color, color2, wobble` (balancement), `sticker: false`.
Le point d'ancrage est à peu près le centre de l'objet. Pour tree, pine, palm et sign, la base est 160 à 220 px sous l'ancrage à `s: 1` : poser un arbre au sol avec `y: sol - 170 * s`.

| Objet | Options propres |
|---|---|
| phone, laptop, tv | `screen` : SVG dessiné sur l'écran |
| book | `text` |
| money, coin, moneybag | `symbol` (€ par défaut) |
| balloon, tree | `seed` |
| lightbulb | `on` |
| lock | `open` |
| clock | `speed` |
| alarm | `ring` |
| car | `moving`, `spin` |
| sign, board | `text`, `size` |
| arrow | `dir` |
| guitar, sword | `r` |
| poop, ghostprop | `expr` |
| dice | `n` |
| envelope | `badge` |
| battery | `level` |
| cloud | `w`, `hh`, `seed` |
| sun | `expr`, `face` |
| moon | `full` |
| chart | `down`, `k` (0 à 1, animation) |
| emoji | `expr`, `eyes`, `talk`, `blink` |
| window | `sky` |

Liste complète, sans options propres pour les autres : phone, laptop, tv, coffee, cup, burger, pizza, fries, donut, cake, icecream, apple, banana, carrot, bottle, book, openbook, pencil, money, coin, moneybag, gift, balloon, heart, star, lightbulb, bomb, fire, trophy, medal, key, lock, clock, alarm, umbrella, car, rocket, plane, house, tree, pine, palm, flower, cactus, sign, arrow, table, chair, mic, guitar, camera, gamepad, sword, potion, skull, poop, dice, ball, basketball, envelope, check, cross, question, exclaim, magnifier, battery, cloud, sun, moon, snowflake, rainbow, lightning, diamond, crown, paper, chart, emoji, speaker, bed, door, window, frame, plant, lamp, board, ufo, ghostprop.

Alias français : téléphone, ordi, café, frites, gâteau, glace, pomme, billet, cadeau, cœur, étoile, ampoule, bombe, feu, trophée, clé, horloge, réveil, voiture, fusée, avion, maison, arbre, fleur, panneau, flèche, micro, épée, crâne, loupe, nuage, soleil, lune, éclair, diamant, couronne, lit, porte, fenêtre, plante, lampe, tableau, ovni...

Un nom inconnu affiche un avertissement `[scène]` et ne dessine rien.

## 5. Décors

`h.bg(nom, t, o)` : décor plein cadre.

| Décor | Options |
|---|---|
| park | `sky` |
| city, street | `night: true`, `sky` |
| night, beach, space, snow, sunset, underwater | Aucune |
| room | `wall`, `floorColor`, `floor` (y), `wallpaper: false` |
| bedroom | Comme room, avec un lit |
| classroom | `text` (écrit au tableau) |
| kitchen, office | Aucune |
| forest, desert, mountains | `sky` |
| stage | `color` (rideaux) |
| studio | `color`, `color2` : fond dégradé radial, idéal face caméra |
| burst | `color`, `color2`, `speed`, `x`, `y` : rayons de comics |
| gradient | `colors: ['#..', '#..']` |
| plain | `color` |

`o.keep: true` garde le décor en `--transparent` ou `--greenscreen`.

**Briques, à combiner pour un décor sur mesure** (les y sont des hauteurs de ligne d'horizon) :
- `h.sky(kind | [couleurs])` : day, morning, sunset, night, dawn, storm, synth, bokashi, space, underwater, studio, pink, mint, lilac, white
- `h.sunDisk(x, y, r, { color })`
- `h.clouds(t, { n, y, spread, speed, seed })`
- `h.stars(t, { n, ymax, seed })`
- `h.mountains(y, couleur, { seed, n, height, snow, depth })`
- `h.hills(y, couleur, { seed, n, amp, depth })`
- `h.city(y, { seed, scale, night, colors, depth, lw })`
- `h.trees(y, { n, s, seed, kind: 'pine', color })`
- `h.ground(y, couleur, { flat, depth })`
- `h.water(y, t, { color })`
- `h.rain(t, { n, speed })`, `h.snow(t, { n })`
- `h.floorRoom({ wall, floorColor, floor, wallpaper })`
- `h.burst(t, o)`

`depth` (0 = lointain, 1 = proche) sert aux styles qui assombrissent ou éclaircissent selon la distance, comme silhouette.
Pour un décor qui défile sans fin : `h.scrollX(h.city(1330, { seed: 8 }), t, 700)`.

## 6. Effets : `h.fx`

| Appel | Effet |
|---|---|
| `speedLines(t, { x, y, n, r, color })` | Lignes de concentration (choc, révélation) |
| `actionLines(t, { y, n, spread, dir })` | Traits de vitesse horizontaux |
| `boom(t, t0, { x, y, size, dur })` | Explosion |
| `poof(t, t0, { x, y, size, color, dur })` | Nuage d'apparition ou de disparition |
| `impact(t, t0, { x, y, size, color, dur })` | Étoile d'impact |
| `ring(t, t0, { x, y, size, dur, color })` | Onde circulaire (sonnerie, choc) |
| `sparkle(t, { x, y, n, r, color, seed })` | Scintillements |
| `confetti(t, { t0, n, colors, seed })` | Confettis |
| `rainOf(t, 'money', { t0, n, seed })` | Pluie d'objets (n'importe quel nom de `h.prop`) |
| `hearts(t, { x, y, n, color })` | Cœurs qui montent |
| `dust(t, t0, { x, y, color, dur })` | Poussière au sol (atterrissage, démarrage) |
| `splash(t, t0, { x, y, color, dur })` | Éclaboussure |
| `fire(t, { x, y, s })` | Flamme animée |
| `glow(x, y, r, couleur, a)` | Halo lumineux |
| `flash(t, t0, dur, couleur)` | Flash plein écran |
| `shadowOverlay(a)` | Assombrit tout le cadre |
| `spotlight(x, y, r, a)` | Projecteur : noir autour d'un cercle |
| `motion(svg, t, { n, dx, dy })` | Images fantômes de mouvement |
| `zzz(t, { x, y })` | Ronflements |

Les effets à `t0` n'affichent rien hors de leur fenêtre `[t0, t0 + dur]`.

## 7. Textes

Dans tous les textes, `*mot*` passe le mot en couleur d'accent. Les polices viennent du style (titre, texte, onomatopée). Sur plusieurs lignes, les lignes sont équilibrées (pas de mot seul en dernière ligne) ; `balance: false` garde le remplissage glouton.

- **`h.hook(texte, { t, t0, size, y, color, anim })`** : accroche en haut, à y = 0,17 × H, 92 px, deux lignes au plus (la taille se réduit au besoin). Placée sur le calque d'interface.
- **`h.title(texte, o)`** : titre animé.
  - `anim` : pop, drop, slide, zoom, type, wave, bounce, shake, words, none.
  - Options : `t, t0, out` (instant de disparition), `dur, x, y, size, color, hl, stroke, sw, maxW, fit` (nombre de lignes maximal), `upper, kind` ('title', 'caption', 'sfx', 'small'), `ui`.
- **`h.text(texte, o)`** : texte fixe. Options : `x, y, size, font, color, stroke, sw, align` ('middle', 'start', 'end'), `maxW, lh, r, box` (fond), `shadow`.
- **`h.caption(texte, { t, t0, t1, y, mode, upper, box, boxColor, size, hold })`** : sous-titre.
  - `mode` : karaoke (mot courant surligné, par défaut), words (les mots apparaissent un à un, 0,22 s par mot au plus, phrase complète dès 70 % de la durée ; `wps` = mots par seconde), pop (bloc entier).
  - Majuscules par défaut. Calque d'interface.
- **`h.captions([[t0, t1, 'texte'], ...], t, o)`** : suite de sous-titres.
- **`h.subsAuto(texte, t, { words: 3, y, threshold, mode })`** : découpe le texte en morceaux de 2 à 4 mots (coupure aux fins de phrase et aux virgules) et les répartit sur les passages parlés de la voix (`--audio`), ou sur toute la durée sans audio. Le dernier morceau reste affiché jusqu'à la fin.
- **`h.bubble(texte, o)`** : bulle de dialogue.
  - Options : `x, y, to: [x, y]` (pointe), `kind` (speech, thought, shout, whisper, box), `size` (62 par défaut), `maxW` (640), `t, t0, t1` (fin), `type: true` (machine à écrire), `color, textColor`.
- **`h.say(h.last, texte, o)`** : bulle placée au-dessus de la tête du personnage, côté centre de l'écran ; la pointe s'arrête au bord de la tête. `side: -1 | 1` force le côté, `x, y` forcent la position. Accepte les options de `h.bubble`.
  - Elle évite les bulles et le hook déjà dessinés dans le plan et affichés aux mêmes instants, ainsi que les zones des boutons et de la légende TikTok : autre côté, plus haut, puis à côté de la tête. Le calcul tient compte du zoom de la caméra. Dessiner donc le hook avant les bulles.
  - Sans place libre, la console affiche « Chevauchement : … » pendant le rendu. Corriger : texte plus court (8 mots au plus par bulle), personnage plus bas ou plus petit, hook déplacé (`y`) ou bulle placée avec `x, y`.
- **`h.sfx(texte, { x, y, t, t0, dur, size, color, color2, burst, r })`** : onomatopée (« BOUM ! ») avec rebond, secousse et éclat.
- **`h.counter(t, { from, to, t0, t1, prefix, suffix, decimals, x, y, size })`** : compteur animé (« 0 → 1 000 000 € »).
- **`h.label(texte, { x, y, size, color, textColor, to: [x, y] })`** : étiquette en pilule, avec une flèche courbe si `to` est donné.
- **`h.progress(t, { color, y })`** : barre de progression en haut.
- **`h.emoji('😂', { x, y, size })`** : seulement si une police emoji est installée sur la machine de rendu.

## 8. Caméra, calques, plans

- **`h.camera({ x, y, zoom, rot, shake: [dx, dy] })`** : à appeler au début de `draw`. `x, y` est le point visé au centre de l'écran.
  - Zoom lent : `zoom: h.tween(t, 0, dur, 1, 1.12)`.
  - Choc : `shake: h.shakeXY(t, 2.0, 0.4, 20)`.
- **`h.layer(p, svg)`** : parallaxe. `p = 0` reste fixe à l'écran (ciel lointain), `p = 1` suit le monde (défaut), `p > 1` passe au premier plan et bouge plus vite.
- **`h.ui(svg)`** : calque d'interface, net, au-dessus de tout, hors caméra et hors filtres de style. Renvoie `''`.
- **Plans** : `shots: [{ dur, transition, trDur, style, draw }]`.
  - Transitions : cut, fade, flash, dip, slide, whip, zoom, iris, wipe, spin.
  - `h.shot` donne l'indice du plan courant.
  - Chaque plan peut avoir son `style`.

## 9. Temps et mouvement

| Fonction | Rôle |
|---|---|
| `h.tween(t, t0, t1, a, b, ease)` | Interpole a vers b (nombres, tableaux `[x, y]` ou couleurs) |
| `h.k(t, t0, t1, ease)` | Progression de 0 à 1 |
| `h.keys(t, [[0, v0], [1.2, v1, 'out'], [2, v2]])` | Images clés. L'ease d'un segment est donné sur sa clé d'arrivée |
| `h.pop(t, t0, dur)` | 0 → 1 avec dépassement : échelle d'apparition |
| `h.fade(t, t0, t1)` | Fondu de 0 à 1 |
| `h.inout(t, t0, t1, d)` | Monte, tient, redescend : visible entre t0 et t1 |
| `h.jump(t, t0, dur, hauteur)` | Renvoie `{ y, sx, sy }` : saut avec anticipation et écrasement |
| `h.osc(t, freq, amp, phase)` | Sinusoïde |
| `h.pulse(t, freq, a, b)` | Oscille entre a et b |
| `h.wiggle(t, freq, amp, seed)` | Tremblement organique |
| `h.loop(t, période)` | Dent de scie de 0 à 1 |
| `h.shakeXY(t, t0, dur, amp)` | Secousse amortie `[dx, dy]` |
| `h.along([[x, y], ...], k)` | Position sur un trajet : renvoie `[x, y, angle]` pour k de 0 à 1 |
| `h.stepT(t, fps)` | Temps en paliers, pour une animation saccadée |

Eases (`h.ease`) : linear, in, out, inOut, sine, smooth, expo, back, backIn, elastic, bounce, spring.

## 10. Couleurs

- Tout endroit qui attend une couleur accepte :
  - `#rgb` ou `#rrggbb`, `rgb()` ;
  - un nom de la palette : red, orange, yellow, lime, green, darkgreen, teal, cyan, blue, navy, purple, violet, pink, magenta, brown, tan, beige, cream, white, black, gray, gold, silver, sky, grass, water, wood, sand, jeans, coral, mint, lavender, peach, maroon, khaki, olive ;
  - un nom français : rouge, bleu, vert, jaune, rose, noir, blanc, gris, marron, roux, blonde, châtain, marine, bordeaux, kaki ;
  - un nom CSS (salmon, hotpink...).
- Le style transforme chaque couleur : palette pixel, gris manga, sépia rubber hose, noir silhouette.
- Outils :
  - `h.c(col)` : couleur finale selon le style ;
  - `h.lighten(c, k)`, `h.darken(c, k)`, `h.cmix(a, b, k)`, `h.saturate(c, k)`, `h.hueShift(c, deg)`, `h.rgba(c, a)` ;
  - dégradés : `h.grad(c1, c2, { angle })`, `h.radial(c1, c2, { a })` (renvoient `url(#...)`) ;
  - motifs : `h.pat.stripes(c1, c2, { w, angle })`, `h.pat.polka`, `h.pat.dots`, `h.pat.checker`, `h.pat.hatch`.

## 11. Formes et rendu stylé

Les chemins `P.*` renvoient l'attribut `d` d'un `<path>`. On peut les concaténer pour une forme en plusieurs morceaux.

| Chemin | Rôle |
|---|---|
| `P.circle(cx, cy, r)`, `P.ell(cx, cy, rx, ry)` | Cercle, ellipse |
| `P.rect(x, y, w, h, r)`, `P.crect(cx, cy, w, h, r)` | Rectangle (centré pour `crect`) |
| `P.poly([[x, y], ...], fermé)` | Polygone |
| `P.roundPoly(pts, r)` | Polygone aux coins arrondis |
| `P.smooth(pts, fermé, tension)` | Courbe lisse passant par les points |
| `P.blob(cx, cy, r, n, wob, seed, ry)` | Forme organique |
| `P.star(cx, cy, R, r, n)`, `P.burst(cx, cy, R, r, n, seed)` | Étoile, éclat |
| `P.heart(cx, cy, s)`, `P.drop(cx, cy, s)`, `P.cloud(cx, cy, w, h, seed)`, `P.moon(cx, cy, r, k)` | Formes toutes faites |
| `P.capsule(x1, y1, x2, y2, r)` | Gélule |
| `P.trap(cx, top, wTop, wBot, h, r)` | Trapèze arrondi |
| `P.arc(cx, cy, r, a0, a1)` | Arc |
| `P.line(x1, y1, x2, y2)` | Segment |
| `P.curve(x1, y1, cx, cy, x2, y2)`, `P.through(x1, y1, mx, my, x2, y2)` | Courbe (`through` passe par le point du milieu) |
| `P.wave(x0, x1, y, amp, len, phase)`, `P.zigzag`, `P.spiral` | Lignes décoratives |

Rendu, qui suit toujours le style courant :

| Fonction | Rendu |
|---|---|
| `h.shape(d, couleur, o)` | Forme pleine : contour, remplissage, ombrage, texture |
| `h.line(d, { w, color, opacity, dash })` | Trait d'encre (détails, bouches, plis) |
| `h.tube(d, couleur, épaisseur)` | Tuyau contouré (bras, tiges, queues, câbles) |
| `h.flat(d, couleur, { opacity })` | Aplat sans contour (reflets, joues, ombres) |
| `h.box(x, y, w, h, r, couleur)`, `h.dot(x, y, r, couleur)`, `h.ellipse(x, y, rx, ry, couleur)` | Raccourcis |
| `h.shadow(x, y, largeur)` | Ombre portée au sol |
| `h.sticker(svg)` | Liseré blanc d'autocollant |

Options de `h.shape` :
- `lw` : facteur d'épaisseur du contour, 0 pour aucun ;
- `line: false` : sans contour ;
- `shade: false` : sans ombre ;
- `union: true` : un seul contour pour plusieurs morceaux qui se chevauchent ;
- `bg: true, depth` : forme de décor ;
- `ui: true` : couleur non transformée par le style.

## 12. Audio et synchro labiale

- `--audio voix.mp3` (tout format lu par ffmpeg) calcule l'enveloppe de la voix image par image, puis ajoute le son au MP4.
- `h.voice(t)` donne le volume de 0 à 1. `talk: true` ouvre la bouche selon la voix et la ferme dans les silences.
- Plusieurs personnages : donner `talk` sous forme d'intervalles `[[0, 2.1], [4, 5.5]]` à chacun, selon qui parle.
- `duration: 'audio'` cale la durée de la scène sur la voix.
- Sous-titres : `h.subsAuto(texte, t)` répartit le texte sur les passages parlés, sans transcription. Pour un calage exact au mot près, écrire les instants avec `h.captions([[t0, t1, 'texte'], ...], t)`.

## 13. Ligne de commande

```
node scripts/render.js <scene.js> [options]
  -o, --out <fichier>    .mp4 (défaut) .mov .webm .gif .png
  --still <t[,t2...]>    image(s) PNG aux instants donnés
  --sheet [n]            planche de n images (défaut 12)
  --gallery [ids|all]    la même image dans plusieurs styles ; --still choisit l'instant
  --gif                  GIF en plus (15 i/s, 540 px)
  --style <id>           force un style ; --styles liste les styles
  --audio <fichier>      voix ou musique : synchro labiale + piste son
  --fps <n>              images par seconde (défaut 30)
  --size <WxH|vertical|square|landscape>
  --from <s> --to <s>    extrait
  --scale <k>            résolution réduite (aperçu)
  --workers <n>          navigateurs en parallèle (défaut : min(4, cœurs))
  --transparent          fond transparent (.mov ProRes 4444, .webm VP9, .png)
  --greenscreen          fond vert #00ff00
  --guides               zones cachées par l'interface TikTok
  --crf <n>              qualité x264 (défaut 18)
  --data <json|fichier>  données pour h.data
  --keep                 garde les images intermédiaires
  --no-sheet             pas de planche de contrôle après la vidéo
  --check                vérifie l'installation
```

Codes de sortie : 2 = Playwright ou Chromium manquant, 3 = audio illisible, 4 = scène invalide, 5 = erreur JS dans `draw` (l'instant `t` est affiché).

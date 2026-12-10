---
name: dessin-cartoon-code
description: >-
  Dessine n'importe quoi en code (SVG vectoriel) et l'anime en vidéo cartoon verticale pour TikTok, Reels et Shorts (MP4 1080x1920, PNG, GIF, fond transparent ou vert), dans 24 styles (cartoon TV, anime, manga, kawaii, comics, pixel art, crayon d'enfant, aquarelle, croquis, craie, néon, pâte à modeler, papier découpé, rubber hose 1930, silhouette, gravure, estampe, meme MS Paint...). Personnages paramétrables (humains, animaux, créatures) avec expressions, poses, marche, synchro labiale sur une voix off, 87 objets, 22 décors, effets, accroches, sous-titres karaoké, bulles. Utilise ce skill dès que l'utilisateur veut un dessin, une illustration, un personnage, une mascotte, une scène, un dessin animé, une animation, une vidéo cartoon, un short animé, un sticker ou un meme dessiné, ou dit « dessine-moi », même sans parler de code ni de TikTok. En anglais : draw anything with code, 2D cartoon animation, animated TikTok video, character lip sync, many art styles.
compatibility: Node 16+, Playwright avec Chromium (ou Chrome via CHROME_PATH), ffmpeg pour la vidéo, l'audio et le GIF.
---

# Dessin cartoon par code → vidéos TikTok

Une scène est un fichier JavaScript qui renvoie du SVG pour chaque instant `t`.
`scripts/render.js` l'affiche dans Chromium sans écran, capture chaque image et encode le MP4 avec ffmpeg (environ 35 images/s sur 4 cœurs en style cartoon : une vidéo de 15 s se rend en 15 à 20 s ; aquarelle et craie, environ 2 fois plus lents).
Le **style** (24 au choix) change le rendu de toutes les formes (contour, remplissage, ombres, textures, police, saccade) sans toucher au code de la scène.

`SKILL` désigne ci-dessous le dossier de ce skill (celui qui contient ce fichier).

## 0. Vérifier l'outil (une fois par environnement)

```bash
node "$SKILL/scripts/render.js" --check
```

S'il manque quelque chose : `npm i -g playwright && npx playwright install chromium`, ffmpeg via le gestionnaire de paquets, ou `CHROME_PATH=/chemin/vers/chrome`.
Sans navigateur possible, voir « Repli » en fin de fichier.

## 1. Déroulé

1. **Cadrer sans interroger.** Sujet ou histoire, durée, style, voix off fournie ou non, texte à l'écran, format (vertical par défaut). Ce qui n'est pas précisé : choisir une valeur sensée et l'annoncer en une ligne (« style cartoon, 12 s, sous-titres auto »). Une question seulement si un choix change tout (par exemple : y a-t-il une voix off à synchroniser ?).
2. **Écrire la scène** dans le dossier de travail de l'utilisateur (par exemple `cartoon/ma-scene.js`), en partant de l'exemple le plus proche (section 2). Les noms de couleurs, objets, poses et styles acceptent souvent le français (`top: 'rouge'`, `h.prop('fusée')`, `arms: 'salut'`).
3. **Aperçu rapide**, puis **regarder l'image** (outil de lecture d'image) : `node "$SKILL/scripts/render.js" scene.js --sheet 12` produit une planche de 12 images en quelques secondes. Pour un détail : `--still 2.5`. Pour les zones cachées par TikTok : `--guides`. Pour comparer des styles : `--gallery all --still 2`.
4. **Corriger** avec la check-list (section 6) jusqu'à une planche propre. Ne jamais livrer sans avoir regardé au moins une planche.
5. **Rendu final** : `node "$SKILL/scripts/render.js" scene.js -o sortie.mp4` (ajouter `--audio voix.mp3` s'il y a une voix). Une planche de contrôle `sortie_sheet.jpg` est produite avec la vidéo : la regarder.
6. **Livrer** le MP4 (et la planche ou des PNG si utile), avec la commande pour refaire le rendu et les 2 ou 3 réglages faciles à changer (texte, couleurs, style).

## 2. Exemples à copier

| Fichier | Ce qu'il montre |
|---|---|
| `examples/parle.js` | Personnage face caméra qui parle : synchro labiale sur `--audio`, sous-titres automatiques, accroche, zoom lent |
| `examples/histoire.js` | Mini-histoire en 4 plans : transitions, caméra, décor qui défile, objet tenu, effets, chute comique |
| `examples/dessin-libre.js` | Dessiner ce qui n'existe pas avec les primitives (phare, faisceau, bateau, mouettes) |
| `examples/styles-defile.js` | Format « mon perso dans 10 styles » (un style par plan) |

## 3. Anatomie d'une scène

```js
// ma-scene.js : exécuté dans le navigateur. Pas de require ni d'import, seulement scene({...}).
scene({
  style: 'cartoon',   // un des 24 styles, ou { base: 'anime', lw: 6, palette: { red: '#e63946' } }
  duration: 8,        // secondes, ou 'audio' pour la durée de la voix (--audio)
  draw(t, h) {        // t en secondes. Renvoie une chaîne SVG. Cadre 1080x1920, y vers le bas.
    let s = h.bg('park', t); // décor : le sol est vers y = 1440 (h.GROUND_Y)
    s += h.char({ x: 540, y: 1440, s: 1.6, t, hair: 'curly', hairColor: 'roux', top: 'purple', expr: 'happy', arms: 'wave', talk: true });
    s += h.hook('Le savais-tu ?', { t });               // accroche en haut, calque d'interface (avant les bulles : elles l'évitent)
    s += h.say(h.last, 'Salut !', { t, t0: 0.5 });     // bulle au-dessus du dernier personnage dessiné
    s += h.subsAuto('Le texte de la voix off…', t);     // sous-titres calés sur la voix
    return s;
  },
});
```

Plusieurs plans : `scene({ shots: [{ dur: 2, transition: 'whip', style: 'pixel', draw(t, h) {...} }, ...] })`.
Dans un plan, `t` repart de 0. Transitions : cut, fade, flash, dip, slide, whip, zoom, iris, wipe, spin.

## 4. L'essentiel de l'API (tout est dans `references/api.md`)

- **Personnage** `h.char({...})` (origine : milieu des pieds). Options les plus utiles :
  - `x, y, s, t, flip, seed`
  - `kind` : human, cat, dog, bunny, bear, panda, fox, pig, mouse, frog, chick, penguin, blob, ghost, monster, robot
  - `body` : chibi, normal, tall
  - `expr` : 24 expressions (happy, sad, angry, surprised, shocked, love, smug, wink, sleepy, thinking, cry, dizzy...)
  - `arms` : une pose, un objet `{ l, r }` ou `[angle, coude]` (wave, point, cheer, hips, think, shrug, facepalm, clap, phone, dance, run...)
  - `walk` (pas/s), `talk: true`, `look: [x, y]`, `turn`
  - `hair, hairColor, skin` (skin1 à skin6), `outfit` (tee, hoodie, jacket, suit, coat, dress, overalls, tank), `top, bottom, shoes`
  - `hat, glasses, beard, cape, scarf, backpack`
  - Personnages variés et reproductibles (foule, figurants) : `h.char({ ...h.look(3), x, y, s, t })`. `seed` seul ne change que le rythme des clignements.
  - `holdR` / `holdL` : un objet dans la main, par exemple `h.prop('phone', { s: 0.4 })`
  - Après l'appel, `h.last` donne `head, mouth, handR, handL, top` en coordonnées écran : pour placer une bulle, un objet ou un effet.
- **Objets** `h.prop(nom, { x, y, s, r, t, color, color2, wobble })` : 87 objets (phone, laptop, burger, money, gift, heart, lightbulb, bomb, trophy, car, rocket, house, tree, sign avec `text`, chart, emoji avec `expr`...).
- **Décors** `h.bg(nom, t, options)` : park, city, night, beach, room, bedroom, classroom, kitchen, office, space, forest, desert, snow, underwater, stage, studio, burst, gradient, mountains, sunset, street, plain.
  - Briques séparées : `h.sky`, `h.hills`, `h.mountains`, `h.city`, `h.trees`, `h.clouds`, `h.stars`, `h.water`, `h.rain`, `h.snow`, `h.ground`.
- **Effets** `h.fx.*` : speedLines, actionLines, boom, poof, impact, ring, sparkle, confetti, rainOf, hearts, dust, splash, fire, glow, flash, spotlight, motion, zzz.
- **Textes** (lignes équilibrées automatiquement) :
  - `h.hook` (accroche)
  - `h.title` avec `anim` : pop, drop, slide, zoom, type, wave, bounce, shake, words
  - `h.caption` et `h.captions` (modes karaoke, words, pop), `h.subsAuto`
  - `h.bubble` et `h.say` (speech, thought, shout, whisper, box), `h.sfx` (onomatopée). `h.say` évite les autres bulles, le hook et les zones TikTok ; s'il n'y a pas de place, le terminal affiche « Chevauchement ».
  - `h.counter`, `h.label`, `h.progress`
  - `*mot*` surligne un mot.
- **Caméra** `h.camera({ x, y, zoom, rot, shake })`, à appeler au début de `draw`. Parallaxe : `h.layer(p, svg)`. Calque d'interface : `h.ui(svg)`.
- **Temps** :
  - `h.tween(t, t0, t1, a, b, ease)`, `h.keys(t, [[t, v], ...])`
  - `h.pop(t, t0)`, `h.jump(t, t0)`, `h.osc`, `h.wiggle`, `h.loop`
  - `h.shakeXY(t, t0)`, `h.along(points, k)`, `h.scrollX(svg, t, vitesse)`
- **Dessin libre** (section 8) : `h.shape(P.xxx(...), couleur)`, `h.line`, `h.tube`, `h.box`, `h.dot`, `h.flat`, `h.g(svg, { x, y, s, r, o, flip, origin })`.

## 5. Règles TikTok

- **Format.** 1080x1920, 30 images/s, H.264 avec son AAC. C'est la sortie par défaut, acceptée telle quelle.
- **Zones cachées par l'interface** (à vérifier avec `--guides`) :
  - haut de 0 à 7,5 % (onglets) ;
  - bas de 80 à 100 % (pseudo, description, musique) ;
  - colonne droite de 86,5 à 100 % de la largeur, entre 38 % et 80 % de la hauteur (boutons).
  Visages, texte et action restent hors de ces zones.
- **Première seconde.** Une accroche de 7 mots maximum (`h.hook`) et du mouvement dès la première image. Aucun plan ne reste immobile plus de 1,5 s : zoom lent, gestes, clignements (automatiques), effets.
- **Sous-titres.** Gros (80 px ou plus), 2 à 4 mots à la fois, vers y = 0,62 à 0,72 × H. `h.subsAuto` les cale sur la voix.
- **Rythme.** Un changement (plan, geste, texte, effet) toutes les 1 à 3 s. Durée : 7 à 20 s pour un gag, 20 à 45 s pour une histoire ou une explication. Pour une boucle, finir sur l'image du début.
- **Personnages grands.** `s` entre 1,4 et 2,2 en plan moyen. Pour un gros plan, utiliser `h.camera({ zoom: 2, y: ... })`.

## 6. Check-list de relecture d'une planche

1. Un texte est-il coupé, posé sur un visage ou dans une zone cachée ?
2. Un personnage est-il coupé par le bord ou flotte-t-il (pieds pas sur le sol du décor) ?
3. La bouche bouge-t-elle alors que personne ne parle (`talk` mal borné) ?
4. Le texte est-il lisible, le personnage se détache-t-il du fond ?
5. Quelque chose change-t-il toutes les 1 à 2 s ?
6. Les avertissements `[scène]` du terminal (objet, couleur ou décor inconnu, erreur JS) ont-ils été lus et corrigés ?

## 7. Pièges

- La scène tourne dans le navigateur : pas de `fs` ni de `require`. Pour des données externes : `--data fichier.json`, lu avec `h.data`.
- Les fonctions renvoient des chaînes SVG : il faut concaténer (`s += ...`). Un élément oublié de `s` ne s'affiche pas.
- `h.hook`, `h.caption`, `h.captions`, `h.subsAuto` et `h.progress` se placent seuls sur le calque d'interface (net, hors caméra) et renvoient `''`.
  - `h.title` ne le fait qu'avec `ui: true`.
  - `h.sfx` et `h.bubble` suivent la caméra. Pour les fixer à l'écran : `h.ui(h.sfx(...))`.
- Tout doit être déterministe : `h.rand(seed)`, jamais `Math.random()`, sinon l'image scintille d'une image à l'autre.
- Les styles pixel, papier, pâte, rubberhose et crayon animent volontairement par saccades. Le style silhouette noircit tout sauf le texte et le ciel.
- Emojis : seulement si une police emoji couleur est installée. Sinon utiliser `h.prop('emoji', { expr })` ou dessiner.
- `--transparent` et `--greenscreen` retirent automatiquement le décor (`h.bg`). Passer `{ keep: true }` pour le garder.

## 8. Dessiner n'importe quoi

Ce qui n'est pas dans la bibliothèque se construit avec les primitives : décomposer le sujet en formes simples, du fond vers l'avant, puis ajouter les détails.

```js
const { P } = h;
let s = h.shape(P.trap(540, 700, 150, 260, 560, 8), 'white');                       // tour (trapèze arrondi)
s += h.shape(P.poly([[440, 700], [640, 700], [540, 600]]), 'red');                  // toit
s += h.shape(P.blob(540, 1330, 360, 9, 0.14, 4, 120), '#4a4e63', { depth: 0.8 });  // rocher
s += h.line(P.through(300, 900, 330, 880, 360, 900), { w: 1.2 });                   // mouette (trait)
s += h.g(bateau, { x: 230, y: 1395 + h.osc(t, 0.45, 10), r: h.osc(t, 0.45, 6) });   // groupe qui tangue
```

`h.shape` pose contour, remplissage, ombre et texture selon le style. `h.line` trace un trait d'encre. `h.flat` donne un aplat sans contour.
Méthode complète, gabarits (véhicule, créature, bâtiment, nourriture) et pièges : `references/dessin.md`.

## 9. Animer

Principes (anticipation, étirement et écrasement, amorti, chevauchement), recettes (marche, saut, course, choc, apparition, dialogue), caméra, plans, synchro voix et sous-titres, performances : `references/animation.md`.

## 10. Choisir un style

Les 24 styles, leurs effets et le contenu auquel chacun convient, ainsi que la création d'un style personnalisé : `references/styles.md`.
Par défaut, `cartoon`. Commande : `node "$SKILL/scripts/render.js" --styles`.

## 11. Originalité

Créer des personnages et des univers originaux.
Ne pas reproduire un personnage, un logo ou le look d'une œuvre existante (Disney, Pokémon, Mario, Simpsons...), même renommé : proposer à la place une création originale dans l'esprit d'un genre (« anime des années 90 », « cartoon rubber hose »).

## 12. Commandes

```bash
R="$SKILL/scripts/render.js"
node $R scene.js                               # MP4 1080x1920 + planche de contrôle
node $R scene.js --sheet 12                    # aperçu en planche (rapide)
node $R scene.js --still 1.5,3 -o img.png      # images fixes (img_1p5s.png, img_3s.png)
node $R scene.js --gallery all --still 2       # la même image dans les 24 styles
node $R scene.js --audio voix.mp3              # synchro labiale + son dans le MP4
node $R scene.js --style pixel                 # forcer un style
node $R scene.js --transparent -o perso.mov    # alpha ProRes 4444 (.webm = VP9 alpha, .png = image)
node $R scene.js --greenscreen                 # fond vert pour l'incrustation (CapCut : clé chroma)
node $R scene.js --gif                         # GIF en plus du MP4 (stickers, boucles)
node $R scene.js --from 2 --to 4 --scale 0.5   # extrait en basse résolution (mise au point)
node $R scene.js --size square                 # 1080x1080 (landscape = 1920x1080)
```

## 13. Repli

- **Pas de ffmpeg** : `--still` et `--sheet` fonctionnent encore (PNG et JPEG). La vidéo, le son et le GIF ne fonctionnent pas : le dire.
- **Pas de Chromium ni de Node** : écrire directement un SVG statique, ou une page HTML/CSS animée, avec les mêmes principes de dessin. Prévenir que le rendu vidéo n'est pas possible dans cet environnement.
- **Pas de voix off** : le skill ne synthétise pas de voix. Sans audio, `talk: true` fait parler en syllabes simulées. Pour une vraie synchro, l'utilisateur fournit son enregistrement (ou une voix générée par un outil de synthèse disponible), puis on rend avec `--audio`.

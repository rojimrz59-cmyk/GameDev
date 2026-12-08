---
name: pixel-sprites
description: Crée des sprites et tilesets en pixel art à partir de texte (une lettre par pixel, palette nommée) et produit un atlas PNG, un JSON d'atlas lisible par Phaser et PixiJS, des bandes PNG par sprite, un aperçu agrandi à vérifier visuellement, et un loader JS à intégrer dans un jeu en un seul fichier. Sait aussi convertir une planche PNG existante en texte pour la modifier. À utiliser quand un jeu a besoin de personnages, ennemis, objets, tuiles, icônes ou animations et qu'il n'y a pas d'assets graphiques, quand l'utilisateur demande du pixel art, des sprites, un spritesheet ou un tileset, ou veut retoucher un sprite PNG.
---

# pixel-sprites

Tu ne peux pas dessiner dans un logiciel, mais tu peux écrire une grille de caractères avec précision. Ce skill transforme cette grille en vrais fichiers d'images de jeu, puis te les montre agrandis pour que tu corriges ce qui cloche.

## Boucle de travail

1. Écris un fichier de spec JSON (format ci-dessous). Pars de `examples/starter.json` dans le dossier de ce skill : héros animé, pièce qui tourne, slime avec variantes de couleur, tuiles.
2. Construis :
   ```bash
   node <dossier-du-skill>/scripts/sprites.mjs build spec.json --out assets/sprites --js
   ```
3. **Ouvre `preview.png`** avec ton outil de lecture d'images. Chaque frame y est agrandie, numérotée, avec sa palette et son point d'origine (croix jaune). Corrige la spec et reconstruis jusqu'à ce que ce soit lisible et cohérent.
4. Intègre (voir plus bas). `check spec.json` valide la spec sans rien écrire.

Les erreurs donnent la position exacte : `sprites.hero frame 2 row 5 col 7: unknown colour key "x"`.

## Format de spec

```json
{
  "palette": "forge",
  "scale": 1,
  "sprites": {
    "hero": {
      "outline": "k",
      "fps": 10,
      "animations": { "idle": { "frames": [0, 1], "fps": 3 }, "turn": [0, 2] },
      "frames": [
        ["..TT..", ".tsss.", "..bb.."],
        { "ref": 0, "shift": [0, 1] },
        { "ref": 0, "flipX": true, "replace": { "b": "r" } }
      ]
    },
    "slime": { "mirror": "x", "frames": [["..gg", ".ggg", "gggg"]], "variants": { "slime_red": { "g": "r" } } }
  }
}
```

- **frames** : chaque frame est un tableau de lignes de même longueur, un caractère par pixel. `.` est transparent. Toutes les frames d'un sprite ont la même taille.
- **ref** : réutilise une frame précédente, avec `shift: [dx, dy]` (respiration, rebond), `flipX`/`flipY` et `replace: {clé: clé}`.
- **mirror** : `"x"` (tu écris la moitié gauche, la droite est le miroir), `"x-center"` (colonne centrale partagée, largeur impaire), `"y"`, `"y-center"`, ou plusieurs séparés par des virgules.
- **outline** : contour d'1 px de cette couleur autour des pixels opaques. La frame grandit d'1 px de chaque côté. `outlineMode: "8"` ajoute les diagonales.
- **origin** : point d'ancrage `[x, y]` en pixels de la frame écrite. Par défaut c'est le bas-centre, ce qui convient aux personnages posés au sol. Mets `[0, 0]` pour des tuiles.
- **animations** : `nom: [indices]` ou `nom: {"frames": [...], "fps": n, "loop": false}`. Sans animations, une animation `default` contient toutes les frames.
- **variants** : copies recolorées sous un autre nom (ennemis de couleurs différentes, équipes).
- **palette** : `"forge"` (défaut), `"dmg"` (4 verts façon console portable, clés `0`–`3`), `"grey"` (`0`–`7`), ou un objet `{"extends": "forge", "#": "#ff00ff"}`. Liste avec `sprites.mjs palette`.
- **scale** : agrandissement entier de l'atlas. Le laisser à 1 et agrandir au rendu est le plus souple.

### Palette `forge` : minuscule = teinte de base, MAJUSCULE = son ombre

`k` encre/contour · `w`/`W` blanc · `a`/`A` gris · `r`/`R` rouge · `o`/`O` orange · `y`/`Y` jaune/or · `g`/`G` vert · `l` vert clair · `c`/`C` cyan · `b`/`B` bleu · `p`/`P` violet · `m`/`M` rose · `s`/`S` peau · `t`/`T` bois/cheveux.

## Règles de pixel art qui font la différence

- **Tailles** : personnages 12–16 px de haut, tuiles 8 ou 16 px, objets 8–10 px. Plus grand, c'est plus long à écrire et moins lisible en grille.
- **Silhouette d'abord** : le sprite doit se reconnaître en une seule couleur. Ajoute `outline: "k"` aux personnages et objets pour qu'ils se détachent du décor, pas aux tuiles.
- **Lumière en haut à gauche** : ombres (MAJUSCULES) en bas et à droite des volumes, un reflet `w` en haut à gauche des objets brillants.
- **Peu de couleurs** : 3 à 5 teintes par sprite. Évite les dégradés concentriques autour du contour (« pillow shading »).
- **Animation** : idle = 2 frames lentes (2–4 fps), course = 4 frames (8–12 fps) en alternant jambe avant et jambe arrière, saut = 1 frame. Utilise `ref` + `shift` plutôt que de recopier une frame.
- **Symétrie** : objets, ennemis vus de face, items → `mirror: "x"`, deux fois moins à écrire et zéro asymétrie accidentelle.
- **Regarde l'aperçu à chaque itération** : une grille de texte trompe, l'image non.

## Intégrer

- **Jeu canvas en un fichier** : colle le contenu de `sprites.js` dans une balise `<script>`, ou charge-le avec `<script src>`.
  ```js
  await Sprites.load();
  Sprites.draw(ctx, 'hero', Sprites.frameAt('hero', 'run', t), x, y, { scale: 4, flipX: versLaGauche });
  ```
  `(x, y)` est la position de l'origine du sprite. `frameAt` prend un temps en secondes. Le lissage d'image est coupé automatiquement.
- **Phaser 3** : `this.load.atlas('sprites', 'atlas.png', 'atlas.json')`, frames `hero_0`, `hero_1`…, séquences dans `atlas.json → animations` (`hero_run`).
- **PixiJS** : `const sheet = await Assets.load('atlas.json')` ; `sheet.animations.hero_run` donne les textures de l'animation.
- **Autre moteur** : `strips/<sprite>.png` est une bande horizontale de toutes les frames.
- Dans tous les cas, affiche en nearest-neighbour (`image-rendering: pixelated`, `ctx.imageSmoothingEnabled = false`, `pixelArt: true` dans Phaser) et à l'échelle entière.

## Modifier un PNG existant

```bash
node <dossier-du-skill>/scripts/sprites.mjs import planche.png --grid 16x16 --name hero --out hero.json
```

Le script découpe la planche en cellules et ignore les cellules vides. Il nomme chaque couleur avec la clé `forge` la plus proche quand elle existe, sinon avec un chiffre ou une lettre libre. Options : `--spacing N`, `--margin N`, `--palette forge` (force la palette, avec perte de couleurs), `--max-colors N`. Modifie ensuite le JSON comme une spec normale, puis `build`.

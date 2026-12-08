# Skills Claude pour faire des jeux

Trois skills qui comblent ce qui manque à Claude quand il fabrique un jeu : **voir si le jeu marche**, **produire des graphismes** et **produire des sons**. Ils n'ont aucune dépendance npm (Node 18+ suffit), sauf le playtest qui utilise Playwright. Chacun est testé (voir plus bas).

| Skill | Ce qu'il fait | Ce que Claude obtient |
|---|---|---|
| [`game-playtest`](game-playtest/SKILL.md) | Lance un jeu navigateur dans Chromium, le joue (au hasard ou selon un script), vérifie aussi la version téléphone | Un verdict PASS/FAIL avec la cause et la correction, une planche contact des captures, et les valeurs sondées dans le jeu (`--probe "game.score"`) |
| [`pixel-sprites`](pixel-sprites/SKILL.md) | Pixel art écrit en texte (une lettre = un pixel) → atlas PNG + JSON Phaser/PixiJS + loader JS ; et l'inverse : un PNG → texte modifiable | Un aperçu agrandi à regarder pour corriger son dessin |
| [`sfx-forge`](sfx-forge/SKILL.md) | Synthèse de bruitages et jingles 8-bit (14 presets, variantes par seed) → WAV + runtime JS sans fichier audio | Forme d'onde et spectrogramme de chaque son, pour juger ce qu'il ne peut pas entendre |

Le principe commun : Claude ne voit pas l'écran et n'entend pas le son, alors chaque skill lui renvoie une **image** à lire (planche contact, aperçu des sprites, spectrogrammes) et des **chiffres** à vérifier, pour qu'il corrige son travail avant de le rendre.

## Démo

[`examples/demo/index.html`](examples/demo/index.html) est un petit jeu de plateforme en un seul fichier de 32 Ko. Tous ses sprites viennent de `pixel-sprites/examples/starter.json` et tous ses sons de `examples/demo/sounds.json`. Il est vérifié par `game-playtest` dans les tests : verdict PASS, et un parcours scripté ramasse des pièces sans mourir. Le premier playtest a d'ailleurs trouvé un vrai défaut de conception : un ennemi patrouillait jusqu'au point de départ et tuait le joueur en boucle.

Reconstruire la démo : `node tools/build-demo.mjs`.

## Installer

**Claude Code** (terminal, app de bureau, web)

- Dans ce dépôt, rien à faire : `.claude/skills/` pointe vers ces dossiers, donc Claude Code les charge quand on travaille ici.
- Pour tous tes projets : `cp -r skills/game-playtest skills/pixel-sprites skills/sfx-forge ~/.claude/skills/`
- Pour un autre projet seulement : copie-les dans `<projet>/.claude/skills/`.

**claude.ai** (app web, bureau, mobile)

```bash
cd skills && npm run package     # écrit dist/game-playtest.zip, dist/pixel-sprites.zip, dist/sfx-forge.zip
```

Puis importe chaque zip dans les réglages de Claude (section Skills). `pixel-sprites` et `sfx-forge` n'ont besoin que de Node. `game-playtest` a besoin de Chromium, qui n'est pas forcément présent dans le bac à sable de claude.ai : il est surtout fait pour Claude Code.

## Tests

```bash
cd skills && npm test
```

36 tests, environ 35 secondes :

- **Décodeur PNG** : comparé à Pillow sur 8 formats (indexé 4 et 8 bits, 1 bit, 16 bits, gris, RGB, RGBA, entrelacé Adam7).
- **Atlas** : pas de chevauchement, pixels exacts à toute échelle ; import d'une planche puis reconstruction identique.
- **Messages d'erreur** : position exacte (frame, ligne, colonne).
- **Sons** : déterministes, finis, audibles et bornés pour 14 presets × 6 seeds ; le runtime navigateur produit exactement les mêmes échantillons que les WAV.
- **Playtest** : un jeu sain passe. Cinq jeux cassés exprès échouent chacun pour sa vraie raison :
  - exception ;
  - écran vide ;
  - jeu figé ;
  - asset en 404 ;
  - page qui défile ;
  - et en avertissements : audio bloqué, pas de balise viewport, contrôles clavier seulement.
- **Démo** : passe le playtest et ramasse des pièces en mode scripté.
- **Instructions** : les exemples JSON des SKILL.md sont exécutés, les zips sont validés.

## Structure

```
skills/
  game-playtest/   SKILL.md, scripts/playtest.mjs
  pixel-sprites/   SKILL.md, scripts/{sprites,raster,palettes}.mjs, examples/starter.json
  sfx-forge/       SKILL.md, scripts/{sfx,synth,raster}.mjs
  examples/demo/   template.html, sounds.json, index.html (généré)
  tools/           package.mjs (zips pour claude.ai), build-demo.mjs
  test/            tests node:test et jeux cassés exprès (fixtures/games)
```

`raster.mjs` (PNG, police bitmap) est copié dans deux skills pour que chacun reste autonome une fois installé seul ; un test vérifie que les copies sont identiques.

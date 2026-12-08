---
name: game-playtest
description: Playtest automatique d'un jeu navigateur (HTML/JS, canvas 2D, WebGL, Phaser, PixiJS, Three.js…) dans Chromium headless. Lance le jeu, le joue au clavier/souris (au hasard ou selon un script), puis rapporte crashs JS, écran vide ou figé, fichiers manquants (404), FPS, audio jamais débloqué, page qui défile sous les flèches, problèmes sur téléphone, avec captures d'écran et planche contact. À utiliser dès qu'on vient de créer ou modifier un jeu web, quand l'utilisateur demande de tester, vérifier, débugger un jeu ou de « voir s'il marche », et avant de livrer un jeu. Playtest, QA, smoke test for HTML5 games.
---

# game-playtest

Un jeu qui compile peut quand même être injouable : écran noir, exception à la 3e seconde, touches qui font défiler la page, son muet, rien sur mobile. Ce skill joue le jeu à ta place et te montre ce qu'un testeur humain verrait en premier.

## Quand l'utiliser

- Après avoir écrit ou modifié un jeu web, **avant** de dire à l'utilisateur que c'est fini.
- Quand l'utilisateur signale « ça ne marche pas », « écran noir », « ça freeze » : lance-le d'abord pour voir les erreurs réelles.
- Pour vérifier une correction : relance avec le même `--seed` ou le même `--script`.

## Lancer

Le script est dans le dossier de ce skill (`scripts/playtest.mjs`, chemin relatif à ce fichier SKILL.md). Node 18+ et Playwright sont nécessaires.

```bash
node <dossier-du-skill>/scripts/playtest.mjs chemin/vers/jeu.html --out playtest-report
node <dossier-du-skill>/scripts/playtest.mjs dossier-du-jeu/          # sert index.html
node <dossier-du-skill>/scripts/playtest.mjs http://localhost:5173/   # serveur déjà lancé (Vite, etc.)
```

Un fichier local est servi en HTTP (modules ES et `fetch()` marchent). Code de sortie : 0 si aucun échec, 1 si au moins un FAIL, 2 si le test n'a pas pu tourner.

Si Playwright manque : `npm i -D playwright && npx playwright install chromium` dans le projet. S'il est déjà installé globalement, le script le trouve via `NODE_PATH`, `npm root -g` et les emplacements usuels.

## Lire le résultat

1. Lis le résumé imprimé : verdict (`PASS`, `PASS with warnings`, `FAIL`), échecs, avertissements, faits.
2. **Regarde `contact.png`** avec ton outil de lecture d'images : c'est la seule façon de juger le rendu (sprites à l'envers, texte illisible, caméra mal cadrée, UI qui déborde). Une vignette marquée `BLANK` est un écran d'une seule couleur ; `Δ` est la part des pixels qui ont changé depuis la capture précédente.
3. `report.md` contient le tableau des captures, la console et les requêtes échouées ; `report.json` contient tout, pour comparer deux exécutions.

## Ce que chaque problème veut dire, et la correction habituelle

| Message | Cause probable | Correction |
|---|---|---|
| `uncaught exception(s)` | erreur JS, souvent dans la boucle de jeu | lis le message et `where` (fichier:ligne), corrige, relance |
| `stays a single flat colour` | rien n'est dessiné : boucle jamais lancée, dessin hors du canvas, image jamais chargée, canvas recouvert | vérifie `requestAnimationFrame`, les coordonnées, l'ordre de chargement |
| `did not change during … of input` | jeu figé, bloqué sur un écran titre qui attend une autre touche, ou entrées ignorées | regarde les touches pressées dans le rapport ; ajoute un `--script` avec la bonne touche de départ, ou corrige l'écoute clavier |
| `file(s) failed to load` | chemin d'asset faux (casse, dossier, extension) | corrige le chemin ; les fichiers sont servis depuis le dossier du HTML |
| `game keys scroll the page` | flèches/Espace font défiler la page | `e.preventDefault()` dans le `keydown` pour les touches du jeu, ou `overflow: hidden` |
| `AudioContext is still "suspended"` | le son ne démarrera jamais | appeler `audioContext.resume()` dans un gestionnaire `pointerdown`/`keydown` |
| `blurry` | canvas basse résolution agrandi en CSS | `image-rendering: pixelated` (pixel art) ou taille du backing store = taille CSS × `devicePixelRatio` |
| `low frame rate` | boucle trop lourde, ou WebGL rendu en logiciel par Chromium headless | ne pas optimiser sur ce seul chiffre si le jeu est en WebGL ; chercher les allocations par frame si c'est du 2D |
| `phone: … wider than the screen`, `no <meta name="viewport">`, `keyboard controls only` | le jeu n'est pas jouable sur mobile | canvas mis à l'échelle de l'écran, balise viewport, boutons tactiles (pointer events) |

## Jouer un scénario précis

Le jeu au hasard maintient surtout droite + saut (biais plateforme) et ne presse jamais Échap, P, M, R. Pour tester un passage précis, ou si le jeu démarre avec une touche inhabituelle, écris un script :

```bash
node scripts/playtest.mjs jeu.html --script "press:Enter wait:500 hold:ArrowRight:1500 press:Space shot:saut hold:ArrowRight:800 shot:fin"
```

Étapes : `wait:MS`, `press:TOUCHE`, `hold:TOUCHE:MS`, `down:TOUCHE`, `up:TOUCHE`, `click:X,Y` (coordonnées relatives au canvas, 0 à 1), `shot:nom`, `type:texte`. Les touches suivent `KeyboardEvent.code` : `ArrowLeft`, `Space`, `Enter`, `KeyZ`… (`z`, `space` et `5` sont acceptés).

## Sonder l'état du jeu

`--probe "EXPR"` évalue une expression JS dans la page à chaque capture et l'affiche dans le tableau. Exemple : `--probe "game.player.x" --probe "game.score"`. C'est la preuve qu'une action a eu un effet (le joueur a bougé, le score a monté), bien plus fiable qu'une impression visuelle. Expose au besoin un objet `window.game` pendant le développement.

## Options

`--duration S` (défaut 8) · `--shots N` captures pendant le jeu (6) · `--keys K1,K2` impose les touches · `--seed N` rejoue la même partie aléatoire · `--viewport 1280x720` · `--no-mobile` saute le test téléphone · `--fps-min N` (45) · `--boot MS` attente après chargement (800) · `--json`.

## Limites (à dire à l'utilisateur si pertinent)

- Le joueur aléatoire vérifie que le jeu tourne et réagit. Il ne prouve pas qu'un niveau est finissable : utilise un `--script` ou un solveur pour ça.
- Le son n'est pas écouté : seul l'état de l'`AudioContext` est vérifié.
- En headless, WebGL passe par SwiftShader (logiciel) : les FPS d'un jeu 3D y sont pessimistes.
- Les touches sont devinées en lisant le code du jeu. Si le code est minifié d'une façon exotique, passe `--keys`.
- Les ressources externes (CDN) peuvent échouer à cause du réseau du bac à sable : ce cas est signalé à part comme avertissement.

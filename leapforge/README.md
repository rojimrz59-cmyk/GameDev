# Leapforge

Atelier de jeu de plateforme 2D qui tient dans une seule page web. On peint un niveau, on règle la sensation du saut, on fabrique les bruitages, on joue, et on exporte un jeu jouable en un seul fichier HTML.

Ce qui le distingue d'un éditeur de niveau ordinaire : **un solveur prouve que le niveau est faisable**. Il rejoue la vraie physique du jeu depuis chaque rebord, trace le parcours trouvé, et marque en rouge le sol que le joueur ne pourra jamais atteindre. Il se relance à chaque coup de pinceau et à chaque réglage du saut : baisser la hauteur de saut de 3,6 à 1,2 case fait passer le niveau de « Finishable » à « No route to the goal » en direct.

## Ce que ça fait

| Module | Contenu |
| --- | --- |
| Éditeur | Sol (auto-tiling), plateformes traversables, pics, pièces, ennemis, départ, arrivée. Pinceau, rectangle (Maj), pipette (Alt), annuler/rétablir, zoom, minicarte, pincement tactile. |
| Solveur | Parcours en largeur sur les positions debout, 86 programmes d'entrée (sauts courts à longs, élans de 6 à 24 images, contrôle aérien, pas, chutes à travers les plateformes), simulés avec `stepBody`, la fonction exacte du jeu. Calcul découpé en tranches de 10 ms pour ne jamais figer l'interface. |
| Générateur | Parcours procéduraux (trous, marches, pics, chaînes de plateformes, piliers, escaliers, patrouilles) dont la largeur des trous et la hauteur des marches sont **mesurées sur le saut réglé**. Chaque niveau généré est vérifié par le solveur avant d'être montré. |
| Game feel | 12 paramètres en unités réelles (cases, secondes) : vitesse, accélérations, hauteur et temps de montée du saut, gravité de chute, saut variable, coyote time, tampon de saut. 5 préréglages. Courbe de saut tracée en direct. Les réglages s'appliquent pendant qu'on joue. |
| Son | Synthétiseur déterministe (carré, dent de scie, triangle, sinus, bruit ; enveloppe, glissando, vibrato, arpège, filtres résonants, flanger, crush). 8 familles de préréglages, mutation, export WAV. Chaque son = une poignée de nombres. |
| Export | Jeu autonome (un fichier HTML de ~40 Ko, clavier, manette et tactile, aucune dépendance), fichier projet JSON lisible, code de partage compressé (`LF1.…`, ~1 Ko pour un niveau de 150 cases). |

## Démarrer

```bash
cd leapforge
npm install
npm run dev      # http://localhost:5173, reconstruit à chaque modification
npm run build    # produit dist/index.html, un seul fichier autonome
```

Ouvrir `dist/index.html` directement dans un navigateur fonctionne aussi.

## Vérifier

```bash
npm run check    # typage strict + 35 tests unitaires + build
npm run smoke    # test navigateur complet (nécessite le paquet playwright et Chromium)
```

Les tests couvrent ce qui doit être vrai pour que l'outil mérite confiance :

- la hauteur de saut obtenue est celle réglée, à moins de 5 % près, pour tous les préréglages (intégration trapézoïdale) ;
- aucun réglage extrême ne traverse un mur ou un plafond d'une case ;
- coyote time, tampon de saut, plateformes traversables et pics se comportent comme annoncé ;
- le solveur accepte un trou de 4 cases et refuse un trou de 8, refuse un mur trop haut, et le résultat incrémental est identique au résultat d'une traite ;
- tous les niveaux générés (5 préréglages × 3 difficultés × 2 graines) sont atteignables, en moins de 2 essais en moyenne ;
- les sons sont déterministes, bornés, jamais silencieux ; l'en-tête WAV est valide ;
- l'import rejette les fichiers invalides avec un message lisible et ramène les valeurs aberrantes dans leurs bornes.

## Limites, dites franchement

- **Le solveur est correct dans un sens seulement.** Tout parcours qu'il trouve est jouable : c'est une trajectoire produite par le moteur lui-même. Un niveau qu'il refuse peut parfois se finir avec une manœuvre précise à l'image près qui sort de sa bibliothèque de 86 programmes. En pratique, il est légèrement plus prudent qu'un joueur expert.
- Les ennemis ne sont pas comptés comme obstacles (on peut les écraser ou les esquiver).
- Pire cas mesuré : niveau 1000 × 80 couvert de plateformes, 29,7 millions de pas de physique en 4,6 s. Un niveau typique de 150 × 22 se vérifie en 100 à 200 ms.

## Format de niveau

Les niveaux sont stockés en lignes de texte, lisibles et comparables dans un diff :

```
.  vide        #  sol           =  plateforme traversable   ^  pics
S  départ      G  arrivée       o  pièce                    e  ennemi
```

## Architecture

```
src/core/     modèle de niveau, physique, solveur, mesure du saut, générateur, format de projet (sans DOM, testé sous Node)
src/audio/    synthèse, encodage WAV, lecture Web Audio
src/game/     monde de jeu, rendu pixel-art procédural, police bitmap 3×5, entrées, boucle à pas fixe, point d'entrée du jeu exporté
src/app/      éditeur : état et historique, canvas d'édition, panneaux, export
scripts/      build (esbuild, un seul fichier HTML), test navigateur
```

Toute l'image est dessinée par le code, il n'y a aucun fichier image ou son : c'est ce qui permet au jeu exporté de tenir en un fichier.

Contrôles en jeu : flèches ou WASD (ZQSD sur clavier AZERTY, les touches sont lues par position physique), espace pour sauter, bas pour descendre d'une plateforme, R pour recommencer, M pour couper le son.

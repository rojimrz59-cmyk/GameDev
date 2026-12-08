# GameDev

Skills Claude for videogames.

## Skills

- [**Skills de gamedev**](skills/) : trois skills Claude testés pour fabriquer des jeux sans assets ni écran.
  - `game-playtest` : joue un jeu navigateur dans Chromium et rend un verdict avec captures (crash, écran vide ou figé, 404, FPS, audio bloqué, page qui défile, mobile).
  - `pixel-sprites` : pixel art écrit en texte, transformé en atlas PNG pour Phaser, PixiJS ou canvas.
  - `sfx-forge` : bruitages et jingles 8-bit synthétisés, en WAV ou joués directement par un runtime JS sans fichier audio.

  Ils sont actifs automatiquement dans ce dépôt via `.claude/skills/`, et empaquetables pour claude.ai. Démo : [`skills/examples/demo/index.html`](skills/examples/demo/index.html).

## Projets

- [**Leapforge**](leapforge/) : atelier de jeu de plateforme 2D dans le navigateur. Éditeur de niveau, solveur qui prouve qu'un niveau est faisable avec la vraie physique du jeu, générateur procédural vérifié, réglage du game feel, synthé de bruitages, export d'un jeu jouable en un seul fichier HTML.

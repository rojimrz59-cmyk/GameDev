# GameDev
Skills Claude for videogames

## dessin-cartoon-code

Skill Claude qui dessine n'importe quoi en code (SVG) dans 24 styles et l'anime en vidéo verticale pour TikTok : MP4 1080x1920, PNG, GIF, fond transparent ou vert, bouche synchronisée sur une voix off.

- Source : `.claude/skills/dessin-cartoon-code/` (mode d'emploi lu par Claude : `SKILL.md`). Claude Code le charge tout seul dans toute session ouverte sur ce dépôt.
- Paquet à installer : `dist/dessin-cartoon-code.skill`
- Démos : `out/demo_parle.mp4` (voix de synthèse de test), `out/demo_histoire.mp4`, `out/galerie_24_styles.jpg`

### Installer

- Sessions Claude Code sur ce dépôt : rien à faire.
- Tous tes projets Claude Code : copier le dossier `.claude/skills/dessin-cartoon-code` dans `~/.claude/skills/`.
- Profil claude.ai (toutes tes conversations) : enregistrer `dist/dessin-cartoon-code.skill` avec le bouton de sa carte de fichier, ou l'importer dans Paramètres > Capacités, section Skills. La vidéo n'y sort que si le bac à sable dispose de Chromium et de ffmpeg ; sinon le skill se replie sur un SVG statique.

### Prérequis du rendu

Node 16 ou plus, Playwright avec Chromium (ou Chrome via `CHROME_PATH`), ffmpeg.
Vérification : `node .claude/skills/dessin-cartoon-code/scripts/render.js --check` doit se terminer par « Prêt. ».

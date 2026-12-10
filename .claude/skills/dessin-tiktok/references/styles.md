# Les 24 styles

Le style se choisit dans `scene({ style: 'id' })`, pour un plan (`shots[i].style`) ou en ligne de commande (`--style id`).
Il agit sur tout ce qui est dessiné avec `h.shape`, `h.line`, `h.tube`, les personnages, objets, décors, effets et textes :
- contour (épaisseur, couleur, tremblement) ;
- remplissage (aplat, trame, gribouillis, lavis, dégradé pâte, néon) ;
- ombre (cel, hachures, trames) ;
- couleurs (palette imposée, gris, sépia) ;
- texture du papier, polices, proportions des personnages, cadence (saccade d'animation image par image).

Pour comparer sur la scène en cours : `node scripts/render.js scene.js --gallery all --still 2`, puis regarder l'image.

## Tableau

| id | Rendu | Idéal pour |
|---|---|---|
| `cartoon` | Dessin animé TV : contour noir épais, aplats vifs, ombre cel douce | Choix par défaut : gags, histoires, explications |
| `flat` | Vectoriel sans contour, aplats doux, ombres franches, léger grain | Explainer, motion design, infographie, marque |
| `kawaii` | Pastel, gros yeux brillants, joues roses, corps chibi | Mignon, animaux, contenu enfant ou « cozy » |
| `anime` | Traits fins colorés, ombres froides, grands yeux détaillés, léger bloom, corps élancé | Drama, romance, réactions, POV |
| `manga` | Encre noire, trames de points, papier blanc | Choc, suspense, scènes d'action, lignes de vitesse |
| `ligne-claire` | Trait noir fin et régulier, aplats sans ombre (BD franco-belge) | Récit calme, aventure, pédagogie |
| `comics` | Contours épais, points Ben-Day, couleurs primaires, onomatopées | Super-héros, « BOUM », humour énergique |
| `rubberhose` | Dessin animé des années 1930 : noir et blanc sépia, bras en tuyau, yeux en part de tarte, gants, grain et rayures de film | Rétro, musique swing, mascotte vintage |
| `crayon` | Remplissage gribouillé, trait qui tremble : dessin d'enfant | Souvenirs, histoires tendres, humour naïf |
| `aquarelle` | Lavis transparents qui débordent du trait, bords pigmentés, papier grain | Poétique, voyage, citation, ambiance douce |
| `croquis` | Graphite sur papier, traits doublés, hachures, lavis léger | Carnet, storyboard, « making of » |
| `trait` | Line art noir sur blanc, sans remplissage | Minimalisme, coloriage, concept |
| `doodle` | Stylo bille bleu sur cahier ligné, hachures | Notes d'école, astuces, « dessins dans la marge » |
| `craie` | Tableau noir-vert, craies pastel granuleuses, décor en simple trait | Cours, tutoriel, « leçon en 30 s » |
| `pixel` | Pixel art 16 bits : basse résolution, palette limitée, saccade de jeu rétro | Gaming, nostalgie, défis, « niveau suivant » |
| `neon` | Nuit, tubes lumineux avec halo, magenta et cyan | Musique, nuit, synthwave, hype |
| `papier` | Formes en papier découpé superposées avec ombres, image par image | Bricolage, conte, histoire pour enfants |
| `pate` | Pâte à modeler : volumes en dégradé, aucun contour, saccade de stop-motion | Humour absurde, mignon, food |
| `silhouette` | Ombres chinoises noires sur ciel de coucher de soleil, décor en couches | Émotion, conte, mystère, citation |
| `blueprint` | Traits blancs sur bleu quadrillé : plan d'ingénieur | Tech, « comment ça marche », invention |
| `gravure` | Linogravure : encre noire, hachures croisées, papier crème, rouge d'imprimerie | Histoire, légende, vieux conte, sérieux |
| `meme` | Volontairement moche : couleurs de Paint, trait à la souris, yeux qui roulent | Memes, absurde, autodérision |
| `sticker` | Cartoon détouré d'un épais liseré blanc avec ombre | Stickers, GIF, réactions, emojis maison |
| `estampe` | Trait d'encre, aplats indigo, vermillon et ocre, ciel dégradé, papier washi | Japon, nature, zen, poésie |

## Comportements à connaître

- **Saccade volontaire** (`step`) : pixel, papier et crayon animent à 10 i/s, pate à 12, rubberhose à 15. Le trait de crayon, croquis, doodle et craie « bouillonne » (léger tremblement renouvelé plusieurs fois par seconde). C'est l'esthétique attendue. Pour un mouvement fluide, choisir un autre style.
- **Couleurs imposées** :
  - pixel et meme ramènent tout à leur palette ;
  - manga et gravure passent en noir et blanc (gravure garde le rouge) ;
  - rubberhose passe en sépia ;
  - silhouette met tout en noir, sauf les textes, le ciel et le décor, éclairci selon la profondeur `depth`.
- **Décors simplifiés** : craie et blueprint dessinent le décor en simple trait (`bgMode: 'outline'`). Le ciel disparaît dans les styles « papier » (manga, croquis, trait, doodle, gravure).
- **Personnages** : chaque style fixe des yeux, un corps et un nez par défaut (anime : yeux anime et corps grand ; kawaii : chibi et yeux brillants ; rubberhose : yeux en part de tarte et gants). Les options du personnage passent toujours avant.
- **Polices** : Luckiest Guy, Fredoka, Bangers, Comic Neue, Patrick Hand, Press Start 2P et Tilt Neon sont embarquées. Les tailles sont pensées pour Luckiest Guy ; les polices larges (pixel) sont réduites automatiquement.
- **Fond transparent** : `--transparent` et `--greenscreen` retirent aussi le papier et les textures de fond du style.

## Style personnalisé

On part d'un style existant et on surcharge ce qu'on veut :

```js
scene({
  style: {
    base: 'cartoon',
    lw: 9, ink: '#2a1a3a',                              // contour plus épais, encre violette
    palette: { red: '#ff3864', blue: '#2de2e6' },       // remplace des noms de couleur
    fonts: { title: 'Bangers' },
    text: { fill: '#ffffff', stroke: '#2a1a3a', hl: '#ff3864' },
    char: { eyes: 'anime', body: 'tall' },
    over: [['grain', 0.08], ['vignette', 0.4]],
  },
  draw(t, h) { /* ... */ },
});
```

**Contour et trait**

| Clé | Rôle |
|---|---|
| `lw` | Épaisseur des contours de formes (0 = aucun) |
| `lineW` | Épaisseur des traits de détail |
| `ink` | Couleur de l'encre |
| `inkMode` | 'fixed', 'dark' (contour = couleur foncée de la forme), 'neon' |
| `lineOpacity` | Opacité des traits |
| `sketchy` | Traits doublés |
| `wobble: { scale, freq }` | Tremblement du trait |
| `boil` | Le tremblement change N fois par seconde |
| `rough` | Grain du contour |

**Remplissage, couleurs et ombres**

| Clé | Rôle |
|---|---|
| `fillMode` | 'flat', 'scribble', 'watercolor', 'wash', 'tone' (trames), 'chalk', 'clay', 'neon', 'paper' |
| `tone(couleur, o)` | Fonction qui transforme chaque couleur (palette, gris, sépia...) |
| `palette` | Remplace des noms de couleur |
| `shadeMode` | 'cel', 'hatch', 'cross', 'halftone', 'tone', 'none' |
| `shadeK` | Force de l'ombre |
| `shadeColor(c)` | Couleur d'ombre |
| `hl` | Reflet blanc |
| `glow` | Halo lumineux |

**Rendu, fond et personnages**

| Clé | Rôle |
|---|---|
| `step` | Images par seconde de l'animation (saccade) |
| `jitter` | Tremblement de toute l'image (stop-motion) |
| `pixel` | Taille du pixel (rendu basse résolution, agrandi sans lissage) |
| `crisp` | Bords crénelés |
| `paper` | Couleur du papier |
| `under` | Fond sous la scène : plain, paper, notebook, board, blueprint, dark |
| `over: [[nom, force]]` | Textures par-dessus : paper, grain, vignette, flicker, scratches, scanlines, tint |
| `sky` | Ciel imposé au décor : sunset, synth, bokashi... |
| `bgMode: 'outline'` | Décor en simple trait |
| `sticker` | Liseré blanc autour des objets |
| `paperShadow`, `softShadow` | Ombre portée façon papier découpé, ombre douce façon pâte |
| `char: { eyes, body, nose, blush, glove, thin }` | Réglages par défaut des personnages |
| `fonts: { title, text, sfx }` | Polices |
| `text: { fill, stroke, hl }` | Couleurs des textes |

Pour voir les réglages exacts d'un style existant, lire `scripts/lib/styles.js`, objet `ST`.

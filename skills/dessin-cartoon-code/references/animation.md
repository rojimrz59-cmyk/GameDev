# Animer

Sommaire : principes, recettes, caméra, plans, voix et sous-titres, musique, rythme TikTok, boucles, mise au point.

## 1. Principes, traduits en code

Toute valeur est une fonction du temps : `x = h.tween(t, 0.5, 1.2, 100, 600, 'out')`.
Les principes classiques de l'animation deviennent :

| Principe | En pratique |
|---|---|
| **Amorti** (ease) | Ne jamais utiliser `linear` pour un mouvement de personnage. `out` pour une arrivée, `in` pour un départ, `inOut` pour un déplacement, `back` pour un dépassement, `elastic` ou `bounce` pour le comique |
| **Anticipation** | Petit mouvement inverse avant l'action. `h.jump` l'intègre (écrasement avant le saut). Pour un lancer, reculer le bras 0,15 s avant |
| **Écrasement et étirement** | `sx`/`sy` du personnage, en gardant le volume (`sx ≈ 1 / sy`). `h.jump(t, t0)` renvoie `{ y, sx, sy }`. À l'impact, `sy: 0.8, sx: 1.2` pendant 0,1 s |
| **Arcs** | Les trajectoires naturelles sont courbes : `h.along([[x0, y0], [xm, ym], [x1, y1]], k)` ou une parabole `y = y0 - 4 * hmax * k * (1 - k)` |
| **Chevauchement** | Les parties secondaires suivent avec retard : cape, queue, cheveux, objet tenu. Réutiliser la même fonction avec `t - 0.08` |
| **Pauses** (holds) | Tenir une pose 0,3 à 0,6 s après une action forte, pour qu'on la lise. Puis repartir |
| **Exagération** | Une expression change d'un coup (`expr`), avec un effet (`h.fx.speedLines`, `h.sfx`) et un mouvement de caméra |
| **Mise en scène** | Une seule action principale à la fois, au centre de l'attention. Le reste bouge peu |
| **Vie permanente** | Les personnages respirent, clignent et bougent légèrement d'eux-mêmes. Ajouter un zoom lent de caméra sur les plans fixes |

## 2. Recettes

```js
// Entrée en marchant depuis la gauche, arrêt en douceur
const x = h.tween(t, 0, 1.3, -180, 540, 'out');
s += h.char({ x, y: 1440, s: 1.6, t, walk: t < 1.3 ? 2.2 : 0 });

// Apparition « pop » avec fumée
s += h.g(h.char({ x: 0, y: 0, s: 1.5, t }), { x: 540, y: 1440, s: h.pop(t, 1.0) }) + h.fx.poof(t, 0.95, { x: 540, y: 1200 });

// Saut avec écrasement + poussière à la réception
const j = h.jump(t, 1.0, 0.6, 200);
s += h.char({ x: 540, y: 1440 + j.y, sx: j.sx, sy: j.sy, s: 1.6, t, arms: j.y < -20 ? 'up' : 'idle', shadow: j.y > -10 });
s += h.fx.dust(t, 1.6, { x: 540, y: 1440 });

// Choc : secousse de caméra + étoile d'impact + expression
h.camera({ shake: h.shakeXY(t, 2.0, 0.4, 24) });
s += h.fx.impact(t, 2.0, { x: 540, y: 900 }) + h.char({ ..., expr: t > 2 ? 'dizzy' : 'happy' });

// Course : décor qui défile, personnage penché, traits de vitesse
s += h.scrollX(h.city(1330, { seed: 8 }), t, 700) + h.fx.actionLines(t, { y: 1000 });
s += h.char({ x: 500, y: 1440, s: 1.6, t, walk: 3.4, lean: 10 });

// Objet lancé en cloche, qui tourne
const k = h.k(t, 3, 3.8, 'linear'), [px, py] = h.along([[300, 1000], [540, 500], [800, 1100]], k);
s += h.prop('ball', { x: px, y: py, r: k * 720, s: 0.6 });

// Réaction en gros plan (le visage remplit l'écran)
h.camera({ zoom: 2.2, y: 800 });   // y ≈ hauteur de la tête du personnage dans le monde
s += h.fx.speedLines(t, { x: 540, y: 800 });

// Clignotement, flottement, battement
const flotte = h.osc(t, 0.5, 20), bat = h.pulse(t, 2, 0.9, 1.1);
```

**Dialogue à deux personnages.** Chacun parle dans ses intervalles, regarde l'autre et a sa bulle. `h.say` place la bulle au-dessus de la tête et arrête la pointe au bord de la tête ; avec `h.bubble` et une pointe `to` posée sur la bouche, la pointe traverse le visage.

```js
const A = [[0.2, 1.8], [4.0, 5.2]], B = [[2.0, 3.8]];
s += h.char({ x: 300, y: 1440, s: 1.4, t, talk: A, look: [0.6, 0], seed: 1 });
s += h.say(h.last, 'Tu as fini ?', { t, t0: 0.2, t1: 1.8 });
s += h.char({ x: 780, y: 1440, s: 1.4, t, talk: B, look: [-0.6, 0], flip: true, seed: 2, hair: 'long' });
s += h.say(h.last, 'Presque…', { t, t0: 2.0, t1: 3.8 });
```

## 3. Caméra

- **Zoom lent** sur tout plan de plus de 2 s : `zoom: h.tween(t, 0, dur, 1, 1.1)`.
- **Zoom « coup de poing »** sur un mot fort, avec des images clés : `zoom: h.keys(t, [[1.9, 1], [2.0, 1.35, 'out'], [2.6, 1.15]])`.
- **Panoramique** : animer `x` (de 540 vers 900) pour révéler un élément. Les décors débordent de 420 px de chaque côté.
- **Secousse** : `shake: h.shakeXY(t, t0, durée, amplitude)`.
- **Parallaxe** : `h.layer(0, ciel)` reste fixe, `h.layer(0.4, montagnes)` bouge peu, le monde bouge normalement, `h.layer(1.3, buissons au premier plan)` bouge davantage.
- Le calque d'interface (`h.ui`, accroches, sous-titres) n'est jamais affecté par la caméra.

## 4. Plans et transitions

- **Durée d'un plan** : 1,5 à 3 s. Une action par plan. L'arrivée d'un nouveau plan relance l'attention.
- **Transitions** :
  - `cut` (défaut, le plus dynamique) ;
  - `whip` (énergie, enchaînement rapide) ;
  - `flash` (choc, révélation) ;
  - `zoom` (entrer dans un détail) ;
  - `fade` ou `dip` (temps qui passe) ;
  - `slide`, `wipe` (liste, étapes) ;
  - `iris` (fin, effet vintage) ;
  - `spin` (absurde).
  Durée `trDur` : 0,2 à 0,4 s.
- **Continuité** : garder les mêmes réglages de personnage d'un plan à l'autre. Les mettre dans une constante (`const HERO = {...}`) et l'étaler (`h.char({ ...HERO, x, y, t })`). Garder aussi la même direction de regard et de déplacement.

## 5. Voix et sous-titres

1. L'utilisateur fournit sa voix (mp3, wav, m4a). Rendu : `--audio voix.mp3`, avec `duration: 'audio'` dans la scène.
2. `talk: true` fait suivre la voix aux bouches. Avec plusieurs personnages, donner à chacun ses intervalles de parole.
3. `h.subsAuto(TEXTE, t)` répartit le texte (le script lu) sur les passages parlés. C'est précis à la phrase, approximatif au mot.
4. Pour un calage au mot près, écrire les instants à la main : `h.captions([[0.3, 1.1, 'Tu savais'], [1.1, 2.0, 'que les *chats*'], ...], t)`.
   Pour trouver les instants : sortir l'enveloppe en image (`--sheet` avec la bouche visible), ou utiliser un outil de transcription horodatée s'il est disponible.
5. Faire réagir le décor à la voix : `h.voice(t)` (0 à 1) peut piloter un rebond, une lumière ou une échelle.

## 6. Musique et bruitages

`--audio` sert à la synchro : n'y mettre que la voix, sinon les bouches suivent la musique.
Ajouter ensuite la musique sous la voix :

```bash
ffmpeg -i video.mp4 -i musique.mp3 -filter_complex "[1:a]volume=0.25[m];[0:a][m]amix=inputs=2:duration=first:normalize=0[a]" \
  -map 0:v -map "[a]" -c:v copy -c:a aac -b:a 192k final.mp4
```

Avec un ffmpeg antérieur à la version 5, retirer `:normalize=0`.

Sans voix (vidéo muette ou musicale) : rendre sans `--audio`, puis ajouter la musique avec `-map 0:v -map 1:a -shortest`.
Les bruitages se placent de la même façon, aux instants des effets visuels (`adelay=2000|2000` pour 2 s).

## 7. Rythme TikTok

| Moment | Contenu |
|---|---|
| 0 à 1 s | Accroche : texte `h.hook`, visage expressif ou action en cours. Jamais d'introduction lente |
| 1 à 4 s | Mise en place : qui, où, quel problème |
| Milieu | Escalade : chaque plan ou phrase ajoute quelque chose. Un changement visuel toutes les 1 à 2 s |
| Fin | Chute, révélation ou punchline. Une pause de 0,5 à 1 s pour rire, puis fin nette ou boucle |

- Format « liste » (top 5, 3 astuces) : un plan par élément, avec un compteur (`h.text('1/5', ...)`) ou une barre (`h.progress`).
- Format « POV » : caméra à hauteur du personnage, texte « POV : ... » en accroche, réaction en gros plan.
- Format « mon perso dans N styles » : `examples/styles-defile.js`.

## 8. Boucles parfaites (GIF, stickers, fonds)

- Tout ce qui bouge doit avoir une période qui divise la durée. Avec `duration: 2`, utiliser `h.osc(t, 0.5)`, `h.osc(t, 1)` ou `h.loop(t, 2)`, jamais `h.osc(t, 0.7)`.
- Les clignements automatiques ne sont pas périodiques : passer `blink: false`, ou un nombre qui dépend de `h.loop`.
- `--gif` produit un GIF 540 px à 15 i/s. Pour un sticker détouré : `--transparent -o sticker.webm` (VP9 avec transparence) ou une suite de PNG.

## 9. Mise au point et performances

- Itérer en `--sheet 12` (quelques secondes), puis `--still t` sur les instants douteux, puis le rendu complet.
- `--from 3 --to 5 --scale 0.5` refait seulement un passage, en basse définition.
- Vitesse mesurée sur 4 cœurs (scène `parle.js`, 1080 × 1920, 150 images) : environ 35 images par seconde en cartoon, plus 3 à 4 s de lancement et d'encodage. Néon : à peu près pareil. Aquarelle : environ 1,7 fois plus lent. Craie : environ 2 fois plus lent. Pixel : environ 2 fois plus rapide. Une scène chargée (foule, nombreux effets) ralentit tous les styles.
- Une erreur JavaScript arrête le rendu et affiche l'instant `t` fautif.
- Les avertissements `[scène]` (objet, couleur ou décor inconnu) n'arrêtent pas le rendu : les lire.

---
name: sfx-forge
description: Génère des bruitages de jeu rétro et des jingles par synthèse procédurale (pièce, saut, laser, explosion, power-up, coup, dash, rebond, clic d'interface, victoire, défaite, niveau supérieur). Produit des fichiers WAV, un aperçu forme d'onde et spectrogramme à vérifier visuellement, un fichier de paramètres modifiable, et un runtime JS qui joue les sons dans le navigateur sans aucun fichier audio. À utiliser quand un jeu a besoin de sons ou de musiquettes et qu'il n'y a pas d'assets audio, quand l'utilisateur demande des effets sonores, des SFX, du son 8-bit ou chiptune, ou veut ajuster un son (« plus aigu », « plus court », « plus lourd »).
---

# sfx-forge

Synthétiseur déterministe : un son est une poignée de nombres (forme d'onde, enveloppe, glissement de hauteur, filtres). Les mêmes paramètres donnent toujours exactement les mêmes échantillons. Un jeu peut donc embarquer ses sons sous forme de paramètres au lieu de fichiers.

## Boucle de travail

1. Génère des variantes à partir des presets :
   ```bash
   node <dossier-du-skill>/scripts/sfx.mjs make coin jump hit explosion win --variants 3 --out assets/sfx --js
   ```
   Le script écrit `coin_1.wav`, `coin_2.wav`…, un `sounds.json` avec les paramètres complets, un `preview.png` et `sfx.js` (avec `--js`).
2. **Ouvre `preview.png`**. Tu ne peux pas écouter, mais tu peux vérifier la forme. Durée et attaque sur la forme d'onde ; montée ou descente de hauteur, bruit ou son pur sur le spectrogramme (graves en bas). Repère les sons coupés net, trop longs, saturés (`CLIPPED` en rouge) ou presque silencieux.
3. Fais écouter les WAV à l'utilisateur et demande lesquels garder. C'est lui qui a des oreilles.
4. Ajuste dans `sounds.json`. Supprime les variantes rejetées, renomme les entrées gardées (`coin`, `jump`…), modifie des paramètres, puis :
   ```bash
   node <dossier-du-skill>/scripts/sfx.mjs render assets/sfx/sounds.json --out assets/sfx --js
   ```

`list` affiche les presets et toutes les plages de paramètres. `show coin --seed 4` affiche les paramètres d'un preset.

## Presets

`coin` pièce/bonus · `jump` saut · `laser` tir · `explosion` · `powerup` · `hit` dégât/coup · `blip` sélection · `land` atterrissage · `dash` souffle/esquive · `bounce` ressort · `ui` clic d'interface · `win` jingle de victoire · `lose` jingle de défaite · `levelup` arpège montant. `--seed` choisit la famille de variations ; `--variants N` en fait N à la suite.

## Format de `sounds.json`

Chaque entrée est de l'une de ces trois formes :

```json
{
  "coin": { "preset": "coin", "seed": 4, "freq": 1400 },
  "boom": { "wave": "noise", "freq": 90, "sustain": 0.2, "decay": 0.7, "lowpass": 3000, "lowpassSweep": -2 },
  "fanfare": { "type": "jingle", "notes": "C5 E5 G5 C6:3", "step": 0.09, "voice": { "wave": "square", "duty": 0.25 } }
}
```

1. **Preset et seed**, plus des paramètres qui remplacent ceux du preset.
2. **Paramètres complets** : les clés absentes prennent leur valeur par défaut.
3. **Jingle** : notes `C5`, `F#4`, `Bb3`, durée en pas après `:`, `-` pour un silence. `step` est la durée d'un pas en secondes, `transpose` est en demi-tons, `voice` contient des paramètres de son.

Une clé inconnue est refusée avec une suggestion (`"freqq" → did you mean "freq"?`). Une valeur hors plage est ramenée dans la plage, avec un avertissement.

## Traduire une demande en paramètres

| Demande | Paramètres |
|---|---|
| plus aigu / plus grave | `freq` ×1.5 / ×0.66 (ou `transpose` pour un jingle) |
| plus court / plus long | `decay` et `sustain` (secondes) |
| plus percutant | `punch` 0.4–0.8, `attack` 0 |
| plus doux, moins agressif | `wave` `triangle` ou `sine`, `lowpass` 2000–4000 |
| plus lourd, plus sourd | `freq` plus bas, `lowpass` plus bas, `lowpassSweep` négatif |
| plus rétro, crade | `crush` 0.2–0.5, `wave` `square` avec `duty` 0.125 |
| qui monte / qui descend | `slide` positif / négatif (octaves par seconde) |
| « boing » | `slide` positif avec `slideAccel` négatif, un peu de vibrato |
| tremblé | `vibratoDepth` 0.3–1 demi-ton, `vibratoRate` 6–20 Hz |
| métallique, phasé | `flanger` 2–8 ms, `flangerSweep` |
| deux notes (pièce) | `arpTime` 0.04–0.08 s, `arpSemis` 5, 7 ou 12 |
| répétitif (alarme, power-up) | `repeat` 0.06–0.15 s |

## Intégrer

- **Sans fichiers audio** : inclus `sfx.js` (balise `<script>` ou contenu collé dans le HTML), puis `Sfx.play('coin')`. Options : `{ volume: 0.5, pitch: -3, vary: 1 }`, en demi-tons ; `vary` ajoute une variation aléatoire pour que les sons répétés (pas, tirs) ne lassent pas. `Sfx.setVolume(v)` règle le volume général, `Sfx.mute()` coupe ou remet le son. Le contexte audio se débloque tout seul au premier clic ou à la première touche, comme l'exigent les navigateurs.
- **Avec des fichiers** : les `.wav` (mono 16 bits, 44,1 kHz par défaut, `--rate 22050` pour diviser leur poids par deux) marchent partout : `new Audio()`, Howler, `this.load.audio` de Phaser, Godot, Unity.
- **Mixage** : `--normalize` ramène chaque son à -20 dBFS RMS, sans dépasser -1 dBFS en crête. Sans normalisation, les volumes relatifs des presets sont déjà raisonnables.

## Limites

Ce sont des sons de synthèse au style 8/16-bit : parfaits pour l'arcade et le prototype. Ils ne remplacent ni des sons réalistes (voix, ambiances, instruments acoustiques) ni une vraie musique de fond.

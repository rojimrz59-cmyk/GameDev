# 09 · Analytics, diagnostic et itération

## Sommaire
1. Où trouver les chiffres
2. Les métriques qui comptent (et les ratios à calculer)
3. Repères chiffrés (et pourquoi ta médiane prime)
4. L'entonnoir de diagnostic en 5 étapes
5. Table des symptômes → causes → actions
6. Lire une courbe de rétention
7. Quand juger une vidéo
8. Méthode d'expérimentation
9. Revue hebdomadaire
10. Utiliser `scripts/analyse_stats.py`

---

## 1. Où trouver les chiffres

**TikTok Studio** (dans l'app : Profil → menu → TikTok Studio ; sur le web : tiktok.com/tiktokstudio) → **Analytics** :
- **Vue d'ensemble** : vues, vues du profil, likes, commentaires, partages, abonnés, sur 7, 28 ou 60 jours (et plus selon les comptes). Les données d'ensemble sont **téléchargeables** depuis la version web.
- **Contenu** : liste des vidéos et accès aux analytics de chacune.
- **Abonnés** : genre, âge, pays, **heures et jours d'activité**.
- **Par vidéo** : vues, temps de visionnage total, **temps de visionnage moyen**, **% ayant regardé la vidéo entière**, **courbe de rétention**, nouveaux abonnés, **sources de trafic** (Pour toi, profil, abonnés, recherche, son, autre), **requêtes de recherche**, types de spectateurs (nouveaux ou récurrents, abonnés ou non), likes, commentaires, partages, enregistrements.

L'intitulé exact des métriques varie selon la version de l'app. Mappe les noms visibles sur les concepts ci-dessous.

**TikTok Studio → Statut du compte** : avertissements et restrictions. À vérifier **avant** tout diagnostic de qualité si les vues s'effondrent soudainement.

## 2. Les métriques qui comptent

| Métrique | Calcul | Ce qu'elle mesure | Étape de l'entonnoir |
|---|---|---|---|
| **Part Pour toi** | Vues Pour toi / vues totales | La vidéo est-elle poussée aux inconnus ? | Distribution |
| **Rétention à 2-3 s** | Lue sur la courbe | Le hook | Accroche |
| **% de visionnage moyen** | Temps moyen / durée × 100 | La tenue globale | Rétention |
| **% vidéo entière** | Donnée TikTok | La complétion (dépend fortement de la durée) | Rétention |
| **Partages / 1 000 vues** | Partages / vues × 1 000 | Valeur sociale, propagation | Réaction |
| **Enregistrements / 1 000 vues** | Enregistrements / vues × 1 000 | Utilité durable | Réaction |
| **Commentaires / 1 000 vues** | Commentaires / vues × 1 000 | Conversation | Réaction |
| **Taux d'engagement (sur vues)** | (likes + commentaires + partages + enregistrements) / vues × 100 | Réaction globale | Réaction |
| **Abonnés / 1 000 vues** | Nouveaux abonnés / vues × 1 000 | Promesse de suite, identité | Conversion |
| **Part recherche** | Vues recherche / vues totales | Potentiel durable | Distribution (2e moteur) |
| **Vues / médiane du compte** | Vues / médiane des N dernières vidéos | Performance relative (l'indicateur n°1) | Global |

Les **likes seuls** disent peu de chose. Les partages, les enregistrements et la rétention sont plus informatifs.

## 3. Repères chiffrés

> **Règle d'or** : compare d'abord une vidéo à **la médiane de tes 10 à 30 dernières vidéos**. Les repères publics ne servent qu'à situer un compte sans historique.

| Indicateur | Repère indicatif | Source / confiance |
|---|---|---|
| Taux d'engagement (sur vues) | En moyenne autour de 3,4 à 4,4 % ; légèrement plus élevé pour les petits comptes | Socialinsider 2025-2026, Dash Social 2026 · Convergent |
| Rétention à 3 s | Moins de 50 % = hook faible ; 60 à 70 % = correct ; plus de 75 % = fort | Blogs d'éditeurs · Faible, à recalibrer |
| % de visionnage moyen, vidéos de moins de 20 s | Plus de 70 % (le revisionnage peut dépasser 100 %) | Empirique · Faible |
| % de visionnage moyen, 20 à 45 s | Plus de 50 % | Empirique · Faible |
| % de visionnage moyen, 45 à 90 s | Plus de 40 % | Empirique · Faible |
| % de visionnage moyen, plus de 90 s | Plus de 30 % | Empirique · Faible |
| Partages + enregistrements / 1 000 vues | Moins de 5 faible ; 5 à 15 correct ; plus de 20 fort (très variable selon la niche : les tutos sont enregistrés, l'humour est partagé) | Empirique · Faible |
| Abonnés / 1 000 vues | Moins de 1 faible ; 1 à 5 correct ; plus de 5 fort (dépend de la promesse de suite) | Empirique · Faible |

Les repères « empiriques » sont des heuristiques de travail tirées de la pratique, pas des statistiques publiées. Annonce-les comme telles.

## 4. L'entonnoir de diagnostic en 5 étapes

Diagnostique **dans l'ordre** et corrige **la première étape cassée**. Améliorer la conversion d'une vidéo que personne ne voit ne sert à rien.

```
1. DISTRIBUTION  → La vidéo est-elle montrée à des inconnus ?   (vues, part Pour toi, statut du compte)
2. ACCROCHE      → Les gens restent-ils après 2-3 s ?          (courbe de rétention au début)
3. RÉTENTION     → Restent-ils jusqu'au gain ?                 (% visionnage moyen, forme de la courbe)
4. RÉACTION      → Agissent-ils ?                              (partages, enregistrements, commentaires / 1 000 vues)
5. CONVERSION    → S'abonnent-ils / achètent-ils ?             (abonnés / 1 000 vues, visites profil, clics)
```

## 5. Table des symptômes → causes → actions

| Symptôme | Étape | Causes probables (par ordre) | Actions |
|---|---|---|---|
| Vues quasi nulles (moins de 100 à 48 h), part Pour toi faible | Distribution | 1) Restriction (statut du compte, non-éligibilité au fil Pour toi) 2) Compte de moins de 16 ans 3) Contenu non original (repost, filigrane) 4) Sujet sensible (biens réglementés, choquant) | Vérifier Statut du compte et Content Check Lite ; contester si erreur ; supprimer la cause (originalité, règles) |
| Toutes les vidéos plafonnent au même niveau bas (par ex. 200 à 500) | Accroche / rétention | Le premier lot n'est pas convaincu : hook faible, sujet peu intéressant, démarrage lent | Refondre les hooks (04), tester 3 types différents sur 6 vidéos, couper les intros |
| Rétention à 3 s faible (moins de 50-60 %) | Accroche | Frame 1 statique, texte absent ou illisible, promesse vague, intro de présentation, hook décalé par rapport au public | Hook visuel fort, texte du hook, promesse spécifique, première phrase sans préambule |
| Bonne accroche, puis chute régulière | Rétention | Rythme lent, redites, vidéo trop longue, pas de relances | Couper 20-30 %, relances toutes les 5-8 s, montage plus dense |
| Chute brutale à un moment précis | Rétention | Ce moment-là : passage ennuyeux, promesse livrée trop tôt, CTA en milieu de vidéo, changement de sujet | Regarder la seconde exacte : couper ou réécrire ce passage, déplacer le gain ou le CTA |
| Bonne rétention mais peu de partages et d'enregistrements | Réaction | Contenu agréable mais pas utile ni émouvant, aucune raison d'envoyer | Ajouter une valeur pratique (enregistrement) ou sociale (« envoie à… »), plus d'intensité (03 §4) |
| Beaucoup de vues, peu d'abonnés | Conversion | Pas de promesse de suite, sujet hors niche (public non qualifié), profil peu clair | Séries (« Partie 2 »), rester dans la niche, optimiser bio et vidéos épinglées (02 §5) |
| Visites du profil, mais pas d'abonnement | Conversion | Profil incohérent, couvertures illisibles, dernières vidéos faibles | Bio claire, vidéos épinglées, cohérence de la grille |
| Beaucoup de commentaires négatifs | Réaction (négative) | Clickbait non tenu, erreur factuelle, ton | Tenir la promesse, corriger publiquement, vérifier les faits |
| Vues qui montent lentement pendant des semaines | Recherche | Le trafic de recherche fonctionne | Produire plus de vidéos de ce type, ciblées sur les mots-clés |
| Chute soudaine de toutes les vues | Distribution ou contexte | Restriction, changement de niche, saturation du format, saisonnalité | Statut du compte, puis comparer les formats, puis renouveler les hooks et formats |

## 6. Lire une courbe de rétention

| Forme | Interprétation | Action |
|---|---|---|
| **Falaise au début** (perte de plus de 40-50 % avant 3 s) | Hook raté ou mauvais public | Hook |
| **Pente douce régulière** | Normal ; plus elle est plate, mieux c'est | Densifier, raccourcir |
| **Marche d'escalier** (chute brutale à t = X) | Passage problématique précis | Analyser la seconde X |
| **Bosse** (remontée) | Revisionnage d'un passage (moment fort, info dense, détail) | Reproduire ce type de moment ; éventuellement ralentir ce passage |
| **Courbe qui finit haute** (plus de 40-50 % à la fin, pour une vidéo de plus de 30 s) | Très bonne tenue et fin efficace | Modèle à décliner |
| **Plus de 100 % en moyenne** | Revisionnages en boucle (vidéos courtes) | Excellent pour les formats courts ; vérifier que la boucle est voulue |

## 7. Quand juger une vidéo

- **Fil Pour toi** : premier jugement à **48-72 h**. La plupart des vidéos ont fait l'essentiel de leurs vues en 7 jours.
- **Recherche** : juge à **30 jours**.
- **Actu** : 24 h suffisent.
- Ne tire **aucune conclusion d'une seule vidéo**. Il faut au moins 3 à 5 vidéos par variante testée pour voir une tendance, 10 et plus pour une conclusion solide.

## 8. Méthode d'expérimentation

1. **Hypothèse écrite** : « Si je commence par le résultat plutôt que par la question, la rétention à 3 s passe de 55 à 65 %. »
2. **Une seule variable** change (type de hook, durée, format, sujet, horaire…). Le reste est stable.
3. **Taille** : 3 à 5 vidéos par variante, sujets comparables.
4. **Mesure** sur le bon indicateur (le hook se juge sur la rétention à 3 s, pas sur les abonnés).
5. **Décision** : adopter, rejeter ou retester. Consigne-la dans le journal d'expériences (`assets/revue-hebdo.md`).
6. **Règle des 70/30** : 70 % de vidéos sur ce qui marche, 30 % de tests.

Variables à tester, par ordre d'impact habituel : **sujet et angle**, puis **hook**, puis **format**, puis **durée**, puis **rythme de montage**, puis **fin et CTA**, puis **horaire**.

## 9. Revue hebdomadaire (30 minutes)

Gabarit : `assets/revue-hebdo.md`.
1. Exporter ou noter les chiffres de la semaine (tableau `assets/modele-stats.csv`).
2. Lancer `analyse_stats.py`.
3. Identifier : la meilleure vidéo (pourquoi ?), la pire (quelle étape a cassé ?), la tendance de la médiane.
4. Lire les commentaires : questions, idées, objections.
5. Mettre à jour la banque de hooks et la banque d'idées.
6. Décider des 1 à 2 tests de la semaine suivante.
7. Planifier les vidéos (70 % de valeurs sûres, 30 % de tests).

## 10. Utiliser `scripts/analyse_stats.py`

```bash
python3 scripts/analyse_stats.py --modele > stats.csv     # génère le gabarit de colonnes
python3 scripts/analyse_stats.py stats.csv                  # rapport Markdown sur la sortie standard
python3 scripts/analyse_stats.py stats.csv --sortie rapport.md
```

- Accepte les séparateurs `,` et `;`, les décimales à virgule, et les nombres comme `12,3k`, `1.2M` ou `45 %`.
- Colonnes minimales : `titre`, `vues`. Plus il y a de colonnes (durée, temps moyen, partages, enregistrements, abonnés, rétention à 3 s, part Pour toi), plus le diagnostic est précis.
- Le rapport donne : les médianes du compte, le classement relatif (🚀 outlier ≥ 3× la médiane), l'étape qui casse pour chaque vidéo, des comparaisons par format, tranche de durée et jour de publication (avec un avertissement si l'échantillon est petit), et des recommandations.
- **Interprète** le rapport, ne le recopie pas : le script calcule, toi tu donnes le verdict, les causes et les 3 actions.

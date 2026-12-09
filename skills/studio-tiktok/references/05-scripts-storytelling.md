# 05 · Scripts et storytelling pour la rétention

## Sommaire
1. Les 9 mécanismes de rétention
2. Budget de mots et durée cible
3. Choisir la durée
4. 14 structures de script prêtes à l'emploi
5. Écrire pour l'oral
6. Les fins : boucle, CTA, cliffhanger
7. Méthode d'écriture en 6 passes
8. Format de script attendu

---

## 1. Les 9 mécanismes de rétention

1. **Boucle ouverte** : poser une question dont la réponse arrive plus tard (« …et le troisième, c'est celui qui m'a fait économiser le plus »). Chaque boucle fermée doit être **remplacée** par une nouvelle avant la fin.
2. **« Mais / donc », plutôt que « et puis »** : l'histoire avance par **conflits et conséquences**, pas par addition (principe attribué aux créateurs de *South Park*). « J'ai acheté ce produit, **mais** il a cassé au bout de 2 jours, **donc** j'ai fait un test… » plutôt que « J'ai acheté ce produit, et puis je l'ai testé, et puis… ».
3. **Relance (re-hook)** toutes les 5 à 8 secondes environ : nouvelle question, retournement, changement de plan, chiffre choc, « Et là, ça devient intéressant ». Marque-les 🔁 dans le script.
4. **Gain à la bonne place** : le gain principal (💎) arrive **tard mais pas trop**. Typiquement entre 60 et 85 % de la durée, avec des petits gains réguliers avant. Si tout est donné à 20 %, la suite décroche ; s'il n'arrive jamais, c'est du clickbait.
5. **Spécificité** : chiffres, noms, lieux, durées. Le concret retient plus que l'abstrait.
6. **Montrer plutôt que dire** : chaque affirmation importante a une preuve visuelle (démo, capture, objet).
7. **Densité** : chaque phrase apporte une information, une émotion ou une progression. Coupe les transitions creuses (« donc voilà », « du coup », « en fait »).
8. **Contraste et rythme** : alterner phrases courtes et un peu plus longues, voix forte et voix basse, gros plan et plan large.
9. **Fin qui boucle** : la dernière phrase renvoie à la première (revisionnage) ou relance vers une action ou une suite.

## 2. Budget de mots et durée cible

En français, un débit dynamique « TikTok » tourne autour de **2,5 à 3,2 mots par seconde** (150 à 190 mots par minute). Défaut de calcul : **2,7 mots/s**. Mesure ton propre débit en chronométrant une prise.

| Durée cible | Mots (à 2,7 mots/s) | Usage typique |
|---|---|---|
| 7-15 s | 15-40 | Blague, avant/après, démonstration visuelle, boucle |
| 20-35 s | 55-95 | Astuce, bon plan, réponse rapide, actu flash |
| 45-60 s | 120-160 | Explication, tuto, storytime court, actu 60 s |
| 61-90 s | 165-240 | Éligible Creator Rewards (plus d'1 min), tuto détaillé, récit |
| 2-3 min | 320-480 | Analyse, récit complet, test, sujet de recherche (si la rétention tient) |

Vérifie avec `python3 scripts/duree_script.py script.txt --cible 45`.

## 3. Choisir la durée

**Règle de base** : la vidéo dure **le temps nécessaire pour tenir la promesse, et pas une seconde de plus.**

- **[Convergent]** Les études divergent : les vidéos courtes (moins de 30 s) ont souvent le meilleur taux d'engagement, les plus longues (plus de 60 s) obtiennent plus de portée et de temps de visionnage total dans certaines analyses (Buffer, Socialinsider). Il n'y a pas de durée magique.
- **Creator Rewards** ne paie que les vidéos **de plus d'une minute**. Si la monétisation par les vues est un objectif, développe des formats d'au moins 61 secondes **qui tiennent la rétention** : plus de contenu, pas plus de remplissage.
- **Test pratique** : pour un même format, compare la médiane du % de visionnage et des vues entre deux tranches de durée (`analyse_stats.py` le fait). Si allonger fait chuter le % de visionnage sans augmenter le temps total ni les vues, raccourcis.
- **Raccourcir de 20 à 30 %** est presque toujours la première amélioration d'un premier montage.

## 4. 14 structures de script prêtes à l'emploi

> Temps indicatifs pour une vidéo de 45 s. Adapte proportionnellement.

### 1. Le tuto express (problème → étapes → résultat)
0-2 s hook (résultat ou problème) · 2-5 s promesse (« 3 étapes ») · 5-35 s étapes avec démo, une relance avant la dernière (« la 3e est la plus importante ») · 35-45 s résultat final et boucle.

### 2. La liste (« N choses »)
Hook avec le chiffre · élément le plus fort **en 2e ou 3e position** (pas en 1er, sinon décrochage ; pas en dernier si la liste est longue) · teaser du meilleur (« le dernier va te surprendre ») · fin sur le meilleur ou sur une question.

### 3. Le mythe contre la réalité
Croyance énoncée (« Tout le monde pense que… ») · « Faux » plus la preuve · explication du pourquoi · ce qu'il faut faire à la place · fin : « Envoie ça à quelqu'un qui y croit encore. »

### 4. L'histoire en 3 actes (storytime)
Hook = moment le plus fort ou conséquence (« J'ai perdu 800 € à cause d'un SMS ») · situation de départ (5 s max) · complications « mais / donc » · climax · leçon en une phrase · boucle sur la phrase d'ouverture.

### 5. L'avant / après
Montrer l'**après** d'abord (2 s) · « Voilà comment » · étapes en accéléré · retour sur l'avant pour le contraste · résultat final.

### 6. Le test (« j'ai testé X »)
Hook : promesse virale ou prix · protocole en 1 phrase (crédibilité) · test en action · rebondissement · verdict chiffré · pour qui c'est utile ou non.

### 7. La comparaison (X vs Y)
Split-screen · critères annoncés (3 maximum) · critère par critère avec un gagnant à chaque fois · verdict final nuancé (« si tu es [profil A] prends X, si tu es [profil B] prends Y »), qui incite à l'enregistrement.

### 8. Le classement (tier list)
Annonce · du moins bon au meilleur, avec une surprise au milieu · le n°1 justifié · « Et toi, ton classement ? » (qui génère des commentaires).

### 9. L'explicateur actu (60 s)
Hook : fait marquant en 1 phrase · « Ce qui s'est passé » (faits datés et sourcés, citations exactes) · « Pourquoi c'est important » · « Ce que ça change pour toi » · « Ce qu'on ne sait pas encore » (honnêteté, crédibilité) · source à l'écran ou en légende.

### 10. La démo produit (bons plans / Shop)
0-2 s : le produit **en action** avec le problème résolu, plus le prix · 2-6 s : ce que c'est et pour qui · 6-25 s : démo et preuve (gros plans, test réel) · 25-35 s : limites honnêtes (crédibilité, moins de retours) · 35-45 s : prix et où le trouver, mention de partenariat ou d'affiliation. **Le produit doit apparaître dans les 2-3 premières secondes** : un hook brillant qui cache le produit fait des vues mais pas de ventes.

### 11. La réaction / stitch
Clip original court (2-5 s, la phrase clé) · réaction immédiate (accord, désaccord) · argument avec preuve · conclusion utile. **Ta part doit être majoritaire et transformer le propos.**

### 12. Le POV / la mise en situation
Texte « POV : [situation identifiable] » · jeu de rôle court · chute ou retournement · boucle.

### 13. La réponse à un commentaire
Commentaire incrusté (hook visuel) · « Bonne question » est inutile, réponds directement · réponse avec preuve · prolongement (« et si tu veux aller plus loin… ») · invitation à poser d'autres questions.

### 14. La série épisodique
Rappel en 2 s (« Partie 4 : on avait trouvé… ») · nouvelle question · développement · cliffhanger · « Partie 5 demain » (seulement si c'est vrai).

## 5. Écrire pour l'oral

- **Une idée par phrase**, 18 mots maximum dans la plupart des cas.
- **Tutoiement direct** (« tu ») si la niche s'y prête, sinon « vous » constant.
- **Verbes d'action** et présent de narration (« Je rentre, je vois le prix, je bloque »).
- **Pas de tournures écrites** (« Par ailleurs », « En effet », « Il convient de »).
- **Chiffres arrondis à l'oral** (« presque 50 € ») mais exacts à l'écran (« 47,90 € »).
- **Lis à voix haute** : si tu butes, réécris.
- **Tics à couper** : « en fait », « du coup », « donc voilà », « genre », « tu vois », « euh », « bon bah ». Le script `duree_script.py` les repère.

## 6. Les fins : boucle, CTA, cliffhanger

| Fin | Quand | Exemple |
|---|---|---|
| **Boucle** (la fin rejoint le début) | Vidéos courtes, revisionnage | Dernière phrase « …et c'est pour ça que » qui enchaîne sur la première phrase « personne ne te dit ça ». |
| **CTA partage** | Contenu utile ou indignant | « Envoie ça à quelqu'un qui [situation]. » |
| **CTA enregistrement** | Tuto, liste, bon plan | « Enregistre pour l'avoir sous la main le jour où… » |
| **CTA commentaire** | Débat, classement, question | Une question précise et facile (« Tu prends lequel, A ou B ? »), pas « Dis-moi en commentaire ce que tu en penses ». |
| **CTA abonnement** | Séries | « Partie 2 demain, abonne-toi pour ne pas la rater » (seulement si c'est vrai). |
| **Cliffhanger** | Séries, récits | « …et c'est là que j'ai reçu l'appel. » (avec une suite réellement publiée) |

**Un seul CTA** par vidéo. Place-le **après** le gain principal, jamais avant (sinon les gens partent).

**Attention** : un CTA qui promet une fausse récompense (« like et tu gagnes… »), ou un « like pour like », relève de la manipulation d'engagement et rend la vidéo non éligible au fil Pour toi.

## 7. Méthode d'écriture en 6 passes

1. **Promesse** : écris la phrase « Après cette vidéo, le spectateur [sait / peut / ressent] … ».
2. **Squelette** : choisis une structure (§4) et pose les blocs avec leurs temps.
3. **Premier jet** complet, sans te censurer.
4. **Coupe** : supprime 20 à 30 % (redites, contexte inutile, transitions).
5. **Relances et preuves** : place les 🔁 et associe une image à chaque affirmation.
6. **Hook en dernier** : réécris le hook en 3 variantes maintenant que tu sais exactement ce que la vidéo délivre. Vérifie l'alignement hook → gain.

## 8. Format de script attendu

Tableau minuté (voir `SKILL.md` §5.1) :

| Temps | Voix (texte exact) | Image / plan | Texte écran / effet / son |
|---|---|---|---|
| 0:00-0:02 | « … » | Gros plan … | TEXTE HOOK · son « whoosh » |
| 0:02-0:06 | « … » 🔁 | … | … |
| … | … 💎 | … | … |

Pour la vérification automatique, fournis aussi le texte parlé seul avec des sections `[HOOK]`, `[CORPS]` et `[FIN]` (format lu par `scripts/duree_script.py`).

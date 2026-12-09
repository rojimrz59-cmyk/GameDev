# 01 · Comment TikTok distribue les vidéos

> Légende de confiance utilisée dans tout le skill :
> **[Officiel]** = TikTok l'a écrit · **[Fuite]** = document interne rapporté par la presse · **[Convergent]** = observé par de nombreuses sources indépendantes, non confirmé officiellement · **[Faible]** = hypothèse ou anecdote.

## Sommaire
1. Ce que TikTok dit officiellement
2. Ce qu'a révélé le document interne fuité
3. Le modèle de diffusion par vagues
4. Hiérarchie des signaux
5. Ce que le système « lit » dans une vidéo
6. La recherche, second moteur de vues
7. Ce qui coupe la diffusion
8. Mythes et réalités
9. Les 12 conséquences pratiques

---

## 1. Ce que TikTok dit officiellement

**Les facteurs de recommandation [Officiel]** (page « How TikTok recommends videos #ForYou », toujours la référence) :
- **Les interactions de l'utilisateur** : vidéos aimées ou partagées, comptes suivis, commentaires, contenus créés, vidéos regardées jusqu'au bout, « Pas intéressé ».
- **Les informations de la vidéo** : légende, sons, hashtags et autres éléments descriptifs.
- **Les paramètres de l'appareil et du compte** (langue, pays, type d'appareil). Leur poids est plus faible.
- Le fait de **regarder une vidéo longue jusqu'au bout** est un indicateur d'intérêt fort.
- **Le nombre d'abonnés et les succès passés du compte ne sont pas des facteurs directs.** Un compte qui a plus d'abonnés aura plus de vues, mais indirectement, parce que ses abonnés le voient.
- Le fil **évite d'enchaîner** deux vidéos du même créateur ou avec le même son (diversité).

**Le score de prédiction [Officiel, reformulé]** : le fil Pour toi prédit, pour chaque spectateur, la probabilité qu'il regarde, aime, commente, partage ou glisse sur chaque vidéo, puis combine ces prédictions en un score.

**Les autres règles officielles utiles :**
- Normes d'**éligibilité au fil Pour toi** (Règles communautaires). Certains contenus restent en ligne mais ne sont **pas recommandés** (voir §7).
- Le contenu des **moins de 16 ans n'est pas éligible** au fil Pour toi.
- Depuis novembre 2025, l'utilisateur peut **réduire la part de contenus générés par IA** dans son fil (curseur dans « Gérer les sujets »). Une partie du public a donc choisi d'en voir moins : c'est un plafond structurel pour les comptes 100 % IA.
- L'utilisateur peut aussi **réinitialiser son fil** et indiquer « Pas intéressé ». Un spectateur mal ciblé coûte donc doublement.

## 2. Le document interne fuité

**[Fuite]** Le New York Times a rapporté en décembre 2021 un document de formation interne, « TikTok Algo 101 ». Il décrit l'objectif du système, qui est d'augmenter la **rétention des utilisateurs** (qu'ils reviennent) et le **temps passé**, ainsi qu'une formule simplifiée :

> score ≈ P(like)×V(like) + P(commentaire)×V(commentaire) + E(temps de visionnage)×V(temps) + P(lecture)×V(lecture)

Ce qu'on en retient :
- Le système **prédit pour chaque spectateur**. Il n'existe pas de « bonne vidéo » dans l'absolu, seulement une vidéo bonne pour un public précis.
- Le **temps de visionnage attendu** est un terme central.
- Chaque action a une **valeur pondérée** choisie par TikTok. Ces poids évoluent et ne sont pas publics.

Le document date de 2021, mais il reste cohérent avec tout ce qui a été observé depuis.

## 3. Le modèle de diffusion par vagues

**[Convergent]** Ce que tous les créateurs observent :
1. Après publication, la vidéo passe un **contrôle** (sécurité, éligibilité), puis elle est montrée à un **premier petit lot** de spectateurs : une partie des abonnés et des inconnus dont les intérêts correspondent. La taille exacte du lot n'est pas publique ; le chiffre de « ~200 » qui circule n'est pas vérifié.
2. Si les réactions de ce lot sont **bonnes par rapport à des vidéos comparables montrées aux mêmes profils**, la vidéo passe à un lot plus large, puis encore plus large.
3. La diffusion **ralentit** quand les nouveaux lots réagissent moins bien : la vidéo a épuisé son public naturel.
4. Certaines vidéos **redémarrent** des jours ou des semaines plus tard, par la recherche, la page d'un son ou un nouveau test sur un autre segment de public.

Conséquences :
- Il n'existe **pas de seuil absolu** (« 70 % de complétion = viral ») : tout est relatif au public et aux vidéos concurrentes.
- Les **premières heures** comptent, mais un démarrage lent n'est pas une condamnation. Juge une vidéo à **48-72 h**, et sur une plus longue durée si elle vise la recherche.
- Un plafond récurrent (par exemple toutes les vidéos bloquées entre 200 et 500 vues) signifie presque toujours que **le premier lot n'est pas convaincu**, donc un problème d'accroche ou de rétention, plutôt qu'une sanction.

## 4. Hiérarchie des signaux

**[Convergent]** Ordre approximatif, d'après les sources concordantes. TikTok ne publie pas les poids.

| Rang | Signal | Pourquoi il pèse |
|---|---|---|
| 1 | **Temps de visionnage, complétion, revisionnages** | Mesure directe de l'objectif « temps passé », et signal présent sur chaque vue |
| 2 | **Partages** (messages privés, externes, reposts) | Attirent de nouveaux spectateurs et prouvent une valeur ; c'est un geste rare et coûteux |
| 2 | **Enregistrements** (favoris) | Valeur durable (utile, à refaire, à acheter) |
| 3 | **Commentaires**, surtout les conversations | Engagement actif ; les réponses relancent le fil |
| 3 | **Abonnements depuis la vidéo**, visites du profil | Prédisent la rétention de l'utilisateur sur la plateforme |
| 4 | **Likes** | Signal facile et faible, mais présent dans la formule |
| – | **Signaux négatifs** : glissement rapide, « Pas intéressé », signalement, masquer le créateur | Réduisent la diffusion, potentiellement pour le compte entier sur ce segment de public |

## 5. Ce que le système « lit » dans une vidéo

Pour classer une vidéo par sujet et la proposer au bon public, et pour la recherche, plusieurs couches sont exploitées :
- **[Officiel]** la légende, les hashtags et le son ;
- **[Convergent]** les **paroles** (transcription), le **texte à l'écran** (OCR) et le **contenu visuel** ;
- **[Convergent]** le **comportement du public** : qui regarde la vidéo et quelles autres vidéos ces personnes aiment.

**Application** : dis le mot-clé du sujet dans les premières secondes, écris-le à l'écran et place-le au début de la légende. Reste dans une niche cohérente pour que le système apprenne qui est ton public.

## 6. La recherche, second moteur de vues

- **[Convergent]** Une part importante des utilisateurs, surtout les jeunes, utilise TikTok comme moteur de recherche (recettes, tutos, avis produits, explications).
- Le trafic de recherche est **durable** : une vidéo bien positionnée gagne des vues pendant des mois. Les vidéos qui la ciblent se jugent donc sur 30 jours.
- **[Officiel]** L'outil **Creator Search Insights** (taper « Creator Search Insights » dans la recherche, ou tiktok.com/inspiration) montre les sujets recherchés et les **content gaps**, c'est-à-dire les recherches pour lesquelles il manque du contenu. Disponible dans certaines régions seulement.
- **[Faible]** Certaines sources affirment que Creator Rewards valorise le trafic de recherche. Ce n'est pas confirmé officiellement.

## 7. Ce qui coupe la diffusion

**Non-éligibilité au fil Pour toi [Officiel]** : la vidéo reste en ligne et accessible depuis le profil et la recherche, mais n'est pas recommandée. Catégories principales, à vérifier dans les Règles communautaires (rubrique « Normes d'éligibilité au fil Pour toi ») car la liste évolue :
- contenu **non original ou reproduit** sans modification créative (reposts, filigrane d'une autre app, compilations brutes) ;
- contenu de **faible qualité** (très court, flou, minimal) ;
- **affirmations non vérifiées** ou trompeuses, désinformation à risque modéré ;
- activités ou cascades **dangereuses**, contenus **choquants** ou **suggestifs** ;
- promotion de **biens réglementés** (alcool, tabac, jeux d'argent…) ;
- contenus d'**image corporelle** à risque (régimes extrêmes, chirurgie…) ;
- **manipulation de l'engagement** (« like pour like », fausses incitations, appâts trompeurs) ;
- contenu publié par un compte de **moins de 16 ans**.

**Au niveau du compte [Officiel]** : la publication répétée de contenus non éligibles peut rendre **tout le compte** temporairement non recommandable.

**Où vérifier [Officiel]** : TikTok Studio → **Statut du compte** (avertissements, restrictions). Il existe aussi **Content Check Lite**, une vérification de l'éligibilité au fil Pour toi **avant publication**, disponible dans TikTok Studio sur ordinateur (annoncée en juillet 2025). Une décision peut être contestée.

## 8. Mythes et réalités

| Croyance | Réalité | Confiance |
|---|---|---|
| « Je suis shadowbanné » | Dans la plupart des cas, la vidéo est simplement faible pour son premier lot. Sinon, il s'agit d'une non-éligibilité au fil Pour toi, **visible** dans Statut du compte. Vérifie avant de conclure. | Convergent |
| « Supprimer les vidéos qui floppent aide le compte » | Aucune preuve. Tu perds leurs vues futures (recherche) et l'historique de diagnostic. Supprime seulement ce qui enfreint les règles ou nuit à ton image. | Convergent |
| « Reposter la même vidéo la relance » | Risque d'être détecté comme doublon ou contenu non original. Remonte plutôt une **nouvelle version** (nouveau hook, début différent, nouvelle légende). | Convergent |
| « L'heure de publication est décisive » | Effet mineur. Les études se contredisent (Buffer et Sprout Social trouvent des créneaux opposés) et Shopify rapporte que TikTok a dit que l'heure ne compte pas beaucoup. Publie quand **ton** public est actif (Analytics → Abonnés). | Convergent |
| « #fyp #pourtoi #viral boostent » | Aucune preuve. Ces hashtags ne décrivent pas le sujet. Utilise des hashtags descriptifs. | Convergent |
| « Il faut chauffer un nouveau compte » | Anecdotique. Ce qui compte : une niche claire dès les premières vidéos. Consommer ta niche t'aide à la comprendre, toi. | Faible |
| « Plus d'abonnés = plus de vues garanties » | Faux (§1). Le fil Abonnés pèse peu dans les vues ; le fil Pour toi fait l'essentiel. | Officiel |
| « Publier via un outil de programmation pénalise » | Aucune preuve solide. | Faible |
| « Plus long = mieux » | Seulement si la rétention tient. Les vidéos de plus de 60 s obtiennent plus de portée dans certaines études (Buffer) et sont seules éligibles à Creator Rewards, mais le taux de complétion baisse. | Convergent |
| « Acheter des vues relance un compte » | Faux et dangereux. C'est du faux engagement interdit, et surtout ça **pollue les signaux** : le système apprend que ton public est un public de bots. | Officiel (règles) + logique |
| « Il faut poster 3 fois par jour » | Plus de publications = plus de tickets de loterie (Buffer : les vidéos d'en haut de distribution progressent avec la fréquence), mais pas si la qualité s'effondre. La bonne cadence est celle que tu tiens sans baisser la barre de qualité. | Convergent |

## 9. Les 12 conséquences pratiques

1. Optimise la **décision de rester**, seconde après seconde, à commencer par les 2 premières.
2. Rends le **sujet lisible** sans le son, à l'écran et à l'oral, dès le début.
3. Vise des **partages** et des **enregistrements**, pas des likes : donne une raison d'envoyer et une raison de garder.
4. Reste **cohérent sur une niche** pour que le système apprenne ton public.
5. Juge une vidéo à **48-72 h** contre **ta médiane**, pas contre un chiffre vu sur Internet.
6. Un plafond récurrent indique un problème d'**accroche ou de rétention**. Vérifie le statut du compte, puis le hook.
7. Ne cherche **jamais** à tromper le système (faux engagement, appâts) : il est construit pour détecter ce qui fait fuir les utilisateurs.
8. **L'originalité** est une condition d'éligibilité : transforme toujours ce que tu reprends.
9. Utilise la **recherche** pour les contenus durables (tutos, avis, explications) : mots-clés dits, écrits et en légende.
10. **Le volume crée des chances** : publie régulièrement, mais jamais en dessous de la barre de qualité.
11. Une vidéo gagnante se **décline** (même format avec un nouveau sujet, même sujet avec un nouvel angle, partie 2).
12. Les règles et les fonctions changent : **vérifie dans l'app** (TikTok Studio, Centre d'aide) tout ce qui dépend d'un seuil.

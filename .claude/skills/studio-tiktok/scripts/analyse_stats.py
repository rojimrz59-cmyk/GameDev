#!/usr/bin/env python3
"""
analyse_stats.py : diagnostic d'un lot de vidéos TikTok (studio-tiktok).

Lit un CSV (séparateur , ; ou tabulation, décimales à virgule acceptées)
et produit un rapport Markdown :
  - médianes du compte et performance relative de chaque vidéo,
  - étape de l'entonnoir qui casse en premier pour chaque vidéo
    (distribution → accroche → rétention → réaction → conversion),
  - comparaisons par format, tranche de durée et jour de publication,
  - corrélations (rang) entre les métriques et les vues,
  - goulot d'étranglement principal et recommandations.

Usage :
  python3 analyse_stats.py stats.csv
  python3 analyse_stats.py stats.csv --sortie rapport.md
  python3 analyse_stats.py --modele > stats.csv

Colonnes reconnues (noms FR ou EN, insensibles à la casse et aux accents) :
  titre, date, format, duree_s, vues, temps_moyen_s, pct_complet, retention_3s,
  likes, commentaires, partages, enregistrements, nouveaux_abonnes,
  pct_pour_toi, pct_recherche, pct_profil
Minimum : titre + vues. Les pourcentages s'écrivent 45 ou 45% (pas 0,45 ;
une colonne entièrement comprise entre 0 et 1 est convertie automatiquement).
Durées : secondes (45), « 45s » ou « 0:45 ».

Uniquement la bibliothèque standard Python 3.8+.
"""

import argparse
import csv
import io
import math
import re
import statistics
import sys
import unicodedata
from datetime import datetime

# --------------------------------------------------------------------------
# Colonnes et alias
# --------------------------------------------------------------------------

ALIAS = {
    "titre": ["titre", "title", "video", "nom", "name", "description", "sujet"],
    "date": ["date", "date_publication", "publie_le", "publication", "posted", "post_date", "date_post"],
    "format": ["format", "type", "pilier", "serie", "categorie", "category", "hook_type", "type_hook"],
    "duree_s": ["duree_s", "duree", "duration", "duration_s", "longueur", "length", "duree_video"],
    "vues": ["vues", "views", "video_views", "lectures", "plays", "nombre_de_vues"],
    "temps_moyen_s": ["temps_moyen_s", "temps_moyen", "temps_de_visionnage_moyen", "avg_watch_time",
                      "average_watch_time", "duree_moyenne", "watch_time_avg", "temps_visionnage_moyen"],
    "pct_complet": ["pct_complet", "video_entiere", "vu_en_entier", "watched_full_video", "full_watch",
                    "completion", "completion_rate", "pct_video_entiere", "regarde_en_entier"],
    "retention_3s": ["retention_3s", "retention_3s_pct", "hook_rate", "retention_3", "r3s", "retention_2s",
                     "pct_3s"],
    "likes": ["likes", "jaime", "j_aime", "mentions_jaime", "mentions_j_aime"],
    "commentaires": ["commentaires", "comments", "coms"],
    "partages": ["partages", "shares", "reposts_partages"],
    "enregistrements": ["enregistrements", "saves", "favoris", "favorites", "sauvegardes", "ajouts_favoris"],
    "abonnes": ["nouveaux_abonnes", "abonnes", "new_followers", "followers_gained", "follows", "abonnes_gagnes"],
    "pct_pour_toi": ["pct_pour_toi", "pour_toi", "fyp", "fyp_pct", "for_you", "foryou", "pct_fyp"],
    "pct_recherche": ["pct_recherche", "recherche", "search", "search_pct"],
    "pct_profil": ["pct_profil", "profil", "profile", "profile_pct"],
}

COMPTAGES = {"vues", "likes", "commentaires", "partages", "enregistrements", "abonnes"}
POURCENTAGES = {"pct_complet", "retention_3s", "pct_pour_toi", "pct_recherche", "pct_profil"}
DUREES = {"duree_s", "temps_moyen_s"}

JOURS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"]

MODELE_CSV = (
    "titre;date;format;duree_s;vues;temps_moyen_s;pct_complet;retention_3s;likes;commentaires;"
    "partages;enregistrements;nouveaux_abonnes;pct_pour_toi;pct_recherche;pct_profil\n"
    "Exemple - 3 erreurs courses;2026-12-01;liste;38;12400;19,5;22;68;910;45;120;310;38;91;4;3\n"
    "Exemple - airfryer 39 €;2026-12-03;demo produit;52;3100;17;9;51;150;12;9;40;6;85;6;5\n"
)


def normaliser(nom):
    nom = unicodedata.normalize("NFKD", str(nom)).encode("ascii", "ignore").decode("ascii")
    nom = nom.strip().lower()
    nom = re.sub(r"[^a-z0-9]+", "_", nom)
    return nom.strip("_")


def mapper_colonnes(entetes):
    """Associe chaque entête du CSV à une clé interne."""
    index = {}
    for i, brut in enumerate(entetes):
        n = normaliser(brut)
        for cle, alias in ALIAS.items():
            if cle in index:
                continue
            if n in alias or n == cle:
                index[cle] = i
                break
    return index


# --------------------------------------------------------------------------
# Lecture des nombres
# --------------------------------------------------------------------------

def lire_nombre(valeur, comptage=False):
    if valeur is None:
        return None
    s = str(valeur).strip().lower()
    for ch in (" ", "\xa0", " ", "€", "$"):
        s = s.replace(ch, "")
    if s in ("", "-", "na", "n/a", "none", "?", "nan"):
        return None
    s = s.replace("%", "")
    # durée mm:ss ou hh:mm:ss
    if re.fullmatch(r"\d+(:\d{1,2}){1,2}([.,]\d+)?", s):
        parties = s.replace(",", ".").split(":")
        total = 0.0
        for p in parties:
            total = total * 60 + float(p)
        return total
    mult = 1.0
    if s.endswith("md") or s.endswith("b"):
        mult, s = 1e9, s.rstrip("db").rstrip("m")
    elif s.endswith("k"):
        mult, s = 1e3, s[:-1]
    elif s.endswith("m"):
        mult, s = 1e6, s[:-1]
    elif s.endswith("s") and re.fullmatch(r"[\d.,]+s", s):
        s = s[:-1]
    if comptage and mult == 1.0:
        # séparateurs de milliers : 12,345 / 12.345 / 1,234,567
        if re.fullmatch(r"\d{1,3}([,.]\d{3})+", s):
            s = re.sub(r"[,.]", "", s)
    if "," in s and "." in s:
        # 1.234,5 (FR) ou 1,234.5 (EN)
        if s.rfind(",") > s.rfind("."):
            s = s.replace(".", "").replace(",", ".")
        else:
            s = s.replace(",", "")
    else:
        s = s.replace(",", ".")
    try:
        return float(s) * mult
    except ValueError:
        return None


def lire_date(valeur):
    if not valeur:
        return None
    s = str(valeur).strip()
    candidats = [s, s.split(" ")[0], s.split("T")[0]]
    formats = ["%Y-%m-%d %H:%M:%S", "%Y-%m-%d %H:%M", "%Y-%m-%dT%H:%M:%S", "%Y-%m-%d",
               "%d/%m/%Y %H:%M", "%d/%m/%Y", "%d/%m/%y", "%Y/%m/%d", "%d-%m-%Y", "%d.%m.%Y"]
    for c in candidats:
        for f in formats:
            try:
                return datetime.strptime(c, f)
            except ValueError:
                continue
    return None


# --------------------------------------------------------------------------
# Statistiques
# --------------------------------------------------------------------------

def mediane(valeurs):
    v = [x for x in valeurs if x is not None]
    return statistics.median(v) if v else None


def rangs(valeurs):
    ordre = sorted(range(len(valeurs)), key=lambda i: valeurs[i])
    r = [0.0] * len(valeurs)
    i = 0
    while i < len(ordre):
        j = i
        while j + 1 < len(ordre) and valeurs[ordre[j + 1]] == valeurs[ordre[i]]:
            j += 1
        moy = (i + j) / 2 + 1
        for k in range(i, j + 1):
            r[ordre[k]] = moy
        i = j + 1
    return r


def spearman(x, y):
    paires = [(a, b) for a, b in zip(x, y) if a is not None and b is not None]
    if len(paires) < 6:
        return None, len(paires)
    xs, ys = zip(*paires)
    rx, ry = rangs(list(xs)), rangs(list(ys))
    mx, my = statistics.mean(rx), statistics.mean(ry)
    num = sum((a - mx) * (b - my) for a, b in zip(rx, ry))
    den = math.sqrt(sum((a - mx) ** 2 for a in rx) * sum((b - my) ** 2 for b in ry))
    if den == 0:
        return None, len(paires)
    return num / den, len(paires)


def fmt(v, dec=1, suffixe=""):
    if v is None:
        return "–"
    if abs(v) >= 1e6:
        return f"{v / 1e6:.{dec}f} M{suffixe}".replace(".", ",")
    if abs(v) >= 1e4:
        return f"{v / 1e3:.{dec}f} k{suffixe}".replace(".", ",")
    if float(v).is_integer() and dec <= 1 and not suffixe:
        return f"{int(v)}"
    return f"{v:.{dec}f}{suffixe}".replace(".", ",")


def seuil_visionnage(duree):
    """Repère empirique (confiance faible) du % de visionnage moyen selon la durée."""
    if duree is None:
        return None
    if duree < 20:
        return 70.0
    if duree < 45:
        return 50.0
    if duree <= 90:
        return 40.0
    return 30.0


def tranche_duree(d):
    if d is None:
        return None
    if d < 20:
        return "a) < 20 s"
    if d < 45:
        return "b) 20-44 s"
    if d <= 60:
        return "c) 45-60 s"
    if d <= 90:
        return "d) 61-90 s"
    if d <= 180:
        return "e) 91-180 s"
    return "f) > 180 s"


# --------------------------------------------------------------------------
# Chargement
# --------------------------------------------------------------------------

def charger(chemin):
    if chemin == "-":
        texte = sys.stdin.read()
    else:
        with open(chemin, "r", encoding="utf-8-sig", errors="replace") as f:
            texte = f.read()
    if not texte.strip():
        raise SystemExit("Fichier vide.")
    echantillon = texte[:5000]
    try:
        dialecte = csv.Sniffer().sniff(echantillon, delimiters=";,\t")
        sep = dialecte.delimiter
    except csv.Error:
        sep = ";" if echantillon.count(";") > echantillon.count(",") else ","
    lecteur = csv.reader(io.StringIO(texte), delimiter=sep)
    lignes = [l for l in lecteur if any(c.strip() for c in l)]
    entetes, donnees = lignes[0], lignes[1:]
    index = mapper_colonnes(entetes)
    if "vues" not in index:
        raise SystemExit(
            "Colonne des vues introuvable. Entêtes lus : " + ", ".join(entetes)
            + "\nUtilise --modele pour voir les colonnes attendues."
        )
    videos = []
    for n, ligne in enumerate(donnees, start=1):
        v = {"_ligne": n}
        for cle, i in index.items():
            brut = ligne[i] if i < len(ligne) else ""
            if cle in ("titre", "format"):
                v[cle] = brut.strip() or None
            elif cle == "date":
                v[cle] = lire_date(brut)
            else:
                v[cle] = lire_nombre(brut, comptage=cle in COMPTAGES)
        if v.get("vues") is None:
            continue
        v.setdefault("titre", None)
        if not v["titre"]:
            v["titre"] = f"Vidéo {n}"
        videos.append(v)
    notes = []
    # Conversion automatique des colonnes de pourcentage données en fractions.
    for cle in POURCENTAGES:
        vals = [v.get(cle) for v in videos if v.get(cle) is not None]
        if vals and max(vals) <= 1.0 and any(x > 0 for x in vals):
            for v in videos:
                if v.get(cle) is not None:
                    v[cle] *= 100
            notes.append(f"Colonne « {cle} » lue comme des fractions (0-1), convertie en %.")
    return videos, index, notes


# --------------------------------------------------------------------------
# Calculs par vidéo
# --------------------------------------------------------------------------

def par_mille(x, vues):
    if x is None or not vues:
        return None
    return x / vues * 1000


def enrichir(videos):
    for v in videos:
        vues = v["vues"]
        d, t = v.get("duree_s"), v.get("temps_moyen_s")
        v["visionnage_pct"] = (t / d * 100) if (d and t is not None) else None
        inter = [v.get(k) for k in ("likes", "commentaires", "partages", "enregistrements")]
        connus = [x for x in inter if x is not None]
        v["engagement_pct"] = (sum(connus) / vues * 100) if (connus and vues) else None
        v["partages_1k"] = par_mille(v.get("partages"), vues)
        v["enreg_1k"] = par_mille(v.get("enregistrements"), vues)
        if v.get("partages") is not None or v.get("enregistrements") is not None:
            v["ps_1k"] = par_mille((v.get("partages") or 0) + (v.get("enregistrements") or 0), vues)
        else:
            v["ps_1k"] = None
        v["comm_1k"] = par_mille(v.get("commentaires"), vues)
        v["abo_1k"] = par_mille(v.get("abonnes"), vues)
        v["jour"] = JOURS[v["date"].weekday()] if v.get("date") else None
        v["tranche"] = tranche_duree(d)


def medianes(videos):
    cles = ["vues", "visionnage_pct", "retention_3s", "pct_complet", "engagement_pct", "ps_1k",
            "partages_1k", "enreg_1k", "comm_1k", "abo_1k", "pct_pour_toi", "pct_recherche", "duree_s"]
    return {k: mediane([v.get(k) for v in videos]) for k in cles}


ETAPES = ["Distribution", "Accroche", "Rétention", "Réaction", "Conversion"]

ACTIONS = {
    "Distribution": [
        "Vérifier TikTok Studio → Statut du compte (restriction, non-éligibilité au fil Pour toi) et contester si erreur.",
        "Contrôler l'originalité (pas de repost, de filigrane d'une autre app ni de compilation brute) et l'âge du compte (moins de 16 ans = non éligible).",
        "Passer les contenus à risque dans Content Check Lite (TikTok Studio sur ordinateur) avant de publier.",
    ],
    "Accroche": [
        "Refaire le hook sur les 3 couches : frame 1 en mouvement, texte écran de 7 mots max, phrase de 12 mots max sans présentation (04-hooks.md).",
        "Tester 3 types de hooks différents (leviers A-M) sur les 6 prochaines vidéos, sujets comparables.",
        "Couper tout ce qui précède la première phrase utile (inspiration, « salut », contexte).",
    ],
    "Rétention": [
        "Couper 20 à 30 % de la durée (silences, redites, contexte) et viser un changement visuel toutes les 2 à 4 s (07-montage.md).",
        "Ajouter des relances toutes les 5 à 8 s et placer le gain principal vers 60-85 % de la durée (05-scripts-storytelling.md).",
        "Lire la courbe de rétention : à la seconde exacte de la chute, réécrire ou supprimer le passage.",
    ],
    "Réaction": [
        "Donner une raison d'envoyer (« envoie ça à… ») ou d'enregistrer (liste, checklist, tuto) : 03-idees-recherche.md §4 (STEPPS).",
        "Augmenter l'intensité : enjeu chiffré, contre-intuition, preuve visuelle.",
        "Finir par un seul CTA précis, placé après le gain principal.",
    ],
    "Conversion": [
        "Créer une promesse de suite : série numérotée, « Partie 2 », format récurrent (02-strategie-niche.md §4).",
        "Rester dans la niche (public qualifié) et optimiser le profil : bio, 3 vidéos épinglées, couvertures lisibles.",
        "Ajouter un CTA d'abonnement uniquement quand une suite existe vraiment.",
    ],
}


def diagnostiquer(v, med):
    """Retourne (liste des étapes faibles, étapes non mesurables, détails)."""
    faibles, non_mesurees, details = [], [], []
    rel = v["vues"] / med["vues"] if med["vues"] else None

    # 1. Distribution
    fyp = v.get("pct_pour_toi")
    if v["vues"] < 100:
        faibles.append("Distribution")
        details.append(f"vues quasi nulles ({fmt(v['vues'])})")
    elif fyp is not None and fyp < 40 and (rel is None or rel < 0.67):
        faibles.append("Distribution")
        details.append(f"peu de trafic Pour toi ({fmt(fyp)} %)")

    # 2. Accroche
    r3 = v.get("retention_3s")
    if r3 is None:
        non_mesurees.append("Accroche")
    elif r3 < 50 or (med["retention_3s"] and r3 < 0.85 * med["retention_3s"] and r3 < 65):
        faibles.append("Accroche")
        details.append(f"rétention 3 s {fmt(r3)} % (médiane {fmt(med['retention_3s'])} %)")

    # 3. Rétention
    w = v.get("visionnage_pct")
    seuil = seuil_visionnage(v.get("duree_s"))
    if w is None:
        non_mesurees.append("Rétention")
    else:
        m = med["visionnage_pct"]
        if (seuil and w < seuil and (m is None or w <= m)) or (m and w < 0.75 * m):
            faibles.append("Rétention")
            details.append(f"visionnage moyen {fmt(w)} % (repère {fmt(seuil)} %, médiane {fmt(m)} %)")

    # 4. Réaction
    ps = v.get("ps_1k")
    if ps is None:
        non_mesurees.append("Réaction")
    else:
        m = med["ps_1k"]
        if (m and ps < 0.6 * m) or (ps < 5 and (m is None or ps <= m)):
            faibles.append("Réaction")
            details.append(f"partages+enregistrements {fmt(ps)} / 1 000 vues (médiane {fmt(m)})")

    # 5. Conversion
    a = v.get("abo_1k")
    if a is None:
        non_mesurees.append("Conversion")
    else:
        m = med["abo_1k"]
        if (m and a < 0.6 * m) or (a < 1 and (m is None or a <= m)):
            faibles.append("Conversion")
            details.append(f"abonnés {fmt(a, 2)} / 1 000 vues (médiane {fmt(m, 2)})")

    return faibles, non_mesurees, details


def statut_relatif(rel):
    if rel is None:
        return "–"
    if rel >= 3:
        return "🚀 outlier"
    if rel >= 1.5:
        return "✅ au-dessus"
    if rel >= 0.67:
        return "➖ dans la norme"
    return "🔻 en dessous"


# --------------------------------------------------------------------------
# Rapport
# --------------------------------------------------------------------------

def tableau_groupe(videos, cle, titre, lignes):
    groupes = {}
    for v in videos:
        g = v.get(cle)
        if g:
            groupes.setdefault(g, []).append(v)
    if len(groupes) < 2:
        return
    lignes.append(f"\n### Par {titre}\n")
    lignes.append("| Groupe | n | Vues médianes | Visionnage moyen médian | Partages+enreg. / 1k | Abonnés / 1k |")
    lignes.append("|---|---|---|---|---|---|")
    for g in sorted(groupes, key=lambda k: (-(mediane([x["vues"] for x in groupes[k]]) or 0))):
        vs = groupes[g]
        n = len(vs)
        alerte = " ⚠️" if n < 3 else ""
        lignes.append(
            f"| {g}{alerte} | {n} | {fmt(mediane([x['vues'] for x in vs]))} | "
            f"{fmt(mediane([x.get('visionnage_pct') for x in vs]), 1, ' %')} | "
            f"{fmt(mediane([x.get('ps_1k') for x in vs]))} | {fmt(mediane([x.get('abo_1k') for x in vs]), 2)} |"
        )
    lignes.append("\n⚠️ = moins de 3 vidéos : non concluant.")


def rapport(videos, notes):
    lignes = []
    n = len(videos)
    enrichir(videos)
    med = medianes(videos)

    lignes.append("# Rapport d'analyse TikTok\n")
    lignes.append(f"**Vidéos analysées : {n}**")
    if n < 10:
        lignes.append(f"\n> ⚠️ Échantillon réduit ({n} vidéos) : la variance entre vidéos est forte. "
                      "Traite les conclusions comme des hypothèses à tester, pas comme des certitudes.")
    for note in notes:
        lignes.append(f"\n> ℹ️ {note}")

    # Médianes
    lignes.append("\n## 1. Médianes du compte (ton étalon)\n")
    lignes.append("| Indicateur | Médiane | Repère public indicatif |")
    lignes.append("|---|---|---|")
    repere = {
        "vues": ("Vues", "–", 0, ""),
        "retention_3s": ("Rétention à 3 s", "≥ 60-70 % (faible confiance)", 1, " %"),
        "visionnage_pct": ("Visionnage moyen", "dépend de la durée : < 20 s ≥ 70 %, 20-45 s ≥ 50 %, 45-90 s ≥ 40 %", 1, " %"),
        "pct_complet": ("Vidéo vue en entier", "dépend fortement de la durée", 1, " %"),
        "engagement_pct": ("Taux d'engagement (sur vues)", "≈ 3,4-4,4 % (Socialinsider, Dash Social 2026)", 2, " %"),
        "ps_1k": ("Partages + enregistrements / 1 000 vues", "5-15 correct, > 20 fort (faible confiance)", 1, ""),
        "comm_1k": ("Commentaires / 1 000 vues", "–", 1, ""),
        "abo_1k": ("Abonnés / 1 000 vues", "1-5 correct, > 5 fort (faible confiance)", 2, ""),
        "pct_pour_toi": ("Part du trafic Pour toi", "majoritaire si la vidéo est diffusée", 1, " %"),
        "pct_recherche": ("Part du trafic Recherche", "élevée = potentiel durable", 1, " %"),
        "duree_s": ("Durée", "–", 0, " s"),
    }
    for cle, (nom, ref, dec, suf) in repere.items():
        if med.get(cle) is not None:
            lignes.append(f"| {nom} | {fmt(med[cle], dec, suf)} | {ref} |")

    # Tableau par vidéo
    lignes.append("\n## 2. Vidéo par vidéo\n")
    lignes.append("| # | Vidéo | Vues | × médiane | Statut | Ret. 3 s | Visionnage | P+E /1k | Abo /1k | Première étape faible |")
    lignes.append("|---|---|---|---|---|---|---|---|---|---|")
    compte_etapes = {e: 0 for e in ETAPES}
    diag_par_video = []
    for i, v in enumerate(sorted(videos, key=lambda x: -x["vues"]), start=1):
        rel = v["vues"] / med["vues"] if med["vues"] else None
        faibles, non_mes, details = diagnostiquer(v, med)
        premiere = faibles[0] if faibles else None
        donnees_insuffisantes = not faibles and len(non_mes) >= 3
        if premiere:
            compte_etapes[premiere] += 1
        diag_par_video.append((v, rel, faibles, non_mes, details))
        titre = (v["titre"][:42] + "…") if len(v["titre"]) > 43 else v["titre"]
        lignes.append(
            f"| {i} | {titre} | {fmt(v['vues'])} | {fmt(rel, 2)} | {statut_relatif(rel)} | "
            f"{fmt(v.get('retention_3s'), 0, ' %')} | {fmt(v.get('visionnage_pct'), 0, ' %')} | "
            f"{fmt(v.get('ps_1k'))} | {fmt(v.get('abo_1k'), 2)} | "
            f"{premiere or ('❔ données insuffisantes' if donnees_insuffisantes else '✅ aucune')} |"
        )

    # Détail des diagnostics
    lignes.append("\n## 3. Diagnostic détaillé\n")
    for v, rel, faibles, non_mes, details in diag_par_video:
        lignes.append(f"**{v['titre']}** · {fmt(v['vues'])} vues ({fmt(rel, 2)} × médiane, {statut_relatif(rel)})")
        if faibles:
            lignes.append(f"- Première étape faible : **{faibles[0]}**" +
                          (f" · autres : {', '.join(faibles[1:])}" if len(faibles) > 1 else ""))
            lignes.append(f"- Indices : {' ; '.join(details)}")
        elif len(non_mes) >= 3:
            lignes.append("- Diagnostic d'étape impossible : ajoute au moins la rétention à 3 s, le temps moyen + la durée, "
                          "les partages/enregistrements et les abonnés gagnés.")
        else:
            lignes.append("- Aucune étape faible par rapport au compte." +
                          (" Vidéo à **décliner** (partie 2, même format avec un nouveau sujet, même sujet avec un nouvel angle)."
                           if rel and rel >= 1.5 else ""))
        if non_mes:
            lignes.append(f"- Non mesurable (colonnes manquantes) : {', '.join(non_mes)}")
        lignes.append("")

    # Comparaisons
    lignes.append("## 4. Comparaisons\n")
    tableau_groupe(videos, "format", "format / pilier", lignes)
    tableau_groupe(videos, "tranche", "tranche de durée", lignes)
    tableau_groupe(videos, "jour", "jour de publication", lignes)
    if not any(v.get(k) for v in videos for k in ("format", "tranche", "jour")):
        lignes.append("Ajoute les colonnes format, duree_s ou date pour obtenir des comparaisons.")

    # Corrélations
    lignes.append("\n## 5. Ce qui semble tirer les vues sur ce compte (corrélation de rang)\n")
    vues = [v["vues"] for v in videos]
    noms = {"retention_3s": "Rétention à 3 s", "visionnage_pct": "Visionnage moyen %",
            "ps_1k": "Partages+enreg. / 1k", "comm_1k": "Commentaires / 1k",
            "duree_s": "Durée", "pct_recherche": "Part recherche"}
    trouve = False
    lignes.append("| Métrique | ρ (Spearman) | n | Lecture |")
    lignes.append("|---|---|---|---|")
    for cle, nom in noms.items():
        rho, k = spearman([v.get(cle) for v in videos], vues)
        if rho is None:
            continue
        trouve = True
        if abs(rho) >= 0.5:
            lecture = "lien marqué" + (" (positif)" if rho > 0 else " (négatif)")
        elif abs(rho) >= 0.3:
            lecture = "lien modéré" + (" (positif)" if rho > 0 else " (négatif)")
        else:
            lecture = "pas de lien net"
        lignes.append(f"| {nom} | {fmt(rho, 2)} | {k} | {lecture} |")
    if not trouve:
        lignes.append("| – | – | – | Il faut au moins 6 vidéos avec la métrique renseignée. |")
    lignes.append("\nCorrélation ≠ causalité : sers-t'en pour choisir quoi **tester**, pas pour conclure.")

    # Synthèse
    insights = []
    for cle, nom in (("format", "format / pilier"), ("tranche", "tranche de durée")):
        groupes = {}
        for v in videos:
            if v.get(cle):
                groupes.setdefault(v[cle], []).append(v["vues"])
        solides = {g: statistics.median(vs) for g, vs in groupes.items() if len(vs) >= 3}
        if len(solides) >= 2:
            meilleur = max(solides, key=solides.get)
            pire = min(solides, key=solides.get)
            if solides[pire] > 0 and solides[meilleur] / solides[pire] >= 1.5:
                insights.append(f"- Par {nom} (groupes d'au moins 3 vidéos) : **{meilleur}** fait "
                              f"{fmt(solides[meilleur] / solides[pire], 1)}× les vues médianes de **{pire}**. "
                              f"Augmente la part de « {meilleur} » et diagnostique « {pire} » "
                              "(voir la colonne « première étape faible »).")
    lignes.append("\n## 6. Synthèse et priorités\n")
    total_diag = sum(compte_etapes.values())
    if total_diag:
        goulot = max(ETAPES, key=lambda e: (compte_etapes[e], -ETAPES.index(e)))
        repartition = ", ".join(f"{e} : {c}" for e, c in compte_etapes.items() if c)
        lignes.append(f"- Répartition des premières étapes faibles : {repartition}.")
        lignes.append(f"- **Goulot principal du compte : {goulot}.** Corrige cette étape en priorité ; "
                      "améliorer les étapes suivantes servira peu tant qu'elle casse.")
        lignes.extend(insights)
        lignes.append("\n**Actions recommandées (dans l'ordre)** :")
        for j, a in enumerate(ACTIONS[goulot], start=1):
            lignes.append(f"{j}. {a}")
    else:
        lignes.append("- Aucune étape ne ressort comme faible de façon récurrente : capitalise sur les outliers (déclinaisons, série) "
                      "et teste un seul nouveau levier à la fois.")
        lignes.extend(insights)
    outliers = [v for v, rel, *_ in diag_par_video if rel and rel >= 3]
    if outliers:
        lignes.append("\n**Outliers à décliner** : " + " ; ".join(v["titre"] for v in outliers))
    manquantes = [nom for cle, nom in [("retention_3s", "retention_3s"), ("temps_moyen_s", "temps_moyen_s"),
                                       ("duree_s", "duree_s"), ("partages", "partages"),
                                       ("enregistrements", "enregistrements"), ("abonnes", "nouveaux_abonnes"),
                                       ("pct_pour_toi", "pct_pour_toi")]
                  if all(v.get(cle) is None for v in videos)]
    if manquantes:
        lignes.append("\n**Pour un diagnostic plus précis, ajoute** : " + ", ".join(manquantes) +
                      " (à relever dans TikTok Studio → Analytics → chaque vidéo).")
    lignes.append("\n**Prochain test** : choisis une seule variable liée au goulot, 3 à 5 vidéos, mesure à 48-72 h "
                  "sur l'indicateur de cette étape (voir references/09-analytics-iteration.md §8).")
    return "\n".join(lignes) + "\n"


def main():
    p = argparse.ArgumentParser(description="Diagnostic d'un lot de vidéos TikTok à partir d'un CSV.")
    p.add_argument("fichier", nargs="?", help="CSV des statistiques (ou - pour l'entrée standard)")
    p.add_argument("--sortie", "-o", help="Écrire le rapport Markdown dans ce fichier")
    p.add_argument("--modele", action="store_true", help="Afficher le gabarit CSV et quitter")
    a = p.parse_args()
    if a.modele:
        sys.stdout.write(MODELE_CSV)
        return
    if not a.fichier:
        p.error("indique un fichier CSV (ou --modele)")
    videos, _, notes = charger(a.fichier)
    if not videos:
        raise SystemExit("Aucune ligne exploitable (colonne vues vide ?).")
    texte = rapport(videos, notes)
    if a.sortie:
        with open(a.sortie, "w", encoding="utf-8") as f:
            f.write(texte)
        print(f"Rapport écrit dans {a.sortie}")
    else:
        sys.stdout.write(texte)


if __name__ == "__main__":
    main()

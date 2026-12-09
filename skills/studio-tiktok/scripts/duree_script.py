#!/usr/bin/env python3
"""
duree_script.py : vérifie un script TikTok avant tournage (studio-tiktok).

Ce qu'il mesure :
  - durée parlée estimée (débit par défaut 2,7 mots/s ≈ 160 mots/min, FR dynamique),
  - minutage par section ([HOOK], [CORPS], [FIN]… ou titres Markdown),
  - longueur du hook (première phrase ≤ 12 mots, ≤ ~4 s),
  - intros à couper (« salut », « aujourd'hui je vais »…),
  - phrases trop longues (> 18 mots), tics de langage,
  - adresse directe (tu/vous), chiffres (spécificité), mots de tension (relances),
  - CTA : nombre et position.

Formats acceptés :
  1. Texte avec sections :  [HOOK] … [CORPS] … [FIN] …  (ou # Titre)
  2. Tableau Markdown de fiche vidéo : la colonne dont l'entête contient « voix »
     ou « dit » est utilisée automatiquement.
  Les indications entre (parenthèses), [crochets] ou {accolades} dans une ligne,
  et les lignes commençant par VISUEL:, PLAN:, TEXTE:, ECRAN:, B-ROLL:, SFX:,
  MUSIQUE:, NOTE:, // sont ignorées. « VOIX: » / « VO: » est retiré et le texte gardé.

Usage :
  python3 duree_script.py script.txt
  python3 duree_script.py script.txt --cible 45 --debit 2.9
  python3 duree_script.py fiche.md --crp        # vérifie l'éligibilité Creator Rewards (> 60 s)
  cat script.txt | python3 duree_script.py -
"""

import argparse
import re
import sys
import unicodedata

INTROS = [
    r"^salut\b", r"^bonjour\b", r"^coucou\b", r"^hello\b", r"^hey\b", r"^yo\b",
    r"aujourd'?hui,? (je|on) (vais|va)", r"dans (cette|la) vid[ée]o", r"avant de commencer",
    r"je m'appelle", r"bienvenue", r"^alors,? ", r"^donc,? ", r"^bon,? ",
]
CTA_AVANT = [r"abonne", r"n'oublie(z)? pas", r"like", r"lâche un"]
TICS = ["en fait", "du coup", "donc voilà", "genre", "tu vois", "euh", "bah", "en gros",
        "enfin bref", "quelque part", "on va dire", "voilà"]
TENSION = ["mais", "sauf que", "et là", "le problème", "par contre", "pourtant", "alors que",
           "attention", "le pire", "le plus fou", "sauf si", "sauf qu'", "résultat", "regarde",
           "attends", "spoiler", "le secret", "personne ne", "et le troisième", "et le dernier"]
CTA = {
    "partage": r"\b(envoie|envoyez|partage|partagez)(\b|-)",
    "enregistrement": r"\b(enregistre|enregistrez|garde(-la)? sous la main|sauvegarde)\b",
    "commentaire": r"\b(commente|commenter|commentez|dis-moi|dites-moi|en commentaire)\b",
    "abonnement": r"\b(abonne-toi|abonnez-vous|t'abonner|vous abonner|abonne|abonnez|suis-moi|follow)\b",
}
PREFIXES_IGNORES = ("visuel", "plan", "texte", "ecran", "b-roll", "broll", "sfx", "musique", "note",
                    "image", "son", "effet", "cut", "transition", "//")
PREFIXES_VOIX = ("voix", "vo", "dit", "voice", "off")


def sans_accents(s):
    return unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode("ascii").lower()


def extraire_tableau(lignes):
    """Si le texte contient un tableau Markdown avec une colonne voix, retourne ses cellules."""
    blocs, courant = [], []
    for l in lignes:
        if l.strip().startswith("|"):
            courant.append(l)
        elif courant:
            blocs.append(courant)
            courant = []
    if courant:
        blocs.append(courant)
    tableau, entete, idx = None, None, None
    for bloc in blocs:
        if len(bloc) < 3:
            continue
        cols = [c.strip() for c in bloc[0].strip().strip("|").split("|")]
        for i, c in enumerate(cols):
            n = sans_accents(c)
            if "voix" in n or n.startswith("dit") or "texte dit" in n or "texte exact" in n:
                tableau, entete, idx = bloc, cols, i
                break
        if tableau:
            break
    if tableau is None:
        return None
    cellules = []
    temps_idx = 0 if "temps" in sans_accents(entete[0]) else None
    for l in tableau[1:]:
        if re.fullmatch(r"\s*\|?[\s:\-|]+\|?\s*", l):
            continue
        cols = [c.strip() for c in l.strip().strip("|").split("|")]
        if idx < len(cols):
            etiquette = cols[temps_idx] if temps_idx is not None and temps_idx < len(cols) else ""
            cellules.append((etiquette, cols[idx]))
    return cellules


def nettoyer(ligne):
    l = ligne.strip()
    if not l:
        return ""
    n = sans_accents(l)
    for p in PREFIXES_IGNORES:
        if n.startswith(p + ":") or n.startswith(p + " :") or (p == "//" and n.startswith("//")):
            return ""
    for p in PREFIXES_VOIX:
        m = re.match(rf"^{p}\s*:\s*", n)
        if m:
            l = l[m.end():]
            break
    l = re.sub(r"\([^)]*\)|\{[^}]*\}|\[[^\]]*\]", " ", l)
    l = l.replace("«", " ").replace("»", " ").replace("\"", " ").replace("“", " ").replace("”", " ")
    l = re.sub(r"[🔁💎✅⚠️]", " ", l)
    return re.sub(r"\s+", " ", l).strip()


def compter_mots(texte):
    total = 0
    for tok in re.findall(r"[\w'’-]+", texte, flags=re.UNICODE):
        if tok.isdigit() or re.fullmatch(r"\d+([.,]\d+)?", tok):
            chiffres = len(re.sub(r"\D", "", tok))
            total += 1 if chiffres <= 2 else 2 if chiffres <= 4 else 3
        else:
            total += 1
    return total


def phrases(texte):
    return [p.strip() for p in re.split(r"(?<=[.!?…])\s+", texte) if p.strip()]


def decouper_sections(texte):
    lignes = texte.splitlines()
    cellules = extraire_tableau(lignes)
    if cellules:
        sections = []
        for etiquette, cell in cellules:
            t = nettoyer(cell)
            if t:
                sections.append((etiquette or f"ligne {len(sections) + 1}", t))
        return sections, True
    sections, nom, buf = [], None, []
    for l in lignes:
        m = re.match(r"^\s*\[([^\]]{1,40})\]\s*$", l) or re.match(r"^\s*#{1,6}\s*(.+?)\s*$", l)
        if m:
            if buf:
                sections.append((nom or "SCRIPT", " ".join(buf)))
            nom, buf = m.group(1).strip(), []
            continue
        t = nettoyer(l)
        if t:
            buf.append(t)
    if buf:
        sections.append((nom or "SCRIPT", " ".join(buf)))
    return sections, False


def hms(s):
    s = int(round(s))
    return f"{s // 60}:{s % 60:02d}"


def analyser(texte, debit, cible, crp):
    sections, depuis_tableau = decouper_sections(texte)
    if not sections:
        return "Aucun texte parlé détecté."
    out = []
    total_mots = sum(compter_mots(t) for _, t in sections)
    duree = total_mots / debit
    tout = " ".join(t for _, t in sections)
    tout_n = sans_accents(tout)

    out.append("# Vérification du script\n")
    if depuis_tableau:
        out.append("_Source : colonne « voix » du tableau._\n")
    out.append(f"- **Mots parlés** : {total_mots}")
    out.append(f"- **Durée estimée** : {duree:.0f} s ({hms(duree)}) à {debit:g} mots/s "
               f"(≈ {debit * 60:.0f} mots/min). Chronomètre une prise réelle pour calibrer ton débit.")
    alertes, ok = [], []

    if cible:
        ecart = duree - cible
        if duree > cible * 1.1:
            a_couper = int(ecart * debit)
            alertes.append(f"Trop long de ~{ecart:.0f} s pour une cible de {cible} s : coupe ~{a_couper} mots.")
        elif duree < cible * 0.8:
            alertes.append(f"Plus court que la cible ({cible} s). Ce n'est un problème que si la promesse "
                           f"n'est pas entièrement tenue : n'ajoute pas de remplissage.")
        else:
            ok.append(f"Durée cohérente avec la cible de {cible} s.")
    if crp:
        if duree <= 60:
            alertes.append("Creator Rewards : seules les vidéos de plus d'1 min sont payées. Estimation ≤ 60 s.")
        else:
            ok.append("Creator Rewards : durée estimée > 1 min (vérifie après montage).")

    # Minutage par section
    out.append("\n## Minutage par section\n")
    out.append("| Section | Début | Fin | Mots | Durée |")
    out.append("|---|---|---|---|---|")
    t0 = 0.0
    for nom, t in sections:
        m = compter_mots(t)
        d = m / debit
        out.append(f"| {nom} | {hms(t0)} | {hms(t0 + d)} | {m} | {d:.1f} s |")
        t0 += d

    # Hook
    out.append("\n## Hook\n")
    noms_hook = ("hook", "accroche", "intro", "0:00", "0-2", "0:00-0:02", "0:00-0:03")
    hook_txt = None
    for nom, t in sections:
        if any(h in sans_accents(nom) for h in noms_hook):
            hook_txt = t
            break
    if hook_txt is None:
        hook_txt = sections[0][1]
    premiere = phrases(hook_txt)[0] if phrases(hook_txt) else hook_txt
    mots_p = compter_mots(premiere)
    out.append(f"- Première phrase : « {premiere} »")
    out.append(f"- {mots_p} mots ≈ {mots_p / debit:.1f} s")
    if mots_p > 12:
        alertes.append(f"Première phrase du hook trop longue ({mots_p} mots, max 12) : raccourcis-la.")
    else:
        ok.append("Première phrase du hook ≤ 12 mots.")
    hook_n = sans_accents(premiere)
    intros = [p for p in INTROS if re.search(p, hook_n)]
    if intros:
        alertes.append("Le hook commence par une formule d'intro à couper (salutation, « aujourd'hui je vais », "
                       "« dans cette vidéo »…) : commence directement par la promesse ou la tension.")
    if any(re.search(p, hook_n) for p in CTA_AVANT):
        alertes.append("Demande d'abonnement ou de like dans le hook : place un CTA après le gain, jamais au début.")

    # Phrases longues
    longues = [p for p in phrases(tout) if compter_mots(p) > 18]
    out.append("\n## Lisibilité orale\n")
    out.append(f"- Phrases : {len(phrases(tout))} · longues (> 18 mots) : {len(longues)}")
    for p in longues[:5]:
        out.append(f"  - « {p[:140]}{'…' if len(p) > 140 else ''} » ({compter_mots(p)} mots)")
    if longues:
        alertes.append(f"{len(longues)} phrase(s) de plus de 18 mots : coupe-les en deux pour l'oral.")

    # Tics
    tics = {}
    for t in TICS:
        n = len(re.findall(r"(?<!\w)" + re.escape(sans_accents(t)) + r"(?!\w)", tout_n))
        if n:
            tics[t] = n
    if tics:
        out.append("- Tics détectés : " + ", ".join(f"« {k} » ×{v}" for k, v in tics.items()))
        if sum(tics.values()) >= 3:
            alertes.append("Plusieurs tics de langage : supprime-les au script (ou au montage).")
    else:
        ok.append("Pas de tics de langage détectés.")

    # Adresse directe, chiffres, tension
    mots_tout = max(total_mots, 1)
    adresse = len(re.findall(r"\b(tu|toi|ton|ta|tes|t'|vous|votre|vos)\b", tout_n))
    chiffres = len(re.findall(r"\d", tout))
    tension = sum(len(re.findall(r"(?<!\w)" + re.escape(sans_accents(t)) + r"(?!\w)", tout_n)) for t in TENSION)
    tension += tout.count("?")
    out.append(f"- Adresse directe (tu/vous) : {adresse} ({adresse / mots_tout * 100:.1f} pour 100 mots)")
    out.append(f"- Chiffres présents : {'oui' if chiffres else 'non'}")
    out.append(f"- Relances détectées (mais, et là, résultat, questions…) : {tension} "
               f"(≈ 1 toutes les {duree / tension:.0f} s)" if tension else
               "- Relances détectées : 0")
    if adresse == 0:
        alertes.append("Aucune adresse directe (tu/vous) : parle au spectateur, pas de lui.")
    if not chiffres:
        alertes.append("Aucun chiffre : ajoute de la spécificité (prix, durée, quantité) si le sujet s'y prête.")
    if duree > 20 and (tension == 0 or duree / tension > 12):
        alertes.append("Peu de relances : vise une relance (mais, et là, question, retournement) toutes les 5 à 8 s.")

    # CTA
    out.append("\n## Appel à l'action\n")
    types = {k: [m.start() for m in re.finditer(p, tout_n)] for k, p in CTA.items()}
    presents = {k: v for k, v in types.items() if v}
    if not presents:
        out.append("- Aucun CTA détecté (acceptable si la fin boucle sur le début).")
    else:
        for k, pos in presents.items():
            premier = pos[0] / max(len(tout_n), 1) * 100
            out.append(f"- CTA {k} : {len(pos)} occurrence(s), première à {premier:.0f} % du texte")
            if premier < 60 and k in ("abonnement", "commentaire"):
                alertes.append(f"CTA {k} placé tôt ({premier:.0f} % du texte) : déplace-le après le gain principal.")
        if len(presents) > 1:
            alertes.append(f"{len(presents)} types de CTA différents : garde-en un seul.")

    out.append("\n## Verdict\n")
    for a in alertes:
        out.append(f"- ⚠️ {a}")
    for o in ok:
        out.append(f"- ✅ {o}")
    if not alertes:
        out.append("- Script prêt pour le tournage.")
    return "\n".join(out) + "\n"


def main():
    p = argparse.ArgumentParser(description="Vérifie la durée et la qualité orale d'un script TikTok.")
    p.add_argument("fichier", help="Fichier texte ou Markdown (ou - pour l'entrée standard)")
    p.add_argument("--debit", type=float, default=2.7, help="Mots par seconde (défaut 2.7)")
    p.add_argument("--cible", type=float, help="Durée cible en secondes")
    p.add_argument("--crp", action="store_true", help="Vérifier la durée > 60 s (Creator Rewards)")
    a = p.parse_args()
    if a.fichier == "-":
        texte = sys.stdin.read()
    else:
        with open(a.fichier, "r", encoding="utf-8-sig", errors="replace") as f:
            texte = f.read()
    sys.stdout.write(analyser(texte, a.debit, a.cible, a.crp))


if __name__ == "__main__":
    main()

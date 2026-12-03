"""Relevé automatique des séquences de montage dans les communications techniques ETA.

Les communications techniques récentes d'ETA (mise en page « .book ») impriment, pour chaque
sous-ensemble, une « Liste des fournitures par ordre d'assemblage » (FDE) ou « Parts listed in
order of assembly » (ESI) : des numéros de position rangés en colonnes, à lire colonne par colonne.
Ce programme lit ces pages et la liste des pièces de rechange, et produit pour chaque calibre :
- les groupes (titre imprimé, pages du dessin et de la liste) ;
- les étapes dans l'ordre imprimé : position, nom de la pièce tel que la liste l'imprime (français
  pour les éditions FDE, anglais pour les éditions ESI) ;
- pour les vis, le type de vis, la quantité imprimée et la ligne de la liste qui dit ce qu'elle tient.

Rien n'est complété à la main : une page qu'il ne sait pas lire fait échouer le calibre, qui reste
sans séquence. Les notices plus anciennes (6497, 6498-1, 7750, 7001…) ne donnent l'ordre que sur
les dessins : elles ne sont pas relevées.

Usage : python3 outils/referentiel/notices.py DOSSIER_DES_PDF
  (les PDF sont nommés par l'empreinte de leur URL, voir telecharger_notices ci-dessous)
écrit outils/referentiel/montages.json, relu par demontages.py.
"""
import hashlib, json, pathlib, re, subprocess, sys, urllib.request

ICI = pathlib.Path(__file__).parent
SORTIE = ICI / "montages.json"

MARQUES_LISTE = {
    "fde": ("par ordre d’assemblage", "par ordre d'assemblage"),
    "esi": ("parts listed in order of assembly",),
}
FIN_LISTE = re.compile(r"lubrification|lubrication|schmierung", re.I)
TITRE = {"fde": re.compile(r"^\s*(Montage d[ue]s? .+|Montage de l.+|Montage du .+)$"), "esi": re.compile(r"^\s*(Assembling of .+)$")}

# Couches du schéma 3D : la couche disparaît quand une pièce qui lui correspond est démontée.
COUCHES = [
    ("rotor", r"^(masse oscillante|oscillating weight)"),
    ("automatique", r"^(first reduction wheel)"),
    ("automatique", r"^(bâti du dispositif automatique|pont du dispositif automatique|automatic device (framework|bridge))"),
    ("balancier", r"^(pont de balancier|pont balancier|balance bridge|balance cock|coq)"),
    ("echappement", r"^(ancre|pallet fork|pallet$)"),
    ("ponts", r"^(barrel and train wheel bridge)"),
    ("ponts", r"^(pont de barillet|barrel bridge)"),
    ("barillet", r"^(barillet|movement barrel|barrel complete|mainspring barrel|barrel and mainspring)"),
    ("rouage", r"^(roue moyenne|third wheel)"),
    ("quantieme", r"^(date dial|day star)"),
    ("minuterie", r"^(roue de minuterie|minute wheel)"),
    ("quantieme", r"^(indicateur de quantième|date indicator)"),
]


def pages(pdf):
    n = int(re.search(r"Pages:\s+(\d+)", subprocess.run(["pdfinfo", pdf], capture_output=True, text=True).stdout).group(1))
    lire = lambda p: subprocess.run(["pdftotext", "-layout", "-f", str(p), "-l", str(p), pdf, "-"], capture_output=True, text=True).stdout
    return [lire(p) for p in range(1, n + 1)]


def morceaux(ligne):
    """Blocs de texte séparés par au moins deux espaces, avec leur colonne de départ."""
    return [(m.start(), m.group(0)) for m in re.finditer(r"\S+(?: \S+)*", ligne)]


def liste_pieces(pdf, langue):
    """Positions → nom (première langue de la notice) et, pour les vis, lignes « 2x - Pos. 13: ... ».
    Lecture par coordonnées (pdfplumber) : la colonne du nom va de son en-tête à l'en-tête suivant."""
    import pdfplumber
    noms, vis = {}, {}
    debuts = ("Pièces", "Liste") if langue == "fde" else ("Spare", "List")
    with pdfplumber.open(pdf) as doc:
        for page in doc.pages:
            mots = page.extract_words(x_tolerance=1.5)
            lignes = {}
            for w in mots:
                lignes.setdefault(round(w["top"] / 2.5), []).append(w)
            cles = sorted(lignes)
            tete = next((k for k in cles if any(w["text"] == "Pos" and w["x0"] < 90 for w in lignes[k])
                         and any(w["text"].startswith(debuts) and w["x0"] > 120 for w in lignes[k])), None)
            if tete is None:
                continue
            lt = sorted(lignes[tete], key=lambda w: w["x0"])
            c1 = next(w["x0"] for w in lt if w["text"].startswith(debuts) and w["x0"] > 120)
            apres = [w for w in lt if w["x0"] > c1]
            c2 = next((b["x0"] for a, b in zip([w for w in lt if w["x0"] >= c1], apres) if b["x0"] - a["x1"] > 12), c1 + 120)
            cur, haut, attente = None, None, None
            for k in cles:
                if k <= tete:
                    continue
                ws = sorted(lignes[k], key=lambda w: w["x0"])
                texte = " ".join(w["text"] for w in ws)
                # fin de la liste sur cette page : pied de page, renvoi vers la boutique ETA
                if re.search(r"ETA SA Manufacture|interchangeab|Austauschbarkeit|ONLINE SHOP|ETAshop", texte, re.I):
                    break
                if re.match(r"^Var\s+Variant", texte):  # légende « Var = Variante »
                    continue
                # une ligne loin de la précédente ne la continue pas
                if haut is not None and ws[0]["top"] - haut > 14:
                    cur = None
                haut = ws[0]["top"]
                nom = " ".join(w["text"] for w in ws if c1 - 3 <= w["x0"] < c2 - 3)
                gauche = [w for w in ws if w["x0"] < c1 - 20]
                if gauche and 45 < gauche[0]["x0"] < 95 and re.fullmatch(r"\d{1,4}(?:-\d{1,2})?", gauche[0]["text"]):
                    cur = gauche[0]["text"]
                    # numéro centré verticalement sous un nom sur une ligne : le nom est sur la ligne juste au-dessus
                    if not nom and attente and ws[0]["top"] - attente[1] < 9:
                        nom = attente[0]
                    noms.setdefault(cur, nom)
                    attente = None
                    continue
                # ligne qui porte une référence d'article et un nom, mais pas encore de numéro de position
                if gauche and re.fullmatch(r"Var|\d{13}", gauche[0]["text"]) and nom:
                    attente = (nom, ws[0]["top"])
                    continue
                if cur is None:
                    continue
                q = [w for w in ws if c1 - 25 <= w["x0"] < c1 - 3 and re.fullmatch(r"\d+x", w["text"])]
                v = re.match(r"^-\s*Pos\.\s*(\d+(?:-\d+)?):\s*(.*)$", nom)
                if q and v and int(cur.split("-")[0]) >= 900:
                    vis.setdefault(cur, []).append([int(q[0]["text"][:-1]), v.group(1), v.group(2).rstrip(" -")])
                elif v and int(cur.split("-")[0]) >= 900:
                    vis.setdefault(cur, []).append([None, v.group(1), v.group(2).rstrip(" -")])
                elif nom and int(cur.split("-")[0]) >= 900 and vis.get(cur):
                    t = vis[cur][-1][2]
                    vis[cur][-1][2] = (t[:-1] + nom) if t.endswith("-") else (t + " " + nom)
                elif nom and int(cur.split("-")[0]) < 900 and len(nom) < 60 and (noms[cur].endswith((",", "-")) or nom[:1].islower()):
                    t = noms[cur]
                    noms[cur] = (t[:-1] + nom) if re.search(r"[a-zé]-$", t) else (t + " " + nom)
    return noms, vis


def listes_ordre(pp, langue):
    """Pages « par ordre d'assemblage » : titre, pages, positions dans l'ordre (colonne par colonne)."""
    groupes = []
    for i, texte in enumerate(pp):
        bas = texte.lower()
        if not any(m in bas for m in MARQUES_LISTE[langue]):
            continue
        lignes = texte.splitlines()
        it = next((j for j, l in enumerate(lignes) if TITRE[langue].match(l)), None)
        titre = morceaux(lignes[it])[0][1] if it is not None else None
        # titre sur deux lignes : « Montage du mouvement de base et du » / « mécanisme … »
        if titre and it + 1 < len(lignes) and morceaux(lignes[it + 1]) and morceaux(lignes[it + 1])[0][1][:1].islower():
            titre += " " + morceaux(lignes[it + 1])[0][1]
        # début des positions : après la dernière ligne d'en-tête (troisième langue, entre parenthèses)
        fin_tete = "(parts listed in order of assembly)" if langue == "fde" else "(elenco delle forniture"
        debut = next(j for j, l in enumerate(lignes) if fin_tete in l.lower()) + 1
        jetons = []
        for j, l in enumerate(lignes[debut:], start=debut):
            if FIN_LISTE.search(l):
                break
            for m in re.finditer(r"(?<!\S)(\d{1,4}(?:-\d{1,2})?)(?:\s+Var)?(?:\s+\((\d+)x\))?(?=\s{2,}|\s*$)", l):
                if m.start() < 60:
                    jetons.append((m.start(), j, m.group(1), int(m.group(2)) if m.group(2) else None))
        if not jetons:
            raise ValueError(f"page {i + 1} : aucune position lue")
        # colonnes : regroupe les départs proches (±4 caractères)
        xs = sorted({x for x, *_ in jetons})
        cols = []
        for x in xs:
            if cols and x - cols[-1][-1] <= 4:
                cols[-1].append(x)
            else:
                cols.append([x])
        col = lambda x: next(k for k, c in enumerate(cols) if x in c)
        ordre = sorted(jetons, key=lambda t: (col(t[0]), t[1]))
        pg = [i, i + 1] if i > 0 and re.search(r"ordre d’assemblage|ordre d'assemblage|order of assembly", pp[i - 1], re.I) else [i + 1]
        groupes.append({"titre": titre, "pages": pg, "positions": [(p, q) for _, _, p, q in ordre]})
    return groupes


def couche(nom):
    n = nom.lower()
    return next((c for c, rx in COUCHES if re.search(rx, n)), None)


def relever(pdf):
    pp = pages(pdf)
    tout = "\n".join(pp).lower()
    langue = "fde" if any(m in tout for m in MARQUES_LISTE["fde"]) else "esi" if any(m in tout for m in MARQUES_LISTE["esi"]) else None
    if not langue:
        return None
    noms, vis = liste_pieces(pdf, langue)
    if not noms:
        raise ValueError("liste des pièces introuvable")
    groupes = listes_ordre(pp, langue)
    sortie = []
    for g in groupes:
        etapes, vues = [], []
        for pos, q in g["positions"]:
            if pos not in noms:
                raise ValueError(f"{g['titre']} : position {pos} absente de la liste des pièces")
            nom = noms[pos]
            if int(pos.split("-")[0]) >= 900:
                cibles = [v for v in vis.get(pos, []) if v[1] in vues]
                tenue = cibles[-1] if cibles else None
                # plusieurs pièces de ce groupe tenues par la même vis : celle qui précède le plus près
                if cibles:
                    tenue = max(cibles, key=lambda v: vues.index(v[1]))
                if tenue:
                    tenue = [tenue[0], tenue[1], re.sub(r"\s+Variante?$", "", tenue[2])]
                details = [f"{q}x" if q else (f"{tenue[0]}x" if tenue and tenue[0] else None), tenue[2] if tenue else None]
                nom = nom + " (" + ", ".join(d for d in details if d) + ")" if any(details) else nom
            vues.append(pos)
            e = {"pos": pos, "nom": nom}
            c = couche(noms[pos])
            if c:
                e["couche"] = c
            etapes.append(e)
        sortie.append({"titre": g["titre"], "pages": g["pages"], "etapes": etapes})
    return {"langue": langue, "groupes": sortie}


def empreinte(url):
    return hashlib.sha1(url.encode()).hexdigest()[:10]


def main():
    dossier = pathlib.Path(sys.argv[1])
    ref = json.loads((ICI.parents[1] / "referentiel.json").read_text())
    res, rapport = {}, []
    for cid, c in sorted(ref["calibres"].items()):
        docs = [d for d in c.get("documents", []) if d["niveau"] == "fabricant"] + [d for d in c.get("documents", []) if d["niveau"] != "fabricant"]
        lus = []
        for d in docs:
            f = dossier / (empreinte(d["url"]) + ".bin")
            if not f.exists() or not f.read_bytes()[:4] == b"%PDF":
                continue
            try:
                r = relever(str(f))
            except Exception as e:  # noqa: BLE001
                rapport.append(f"{cid} : {d['titre']} illisible ({e})")
                continue
            if r:
                r.update({"document": d["titre"], "editeur": d["editeur"], "edition": d.get("edition", ""), "url": d["url"]})
                lus.append(r)
        # l'édition en français d'abord, sinon la première lue (le fabricant avant un fournisseur)
        lus.sort(key=lambda r: r["langue"] != "fde")
        if lus:
            r = res[cid] = lus[0]
            n = sum(len(g["etapes"]) for g in r["groupes"])
            rapport.append(f"{cid} : {len(r['groupes'])} groupes, {n} étapes ({r['langue']}, {r['document']})")
    SORTIE.write_text(json.dumps(res, ensure_ascii=False, indent=1))
    print("\n".join(rapport))
    print(len(res), "calibres relevés")


if __name__ == "__main__":
    main()

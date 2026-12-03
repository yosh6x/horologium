"""Séquences de montage relevées dans les communications techniques des fabricants.

Demande de Léo (2026-12-03) : reprendre la vue 3D et le démontage pas à pas de
calibremovements.com sans rien inventer. La vue 3D reste un schéma illustratif ;
les étapes, elles, viennent du document du fabricant :
- chaque étape est une pièce de la « Liste des fournitures par ordre d'assemblage »
  du document, dans l'ordre imprimé, avec son numéro de position, son nom tel que
  la liste des pièces de rechange l'imprime, et la page ;
- les vis sont listées comme le document les liste (référence, quantité, pièce tenue) ;
- l'ordre de démontage n'est pas imprimé dans ces documents : l'application le
  présente comme l'ordre inverse du montage, en le disant ;
- le document reste la propriété du fabricant : on ne recopie ni dessins, ni
  consignes de lubrification ; l'application renvoie aux pages.

Vérification : avec le PDF téléchargé, `python3 demontages.py --verifier CT.pdf`
contrôle que chaque nom de pièce figure dans la liste des pièces (page 3 ou 4) et
que chaque numéro de position figure sur la page de l'ordre d'assemblage indiquée.

Usage seul :  python3 outils/referentiel/demontages.py   (met à jour referentiel.json)
construire.py appelle aussi appliquer() à chaque construction.
"""
import json, pathlib, re, subprocess, sys

RELEVE = "2026-12-03"

# Communication technique ETA 2824-2 (CT 2824-2 FDE 481688, version 25 du 06.10.2022).
# Couche : pièce du schéma 3D qui disparaît quand l'étape est démontée (None : rien ne bouge).
ETA_2824_2 = {
    "document": "Communication technique 2824-2",
    "editeur": "ETA SA",
    "edition": "CT 2824-2 FDE 481688, version 25 du 06.10.2022",
    "url": "https://portal.eta.ch/fr/technicaldocuments/index/pdf/id/1883/",
    "releve_le": RELEVE,
    "pages_pieces": [3, 4],
    "groupes": [
        {"titre": "Mécanisme de mise à l'heure", "pages": [8, 9], "etapes": [
            ("1", "Platine, montée", None), ("2", "Pignon coulant", None), ("3", "Pignon de remontoir", None),
            ("4", "Tige de remontoir", None), ("5", "Levier de correcteur", None), ("6", "Tirette, montée", None),
            ("7", "Bascule de pignon coulant", None), ("8", "Sautoir de tirette", None),
            ("900", "Vis à tête conique (1x, pour sautoir de tirette)", None)]},
        {"titre": "Mouvement de base : rouage", "pages": [10, 11], "etapes": [
            ("9", "Roue d'échappement", None), ("10", "Roue intermédiaire, montée", None), ("11", "Roue moyenne", "rouage"),
            ("12", "Roue de seconde", None), ("13", "Pont de rouage, empierré", None),
            ("901", "Vis à tête conique (2x, pour pont de rouage)", None)]},
        {"titre": "Mouvement de base : barillet et remontage", "pages": [12, 13], "etapes": [
            ("14", "Barillet complet de mouvement", "barillet"), ("15", "Levier stop", None), ("16", "Pont de barillet", "ponts"),
            ("901", "Vis à tête conique (3x, pour pont de barillet)", None), ("17", "Cliquet", None), ("18", "Ressort de cliquet", None),
            ("19", "Roue de couronne", None), ("902", "Vis à tête cylindrique avec collerette (1x, pour roue de couronne)", None),
            ("20", "Rochet", None), ("903", "Vis à tête cylindrique (1x, pour rochet)", None)]},
        {"titre": "Mouvement de base : ancre et balancier", "pages": [14, 15], "etapes": [
            ("21", "Ancre", "echappement"), ("22", "Pont d'ancre, empierré", None),
            ("901", "Vis à tête conique (2x, pour pont d'ancre)", None), ("23", "Balancier réglé, avec piton, normalisé", None),
            ("24", "Pont de balancier, monté", "balancier"), ("901", "Vis à tête conique (1x, pour pont de balancier)", None)]},
        {"titre": "Mécanisme automatique", "pages": [16, 17], "etapes": [
            ("25", "Bâti du dispositif automatique, empierré", "automatique"), ("26", "Roue entraîneuse de rochet", None),
            ("27", "Roue auxiliaire d'inversion", None), ("28", "Roue d'inversion", None), ("29", "Roue de réduction, montée", None),
            ("30", "Pont inférieur du dispositif automatique, empierré", None),
            ("905", "Vis à tête conique (1x, pour pont inférieur du dispositif automatique)", None),
            ("904", "Vis à tête conique (2x, pour bâti du dispositif automatique)", None),
            ("31", "Masse oscillante, montée", "rotor"), ("906", "Vis à tête cylindrique avec collerette (1x, pour masse oscillante)", None)]},
        {"titre": "Rouage de minuterie et quantième (côté cadran)", "pages": [18, 19], "etapes": [
            ("32", "Renvoi", None), ("33", "Chaussée avec roue entraîneuse", None), ("34", "Roue de minuterie", "minuterie"),
            ("35", "Correcteur de quantième, monté", None), ("36", "Indicateur de quantième", "quantieme"),
            ("37", "Roue des heures, montée", None), ("38", "Roue entraîneuse de l'indicateur de quantième", None),
            ("39", "Pont de rouage de minuterie", None), ("907", "Vis à portée (1x, pour pont de rouage de minuterie)", None),
            ("40", "Sautoir de quantième", None), ("41", "Plaque de maintien du sautoir de quantième, montée", None),
            ("900", "Vis à tête conique (1x, pour plaque de maintien du sautoir de quantième)", None),
            ("42", "Support de cadran", None), ("43", "Clavette", None)]},
    ],
}
SEQUENCES = {"cal-eta-2824-2": ETA_2824_2}


def appliquer(data):
    """Ajoute c["montage"] aux calibres. Renvoie la liste des erreurs."""
    erreurs = []
    for c in data["calibres"].values():
        c.pop("montage", None)
    for cid, s in SEQUENCES.items():
        if cid not in data["calibres"]:
            erreurs.append(f"Séquence de montage : calibre inconnu {cid}")
            continue
        if not any(d.get("url") == s["url"] for d in data["calibres"][cid].get("documents", [])):
            erreurs.append(f"{cid} : le document de la séquence n'est pas dans ses documents techniques")
        m = {k: v for k, v in s.items() if k != "groupes"}
        m["groupes"] = [{"titre": g["titre"], "pages": g["pages"],
                         "etapes": [dict(pos=p, nom=n, **({"couche": c} if c else {})) for p, n, c in g["etapes"]]} for g in s["groupes"]]
        data["calibres"][cid]["montage"] = m
    return erreurs


def _norm(t):
    return " ".join(t.replace("’", "'").replace("–", "-").split()).lower()


def verifier(pdf):
    """Contrôle les relevés contre le PDF (pdftotext requis) : le nom de chaque pièce doit se lire sur la ligne
    de sa position dans la liste des pièces (le nom peut continuer sur la ligne suivante), et chaque position
    doit figurer sur la page « liste des fournitures par ordre d'assemblage » indiquée."""
    lire = lambda p: subprocess.run(["pdftotext", "-layout", "-f", str(p), "-l", str(p), pdf, "-"], capture_output=True, text=True, check=True).stdout
    s = ETA_2824_2
    lignes = [_norm(l) for p in s["pages_pieces"] for l in lire(p).splitlines()]
    erreurs = []
    for g in s["groupes"]:
        liste = _norm(lire(g["pages"][1]))
        for pos, nom, _ in g["etapes"]:
            base = _norm(nom.split(" (")[0])
            mots = [m for m in re.split(r"[ ,']+", base) if m]
            ok = False
            for i, l in enumerate(lignes):
                if re.match(rf"^{re.escape(pos)}\b", l):
                    suite = lignes[i + 1] if i + 1 < len(lignes) else ""
                    bloc = l + " " + suite
                    # mot coupé en fin de colonne : « quan- » sur la ligne, « tième » au début de la suivante
                    coupe = lambda m: any(m.startswith(x[:-1]) and suite.startswith(m[len(x) - 1:]) for x in re.findall(r"\S+-(?=\s|$)", l))
                    if all(m in bloc or coupe(m) for m in mots):
                        ok = True; break
            if not ok:
                erreurs.append(f"pos. {pos} : « {nom} » introuvable dans la liste des pièces")
            if not re.search(rf"(^|\s){re.escape(pos)}(\s|$)", liste):
                erreurs.append(f"pos. {pos} absente de la page {g['pages'][1]}")
    return erreurs


def main():
    if len(sys.argv) > 2 and sys.argv[1] == "--verifier":
        e = verifier(sys.argv[2])
        print("\n".join(e) if e else "Relevés conformes au document.")
        sys.exit(1 if e else 0)
    chemin = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else pathlib.Path(__file__).parents[2] / "referentiel.json"
    data = json.loads(chemin.read_text())
    erreurs = appliquer(data)
    if erreurs:
        print("\n".join(erreurs)); sys.exit(1)
    chemin.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")))
    print("Séquences de montage :", ", ".join(SEQUENCES))


if __name__ == "__main__":
    main()

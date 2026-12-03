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

Les séquences viennent de montages.json, produit par notices.py à partir des PDF (lecture
automatique des listes « par ordre d'assemblage » des communications techniques ETA).
Le relevé fait à la main pour l'ETA 2824-2 (ETA_2824_2 ci-dessous) sert de contrôle :
la lecture automatique doit le retrouver position par position.

Vérification : `python3 demontages.py --verifier DOSSIER_DES_PDF` relit chaque PDF avec un autre
outil (pdftotext) et contrôle que chaque position figure sur la page de la liste d'assemblage
indiquée et que chaque mot du nom de la pièce figure dans les pages de la liste des pièces.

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
MONTAGES = pathlib.Path(__file__).parent / "montages.json"


def sequences():
    return json.loads(MONTAGES.read_text()) if MONTAGES.exists() else {}


def appliquer(data):
    """Ajoute c["montage"] aux calibres. Renvoie la liste des erreurs."""
    erreurs = []
    for c in data["calibres"].values():
        c.pop("montage", None)
    for cid, s in sequences().items():
        if cid not in data["calibres"]:
            erreurs.append(f"Séquence de montage : calibre inconnu {cid}")
            continue
        if not any(d.get("url") == s["url"] for d in data["calibres"][cid].get("documents", [])):
            erreurs.append(f"{cid} : le document de la séquence n'est pas dans ses documents techniques")
        m = dict(s)
        m["releve_le"] = RELEVE
        data["calibres"][cid]["montage"] = m
    return erreurs


def _norm(t):
    t = t.replace("’", "'").replace("–", "-").replace("\u00ad", "")
    return " ".join(t.split()).lower()


def verifier(dossier):
    """Relit les PDF avec pdftotext (autre outil que celui du relevé) et contrôle chaque étape."""
    import hashlib
    erreurs, n = [], 0
    for cid, s in sequences().items():
        pdf = str(pathlib.Path(dossier) / (hashlib.sha1(s["url"].encode()).hexdigest()[:10] + ".bin"))
        lire = lambda p: subprocess.run(["pdftotext", "-layout", "-f", str(p), "-l", str(p), pdf, "-"], capture_output=True, text=True).stdout
        nb = int(re.search(r"Pages:\s+(\d+)", subprocess.run(["pdfinfo", pdf], capture_output=True, text=True).stdout).group(1))
        pages = [lire(p) for p in range(1, nb + 1)]
        # pages de la liste des pièces : celles avant la première liste d'assemblage
        premiere = min(g["pages"][0] for g in s["groupes"])
        pieces = _norm(" ".join(pages[:premiere - 1])).replace("- ", "").replace("-", "")
        for g in s["groupes"]:
            liste = pages[g["pages"][-1] - 1]
            for e in g["etapes"]:
                n += 1
                if not re.search(rf"(^|\s){re.escape(e['pos'])}(\s|$)", liste):
                    erreurs.append(f"{cid} pos. {e['pos']} absente de la page {g['pages'][-1]}")
                mots = [m for m in re.split(r"[ ,'()]+", _norm(e["nom"]).replace("-", "")) if m and not re.fullmatch(r"\d+x", m)]
                mots_pieces = set(re.split(r"[\s,()]+", _norm(" ".join(pages[:premiere - 1])).replace("-", " ")))
                coupe = lambda m: any(m[:k] in mots_pieces and m[k:] in mots_pieces for k in range(2, len(m) - 1))
                manque = [m for m in mots if m not in pieces and not coupe(m)]
                if manque:
                    erreurs.append(f"{cid} pos. {e['pos']} « {e['nom']} » : {manque} absents de la liste des pièces")
    # contrôle croisé : le relevé manuel du 2824-2 doit être retrouvé position par position
    auto = sequences().get("cal-eta-2824-2")
    if auto:
        a = [(g["pages"], [(e["pos"], e.get("couche")) for e in g["etapes"]]) for g in auto["groupes"]]
        m = [(g["pages"], [(p, c) for p, _, c in g["etapes"]]) for g in ETA_2824_2["groupes"]]
        if a != m:
            erreurs.append("ETA 2824-2 : la lecture automatique diffère du relevé manuel")
    return erreurs, n


def main():
    if len(sys.argv) > 2 and sys.argv[1] == "--verifier":
        e, n = verifier(sys.argv[2])
        print("\n".join(e) if e else f"{n} étapes conformes aux documents.")
        sys.exit(1 if e else 0)
    chemin = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else pathlib.Path(__file__).parents[2] / "referentiel.json"
    data = json.loads(chemin.read_text())
    erreurs = appliquer(data)
    if erreurs:
        print("\n".join(erreurs)); sys.exit(1)
    chemin.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")))
    print("Séquences de montage :", len(sequences()), "calibres")


if __name__ == "__main__":
    main()

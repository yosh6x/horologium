"""Documents techniques des calibres (fiches de montage, listes de pièces).

Seuls des liens sont gardés : ces PDF appartiennent à leurs fabricants (Sellita
les marque « confidentiel, reproduction interdite », Miyota « All Rights
Reserved »), donc aucun n'est copié dans l'application.

Règles (choix de Léo, 2026-12-02) :
- uniquement des documents publiés par le fabricant (portail ETA, Sellita,
  Miyota, Seiko Nederland, Seiko Watch of America), ou des documents du
  fabricant rediffusés par un fournisseur de fournitures (Cousins UK, Beco
  Technic, Flume, Boley) ; une copie chez un fournisseur n'est gardée que si
  le fabricant ne publie pas le document, ou si elle apporte le français ; pas de guides de passionnés, pas de sites de copies
  (manualslib, scribd, etc.) ;
- chaque lien a été ouvert et lu le jour indiqué (verifie_le) : éditeur,
  calibres et édition sont recopiés de la première page du document ;
- un document n'est rattaché qu'aux calibres imprimés sur le document.

Usage seul (sans refaire la construction Wikipédia) :
    python3 outils/referentiel/documents.py            # met à jour referentiel.json
construire.py appelle aussi appliquer() à chaque construction.
"""
import json, pathlib, sys

VERIFIE = "2026-12-02"
COUSINS = "Cousins UK (fournisseur)"

# (calibres, titre, éditeur, type, édition, langues, url, hébergeur, niveau, note)
FDE, ESI = "fr, de, en", "en, es, it"   # codes imprimés sur les documents ETA
PORTAIL = "Portail ETA (accès public)"


def eta(cals, nom, edition, langues, ident, note=None, lang_url="fr"):
    """Communication technique publiée sur le portail ETA (lien public par numéro)."""
    url = f"https://portal.eta.ch/{lang_url + '/' if lang_url else ''}technicaldocuments/index/pdf/id/{ident}/"
    return (cals, f"Communication technique {nom}", "ETA SA", "Communication technique (montage, huilage, pièces)",
            edition, langues, url, PORTAIL, "fabricant", note)


SEIKO_US = "Seiko Watch of America (service après-vente)"


def seiko_us(cals, titre, fichier, edition=None, note=None, typ="Guide technique et liste de pièces"):
    return (cals, titre, "Seiko Watch Corporation", typ, edition, "en",
            "https://www.seikoserviceusa.com/uploads/datasheets/" + fichier, SEIKO_US, "fabricant", note)


DOCUMENTS = [
    # ---------- ETA, portail officiel (fiches lues le 2026-12-02, édition recopiée de l'en-tête) ----------
    eta(["cal-eta-2000-1"], "2000-1", "CT 2000-1 ESI 637236, version 03 du 13.05.2022", ESI, 3004),
    eta(["cal-eta-2660"], "2660", "CT 2660 FDE 485451, version 10 du 11.07.2018", FDE, 1517),
    eta(["cal-eta-2678"], "2678", "CT 2678 FDE 485879, version 12 du 20.11.2018", FDE, 1891),
    eta(["cal-eta-2681"], "2681", "CT 2681 FDE 319762, version 09 du 26.11.2018", FDE, 1518),
    eta(["cal-eta-2826-2"], "2826-2", "CT 2826-2 FDE 458184, version 06 du 07.03.2019", FDE, 1802),
    eta(["cal-eta-a07-161"], "A07.161", "CT A07161 FDE 486316, version 12 du 11.01.2016", FDE, 2064),
    eta(["cal-eta-2671"], "2671", "CT 2671 FDE 485604, version 16 du 19.11.2018", FDE, 1893),
    eta(["cal-eta-2801-2"], "2801-2", "CT 2801-2 FDE 481538, version 15 du 12.12.2017", FDE, 1626),
    eta(["cal-eta-2804-2"], "2804-2", "CT 2804-2 ESI 481799, version 16 du 12.12.2017", ESI, 1886, lang_url=""),
    eta(["cal-eta-2824-2"], "2824-2", "CT 2824-2 FDE 481688, version 25 du 06.10.2022", FDE, 1883),
    eta(["cal-eta-2834-2"], "2834-2", "CT 2834-2 FDE 481857, version 15 du 11.01.2018", FDE, 1881),
    eta(["cal-eta-2836-2"], "2836-2", "CT 2836-2 FDE 481924, version 17 du 11.01.2018", FDE, 1879),
    eta(["cal-eta-2892-a2"], "2892A2", "CT 2892A2 FDE 300054, version 15 du 13.02.2019", FDE, 1621),
    eta(["cal-eta-2893-2"], "2893-2", "CT 2893-2 ESI 481273, version 12 du 13.05.2019", ESI, 1905),
    eta(["cal-eta-2893-3"], "2893-3", "CT 2893-3 FDE 481299, version 07 du 19.02.2019", FDE, 1906),
    eta(["cal-eta-2894-2"], "2894-2", "CT 2894-2 ESI 453304, version 14 du 20.01.2020", ESI, 2032, lang_url="en"),
    eta(["cal-eta-2895-2"], "2895-2", "CT 2895-2 FDE 328076, version 10 du 14.04.2026", FDE, 1628),
    eta(["cal-eta-6497-1"], "6497-1", "CT 6497-1 FDE 482160, version 13 du 15.04.2025", FDE, 1631),
    eta(["cal-eta-6497-2"], "6497-2", "CT 6497-2 FDE 482448, version 14 du 28.04.2025", FDE, 1532),
    eta(["cal-eta-6498-1"], "6498-1", "CT 6498-1 FDE 482382, version 12 du 06.05.2025", FDE, 1914),
    eta(["cal-eta-6498-2"], "6498-2", "CT 6498-2 ESI 482509, version 09 du 06.05.2025", ESI, 1917),
    eta(["cal-eta-7001"], "7001", "CT 7001 FDE 289015, version 10 du 13.08.2026", FDE, 2157),
    eta(["cal-eta-a07-111"], "A07.111", "CT A07111 FDE 486308, version 12 du 05.10.2018", FDE, 2060),
    eta(["cal-valjoux-7750"], "7750", "CT 7750 FDE 465595, version 18 du 14.08.2026", FDE, 2081),
    eta(["cal-valjoux-7753"], "7753", "CT 7753 FDE 465598, version 13 du 07.06.2017", FDE, 2087),
    # ---------- ETA, copies chez des fournisseurs (seulement si elles apportent le français ou un calibre absent du portail) ----------
    (["cal-eta-2000-1"], "Communication technique 2000-1", "ETA SA", "Communication technique (montage, huilage, pièces)",
     "CT 2000-1 FDE 304609, version 15 du 11.05.2022", None,
     "https://www.cousinsuk.com/pdf/products/9650_13004.pdf", "Cousins UK (fournisseur)", "fournisseur",
     "Édition en français, allemand et anglais (FDE)."),
    (["cal-eta-2893-2"], "Communication technique 2893-2 (ancienne édition)", "ETA SA", "Communication technique (montage, huilage, pièces)",
     "CT 2893-2 FDE 481231, version 05 du 17.11.2010", None,
     "https://cousinsuk.com/PDF/categories/3726_eta%202893.2%20technical%20sheets.pdf", "Cousins UK (fournisseur)", "fournisseur",
     "Édition plus ancienne que celle du portail ETA, mais en français, allemand et anglais (FDE)."),
    (["cal-eta-6498-2"], "Communication technique 6498-2 (ancienne édition)", "ETA SA", "Communication technique (montage, huilage, pièces)",
     "CT 6498-2 FDE 482480, version 05 du 18.04.2011", None,
     "https://www.flume.de/media/55/55/29/1637201712/pimFile_0000003238.pdf", "Flume (fournisseur)", "fournisseur",
     "Édition plus ancienne que celle du portail ETA, mais en français, allemand et anglais (FDE)."),
    (["cal-eta-2896"], "Communication technique 2896", "ETA SA", "Communication technique (montage, huilage, pièces)",
     "CT 2896 ESI 425919, version 08 du 29.01.2015", None,
     "https://www.beco-technic.com/media/42/e1/25/1619813087/eta_2896_TC_es_it_fr.pdf", "Beco Technic (fournisseur)", "fournisseur",
     "Ordre de montage numéroté avec couples de serrage."),
    (["cal-eta-2897"], "Liste des fournitures et montage 2897", "ETA SA (service clients)", "Communication technique (montage, huilage, pièces)",
     "édition 02 du 01.10.2004", FDE,
     "https://www.flume.de/media/d9/1b/32/1637203107/pimFile_0000002951.pdf", "Flume (fournisseur)", "fournisseur",
     "Montage du mouvement de base et du mécanisme automatique, sous forme de listes de pièces dans l'ordre."),
    # ---------- Sellita (publié sur son site) ----------
    (["cal-sellita-sw200"], "Documentation technique SW200-1", "Sellita Watch Co", "Documentation technique et liste de pièces",
     "version 07 du 02.09.2024", FDE,
     "https://www.sellita.ch/scripts/calibres/images/DocTec_SW200-1_7.pdf", "sellita.ch", "fabricant",
     "Version -1 du SW200. Montage en schémas avec couples de serrage, et texte pour sortir la tige."),
    (["cal-sellita-sw300"], "Documentation technique SW300-1", "Sellita Watch Co", "Documentation technique et liste de pièces",
     "version 08 du 20.11.2024", FDE,
     "https://www.sellita.ch/scripts/calibres/images/DocTec_SW300-1.pdf", "sellita.ch", "fabricant", "Version -1 du SW300."),
    (["cal-sellita-sw500"], "Documentation technique SW500", "Sellita Watch Co", "Documentation technique et liste de pièces",
     "version 10 du 29.03.2023", FDE,
     "https://www.sellita.ch/scripts/calibres/images/DocTec_SW500.pdf", "sellita.ch", "fabricant", None),
    (["cal-sellita-sw510"], "Documentation technique SW510 M", "Sellita Watch Co", "Documentation technique et liste de pièces",
     "version 03 du 22.09.2026", FDE,
     "https://www.sellita.ch/scripts/calibres/images/DocTec_SW510%20M.pdf", "sellita.ch", "fabricant",
     "Version M (remontage manuel) du SW510."),
    # ---------- Miyota (Citizen) ----------
    (["cal-miyota-8205"], "Fiche produit 8205 (caractéristiques, plan, notice, liste de pièces)", "Miyota (Citizen)", "Page de documents",
     None, "en", "https://miyotamovement.com/product/8205/", "miyotamovement.com", "fabricant", None),
    (["cal-miyota-8215"], "Fiche produit 8215 (caractéristiques, plan, notice, liste de pièces)", "Miyota (Citizen)", "Page de documents",
     None, "en", "https://miyotamovement.com/product/8215/", "miyotamovement.com", "fabricant", None),
    (["cal-miyota-8215"], "Liste de pièces 8215", "Miyota (Citizen)", "Liste de pièces",
     None, "en", "https://miyotamovement.com/uploads/product/product_PveYk926HfOtdLJUux.pdf", "miyotamovement.com", "fabricant",
     "Pièces et numéros, sans étapes de démontage."),
    # ---------- Seiko ----------
    seiko_us(["cal-seiko-4r35"], "Parts list / Technical guide 4R35A", "4R35A.pdf",
             note="Démontage et remontage écrits, dont balancier et échappement."),
    seiko_us(["cal-seiko-4r39"], "Parts list / Technical guide 4R38A, 4R39A", "4R38A_4R39A.pdf", "2012",
             "Démontage et remontage écrits."),
    seiko_us(["cal-seiko-4r57"], "Parts list / Technical guide 4R57A", "4R57A.pdf",
             note="Démontage et remontage écrits, avec la notice d'utilisation."),
    (["cal-seiko-7s26", "cal-seiko-7s36"], "Parts catalogue / Technical guide 7S26B, 7S36B", "Seiko", "Guide technique et liste de pièces",
     "2007, versions B", "en",
     "https://juwelier.seiko.nl/Download/techguides/02037S26B.pdf", "Seiko Nederland (espace professionnels)", "fabricant",
     "Démontage et remontage écrits, dont la dépose de l'axe de balancier. Versions B (production depuis octobre 2006)."),
    seiko_us(["cal-seiko-7s26", "cal-seiko-7s36"], "Parts catalogue / Technical guide 7S26A, 7S36A", "7S26A&7S36A.pdf",
             note="Versions A. Démontage (figures 1 à 49) et remontage dans l'ordre inverse."),
    seiko_us(["cal-seiko-7s26", "cal-seiko-7s36"], "Parts list / Technical guide 7S26C, 7S36C", "7S26C_36C.pdf", "2011",
             "Versions C. Démontage, remontage et axe de balancier."),
    (["cal-seiko-6r15"], "Parts list / Technical guide 6R15C, 6R15D", "Seiko", "Guide technique et liste de pièces",
     None, "en", "https://juwelier.seiko.nl/Download/techguides/02036R15C-D.pdf", "Seiko Nederland (espace professionnels)", "fabricant",
     "Étapes écrites : masse oscillante, tige, renvoi, ressort de cliquet, balancier. Versions C et D."),
    seiko_us(["cal-seiko-6r15"], "Parts list / Technical guide 6R15B, 6R15C", "6R15B_C.pdf", "2011",
             "Versions B et C. Remontage en 16 étapes, axe de balancier et réglage du spiral."),
    (["cal-seiko-6r20", "cal-seiko-6r21"], "Parts list / Technical guide 6R20, 6R21", "Seiko", "Guide technique et liste de pièces",
     None, "en", "https://juwelier.seiko.nl/Download/techguides/02036R20A.pdf", "Seiko Nederland (espace professionnels)", "fabricant",
     "Remontage écrit du calendrier et de l'indicateur de réserve, aiguilles, emboîtage."),
    seiko_us(["cal-seiko-6r24"], "Technical guide 6R24A", "6R24A_TECHNICAL_GUIDE.pdf", typ="Guide technique",
             note="Pages 13 à 30 du document : remontage du calendrier, de la réserve de marche et du balancier."),
    seiko_us(["cal-seiko-6r24"], "Parts list 6R24A", "6R24A_PARTS_LIST.pdf", typ="Liste de pièces",
             note="Pages 1 à 12 du document."),
    seiko_us(["cal-seiko-6r31"], "Parts list / Technical guide 6R31A, 6R38A", "6R31A_38A.pdf",
             note="Tige, renvoi, ressort de cliquet, dépose et pose du balancier."),
    (["cal-seiko-6r35"], "Parts list / Technical guide 6R35A", "Seiko Watch Corporation", "Guide technique et liste de pièces",
     None, "en", "https://cousinsuk.com/pdf/skus/9509_6r35.pdf", "Cousins UK (fournisseur)", "fournisseur",
     "Liste de pièces et quelques notes illustrées (renvoi, tige, réglage) ; pas de séquence complète."),
    seiko_us(["cal-seiko-6r54", "cal-seiko-6r55"], "Parts list / Technical guide 6R54A, 6R55A", "6R54A.pdf",
             note="Remontage du ressort, pose des aiguilles, réglage, ressort de cliquet."),
    seiko_us(["cal-seiko-6r51", "cal-seiko-6r54", "cal-seiko-6r55", "cal-seiko-6r5j", "cal-seiko-6r5h"],
             "Parts list / Technical guide série 6R5 (6R51A, 6R54A, 6R55A, 6R5JA, 6R5HA)", "6R5A1_54A_55A_5JA_5HA.pdf",
             note="Réglages et entretien, démontage et remontage du ressort de cliquet."),
    # ---------- Omega ----------
    (["cal-omega-2500"], "Technical Guide 2500 A, B, C, D", "Omega SA (World Service Organization)", "Guide technique et liste de pièces",
     "version H du 29.09.2011", "en",
     "https://www.cousinsuk.com/PDF/categories/4435_Omega%202500A,2500B,2500C,2500D.pdf", "Cousins UK (fournisseur)", "fournisseur",
     "Étapes de montage 1 à 9 numérotées, avec schémas."),
    # ---------- Vues éclatées chez Boley (le PDF n'a pas pu être lu : seule la page a été vérifiée) ----------
    (["cal-seiko-4r36"], "Vue éclatée 4R36 (page du calibre chez Boley)", "Boley (fournisseur)", "Vue éclatée",
     None, None, "https://boley.de/caliber/watchmovements/hattory-seiko/14674.4r36", "boley.de", "fournisseur",
     "La page propose une « Explosionszeichnung » en PDF. Son contenu et son éditeur n'ont pas pu être vérifiés."),
    (["cal-omega-1120"], "Vue éclatée 1120 (page du calibre chez Boley)", "Boley (fournisseur)", "Vue éclatée",
     None, None, "https://www.boley.de/en/caliber/watchmovements/omega/10650", "boley.de", "fournisseur",
     "La page propose un « Exploded diagram » en PDF. Son contenu et son éditeur n'ont pas pu être vérifiés."),
]


def appliquer(data):
    """Ajoute c["documents"] aux calibres. Renvoie la liste des erreurs."""
    erreurs = []
    for c in data["calibres"].values():
        c.pop("documents", None)
    for cals, titre, editeur, typ, edition, langues, url, hebergeur, niveau, note in DOCUMENTS:
        if niveau not in ("fabricant", "fournisseur"):
            erreurs.append(f"Niveau inconnu pour {titre} : {niveau}")
        if not url.startswith("https://"):
            erreurs.append(f"Lien non sécurisé pour {titre}")
        for cid in cals:
            if cid not in data["calibres"]:
                erreurs.append(f"Document « {titre} » : calibre inconnu {cid}")
                continue
            d = {"titre": titre, "editeur": editeur, "type": typ, "url": url, "hebergeur": hebergeur,
                 "niveau": niveau, "verifie_le": VERIFIE}
            if edition: d["edition"] = edition
            if langues: d["langues"] = langues
            if note: d["note"] = note
            data["calibres"][cid].setdefault("documents", []).append(d)
    return erreurs


def main():
    chemin = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else pathlib.Path(__file__).parents[2] / "referentiel.json"
    data = json.loads(chemin.read_text())
    erreurs = appliquer(data)
    if erreurs:
        print("\n".join(erreurs)); sys.exit(1)
    chemin.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")))
    n = sum(1 for c in data["calibres"].values() if c.get("documents"))
    print(f"{chemin} : {len(DOCUMENTS)} documents, {n} calibres documentés")


if __name__ == "__main__":
    main()

"""Documents techniques des calibres (fiches de montage, listes de pièces).

Seuls des liens sont gardés : ces PDF appartiennent à leurs fabricants (Sellita
les marque « confidentiel, reproduction interdite », Miyota « All Rights
Reserved »), donc aucun n'est copié dans l'application.

Règles (choix de Léo, 2026-12-02) :
- uniquement des documents publiés par le fabricant, ou des documents du
  fabricant rediffusés par un fournisseur de fournitures (Cousins UK, Beco
  Technic, Flume) ; pas de guides de passionnés, pas de sites de copies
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
DOCUMENTS = [
    # ---------- ETA / Valjoux (portail ETA réservé aux clients professionnels) ----------
    (["cal-eta-2801-2", "cal-eta-2804-2", "cal-eta-2824-2", "cal-eta-2836-2", "cal-eta-2834-2"],
     "Communication technique 2801-2, 2804-2, 2824-2, 2834-2, 2836-2", "ETA SA", "Communication technique",
     "version 07 du 18.07.2006", None,
     "https://www.cousinsuk.com/pdf/categories/29_eta2801.2-eta2836.2.pdf", COUSINS, "fournisseur",
     "Ordre de montage en schémas, avec huilage et couples de serrage."),
    (["cal-eta-2801-2"], "Communication technique 2801-2", "ETA SA", "Communication technique",
     "version 12 du 27.05.2013", "fr, de, en",
     "https://beco-technic.com/media/96/0e/80/1619813555/eta_2801-2_de_en_fr.pdf", "Beco Technic (fournisseur)", "fournisseur", None),
    (["cal-eta-2893-2"], "Communication technique 2893-2", "ETA SA", "Communication technique",
     "version 05 du 17.11.2010", None,
     "https://cousinsuk.com/PDF/categories/3726_eta%202893.2%20technical%20sheets.pdf", COUSINS, "fournisseur",
     "Montage en schémas, et étapes écrites pour le correcteur de date."),
    (["cal-eta-2895-2"], "Communication technique 2895-2", "ETA SA", "Communication technique",
     "version 05 du 13.07.2009", "fr, de, en",
     "https://www.beco-technic.com/media/bb/ec/0b/1619813797/eta_2895-2_MI_fr_de_en.pdf", "Beco Technic (fournisseur)", "fournisseur", None),
    (["cal-eta-2000-1"], "Communication technique 2000-1", "ETA SA", "Communication technique",
     "version 15 du 11.05.2022", None,
     "https://www.cousinsuk.com/pdf/products/9650_13004.pdf", COUSINS, "fournisseur",
     "Montage en schémas, et texte pour sortir et remettre la tige."),
    (["cal-eta-6498-2"], "Communication technique 6498-2", "ETA SA", "Communication technique",
     "version 05 du 18.04.2011", None,
     "https://www.flume.de/media/55/55/29/1637201712/pimFile_0000003238.pdf", "Flume (fournisseur)", "fournisseur", None),
    (["cal-valjoux-7750"], "Communication technique 7750", "ETA SA", "Communication technique et liste de pièces",
     "version 17 du 24.08.2022", None,
     "https://www.cousinsuk.com/pdf/categories/9731_eta7750_2022.pdf", COUSINS, "fournisseur",
     "Montage en schémas, et texte pour l'emboîtage et la pose des aiguilles."),
    # ---------- Sellita (publié sur son site) ----------
    (["cal-sellita-sw200"], "Documentation technique SW200-1", "Sellita Watch Co", "Documentation technique et liste de pièces",
     "version 07 du 02.09.2024", "fr, de, en",
     "https://www.sellita.ch/scripts/calibres/images/DocTec_SW200-1_7.pdf", "sellita.ch", "fabricant",
     "Version -1 du SW200. Montage en schémas avec couples de serrage, et texte pour sortir la tige."),
    (["cal-sellita-sw300"], "Documentation technique SW300-1", "Sellita Watch Co", "Documentation technique et liste de pièces",
     "version 08 du 20.11.2024", "fr, de, en",
     "https://www.sellita.ch/scripts/calibres/images/DocTec_SW300-1.pdf", "sellita.ch", "fabricant", "Version -1 du SW300."),
    (["cal-sellita-sw500"], "Documentation technique SW500", "Sellita Watch Co", "Documentation technique et liste de pièces",
     "version 10 du 29.03.2023", "fr, de, en",
     "https://www.sellita.ch/scripts/calibres/images/DocTec_SW500.pdf", "sellita.ch", "fabricant", None),
    (["cal-sellita-sw510"], "Documentation technique SW510 M", "Sellita Watch Co", "Documentation technique et liste de pièces",
     "version 03 du 22.09.2026", "fr, de, en",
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
    (["cal-seiko-7s26", "cal-seiko-7s36"], "Parts catalogue / Technical guide 7S26B, 7S36B", "Seiko", "Guide technique et liste de pièces",
     "2007, versions B", "en",
     "https://juwelier.seiko.nl/Download/techguides/02037S26B.pdf", "Seiko Nederland (espace professionnels)", "fabricant",
     "Démontage et remontage écrits, dont la dépose de l'axe de balancier. Versions B (production depuis octobre 2006)."),
    (["cal-seiko-6r15"], "Parts list / Technical guide 6R15C, 6R15D", "Seiko", "Guide technique et liste de pièces",
     None, "en", "https://juwelier.seiko.nl/Download/techguides/02036R15C-D.pdf", "Seiko Nederland (espace professionnels)", "fabricant",
     "Étapes écrites : masse oscillante, tige, renvoi, ressort de cliquet, balancier. Versions C et D."),
    (["cal-seiko-6r20", "cal-seiko-6r21"], "Parts list / Technical guide 6R20, 6R21", "Seiko", "Guide technique et liste de pièces",
     None, "en", "https://juwelier.seiko.nl/Download/techguides/02036R20A.pdf", "Seiko Nederland (espace professionnels)", "fabricant",
     "Remontage écrit du calendrier et de l'indicateur de réserve, aiguilles, emboîtage."),
    (["cal-seiko-6r35"], "Parts list / Technical guide 6R35A", "Seiko Watch Corporation", "Guide technique et liste de pièces",
     None, "en", "https://cousinsuk.com/pdf/skus/9509_6r35.pdf", COUSINS, "fournisseur",
     "Liste de pièces et quelques notes illustrées (renvoi, tige, réglage) ; pas de séquence complète."),
    # ---------- Omega ----------
    (["cal-omega-2500"], "Technical Guide 2500 A, B, C, D", "Omega SA (World Service Organization)", "Guide technique et liste de pièces",
     "version H du 29.09.2011", "en",
     "https://www.cousinsuk.com/PDF/categories/4435_Omega%202500A,2500B,2500C,2500D.pdf", COUSINS, "fournisseur",
     "Étapes de montage 1 à 9 numérotées, avec schémas."),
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

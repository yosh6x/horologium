"""Produit recherches.json (page « Modèles recherchés »). Données relevées à la main le 2026-12-04 ;
chaque prix porte sa source, sa date, sa devise et son type. Aucun calcul, aucune conversion."""
import json, pathlib
C = "2026-12-04"
WP_TOP = "https://www.watchpatrol.net/discover/top-watches/"
WP_ABOUT = "https://www.watchpatrol.net/about/"
sources = {
  "wp-top": {"titre": "WatchPatrol : « Top 25 Watches Right Now »", "url": WP_TOP, "consulte_le": C,
             "methode": "Classement par nombre d'annonces sur les forums et places de marché indexés (vue « All Time », réglage par défaut). Prix : premier chiffre = médiane des prix demandés, puis fourchette affichée sans libellé.",
             "x": "These are the 25 most listed watches across watch forums and marketplaces right now, ranked by real listing volume."},
  "wp-about": {"titre": "WatchPatrol : page « About »", "url": WP_ABOUT, "consulte_le": C,
               "methode": "Annonces de 18 forums et places de marché (Reddit, WatchUSeek, eBay, Forum à Montres, Omega Forums…). Les prix sont des prix demandés, jamais des ventes.",
               "x": "Each price is the median ask from one reference's own listings"},
  "c24-us": {"titre": "Hypebeast (partenariat Chrono24) : « Here Are the Best-Selling Watches in the US According to Chrono24 »", "url": "https://hypebeast.com/2026/02/chrono24-best-selling-watches-us-2025-info", "consulte_le": C,
             "methode": "Montres achetées aux États-Unis sur Chrono24 en 2025, d'après les données de la place de marché. L'article ne donne aucun prix ni chiffre de vente.",
             "x": "the latest list considers Chrono24's global marketplace data to provide a snapshot of the models that were purchased in the US."},
  "c24-hype": {"titre": "Hypebeast (partenariat Chrono24) : « Chrono24's Most Hyped Watches of the Year » (2025)", "url": "https://hypebeast.com/2025/12/chrono24-best-selling-watches-2025-round-up-info", "consulte_le": C,
               "methode": "Hausse de la « demande » sur Chrono24 en 2025 par rapport à 2024. L'article ne dit pas comment la demande est mesurée et ne donne aucun prix.",
               "x": "real-time findings from Chrono24's global marketplace"},
  "watchology": {"titre": "The Watchology : « Seiko SKX007 price history »", "url": "https://thewatchology.com/articles/seiko/seiko-skx007-price-history/", "consulte_le": C,
                 "methode": "Article éditorial mis à jour le 19 nov. 2026. Fourchettes en dollars, sans méthode de calcul ni nombre de ventes."},
  "enc-lip": {"titre": "Interencheres : Astrid Guillon, vente « Le Temps est Comté : 220 Lip & horlogerie classique », lot 77", "url": "https://www.interencheres.com/en-US/art-decoration/le-temps-est-comte-220-lip-et-horlogerie-classique-dont-cartier-681078/lot-87348833.html", "consulte_le": C,
              "methode": "Estimation de la maison de ventes avant la vente du 19 juin 2026. Le résultat n'est pas affiché sur la page."},
  "enc-yema": {"titre": "Interencheres : Jezequel – Rennes Enchères Bretagne, vente « Bijoux & Montres – Mode & Stylos », lot 334", "url": "https://www.interencheres.com/en-US/art-decoration/bijoux-et-montres-mode-et-stylos-681662/lot-87271596.html", "consulte_le": C,
               "methode": "Estimation de la maison de ventes avant la vente du 15 juin 2026. Le résultat n'est pas affiché sur la page."},
}
def wp(url, med, lo=None, hi=None, n=None, le=None, label=None, note=None):
    p = {"type": "demande", "devise": "USD", "mediane": med, "source": "wp-about", "url": url, "le": le or C, "date_type": "prix au" if le else "consulté le"}
    if lo is not None: p["bas"], p["haut"] = lo, hi
    if n is not None: p["annonces"] = n
    if label: p["fourchette"] = label
    if note: p["note"] = note
    return p
top = [  # rang, nom, taille, médiane, bas, haut, annonces
 ("Omega Seamaster Diver 300M (4e génération)", "42 mm", 4756, 4345, 5475, 1446),
 ("Tudor Black Bay 58", "39 mm", 3100, 2824, 3350, 1190),
 ("Rolex Datejust 126334", "41 mm", 15525, 14476, 16875, 778),
 ("Rolex Explorer II 16570", "40 mm", 8373, 7750, 9317, 711),
 ("Cartier Santos de Cartier", "", 7150, 6700, 7657, 646),
 ("Omega Seamaster Aqua Terra 150M", "41 mm", 4815, 4250, 5684, 627),
 ("Tudor Black Bay 41 METAS", "41 mm", 3899, 3649, 4195, 587),
 ("Tudor Black Bay GMT", "41 mm", 3300, 3008, 3785, 585),
 ("Tudor Black Bay 54", "37 mm", 3500, 3350, 3799, 529),
 ("Omega Speedmaster Sapphire Sandwich", "42 mm", 6468, 6050, 6824, 517),
 ("Seiko 5 Sports GMT", "42,5 mm", 319, 280, 357, 508),
 ("Tudor Pelagos 39", "39 mm", 3999, 3773, 4400, 507),
 ("Tissot PRX Powermatic 80", "40 mm", 475, 425, 524, 485),
 ("Seiko Lord Matic", "36 mm", 330, 285, 400, 472),
 ("Rolex GMT-Master II « Batman »", "40 mm", 18395, 17400, 19100, 469),
 ("Rolex Datejust 126300", "41 mm", 11200, 10000, 11983, 467),
 ("Oris Big Crown Pointer Date", "40 mm", 1085, 900, 1350, 459),
 ("Tudor Pelagos FXD", "42 mm", 3258, 3106, 3599, 442),
 ("Seiko 5 Sports", "", 220, 180, 265, 428),
 ("Tudor Black Bay 58 GMT", "39 mm", 4256, 3998, 4599, 424),
 ("Seiko Prospex Diver 1965", "40,5 mm", 793, 706, 895, 420),
 ("Rolex Submariner 126610LN", "", 14473, 13577, 15000, 406),
 ("Omega Seamaster", "41 mm", 981, 700, 1800, 405),
 ("Omega Seamaster Diver 300M", "42 mm", 3895, 3008, 4500, 394),
 ("Rolex Datejust 16233", "36 mm", 6950, 6200, 7500, 388),
]
classement_wp = [{"rang": i + 1, "nom": n, "taille": t, "prix": [dict(wp(WP_TOP, m, lo, hi, a, label="fourchette affichée sans libellé"), source="wp-top")]} for i, (n, t, m, lo, hi, a) in enumerate(top)]
batman = wp("https://www.watchpatrol.net/discover/brands/rolex/gmt-master-ii/", 18300, 17400, 19099, 470, le="2026-12-04", label="fourchette de la référence")
c24_us = [
 ("Rolex GMT-Master II", "126710BLNR « Batman »", [batman]),
 ("Omega Speedmaster Professional Moonwatch", "310.30.42.50.01.002", []),
 ("Vacheron Constantin Overseas", "4500V/110A-B128", []),
 ("Grand Seiko Heritage « Snowflake »", "SBGA211", []),
 ("Tudor Pelagos", "25407N", []),
 ("IWC Ingenieur Automatic 40", "IW328908", []),
 ("Cartier Santos de Cartier", "WSSA0029", []),
 ("Girard-Perregaux Laureato", "81010-11-431-11A", []),
 ("Zenith Chronomaster Sport", "03.3100.3600/69.M3100", []),
 ("Seiko Prospex Alpinist", "SBDC091", []),
]
c24_hype = [
 ("Tissot PRX, cadran vert", "T137.410.11.091.00", "+210 % de demande par rapport à 2024"),
 ("Cartier Tank Solo", "WSTA0028", "+151,2 % de demande en 2025"),
 ("Rolex Daytona, cadran noir", "126500LN", "+81,9 % de demande"),
 ("Omega Seamaster Diver 300M", "210.30.42.20.03.002", "+81,3 % de demande"),
 ("Grand Seiko Heritage", "SBGA413", "+59,4 % de demande"),
]
_ch = json.loads((pathlib.Path(__file__).parent / "chercher.json").read_text())
_ph = {m["rang"]: m.get("photo") for m in _ch["priorites"]}
PH = {"snk": dict(_ph[4], legende="Exemple de Seiko 5 : la SNK381 (titre du fichier : « Seiko SNK381 with 7S26-01V0 »)."), "skx": _ph[5], "amph": _ph[6]}
anciens = [
 {"nom": "Seiko SKX007 (7S26-0020)", "ref": "mod-seiko-skx007", "cal": "cal-seiko-7s26", "photo": PH["skx"], "prix": [
   wp("https://www.watchpatrol.net/discover/brands/seiko/", 295, 250, 350, 319, label="fourchette affichée sans libellé"),
   {"type": "editorial", "devise": "USD", "bas": 250, "haut": 400, "source": "watchology", "url": sources["watchology"]["url"], "le": "2026-11-19", "date_type": "article mis à jour le", "etat": "exemplaire propre, série K (export), fin 2026"},
   {"type": "editorial", "devise": "USD", "bas": 600, "haut": 1000, "plus": True, "source": "watchology", "url": sources["watchology"]["url"], "le": "2026-11-19", "date_type": "article mis à jour le", "etat": "série J (marché japonais), bel exemplaire ; le tableau du même article dit « 1 000 $ et plus » pour les plus beaux", "note": "Le texte et le tableau de l'article ne concordent pas tout à fait."}]},
 {"nom": "Seiko 5 (toutes références)", "ref": "mod-seiko-5", "photo": PH["snk"], "prix": [wp("https://www.watchpatrol.net/discover/brands/seiko/", 150, 120, 195, 365, label="fourchette affichée sans libellé")]},
 {"nom": "Seiko Lord Matic", "prix": [wp("https://www.watchpatrol.net/discover/brands/seiko/", 330, 285, 400, 475, label="fourchette affichée sans libellé")]},
 {"nom": "Seiko 6139 (chronographe automatique, 1969 et après)", "ref": "mod-seiko-5-sports-speed-timer", "cal": "cal-seiko-6139", "prix": [
   wp("https://www.watchpatrol.net/discover/brands/seiko/6139/", 685, 590, 786, 22, label="bas / haut affichés"),
   {"type": "demande", "devise": "USD", "mediane": None, "valeur": 1195, "source": "wp-about", "url": "https://www.watchpatrol.net/fr/annonce/3597714/", "le": C, "date_type": "consulté le", "etat": "6139-6002 « Pepsi » de 1971, révisé en juillet 2026 (annonce d'un marchand)"}]},
 {"nom": "Vostok Amphibia", "ref": "mod-vostok-amphibia", "photo": PH["amph"], "prix": [wp("https://www.watchpatrol.net/de/entdecken/marken/vostok/amphibia/", 101, 90, 135, 102, label="bas / haut affichés", note="La même page liste aussi des annonces à 173 et 175 $, au-dessus du « haut » affiché.")]},
 {"nom": "Yema Sous Marine", "prix": [wp("https://www.watchpatrol.net/discover/brands/yema/sous-marine/", 438, 215, 498, 17, label="bas / haut affichés", note="Peu d'annonces (17) : chiffre fragile.")]},
 {"nom": "Yema Superman (vers 1968-1970, calibre FE 3611)", "prix": [
   {"type": "estimation", "devise": "EUR", "bas": 350, "haut": 550, "source": "enc-yema", "url": sources["enc-yema"]["url"], "le": "2026-06-15", "date_type": "vente du", "etat": "en état de marche lors de l'expertise, micro-rayures, insert de lunette patiné", "note": "Estimation avant vente, résultat non affiché. Frais non précisés."}]},
 {"nom": "Lip Nautic-Ski Electronic (réf. 42982, vers 1972-1976)", "prix": [
   {"type": "estimation", "devise": "EUR", "bas": 220, "haut": 280, "source": "enc-lip", "url": sources["enc-lip"]["url"], "le": "2026-06-19", "date_type": "vente du", "etat": "usures au cadran et au boîtier, à réviser, fonctionnement non garanti", "note": "Mouvement électromécanique R184, pas mécanique. Estimation avant vente, résultat non affiché. Frais non précisés."}]},
 {"nom": "Omega Seamaster 300 réf. 165.024 (années 1960)", "prix": [wp("https://www.watchpatrol.net/discover/brands/omega/seamaster-300/", 6944, 6066, 7331, 40, label="fourchette de la référence")]},
]
out = {"maj": C, "sources": sources,
       "avertissement": "Aucun prix réellement payé n'a pu être relevé : les résultats d'enchères consultés ne sont pas affichés (réservés aux abonnés ou absents), et eBay, Chrono24 et WatchCharts n'ont pas pu être lus. Les chiffres ci-dessous sont des prix demandés par des vendeurs, des estimations de maisons de ventes ou des fourchettes d'articles : aucun n'est une garantie de revente. Frais, commissions et taxes ne sont pas inclus sauf mention. Les dollars ne sont pas convertis.",
       "classement_wp": classement_wp,
       "c24_us": [{"rang": i + 1, "nom": n, "ref": r, "prix": p} for i, (n, r, p) in enumerate(c24_us)],
       "c24_hype": [{"rang": i + 1, "nom": n, "ref": r, "demande": d} for i, (n, r, d) in enumerate(c24_hype)],
       "anciens": anciens}
p = pathlib.Path(__file__).parent / "recherches.json"
p.write_text(json.dumps(out, ensure_ascii=False, indent=1))
print("écrit", p, len(classement_wp), len(anciens))

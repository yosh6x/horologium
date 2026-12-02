"""Enrichissement par Wikidata (domaine public, CC0).

Les identifiants des marques et des familles de montres ne sont pas saisis :
ils viennent des propriétés « wikibase_item » des articles de Wikipédia
(requête PAGEPROPS, enregistrée dans le cache), puis les faits sont lus par
des requêtes SPARQL dont les réponses brutes sont aussi gardées dans le cache.
"""

# Marque de la base -> article de Wikipédia (en) qui donne son élément Wikidata.
ARTICLES_MARQUES = {
    "rolex": "Rolex", "omega": "Omega SA", "seiko": "Seiko", "grand-seiko": "Grand Seiko",
    "eta": "ETA SA", "valjoux": "Valjoux", "sellita": "Sellita", "vostok": "Vostok (watches)",
    "raketa": "Raketa", "poljot": "Poljot", "lemania": "Lemania", "zenith": "Zenith (watchmaker)",
    "heuer": "TAG Heuer", "audemars-piguet": "Audemars Piguet", "hamilton": "Hamilton Watch Company",
    "iwc": "IWC Schaffhausen", "blancpain": "Blancpain", "miyota": "Miyota (watch movement manufacturer)",
}
# Famille de la base -> article de Wikipédia (en) qui donne son élément Wikidata.
ARTICLES_MODELES = {
    "mod-rolex-submariner": "Rolex Submariner", "mod-rolex-sea-dweller": "Rolex Sea-Dweller",
    "mod-rolex-datejust": "Rolex Datejust", "mod-rolex-milgauss": "Rolex Milgauss",
    "mod-rolex-gmt-master-ii": "Rolex GMT-Master II", "mod-rolex-daytona": "Rolex Cosmograph Daytona",
    "mod-omega-speedmaster": "Omega Speedmaster", "mod-heuer-monaco": "TAG Heuer Monaco",
    "mod-vostok-amphibia": "Amfibia",
}
PAGEPROPS = sorted(set(ARTICLES_MARQUES.values()) | set(ARTICLES_MODELES.values()))

# Éléments Wikidata dont la nature n'est pas un modèle de montre commercialisé
# (objets de musée, marque secondaire) : écartés de la liste des modèles.
ECARTES = {
    "Q106210338": "objet de collection de musée, pas un modèle",
    "Q106210287": "objet de collection de musée, pas un modèle",
    "Q106210302": "objet de collection de musée, pas un modèle",
    "Q106210304": "objet de collection de musée, pas un modèle",
    "Q7259615": "Pulsar est une marque, pas un modèle",
}

# Éléments « mouvement » de Wikidata rattachés à un calibre déjà présent (le libellé est contrôlé à la construction).
CALIBRES_EXISTANTS = {
    "Q3059197": ("cal-valjoux-7750", "7750", None),
    "Q109315562": ("cal-eta-2824-2", "2824", "L'élément Wikidata s'intitule « ETA 2824 », sans le suffixe -2."),
}
REQ_MARQUES = """SELECT ?b ?bLabel ?pays ?paysLabel ?debut ?fin ?siege ?siegeLabel ?site ?parent ?parentLabel WHERE {
 VALUES ?b { {QIDS} } OPTIONAL{?b wdt:P17 ?pays} OPTIONAL{?b wdt:P571 ?debut} OPTIONAL{?b wdt:P576 ?fin}
 OPTIONAL{?b wdt:P159 ?siege} OPTIONAL{?b wdt:P856 ?site} OPTIONAL{?b wdt:P749 ?parent}
 SERVICE wikibase:label { bd:serviceParam wikibase:language "fr,en". } }"""
REQ_MODELES = """SELECT DISTINCT ?i ?iLabel ?b ?debut ?cls WHERE {
 VALUES ?b { {QIDS} } { ?i wdt:P176 ?b } UNION { ?i wdt:P1716 ?b } UNION { ?i wdt:P127 ?b }
 { ?i wdt:P31 ?cls } UNION { ?i wdt:P279 ?cls } ?cls wdt:P279* wd:Q178794 .
 OPTIONAL{?i wdt:P571 ?debut}
 SERVICE wikibase:label { bd:serviceParam wikibase:language "fr,en". } }"""
REQ_CALIBRES = """SELECT ?i ?iLabel ?b ?url WHERE {
 VALUES ?b { {QIDS} } ?i wdt:P176 ?b . ?i wdt:P31/wdt:P279* wd:Q1149963 .
 OPTIONAL{?i wdt:P973 ?url}
 SERVICE wikibase:label { bd:serviceParam wikibase:language "fr,en". } }"""

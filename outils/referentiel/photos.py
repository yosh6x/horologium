"""Photos des modèles et des calibres, choisies sur Wikimedia Commons.

Les images ne sont pas copiées dans le dépôt : l'application affiche une
vignette hébergée par Wikimedia (thumb.wikimedia.org ou upload.wikimedia.org), que le service worker
garde en cache après le premier affichage. Chaque photo garde son auteur, sa
licence et le lien vers sa page Commons, affichés sous l'image.

Origine des photos :
- modèles : image principale de l'article Wikipédia du modèle (« pageimage »),
  ou image (P18) de l'élément Wikidata du modèle ;
- calibres : fichiers de Commons dont le titre contient le fabricant et la
  désignation du calibre, et un mot qui désigne un mouvement (movement,
  calibre, caliber, Kaliber, Werk, mouvement). Le titre du fichier est la
  seule garantie : la confiance reste « probable ».

Seules les licences libres sont gardées (domaine public, CC0, CC BY, CC BY-SA).

Usage :
    python3 outils/referentiel/photos.py CACHE      # interroge Wikimedia (lent), écrit photos.json
construire.py lit photos.json à chaque construction (appliquer()).
"""
import hashlib, json, re, sys, time, pathlib, urllib.parse, urllib.request

ICI = pathlib.Path(__file__).parent
FICHIER = ICI / "photos.json"
UA = "Horologium-referentiel/1.0 (application libre d'atelier horloger)"
LARGEUR = 480
LICENCES_LIBRES = re.compile(r"^(public domain|pd|cc0|cc[ -]by([ -]sa)?[ -]?[0-9.]*( [a-z]{2,})?)$", re.I)
MOTS_MOUVEMENT = re.compile(r"\bcal\.|movement|calibre|caliber|calibro|kaliber|werk|mouvement|movimento", re.I)
# Noms de gamme repris dans le nom d'autres modèles (« Oyster Perpetual Datejust ») : la photo va au modèle précis.
GENERIQUES = {"oyster perpetual"}
EXCLUS = re.compile(r"homage|hommage|replica|fake|counterfeit|\bstyle\b|three watches", re.I)
MOTS_MONTRE = ["watch", "wristwatch", "montre", "orologio", "armbanduhr", "uhr", "chronograph"]
MOTS_RECHERCHE = ["movement", "calibre", "caliber", "calibro", "kaliber", "uhrwerk", "mouvement", "movimento"]


CACHE = None  # dossier où garder les réponses brutes (une relance ne refait que les requêtes nouvelles)


def api(hote, params, essais=8):
    params = dict(params, format="json", formatversion="2")
    url = f"https://{hote}/w/api.php?" + urllib.parse.urlencode(params)
    f = CACHE / (hashlib.sha256(url.encode()).hexdigest()[:24] + ".json") if CACHE else None
    if f and f.exists():
        return json.loads(f.read_text())
    for essai in range(essais):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            d = json.loads(urllib.request.urlopen(req, timeout=60).read())
            if f:
                f.write_text(json.dumps(d))
            time.sleep(20)  # Wikimedia limite fortement le débit
            return d
        except Exception as e:
            print(f"  attente ({e})", flush=True)
            time.sleep(60 * (essai + 1))
    if essais < 8:
        print("  abandon : " + url, flush=True)
        return None
    raise SystemExit("Échec : " + url)


def texte(v):
    return re.sub(r"<[^>]+>", "", v or "").replace("&#039;", "'").replace("&amp;", "&").strip()


def info_fichiers(titres):
    """Métadonnées (auteur, licence, vignette) de fichiers de Commons, par paquets de 40."""
    res = {}
    fc = CACHE / "infos_fichiers.json"  # résultat par fichier, pour ne redemander que les nouveaux
    connus = json.loads(fc.read_text()) if fc.exists() else {}
    titres = sorted(set(titres) - set(connus))
    for k in range(0, len(titres), 40):
        # en.wikipedia sert les métadonnées des fichiers de Commons (dépôt partagé), avec un débit moins contraint
        d = api("en.wikipedia.org", {"action": "query", "prop": "imageinfo", "titles": "|".join(titres[k:k + 40]),
                                           "iiprop": "url|extmetadata|mime", "iiurlwidth": str(LARGEUR)})
        for p in d["query"]["pages"]:
            if "imageinfo" not in p:
                continue
            ii = p["imageinfo"][0]; md = ii.get("extmetadata", {})
            lic = texte(md.get("LicenseShortName", {}).get("value"))
            if not LICENCES_LIBRES.match(lic) or md.get("NonFree", {}).get("value") == "true":
                continue
            if not ii.get("mime", "").startswith("image/"):
                continue
            if "commons.wikimedia.org" not in (ii.get("descriptionurl") or ""):
                continue  # fichier local à Wikipédia (souvent non libre) : écarté
            res[p["title"]] = {
                "fichier": p["title"],
                "vignette": (ii.get("thumburl") or "").split("?")[0],  # sans les paramètres de suivi
                "page": ii.get("descriptionurl"),
                "auteur": texte(md.get("Artist", {}).get("value"))[:160] or "Auteur non indiqué",
                "licence": lic,
                "licence_url": md.get("LicenseUrl", {}).get("value"),
                "description": texte(md.get("ImageDescription", {}).get("value"))[:240],
            }
        for t in titres[k:k + 40]:
            connus[t] = res.get(t)
        for p in d["query"].get("normalized", []):
            connus[p["from"]] = res.get(p["to"])
        fc.write_text(json.dumps(connus, ensure_ascii=False))
    return {t: v for t, v in connus.items() if v}


def images_legendees(wiki):
    """(fichier, légende) des images d'un article : [[File:x|thumb|légende]] et image=/caption= des infobox."""
    res = []
    for m in re.finditer(r"\[\[(?:File|Image):([^|\]]+)((?:\|(?:[^\[\]]|\[\[[^\]]*\]\])*)*)\]\]", wiki):
        parts = m.group(2).split("|")
        leg = re.sub(r"\[\[(?:[^|\]]*\|)?([^\]]*)\]\]", r"\1", parts[-1]).strip() if len(parts) > 1 else ""
        res.append(("File:" + m.group(1).strip().replace("_", " "), leg.replace("'''", "").replace("''", "")))
    im = re.search(r"\|\s*image\s*=\s*(?:File:)?([^|\n}]+\.(?:jpe?g|png|gif|tiff?))", wiki, re.I)
    cap = re.search(r"\|\s*caption\s*=\s*([^|\n}]+)", wiki)
    if im and cap:
        res.append(("File:" + im.group(1).strip().replace("_", " "), cap.group(1).strip()))
    return res


def chercher(cache, data):
    global CACHE
    CACHE = pathlib.Path(cache) / "photos_api"
    CACHE.mkdir(parents=True, exist_ok=True)
    # 1) Modèles : image principale des articles Wikipédia cités comme source du modèle.
    articles = {}
    for mid, m in data["modeles"].items():
        if m.get("parent"):
            continue  # une photo de famille ne montre pas forcément cette référence
        for s in m["sources"]:
            src = data["sources"].get(s, {})
            if s.startswith("wp-") and "List of" not in src.get("titre", ""):
                titre = src["titre"].split(" : ", 1)[1]
                if titre.replace(" ", "").lower().find(m["nom"].split()[0].replace(" ", "").lower()) >= 0:
                    articles.setdefault(titre, []).append(mid)
    pageimages = {}
    titres = sorted(articles)
    for k in range(0, len(titres), 40):
        d = api("en.wikipedia.org", {"action": "query", "prop": "pageimages", "piprop": "name", "titles": "|".join(titres[k:k + 40])})
        for p in d["query"]["pages"]:
            if p.get("pageimage"):
                pageimages[p["title"]] = "File:" + p["pageimage"].replace("_", " ")
    # 2) Modèles et calibres : image (P18) des éléments Wikidata.
    p18 = {}
    qids = {x["wikidata"]: k for col in ("modeles", "calibres") for k, x in data[col].items() if x.get("wikidata")}
    lq = sorted(qids)
    for k in range(0, len(lq), 50):
        d = api("www.wikidata.org", {"action": "wbgetentities", "ids": "|".join(lq[k:k + 50]), "props": "claims"})
        for q, e in d.get("entities", {}).items():
            for c in e.get("claims", {}).get("P18", [])[:1]:
                p18[qids[q]] = "File:" + c["mainsnak"]["datavalue"]["value"]
    # 3) Calibres : fichiers de Commons dont le titre nomme la marque et un mot « mouvement »,
    #    une recherche par marque (le débit de Wikimedia ne permet pas une recherche par calibre),
    #    puis rapprochement local avec la désignation de chaque calibre.
    def en_cache(srsearch):
        params = dict({"action": "query", "list": "search", "srnamespace": "6", "srlimit": "500", "sroffset": "0",
                       "srsearch": srsearch}, format="json", formatversion="2")
        url = "https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode(params)
        return (CACHE / (hashlib.sha256(url.encode()).hexdigest()[:24] + ".json")).exists()

    def recherche(srsearch, maxi):
        titres, offset = [], 0
        while offset is not None and offset < maxi:
            d = api("commons.wikimedia.org", {"action": "query", "list": "search", "srnamespace": "6", "srlimit": "500",
                                               "sroffset": str(offset), "srsearch": srsearch}, essais=6)
            if d is None:  # Commons refuse : une relance reprendra (les réponses obtenues restent en cache)
                return titres, False
            titres += [r["title"] for r in d.get("query", {}).get("search", [])]
            offset = d.get("continue", {}).get("sroffset")
        return titres, True

    fichiers_marque, tous_marque, manquees = {}, {}, []
    marques = sorted({c["fabricant"] for c in data["calibres"].values()} | {m["marque"] for m in data["modeles"].values()})
    for mq in marques:
        marque = data["marques"][mq]["nom"].split(" /")[0]
        mvt, ok1 = recherche(f'intitle:"{marque}" ' + " OR ".join(MOTS_RECHERCHE), 1000)
        if not any(m["marque"] == mq for m in data["modeles"].values()):
            tous, ok2 = [], True  # fabricant de mouvements seulement : pas de recherche de modèles
        elif en_cache(f'intitle:"{marque}"'):
            tous, ok2 = recherche(f'intitle:"{marque}"', 2000)  # réponses déjà obtenues
        else:
            tous, ok2 = recherche(f'intitle:"{marque}" ' + " OR ".join(MOTS_MONTRE), 1000)
        if not (ok1 and ok2):
            manquees.append(marque)
        premier = marque.split()[0].lower()
        tous = [t for t in dict.fromkeys(mvt + tous) if premier in t.lower()]
        tous_marque[mq] = tous
        fichiers_marque[mq] = [t for t in tous if MOTS_MOUVEMENT.search(t)]
        print("marque", marque, len(tous), "fichiers dont", len(fichiers_marque[mq]), "mouvements", flush=True)
    if manquees:
        print("Recherche incomplète (Commons a refusé) :", ", ".join(manquees), flush=True)
    candidats = {}
    for cid, c in sorted(data["calibres"].items()):
        nom = c["nom"].split(" (")[0]
        clef = re.sub(r"[\s.\-]", "", nom).lower()
        # la désignation doit être un « mot » entier du titre (3135 ne doit pas trouver 31350)
        motif = re.compile(r"(?<![0-9a-z])" + re.escape(clef) + r"(?![0-9a-z])")
        if len(clef) < 3:  # « 6 », « 60 » : seulement juste après « calibre » ou « caliber »
            motif = re.compile(r"(?:calibre|caliber|calibro|kaliber) " + re.escape(clef) + r"(?![0-9a-z])")
        variantes = lambda t: (re.sub(r"[._\-]", "", t.lower()), re.sub(r"[._\-]", " ", t.lower()))
        ok = [t for t in fichiers_marque.get(c["fabricant"], []) if any(motif.search(v) for v in variantes(t))]
        if ok:
            candidats[cid] = ok[:3]
            print("photo", cid, ok[:3], flush=True)
    # 3 bis) Modèles : fichiers de Commons dont le titre nomme la marque et le modèle
    #        (et, pour une référence, son numéro).
    plat = lambda t: re.sub(r"[\s._\-'’]+", " ", t.lower()).strip()
    mod_titres = {}
    for mid, m in sorted(data["modeles"].items()):
        if "(" in m["nom"]:
            continue  # « Royal Oak (premiers modèles) », « Astron (1969) » : une photo de la gamme ne suffit pas
        parent = data["modeles"].get(m.get("parent") or "", None)
        if parent:
            ref = m["nom"].split()[-1]
            if "réf." not in m["nom"] and len(re.sub(r"\D", "", ref)) < 4:
                continue  # « Seamaster Professional 300 » : le dernier mot n'est pas une référence
            nom_fam, ref = parent["nom"], plat(ref)
        else:
            nom_fam, ref = m["nom"], None
        fam = plat(re.sub(r"\s*\(.*\)", "", nom_fam))
        if len(fam.replace(" ", "")) < 3 and not ref:
            fam = plat(data["marques"][m["marque"]]["nom"].split(" /")[0]) + " " + fam
        mf = re.compile(r"(?<![0-9a-z])" + re.escape(fam).replace("\\ ", " ?") + r"(?![0-9a-z])")
        mr = re.compile(r"(?<![0-9a-z])" + re.escape(ref) + r"(?![0-9a-z])") if ref else None
        autres = {plat(re.sub(r"\s*réf\..*$", "", x["nom"])) for k2, x in data["modeles"].items() if x["marque"] == m["marque"]
                  and k2 != mid and "(" not in x["nom"] and len(x["nom"]) > 3}
        autres |= {w for a in autres for w in a.split() if len(w) >= 6 and w.isalpha()}  # « deepsea », « dweller »
        autres = [a for a in autres if a not in fam]
        ok = [t for t in tous_marque.get(m["marque"], [])
              if mf.search(plat(t)) and (not mr or mr.search(plat(t))) and not MOTS_MOUVEMENT.search(t)
              and not EXCLUS.search(t) and (mr or fam not in GENERIQUES or not any(a in plat(t) for a in autres))]
        if ok:
            mod_titres[mid] = ok[:3]
            print("photo", mid, ok[:3], flush=True)
    # 4) Calibres : images des articles Wikipédia déjà lus, quand leur légende nomme un calibre
    #    cité par ce même article (ex. « Omega calibre 1611 Chrono-Quartz movement »).
    from construire import PAGES, fichier, slug
    legendes = {}
    for cle, titre in PAGES.items():
        w = pathlib.Path(cache) / (fichier(titre) + ".wiki")
        if not w.exists():
            continue
        sid = "wp-" + slug(titre)
        for f, leg in images_legendees(w.read_text()):
            for cid, c in data["calibres"].items():
                if sid not in c["sources"]:
                    continue
                clef = re.sub(r"[\s.\-]", "", c["nom"].split(" (")[0]).lower()
                motif = re.compile(r"(?:calibre|caliber|cal\.?|movement) ?" + re.escape(clef) + r"(?![0-9a-z])"
                                   + "|" + r"(?<![0-9a-z])" + re.escape(clef) + r" (?:movement|calibre|caliber)")
                if motif.search(re.sub(r"[_\-.']", "", leg.lower())):
                    legendes.setdefault(cid, []).append((f, leg, titre))
    infos = info_fichiers(list(pageimages.values()) + list(p18.values()) + [t for v in candidats.values() for t in v]
                          + [f for v in legendes.values() for f, _, _ in v]
                          + [t for v in mod_titres.values() for t in v])
    sortie = {"modeles": {}, "calibres": {}}
    for titre, mids in articles.items():
        f = pageimages.get(titre)
        for mid in mids:
            if f in infos:
                sortie["modeles"].setdefault(mid, []).append(dict(infos[f], origine=f"Image principale de l'article Wikipédia « {titre} »"))
    for k, f in p18.items():
        col = "modeles" if k.startswith("mod-") else "calibres"
        if f in infos and not any(x["fichier"] == f for x in sortie[col].get(k, [])):
            sortie[col].setdefault(k, []).append(dict(infos[f], origine="Image (P18) de l'élément Wikidata"))
    for mid, fs in mod_titres.items():
        for f in fs:
            if f in infos and not any(x["fichier"] == f for x in sortie["modeles"].get(mid, [])):
                sortie["modeles"].setdefault(mid, []).append(dict(infos[f], origine="Fichier de Commons dont le titre nomme ce modèle" + (" et cette référence" if data["modeles"][mid].get("parent") else "")))
    for cid, lst in legendes.items():
        for f, leg, titre in lst:
            if f in infos and not any(x["fichier"] == f for x in sortie["calibres"].get(cid, [])):
                sortie["calibres"].setdefault(cid, []).append(dict(infos[f], origine=f"Image de l'article Wikipédia « {titre} », légendée « {leg[:120]} »"))
    for cid, fs in candidats.items():
        for f in fs:
            if f in infos and not any(x["fichier"] == f for x in sortie["calibres"].get(cid, [])):
                sortie["calibres"].setdefault(cid, []).append(dict(infos[f], origine="Fichier de Commons dont le titre nomme ce calibre"))
    return sortie


def appliquer(data):
    """Ajoute les photos de photos.json au référentiel. Renvoie la liste des erreurs."""
    if not FICHIER.exists():
        return []
    ph = json.loads(FICHIER.read_text())
    err = []
    for col in ("modeles", "calibres"):
        for k, lst in ph.get(col, {}).items():
            if k not in data[col]:
                err.append(f"Photo pour une entrée inconnue : {k}")
                continue
            data[col][k]["photos"] = lst
    return err


if __name__ == "__main__":
    sys.path.insert(0, str(ICI))
    data = json.loads((ICI.parent.parent / "referentiel.json").read_text())
    sortie = chercher(sys.argv[1], data)
    FICHIER.write_text(json.dumps(sortie, ensure_ascii=False, indent=1))
    print(f"{FICHIER} : {len(sortie['modeles'])} modèles et {len(sortie['calibres'])} calibres avec photo")

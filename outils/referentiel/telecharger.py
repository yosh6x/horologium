"""Télécharge, lentement, les révisions courantes des articles listés dans construire.PAGES.

Usage : python3 outils/referentiel/telecharger.py CACHE
Wikimedia limite fortement le débit : une page toutes les 12 s, avec attente croissante en cas de refus.
Les pages déjà présentes dans CACHE ne sont pas retéléchargées.
"""
import json, sys, time, pathlib, urllib.parse, urllib.request

sys.path.insert(0, str(pathlib.Path(__file__).parent))
from construire import PAGES, fichier  # noqa: E402
import wikidata as W  # noqa: E402
import datetime  # noqa: E402

UA = "Horologium-referentiel/1.0 (application libre d'atelier horloger)"


def get(titre):
    q = urllib.parse.urlencode({"action": "query", "prop": "revisions", "rvprop": "ids|timestamp|content", "rvslots": "main",
                                "titles": titre, "format": "json", "formatversion": "2"})
    for essai in range(8):
        try:
            req = urllib.request.Request("https://en.wikipedia.org/w/api.php?" + q, headers={"User-Agent": UA})
            return json.loads(urllib.request.urlopen(req, timeout=60).read())
        except Exception as e:  # débit dépassé ou réseau
            print(f"  attente ({e})", flush=True)
            time.sleep(30 * (essai + 1))
    raise SystemExit(f"Échec : {titre}")


def sparql(requete):
    q = urllib.parse.urlencode({"query": requete, "format": "json"})
    for essai in range(6):
        try:
            req = urllib.request.Request("https://query.wikidata.org/sparql?" + q, headers={"User-Agent": UA, "Accept": "application/sparql-results+json"})
            return json.loads(urllib.request.urlopen(req, timeout=90).read())
        except Exception as e:
            print(f"  attente ({e})", flush=True)
            time.sleep(30 * (essai + 1))
    raise SystemExit("Échec de la requête Wikidata")


def wikidata(cache):
    """Identifiants Wikidata des articles, puis faits des marques, modèles et calibres."""
    f = cache / "wd_pageprops.json"
    if not f.exists():
        q = urllib.parse.urlencode({"action": "query", "prop": "pageprops", "ppprop": "wikibase_item", "redirects": "1",
                                    "titles": "|".join(W.PAGEPROPS), "format": "json", "formatversion": "2"})
        for essai in range(8):
            try:
                req = urllib.request.Request("https://en.wikipedia.org/w/api.php?" + q, headers={"User-Agent": UA})
                f.write_text(urllib.request.urlopen(req, timeout=60).read().decode()); break
            except Exception as e:
                print(f"  attente ({e})", flush=True); time.sleep(30 * (essai + 1))
    pp = json.loads(f.read_text())["query"]
    redir = {r["from"]: r["to"] for r in pp.get("redirects", [])}
    qid = {p["title"]: p["pageprops"]["wikibase_item"] for p in pp["pages"] if "pageprops" in p}
    marques = " ".join("wd:" + qid[redir.get(t, t)] for t in W.ARTICLES_MARQUES.values())
    for nom, req in (("wd_marques", W.REQ_MARQUES), ("wd_modeles", W.REQ_MODELES), ("wd_calibres", W.REQ_CALIBRES)):
        g = cache / (nom + ".json")
        if not g.exists():
            g.write_text(json.dumps(sparql(req.replace("{QIDS}", marques)), ensure_ascii=False))
            print("ok", nom, flush=True); time.sleep(65)  # Wikidata peut limiter à 1 requête par minute
    m = cache / "wd_meta.json"
    if not m.exists():
        m.write_text(json.dumps({"consulte_le": datetime.date.today().isoformat()}))


def main():
    cache = pathlib.Path(sys.argv[1]); cache.mkdir(parents=True, exist_ok=True)
    for titre in PAGES.values():
        base = cache / fichier(titre)
        if base.with_suffix(".wiki").exists():
            continue
        p = get(titre)["query"]["pages"][0]
        rv = p["revisions"][0]
        base.with_suffix(".wiki").write_text(rv["slots"]["main"]["content"])
        base.with_suffix(".meta").write_text(json.dumps({"lang": "en", "title": p["title"], "revid": rv["revid"], "timestamp": rv["timestamp"]}))
        print("ok", p["title"], rv["revid"], flush=True)
        time.sleep(12)
    wikidata(cache)


if __name__ == "__main__":
    main()

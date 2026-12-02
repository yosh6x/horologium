"""Télécharge, lentement, les révisions courantes des articles listés dans construire.PAGES.

Usage : python3 outils/referentiel/telecharger.py CACHE
Wikimedia limite fortement le débit : une page toutes les 12 s, avec attente croissante en cas de refus.
Les pages déjà présentes dans CACHE ne sont pas retéléchargées.
"""
import json, sys, time, pathlib, urllib.parse, urllib.request

sys.path.insert(0, str(pathlib.Path(__file__).parent))
from construire import PAGES, fichier  # noqa: E402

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


if __name__ == "__main__":
    main()

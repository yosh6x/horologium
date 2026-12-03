"""Construit outils/academie/academie.json à partir de lecons.py.

Usage : python3 outils/academie/construire.py CACHE
- télécharge (lentement) les révisions courantes des articles cités, si elles ne sont pas déjà dans CACHE ;
- vérifie que chaque extrait figure mot pour mot dans la révision téléchargée ;
- résout les citations du référentiel (referentiel.json) et des notices (champ « montage ») ;
- vérifie que les termes marqués « notice » dans les lexiques figurent dans la notice ETA relevée.
La construction échoue au moindre extrait introuvable : rien n'est enseigné de mémoire.
"""
import json, sys, time, pathlib, urllib.parse, urllib.request, re

ICI = pathlib.Path(__file__).parent
RACINE = ICI.parent.parent
sys.path.insert(0, str(ICI.parent / "referentiel"))
from texte import texte_brut, norm  # noqa: E402
from lecons import PAGES, LECONS, SUPPOSE, EXPLICATIONS, SUPPOSE_PAGES, PARCOURS  # noqa: E402

UA = "Horologium-academie/1.0 (application libre d'atelier horloger)"
LICENCE_WP = "CC BY-SA 4.0"


def fichier(titre):
    return re.sub(r'[^A-Za-z0-9]+', '_', titre)


def telecharge(cache, titre):
    base = cache / fichier(titre)
    if base.with_suffix('.wiki').exists():
        return
    q = urllib.parse.urlencode({"action": "query", "prop": "revisions", "rvprop": "ids|timestamp|content", "rvslots": "main",
                                "titles": titre, "redirects": "1", "format": "json", "formatversion": "2"})
    for essai in range(8):
        try:
            req = urllib.request.Request("https://en.wikipedia.org/w/api.php?" + q, headers={"User-Agent": UA})
            d = json.loads(urllib.request.urlopen(req, timeout=60).read())
            break
        except Exception as e:
            print(f"  attente ({e})", flush=True)
            time.sleep(20 * (essai + 1))
    else:
        raise SystemExit(f"Échec : {titre}")
    p = d["query"]["pages"][0]
    r = p["revisions"][0]
    base.with_suffix('.wiki').write_text(r["slots"]["main"]["content"])
    base.with_suffix('.meta').write_text(json.dumps({"title": p["title"], "revid": r["revid"], "timestamp": r["timestamp"]}))
    print(f"  téléchargé : {p['title']} (révision {r['revid']})", flush=True)
    time.sleep(12)


def main():
    cache = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else ICI / "cache"
    cache.mkdir(parents=True, exist_ok=True)
    ref = json.loads((RACINE / "referentiel.json").read_text())
    brut, sources, erreurs = {}, {}, []
    for cle, titre in PAGES.items():
        telecharge(cache, titre)
        base = cache / fichier(titre)
        meta = json.loads(base.with_suffix('.meta').read_text())
        brut[cle] = norm(texte_brut(base.with_suffix('.wiki').read_text()))
        t = meta["title"]
        sources["wp:" + cle] = {"type": "encyclopedie", "titre": f"Wikipédia (en) : {t}",
                                "url": f"https://en.wikipedia.org/w/index.php?title={urllib.parse.quote(t.replace(' ', '_'))}&oldid={meta['revid']}",
                                "revision": meta["revid"], "revision_le": meta["timestamp"][:10], "licence": LICENCE_WP}

    def cite(c, ou):
        k = c[0]
        if k == "wp":
            _, page, x = c
            if norm(x) not in brut[page]:
                erreurs.append(f"{ou} : extrait introuvable dans « {PAGES[page]} » : {x!r}")
            return {"k": "wp", "s": "wp:" + page, "x": norm(x), "conf": "suppose" if (page, x) in SUPPOSE or page in SUPPOSE_PAGES else "probable"}
        if k == "ref":
            _, cid, champ = c
            cal = ref["calibres"].get(cid)
            f = (cal or {}).get("faits", {}).get(champ)
            if not f:
                erreurs.append(f"{ou} : valeur absente du référentiel : {cid}.{champ}")
                return {"k": "ref", "cal": cid, "champ": champ}
            f = f[0]
            sid = "ref:" + f["s"]
            if sid not in sources:
                s = ref["sources"][f["s"]]
                sources[sid] = {"type": s.get("type", "encyclopedie"), "titre": s["titre"], "url": s.get("url"), "revision_le": s.get("revision_le"), "licence": s.get("licence")}
            return {"k": "ref", "cal": cid, "champ": champ, "v": f["v"], "s": sid, "x": f.get("x"), "conf": f["c"]}
        if k == "notice":
            _, cid, g = c
            m = ref["calibres"][cid]["montage"]
            grp = m["groupes"][g]
            sid = "notice:" + cid
            sources.setdefault(sid, {"type": "fabricant", "titre": f"{m['editeur']}, {m['document']}", "edition": m["edition"], "url": m["url"], "releve_le": m["releve_le"]})
            return {"k": "notice", "cal": cid, "s": sid, "groupe": grp["titre"], "pages": grp["pages"],
                    "etapes": [e["nom"] for e in grp["etapes"]], "conf": "probable"}
        if k in ("appli", "calcul", "deduit"):
            return {"k": k, "x": c[1]}
        erreurs.append(f"{ou} : type de citation inconnu {k}")

    lecons = []
    ids = set()
    for L in LECONS:
        out = {k: v for k, v in L.items() if k not in ("blocs", "questions", "lexique")}
        out["blocs"] = []
        for i, b in enumerate(L["blocs"]):
            if not b["c"]:
                erreurs.append(f"{L['id']} bloc {i + 1} : aucune source")
            bloc = {"t": b["t"], "c": [cite(c, f"{L['id']} bloc {i + 1}") for c in b["c"]]}
            ex = EXPLICATIONS.get(L["id"], [])
            if len(ex) != len(L["blocs"]):
                erreurs.append(f"{L['id']} : {len(ex)} explications pour {len(L['blocs'])} blocs")
            e = ex[i] if i < len(ex) else None
            if e:
                bloc["pq"] = {"t": e[0], "c": [cite(c, f"{L['id']} bloc {i + 1} pourquoi") for c in e[1]]}
                bloc["cm"] = {"t": e[2], "c": [cite(c, f"{L['id']} bloc {i + 1} comment") for c in e[3]]}
                if not e[1] or not e[3]:
                    erreurs.append(f"{L['id']} bloc {i + 1} : pourquoi ou comment sans source")
            out["blocs"].append(bloc)
        noms_notice = set()
        cal_notice = L.get("calibre") if "montage" in ref["calibres"].get(L.get("calibre") or "", {}) else "cal-eta-2824-2"
        for g in ref["calibres"][cal_notice]["montage"]["groupes"]:
            noms_notice.update(norm(e["nom"]).lower() for e in g["etapes"])
        out["lexique"] = []
        for fr, en, src in L["lexique"]:
            if src == "notice" and not any(norm(fr).lower().replace("'", "’") in n.replace("'", "’") for n in noms_notice):
                erreurs.append(f"{L['id']} lexique : « {fr} » absent de la notice {cal_notice}")
            out["lexique"].append({"fr": fr, "en": en, "src": "notice:" + cal_notice if src == "notice" else None})
        out["questions"] = []
        for q in L["questions"]:
            if q["id"] in ids:
                erreurs.append(f"identifiant de question en double : {q['id']}")
            ids.add(q["id"])
            o = {k: v for k, v in q.items() if k not in ("c", "notice")}
            cites = list(q.get("c", []))
            if q["type"] == "ordre" and "notice" in q:
                cid, g = q["notice"][:2]
                grp = ref["calibres"][cid]["montage"]["groupes"][g]
                o["items"] = [e["nom"] for e in grp["etapes"] if not e["nom"].startswith("Vis ")]
                if len(q["notice"]) > 2:  # début du groupe seulement : l'ordre relatif reste celui de la notice
                    o["items"] = o["items"][:q["notice"][2]]
                cites.insert(0, ("notice", cid, g))
            if not cites:
                erreurs.append(f"{q['id']} : corrigé sans source")
            o["c"] = [cite(c, q["id"]) for c in cites]
            docs = []
            for c in o["c"]:
                if c["k"] == "notice" and not any(d["k"] == "notice" and d["pages"] == c["pages"] for d in docs):
                    docs.append({"k": "notice", "s": c["s"], "pages": c["pages"], "groupe": c["groupe"]})
                if c["k"] == "ref" and not any(d["k"] == "ref" for d in docs):
                    docs.append({"k": "ref", "cal": c["cal"]})
            if docs:
                o["docs"] = docs
            if q["type"] == "choix" and not (0 <= q["bonne"] < len(q["options"])):
                erreurs.append(f"{q['id']} : bonne réponse hors liste")
            if q["type"] == "ordre" and len(o["items"]) < 3:
                erreurs.append(f"{q['id']} : trop peu d'éléments à ordonner")
            out["questions"].append(o)
        lecons.append(out)
    ids_p = {p["id"] for p in PARCOURS}
    for L in lecons:
        if L.get("parcours") not in ids_p:
            erreurs.append(f"{L['id']} : parcours inconnu {L.get('parcours')!r}")
    if erreurs:
        print("\n".join(erreurs))
        raise SystemExit(f"{len(erreurs)} erreur(s) : academie.json n'est pas produit.")
    nq = sum(len(L["questions"]) for L in lecons)
    data = {"format": 1, "licence": "Extraits de Wikipédia sous CC BY-SA 4.0 ; textes des leçons : Horologium",
            "sources": sources, "parcours": PARCOURS, "lecons": lecons}
    (ICI / "academie.json").write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")))
    print(f"ok : {len(lecons)} leçons, {nq} questions, {len(sources)} sources")


if __name__ == "__main__":
    main()

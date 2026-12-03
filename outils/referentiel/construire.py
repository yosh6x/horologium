"""Construit referentiel.json (montres, calibres et liens) à partir de Wikipédia.

Usage :
    python3 outils/referentiel/telecharger.py CACHE      # une fois, lent (débit limité)
    python3 outils/referentiel/construire.py CACHE       # écrit referentiel.json à la racine

Rien n'est saisi de mémoire :
- les tableaux des pages sont lus par le programme ;
- les relevés faits à la main (releves.py) portent un extrait recopié mot pour
  mot, et la construction échoue si l'extrait n'est pas dans la révision
  téléchargée de la page citée.
"""
import json, re, sys, pathlib, datetime

ICI = pathlib.Path(__file__).parent
sys.path.insert(0, str(ICI))
from texte import texte_brut, norm  # noqa: E402
from wikitable import tables  # noqa: E402
import releves as R  # noqa: E402
import wikidata as W  # noqa: E402
import documents as D  # noqa: E402
import demontages as DM  # noqa: E402
import photos as PH  # noqa: E402

# Clé de page -> titre exact de l'article sur en.wikipedia.org
PAGES = {
    "List of ETA Movements": "List of ETA Movements",
    "ETA SA": "ETA SA",
    "Sellita": "Sellita",
    "Valjoux": "Valjoux",
    "Lemania": "Lemania",
    "Seiko": "Seiko",
    "Grand Seiko": "Grand Seiko",
    "Vostok": "Vostok (watches)",
    "Amfibia": "Amfibia",
    "Poljot Strela": "Poljot Strela",
    "Rolex Submariner": "Rolex Submariner",
    "Rolex Sea-Dweller": "Rolex Sea-Dweller",
    "Rolex Datejust": "Rolex Datejust",
    "Rolex Milgauss": "Rolex Milgauss",
    "Rolex GMT-Master II": "Rolex GMT-Master II",
    "Rolex Cosmograph Daytona": "Rolex Cosmograph Daytona",
    "Omega Speedmaster": "Omega Speedmaster",
    "TAG Heuer Monaco": "TAG Heuer Monaco",
    "Audemars Piguet Royal Oak": "Audemars Piguet Royal Oak",
    "Blancpain": "Blancpain",
    "Rolex Explorer II": "Rolex Explorer II",
    "Rolex Yacht-Master II": "Rolex Yacht-Master II",
    "Rolex Sky-Dweller": "Rolex Sky-Dweller",
    "Rolex 1908": "Rolex 1908",
    "Rolex Oyster Perpetual": "Rolex Oyster Perpetual",
    "Rolex Cellini": "Rolex Cellini",
    "Rolex Land-Dweller": "Rolex Land-Dweller",
    "Rolex Padellone": "Rolex Padellone",
    "Omega Flightmaster": "Omega Flightmaster",
    "Omega Seamaster Omegamatic": "Omega Seamaster Omegamatic",
    "Omega Bullhead": "Omega Bullhead",
    "Omega 28.9 chronograph": "Omega 28.9 chronograph",
    "Omega Chrono-Quartz": "Omega Chrono-Quartz",
    "Omega Marine Chronometer": "Omega Marine Chronometer",
    "Omega Electroquartz": "Omega Electroquartz",
    "MoonSwatch": "MoonSwatch",
    "Memovox": "Memovox",
    "Futurematic": "Futurematic",
    "Breitling Chronomat": "Breitling Chronomat",
    "Breitling Colt": "Breitling Colt",
    "Breitling Aerospace": "Breitling Aerospace",
    "Vacheron Constantin Overseas": "Vacheron Constantin Overseas",
    "Chanel J12": "Chanel J12",
    "Junghans Mega": "Junghans Mega",
}
LICENCE_WP = "CC BY-SA 4.0"


def fichier(titre):
    return re.sub(r'[^A-Za-z0-9]+', '_', titre)


def slug(s):
    s = s.lower().replace('.', '-').replace(' ', '-')
    return re.sub(r'[^a-z0-9-]+', '', s).strip('-')


class Base:
    def __init__(self, cache):
        self.cache = pathlib.Path(cache)
        self.wiki, self.brut, self.sources = {}, {}, {}
        self.marques, self.calibres, self.modeles, self.liens = {}, {}, {}, []
        self.erreurs = []
        for cle, titre in PAGES.items():
            base = self.cache / fichier(titre)
            meta = json.loads(base.with_suffix('.meta').read_text())
            self.wiki[cle] = base.with_suffix('.wiki').read_text()
            self.brut[cle] = norm(texte_brut(self.wiki[cle]))
            sid = 'wp-' + slug(titre)
            self.sources[cle] = sid
            self.sources_json = getattr(self, 'sources_json', {})
            self.sources_json[sid] = {
                "titre": f"Wikipédia (en) : {meta['title']}",
                "url": f"https://en.wikipedia.org/w/index.php?title={meta['title'].replace(' ', '_')}&oldid={meta['revid']}",
                "revision": meta['revid'],
                "revision_le": meta['timestamp'][:10],
                "licence": LICENCE_WP,
                "type": "encyclopedie",
            }

    def verifie(self, page, extrait, quoi):
        if norm(extrait) not in self.brut[page]:
            self.erreurs.append(f"Extrait introuvable dans « {page} » ({quoi}) : {extrait!r}")
        return norm(extrait)

    def fait(self, v, page, conf, x):
        return {"v": v, "s": self.sources[page], "c": conf, "x": x}

    def marque(self, mid):
        if mid not in self.marques:
            self.marques[mid] = {"nom": R.MARQUES[mid]}
        return mid

    def calibre(self, cid, fab, nom, page, x, conf="probable"):
        self.marque(fab)
        c = self.calibres.get(cid)
        if not c:
            c = self.calibres[cid] = {"fabricant": fab, "nom": nom, "alias": [], "faits": {}, "sources": []}
        if self.sources[page] not in c["sources"]:
            c["sources"].append(self.sources[page])
        return c

    def ajoute_fait(self, c, champ, v, page, conf, x):
        if v in (None, "", "-"):
            return
        c["faits"].setdefault(champ, [])
        if not any(f["v"] == v and f["s"] == self.sources[page] for f in c["faits"][champ]):
            c["faits"][champ].append(self.fait(v, page, conf, x))

    # ---------- Tableaux ----------
    def eta(self):
        page = "List of ETA Movements"
        t0, t1 = tables(self.wiki[page])[:2]
        feats = {r[0]: r for r in t1[1:] if len(r) >= 10}
        for r in t0[2:]:
            if len(r) < 9:
                continue
            nom, ligne, rem, dia, hau, rub, aph, hz, res = r[:9]
            fab = "valjoux" if "Valjoux" in ligne else "eta"
            cid = f"cal-{fab}-{slug(nom)}"
            x = f"Tableau « ETA Mechanical movements », ligne {nom}"
            c = self.calibre(cid, fab, nom, page, x)
            if fab == "valjoux":
                c["alias"].append(f"ETA {nom}")
            if "Unitas" in ligne:
                c["alias"].append(f"Unitas {nom.split('-')[0]}")
            if "Valgranges" in ligne:
                c["alias"].append(f"Valgranges {nom}")
            self.ajoute_fait(c, "ligne_produit", ligne, page, "probable", x)
            self.ajoute_fait(c, "remontage", {"automatic": "automatique", "hand": "manuel"}.get(rem, rem), page, "probable", x)
            self.ajoute_fait(c, "diametre_mm", num(dia), page, "probable", x)
            self.ajoute_fait(c, "hauteur_mm", num(hau), page, "probable", x)
            self.ajoute_fait(c, "rubis", num(rub), page, "probable", x)
            self.ajoute_fait(c, "frequence_aph", num(aph), page, "probable", x)
            self.ajoute_fait(c, "reserve_h", num(res), page, "probable", x)
            f = feats.get(nom)
            if f:
                xf = f"Tableau « ETA Mechanical movement features », ligne {nom}"
                fon = []
                sec = f[3]
                if "small second" in sec: fon.append("petite seconde")
                elif "sweep" in sec: fon.append("seconde centrale")
                elif sec.startswith("oui"): fon.append("secondes")
                if f[4].startswith("oui"): fon.append("date" + (" instantanée" if "(instantaneous" in f[4] else " semi-instantanée" if "semi" in f[4] else ""))
                if f[5].startswith("oui"): fon.append("jour")
                if f[6].startswith("oui"): fon.append("stop-seconde")
                self.ajoute_fait(c, "fonctions", ", ".join(fon), page, "probable", xf)
                if f[8]: self.ajoute_fait(c, "regulateur", f[8], page, "probable", xf)
                if f[9]: self.ajoute_fait(c, "particularites_en", f[9], page, "probable", xf)
        # Calibres arrêtés : liste à puces
        sect = self.wiki[page].split("==Discontinued mechanical movements==")[1].split("\n==")[0]
        for m in re.finditer(r'^\* ([0-9A-Z.-]+) \(([^)]*)\)', sect, flags=re.M):
            nom, desc = m.group(1), m.group(2)
            x = self.verifie(page, f"{nom} ({desc})", "liste des calibres arrêtés")
            c = self.calibre(f"cal-eta-{slug(nom)}", "eta", nom, page, x)
            self.ajoute_fait(c, "statut", "arrêté", page, "probable", x)
            if "manual" in desc: self.ajoute_fait(c, "remontage", "manuel", page, "probable", x)
            if "automatic" in desc: self.ajoute_fait(c, "remontage", "automatique", page, "probable", x)
            j = re.search(r'([0-9/]+) jewels', desc)
            if j: self.ajoute_fait(c, "rubis" if "/" not in j.group(1) else "rubis_txt", num(j.group(1)) if "/" not in j.group(1) else j.group(1).replace("/", ", "), page, "probable", x)
            v = re.search(r'(\d+)vph', desc)
            if v: self.ajoute_fait(c, "frequence_aph", int(v.group(1)), page, "probable", x)
            r = re.search(r'reserve (\d+)h', desc)
            if r: self.ajoute_fait(c, "reserve_h", int(r.group(1)), page, "probable", x)

    def seiko(self):
        page = "Seiko"
        t = [t for t in tables(self.wiki[page]) if t and t[0][0] == "Caliber"][0]
        for r in t[1:]:
            nom = re.sub(r'\{\{.*?\}\}', '', r[0]).strip()
            x = f"Tableau « List of selected Seiko mechanical watch calibers », ligne {nom}"
            c = self.calibre(f"cal-seiko-{slug(nom)}", "seiko", nom, page, x)
            self.ajoute_fait(c, "frequence_aph", num(r[1]), page, "probable", x)
            self.ajoute_fait(c, "rubis", num(r[2]), page, "probable", x)
            self.ajoute_fait(c, "precision_s_j", r[3].replace("～", " à ").strip(), page, "probable", x)
            self.ajoute_fait(c, "reserve_h", num(r[4]), page, "probable", x)
            self.ajoute_fait(c, "particularites_en", r[5], page, "probable", x)

    def vostok(self):
        page = "Vostok"
        t = tables(self.wiki[page])[0]
        for r in t[1:]:
            nom = r[0]
            x = f"Tableau « List of Vostok movements », ligne {nom}"
            c = self.calibre(f"cal-vostok-{slug(nom)}", "vostok", nom, page, x)
            self.ajoute_fait(c, "diametre_mm", num(r[1]), page, "probable", x)
            self.ajoute_fait(c, "hauteur_mm", num(r[2]), page, "probable", x)
            typ = r[3].lower()
            self.ajoute_fait(c, "remontage", "manuel" if "manual" in typ else "automatique" if "automatic" in typ else r[3], page, "probable", x)
            self.ajoute_fait(c, "rubis", num(r[4]), page, "probable", x)
            self.ajoute_fait(c, "frequence_aph", num(r[5]), page, "probable", x)
            self.ajoute_fait(c, "particularites_en", r[6], page, "probable", x)
            if r[7] and r[7] != "-":
                self.ajoute_fait(c, "utilise_dans_en", r[7], page, "probable", x)

    def daytona(self):
        page = "Rolex Cosmograph Daytona"
        t = tables(self.wiki[page])[0]
        fam = "mod-rolex-daytona"
        for r in t[1:]:
            annees, ref, cals, vph = r[0], r[1], r[2], r[3]
            x = f"Tableau des références de la première série, ligne {ref}"
            mid = f"mod-rolex-daytona-{slug(ref)}"
            self.modele(mid, "rolex", f"Daytona réf. {ref}", fam, page, x, {"periode": annees.replace('–', '-')})
            for cal in [s.strip() for s in cals.split(",")]:
                cid = f"cal-rolex-{slug(cal)}"
                c = self.calibre(cid, "rolex", cal, page, x)
                self.ajoute_fait(c, "frequence_aph", num(vph), page, "probable", x)
                self.lien("equipe", mid, cid, page, x, "probable", periode=annees.replace('–', '-'))
            if "722-1" in cals:
                self.lien("variante_de", "cal-rolex-722-1", "cal-rolex-722", page, x, "suppose",
                          note="Les deux désignations figurent dans la même case du tableau ; la source ne décrit pas la différence.")

    def submariner(self):
        page = "Rolex Submariner"
        t = tables(self.wiki[page])[0]
        for r in t[1:]:
            ref, nom, mvt, prod = r[0], r[1], r[4], r[5]
            x = f"Tableau des modèles actuels, ligne {ref}"
            mid = f"mod-rolex-submariner-{slug(ref)}"
            self.modele(mid, "rolex", f"{nom.replace(' mm', ' mm')} réf. {ref}", "mod-rolex-submariner", page, x, {"periode": prod.replace('–', '-')})
            cal = mvt.split()[0]
            self.lien("equipe", mid, f"cal-rolex-{slug(cal)}", page, x, "probable", periode=prod.replace('–', '-'))

    # ---------- Relevés ----------
    def modele(self, mid, marque, nom, parent, page, x, faits):
        self.marque(marque)
        m = self.modeles.get(mid)
        if not m:
            m = self.modeles[mid] = {"marque": marque, "nom": nom, "parent": parent, "faits": {}, "sources": []}
        if self.sources[page] not in m["sources"]:
            m["sources"].append(self.sources[page])
        for k, v in faits.items():
            m["faits"].setdefault(k, []).append(self.fait(v, page, "probable", x))
        return m

    def lien(self, typ, de, vers, page, x, conf, periode=None, note=None):
        l = {"type": typ, "de": de, "vers": vers, "s": self.sources[page], "c": conf, "x": x}
        if periode: l["periode"] = periode
        if note: l["note"] = note
        self.liens.append(l)

    def releves(self):
        for cid, fab, nom, page, ex, faits in R.CALIBRES:
            x = self.verifie(page, ex, cid)
            c = self.calibre(cid, fab, nom, page, x)
            for k, v in faits.items():
                self.ajoute_fait(c, k, v, page, "probable", x)
        for cid, champ, v, page, ex, conf in R.FAITS:
            x = self.verifie(page, ex, cid)
            self.ajoute_fait(self.calibres[cid], champ, v, page, conf, x)
        for de, typ, vers, page, ex, conf, note in R.LIENS_CALIBRES:
            self.lien(typ, de, vers, page, self.verifie(page, ex, de), conf, note=note)
        for mid, marque, nom, parent, page, ex, faits in R.MODELES:
            self.modele(mid, marque, nom, parent, page, self.verifie(page, ex, mid), faits)
        for mid, cid, page, ex, conf, periode in R.EQUIPEMENTS:
            self.lien("equipe", mid, cid, page, self.verifie(page, ex, mid), conf, periode=periode)

    # ---------- Wikidata (CC0) ----------
    def wd_source(self, qid, label):
        sid = "wd-" + qid
        self.sources_json[sid] = {"titre": f"Wikidata : {label} ({qid})", "url": f"https://www.wikidata.org/wiki/{qid}",
                                  "revision_le": self.wd_date, "licence": "CC0 (domaine public)", "type": "base"}
        return sid

    def wd_fait(self, obj, champ, v, sid, prop):
        if v in (None, ""):
            return
        obj["faits"].setdefault(champ, [])
        if not any(f["v"] == v and f["s"] == sid for f in obj["faits"][champ]):
            obj["faits"][champ].append({"v": v, "s": sid, "c": "probable", "x": f"Wikidata, propriété {prop}"})

    def wikidata(self):
        lire = lambda n: json.loads((self.cache / n).read_text())
        self.wd_date = lire("wd_meta.json")["consulte_le"]
        pp = lire("wd_pageprops.json")["query"]
        redir = {r["from"]: r["to"] for r in pp.get("redirects", [])}
        qid_art = {p["title"]: p["pageprops"]["wikibase_item"] for p in pp["pages"] if "pageprops" in p}
        qid = lambda titre: qid_art[redir.get(titre, titre)]
        rows = lambda n: [{k: v["value"] for k, v in b.items()} for b in lire(n)["results"]["bindings"]]
        q = lambda uri: uri.rsplit("/", 1)[-1]
        an = lambda d: int(re.match(r"[+]?(-?\d+)", d).group(1)) if d and re.match(r"[+]?-?\d", d) else None
        marque_de = {}
        for mid, titre in W.ARTICLES_MARQUES.items():
            self.marque(mid)
            self.marques[mid]["wikidata"] = qid(titre)
            marque_de[qid(titre)] = mid
        for r in rows("wd_marques.json"):
            mid = marque_de[q(r["b"])]; m = self.marques[mid]
            m.setdefault("faits", {})
            sid = self.wd_source(q(r["b"]), r.get("bLabel", m["nom"]))
            self.wd_fait(m, "pays", r.get("paysLabel"), sid, "P17")
            self.wd_fait(m, "fondation", an(r.get("debut")), sid, "P571")
            self.wd_fait(m, "fin", an(r.get("fin")), sid, "P576")
            self.wd_fait(m, "siege", r.get("siegeLabel"), sid, "P159")
            self.wd_fait(m, "groupe", r.get("parentLabel"), sid, "P749")
            self.wd_fait(m, "site", r.get("site"), sid, "P856")
        famille_de = {}
        for mid, titre in W.ARTICLES_MODELES.items():
            self.modeles[mid]["wikidata"] = qid(titre)
            famille_de[qid(titre)] = mid
        nouveaux = {}
        for r in rows("wd_modeles.json"):
            i, lab = q(r["i"]), r.get("iLabel", "")
            if i in W.ECARTES or re.fullmatch(r"Q\d+", lab):
                continue
            nouveaux.setdefault(i, {"label": lab, "b": q(r["b"]), "debut": r.get("debut"), "cls": set()})["cls"].add(q(r["cls"]))
        for i, n in sorted(nouveaux.items()):
            sid = self.wd_source(i, n["label"])
            if i in famille_de:
                m = self.modeles[famille_de[i]]
            else:
                mq = marque_de[n["b"]]
                nom = re.sub("^" + re.escape(R.MARQUES[mq].split(" /")[0]) + r"\s+", "", n["label"].replace("\u2011", "-"), flags=re.I)
                parent = next((famille_de[c] for c in n["cls"] if c in famille_de), None)
                mid = f"mod-{mq}-{slug(nom)}"
                if parent:
                    nom = f"{self.modeles[parent]['nom']} réf. {nom.split()[-1].upper()}"
                    mid = f"{parent}-{slug(nom.split()[-1])}"
                m = self.modeles.get(mid) or self.modeles.setdefault(mid, {"marque": mq, "nom": nom[:1].upper() + nom[1:], "parent": parent, "faits": {}, "sources": []})
                famille_de[i] = mid
            m["wikidata"] = i
            if sid not in m["sources"]:
                m["sources"].append(sid)
            self.wd_fait(m, "debut", an(n["debut"]), sid, "P571")
        for r in rows("wd_calibres.json"):
            i, lab = q(r["i"]), r.get("iLabel", "")
            sid = self.wd_source(i, lab)
            if i in W.CALIBRES_EXISTANTS:
                cid, attendu, note = W.CALIBRES_EXISTANTS[i]
                if attendu not in lab:
                    self.erreurs.append(f"Libellé Wikidata inattendu pour {i} : {lab}")
                    continue
                c = self.calibres[cid]
            else:
                mq = marque_de[q(r["b"])]
                nom = re.sub("^" + re.escape(R.MARQUES[mq]) + r"\s+", "", lab, flags=re.I)
                cid = f"cal-{mq}-{slug(nom)}"
                c = self.calibres.setdefault(cid, {"fabricant": mq, "nom": nom, "alias": [], "faits": {}, "sources": []})
                note = None
            c["wikidata"] = i
            if note: c["note_wikidata"] = note
            if sid not in c["sources"]:
                c["sources"].append(sid)
            self.wd_fait(c, "fiche_fabricant", r.get("url"), sid, "P973")

    def controle(self):
        for l in self.liens:
            if l["type"] == "equipe":
                if l["de"] not in self.modeles: self.erreurs.append(f"Modèle inconnu : {l['de']}")
            elif l["de"] not in self.calibres: self.erreurs.append(f"Calibre inconnu : {l['de']}")
            if l["vers"] not in self.calibres: self.erreurs.append(f"Calibre inconnu : {l['vers']} (lien depuis {l['de']})")
        for mid, m in self.modeles.items():
            if m["parent"] and m["parent"] not in self.modeles: self.erreurs.append(f"Famille inconnue : {m['parent']}")
        for c in self.calibres.values():
            c["alias"] = sorted(set(c["alias"]))

    def json(self):
        utilisees = set()
        for c in self.calibres.values(): utilisees.update(c["sources"])
        for m in self.modeles.values(): utilisees.update(m["sources"])
        for l in self.liens: utilisees.add(l["s"])
        for m in self.marques.values():
            for arr in m.get("faits", {}).values(): utilisees.update(f["s"] for f in arr)
        return {
            "format": 1,
            "genere_le": datetime.date.today().isoformat(),
            "licence": "Données extraites de Wikipédia (CC BY-SA 4.0) et de Wikidata (CC0) : la base est diffusée sous CC BY-SA 4.0, avec la liste des articles, révisions et éléments utilisés.",
            "confiance": {"probable": "Affirmé par une source encyclopédique, non vérifié sur pièce.", "suppose": "Source signalée comme fragile, ou lien déduit de la structure de la page."},
            "sources": {k: v for k, v in sorted(self.sources_json.items()) if k in utilisees},
            "marques": dict(sorted(self.marques.items())),
            "calibres": dict(sorted(self.calibres.items())),
            "modeles": dict(sorted(self.modeles.items())),
            "liens": self.liens,
        }


def num(s):
    s = str(s).replace(",", "").replace(" ", "").strip()
    try:
        f = float(s)
        return int(f) if f.is_integer() else f
    except ValueError:
        return None


def main():
    cache = sys.argv[1]
    sortie = pathlib.Path(sys.argv[2]) if len(sys.argv) > 2 else ICI.parent.parent / "referentiel.json"
    b = Base(cache)
    b.eta(); b.seiko(); b.vostok(); b.releves(); b.daytona(); b.submariner(); b.wikidata(); b.controle()
    if b.erreurs:
        print("\n".join(b.erreurs)); sys.exit(1)
    data = b.json()
    err = D.appliquer(data) + PH.appliquer(data) + DM.appliquer(data)
    if err:
        print("\n".join(err)); sys.exit(1)
    sortie.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")))
    print(f"{sortie} : {len(data['calibres'])} calibres, {len(data['modeles'])} modèles, {len(data['liens'])} liens, "
          f"{len(data['sources'])} sources, {sortie.stat().st_size // 1024} Ko")


if __name__ == "__main__":
    main()

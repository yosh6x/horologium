/* ---------- Référentiel : calibres, modèles de montre et liens (lecture seule) ----------
   Les données viennent de referentiel.json, construit par outils/referentiel/construire.py
   à partir de Wikipédia (CC BY-SA 4.0). Chaque valeur garde sa source, sa révision,
   un extrait et un niveau de confiance. Rien ici n'est modifiable : les fiches
   personnelles restent dans IndexedDB et pointent seulement vers ce référentiel. */
const REF = { data: null, etat: "vide", erreur: null, q: "", vue: "calibres", marque: "" };
const REF_CHAMPS = [
  ["remontage", "Remontage", ""], ["diametre_mm", "Diamètre", "mm"], ["hauteur_mm", "Hauteur", "mm"],
  ["rubis", "Rubis", ""], ["rubis_txt", "Rubis (selon version)", ""], ["frequence_aph", "Fréquence", "A/h"],
  ["reserve_h", "Réserve de marche", "h"], ["precision_s_j", "Précision annoncée", "s/j"],
  ["fonctions", "Fonctions", ""], ["regulateur", "Raquetterie", ""], ["ligne_produit", "Gamme du fabricant", ""],
  ["statut", "Statut", ""], ["particularites_en", "Particularités (texte de la source, en anglais)", ""],
  ["utilise_dans_en", "Utilisé dans (texte de la source, en anglais)", ""], ["fiche_fabricant", "Fiche du fabricant", ""]
];
const REF_MARQUE_CHAMPS = [["pays", "Pays", ""], ["fondation", "Fondation", ""], ["fin", "Fin d'activité", ""], ["siege", "Siège", ""], ["groupe", "Groupe", ""], ["site", "Site officiel", ""]];
const REF_MODELE_CHAMPS = [["debut", "Lancement", ""], ["periode", "Période", ""]];
const REF_LIENS = {
  derive_de: ["Dérivé de", "Calibres dérivés"],
  variante_de: ["Variante de", "Variantes"],
  remplace: ["Remplace", "Remplacé par"],
  copie_de: ["Copie de", "Copies"]
};
const REF_CONF = { probable: ["Probable", "accent"], suppose: ["Supposé", "warn"] };

function refCharger() {
  if (REF.etat === "ok" || REF.etat === "chargement") return;
  REF.etat = "chargement";
  fetch("referentiel.json").then((r) => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
    .then((d) => { REF.data = d; REF.etat = "ok"; scheduleRender(); })
    .catch((e) => { REF.etat = "erreur"; REF.erreur = e.message || String(e); scheduleRender(); });
}
function refAttente() {
  refCharger();
  if (REF.etat === "erreur") return h("div", { class: "banner bad" }, "Le référentiel n'a pas pu être chargé (" + REF.erreur + "). Il se télécharge à la première ouverture avec du réseau, puis reste disponible hors ligne.",
    h("div", { class: "btns", style: "margin-top:8px" }, h("button", { class: "btn small", type: "button", onclick: () => { REF.etat = "vide"; render(false); } }, "Réessayer")));
  return h("p", { class: "empty", text: "Chargement du référentiel…" });
}
const refMarque = (id) => (REF.data.marques[id] || { nom: id }).nom;
const refCalNom = (id) => { const c = REF.data.calibres[id]; return c ? `${refMarque(c.fabricant)} ${c.nom}` : id; };
const refModNom = (id) => { const m = REF.data.modeles[id]; return m ? `${refMarque(m.marque)} ${m.nom}` : id; };
function refVal(f, unite) {
  if (typeof f.v === "number") return f.v.toLocaleString("fr-FR") + (unite ? " " + unite : "");
  return String(f.v) + (unite && !/[a-z]/i.test(String(f.v)) ? " " + unite : "");
}
function refPremier(obj, k) { const a = obj.faits[k]; return a && a.length ? a[0] : null; }
function refResume(c) {
  const p = [];
  const rem = refPremier(c, "remontage"); if (rem) p.push(rem.v);
  const fr = refPremier(c, "frequence_aph"); if (fr) p.push(fr.v.toLocaleString("fr-FR") + " A/h");
  const ru = refPremier(c, "rubis"); if (ru) p.push(ru.v + " rubis");
  const di = refPremier(c, "diametre_mm"); if (di) p.push(String(di.v).replace(".", ",") + " mm");
  return p.join(" · ") || "Peu de données dans les sources";
}
function refSourceBloc(o) {
  const s = REF.data.sources[o.s] || {};
  return h("details", { class: "ref-src" },
    h("summary", null, pill((REF_CONF[o.c] || [o.c])[0], (REF_CONF[o.c] || [, ""])[1]), " ", s.titre || o.s),
    h("div", { class: "ref-src-body" },
      o.x ? h("p", { class: "ref-x", text: o.x.startsWith("Tableau") ? o.x : "« " + o.x + " »" }) : null,
      o.note ? h("p", { class: "note", text: o.note }) : null,
      h("p", { class: "note" }, `${s.revision ? "Révision du" : "Consulté le"} ${fmtDate(s.revision_le)} · ${s.licence || ""} · `,
        s.url ? h("a", { href: s.url, target: "_blank", rel: "noopener" }, "ouvrir la source") : null)));
}
function refFaitsListe(obj, champs) {
  const tous = champs.flatMap(([k]) => obj.faits[k] || []);
  // Une seule source commune (une ligne de tableau, par exemple) : elle s'affiche une fois, sous la liste.
  const cle = (f) => [f.s, f.c, f.x].join("|");
  const unique = tous.length > 1 && tous.every((f) => cle(f) === cle(tous[0]));
  const lignes = [];
  for (const [k, l, u] of champs) {
    const arr = obj.faits[k];
    if (!arr || !arr.length) continue;
    lignes.push(h("div", { class: "ref-fait" },
      h("span", { class: "k", text: l }),
      arr.map((f) => h("div", null, /^https?:\/\//.test(String(f.v)) ? h("a", { class: "v", href: f.v, target: "_blank", rel: "noopener", text: String(f.v).replace(/^https?:\/\/(www\.)?/, "") }) : h("span", { class: "v", text: refVal(f, u) }), unique ? null : refSourceBloc(f)))));
  }
  if (!lignes.length) return h("p", { class: "empty", text: "Aucune caractéristique chiffrée dans les sources retenues." });
  return h("div", { class: "card ref-faits" }, lignes,
    unique ? h("div", { class: "ref-commune" }, h("span", { class: "k", text: "Source de toutes ces valeurs" }), refSourceBloc(tous[0])) : null);
}
function refWikidata(obj) {
  if (!obj.wikidata) return null;
  return h("p", { class: "note" }, "Wikidata : ", h("a", { href: "https://www.wikidata.org/wiki/" + obj.wikidata, target: "_blank", rel: "noopener", text: obj.wikidata }), obj.note_wikidata ? " · " + obj.note_wikidata : "");
}
function refMarqueSection(mid, titre) {
  const m = REF.data.marques[mid];
  if (!m || !m.faits || !Object.keys(m.faits).length) return null;
  return h("section", null, secHead(titre + " · " + m.nom), refFaitsListe(m, REF_MARQUE_CHAMPS), refWikidata(m));
}
function refLiensDe(id) { return REF.data.liens.filter((l) => l.de === id); }
function refLiensVers(id) { return REF.data.liens.filter((l) => l.vers === id); }
function refLienRow(l, cible, libelle) {
  const estModele = cible.startsWith("mod-");
  return h("div", { class: "ref-lien" },
    rowBtn({ onclick: () => push({ t: estModele ? "refmod" : "refcal", id: cible }), title: estModele ? refModNom(cible) : refCalNom(cible), sub: [libelle, l.periode].filter(Boolean).join(" · ") }),
    refSourceBloc(l));
}

/* Calibres reliés à un modèle (liens « équipé de »). */
function refEquipe(id) { return refLiensDe(id).filter((l) => l.type === "equipe" && REF.data.calibres[l.vers]); }
/* Mouvement d'un modèle, sans rien inventer :
   - « direct » : une source nomme le calibre de ce modèle ;
   - « references » : le calibre est documenté pour des références de la famille ;
   - « famille » : le calibre est documenté pour la famille, pas pour cette référence ;
   - « inconnu » : aucune source retenue ne le nomme. */
function refMouvementDe(id) {
  const d = REF.data, m = d.modeles[id];
  const direct = refEquipe(id);
  if (direct.length) return { cas: "direct", liens: direct };
  const enfants = Object.keys(d.modeles).filter((k) => d.modeles[k].parent === id && refEquipe(k).length);
  if (enfants.length) return { cas: "references", enfants };
  if (m && m.parent && refEquipe(m.parent).length) return { cas: "famille", liens: refEquipe(m.parent) };
  return { cas: "inconnu" };
}
function refMouvementResume(id) {
  const mv = refMouvementDe(id), d = REF.data;
  const noms = (ls) => [...new Set(ls.map((l) => refCalNom(l.vers)))].join(", ");
  if (mv.cas === "direct") return "Mouvement " + noms(mv.liens);
  if (mv.cas === "references") return "Mouvement selon la référence (" + mv.enfants.length + ")";
  if (mv.cas === "famille") return "Mouvement de la famille : " + noms(mv.liens) + " (non confirmé pour cette référence)";
  return "Mouvement non documenté";
}

function viewReferentiel() {
  if (REF.etat !== "ok") return ["Montres de référence", [refAttente()]];
  const d = REF.data;
  const box = h("div");
  const fill = () => {
    const q = REF.q.trim().toLowerCase();
    const items = Object.entries(d.modeles)
      .filter(([, m]) => !REF.marque || m.marque === REF.marque)
      .filter(([id, m]) => {
        if (!q) return true;
        // la recherche porte aussi sur le mouvement : « 7750 » trouve les montres qui l'utilisent
        const cals = refEquipe(id).map((l) => refCalNom(l.vers));
        return [refMarque(m.marque), m.nom, ...cals].join(" ").toLowerCase().includes(q);
      })
      .sort((a, b) => refModNom(a[0]).localeCompare(refModNom(b[0]), "fr", { numeric: true }))
      .map(([id, m]) => rowBtn({ onclick: () => push({ t: "refmod", id }), lead: refVignette(m) || h("span", { class: "thumb-ph" }, icon("watch")), title: refModNom(id), sub: refMouvementResume(id) }));
    box.replaceChildren(listOrEmpty(items, q ? "Aucune montre ne correspond à cette recherche." : "Aucune montre pour cette marque."));
  };
  fill();
  const search = h("input", { class: "search", type: "search", placeholder: "Chercher : Submariner, Speedmaster, 7750…", value: REF.q, "aria-label": "Chercher une montre" });
  search.addEventListener("input", () => { REF.q = search.value; fill(); });
  const marques = [...new Set(Object.values(d.modeles).map((x) => x.marque))].sort((a, b) => refMarque(a).localeCompare(refMarque(b)));
  const sel = h("select", { class: "search", "aria-label": "Filtrer par marque" }, h("option", { value: "", text: "Toutes les marques" }), marques.map((m) => h("option", { value: m, text: refMarque(m), selected: REF.marque === m })));
  sel.addEventListener("change", () => { REF.marque = sel.value; fill(); });
  const nbMod = Object.keys(d.modeles).length;
  const nbDoc = Object.keys(d.modeles).filter((k) => ["direct", "references"].includes(refMouvementDe(k).cas)).length;
  return ["Montres de référence", [
    h("section", null,
      h("p", { class: "eyebrow", text: "Base de référence, en lecture seule" }),
      h("h1", { text: `${nbMod} montres` }),
      h("p", { class: "muted", text: `Chaque fiche contient la fiche de son mouvement. Mouvement nommé par une source : ${nbDoc} sur ${nbMod}. Chaque valeur cite sa source.` })),
    h("section", null, search, sel,
      h("div", { class: "btns", style: "margin:0 0 10px" }, h("button", { class: "chip-btn", type: "button", onclick: () => {
        const docs = Object.keys(d.modeles).filter((k) => refMouvementDe(k).cas === "direct");
        push({ t: "refmod", id: docs[Math.floor(Math.random() * docs.length)] });
      } }, "Une montre au hasard")),
      box),
    h("section", null,
      h("div", { class: "list" },
        rowBtn({ onclick: () => push({ t: "refcals" }), title: `Bibliothèque des calibres (${Object.keys(d.calibres).length})`, sub: "Tableau triable : fréquence, réserve, diamètre, rubis" }),
        rowBtn({ onclick: () => push({ t: "refcmp", a: null, b: null }), title: "Comparer deux calibres", sub: "Côte à côte, valeur par valeur" }),
        rowBtn({ onclick: () => push({ t: "refsrc" }), title: "Sources et licence", sub: `${Object.keys(d.sources).length} articles · Wikipédia, Wikidata, Wikimedia Commons · base du ${fmtDate(d.genere_le)}` })))
  ]];
}

/* Bibliothèque : tous les calibres dans un seul tableau triable (accès secondaire : le catalogue part des montres).
   Toucher un en-tête trie la colonne, le retoucher inverse l'ordre ; les cases sans source restent vides et vont à la fin. */
const REF_COLONNES = [
  ["nom", "Calibre", null], ["frequence_aph", "Fréq.", "A/h"], ["reserve_h", "Réserve", "h"],
  ["diametre_mm", "Ø", "mm"], ["rubis", "Rubis", ""], ["montres", "Montres", ""]
];
function viewRefCalibres() {
  if (REF.etat !== "ok") return ["Bibliothèque", [refAttente()]];
  const d = REF.data;
  REF.tri = REF.tri || { col: "nom", sens: 1 };
  REF.rem = REF.rem || "";
  const nbM = (id) => refLiensVers(id).filter((l) => l.type === "equipe").length;
  const cle = (id, col) => {
    if (col === "nom") return refCalNom(id);
    if (col === "montres") return nbM(id);
    const f = refPremier(d.calibres[id], col);
    return f && typeof f.v === "number" ? f.v : null;
  };
  const box = h("div");
  const fill = () => {
    const q = (REF.qcal || "").trim().toLowerCase();
    const { col, sens } = REF.tri;
    const ids = Object.keys(d.calibres)
      .filter((id) => { const c = d.calibres[id]; return !q || [refMarque(c.fabricant), c.nom, ...(c.alias || [])].join(" ").toLowerCase().includes(q); })
      .filter((id) => { if (!REF.rem) return true; const f = refPremier(d.calibres[id], "remontage"); return REF.rem === "?" ? !f : f && f.v === REF.rem; })
      .sort((x, y) => {
        const a = cle(x, col), b = cle(y, col);
        if (a == null && b == null) return refCalNom(x).localeCompare(refCalNom(y), "fr", { numeric: true });
        if (a == null) return 1; if (b == null) return -1;
        return (typeof a === "string" ? a.localeCompare(b, "fr", { numeric: true }) : a - b) * sens || refCalNom(x).localeCompare(refCalNom(y), "fr", { numeric: true });
      });
    const entete = h("tr", null, REF_COLONNES.map(([k, l, u]) => h("th", { scope: "col", "aria-sort": col === k ? (sens > 0 ? "ascending" : "descending") : null },
      h("button", { type: "button", class: "tri", onclick: () => { REF.tri = { col: k, sens: col === k ? -sens : (k === "nom" ? 1 : -1) }; fill(); } },
        l, u ? h("small", { text: " " + u }) : null, col === k ? (sens > 0 ? " ▲" : " ▼") : ""))));
    const corps = ids.map((id) => {
      const c = d.calibres[id];
      return h("tr", null,
        h("th", { scope: "row" }, h("button", { type: "button", class: "lien", onclick: () => push({ t: "refcal", id }) },
          h("span", { class: "cal-tbl-m", text: refMarque(c.fabricant) }), h("span", { text: c.nom }))),
        REF_COLONNES.slice(1).map(([k]) => { const v = cle(id, k); return h("td", { class: "num" + (v == null || v === 0 ? " vide" : "") }, v == null ? "—" : v === 0 && k === "montres" ? "—" : refNombre(v)); }));
    });
    box.replaceChildren(h("p", { class: "note", text: `${ids.length} calibre${ids.length > 1 ? "s" : ""}. « — » : aucune source retenue ne donne la valeur.` }),
      ids.length ? h("div", { class: "tbl-scroll" }, h("table", { class: "cal-tbl" }, h("thead", null, entete), h("tbody", null, corps)))
        : h("p", { class: "empty", text: "Aucun calibre ne correspond." }));
  };
  fill();
  const search = h("input", { class: "search", type: "search", placeholder: "Chercher : 2824, 7750, Seiko 7S26…", value: REF.qcal || "", "aria-label": "Chercher un calibre" });
  search.addEventListener("input", () => { REF.qcal = search.value; fill(); });
  const filtres = [["", "Tous"], ["automatique", "Automatique"], ["manuel", "Manuel"], ["quartz", "Quartz"], ["?", "Non sourcé"]];
  const puces = h("div", { class: "cal-filtres", role: "group", "aria-label": "Remontage" }, filtres.map(([v, l]) =>
    h("button", { type: "button", class: "chip-btn", "aria-pressed": REF.rem === v ? "true" : "false", onclick: () => { REF.rem = v; render(false); } }, l)));
  return ["Bibliothèque", [
    h("section", null, h("p", { class: "eyebrow", text: "Base de référence" }), h("h1", { text: "Bibliothèque des calibres" }),
      h("p", { class: "muted", text: "Tous les calibres dans un tableau : touchez un en-tête pour trier, un nom pour ouvrir la fiche. Les montres restent l'entrée principale du catalogue." }),
      h("div", { class: "btns", style: "margin-top:8px" }, h("button", { class: "chip-btn", type: "button", onclick: () => push({ t: "refcmp", a: null, b: null }) }, "Comparer deux calibres…"))),
    h("section", null, search, puces, box)
  ]];
}

/* ---------- Fiche calibre (présentation inspirée des fiches de calibremovements.com) ----------
   En-tête (fabricant, numéro, ligne de synthèse), sélecteur quand la montre a eu plusieurs
   mouvements, bandeau de caractéristiques chiffrées en tuiles, photos de référence, fonctions,
   lignée, documents, puis références numérotées. Chaque valeur porte l'appel de sa référence
   et sa confiance ; une valeur absente des sources s'affiche « non sourcé », jamais complétée. */
const REF_TUILES = [
  ["remontage", "Remontage", ""], ["frequence_aph", "Fréquence", "A/h"], ["reserve_h", "Réserve de marche", "h"],
  ["diametre_mm", "Diamètre", "mm"], ["hauteur_mm", "Hauteur", "mm"], ["rubis", "Rubis", ""]
];
const REF_DETAILS = [
  ["fonctions", "Fonctions"], ["rubis_txt", "Rubis selon la version"], ["precision_s_j", "Précision annoncée", "s/j"],
  ["regulateur", "Raquetterie"], ["ligne_produit", "Gamme du fabricant"], ["statut", "Statut"],
  ["particularites_en", "Particularités (texte de la source, en anglais)"], ["utilise_dans_en", "Utilisé dans (texte de la source, en anglais)"],
  ["fiche_fabricant", "Fiche du fabricant"]
];
let refFicheSeq = 0;
const refNombre = (n, dec) => Number(n).toLocaleString("fr-FR", { maximumFractionDigits: dec == null ? 2 : dec });
/* Conversions de calcul (pas des données) : elles sont signalées comme telles. */
function refConversion(k, v) {
  if (typeof v !== "number") return null;
  if (k === "frequence_aph") return refNombre(v / 7200) + " Hz (calcul : A/h ÷ 7 200)";
  if (k === "diametre_mm") return "≈ " + refNombre(v / 2.2558, 1) + " lignes (calcul : mm ÷ 2,2558)";
  return null;
}
/* Appels de références : une référence = une source + un extrait + une confiance. */
function refAppels() {
  const liste = [], index = new Map(), pre = "rf" + (++refFicheSeq) + "-";
  const appel = (f) => {
    const cle = [f.s, f.x, f.c, f.note].join("|");
    if (!index.has(cle)) { index.set(cle, liste.length + 1); liste.push(f); }
    const n = index.get(cle);
    return h("a", { class: "cal-appel", href: "#" + pre + n, title: "Voir la référence " + n, onclick: (e) => {
      e.preventDefault();
      const cible = document.getElementById(pre + n);
      if (cible) { cible.open = true; cible.scrollIntoView({ behavior: "smooth", block: "center" }); cible.classList.add("flash"); setTimeout(() => cible.classList.remove("flash"), 1200); }
    } }, "[" + n + "]");
  };
  const bloc = () => liste.length ? h("section", null, h("h3", { class: "cal-h", text: `Références (${liste.length})` }),
    h("ol", { class: "cal-refs" }, liste.map((f, i) => {
      const s = REF.data.sources[f.s] || {};
      return h("li", null, h("details", { id: pre + (i + 1), class: "cal-ref" },
        h("summary", null, h("span", { class: "cal-ref-n", text: i + 1 }), h("span", { class: "grow", text: s.titre || f.s }), pill((REF_CONF[f.c] || [f.c])[0], (REF_CONF[f.c] || [, ""])[1])),
        h("div", { class: "ref-src-body" },
          f.x ? h("p", { class: "ref-x", text: f.x.startsWith("Tableau") || f.x.startsWith("Wikidata") ? f.x : "« " + f.x + " »" }) : null,
          f.note ? h("p", { class: "note", text: f.note }) : null,
          h("p", { class: "note" }, `${s.revision ? "Révision du" : "Consulté le"} ${fmtDate(s.revision_le)} · ${s.licence || ""} · `,
            s.url ? h("a", { href: s.url, target: "_blank", rel: "noopener" }, "ouvrir la source") : null))));
    }))) : null;
  return { appel, bloc };
}
function refPoint(c) { return h("span", { class: "cal-conf " + ((REF_CONF[c] || [, ""])[1] || ""), title: (REF_CONF[c] || [c])[0] }); }
function refTuiles(c, appel) {
  return h("div", { class: "cal-specs" }, REF_TUILES.map(([k, l, u]) => {
    const arr = c.faits[k] || [];
    if (!arr.length) return h("div", { class: "cal-spec vide" }, h("span", { class: "cal-spec-k", text: l }), h("span", { class: "cal-spec-v", text: "—" }), h("span", { class: "cal-spec-s", text: "non sourcé" }));
    return h("div", { class: "cal-spec" }, h("span", { class: "cal-spec-k", text: l }),
      arr.map((f) => [
        h("span", { class: "cal-spec-v" + (typeof f.v === "number" ? "" : " txt") }, typeof f.v === "number" ? refNombre(f.v) : String(f.v), u && typeof f.v === "number" ? h("small", { text: " " + u }) : null, " ", appel(f), refPoint(f.c)),
        refConversion(k, f.v) ? h("span", { class: "cal-spec-s", text: refConversion(k, f.v) }) : null]));
  }));
}
function refDetailsListe(c, appel) {
  const lignes = REF_DETAILS.filter(([k]) => (c.faits[k] || []).length).map(([k, l, u]) => h("div", { class: "cal-kv" },
    h("span", { class: "k", text: l }),
    c.faits[k].map((f) => h("span", { class: "v" },
      /^https?:\/\//.test(String(f.v)) ? h("a", { href: f.v, target: "_blank", rel: "noopener", text: String(f.v).replace(/^https?:\/\/(www\.)?/, "") }) : refVal(f, u),
      " ", appel(f), refPoint(f.c)))));
  return lignes.length ? h("section", null, h("h3", { class: "cal-h", text: "Fonctions et particularités" }), h("div", { class: "cal-kvs" }, lignes)) : null;
}
/* Lignée : ce dont le calibre dérive, au-dessus ; ce qui en dérive, au-dessous. */
function refLignee(cid, appel) {
  const amont = refLiensDe(cid).filter((x) => x.type !== "equipe").map((x) => [x, x.vers, REF_LIENS[x.type] ? REF_LIENS[x.type][0] : x.type]);
  const aval = refLiensVers(cid).filter((x) => x.type !== "equipe").map((x) => [x, x.de, REF_LIENS[x.type] ? REF_LIENS[x.type][1] : x.type]);
  if (!amont.length && !aval.length) return null;
  const etape = ([l, cible, lib]) => h("li", { class: "cal-et" },
    h("button", { type: "button", class: "cal-et-b", onclick: () => push({ t: "refcal", id: cible }) },
      h("span", { class: "cal-et-l", text: lib }), h("span", { class: "cal-et-n", text: refCalNom(cible) })),
    h("span", { class: "cal-et-a" }, appel(l), refPoint(l.c)));
  return h("section", null, h("h3", { class: "cal-h", text: "Lignée" }),
    h("ol", { class: "cal-lignee" }, amont.map(etape),
      h("li", { class: "cal-et ici" }, h("span", { class: "cal-et-b" }, h("span", { class: "cal-et-l", text: "Ce calibre" }), h("span", { class: "cal-et-n", text: refCalNom(cid) }))),
      aval.map(etape)));
}
/* La fiche calibre complète. opts : contexte (ligne au-dessus du nom), lienMontre (lien « équipe » à citer),
   selecteur (nœud à placer sous l'en-tête), integree (dans une fiche montre : lien vers la fiche seule). */
function refFicheCalibre(cid, opts) {
  opts = opts || {};
  const c = REF.data.calibres[cid];
  const { appel, bloc } = refAppels();
  const nbMontres = refLiensVers(cid).filter((l) => l.type === "equipe").length;
  const tete = h("div", { class: "cal-tete" },
    h("p", { class: "cal-ctx" }, opts.contexte || "Calibre", opts.lienMontre ? [" ", appel(opts.lienMontre), refPoint(opts.lienMontre.c)] : null),
    h("p", { class: "cal-marque", text: refMarque(c.fabricant) }),
    h("h2", { class: "cal-nom", text: c.nom }),
    h("p", { class: "cal-ligne", text: refResume(c) }),
    c.alias && c.alias.length ? h("p", { class: "cal-ctx", text: "Aussi appelé " + c.alias.join(", ") }) : null,
    opts.selecteur || null,
    h("div", { class: "cal-actions" },
      opts.integree ? h("button", { class: "chip-btn", type: "button", onclick: () => push({ t: "refcal", id: cid }) }, "Fiche seule", nbMontres > 1 ? ` · ${nbMontres} montres` : "") : null,
      h("button", { class: "chip-btn", type: "button", onclick: () => push({ t: "refcmp", a: cid, b: null }) }, "Comparer avec…")));
  return h("article", { class: "cal" }, tete,
    refTuiles(c, appel),
    h("section", null, h("h3", { class: "cal-h", text: "Vue éclatée et démontage" }), refVue3D(cid, appel)),
    c.photos && c.photos.length ? h("details", { class: "cal-pli", open: "" }, h("summary", null, `Photos de référence (${c.photos.length})`), refPhotos(c.photos, "Photo d'un " + refCalNom(cid))) : null,
    refDetailsListe(c, appel),
    refLignee(cid, appel),
    refDocumentsSection(c),
    bloc(),
    c.wikidata ? refWikidata(c) : null,
    h("p", { class: "note cal-avert", text: "Valeurs relevées dans les sources citées, pour la version du calibre qu'elles décrivent. « Probable » : affirmé par une source encyclopédique, non vérifié sur pièce. Une case « non sourcé » n'est jamais complétée de mémoire." }));
}
/* Sélecteur de mouvement quand les sources en nomment plusieurs pour la montre (selon la période ou la version). */
function refSelecteur(id, liens) {
  if (liens.length < 2) return null;
  REF.choixMvt = REF.choixMvt || {};
  const actif = Math.min(REF.choixMvt[id] || 0, liens.length - 1);
  return h("div", { class: "cal-choix", role: "tablist", "aria-label": "Mouvements de cette montre" }, liens.map((l, i) =>
    h("button", { type: "button", role: "tab", class: "cal-choix-b", "aria-selected": i === actif ? "true" : "false", onclick: () => { REF.choixMvt[id] = i; render(false); } },
      h("span", { class: "cal-choix-n", text: refCalNom(l.vers) }), l.periode ? h("span", { class: "cal-choix-p", text: l.periode }) : null)));
}
function refMouvementFiche(id, liens, contexte) {
  const d = REF.data, marque = d.modeles[id].marque;
  REF.choixMvt = REF.choixMvt || {};
  const l = liens[Math.min(REF.choixMvt[id] || 0, liens.length - 1)];
  const c = d.calibres[l.vers];
  return [
    refFicheCalibre(l.vers, {
      contexte: [contexte + (liens.length > 1 ? ` (${liens.length} selon les sources)` : ""), l.periode].filter(Boolean).join(" · "),
      lienMontre: l, selecteur: refSelecteur(id, liens), integree: true }),
    c.fabricant !== marque ? refMarqueSection(c.fabricant, "Fabricant du mouvement") : null];
}
function refSectionMouvement(id) {
  REF.ficheMontre = id;
  const mv = refMouvementDe(id), d = REF.data;
  if (mv.cas === "direct") return h("section", null, refMouvementFiche(id, mv.liens, "Mouvement de cette montre"));
  if (mv.cas === "references") {
    return h("section", null, secHead("Mouvement"),
      h("p", { class: "note", text: "Les sources ne nomment pas un mouvement unique pour toute la famille : il dépend de la référence. Touchez une référence pour voir la fiche de son mouvement." }),
      h("div", { class: "list" }, mv.enfants.map((k) => rowBtn({ onclick: () => push({ t: "refmod", id: k }), lead: refVignette(d.modeles[k]), title: d.modeles[k].nom, sub: refMouvementResume(k) }))));
  }
  if (mv.cas === "famille") {
    const p = d.modeles[id].parent;
    return h("section", null,
      h("div", { class: "banner warn", style: "margin-bottom:10px" }, `Aucune source ne nomme le mouvement de cette référence. Ci-dessous, ce que les sources documentent pour la famille ${refModNom(p)} : à vérifier sur la montre.`),
      refMouvementFiche(id, mv.liens, "Mouvement documenté pour la famille"));
  }
  return h("section", null, secHead("Mouvement"),
    h("div", { class: "card" },
      h("p", { text: "Mouvement non documenté." }),
      h("p", { class: "note", text: "Aucune des sources retenues (Wikipédia, Wikidata) ne nomme le calibre de cette montre. Rien n'est affiché de mémoire. Pour le connaître : lire le calibre gravé sur la platine fond ouvert, ou ouvrir un dossier dans l'espace Identifier." })));
}

function viewRefCalibre(id) {
  if (REF.etat !== "ok") return ["Calibre", [refAttente()]];
  const c = REF.data.calibres[id];
  if (!c) return ["Calibre", [h("p", { class: "empty", text: "Ce calibre n'est pas dans le référentiel." })]];
  const montes = refLiensVers(id).filter((l) => l.type === "equipe");
  return [refCalNom(id), [
    h("section", null, refFicheCalibre(id, { contexte: "Calibre · fiche seule" })),
    h("section", null, secHead(`Monté dans${montes.length ? " (" + montes.length + ")" : ""}`),
      montes.length ? montes.map((l) => refLienRow(l, l.de, "Montre")) : h("p", { class: "empty", text: "Aucune montre documentée par les sources retenues." })),
    refMarqueSection(c.fabricant, "Fabricant")
  ]];
}

/* Comparer deux calibres, côte à côte, sur les mêmes lignes. */
function viewRefComparer(a, b) {
  if (REF.etat !== "ok") return ["Comparer", [refAttente()]];
  const d = REF.data;
  const ids = Object.keys(d.calibres).sort((x, y) => refCalNom(x).localeCompare(refCalNom(y), "fr", { numeric: true }));
  const choix = (val, cote) => {
    const sel = h("select", { class: "search", "aria-label": "Calibre " + cote }, h("option", { value: "", text: "Choisir un calibre…" }),
      ids.map((k) => h("option", { value: k, text: refCalNom(k), selected: k === val })));
    sel.addEventListener("change", () => { const cur = S.stack[S.stack.length - 1]; cur[cote] = sel.value || null; render(false); });
    return sel;
  };
  const val = (cid, k, u) => {
    const arr = cid ? d.calibres[cid].faits[k] || [] : [];
    if (!cid) return h("td", { class: "vide", text: "" });
    if (!arr.length) return h("td", { class: "vide", text: "non sourcé" });
    return h("td", null, arr.map((f) => h("div", null, refVal(f, u), refPoint(f.c))));
  };
  const aDes = (cid, k) => cid && (d.calibres[cid].faits[k] || []).length;
  // une ligne vide des deux côtés n'apprend rien : elle n'est pas affichée
  const lignes = [...REF_TUILES, ...REF_DETAILS.filter(([k]) => !/_en$|fiche_fabricant/.test(k))].filter(([k]) => aDes(a, k) || aDes(b, k)).map(([k, l, u]) => {
    const va = a ? JSON.stringify((d.calibres[a].faits[k] || []).map((f) => f.v)) : "", vb = b ? JSON.stringify((d.calibres[b].faits[k] || []).map((f) => f.v)) : "";
    const diff = a && b && va !== vb && va !== "[]" && vb !== "[]";
    return h("tr", { class: diff ? "diff" : null }, h("th", { scope: "row", text: l }), val(a, k, u), val(b, k, u));
  });
  const ouvrir = (cid) => cid ? h("button", { class: "chip-btn", type: "button", onclick: () => push({ t: "refcal", id: cid }) }, "Fiche " + refCalNom(cid)) : null;
  return ["Comparer", [
    h("section", null, h("p", { class: "eyebrow", text: "Base de référence" }), h("h1", { text: "Comparer deux calibres" }),
      h("p", { class: "muted", text: "Les lignes surlignées diffèrent d'un calibre à l'autre. Chaque valeur garde sa source dans la fiche du calibre." })),
    h("section", null, h("div", { class: "cmp-choix" }, choix(a, "a"), choix(b, "b"))),
    h("section", null, h("div", { class: "tbl-scroll" }, h("table", { class: "cal-tbl cmp" },
      h("thead", null, h("tr", null, h("th", { text: "" }), h("th", { text: a ? refCalNom(a) : "—" }), h("th", { text: b ? refCalNom(b) : "—" }))),
      h("tbody", null, lignes))),
      h("div", { class: "btns", style: "margin-top:10px" }, ouvrir(a), ouvrir(b)))
  ]];
}

function viewRefModele(id) {
  if (REF.etat !== "ok") return ["Modèle", [refAttente()]];
  const m = REF.data.modeles[id];
  if (!m) return ["Modèle", [h("p", { class: "empty", text: "Ce modèle n'est pas dans le référentiel." })]];
  const enfants = Object.entries(REF.data.modeles).filter(([, x]) => x.parent === id).sort((a, b) => a[1].nom.localeCompare(b[1].nom, "fr", { numeric: true }));
  return [m.nom, [
    h("section", null,
      h("p", { class: "eyebrow", text: (m.parent ? "Montre · référence" : "Montre") + " · " + refMarque(m.marque) }),
      h("h1", { text: refModNom(id) }),
      m.parent ? h("div", { class: "list" }, rowBtn({ onclick: () => push({ t: "refmod", id: m.parent }), title: refModNom(m.parent), sub: "Famille" })) : null,
      refWikidata(m)),
    refPhotos(m.photos, refModNom(id)),
    refSectionMouvement(id),
    Object.keys(m.faits).length ? h("section", null, secHead("Repères"), refFaitsListe(m, REF_MODELE_CHAMPS)) : null,
    enfants.length ? h("section", null, secHead(`Références (${enfants.length})`), h("div", { class: "list" }, enfants.map(([eid]) =>
      rowBtn({ onclick: () => push({ t: "refmod", id: eid }), lead: refVignette(REF.data.modeles[eid]), title: REF.data.modeles[eid].nom, sub: refMouvementResume(eid) })))) : null,
    refMarqueSection(m.marque, "Marque"),
    h("section", null, secHead("Sources"), h("div", { class: "list" }, m.sources.map((s) => refSourceBloc({ s, c: "probable" }))))
  ]];
}

/* Photos libres de Wikimedia Commons : vignette chargée depuis upload.wikimedia.org ou thumb.wikimedia.org puis gardée
   en cache par le service worker. Auteur, licence et page Commons sont toujours affichés. */
function refPhotos(photos, alt) {
  if (!photos || !photos.length) return null;
  return h("section", null, h("div", { class: "ref-photos" }, photos.map((p) => {
    const img = h("img", { src: p.vignette, alt: alt, loading: "lazy", referrerpolicy: "no-referrer" });
    const fig = h("figure", { class: "ref-photo" }, img,
      h("figcaption", null,
        h("span", { text: `Photo : ${p.auteur} · ` }),
        p.licence_url ? h("a", { href: p.licence_url, target: "_blank", rel: "noopener", text: p.licence }) : p.licence,
        " · ", h("a", { href: p.page, target: "_blank", rel: "noopener", text: "Wikimedia Commons" }),
        h("span", { class: "ref-photo-origine", text: p.origine })));
    img.addEventListener("error", () => img.replaceWith(h("div", { class: "ref-photo-hs", text: "Photo indisponible pour l'instant : pas de réseau, ou Wikimedia ne répond pas. Une fois affichée, elle reste disponible hors ligne." })));
    return fig;
  })));
}
function refVignette(x) {
  const p = x.photos && x.photos[0];
  if (!p) return null;
  const img = h("img", { class: "thumb", src: p.vignette, alt: "", loading: "lazy", referrerpolicy: "no-referrer" });
  img.addEventListener("error", () => img.replaceWith(h("span", { class: "thumb-ph" }, icon("watch"))));
  return img;
}

/* Documents techniques : liens vers les PDF publiés par le fabricant ou par un fournisseur
   de fournitures. Aucun PDF n'est copié dans l'application (documents sous copyright). */
const REF_DOC_NIVEAU = { fabricant: ["Site du fabricant", "accent"], fournisseur: ["Copie chez un fournisseur", "warn"] };
function refDocumentsSection(c) {
  const docs = c.documents || [];
  const corps = docs.length
    ? h("div", { class: "list" }, docs.map((d) => h("a", { class: "row", href: d.url, target: "_blank", rel: "noopener" },
        h("span", { class: "grow" },
          h("span", { class: "ttl", text: d.titre }),
          h("span", { class: "sub", text: [d.editeur, d.type, d.edition, d.langues, "chez " + d.hebergeur, "lien vérifié le " + fmtDate(d.verifie_le)].filter(Boolean).join(" · ") }),
          d.note ? h("span", { class: "sub", text: d.note }) : null),
        pill(...(REF_DOC_NIVEAU[d.niveau] || [d.niveau, ""])))))
    : h("p", { class: "empty", text: "Aucun document technique public connu pour ce calibre (fabricant ou fournisseur)." });
  return h("section", null, secHead(`Documents techniques${docs.length ? " (" + docs.length + ")" : ""}`), corps,
    docs.length ? h("p", { class: "note", text: "Documents du fabricant, protégés par le droit d'auteur : ils s'ouvrent sur le site qui les publie (réseau nécessaire). Enregistrez le PDF sur le téléphone pour l'avoir à l'établi." }) : null);
}

function viewRefSources() {
  if (REF.etat !== "ok") return ["Sources", [refAttente()]];
  const d = REF.data;
  return ["Sources", [
    h("section", null, h("h1", { text: "Sources et licence" }), h("p", { text: d.licence })),
    h("section", null, h("div", { class: "card" }, h("dl", { class: "dl" }, Object.entries(d.confiance || {}).map(([k, v]) => [h("dt", { text: (REF_CONF[k] || [k])[0] }), h("dd", { text: v })])))),
    h("section", null, secHead(`Sources utilisées (${Object.keys(d.sources).length})`),
      h("div", { class: "list" }, Object.values(d.sources).map((s) => h("a", { class: "row", href: s.url, target: "_blank", rel: "noopener" },
        h("span", { class: "grow" }, h("span", { class: "ttl", text: s.titre }), h("span", { class: "sub", text: `${s.revision ? "Révision " + s.revision + " du " : "Consulté le "}${fmtDate(s.revision_le)} · ${s.licence}` })))))),
    h("p", { class: "note", text: "Pour corriger ou compléter une donnée, il faut une source réutilisable : le référentiel ne contient rien de saisi de mémoire." })
  ]];
}

/* Calibre du référentiel correspondant à la saisie d'une fiche personnelle (fabricant + référence). */
function refCalibrePourMontre(m) {
  if (REF.etat !== "ok") return [];
  const ref = faitRetenu(m, "calibre_reference"), fab = faitRetenu(m, "calibre_fabricant");
  return refCalibresPour(ref && ref.valeur, fab && fab.valeur);
}
/* Calibres du référentiel qui portent cette référence (et ce fabricant s'il est donné). */
function refCalibresPour(refValeur, fabValeur) {
  if (REF.etat !== "ok" || !refValeur) return [];
  const simple = (s) => String(s || "").toLowerCase().replace(/^(cal\.?|calibre|caliber)\s*/, "").replace(/[\s.\-]/g, "");
  const r = simple(refValeur), f = fabValeur ? String(fabValeur).toLowerCase() : "";
  return Object.entries(REF.data.calibres).filter(([, c]) => {
    const noms = [c.nom, ...(c.alias || []).map((a) => a.replace(/^\S+\s/, ""))].map(simple);
    if (!noms.some((n) => n === r || n.split("(")[0] === r)) return false;
    if (!f) return true;
    const fm = refMarque(c.fabricant).toLowerCase();
    return fm.includes(f) || f.includes(fm) || (c.alias || []).some((a) => a.toLowerCase().startsWith(f));
  }).map(([id]) => id);
}
function refBlocMontre(m) {
  refCharger();
  const ids = refCalibrePourMontre(m);
  if (!ids.length) return null;
  return h("div", { class: "list", style: "margin-top:10px" }, ids.map((id) => rowBtn({ onclick: () => push({ t: "refcal", id }), title: "Fiche de référence : " + refCalNom(id), sub: refResume(REF.data.calibres[id]) })));
}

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
    h("section", null, search, sel, box),
    h("section", null,
      h("div", { class: "list" },
        rowBtn({ onclick: () => push({ t: "refcals" }), title: `Tous les mouvements (${Object.keys(d.calibres).length})`, sub: "Y compris ceux qu'aucune source ne relie encore à une montre" }),
        rowBtn({ onclick: () => push({ t: "refsrc" }), title: "Sources et licence", sub: `${Object.keys(d.sources).length} articles · Wikipédia, Wikidata, Wikimedia Commons · base du ${fmtDate(d.genere_le)}` })))
  ]];
}

/* Liste de tous les calibres (accès secondaire : le catalogue part des montres). */
function viewRefCalibres() {
  if (REF.etat !== "ok") return ["Mouvements", [refAttente()]];
  const d = REF.data;
  const box = h("div");
  const fill = () => {
    const q = (REF.qcal || "").trim().toLowerCase();
    const items = Object.entries(d.calibres)
      .filter(([, c]) => !q || [refMarque(c.fabricant), c.nom, ...(c.alias || [])].join(" ").toLowerCase().includes(q))
      .sort((a, b) => refCalNom(a[0]).localeCompare(refCalNom(b[0]), "fr", { numeric: true }))
      .map(([id, c]) => {
        const n = refLiensVers(id).filter((l) => l.type === "equipe").length;
        return rowBtn({ onclick: () => push({ t: "refcal", id }), lead: refVignette(c), title: refCalNom(id), sub: [refResume(c), n ? `dans ${n} montre${n > 1 ? "s" : ""}` : "aucune montre reliée"].join(" · ") });
      });
    box.replaceChildren(listOrEmpty(items, "Aucun mouvement ne correspond à cette recherche."));
  };
  fill();
  const search = h("input", { class: "search", type: "search", placeholder: "Chercher : 2824, 7750, Seiko 7S26…", value: REF.qcal || "", "aria-label": "Chercher un mouvement" });
  search.addEventListener("input", () => { REF.qcal = search.value; fill(); });
  return ["Mouvements", [
    h("section", null, h("p", { class: "eyebrow", text: "Base de référence" }), h("h1", { text: "Tous les mouvements" }),
      h("p", { class: "muted", text: "Pour retrouver un calibre seul. Les montres restent l'entrée principale du catalogue." })),
    h("section", null, search, box)
  ]];
}

/* Fiche du mouvement, intégrée à la fiche montre. */
function refFicheMouvement(l, titre, ouvert, marqueMontre) {
  const cid = l.vers, c = REF.data.calibres[cid];
  const liensCal = [...refLiensDe(cid).filter((x) => x.type !== "equipe").map((x) => [x, x.vers, REF_LIENS[x.type] ? REF_LIENS[x.type][0] : x.type]),
    ...refLiensVers(cid).filter((x) => x.type !== "equipe").map((x) => [x, x.de, REF_LIENS[x.type] ? REF_LIENS[x.type][1] : x.type])];
  return h("details", { class: "ref-mvt", open: ouvert ? "" : null },
    h("summary", null,
      h("span", { class: "grow" },
        h("span", { class: "ref-mvt-t", text: titre }),
        h("span", { class: "ref-mvt-nom", text: refCalNom(cid) }),
        h("span", { class: "sub", text: [l.periode, refResume(c)].filter(Boolean).join(" · ") }))),
    h("div", { class: "ref-mvt-corps" },
      h("div", { class: "ref-commune" }, h("span", { class: "k", text: marqueMontre && l.de !== REF.ficheMontre ? "Source : ce mouvement équipe la famille" : "Source : ce mouvement équipe cette montre" }), refSourceBloc(l)),
      refPhotos(c.photos, "Photo d'un " + refCalNom(cid)),
      h("h3", { class: "ref-mvt-h", text: "Caractéristiques" }), refFaitsListe(c, REF_CHAMPS),
      refDocumentsSection(c),
      liensCal.length ? h("div", null, h("h3", { class: "ref-mvt-h", text: "Liens avec d'autres calibres" }), liensCal.map(([x, cible, lib]) => refLienRow(x, cible, lib))) : null,
      c.fabricant !== marqueMontre ? refMarqueSection(c.fabricant, "Fabricant") : null,
      h("div", { class: "list" }, rowBtn({ onclick: () => push({ t: "refcal", id: cid }), title: "Fiche complète du calibre", sub: "Toutes les montres qui l'utilisent" }))));
}
function refSectionMouvement(id) {
  REF.ficheMontre = id;
  const mv = refMouvementDe(id), d = REF.data;
  if (mv.cas === "direct") {
    const n = mv.liens.length;
    return h("section", null, secHead(n > 1 ? `Mouvements (${n} selon la période ou la version)` : "Mouvement"),
      mv.liens.map((l, i) => refFicheMouvement(l, n > 1 ? `Mouvement ${i + 1} sur ${n}` : "Mouvement", i === 0, d.modeles[id].marque)));
  }
  if (mv.cas === "references") {
    return h("section", null, secHead("Mouvement"),
      h("p", { class: "note", text: "Les sources ne nomment pas un mouvement unique pour toute la famille : il dépend de la référence. Touchez une référence pour voir la fiche de son mouvement." }),
      h("div", { class: "list" }, mv.enfants.map((k) => rowBtn({ onclick: () => push({ t: "refmod", id: k }), lead: refVignette(d.modeles[k]), title: d.modeles[k].nom, sub: refMouvementResume(k) }))));
  }
  if (mv.cas === "famille") {
    const p = d.modeles[id].parent;
    return h("section", null, secHead("Mouvement"),
      h("div", { class: "banner warn" }, `Aucune source ne nomme le mouvement de cette référence. Ci-dessous, ce que les sources documentent pour la famille ${refModNom(p)} : à vérifier sur la montre.`),
      mv.liens.map((l, i) => refFicheMouvement(l, "Mouvement documenté pour la famille", i === 0, d.modeles[id].marque)));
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
  const sortants = refLiensDe(id), entrants = refLiensVers(id);
  const blocs = [];
  for (const [type, [versLib, depuisLib]] of Object.entries(REF_LIENS)) {
    const a = sortants.filter((l) => l.type === type).map((l) => refLienRow(l, l.vers, versLib));
    const b = entrants.filter((l) => l.type === type).map((l) => refLienRow(l, l.de, depuisLib));
    if (a.length) blocs.push(h("div", { class: "ref-groupe" }, h("h3", { text: versLib }), a));
    if (b.length) blocs.push(h("div", { class: "ref-groupe" }, h("h3", { text: depuisLib }), b));
  }
  const montes = entrants.filter((l) => l.type === "equipe");
  return [c.nom, [
    h("section", null,
      h("p", { class: "eyebrow", text: "Calibre · " + refMarque(c.fabricant) }),
      h("h1", { text: refCalNom(id) }),
      c.alias && c.alias.length ? h("p", { class: "muted", text: "Aussi appelé " + c.alias.join(", ") }) : null,
      refWikidata(c)),
    refPhotos(c.photos, "Photo d'un " + refCalNom(id)),
    h("section", null, secHead("Caractéristiques"), refFaitsListe(c, REF_CHAMPS)),
    refDocumentsSection(c),
    h("section", null, secHead("Liens avec d'autres calibres"), blocs.length ? blocs : h("p", { class: "empty", text: "Aucun lien documenté par les sources retenues." })),
    h("section", null, secHead(`Monté dans${montes.length ? " (" + montes.length + ")" : ""}`),
      montes.length ? montes.map((l) => refLienRow(l, l.de, "Modèle")) : h("p", { class: "empty", text: "Aucun modèle documenté par les sources retenues." })),
    refMarqueSection(c.fabricant, "Fabricant"),
    h("p", { class: "note", text: "« Probable » : affirmé par une source encyclopédique, non vérifié sur pièce. Pour une montre de l'atelier, seule une vérification nommée la fait passer à « Confirmé »." })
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
  if (!ref || !ref.valeur) return [];
  const simple = (s) => String(s || "").toLowerCase().replace(/^(cal\.?|calibre|caliber)\s*/, "").replace(/[\s.\-]/g, "");
  const r = simple(ref.valeur), f = fab && fab.valeur ? String(fab.valeur).toLowerCase() : "";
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

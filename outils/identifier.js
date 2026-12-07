const HOROLOGIUM_VERSION = "2.32.0";
/* ---------- Identifier : relevé guidé des indices, analyse par l'appli Claude, propositions à valider ---------- */
const IDF_STATUTS = L([["en_cours", "En cours"], ["rattachee", "Rattachée à une fiche"], ["non_identifiee", "Non identifiée"], ["abandonnee", "Abandonnée"]]);
const IDF_STATUT_CLASS = { en_cours: "accent", rattachee: "ok", non_identifiee: "warn", abandonnee: "bad" };
const LISIBILITE = L([["nette", "Lecture nette"], ["partielle", "Lecture partielle"], ["illisible", "Illisible"]]);
const origineTxt = (p) => ORIGINES.label(p.origine) + (p.origine === "ia" ? ` (${p.ia || "Claude"})` : "");
const ORIGINES = L([["releve", "Relevé par toi"], ["ia", "Analyse IA"]]);
const DECISIONS = L([["confirmee", "Retenue"], ["corrigee", "Corrigée"], ["rejetee", "Rejetée"]]);
const DECISION_CLASS = { confirmee: "ok", corrigee: "ok", rejetee: "bad" };
const CHAMPS_IDF = [...CHAMPS_MONTRE, ...CHAMPS_MOUVEMENT];
const champIdf = (k) => CHAMPS_IDF.find((c) => c.k === k);
const CONSIGNE_VERSION = "idf-5";

/* Où regarder : conseils génériques d'observation, pas des données sur un modèle précis. */
const ZONES_IDF = [
  { k: "montre", l: "Montre entière", conseil: "Vue de face, bien éclairée, sans reflet sur le verre. Donne la forme de la boîte, les cornes, la couronne et le bracelet." },
  { k: "cadran", l: "Cadran", conseil: "Photo nette du cadran entier puis gros plan sur chaque inscription : nom, logo, mentions sous midi et au-dessus de six heures, bas du cadran (souvent « Swiss Made » ou « Swiss »)." },
  { k: "fond", l: "Fond (extérieur)", conseil: "Gravures, numéros, poinçons de métal. Incline la montre pour que la lumière rasante fasse ressortir les gravures peu profondes." },
  { k: "interieur_fond", l: "Intérieur du fond", conseil: "Après ouverture : numéros et marques du boîtier, parfois une référence de boîte. Note chaque inscription telle qu'elle est écrite." },
  { k: "mouvement", l: "Mouvement", conseil: "Ponts et platine visibles : nom ou logo du fabricant, référence du calibre, nombre de rubis (« 17 jewels »), numéro du mouvement. Photographie aussi la forme des ponts, elle aide à reconnaître un calibre." },
  { k: "piece", l: "Pièce isolée", conseil: "Pièce posée sur un fond uni, avec une règle ou une mire pour l'échelle. Note les numéros gravés." }
];
const zoneIdf = (k) => ZONES_IDF.find((z) => z.k === k);

const idfEnCours = () => S.data.identifications.filter((x) => x.statut === "en_cours").length;
const idfPhotos = (idf) => S.data.photos.filter((p) => p.identification_id === idf.id && !p.archive_le).sort((a, b) => (a.importee_le || "").localeCompare(b.importee_le || ""));
const idfsDeMontre = (mid) => S.data.identifications.filter((x) => x.montre_id === mid).sort((a, b) => (b.cree_le || "").localeCompare(a.cree_le || ""));
function idfValeurTxt(def, v) {
  if (v == null || v === "") return "—";
  return (def && def.options ? def.options.label(v) : v) + (def && def.unite ? " " + def.unite : "");
}
function propsAttente(idf) { return (idf.propositions || []).filter((p) => !p.decision); }

/* ---------- Liste ---------- */
function viewIdentifier() {
  const all = S.data.identifications.slice().sort((a, b) => (b.code || "").localeCompare(a.code || ""));
  return ["Identifier", [
    h("section", null,
      h("p", { class: "eyebrow", text: "Photos, indices, propositions" }),
      h("h1", { text: "Identifier une montre" }),
      h("p", { text: "Prends quelques photos, envoie-les à Claude, valide ses propositions. Rien n'arrive sur une fiche sans ton accord." }),
      h("div", { class: "btns" }, h("button", { class: "btn primary", type: "button", onclick: () => formIdentification() }, icon("camera"), "Prendre des photos"))),
    idfSectionListe(all),
    h("details", { class: "how" }, h("summary", { text: "Comment ça marche" }),
      h("ul", null,
        h("li", { text: "Une proposition n'est jamais une identification certaine. Chacune garde son origine (toi ou Claude), ses indices, sa date et sa confiance." }),
        h("li", { text: "L'analyse IA passe par ton appli Claude : Horologium partage les photos et une consigne, tu recolles la réponse. Aucune clé, aucun serveur, rien n'est envoyé sans ton geste." }),
        h("li", { text: "Une proposition de Claude arrive au plus « probable ». « Confirmé » demande une vérification que tu nommes (document, lecture nette)." }),
        h("li", { text: "« Non identifiée » est une issue normale : mieux vaut une fiche incomplète qu'une référence inventée." })))
  ]];
}
/* ---------- Sélection et suppression ---------- */
let idfSel = null; // null : liste normale ; Set d'ids : mode sélection
function idfSelection(on) { idfSel = on ? new Set() : null; render(false); }
function idfSectionListe(all) {
  if (idfSel) for (const id of [...idfSel]) if (!all.some((x) => x.id === id)) idfSel.delete(id);
  const n = idfSel ? idfSel.size : 0;
  const tout = idfSel && all.length && n === all.length;
  const actions = !all.length ? [] : idfSel
    ? [h("button", { class: "btn small", type: "button", onclick: () => idfSelection(false) }, "Terminer")]
    : [h("button", { class: "btn small", type: "button", onclick: () => idfSelection(true) }, "Sélectionner")];
  return h("section", null, secHead("Dossiers d'identification", ...actions),
    idfSel ? h("div", { class: "idf-selbar" },
      h("button", { class: "btn small", type: "button", onclick: () => { tout ? idfSel.clear() : all.forEach((x) => idfSel.add(x.id)); render(false); } }, tout ? "Tout désélectionner" : "Tout sélectionner"),
      h("span", { class: "small", text: n ? `${n} sélectionné${n > 1 ? "s" : ""}` : "Touche les dossiers à supprimer" }),
      h("button", { class: "btn small danger", type: "button", disabled: !n, onclick: () => formSupprimerIdfs([...idfSel]) }, icon("trash"), "Supprimer")) : null,
    listOrEmpty(all.map((x) => idfSel ? idfRowSel(x) : idfRow(x)), "Aucune identification pour l'instant."));
}
function idfRowSel(x) {
  const on = idfSel.has(x.id);
  const ph = idfPhotos(x)[0];
  const box = h("input", { type: "checkbox", class: "idf-check", tabindex: "-1", "aria-hidden": "true" });
  box.checked = on;
  return h("button", { class: "row" + (on ? " sel" : ""), type: "button", role: "checkbox", "aria-checked": on ? "true" : "false",
    onclick: () => { on ? idfSel.delete(x.id) : idfSel.add(x.id); render(false); } },
    box,
    ph ? h("img", { class: "thumb", src: blobUrl(ph.asset_id), alt: "", loading: "lazy" }) : h("span", { class: "thumb-ph" }, icon("scan")),
    h("span", { class: "grow" }, h("span", { class: "ttl", text: `${x.code} · ${x.intitule}` }), h("span", { class: "sub", text: `${idfPhotos(x).length} photo(s)` })),
    h("span", { class: "end" }, pill(IDF_STATUTS.label(x.statut), IDF_STATUT_CLASS[x.statut])));
}
/* Photos à effacer avec les dossiers : celles déjà passées sur une fiche montre restent sur la fiche. */
function idfPhotosASupprimer(ids) {
  const set = new Set(ids);
  return S.data.photos.filter((p) => set.has(p.identification_id));
}
function formSupprimerIdfs(ids) {
  const idfs = ids.map((id) => byId("identifications", id)).filter(Boolean);
  if (!idfs.length) return;
  const ps = idfPhotosASupprimer(ids);
  const surFiche = ps.filter((p) => p.cible_type === "montre").length;
  const effacees = ps.length - surFiche;
  const rattaches = idfs.filter((x) => x.montre_id).length;
  openForm({
    title: idfs.length > 1 ? `Supprimer ${idfs.length} dossiers` : "Supprimer le dossier",
    submit: "Supprimer définitivement", danger: true,
    fields: [
      { type: "info", text: (idfs.length > 1 ? `${idfs.map((x) => x.code).join(", ")} : ` : `${idfs[0].code} · ${idfs[0].intitule} : `) + `les dossiers, leurs propositions et analyses${effacees ? `, et ${effacees} photo${effacees > 1 ? "s" : ""}` : ""} seront effacés de ce téléphone.` },
      rattaches ? { type: "info", text: `${rattaches} dossier(s) sont rattachés à une fiche montre : la fiche garde ses attestations${surFiche ? ` et ses ${surFiche} photo(s)` : ""}.` } : null,
      { type: "info", text: "On ne peut pas revenir en arrière. Pour garder une trace, fais d'abord une sauvegarde (onglet Plus)." }
    ],
    onSubmit: async () => {
      const n = await supprimerIdentifications(ids);
      if (idfSel) idfSel = null;
      const cur = S.stack[S.stack.length - 1];
      if (cur && cur.t === "idf" && ids.includes(cur.id)) back();
      return n > 1 ? `${n} dossiers supprimés` : "Dossier supprimé";
    }
  });
}
async function idfDelete(col, id) {
  if (!S.db) throw new Error("Le stockage n'est pas disponible dans cette vue.");
  try { await withQueue(col + "/" + id, () => S.db.collection(col).doc(id).delete()); }
  catch (e) { throw new Error(errMsg(e)); }
}
async function supprimerIdentifications(ids) {
  const set = new Set(ids);
  const ps = idfPhotosASupprimer(ids);
  const gardees = ps.filter((p) => p.cible_type === "montre");
  const effacees = ps.filter((p) => p.cible_type !== "montre");
  for (const p of gardees) await patch("photos", p.id, { identification_id: null });
  for (const p of effacees) await idfDelete("photos", p.id);
  // Un fichier n'est effacé que si plus aucune photo ne s'en sert.
  const restants = new Set(S.data.photos.filter((p) => !effacees.some((e) => e.id === p.id)).map((p) => p.asset_id));
  for (const a of new Set(effacees.map((p) => p.asset_id))) if (a && !restants.has(a) && S.assets && S.assets.remove) { try { await S.assets.remove(a); } catch (e) { console.warn(e); } }
  let n = 0;
  for (const id of set) if (byId("identifications", id)) { await idfDelete("identifications", id); n++; }
  return n;
}
function idfRow(x, compact) {
  const m = x.montre_id ? byId("montres", x.montre_id) : null;
  const att = propsAttente(x).length;
  const ph = idfPhotos(x)[0];
  const lead = ph ? h("img", { class: "thumb", src: blobUrl(ph.asset_id), alt: "", loading: "lazy" }) : h("span", { class: "thumb-ph" }, icon("scan"));
  return rowBtn({
    onclick: () => push({ t: "idf", id: x.id }),
    lead,
    title: compact ? `Identification ${x.code}` : `${x.code} · ${x.intitule}`,
    sub: [m && !compact ? montreLabel(m) : null, `${idfPhotos(x).length} photo(s)`, att ? `${att} à décider` : null].filter(Boolean).join(" · "),
    end: [pill(IDF_STATUTS.label(x.statut), IDF_STATUT_CLASS[x.statut])]
  });
}
/* Ouvre directement l'appareil photo ou la galerie (plusieurs photos possibles). */
function choisirPhotos(cb) {
  const inp = h("input", { type: "file", accept: "image/*", multiple: true, hidden: true });
  inp.addEventListener("change", () => { const fs = [...(inp.files || [])]; inp.remove(); if (fs.length) cb(fs); });
  document.body.append(inp);
  inp.click();
}
async function idfAjouterPhotos(idf, files, sujet) {
  let ok = 0, err = null;
  toast(files.length > 1 ? `Enregistrement de ${files.length} photos…` : "Enregistrement de la photo…");
  for (const f of files) { try { await idfUpload(idf, f, sujet || "autre", ""); ok++; } catch (e) { err = e.message; } }
  await patch("identifications", idf.id, {});
  toast(ok ? `${ok} photo(s) ajoutée(s)${err ? " · " + err : ""}` : err || "Aucune photo ajoutée");
}
function formIdentification(montreId) {
  const creer = async (files) => {
    try {
      const m0 = montreId ? byId("montres", montreId) : null;
      const id = uid(), code = nextCode("I-", S.data.identifications, 4);
      const intitule = m0 ? montreLabel(m0) : "Montre du " + fmtDate(today());
      const doc = { code, intitule, intitule_auto: !m0, montre_id: montreId || null, statut: "en_cours", indices: [], propositions: [], analyses: [], cree_le: nowISO(), modifie_le: nowISO() };
      await put("identifications", id, doc);
      push({ t: "idf", id });
      if (files) { await idfAjouterPhotos({ id, ...doc }, files); if (geminiCle()) analyserGemini(byId("identifications", id) || { id, ...doc }); }
    } catch (e) { toast(e.message); }
  };
  if (S.assets) choisirPhotos(creer); else creer(null);
}
async function idfUpload(idf, file, sujet, legende) {
  const cible = idf.montre_id ? { cible_type: "montre", cible_id: idf.montre_id } : { cible_type: "identification", cible_id: idf.id };
  return uploadPhoto(file, { ...cible, identification_id: idf.id, sujet, phase: "reception", legende });
}


/* ---------- Modèles candidats (2 fiches au plus) ---------- */
function modelesEnAttente(x) { return (x.modeles || []).filter((m) => !m.decision).sort((a, b) => (b.pct ?? -1) - (a.pct ?? -1)).slice(0, 2); }
function modeleChoisi(x) { return (x.modeles || []).find((m) => m.decision === "choisi") || null; }
/* Ce qu'on a déjà sur ce modèle : fiches du référentiel (modèle, calibre) et fiches de montre de l'utilisateur. */
function liensModele(m) {
  const v = m.valeurs, out = { calibres: [], modeles: [], montres: [] };
  const marque = idfSimple(v.marque);
  const memeMarque = (nom) => !marque || !nom ? !marque : (idfSimple(nom).includes(marque) || marque.includes(idfSimple(nom)));
  if (REF.etat === "ok") {
    out.calibres = refCalibresPour(v.calibre_reference, v.calibre_fabricant);
    const fam = idfSimple(v.famille), ref = idfSimple(v.reference);
    const score = ([id, rm]) => {
      if (!memeMarque(refMarque(rm.marque))) return 0;
      const nom = idfSimple(rm.nom);
      if (ref.length >= 4 && nom.includes(ref)) return 3;
      if (fam && nom === fam) return 2;
      if (fam.length >= 4 && (nom.startsWith(fam) || fam.startsWith(nom))) return 1;
      return 0;
    };
    const trouves = Object.entries(REF.data.modeles).map((e) => [e[0], score(e)]).filter((e) => e[1] > 0).sort((a, b) => b[1] - a[1]);
    out.modeles = trouves.filter((e) => e[1] === trouves[0][1]).slice(0, 3).map((e) => e[0]);
    if (!out.calibres.length) for (const id of out.modeles) {
      const mv = refMouvementDe(id);
      if (mv.cas === "direct" || mv.cas === "famille") for (const l of mv.liens) if (!out.calibres.includes(l.vers)) out.calibres.push(l.vers);
    }
  }
  const fam = idfSimple(v.famille);
  if (fam) out.montres = (S.data.montres || []).filter((mo) => !mo.archive_le && idfSimple((faitRetenu(mo, "famille") || {}).valeur) === fam && memeMarque((faitRetenu(mo, "marque") || {}).valeur));
  return out;
}
function liensModeleListe(m) {
  refCharger();
  const l = liensModele(m), v = m.valeurs;
  const rows = [
    ...l.calibres.map((id) => rowBtn({ onclick: () => { closeSheet(); push({ t: "refcal", id }); }, lead: h("span", { class: "thumb-ph" }, icon("wrench")), title: "Fiche mouvement : " + refCalNom(id), sub: refResume(REF.data.calibres[id]) + " · vue 3D, montage et démontage" })),
    ...l.modeles.map((id) => rowBtn({ onclick: () => { closeSheet(); push({ t: "refmod", id }); }, lead: refVignette(REF.data.modeles[id]), title: "Fiche modèle : " + refModNom(id), sub: refMouvementResume(id) })),
    ...l.montres.map((mo) => rowBtn({ onclick: () => { closeSheet(); push({ t: "montre", id: mo.id }); }, lead: photoThumb(mo), title: `Ta fiche ${mo.code} · ${montreLabel(mo)}`, sub: montreSousTitre(mo) }))
  ];
  const manque = [];
  if (v.calibre_reference && !l.calibres.length) manque.push(`Calibre ${[v.calibre_fabricant, v.calibre_reference].filter(Boolean).join(" ")} : pas encore de fiche mouvement dans le référentiel.`);
  if (!l.modeles.length && !l.montres.length) manque.push("Ce modèle n'est ni dans le référentiel ni dans tes fiches.");
  return h("div", null,
    REF.etat === "chargement" || REF.etat === "vide" ? h("p", { class: "note", text: "Recherche dans le référentiel…" }) : null,
    rows.length ? h("div", { class: "list" }, rows) : null,
    manque.map((t) => h("p", { class: "note", style: "margin-top:6px", text: t })));
}
function modeleRow(x, m) {
  refCharger();
  const l = liensModele(m), connu = l.calibres.length || l.modeles.length || l.montres.length;
  return h("button", { class: "fact", type: "button", onclick: () => modeleSheet(x, m) },
    h("span", { class: "k", text: m.decision === "choisi" ? "Modèle retenu" : `Modèle n° ${m.rang || 1}` }),
    h("span", { class: "v", text: modeleNom(m) }),
    h("span", { class: "c" }, m.decision === "choisi" ? pill("Retenu", "ok") : pillConfiance(m)),
    modeleSous(m) ? h("span", { class: "s", text: modeleSous(m) }) : null,
    connu ? h("span", { class: "s", style: "color:var(--accent)", text: [l.calibres.length ? "fiche mouvement" : null, l.modeles.length ? "fiche modèle" : null, l.montres.length ? "ta fiche" : null].filter(Boolean).join(", ") + " disponible" + (l.calibres.length + l.modeles.length + l.montres.length > 1 ? "s" : "") }) : null,
    m.conseil && !m.decision ? h("span", { class: "s", style: "color:var(--ink)", text: "Pour le reconnaître : " + m.conseil }) : null);
}
function modeleSheet(x, m) {
  const v = m.valeurs;
  const ph = m.photo_id ? byId("photos", m.photo_id) : null;
  openSheet(modeleNom(m),
    h("dl", { class: "dl" },
      CHAMPS_MODELE.filter((k) => v[k]).map((k) => [h("dt", { text: champIdf(k).l }), h("dd", { text: v[k] })]),
      h("dt", { text: "Confiance" }), h("dd", null, pillConfiance(m), m.pct != null ? h("span", { class: "note", text: " estimée par l'IA" }) : null),
      m.conseil ? [h("dt", { text: "Pour le reconnaître" }), h("dd", { text: m.conseil })] : null,
      h("dt", { text: "Origine" }), h("dd", { text: origineTxt(m) + " · " + fmtDate(m.propose_le) }),
      h("dt", { text: "Indices" }), h("dd", { class: "textblock", text: m.indices || "Aucun indice cité" })),
    h("h3", { class: "small", style: "margin:4px 0 0", text: "Ce qu'on a déjà sur ce modèle" }),
    liensModeleListe(m),
    ph ? h("img", { class: "big-photo", src: blobUrl(ph.asset_id), alt: "" }) : null,
    m.decision ? h("p", { class: "note", text: m.decision === "choisi" ? `Retenu le ${fmtDate(m.decide_le)}.` : "Écarté." }) :
      h("div", { class: "btns" },
        h("button", { class: "btn primary", type: "button", onclick: async () => { closeSheet(); try { toast(await choisirModele(x, m)); } catch (e) { toast(e.message); } } }, "Choisir ce modèle"),
        h("button", { class: "btn danger", type: "button", onclick: async () => { closeSheet(); try { await majModele(x, m.id, { decision: "ecarte", decide_le: nowISO() }); toast("Modèle écarté"); } catch (e) { toast(e.message); } } }, "Écarter")));
}
async function majModele(x, id, upd) {
  const cur = clone((byId("identifications", x.id) || x).modeles || []);
  const i = cur.findIndex((m) => m.id === id);
  if (i < 0) throw new Error("Modèle introuvable.");
  cur[i] = { ...cur[i], ...upd };
  await patch("identifications", x.id, { modeles: cur });
}
/* Choisir un modèle : chacun de ses champs devient une proposition retenue (même chemin que « Retenir »),
   avec l'origine, le pourcentage et les indices ; l'autre modèle est écarté. */
async function choisirModele(x, m) {
  const x0 = byId("identifications", x.id) || x;
  const quand = nowISO();
  const modeles = clone(x0.modeles || []).map((o) => o.id === m.id ? { ...o, decision: "choisi", decide_le: quand } : o.decision ? o : { ...o, decision: "ecarte", decide_le: quand });
  const props = clone(x0.propositions || []);
  for (const k of CHAMPS_MODELE) {
    if (!m.valeurs[k]) continue;
    for (const p of props) if (p.champ === k && !p.decision) Object.assign(p, { decision: "rejetee", decide_le: quand, motif: "Remplacée par le modèle choisi" });
    props.push({ id: uid(), champ: k, valeur: m.valeurs[k], confiance: m.confiance, pct: m.pct ?? null, conseil: m.conseil || null, indices: m.indices, origine: "ia", ia: m.ia, analyse_id: m.analyse_id, photo_id: m.photo_id || null, modele_id: m.id, propose_le: m.propose_le, decision: null });
  }
  const upd = { modeles, propositions: props };
  if (x0.intitule_auto !== false) upd.intitule = modeleNom(m);
  await patch("identifications", x.id, upd);
  const ids = props.filter((p) => p.modele_id === m.id && !p.decision);
  await retenir(byId("identifications", x.id), ids);
  return x0.montre_id ? "Modèle retenu et inscrit sur la fiche" : "Modèle retenu : " + modeleNom(m);
}

/* ---------- Dossier ---------- */
function viewIdentification(id) {
  const x = byId("identifications", id);
  if (!x) return ["Identification", [h("p", { class: "empty", text: S.status === "loading" ? "Chargement…" : "Ce dossier n'existe plus." })]];
  const m = x.montre_id ? byId("montres", x.montre_id) : null;
  const ps = idfPhotos(x);
  const props = x.propositions || [];
  const ordreChamp = (k) => { const i = CHAMPS_IDF.findIndex((c) => c.k === k); return i < 0 ? 99 : i; };
  const avecModeles = (x.modeles || []).length > 0;
  const enAttenteModeles = modelesEnAttente(x), choisi = modeleChoisi(x);
  const attente = props.filter((p) => !p.decision && !(avecModeles && CHAMPS_MODELE.includes(p.champ))).sort((a, b) => ordreChamp(a.champ) - ordreChamp(b.champ) || (a.rang || 0) - (b.rang || 0));
  const meilleures = meilleuresPropositions(attente);
  const decidees = props.filter((p) => p.decision);
  const zonesVues = new Set([...ps.map((p) => p.sujet), ...(x.indices || []).map((i) => i.zone)]);
  const manquantes = ZONES_IDF.filter((z) => z.k !== "piece" && !zonesVues.has(z.k));
  const demandesIa = [...new Set((x.analyses || []).flatMap((a) => a.photos_a_ajouter || []))];
  const ouvert = x.statut === "en_cours" || x.statut === "rattachee";
  return [x.code, [
    h("section", null,
      h("p", { class: "eyebrow mono", text: x.code }),
      h("h1", { text: x.intitule }),
      h("div", { class: "chips" }, pill(IDF_STATUTS.label(x.statut), IDF_STATUT_CLASS[x.statut]), enAttenteModeles.length && !choisi ? pill(`${enAttenteModeles.length} modèle(s) à choisir`, "warn") : attente.length ? pill(`${attente.length} à décider`, "warn") : null),
      m ? h("div", { class: "list", style: "margin-top:10px" }, rowBtn({ onclick: () => push({ t: "montre", id: m.id }), lead: photoThumb(m), title: `${m.code} · ${montreLabel(m)}`, sub: montreSousTitre(m) })) : null,
      x.statut === "non_identifiee" ? h("p", { class: "banner warn", style: "margin-top:10px", text: "Non identifiée" + (x.motif_non_identifiee ? " : " + x.motif_non_identifiee : ".") }) : null),
    h("section", null,
      secHead(`Photos${ps.length ? " (" + ps.length + ")" : ""}`),
      h("div", { class: "photos" },
        ps.map((p) => h("button", { class: "photo", type: "button", onclick: () => photoSheet(p), "aria-label": "Voir la photo" }, h("img", { src: blobUrl(p.asset_id), alt: p.legende || PHOTO_SUJETS.label(p.sujet), loading: "lazy" }), p.sujet && p.sujet !== "autre" ? h("span", { class: "tag", text: PHOTO_SUJETS.label(p.sujet) }) : null)),
        S.assets ? h("button", { class: "photo add", type: "button", onclick: () => formIdfPhoto(x) }, icon("camera"), "Ajouter") : null),
      ps.length ? h("div", { class: "btns", style: "margin-top:10px" }, h("button", { class: "btn small", type: "button", onclick: () => sheetLens(x) }, icon("search"), "Recherche visuelle Google Lens")) : null,
      ps.length === 0 && S.assets ? h("p", { class: "note", style: "margin-top:8px", text: "Ajoute une ou plusieurs photos : cadran, fond, mouvement si tu peux l'ouvrir." }) : null,
      ps.length && (manquantes.length || demandesIa.length) ? h("div", { style: "margin-top:10px" },
        h("p", { class: "note", text: "Utile en plus (facultatif) :" }),
        h("div", { class: "chips", style: "margin-top:6px" }, manquantes.map((z) => h("button", { class: "chip-btn", type: "button", onclick: () => formIdfPhoto(x, z.k) }, z.l))),
        demandesIa.length ? h("ul", { class: "small", style: "margin:8px 0 0;padding-left:18px" }, demandesIa.map((d) => h("li", { text: "Demandé par l'IA : " + d }))) : null) : null),
    ouvert && ps.length ? h("section", null,
      h("div", { class: "card", style: "display:flex;flex-direction:column;gap:10px" },
        geminiCle() ? h("p", { class: "note", text: "Analyse automatique : Gemini (" + geminiModele() + ")." }) : h("div", { class: "banner" },
          h("p", { class: "small", style: "margin:0 0 8px", text: "Analyse automatique désactivée sur cet appareil : aucune clé Gemini n'y est enregistrée." }),
          h("button", { class: "btn small primary", type: "button", onclick: () => formGemini(x) }, "Activer l'analyse automatique"))),
        S.idfAnalyse === x.id ? h("p", { class: "small", role: "status", text: "Analyse en cours par Gemini…" }) :
          h("p", { class: "small", text: (x.analyses || []).length ? `${x.analyses.length} analyse(s) reçue(s), la dernière le ${fmtDate(x.analyses[x.analyses.length - 1].recu_le)}.` : geminiCle() ? "Gemini analyse les photos et affiche ses propositions ici." : "Envoie les photos à ton appli Claude, puis reviens coller sa réponse." }),
        geminiCle() ? h("div", { class: "btns" },
          h("button", { class: "btn primary", type: "button", disabled: S.idfAnalyse === x.id, onclick: () => analyserGemini(x) }, icon("scan"), (x.analyses || []).length ? "Relancer l'analyse" : "Analyser"),
          h("button", { class: "btn small", type: "button", onclick: () => sheetClaude(x) }, "Via l'appli Claude"))
        : h("div", { class: "btns" },
          h("button", { class: "btn primary", type: "button", onclick: () => sheetClaude(x) }, icon("scan"), "Analyser avec Claude"),
          h("button", { class: "btn", type: "button", onclick: () => collerReponse(x) }, "Coller la réponse"))) : null,
    choisi ? h("section", null, secHead("Modèle retenu"),
      h("div", { class: "list" }, modeleRow(x, choisi)),
      h("div", { style: "margin-top:10px" }, liensModeleListe(choisi))) : null,
    !choisi && enAttenteModeles.length ? h("section", null, secHead(enAttenteModeles.length > 1 ? "Les 2 modèles les plus probables" : "Modèle le plus probable"),
      h("div", { class: "list" }, enAttenteModeles.map((mo) => modeleRow(x, mo))),
      h("p", { class: "note", text: "Touche un modèle pour voir sa fiche mouvement, ce qu'on sait déjà sur lui, et le choisir." })) : null,
    attente.length && avecModeles ? h("details", { class: "how" },
      h("summary", { text: `Autres détails proposés (${attente.length})` }),
      h("div", { style: "margin-top:8px" },
        meilleures.length > 1 ? h("div", { class: "btns", style: "margin-bottom:8px" }, h("button", { class: "btn small", type: "button", onclick: () => toutRetenir(x) }, `Tout retenir (${meilleures.length})`)) : null,
        h("div", { class: "list" }, attente.map((p) => propRow(x, p))))) : null,
    attente.length && !avecModeles ? h("section", null,
      secHead("À valider", meilleures.length > 1 ? h("button", { class: "btn small primary", type: "button", onclick: () => toutRetenir(x) }, meilleures.length === attente.length ? `Tout retenir (${attente.length})` : `Retenir les meilleures (${meilleures.length})`) : null),
      h("div", { class: "list" }, attente.map((p) => propRow(x, p))),
      h("p", { class: "note", text: "Touche une proposition pour la retenir, la corriger ou la rejeter." })) : null,
    decidees.length && !avecModeles ? h("section", null, secHead("Décisions"), h("div", { class: "list" }, decidees.map((p) => propRow(x, p)))) : null,
    decidees.length && avecModeles ? h("details", { class: "how" }, h("summary", { text: `Détail des décisions (${decidees.length})` }), h("div", { class: "list", style: "margin-top:8px" }, decidees.map((p) => propRow(x, p)))) : null,
    h("details", { class: "how", open: (x.indices || []).length ? true : null },
      h("summary", { text: "Plus d'options : relevé manuel, issue du dossier" }),
      h("div", { style: "display:flex;flex-direction:column;gap:18px;margin-top:10px" },
        h("div", { class: "btns" },
          h("button", { class: "btn small", type: "button", onclick: () => formRenommer(x) }, "Renommer"),
          ouvert ? h("button", { class: "btn small", type: "button", onclick: () => formProposition(x) }, "Proposer une valeur") : null),
    h("section", null,
      secHead("Indices relevés à la main", ouvert ? addBtn("Relever", () => formIndice(x)) : null),
      (x.indices || []).length ? h("div", { class: "list" }, x.indices.map((i) => indiceRow(x, i))) : h("div", { class: "card" },
        h("p", { class: "small", text: "Note ici ce que tu lis toi-même, exactement comme c'est écrit, zone par zone." }),
        h("details", { class: "how", style: "margin-top:8px" }, h("summary", { text: "Où regarder" }),
          h("ul", null, ZONES_IDF.map((z) => h("li", null, h("strong", { text: z.l + " : " }), z.conseil))),
          h("p", { class: "note", text: "Conseils d'observation génériques, valables pour la plupart des montres." })))),
    (x.analyses || []).length ? h("section", null, secHead("Réponses brutes de Claude"),
      h("div", { class: "list" }, x.analyses.slice().reverse().map((a) => rowBtn({ onclick: () => analyseSheet(a), title: `Analyse du ${fmtDate(a.recu_le)}`, sub: `${a.nb_propositions} proposition(s) · ${(a.photos_ids || []).length} photo(s)${a.remarques ? " · " + a.remarques : ""}` })))) : null,
    h("section", null, secHead("Issue"),
      h("div", { class: "btns" },
        x.statut !== "rattachee" ? h("button", { class: "btn primary", type: "button", onclick: () => formRattacher(x) }, "Rattacher à une fiche") : null,
        x.statut === "en_cours" ? h("button", { class: "btn", type: "button", onclick: () => formNonIdentifiee(x) }, "Marquer non identifiée") : null,
        x.statut === "non_identifiee" || x.statut === "abandonnee" ? h("button", { class: "btn", type: "button", onclick: async () => { try { await patch("identifications", x.id, { statut: x.montre_id ? "rattachee" : "en_cours" }); toast("Dossier rouvert"); } catch (e) { toast(e.message); } } }, "Rouvrir") : null,
        x.statut === "en_cours" ? h("button", { class: "btn danger", type: "button", onclick: () => formAbandon(x) }, "Abandonner") : null,
        h("button", { class: "btn danger", type: "button", onclick: () => formSupprimerIdfs([x.id]) }, icon("trash"), "Supprimer")),
      h("p", { class: "note", text: x.montre_id ? "Les propositions retenues ou corrigées sont inscrites sur la fiche comme attestations, avec leur source. Rien n'est écrasé." : "Tant que le dossier n'est pas rattaché, les décisions restent ici. Elles seront inscrites sur la fiche au rattachement." })))),
    h("p", { class: "note", text: `Créé le ${fmtDate(x.cree_le)} · modifié le ${fmtDate(x.modifie_le)}` })
  ]];
}
function formIdfPhoto(x, sujet) {
  choisirPhotos((files) => idfAjouterPhotos(x, files, sujet));
}

/* ---------- Indices ---------- */
function indiceRow(x, i) {
  const ph = i.photo_id ? byId("photos", i.photo_id) : null;
  return h("div", { class: "fact", style: "cursor:default" },
    h("span", { class: "k", text: `${zoneIdf(i.zone) ? zoneIdf(i.zone).l : i.zone}${ph ? " · photo du " + fmtDate(ph.importee_le) : ""}` }),
    h("span", { class: "v mono", text: i.texte_lu ? `« ${i.texte_lu} »` : "—" }),
    h("span", { class: "c" }, pill(LISIBILITE.label(i.lisibilite), i.lisibilite === "nette" ? "ok" : i.lisibilite === "partielle" ? "warn" : "")),
    h("span", { class: "s", text: [i.note, `relevé le ${fmtDate(i.saisi_le)}`].filter(Boolean).join(" · ") }),
    x.statut === "en_cours" || x.statut === "rattachee" ? h("span", { class: "s" }, h("button", { class: "btn small", type: "button", onclick: () => formProposition(x, i) }, "En tirer une proposition")) : null);
}
function formIndice(x) {
  const ps = idfPhotos(x);
  openForm({
    title: "Relever un indice",
    intro: h("p", { class: "note", text: "Recopie exactement ce qui est écrit, même incomplet. Remplace un caractère illisible par « ? »." }),
    fields: [
      { name: "zone", label: "Où", type: "select", options: ZONES_IDF.map((z) => [z.k, z.l]), half: true },
      { name: "lisibilite", label: "Lisibilité", type: "select", options: LISIBILITE.list, value: "nette", half: true },
      ps.length ? { name: "photo_id", label: "Photo concernée", type: "select", options: opts(ps.map((p, n) => [p.id, `Photo ${n + 1} · ${PHOTO_SUJETS.label(p.sujet)}${p.legende ? " · " + p.legende : ""}`]), "Aucune (lu sur la pièce)") } : { type: "info", text: "" },
      { name: "texte_lu", label: "Texte lu", required: true, placeholder: "FHF 26 · SEVENTEEN 17 JEWELS · 5?3 412" },
      { name: "note", label: "Emplacement ou remarque", placeholder: "Gravé sur le pont de balancier" }
    ],
    submit: "Ajouter l'indice",
    onSubmit: async (v) => {
      const cur = clone(x.indices || []);
      cur.push({ id: uid(), zone: v.zone, photo_id: v.photo_id || null, texte_lu: v.texte_lu, lisibilite: v.lisibilite, note: v.note, saisi_le: nowISO() });
      await patch("identifications", x.id, { indices: cur });
      return "Indice ajouté";
    }
  });
}

/* ---------- Propositions ---------- */
function propRow(x, p) {
  const def = champIdf(p.champ);
  const final = p.decision === "corrigee" ? p.valeur_retenue : p.valeur;
  const sub = [origineTxt(p), `proposé le ${fmtDate(p.propose_le)}`, p.decision ? `${DECISIONS.label(p.decision).toLowerCase()} le ${fmtDate(p.decide_le)}` : null, p.decision && p.decision !== "rejetee" ? (p.inscrite_le ? "inscrite sur la fiche" : "à inscrire au rattachement") : null].filter(Boolean).join(" · ");
  return h("button", { class: "fact" + (p.decision === "rejetee" ? " struck" : ""), type: "button", onclick: () => propSheet(x, p) },
    h("span", { class: "k", text: (def ? def.l : p.champ) + (p.rang ? ` · candidat n° ${p.rang}` : "") }),
    h("span", { class: "v", style: p.decision === "rejetee" ? "text-decoration:line-through;color:var(--muted)" : null, text: idfValeurTxt(def, final) }),
    h("span", { class: "c" }, p.decision ? pill(DECISIONS.label(p.decision), DECISION_CLASS[p.decision]) : pillConfiance(p)),
    h("span", { class: "s", text: sub }),
    p.indices ? h("span", { class: "s", text: "Indices : " + p.indices }) : null,
    p.conseil && !p.decision ? h("span", { class: "s", style: "color:var(--ink)", text: "Pour le reconnaître : " + p.conseil }) : null);
}
function champOptions() {
  return [...CHAMPS_MONTRE.map((c) => [c.k, "Montre · " + c.l]), ...CHAMPS_MOUVEMENT.map((c) => [c.k, "Mouvement · " + c.l])];
}
function formProposition(x, indice, prefill) {
  openForm({
    title: "Proposer une valeur",
    intro: prefill ? h("p", { class: "note", text: "Note ce que Google Lens a trouvé : une ressemblance visuelle reste « supposé » tant qu'une inscription ou un document ne la confirme pas." }) : indice ? h("p", { class: "note", text: `D'après l'indice « ${indice.texte_lu} » (${zoneIdf(indice.zone) ? zoneIdf(indice.zone).l : indice.zone}).` }) : null,
    fields: [
      { name: "champ", label: "Champ", type: "select", options: champOptions() },
      { name: "valeur", label: "Valeur", required: true, hint: "Pour la technologie : manuel, automatique, quartz ou autre. Pour un nombre, le chiffre seul." },
      { name: "confiance", label: "Confiance", type: "select", options: CONFIANCE.list.filter((c) => c[0] !== "inconnu"), value: !prefill && indice && indice.lisibilite === "nette" ? "probable" : "suppose" },
      { name: "indices", label: "Indices", type: "textarea", value: prefill ? prefill : indice ? `${zoneIdf(indice.zone) ? zoneIdf(indice.zone).l : indice.zone} : « ${indice.texte_lu} »${indice.note ? " (" + indice.note + ")" : ""}` : "", required: true, hint: "Ce qui justifie la valeur. Sans indice, pas de proposition." }
    ],
    submit: "Ajouter la proposition",
    onSubmit: async (v) => {
      const def = champIdf(v.champ);
      const valeur = normaliserValeur(def, v.valeur);
      if (valeur == null) throw new Error(def.options ? "Valeur attendue : " + def.options.list.map((o) => o[0]).join(", ") + "." : "Nombre invalide.");
      const cur = clone(x.propositions || []);
      cur.push({ id: uid(), champ: v.champ, valeur, confiance: v.confiance, indices: v.indices, origine: "releve", indice_id: indice ? indice.id : null, photo_id: indice ? indice.photo_id : null, propose_le: nowISO(), decision: null });
      await patch("identifications", x.id, { propositions: cur });
      return "Proposition ajoutée";
    }
  });
}
function normaliserValeur(def, raw) {
  if (raw == null) return null;
  let v = String(raw).trim();
  if (!v) return null;
  if (def.options) {
    const low = v.toLowerCase();
    const hit = def.options.list.find(([k, l]) => k === low || l.toLowerCase() === low) || def.options.list.find(([k, l]) => low.includes(k) || l.toLowerCase().includes(low));
    return hit ? hit[0] : null;
  }
  if (def.numeric) {
    const n = parseDecimal(v.replace(/[^\d.,-]/g, ""));
    if (n == null || Number.isNaN(n)) return null;
    return String(n).replace(".", ",");
  }
  return v;
}
function propSheet(x, p) {
  const def = champIdf(p.champ);
  const ph = p.photo_id ? byId("photos", p.photo_id) : null;
  const detail = h("dl", { class: "dl" },
    h("dt", { text: "Valeur proposée" }), h("dd", { text: idfValeurTxt(def, p.valeur) }),
    h("dt", { text: "Confiance" }), h("dd", null, pillConfiance(p), p.pct != null ? h("span", { class: "note", text: " estimée par l'IA, " + CONFIANCE.label(p.confiance).toLowerCase() }) : null),
    p.conseil ? [h("dt", { text: "Pour le reconnaître" }), h("dd", { text: p.conseil })] : null,
    h("dt", { text: "Origine" }), h("dd", { text: origineTxt(p) + (p.analyse_id ? (p.ia === "Gemini" ? " · reçue le " : " · réponse collée le ") + fmtDate(p.propose_le) : "") }),
    h("dt", { text: "Proposée le" }), h("dd", { text: fmtDate(p.propose_le) }),
    h("dt", { text: "Indices" }), h("dd", { class: "textblock", text: p.indices || "Aucun indice cité" }),
    ph ? [h("dt", { text: "Photo" }), h("dd", { text: PHOTO_SUJETS.label(ph.sujet) + (ph.legende ? " · " + ph.legende : "") })] : null,
    p.decision ? [h("dt", { text: "Décision" }), h("dd", { text: `${DECISIONS.label(p.decision)} le ${fmtDate(p.decide_le)}` + (p.decision === "corrigee" ? ` : ${idfValeurTxt(def, p.valeur_retenue)}` : "") + (p.decision !== "rejetee" ? ` (${CONFIANCE.label(p.confiance_retenue)})` : "") })] : null,
    p.verification ? [h("dt", { text: "Vérification" }), h("dd", { text: p.verification })] : null,
    p.motif ? [h("dt", { text: "Motif" }), h("dd", { text: p.motif })] : null);
  if (p.decision) {
    openSheet(def ? def.l : p.champ, detail,
      p.inscrite_le ? h("p", { class: "note", text: `Inscrite sur la fiche le ${fmtDate(p.inscrite_le)}. Pour la changer, ajoute une nouvelle attestation sur la fiche : l'historique est conservé.` }) :
        h("button", { class: "btn", type: "button", onclick: async () => { try { await majProp(x, p.id, { decision: null, decide_le: null, valeur_retenue: null, confiance_retenue: null, verification: null, motif: null }); closeSheet(); toast("Décision annulée"); } catch (e) { toast(e.message); } } }, "Revenir sur la décision"));
    return;
  }
  openSheet(def ? def.l : p.champ, detail,
    ph ? h("img", { class: "big-photo", src: blobUrl(ph.asset_id), alt: "" }) : null,
    h("div", { class: "btns" },
      h("button", { class: "btn primary", type: "button", onclick: async () => { closeSheet(); try { toast(await retenir(x, [p])); } catch (e) { toast(e.message); } } }, "Retenir"),
      h("button", { class: "btn", type: "button", onclick: () => { closeSheet(); formDecision(x, p, "corrigee"); } }, "Corriger"),
      h("button", { class: "btn danger", type: "button", onclick: async () => { closeSheet(); try { await majProp(x, p.id, { decision: "rejetee", decide_le: nowISO() }); toast("Proposition rejetée"); } catch (e) { toast(e.message); } } }, "Rejeter")),
    h("button", { class: "btn small", type: "button", onclick: () => { closeSheet(); formDecision(x, p, "confirmee"); } }, "Retenir en « Confirmé » avec une vérification…"));
}
function formDecision(x, p, decision) {
  const def = champIdf(p.champ);
  const fields = [];
  if (decision === "corrigee") fields.push(def.options ? { name: "valeur", label: "Bonne valeur", type: "select", options: def.options.list, value: def.options.list.some((o) => o[0] === p.valeur) ? p.valeur : def.options.list[0][0] } : { name: "valeur", label: "Bonne valeur" + (def.unite ? ` (${def.unite})` : ""), required: true, value: p.valeur });
  if (decision === "confirmee") fields.push(
    { name: "confiance", label: "Confiance retenue", type: "select", options: CONFIANCE.list.filter((c) => c[0] !== "inconnu"), value: "confirme" },
    { name: "verification", label: "Vérification (obligatoire pour « Confirmé »)", placeholder: "Calibre lu net sur le pont ; catalogue fabricant 1968 p. 12…", hint: "Une reconnaissance visuelle seule reste « probable » ou « supposé »." });
  else fields.push({ name: "motif", label: "Pourquoi la rejeter (facultatif)", placeholder: "Le logo ne correspond pas, inscription mal lue…" });
  openForm({
    title: decision === "confirmee" ? "Retenir la proposition" : decision === "corrigee" ? "Corriger la proposition" : "Rejeter la proposition",
    intro: h("p", { class: "note", text: `${def.l} : ${idfValeurTxt(def, p.valeur)} (${origineTxt(p)})` }),
    fields,
    submit: decision === "rejetee" ? "Rejeter" : "Valider",
    danger: decision === "rejetee",
    onSubmit: async (v) => {
      const upd = { decision, decide_le: nowISO() };
      if (decision === "rejetee") upd.motif = v.motif;
      else {
        if (decision === "corrigee") v.confiance = p.confiance === "confirme" ? "probable" : p.confiance;
        if (v.confiance === "confirme" && !v.verification) throw new Error("Nomme la vérification qui permet « Confirmé », ou choisis « Probable ».");
        upd.confiance_retenue = v.confiance;
        upd.verification = v.verification || null;
        upd.valeur_retenue = decision === "corrigee" ? normaliserValeur(def, v.valeur) : p.valeur;
        if (upd.valeur_retenue == null) throw new Error("Valeur invalide pour ce champ.");
      }
      await majProp(x, p.id, upd);
      const x2 = byId("identifications", x.id);
      if (decision !== "rejetee" && x2 && x2.montre_id) { await inscrire(x2); return "Retenue et inscrite sur la fiche"; }
      return decision === "rejetee" ? "Proposition rejetée" : "Proposition retenue";
    }
  });
}
async function majProp(x, pid, upd) {
  const cur = clone((byId("identifications", x.id) || x).propositions || []);
  const i = cur.findIndex((q) => q.id === pid);
  if (i < 0) throw new Error("Proposition introuvable.");
  cur[i] = { ...cur[i], ...upd };
  await patch("identifications", x.id, { propositions: cur });
}
/* Inscrit sur la fiche les propositions retenues ou corrigées qui ne l'ont pas encore été. */
async function inscrire(x) {
  const m = byId("montres", x.montre_id);
  if (!m) throw new Error("La fiche rattachée est introuvable.");
  const props = clone(x.propositions || []);
  const aInscrire = props.filter((p) => (p.decision === "confirmee" || p.decision === "corrigee") && !p.inscrite_le);
  if (!aInscrire.length) return 0;
  const faits = {};
  for (const p of aInscrire) {
    const def = champIdf(p.champ);
    const arr = faits[p.champ] || clone((m.faits && m.faits[p.champ]) || []);
    const ph = p.photo_id ? byId("photos", p.photo_id) : null;
    const note = [p.pct != null ? `Confiance estimée par l'IA : ${p.pct} %` : null, p.indices ? "Indices : " + p.indices : null, p.conseil ? "Pour le reconnaître : " + p.conseil : null, p.decision === "corrigee" ? `Corrigé : la proposition était « ${idfValeurTxt(def, p.valeur)} »` : null, p.verification ? "Vérification : " + p.verification : null].filter(Boolean).join("\n");
    arr.push({
      id: uid(), valeur: p.valeur_retenue, unite: def.unite || null, confiance: p.confiance_retenue,
      source_type: p.origine === "ia" ? "ia" : "observation",
      source_ref: `Identification ${x.code} · ${origineTxt(p)}${ph ? " · photo " + PHOTO_SUJETS.label(ph.sujet).toLowerCase() : ""}`,
      constate_le: (p.propose_le || nowISO()).slice(0, 10), note, saisi_le: nowISO(),
      identification_id: x.id, proposition_id: p.id
    });
    faits[p.champ] = arr;
    p.inscrite_le = nowISO();
  }
  await patch("montres", m.id, { faits });
  await patch("identifications", x.id, { propositions: props });
  return aInscrire.length;
}
function formRattacher(x) {
  openForm({
    title: "Rattacher à une fiche",
    fields: [
      { type: "info", text: "Les photos du dossier passent sur la fiche, et chaque proposition retenue ou corrigée devient une attestation avec sa source. Les propositions en attente ou rejetées restent dans le dossier." },
      { name: "montre_id", label: "Fiche de montre", type: "select", options: [["__new", "Créer une nouvelle fiche"], ...montresActives().map((m) => [m.id, `${m.code} · ${montreLabel(m)}`])], value: x.montre_id || "__new" }
    ],
    submit: "Rattacher",
    onSubmit: async (v) => {
      let mid = v.montre_id;
      if (mid === "__new") {
        mid = uid();
        const code = nextCode("M-", S.data.montres, 4);
        await put("montres", mid, { code, intitule: nomDepuisRetenues(x), etat_identification: "non_identifiee", finalite: "collection", situation: "en_possession", proprietaire: "moi", faits: {}, cree_le: nowISO(), modifie_le: nowISO(), archive_le: null });
      }
      for (const p of idfPhotos(x)) if (p.cible_type !== "montre" || p.cible_id !== mid) await patch("photos", p.id, { cible_type: "montre", cible_id: mid });
      await patch("identifications", x.id, { montre_id: mid, statut: "rattachee", rattachee_le: nowISO() });
      const n = await inscrire({ ...byId("identifications", x.id), montre_id: mid });
      return `Rattachée à ${byId("montres", mid) ? byId("montres", mid).code : "la fiche"}${n ? ` · ${n} attestation(s) inscrite(s)` : ""}`;
    }
  });
}
function formNonIdentifiee(x) {
  openForm({
    title: "Marquer non identifiée",
    fields: [
      { type: "info", text: "C'est une issue normale. Le dossier, ses photos et ses indices sont conservés ; tu pourras le rouvrir." },
      { name: "motif", label: "Ce qui manque pour conclure (facultatif)", type: "textarea", placeholder: "Mouvement pas encore ouvert, calibre illisible…" }
    ],
    submit: "Marquer non identifiée",
    onSubmit: async (v) => { await patch("identifications", x.id, { statut: "non_identifiee", motif_non_identifiee: v.motif }); return "Dossier marqué non identifié"; }
  });
}
function formAbandon(x) {
  openForm({
    title: "Abandonner le dossier", submit: "Abandonner", danger: true,
    fields: [{ type: "info", text: "Le dossier reste visible, barré dans la liste ; rien n'est effacé." }, { name: "motif", label: "Motif (facultatif)", placeholder: "Doublon, montre revendue…" }],
    onSubmit: async (v) => { await patch("identifications", x.id, { statut: "abandonnee", motif_abandon: v.motif }); return "Dossier abandonné"; }
  });
}

/* ---------- Analyse via l'appli Claude ---------- */
function consigneClaude(x, ps) {
  const indices = (x.indices || []).map((i) => `- ${zoneIdf(i.zone) ? zoneIdf(i.zone).l : i.zone} (${LISIBILITE.label(i.lisibilite).toLowerCase()}) : « ${i.texte_lu} »${i.note ? " — " + i.note : ""}`);
  const champs = CHAMPS_IDF.map((c) => `- ${c.k} : ${c.l}${c.unite ? " (" + c.unite + ", nombre seul)" : ""}${c.options ? " (une valeur parmi : " + c.options.list.map((o) => o[0]).join(", ") + ")" : ""}`);
  return [
    "Tu aides un horloger amateur à identifier une montre ou un mouvement à partir de photos.",
    "",
    `Photos jointes, dans l'ordre : ${ps.map((p, n) => `${n + 1} = ${PHOTO_SUJETS.label(p.sujet).toLowerCase()}${p.legende ? " (" + p.legende + ")" : ""}`).join(" ; ")}.`,
    indices.length ? "Indices déjà relevés à la main :\n" + indices.join("\n") : "Aucun indice relevé à la main pour l'instant.",
    "",
    "Ce que j'attends en priorité : les 2 MODÈLES de montre les plus probables au maximum, dans le tableau modeles. Chaque modèle est une fiche complète et cohérente : marque, famille (nom commercial ou famille du modèle), reference (référence du modèle), calibre_fabricant et calibre_reference (calibre ou numéro de MODULE ; pour une montre à quartz ou numérique, Casio, Seiko, Citizen…, le numéro de module à 4 chiffres gravé au dos va ici).",
    "",
    "Règles :",
    "- Lis d'abord tout le texte visible (cadran, lunette, fond, mouvement) et recopie-le dans les indices tel qu'il est écrit.",
    "- Recoupe tout avant de répondre : un même modèle n'apparaît qu'une fois, les champs d'un modèle doivent aller ensemble (le calibre doit être celui monté dans ce modèle). Ne propose un second modèle que s'il est vraiment plausible. Appuie-toi sur ta connaissance des catalogues (disposition des affichages, forme du boîtier, inscriptions, couleurs ; pour un calibre : forme des ponts, position du balancier, rotor, nombre de rubis, fonctions).",
    "- Laisse vide (\"\") un champ d'un modèle que tu ne peux pas estimer, plutôt que d'inventer.",
    "- confiance = \"probable\" seulement si le texte qui donne la valeur est lisible sur une photo (marque imprimée, référence ou module gravé). Jamais \"confirme\".",
    "- Pour chaque proposition, indique dans indices ce qui la justifie (texte lu, détail visuel, emplacement) et le numéro de la photo. Si deux candidats se ressemblent, dis ce qui permet de les départager.",
    "- N'invente jamais un texte que tu ne lis pas : un numéro illisible reste absent, même si tu proposes un candidat de modèle.",
    "- photos_a_ajouter : dis précisément quelle photo permettrait de confirmer (par exemple « fond de boîtier à plat, bien éclairé, pour lire le numéro de module et la référence », « gros plan du bas du cadran »).",
    "",
    "Champs autorisés :",
    ...champs,
    "",
    "- modeles[].pourcentage : ta probabilité estimée que ce modèle soit le bon, de 0 à 100. Les deux pourcentages ne dépassent pas 100 au total. Au-dessus de 90 seulement si le nom ou la référence est lisible et net.",
    "- modeles[].conseil : le détail concret qui permet de reconnaître ce modèle face à l'autre, et où le regarder (inscription, position d'un bouton, forme d'un affichage, couleur, référence ou numéro de calibre gravé et son emplacement : sous le balancier, sur un pont, sous le rotor, au dos pour un module quartz).",
    "- propositions : seulement les autres champs (technologie, diamètre, rubis, fonctions…), une valeur par champ, sans doublon.",
    "",
    "Réponds uniquement avec ce JSON, sans texte autour :",
    '{"modeles":[{"rang":1,"pourcentage":60,"marque":"…","famille":"…","reference":"…","calibre_fabricant":"…","calibre_reference":"…","confiance":"suppose","indices":"…","conseil":"…","photo":1}],"propositions":[{"champ":"technologie","valeur":"…","confiance":"suppose","indices":"…","photo":1}],"photos_a_ajouter":["…"],"remarques":"…"}',
    "",
    `(${CONSIGNE_VERSION})`
  ].join("\n");
}
async function idfFichiers(ps) {
  const out = [];
  for (const [n, p] of ps.entries()) {
    const b = await localStore.assets.get(p.asset_id);
    if (!b) continue;
    const ext = (b.type || "image/jpeg").split("/")[1].replace("jpeg", "jpg");
    out.push(new File([b], `${n + 1}-${p.sujet}.${ext}`, { type: b.type || "image/jpeg" }));
  }
  return out;
}
async function copier(txt) {
  try { await navigator.clipboard.writeText(txt); return true; }
  catch {
    const t = h("textarea", { style: "position:fixed;opacity:0" }, txt); document.body.append(t); t.select();
    let ok = false; try { ok = document.execCommand("copy"); } catch {} t.remove(); return ok;
  }
}
function sheetClaude(x) {
  const ps = idfPhotos(x);
  const consigne = consigneClaude(x, ps);
  let fichiers = null;
  const etat = h("p", { class: "note", text: "Préparation des photos…" });
  const btnPartager = h("button", { class: "btn primary", type: "button", disabled: true }, "1. Partager vers Claude");
  idfFichiers(ps).then((f) => {
    fichiers = f;
    const ok = typeof navigator.share === "function" && navigator.canShare && f.length && navigator.canShare({ files: f });
    btnPartager.disabled = !ok;
    etat.textContent = ok ? `${f.length} photo(s) prêtes.` : "Ce navigateur ne sait pas partager des photos vers une autre appli. Copie la consigne, puis joins les photos à la main dans Claude.";
  }, () => { etat.textContent = "Photos illisibles depuis le stockage local."; });
  btnPartager.addEventListener("click", () => {
    if (!fichiers) return;
    copier(consigne);
    navigator.share({ files: fichiers, text: consigne, title: `${x.code} · ${x.intitule}` })
      .then(() => toast("Partagé. Colle la réponse de Claude ici ensuite."))
      .catch((e) => { if (!e || e.name !== "AbortError") toast("Partage impossible : copie la consigne et joins les photos à la main."); });
  });
  openSheet("Analyser avec Claude",
    h("ol", { class: "small", style: "margin:0;padding-left:18px;display:flex;flex-direction:column;gap:6px" },
      h("li", { text: "Partage vers l'appli Claude et envoie le message (la consigne est aussi dans le presse-papier)." }),
      h("li", { text: "Copie la réponse de Claude, reviens ici, touche « Coller la réponse »." })),
    etat,
    h("div", { class: "btns" },
      btnPartager,
      h("button", { class: "btn", type: "button", onclick: async () => toast((await copier(consigne)) ? "Consigne copiée" : "Copie impossible : sélectionne le texte ci-dessous") }, "Copier la consigne seule"),
      h("button", { class: "btn", type: "button", onclick: () => { closeSheet(); collerReponse(x); } }, "2. Coller la réponse")),
    h("details", { class: "how" }, h("summary", { text: "Voir la consigne envoyée" }), h("pre", { class: "textblock small mono", style: "margin:8px 0 0" }, consigne)),
    h("p", { class: "note", text: "Les photos ne quittent ton téléphone que par ce partage, vers l'appli que tu choisis. Horologium n'envoie rien lui-même." }));
}
function lireReponseClaude(txt) {
  let s = String(txt || "").trim();
  const fence = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) s = fence[1].trim();
  const a = s.indexOf("{"), b = s.lastIndexOf("}");
  if (a < 0 || b <= a) throw new Error("Aucun bloc JSON trouvé dans la réponse. Demande à Claude de répondre avec le JSON seul.");
  let data;
  try { data = JSON.parse(s.slice(a, b + 1)); } catch { throw new Error("Le JSON de la réponse est mal formé. Copie toute la réponse, ou redemande le JSON à Claude."); }
  if (!data || typeof data !== "object") throw new Error("Réponse inattendue.");
  const props = [], ecartees = [];
  for (const r of Array.isArray(data.propositions) ? data.propositions : []) {
    const def = r && champIdf(String(r.champ || "").trim());
    if (!def) { ecartees.push(`champ inconnu « ${r && r.champ} »`); continue; }
    const valeur = normaliserValeur(def, r.valeur);
    if (valeur == null) { ecartees.push(`${def.l} : valeur vide ou invalide`); continue; }
    const indices = String(r.indices || "").trim();
    let confiance = r.confiance === "probable" ? "probable" : "suppose";
    if (!indices) confiance = "suppose";
    const rang = Number.isInteger(r.rang) && r.rang > 0 && r.rang < 10 ? r.rang : null;
    const pct = Number.isFinite(Number(r.pourcentage)) && r.pourcentage !== "" && r.pourcentage != null ? Math.max(0, Math.min(confiance === "probable" ? 95 : 85, Math.round(Number(r.pourcentage)))) : null;
    const conseil = typeof r.conseil === "string" ? r.conseil.trim().slice(0, 400) : "";
    props.push({ champ: def.k, valeur, confiance, rang, pct, conseil, indices: indices || "Aucun indice cité par l'IA", photo: Number.isInteger(r.photo) ? r.photo : null, demandee: r.confiance });
  }
  const modeles = lireModeles(data, props, ecartees);
  const aAjouter = (Array.isArray(data.photos_a_ajouter) ? data.photos_a_ajouter : []).map((v) => String(v).trim()).filter(Boolean).slice(0, 8);
  return { props, modeles, ecartees, photos_a_ajouter: aAjouter, remarques: typeof data.remarques === "string" ? data.remarques.trim().slice(0, 400) : "" };
}
/* Modèles candidats : au plus 2 fiches cohérentes (marque, modèle, référence, calibre), dédoublonnées et classées
   par pourcentage. Une réponse à l'ancienne consigne (candidats champ par champ) est regroupée par rang.
   Les propositions de ces champs sont retirées de props pour ne pas apparaître deux fois. */
function lireModeles(data, props, ecartees) {
  const bruts = Array.isArray(data.modeles) ? data.modeles.slice() : [];
  if (!bruts.length) {
    const rangs = [...new Set(props.filter((p) => CHAMPS_MODELE.includes(p.champ)).map((p) => p.rang || 1))].sort().slice(0, 2);
    for (const r of rangs) {
      const m = { rang: r, conseil: [], indices: [] };
      for (const k of CHAMPS_MODELE) {
        const p = props.find((q) => q.champ === k && (q.rang || 1) === r) || props.find((q) => q.champ === k && !q.rang);
        if (!p) continue;
        m[k] = p.valeur;
        if (k === "famille" || m.pourcentage == null) m.pourcentage = p.pct;
        if (p.confiance === "probable" && k !== "marque") m.confiance = "probable";
        if (p.conseil) m.conseil.push(p.conseil);
        if (p.indices && !m.indices.includes(p.indices)) m.indices.push(p.indices);
        if (m.photo == null) m.photo = p.photo;
      }
      m.conseil = m.conseil.join(" ; "); m.indices = m.indices.join(" ; ");
      bruts.push(m);
    }
  }
  for (let i = props.length - 1; i >= 0; i--) if (CHAMPS_MODELE.includes(props[i].champ)) props.splice(i, 1);
  const out = [];
  for (const b of bruts) {
    if (!b || typeof b !== "object") continue;
    const valeurs = {};
    for (const k of CHAMPS_MODELE) { const v = normaliserValeur(champIdf(k), b[k]); if (v != null) valeurs[k] = v; }
    if (!valeurs.famille && !valeurs.reference && !valeurs.calibre_reference) { ecartees.push("modèle sans nom, référence ni calibre"); continue; }
    const indices = String(b.indices || "").trim().slice(0, 600);
    const confiance = b.confiance === "probable" && indices ? "probable" : "suppose";
    const n = Number(b.pourcentage);
    const pct = b.pourcentage != null && b.pourcentage !== "" && Number.isFinite(n) ? Math.max(0, Math.min(confiance === "probable" ? 95 : 85, Math.round(n))) : null;
    const cle = modeleCle(valeurs);
    const deja = out.find((o) => o.cle === cle);
    if (deja) { if ((pct || 0) > (deja.pct || 0)) deja.pct = pct; continue; }
    out.push({ cle, valeurs, pct, confiance, conseil: String(b.conseil || "").trim().slice(0, 500), indices: indices || "Aucun indice cité par l'IA", photo: Number.isInteger(b.photo) ? b.photo : null });
  }
  return out.sort((a, b) => (b.pct ?? -1) - (a.pct ?? -1)).slice(0, 2).map((m, i) => ({ ...m, rang: i + 1 }));
}
const CHAMPS_MODELE = ["marque", "famille", "reference", "calibre_fabricant", "calibre_reference"];
const idfSimple = (v) => String(v || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\(.*?\)/g, "").replace(/[^a-z0-9]+/g, "");
const modeleCle = (v) => [v.marque, v.famille, v.reference].map(idfSimple).join("|");
function modeleNom(m) { return [m.valeurs.marque, m.valeurs.famille].filter(Boolean).join(" ") || m.valeurs.reference || "Modèle sans nom"; }
function modeleSous(m) {
  const v = m.valeurs;
  return [v.reference && v.famille ? "Réf. " + v.reference : null, v.calibre_reference ? "Calibre " + [v.calibre_fabricant, v.calibre_reference].filter(Boolean).join(" ") : null].filter(Boolean).join(" · ");
}
async function enregistrerReponse(x, texte, outil) {
  const r = lireReponseClaude(texte);
  const ps = idfPhotos(x);
  const aid = uid(), quand = nowISO();
  const x0 = byId("identifications", x.id) || x;
  const ia = /^Gemini/.test(outil || "") ? "Gemini" : "Claude";
  /* Une nouvelle analyse remplace les propositions et les modèles encore en attente : pas de doublons d'une analyse à l'autre. */
  const cur = clone(x0.propositions || []).filter((p) => p.decision || p.origine !== "ia");
  const choisi = (x0.modeles || []).some((m) => m.decision === "choisi");
  const modeles = clone(x0.modeles || []).filter((m) => m.decision);
  if (!choisi) for (const m of r.modeles) {
    const ph = m.photo && ps[m.photo - 1];
    modeles.push({ id: uid(), rang: m.rang, valeurs: m.valeurs, pct: m.pct, confiance: m.confiance, conseil: m.conseil || null, indices: m.indices, origine: "ia", ia, analyse_id: aid, photo_id: ph ? ph.id : null, propose_le: quand, decision: null });
  }
  const vus = new Set(cur.filter((p) => p.decision).map((p) => p.champ + "|" + idfSimple(p.valeur)));
  for (const p of r.props) {
    const k = p.champ + "|" + idfSimple(p.valeur);
    if (vus.has(k) || cur.some((c) => !c.decision && c.champ === p.champ)) continue;
    vus.add(k);
    const ph = p.photo && ps[p.photo - 1];
    cur.push({ id: uid(), champ: p.champ, valeur: p.valeur, confiance: p.confiance, rang: p.rang || null, pct: p.pct ?? null, conseil: p.conseil || null, indices: p.indices + (p.demandee === "confirme" ? " (l'IA avait indiqué « confirmé », ramené à « supposé »)" : ""), origine: "ia", ia: /^Gemini/.test(outil || "") ? "Gemini" : "Claude", analyse_id: aid, photo_id: ph ? ph.id : null, propose_le: quand, decision: null });
  }
  const analyses = clone((byId("identifications", x.id) || x).analyses || []);
  analyses.push({ id: aid, outil: outil || "Claude (appli), réponse collée", consigne_version: CONSIGNE_VERSION, recu_le: quand, photos_ids: ps.map((p) => p.id), texte_brut: texte.slice(0, 20000), nb_propositions: r.props.length, nb_modeles: r.modeles.length, ecartees: r.ecartees, photos_a_ajouter: r.photos_a_ajouter, remarques: r.remarques });
  await patch("identifications", x.id, { propositions: cur, modeles, analyses });
  if (r.modeles.length && !choisi) return `${r.modeles.length} modèle(s) proposé(s)${r.props.length ? ` · ${r.props.length} autre(s) détail(s)` : ""}`;
  return r.props.length ? `${r.props.length} proposition(s) à valider${r.ecartees.length ? ` · ${r.ecartees.length} écartée(s)` : ""}` : "Aucune proposition : Claude n'a pas pu conclure";
}
function formReponseClaude(x, erreur) {
  openForm({
    title: "Coller la réponse de Claude",
    intro: h("p", { class: erreur ? "form-err" : "note", text: erreur || "Colle la réponse entière de Claude." }),
    fields: [{ name: "texte", label: "Réponse de Claude", type: "textarea", required: true, placeholder: '{"propositions":[…]}' }],
    submit: "Lire la réponse",
    onSubmit: async (v) => enregistrerReponse(x, v.texte)
  });
}
function analyseSheet(a) {
  openSheet(`Analyse du ${fmtDate(a.recu_le)}`,
    h("dl", { class: "dl" },
      h("dt", { text: "Outil" }), h("dd", { text: a.outil }),
      h("dt", { text: "Reçue le" }), h("dd", { text: new Date(a.recu_le).toLocaleString("fr-FR") }),
      h("dt", { text: "Photos" }), h("dd", { text: String((a.photos_ids || []).length) }),
      h("dt", { text: "Propositions" }), h("dd", { text: String(a.nb_propositions) }),
      (a.ecartees || []).length ? [h("dt", { text: "Écartées" }), h("dd", { text: a.ecartees.join(" ; ") })] : null,
      a.remarques ? [h("dt", { text: "Remarques" }), h("dd", { text: a.remarques })] : null),
    h("p", { class: "eyebrow", text: "Réponse brute" }),
    h("pre", { class: "textblock small mono card", style: "margin:0" }, a.texte_brut));
}

/* ---------- Raccourcis ajoutés pour réduire la saisie ---------- */
async function retenir(x, liste) {
  const cur = clone((byId("identifications", x.id) || x).propositions || []);
  const quand = nowISO();
  let n = 0;
  for (const p of liste) {
    const q = cur.find((c) => c.id === p.id);
    if (!q || q.decision) continue;
    Object.assign(q, { decision: "confirmee", decide_le: quand, valeur_retenue: q.valeur, confiance_retenue: q.confiance === "confirme" ? "probable" : q.confiance, verification: null });
    n++;
  }
  await patch("identifications", x.id, { propositions: cur });
  const x2 = byId("identifications", x.id);
  if (x2 && x2.montre_id) { await inscrire(x2); return `${n} retenue(s) et inscrite(s) sur la fiche`; }
  return n > 1 ? `${n} propositions retenues` : "Proposition retenue";
}
async function toutRetenir(x) {
  try { toast(await retenir(x, meilleuresPropositions(propsAttente(byId("identifications", x.id) || x)))); } catch (e) { toast(e.message); }
}
function nomDepuisRetenues(x) {
  const ret = (k) => { const p = (x.propositions || []).filter((q) => q.champ === k && (q.decision === "confirmee" || q.decision === "corrigee")).pop(); return p ? p.valeur_retenue : null; };
  const nom = [ret("marque"), ret("famille")].filter(Boolean).join(" ");
  return nom || x.intitule;
}
function formRenommer(x) {
  openForm({
    title: "Renommer le dossier",
    fields: [{ name: "intitule", label: "Nom", required: true, value: x.intitule }],
    onSubmit: async (v) => { await patch("identifications", x.id, { intitule: v.intitule, intitule_auto: false }); return "Dossier renommé"; }
  });
}
/* Lit directement le presse-papier ; sinon ouvre la zone de collage. */
async function collerReponse(x) {
  let txt = "";
  try { txt = navigator.clipboard && navigator.clipboard.readText ? await navigator.clipboard.readText() : ""; } catch {}
  if (txt && txt.includes("{")) {
    try { toast(await enregistrerReponse(x, txt)); return; } catch (e) { formReponseClaude(x, e.message); return; }
  }
  formReponseClaude(x);
}

/* ---------- Analyse automatique par Gemini (clé Google AI Studio de l'utilisateur) ----------
   La clé reste dans le stockage du navigateur (localStorage) : jamais dans le dépôt, jamais dans l'export. */
const GEMINI_API = "https://generativelanguage.googleapis.com/v1beta";
const GEMINI_MODELE_DEFAUT = "gemini-3.5-flash-lite"; // recommandé par Google le 2026-12-05 (gemini-2.5-flash fermé aux nouveaux comptes)
function lsGet(k) { try { return localStorage.getItem(k) || ""; } catch { return ""; } }
function lsSet(k, v) { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch {} }
const geminiCle = () => lsGet("horologium-gemini-cle");
const geminiModele = () => lsGet("horologium-gemini-modele") || GEMINI_MODELE_DEFAUT;
async function geminiFetch(chemin, cle, init) {
  const r = await fetch(`${GEMINI_API}/${chemin}`, { ...(init || {}), headers: { "Content-Type": "application/json", "x-goog-api-key": cle } });
  let j = null; try { j = await r.json(); } catch {}
  if (!r.ok) {
    const msg = (j && j.error && j.error.message) || `Erreur ${r.status}`;
    const e = new Error(r.status === 429 ? "Quota gratuit de Gemini épuisé pour le moment." : r.status === 400 && /api key/i.test(msg) ? "Clé Google AI Studio refusée." : r.status === 403 ? "Clé sans accès à l'API Gemini." : "Gemini : " + msg);
    e.status = r.status; e.brut = msg;
    // Modèle retiré ou inconnu : l'appelant essaiera un autre modèle (Google nomme souvent le remplaçant).
    e.modeleRefuse = r.status === 404 || /no longer available|not found|not supported|deprecated|retired/i.test(msg);
    const sugg = msg.match(/use (?:models\/)?(gemini-[\w.-]+)/i);
    e.suggestion = sugg ? sugg[1].replace(/[.-]+$/, "") : null;
    throw e;
  }
  return j;
}
/* Choisit un modèle « flash » disponible pour cette clé, au cas où le modèle par défaut aurait été retiré. */
/* Choisit le modèle « flash » le plus récent disponible pour cette clé, hors modèles déjà refusés. */
function geminiRefuses() { try { return JSON.parse(lsGet("horologium-gemini-refuses") || "[]"); } catch { return []; } }
async function geminiChoisirModele(cle, exclus) {
  const ex = new Set([...(exclus || []), ...geminiRefuses()]);
  const j = await geminiFetch("models?pageSize=200", cle);
  const ok = (j.models || []).filter((m) => (m.supportedGenerationMethods || []).includes("generateContent")).map((m) => m.name.replace(/^models\//, "")).filter((n) => !ex.has(n));
  const ver = (n) => parseFloat((n.match(/^gemini-(\d+(?:\.\d+)?)/) || [])[1] || 0);
  const stables = ok.filter((n) => /^gemini-\d+(\.\d+)?-flash(-lite)?$/.test(n))
    .sort((a, b) => ver(b) - ver(a) || (/-lite$/.test(a) ? 1 : 0) - (/-lite$/.test(b) ? 1 : 0));
  if (stables.length) return stables[0];
  if (!ex.has(GEMINI_MODELE_DEFAUT) && ok.includes(GEMINI_MODELE_DEFAUT)) return GEMINI_MODELE_DEFAUT;
  const autre = ok.find((n) => /flash/.test(n) && !/image|tts|live|audio|embed/.test(n));
  if (!autre) throw new Error("Aucun modèle Gemini utilisable avec cette clé.");
  return autre;
}
async function photoPourIA(blob) {
  let bmp;
  try { bmp = await createImageBitmap(blob); } catch { return null; }
  const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
  const b = await new Promise((res) => c.toBlob(res, "image/jpeg", 0.85));
  const url = await new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(b); });
  return String(url).split(",")[1];
}
/* Appel à Gemini avec repli automatique quand le modèle n'est plus servi. Renvoie le texte et le modèle utilisé. */
async function geminiGenerer(parts) {
  const cle = geminiCle();
  let modele = geminiModele();
  const corps = JSON.stringify({ contents: [{ role: "user", parts }], generationConfig: { responseMimeType: "application/json", temperature: 0.2 } });
  let j;
  const refuses = [];
  for (let essai = 0; ; essai++) {
    try { j = await geminiFetch(`models/${modele}:generateContent`, cle, { method: "POST", body: corps }); lsSet("horologium-gemini-modele", modele); break; }
    catch (e) {
      if (!e.modeleRefuse || essai >= 3) throw e;
      refuses.push(modele);
      lsSet("horologium-gemini-refuses", JSON.stringify([...new Set([...geminiRefuses(), modele])]));
      modele = e.suggestion && !refuses.includes(e.suggestion) ? e.suggestion : await geminiChoisirModele(cle, refuses);
      toast(`Modèle indisponible, essai avec ${modele}…`);
    }
  }
  const cand = j && j.candidates && j.candidates[0];
  const texte = cand && cand.content && (cand.content.parts || []).map((q) => q.text || "").join("");
  if (!texte) throw new Error("Gemini n'a pas répondu" + (cand && cand.finishReason ? ` (${cand.finishReason})` : (j && j.promptFeedback && j.promptFeedback.blockReason ? ` (${j.promptFeedback.blockReason})` : "")) + ".");
  return { texte, modele };
}
async function analyserGemini(x) {
  const cle = geminiCle();
  if (!cle) { formGemini(); return; }
  if (lsGet("horologium-gemini-accord") !== "oui") { formGemini(x); return; }
  x = byId("identifications", x.id) || x;
  const ps = idfPhotos(x);
  if (!ps.length) { toast("Ajoute d'abord une photo."); return; }
  if (!navigator.onLine) { toast("Hors ligne : utilise l'appli Claude ou réessaie plus tard."); return; }
  S.idfAnalyse = x.id; render(false);
  try {
    const parts = [{ text: consigneClaude(x, ps) }];
    for (const p of ps) {
      const b = await localStore.assets.get(p.asset_id);
      const data = b && (await photoPourIA(b));
      if (data) parts.push({ inline_data: { mime_type: "image/jpeg", data } });
    }
    const { texte, modele } = await geminiGenerer(parts);
    toast(await enregistrerReponse(x, texte, `Gemini (${modele}) via Google AI Studio, automatique`));
  } catch (e) {
    S.idfAnalyse = null; render(false);
    openSheet("Analyse impossible",
      h("p", { class: "banner warn", text: e.message || String(e) }),
      h("p", { class: "small", text: e.status === 429 ? "Le quota gratuit se recharge au bout d'un moment (par minute et par jour). En attendant, passe par ton appli Claude." : "Tu peux passer par ton appli Claude à la place." }),
      h("div", { class: "btns" },
        h("button", { class: "btn primary", type: "button", onclick: () => { closeSheet(); sheetClaude(x); } }, "Envoyer à l'appli Claude"),
        h("button", { class: "btn", type: "button", onclick: () => { closeSheet(); formGemini(); } }, "Réglages Gemini")));
    return;
  }
  S.idfAnalyse = null; render(false);
}
function formGemini(apres) {
  const cle = geminiCle();
  openForm({
    title: "Analyse automatique (Gemini)",
    intro: [
      h("p", { class: "small", text: "Avec une clé gratuite Google AI Studio, Horologium envoie lui-même tes photos à Gemini et affiche ses propositions, sans passer par une autre appli." }),
      h("details", { class: "how", open: cle ? null : true }, h("summary", { text: "Créer la clé (2 minutes)" }),
        h("ol", { style: "margin:6px 0 0;padding-left:18px;display:flex;flex-direction:column;gap:4px" },
          h("li", null, "Ouvre ", h("a", { href: "https://aistudio.google.com/apikey", target: "_blank", rel: "noopener" }, "aistudio.google.com/apikey"), " et connecte-toi avec ton compte Google."),
          h("li", { text: "Touche « Create API key » (Créer une clé API), accepte les conditions." }),
          h("li", { text: "Copie la clé (elle commence par « AIza ») et colle-la ci-dessous." })),
        h("p", { class: "note", text: "Aucune carte bancaire n'est demandée pour l'offre gratuite. Elle a un quota limité par minute et par jour ; quand il est épuisé, Horologium te propose l'appli Claude." })),
      h("p", { class: "banner warn", text: "Sur l'offre gratuite, Google peut conserver et utiliser les photos et textes envoyés pour améliorer ses produits, et des personnes peuvent les relire. N'envoie rien de privé (papiers, visages, adresse)." })
    ],
    fields: [
      { name: "cle", label: "Clé API Google AI Studio", value: cle, placeholder: "AIza…", hint: "Gardée uniquement sur ce téléphone. Elle n'est ni dans le dépôt, ni dans les sauvegardes exportées." },
      { name: "accord", label: "J'ai compris que Google peut utiliser les photos envoyées", type: "check", value: lsGet("horologium-gemini-accord") === "oui" }
    ],
    submit: "Enregistrer",
    extra: cle ? [{ label: "Supprimer la clé", danger: true, onClick: async () => { lsSet("horologium-gemini-cle", ""); lsSet("horologium-gemini-modele", ""); closeSheet(); render(false); toast("Clé supprimée"); } }] : [],
    onSubmit: async (v) => {
      const k = (v.cle || "").replace(/\s/g, "");
      if (!k) throw new Error("Colle la clé, ou ferme cette fenêtre pour garder l'appli Claude.");
      if (!v.accord) throw new Error("Coche la case pour confirmer.");
      if (navigator.onLine) {
        try { lsSet("horologium-gemini-modele", await geminiChoisirModele(k)); }
        catch (e) { if (e.status === 400 || e.status === 401 || e.status === 403) throw e; }
      }
      lsSet("horologium-gemini-cle", k); lsSet("horologium-gemini-accord", "oui");
      if (geminiCle() !== k) throw new Error("Ce navigateur refuse d'enregistrer la clé (navigation privée ?).");
      render(false);
      if (apres) setTimeout(() => analyserGemini(apres), 50);
      return "Clé enregistrée : l'analyse se lance dès tes photos prises";
    }
  });
}

/* ---------- Recherche visuelle complémentaire : Google Lens ----------
   Google Lens n'a pas d'API publique. L'envoi direct du fichier à lens.google.com depuis la page
   est refusé par Google (erreur 403 : il n'accepte que ses propres pages et le navigateur Chrome).
   On passe donc par le partage Android (appli Google / Lens), ou on enregistre la photo puis on
   ouvre Lens pour la choisir. Les résultats restent dans Lens ; ce que Léo en retient revient ici
   comme proposition « relevée », confiance « supposé » par défaut. */
const LENS_PAGE = "https://lens.google.com/";
async function fichierLens(p) {
  const b = await localStore.assets.get(p.asset_id);
  if (!b) throw new Error("Photo illisible depuis le stockage local.");
  let jpg = b;
  try {
    const bmp = await createImageBitmap(b), k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas"); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
    jpg = (await new Promise((res) => c.toBlob(res, "image/jpeg", 0.88))) || b;
  } catch {}
  return new File([jpg], "montre-" + new Date().toISOString().slice(0, 10) + ".jpg", { type: "image/jpeg" });
}
async function partagerLens(p) {
  const f = await fichierLens(p);
  if (!navigator.canShare || !navigator.canShare({ files: [f] })) throw new Error("Partage de photo impossible dans ce navigateur : utilise « Enregistrer la photo ».");
  await navigator.share({ files: [f] });
}
async function enregistrerPourLens(p) {
  const f = await fichierLens(p);
  const url = URL.createObjectURL(f);
  const a = h("a", { href: url, download: f.name, style: "display:none" });
  document.body.append(a); a.click();
  setTimeout(() => { a.remove(); URL.revokeObjectURL(url); }, 4000);
  toast("Photo enregistrée dans Téléchargements");
}
function sheetLens(x) {
  const ps = idfPhotos(x);
  let choisie = ps[0];
  const vignettes = ps.length > 1 ? h("div", { class: "photos" }, ps.map((p, n) => {
    const bt = h("button", { class: "photo", type: "button", "aria-pressed": n === 0 ? "true" : "false", style: n === 0 ? "outline:3px solid var(--accent)" : null, "aria-label": "Photo " + (n + 1) }, h("img", { src: blobUrl(p.asset_id), alt: "" }));
    bt.addEventListener("click", () => { choisie = p; vignettes.querySelectorAll(".photo").forEach((el) => { el.style.outline = ""; el.setAttribute("aria-pressed", "false"); }); bt.style.outline = "3px solid var(--accent)"; bt.setAttribute("aria-pressed", "true"); });
    return bt;
  })) : null;
  const n = () => ps.indexOf(choisie) + 1;
  openSheet("Recherche visuelle (Google Lens)",
    h("p", { class: "small", text: "Google Lens cherche sur le web des images qui ressemblent à ta photo : modèle, cadran, annonces. C'est un complément : une ressemblance n'est pas une identification." }),
    vignettes ? [h("p", { class: "note", text: "Choisis la photo à chercher (le cadran donne en général les meilleurs résultats) :" }), vignettes] : null,
    typeof navigator.share === "function" ? [
      h("div", { class: "btns" },
        h("button", { class: "btn primary", type: "button", onclick: async () => { try { await partagerLens(choisie); } catch (e) { if (!e || e.name !== "AbortError") toast(e.message); } } }, icon("search"), "Partager vers Google Lens")),
      h("p", { class: "note", text: "Dans la liste de partage, choisis « Google » ou « Lens » (parfois « Rechercher l'image »). Lens s'ouvre avec la photo." })] : null,
    h("p", { class: "note", text: "Autre façon : enregistre la photo, ouvre Google Lens, touche l'icône image et choisis-la (elle est dans Téléchargements)." }),
    h("div", { class: "btns" },
      h("button", { class: "btn", type: "button", onclick: async () => { try { await enregistrerPourLens(choisie); } catch (e) { toast(e.message); } } }, "1. Enregistrer la photo"),
      h("a", { class: "btn", href: LENS_PAGE, target: "_blank", rel: "noopener", style: "color:inherit;text-decoration:none" }, "2. Ouvrir Google Lens")),
    h("p", { class: "note", text: "La photo est envoyée à Google, qui peut la conserver." }),
    h("button", { class: "btn", type: "button", onclick: () => { closeSheet(); formProposition(x, null, `Google Lens (recherche visuelle), photo ${n()} : `); } }, "Noter ce que Lens a trouvé"));
}

/* Une seule proposition par champ pour « Retenir les meilleures » : le candidat de rang le plus bas (n° 1) ; les autres restent à décider. */
function meilleuresPropositions(liste) {
  const parChamp = new Map();
  for (const p of liste) { const cur = parChamp.get(p.champ); if (!cur || (p.rang || 99) < (cur.rang || 99)) parChamp.set(p.champ, p); }
  return liste.filter((p) => parChamp.get(p.champ) === p);
}

/* Pourcentage estimé par l'IA quand il existe, sinon le niveau de confiance. Couleur : ≥ 70 % vert-bleu, ≥ 40 % orange, sinon gris. */
function pillConfiance(p) {
  if (p.pct == null) return pill(CONFIANCE.label(p.confiance), CONF_CLASS[p.confiance]);
  return pill(`${p.pct} %`, p.pct >= 70 ? "accent" : p.pct >= 40 ? "warn" : "");
}

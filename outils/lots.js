/* ---------- Lots de montres (Leboncoin) ----------
   Leboncoin n'a pas d'API publique, ses conditions et son robots.txt interdisent l'extraction automatique,
   et une page web ne peut pas lire ses annonces (CORS). Horologium ne lit donc jamais Leboncoin :
   il ouvre la recherche dans le navigateur ou l'appli Leboncoin, puis Léo lui donne une annonce
   (partage du lien, captures d'écran, photos, description collée). Gemini analyse ces éléments,
   et Horologium croise sa réponse avec les listes Brocante (prix sourcés) et le référentiel. */
const LOT_CONSIGNE = "lot-3";
const LOT_DETECTION = "lot-det-1";
const LBC_RECHERCHE_DEFAUT = "lot de montres anciennes";
const LBC_SUGGESTIONS = ["lot de montres anciennes", "lot montres mécaniques", "lot montres à réparer", "lot montres anciennes pour pièces"];
const lbcRecherche = () => lsGet("horologium-lbc-recherche") || LBC_RECHERCHE_DEFAUT;
const lbcUrl = (q) => "https://www.leboncoin.fr/recherche?text=" + encodeURIComponent(q).replace(/%20/g, "+");
const LOT_VERDICTS = {
  pepite: ["Pépite possible", "ok"],
  vaut_le_coup: ["Vaut le coup", "ok"],
  a_voir: ["À voir de plus près", "accent"],
  sans_interet: ["Sans intérêt pour toi", "bad"],
  non_concluant: ["Pas assez d'éléments", "warn"]
};
const LOT_INTERETS = {
  pepite: ["Pépite possible", "ok"],
  bonne_base: ["Bonne pour apprendre", "ok"],
  courante: ["Courante", ""],
  a_eviter: ["À éviter pour débuter", "bad"],
  inconnue: ["Intérêt inconnu", "warn"]
};
const LOT_MOUVEMENTS = { mecanique_manuel: "Mécanique, remontage manuel", automatique: "Mécanique automatique", quartz: "Quartz", electrique: "Électrique ou électronique ancienne", numerique: "Numérique", inconnu: "Mouvement inconnu" };
const LOT_AVIS = { interesse: ["Ça m'intéresse", "ok"], passe: ["Je passe", "bad"] };
const LOTS = { analyse: null, etape: "", partageVu: false };

const lotPhotos = (lot) => photosDe("lot", lot.id);
const lotsTous = () => (S.data.lots || []).slice().sort((a, b) => (b.cree_le || "").localeCompare(a.cree_le || ""));

/* Repères d'Horologium (pages Brocante), avec leurs prix sourcés, pour croiser l'analyse. */
let LOT_REPERES = null;
function lotReperes() {
  if (LOT_REPERES) return LOT_REPERES;
  const C = BROC_CHERCHER, D = BROC_COTES, out = [];
  for (const p of C.priorites) out.push({ id: "prio-" + p.rang, groupe: "prio", nom: p.nom, detail: p.calibre, prix: p.prix || [], sources: C.sources, mod: p.mod || null, cal: p.cal || null, vers: { t: "broc" } });
  for (const p of C.annees) out.push({ id: "annee-" + p.id, groupe: "annee", nom: p.nom, detail: p.calibre, prix: p.prix || [], sources: C.sources, vers: { t: "broc" } });
  for (const p of C.candidats) out.push({ id: "piste-" + p.id, groupe: "piste", nom: p.titre, detail: p.resume, prix: [], sources: C.sources, vers: { t: "broc" } });
  C.eviter.forEach((p, i) => out.push({ id: "eviter-" + (i + 1), groupe: "eviter", nom: p.titre, prix: [], sources: C.sources, vers: { t: "broc" } }));
  for (const p of D.anciens) out.push({ id: "ancien-" + brocCle(p.nom), groupe: "ancien", nom: p.nom, prix: p.prix || [], sources: D.sources, mod: p.ref || null, cal: p.cal || null, vers: { t: "broccotes" } });
  for (const p of D.classement_wp) out.push({ id: "wp-" + p.rang, groupe: "classement", nom: p.nom, prix: p.prix || [], sources: D.sources, vers: { t: "broccotes" } });
  for (const p of D.c24_us || []) out.push({ id: "c24-" + p.rang, groupe: "classement", nom: p.nom + (p.ref ? " réf. " + p.ref : ""), prix: p.prix || [], sources: D.sources, vers: { t: "broccotes" } });
  LOT_REPERES = out;
  return out;
}
const LOT_GROUPES = { prio: ["Dans ta liste prioritaire", "ok"], annee: ["Années 50-60 à chercher", "ok"], piste: ["Piste pour débuter", "ok"], ancien: ["Ancien recherché, prix relevé", "accent"], classement: ["Modèle très recherché", "accent"], eviter: ["À éviter pour débuter", "bad"] };
const lotRepere = (id) => lotReperes().find((r) => r.id === id) || null;

/* ---------- Prix de revente : repères sourcés (outils/brocante/cotes.json), liens de ventes, prix notés ---------- */
function lotCotes(m) {
  const mq = idfSimple(m.marque);
  if (!mq) return [];
  const txt = idfSimple([m.modele, m.reference, m.texte_lu].join(" "));
  const deMarque = LOT_COTES.cotes.filter((c) => idfSimple(c.marque) === mq);
  const precis = deMarque.filter((c) => c.mots.some((w) => txt.includes(idfSimple(w))));
  return precis.length ? precis : deMarque.filter((c) => !c.mots.length);
}
function lotPrixDe(m) {
  const rep = m.repere && lotRepere(m.repere);
  return [...(rep && rep.prix.length ? [{ nom: rep.nom, prix: rep.prix, sources: rep.sources }] : []), ...lotCotes(m).map((c) => ({ nom: c.nom, prix: c.prix, sources: LOT_COTES.sources }))];
}
function lotPrixCourt(liste) {
  const vendus = liste.filter((p) => p.type === "vendu" && p.valeur != null);
  if (vendus.length) {
    const dev = vendus[0].devise, v = vendus.filter((p) => p.devise === dev).map((p) => p.valeur);
    return `${vendus.length > 1 ? brocMoney(Math.min(...v), dev) + " à " + brocMoney(Math.max(...v), dev) : brocMoney(v[0], dev)} (vendu${vendus.length > 1 ? "es" : "e"} aux enchères)`;
  }
  const d = liste.find((p) => p.mediane != null);
  if (d) return `${brocMoney(d.mediane, d.devise)} (prix demandé, médiane)`;
  const a = liste[0];
  return a ? `${brocMoney(a.bas ?? a.valeur, a.devise)}${a.haut ? " – " + brocMoney(a.haut, a.devise) : a.plus ? " et plus" : ""} (${(BROC_TYPES[a.type] || [a.type])[0].toLowerCase()})` : "";
}
const lotRequete = (m) => [m.marque, m.modele, m.reference].filter(Boolean).join(" ");
function lotLiensVentes(m) {
  const q = lotRequete(m);
  if (!q) return null;
  const e = encodeURIComponent(q);
  return h("div", { class: "btns" },
    h("a", { class: "btn small", href: `https://www.ebay.fr/sch/i.html?_nkw=${e}&LH_Sold=1&LH_Complete=1`, target: "_blank", rel: "noopener" }, "Ventes réussies eBay"),
    h("a", { class: "btn small", href: `https://www.catawiki.com/fr/s?q=${e}`, target: "_blank", rel: "noopener" }, "Catawiki"),
    h("a", { class: "btn small", href: `https://www.chrono24.fr/search/index.htm?query=${e}`, target: "_blank", rel: "noopener" }, "Chrono24"));
}
const LOT_ETATS_PRIX = L([["restauree", "Restaurée ou révisée"], ["marche", "Fonctionne, non révisée"], ["a_reviser", "À réviser ou en panne"], ["inconnu", "État non précisé"]]);
const lotCleNote = (lot, m) => `${(lot.resultat && lot.resultat.analyse_id) || "x"}:${m.n}`;
function formPrixVu(lot, m) {
  openForm({
    title: "Noter un prix vu",
    intro: h("p", { class: "note", text: `Pour ${lotMontreNom(m)} : un prix que tu as vu toi-même (vente terminée, annonce), avec son lien.` }),
    fields: [
      { name: "montant", label: "Montant", type: "decimal", required: true, half: true },
      { name: "devise", label: "Devise", type: "select", options: [["EUR", "€"], ["USD", "$US"], ["GBP", "£"], ["CHF", "CHF"]], half: true },
      { name: "type", label: "Type", type: "select", options: [["vendu", "Prix vendu (vente terminée)"], ["demande", "Prix demandé (annonce)"]] },
      { name: "etat", label: "État de la montre vendue", type: "select", options: LOT_ETATS_PRIX.list },
      { name: "url", label: "Lien", placeholder: "https://…" },
      { name: "le", label: "Date de la vente ou de l'annonce", type: "date", value: today() }
    ],
    onSubmit: async (v) => {
      if (v.montant == null || v.montant <= 0) throw new Error("Montant invalide.");
      const cle = lotCleNote(lot, m), notes = { ...(lot.prix_notes || {}) };
      notes[cle] = [...(notes[cle] || []), { id: uid(), valeur: v.montant, devise: v.devise, type: v.type, etat: v.etat, url: v.url, le: v.le, note_le: nowISO() }];
      await patch("lots", lot.id, { prix_notes: notes });
      return "Prix noté";
    }
  });
}
function lotBlocPrix(lot, m) {
  const refs = lotPrixDe(m);
  const notes = ((lot.prix_notes || {})[lotCleNote(lot, m)]) || [];
  return h("div", { class: "lot-repere" },
    h("span", { class: "ac-h", text: "Prix de revente : repères" }),
    refs.length ? refs.map((x) => h("div", null, h("p", { class: "small", style: "margin:4px 0 0;font-weight:600", text: x.nom }), x.prix.map((p) => brocPrix(p, x.sources))))
      : h("p", { class: "note", style: "margin:0", text: lotRequete(m) ? "Aucun prix relevé dans Horologium pour ce modèle." : "Montre non identifiée : pas de prix à chercher." }),
    notes.map((n) => h("div", { class: "broc-prix" },
      h("div", { class: "broc-prix-l" }, h("span", { class: "broc-montant", text: brocMoney(n.valeur, n.devise) }), pill(n.type === "vendu" ? "Prix vendu" : "Prix demandé", n.type === "vendu" ? "ok" : "warn"), pill("Relevé par toi", "accent")),
      h("span", { class: "sub", text: [LOT_ETATS_PRIX.label(n.etat), n.le ? "le " + fmtDate(n.le) : null].filter(Boolean).join(" · ") }),
      n.url ? h("span", { class: "sub" }, "Source : ", brocLien(n.url, (() => { try { return new URL(n.url).hostname.replace(/^www\./, ""); } catch { return "lien"; } })())) : null)),
    refs.length || notes.length ? h("p", { class: "note", style: "margin:0", text: "Aucune source ne donne de prix « après restauration » : regarde l'état indiqué. Rien n'est converti." }) : null,
    lotLiensVentes(m),
    lotRequete(m) ? h("p", { class: "note", style: "margin:0", text: "Sur eBay, les ventes réussies montrent ce que les acheteurs ont vraiment payé : ouvre-les, puis note ici un prix et son lien." }) : null,
    h("div", { class: "btns" }, h("button", { class: "btn small", type: "button", onclick: () => formPrixVu(lot, m) }, icon("plus"), "Noter un prix vu")));
}

/* ---------- Liste et recherche ---------- */
function viewLots() {
  const q = lbcRecherche();
  const lots = lotsTous();
  const champ = h("input", { class: "search", type: "search", value: q, "aria-label": "Recherche Leboncoin", autocomplete: "off" });
  const ouvrir = () => { const v = champ.value.trim() || LBC_RECHERCHE_DEFAUT; lsSet("horologium-lbc-recherche", v === LBC_RECHERCHE_DEFAUT ? "" : v); lsSet("horologium-lbc-ouvert", String(Date.now())); window.open(lbcUrl(v), "_blank", "noopener"); };
  return ["Lots Leboncoin", [
    lbcRetourRecent() ? h("div", { class: "lot-retour" },
      h("p", { class: "small", style: "margin:0", text: "De retour de Leboncoin ? Choisis les captures de l'annonce : si tu as copié son lien (Partager → Copier le lien), il est ajouté tout seul." }),
      h("div", { class: "btns" },
        h("button", { class: "btn primary", type: "button", onclick: analyserAnnonce }, icon("scan"), "Analyser l'annonce"),
        h("button", { class: "btn small", type: "button", onclick: () => { lsSet("horologium-lbc-ouvert", ""); render(false); } }, "Masquer"))) : null,
    h("section", null,
      h("h1", { text: "Lots de montres" }),
      h("p", { text: "Ouvre la recherche sur Leboncoin, puis donne à Horologium une annonce qui te tente : il repère chaque montre du lot et te dit s'il y a une pépite." })),
    h("section", null, secHead("1. Chercher sur Leboncoin"),
      h("div", { class: "card", style: "display:flex;flex-direction:column;gap:10px" },
        champ,
        h("div", { class: "lot-chips" }, LBC_SUGGESTIONS.map((s) => h("button", { class: "btn small" + (s === q ? " primary" : ""), type: "button", onclick: () => { champ.value = s; lsSet("horologium-lbc-recherche", s === LBC_RECHERCHE_DEFAUT ? "" : s); render(false); } }, s))),
        h("div", { class: "btns" }, h("button", { class: "btn primary", type: "button", onclick: ouvrir }, icon("search"), "Ouvrir sur Leboncoin")),
        h("p", { class: "note", text: "La recherche s'ouvre dans l'appli Leboncoin si elle est installée, sinon dans le navigateur. Pour être prévenu des nouveaux lots, sauvegarde la recherche dans Leboncoin et active ses alertes." }))),
    h("section", null, secHead("2. Analyser une annonce"),
      h("div", { class: "card", style: "display:flex;flex-direction:column;gap:10px" },
        h("ol", { class: "small", style: "margin:0;padding-left:18px;display:flex;flex-direction:column;gap:6px" },
          h("li", { text: "Dans l'annonce, ouvre chaque photo en plein écran et fais une capture. Si les montres sont nombreuses ou petites, zoome avec deux doigts et fais une capture par groupe de montres : c'est ce qui aide le plus. Capture aussi le texte (titre, prix, description)." }),
          h("li", { text: "Touche « Nouveau lot » et choisis ces captures. Tu peux aussi partager l'annonce ou les captures directement vers Horologium depuis Leboncoin ou ta galerie (appli installée)." }),
          h("li", { text: geminiCle() ? "Gemini lit les captures, repère chaque montre et donne son avis." : "Active l'analyse automatique (clé Gemini gratuite), ou passe par ton appli Claude." })),
        h("div", { class: "btns" },
          h("button", { class: "btn primary", type: "button", onclick: nouveauLot }, icon("plus"), "Nouveau lot"),
          geminiCle() ? null : h("button", { class: "btn", type: "button", onclick: () => formGemini() }, "Activer Gemini")))),
    h("section", null, secHead(`Lots analysés${lots.length ? " (" + lots.length + ")" : ""}`),
      listOrEmpty(lots.map(lotRow), "Aucun lot pour l'instant.")),
    h("details", { class: "how" }, h("summary", { text: "Pourquoi Horologium ne lit pas Leboncoin tout seul ?" }),
      h("div", { class: "small", style: "display:flex;flex-direction:column;gap:6px;margin-top:8px" },
        h("p", { style: "margin:0", text: "Leboncoin ne propose pas d'accès public pour les applications, et son fichier robots.txt interdit aux robots ses pages de recherche. La cour d'appel de Paris a condamné en 2021 un site qui recopiait ses annonces (droit des bases de données)." }),
        h("p", { style: "margin:0", text: "Une page web comme Horologium ne peut de toute façon pas lire un autre site depuis le téléphone. Tu parcours donc toi-même Leboncoin, et tu ne donnes à Horologium que les annonces que tu choisis : c'est ce qui est autorisé." }),
        h("p", { class: "note", style: "margin:0" }, "Sources : ", brocLien("https://www.leboncoin.fr/robots.txt", "robots.txt de Leboncoin"), " · ", brocLien("https://www.lemondedudroit.fr/decryptages/73843-protection-site-leboncoin-fr-web-scraping-donnees.html", "CA Paris, 2 février 2021 (Le Monde du droit)"))))
  ]];
}
function lotRow(lot) {
  const ph = lotPhotos(lot)[0];
  const r = lot.resultat;
  const v = r && LOT_VERDICTS[r.verdict];
  const lead = ph ? h("img", { class: "thumb", src: blobUrl(ph.asset_id), alt: "", loading: "lazy" }) : h("span", { class: "thumb-ph" }, icon("watch"));
  return rowBtn({ onclick: () => push({ t: "lot", id: lot.id }), lead, title: `${lot.code} · ${lot.titre || "Lot sans titre"}`,
    sub: [lot.prix_centimes != null ? fmtMoney(lot.prix_centimes) : null, r ? `${(r.montres || []).length} montre(s) repérée(s)` : "pas encore analysé", fmtDate(lot.cree_le)].filter(Boolean).join(" · "),
    end: [v ? pill(v[0], v[1]) : null, lot.avis && LOT_AVIS[lot.avis] ? pill(LOT_AVIS[lot.avis][0], LOT_AVIS[lot.avis][1]) : null].filter(Boolean) });
}

/* ---------- Création et modification ---------- */
function lotDepuisTexte(t) {
  const m = String(t || "").match(/https?:\/\/[^\s]+/);
  return m ? m[0].replace(/[).,;]+$/, "") : "";
}
async function lotCreer(vals, files) {
  const id = uid(), code = nextCode("L-", S.data.lots, 4);
  const doc = { code, titre: vals.titre || "", url: vals.url || "", prix_centimes: vals.prix_centimes ?? null, description: vals.description || "", source: "leboncoin", analyses: [], resultat: null, avis: null, cree_le: nowISO(), modifie_le: nowISO() };
  await put("lots", id, doc);
  push({ t: "lot", id });
  if (files && files.length) await lotAjouterPhotos({ id, ...doc }, files);
  const lot = byId("lots", id) || { id, ...doc };
  if (geminiCle() && lotPhotos(lot).length) analyserLot(lot);
  return lot;
}
/* Retour de Leboncoin ouvert depuis Horologium (dans les 3 dernières heures). Horologium ne peut pas lire
   la page Leboncoin : le bouton prend les captures choisies et, s'il est dans le presse-papier, le lien de l'annonce. */
function lbcRetourRecent() { const t = Number(lsGet("horologium-lbc-ouvert")); return t > 0 && Date.now() - t < 3 * 3600 * 1000; }
async function lienCopie() {
  try { const t = navigator.clipboard && navigator.clipboard.readText ? await navigator.clipboard.readText() : ""; const u = lotDepuisTexte(t); return /leboncoin\.fr\//i.test(u) ? u : ""; }
  catch { return ""; }
}
function analyserAnnonce() {
  if (!S.assets) { toast("L'ajout d'images n'est pas disponible dans cette vue."); return; }
  choisirPhotos(async (fs) => {
    try {
      const url = await lienCopie();
      const deja = url && lotsTous().find((l) => l.url === url);
      if (deja) {
        push({ t: "lot", id: deja.id });
        await lotAjouterPhotos(deja, fs);
        const l = byId("lots", deja.id) || deja;
        if (geminiCle()) analyserLot(l);
        return;
      }
      const lot = await lotCreer({ url }, fs);
      if (url) toast(`Lot ${lot.code} créé avec le lien copié`);
    } catch (e) { toast(e.message); }
  });
}
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && lbcRetourRecent()) scheduleRender(); });
/* Comme Identifier : les captures d'abord, sans formulaire. Lien, prix et description se complètent ensuite si besoin. */
function nouveauLot() {
  if (!S.assets) { toast("L'ajout d'images n'est pas disponible dans cette vue."); return; }
  choisirPhotos((fs) => lotCreer({}, fs).catch((e) => toast(e.message)));
}
function formLotModifier(lot) {
  openForm({
    title: "Modifier le lot",
    fields: [
      { name: "url", label: "Lien de l'annonce", value: lot.url || "" },
      { name: "titre", label: "Titre", value: lot.titre || "" },
      { name: "prix", label: "Prix demandé", type: "money", unit: "€", value: lot.prix_centimes != null ? String(lot.prix_centimes / 100).replace(".", ",") : "" },
      { name: "description", label: "Description", type: "textarea", value: lot.description || "" }
    ],
    onSubmit: async (v) => { await patch("lots", lot.id, { url: v.url, titre: v.titre, prix_centimes: v.prix ?? null, description: v.description }); return "Lot modifié"; }
  });
}
async function lotAjouterPhotos(lot, files) {
  let ok = 0, err = null;
  toast(files.length > 1 ? `Enregistrement de ${files.length} images…` : "Enregistrement de l'image…");
  for (const f of files) { try { await uploadPhoto(f, { cible_type: "lot", cible_id: lot.id, lot_id: lot.id, sujet: "autre", phase: "sans_objet", legende: "" }); ok++; } catch (e) { err = e.message; } }
  toast(ok ? `${ok} image(s) ajoutée(s)${err ? " · " + err : ""}` : err || "Aucune image ajoutée");
  return ok;
}
function formSupprimerLot(lot) {
  const ps = S.data.photos.filter((p) => p.cible_type === "lot" && p.cible_id === lot.id);
  openForm({
    title: "Supprimer le lot", submit: "Supprimer définitivement", danger: true,
    fields: [{ type: "info", text: `${lot.code} · ${lot.titre || "Lot sans titre"} : le lot, son analyse${ps.length ? ` et ses ${ps.length} image(s)` : ""} seront effacés de ce téléphone. Les dossiers Identifier créés depuis ce lot sont gardés.` }],
    onSubmit: async () => {
      for (const p of ps) await idfDelete("photos", p.id);
      const restants = new Set(S.data.photos.filter((p) => !ps.some((e) => e.id === p.id)).map((p) => p.asset_id));
      for (const a of new Set(ps.map((p) => p.asset_id))) if (a && !restants.has(a) && S.assets && S.assets.remove) { try { await S.assets.remove(a); } catch (e) { console.warn(e); } }
      await idfDelete("lots", lot.id);
      const cur = S.stack[S.stack.length - 1];
      if (cur && cur.t === "lot" && cur.id === lot.id) back();
      return "Lot supprimé";
    }
  });
}

/* ---------- Partage vers Horologium (share_target du manifeste, reçu par sw.js) ---------- */
async function lotsRecevoirPartage() {
  if (LOTS.partageVu) return;
  LOTS.partageVu = true;
  try { history.replaceState(null, "", location.pathname + location.hash); } catch {}
  let meta = {}, files = [];
  try {
    const c = await caches.open("horologium-partage");
    const m = await c.match("./partage/meta");
    if (m) meta = await m.json();
    for (let i = 0; i < (meta.n || 0); i++) {
      const r = await c.match(`./partage/f${i}`);
      if (r) { const b = await r.blob(); files.push(new File([b], decodeURIComponent(r.headers.get("x-nom") || `capture-${i + 1}.jpg`), { type: b.type || "image/jpeg" })); }
    }
    await caches.delete("horologium-partage");
  } catch {}
  if (!meta.n && !meta.url && !meta.text && !meta.title) return;
  S.tab = "plus"; S.stack = [{ t: "lots" }]; render(true);
  const texte = [meta.title, meta.text].filter(Boolean).join("\n");
  const url = meta.url || lotDepuisTexte(texte);
  // Annonce déjà partagée : on rouvre son lot au lieu d'en créer un second.
  const deja = url && lotsTous().find((l) => l.url === url);
  // Captures partagées juste après le lien : elles complètent le lot encore sans image.
  const attente = !url && files.length && lotsTous().find((l) => !lotPhotos(l).length && Date.now() - Date.parse(l.cree_le) < 60 * 60 * 1000);
  const cible = deja || attente;
  if (cible) {
    push({ t: "lot", id: cible.id });
    if (files.length) { await lotAjouterPhotos(cible, files); const l = byId("lots", cible.id) || cible; if (geminiCle()) analyserLot(l); }
    else toast(`Annonce déjà enregistrée : lot ${cible.code}`);
    return;
  }
  const lot = await lotCreer({ titre: meta.title || "", url, description: (meta.text || "").replace(url, "").trim() }, files);
  toast(files.length ? `Lot ${lot.code} créé avec ${files.length} image(s)` : `Lot ${lot.code} créé : partage maintenant tes captures de l'annonce vers Horologium`);
}
if (new URLSearchParams(location.search).has("partage")) {
  const t0 = Date.now();
  const attente = setInterval(() => {
    if (S.status === "ok" && S.db) { clearInterval(attente); lotsRecevoirPartage(); }
    else if (S.status === "absent" || S.status === "error" || Date.now() - t0 > 20000) clearInterval(attente);
  }, 200);
}

/* ---------- Fiche d'un lot ---------- */
function viewLot(id) {
  const lot = byId("lots", id);
  if (!lot) return ["Lot", [h("p", { class: "empty", text: "Ce lot n'existe plus." })]];
  refCharger();
  const ps = lotPhotos(lot);
  const r = lot.resultat;
  const a = r && (lot.analyses || []).find((x) => x.id === r.analyse_id);
  const enCours = LOTS.analyse === lot.id;
  return [lot.code, [
    h("section", null,
      h("h1", { text: lot.titre || r && r.titre_lu || "Lot sans titre" }),
      h("p", { class: "small muted", text: [lot.prix_centimes != null ? "Prix demandé : " + fmtMoney(lot.prix_centimes) : r && r.prix_lu != null ? `Prix lu sur la capture : ${brocMoney(r.prix_lu, "EUR")}` : "Prix non saisi", "ajouté le " + fmtDate(lot.cree_le)].join(" · ") }),
      h("div", { class: "btns" },
        lot.url ? h("a", { class: "btn small", href: lot.url, target: "_blank", rel: "noopener" }, "Voir l'annonce") : null,
        h("button", { class: "btn small", type: "button", onclick: () => formLotModifier(lot) }, "Modifier"))),
    h("section", null,
      secHead(`Captures et photos${ps.length ? " (" + ps.length + ")" : ""}`),
      h("div", { class: "photos" },
        ps.map((p, n) => h("button", { class: "photo", type: "button", onclick: () => photoSheet(p), "aria-label": "Voir l'image " + (n + 1) },
          h("img", { src: blobUrl(p.asset_id), alt: "", loading: "lazy" }), h("span", { class: "tag", text: String(n + 1) }))),
        S.assets ? h("button", { class: "photo add", type: "button", onclick: () => choisirPhotos((fs) => lotAjouterPhotos(lot, fs)) }, icon("camera"), "Ajouter") : null),
      !ps.length ? h("div", { class: "banner", style: "margin-top:8px" },
        h("p", { class: "small", style: "margin:0 0 6px", text: "Étape suivante : Gemini a besoin de voir les montres. Il ne peut pas ouvrir l'annonce lui-même (Leboncoin bloque les robots)." }),
        h("ol", { class: "small", style: "margin:0;padding-left:18px;display:flex;flex-direction:column;gap:4px" },
          h("li", { text: "Ouvre l'annonce, mets chaque photo en plein écran (zoome si les montres sont petites) et fais des captures." }),
          h("li", { text: "Dans ta galerie, sélectionne les captures, puis Partager → Horologium : elles s'ajoutent à ce lot et l'analyse démarre. Ou touche « Ajouter » ci-dessus." }))) : null,
      lot.description ? h("details", { class: "how", style: "margin-top:8px" }, h("summary", { text: "Description collée" }), h("p", { class: "small", style: "white-space:pre-wrap", text: lot.description })) : null),
    h("section", null, secHead("Analyse"),
      h("div", { class: "card", style: "display:flex;flex-direction:column;gap:10px" },
        enCours ? h("p", { class: "small", role: "status", text: (LOTS.etape || "Analyse en cours par Gemini…") + " Garde l'écran allumé." })
          : a ? h("p", { class: "note", text: `Analyse du ${fmtDate(a.recu_le)} par ${a.outil}.` }) : h("p", { class: "small", text: ps.length ? "Pas encore analysé." : "Ajoute d'abord les captures de l'annonce." }),
        h("div", { class: "btns" },
          geminiCle() ? h("button", { class: "btn primary", type: "button", disabled: enCours || !ps.length, onclick: () => analyserLot(lot) }, icon("scan"), r ? "Relancer l'analyse" : "Analyser le lot")
            : h("button", { class: "btn primary", type: "button", onclick: () => formGemini() }, "Activer l'analyse automatique"),
          h("button", { class: "btn", type: "button", disabled: !ps.length, onclick: () => sheetLotClaude(lot) }, "Passer par l'appli Claude")))),
    ...(r ? lotResultat(lot, r) : []),
    h("section", null, secHead("Ton avis"),
      h("div", { class: "btns" }, Object.entries(LOT_AVIS).map(([k, [l]]) => h("button", { class: "btn" + (lot.avis === k ? " primary" : ""), type: "button", onclick: () => patch("lots", lot.id, { avis: lot.avis === k ? null : k }).catch((e) => toast(e.message)) }, l))),
      h("p", { class: "note", text: "Pour ton suivi seulement : rien n'est envoyé au vendeur." })),
    h("section", null, h("button", { class: "btn danger", type: "button", onclick: () => formSupprimerLot(lot) }, icon("trash"), "Supprimer ce lot"))
  ]];
}
function lotResultat(lot, r) {
  const v = LOT_VERDICTS[r.verdict] || LOT_VERDICTS.non_concluant;
  const montres = r.montres || [];
  const reps = montres.map((m) => m.repere && lotRepere(m.repere)).filter(Boolean);
  const compte = (g) => reps.filter((x) => x.groupe === g).length;
  const resume = [
    compte("prio") ? `${compte("prio")} de ta liste prioritaire` : null,
    compte("annee") ? `${compte("annee")} des années 50-60 à chercher` : null,
    compte("piste") ? `${compte("piste")} piste(s) pour débuter` : null,
    compte("ancien") + compte("classement") ? `${compte("ancien") + compte("classement")} modèle(s) avec prix relevé` : null,
    compte("eviter") ? `${compte("eviter")} à éviter pour débuter` : null
  ].filter(Boolean);
  return [
    h("section", null, secHead("Verdict"),
      h("div", { class: "card lot-verdict" },
        h("div", { class: "lot-verdict-l" }, pill(v[0], v[1] + " big"), r.nb_montres ? h("span", { class: "small muted", text: `${r.nb_montres} montre(s) dans le lot${montres.length < r.nb_montres ? `, ${montres.length} détaillée(s)` : ""}` }) : null),
        r.raison ? h("p", { style: "margin:0", text: r.raison }) : null,
        h("p", { class: "small", style: "margin:0", text: "Selon tes listes Brocante : " + (resume.length ? resume.join(", ") + "." : "aucune montre de tes listes n'a été reconnue.") }),
        (() => { const av = montres.map((m) => [m, lotPrixDe(m)]).filter((x) => x[1].length);
          return h("div", null, h("span", { class: "ac-h", text: `Prix de revente repères (${av.length} montre${av.length > 1 ? "s" : ""} sur ${montres.length})` }),
            av.length ? h("ul", { class: "small lot-ul" }, av.map(([m, l]) => h("li", null, h("a", { href: "#lot-m" + m.n, onclick: (e) => { e.preventDefault(); const el = document.getElementById("lot-m" + m.n); el && el.scrollIntoView({ behavior: "smooth" }); } }, `n° ${m.n} ${lotMontreNom(m)}`), " : " + lotPrixCourt(l[0].prix))))
              : h("p", { class: "note", style: "margin:0", text: "Aucune montre identifiée n'a de prix relevé dans Horologium. Ouvre une montre et utilise « Ventes réussies eBay »." })); })(),
        r.points_forts.length ? h("div", null, h("span", { class: "ac-h", text: "Points forts" }), h("ul", { class: "small lot-ul" }, r.points_forts.map((t) => h("li", { text: t })))) : null,
        r.points_faibles.length ? h("div", null, h("span", { class: "ac-h", text: "Points faibles" }), h("ul", { class: "small lot-ul" }, r.points_faibles.map((t) => h("li", { text: t })))) : null,
        h("p", { class: "note", style: "margin:0", text: "Avis de l'IA, non vérifié : il s'appuie sur les captures et sur ses connaissances générales. Les seuls prix affichés sont ceux relevés par Horologium ou par toi, avec leur source, leur type et leur date. Une identification reste « supposée » tant que tu n'as pas vu la montre." }))),
    r.qualite || r.conseil_photos ? h("section", null, h("div", { class: "banner" + (r.qualite === "mauvaise" ? " warn" : "") },
      h("p", { class: "small", style: "margin:0", text: [r.qualite ? `Qualité des images selon Gemini : ${r.qualite}.` : null, r.conseil_photos || null].filter(Boolean).join(" ") }),
      r.qualite && r.qualite !== "bonne" ? h("p", { class: "note", style: "margin:6px 0 0", text: "Astuce : dans l'annonce, zoome sur un groupe de montres, fais une capture, ajoute-la ici puis relance l'analyse." }) : null)) : null,
    montres.some((m) => lotVues(m).length) ? h("section", null, secHead("Plan du lot"), lotPhotos(lot).map((p, i) => lotPlan(p, i + 1, montres))) : null,
    h("section", null, secHead(`Montres repérées (${montres.length})`),
      montres.length ? h("div", { class: "broc-cands" }, montres.map((m) => lotMontreCarte(lot, m))) : h("p", { class: "empty", text: "Aucune montre repérée sur les captures." })),
    r.questions_vendeur.length ? h("section", null, secHead("Questions à poser au vendeur"),
      h("div", { class: "card" }, h("ol", { class: "small lot-ul" }, r.questions_vendeur.map((t) => h("li", { text: t }))),
        h("div", { class: "btns", style: "margin-top:8px" }, h("button", { class: "btn small", type: "button", onclick: async () => toast((await copier(r.questions_vendeur.join("\n"))) ? "Questions copiées" : "Copie impossible") }, "Copier les questions")))) : null,
    r.photos_a_demander.length ? h("section", null, secHead("Photos à demander"),
      h("div", { class: "card" }, h("ul", { class: "small lot-ul" }, r.photos_a_demander.map((t) => h("li", { text: t }))))) : null
  ];
}
/* Vues d'une montre (analyses lot-3) ; les analyses plus anciennes n'avaient qu'un cadre. */
const lotVues = (m) => m.vues && m.vues.length ? m.vues : m.box && m.photos && m.photos[0] ? [{ photo: m.photos[0], box: m.box }] : [];
function lotMontreNom(m) { return [m.marque, m.modele].filter(Boolean).join(" ") || m.reference || "Montre non identifiée"; }
function lotMontreCarte(lot, m) {
  const rep = m.repere && lotRepere(m.repere);
  const int = LOT_INTERETS[m.interet] || LOT_INTERETS.inconnue;
  const valeurs = { marque: m.marque, famille: m.modele, reference: m.reference, calibre_fabricant: m.calibre_fabricant, calibre_reference: m.calibre_reference };
  const l = REF.etat === "ok" ? liensModele({ valeurs }) : { calibres: [], modeles: [], montres: [] };
  const ps = lotPhotos(lot);
  const vues = lotVues(m).filter((v) => ps[v.photo - 1]);
  return h("article", { class: "card broc-cand", id: "lot-m" + m.n },
    h("div", { class: "broc-prio-h" }, h("span", { class: "broc-prio-n", text: String(m.n) }), h("h3", { text: lotMontreNom(m) })),
    vues.length ? h("div", { class: "lot-vues" + (vues.length > 1 ? " multi" : "") }, vues.slice(0, 4).map((v) => h("figure", null, lotCropImg(ps[v.photo - 1], v.box), h("figcaption", { text: "image " + v.photo })))) : null,
    h("div", { class: "broc-regles" },
      pill(int[0], int[1]),
      m.pct != null ? pill(`${m.pct} % (estimé par l'IA)`, m.pct >= 70 ? "accent" : "") : null,
      rep ? pill(LOT_GROUPES[rep.groupe][0], LOT_GROUPES[rep.groupe][1]) : null),
    h("p", { class: "small muted", text: [m.position ? `Où : ${m.position}` : null, m.photos.length && !vues.length && !/^images?\s/i.test(m.position) ? `image${m.photos.length > 1 ? "s" : ""} ${m.photos.join(", ")}` : null].filter(Boolean).join(" · ") }),
    h("p", { class: "small", text: [LOT_MOUVEMENTS[m.mouvement] || LOT_MOUVEMENTS.inconnu, [m.calibre_fabricant, m.calibre_reference].filter(Boolean).join(" ") ? "calibre " + [m.calibre_fabricant, m.calibre_reference].filter(Boolean).join(" ") : null].filter(Boolean).join(" · ") }),
    m.texte_lu ? h("p", { class: "small", text: `Texte lu : « ${m.texte_lu} »` }) : null,
    m.etat ? h("p", { class: "small", text: "État visible : " + m.etat }) : null,
    m.pourquoi ? h("p", { class: "small", text: m.pourquoi }) : null,
    rep ? h("p", { class: "small" }, "Dans Horologium : ", h("button", { class: "linklike", type: "button", onclick: () => push(rep.vers) }, rep.nom)) : null,
    lotBlocPrix(lot, m),
    l.calibres.length || l.modeles.length ? h("div", { class: "list" },
      l.modeles.slice(0, 1).map((id) => rowBtn({ onclick: () => push({ t: "refmod", id }), lead: refVignette(REF.data.modeles[id]), title: "Fiche modèle : " + refModNom(id), sub: refMouvementResume(id) })),
      l.calibres.slice(0, 1).map((id) => rowBtn({ onclick: () => push({ t: "refcal", id }), lead: h("span", { class: "thumb-ph" }, icon("wrench")), title: "Fiche mouvement : " + refCalNom(id), sub: refResume(REF.data.calibres[id]) }))) : null,
    m.photos.length && S.assets ? h("div", { class: "btns" }, h("button", { class: "btn small", type: "button", onclick: () => lotVersIdentifier(lot, m, ps) }, icon("scan"), "Identifier cette montre")) : null);
}
/* Ouvre un dossier Identifier avec les images où la montre apparaît. */
async function lotVersIdentifier(lot, m, ps) {
  try {
    const id = uid(), code = nextCode("I-", S.data.identifications, 4);
    const doc = { code, intitule: `${lotMontreNom(m)} (lot ${lot.code}, n° ${m.n})`, intitule_auto: true, montre_id: null, statut: "en_cours", indices: [], propositions: [], analyses: [], lot_id: lot.id, cree_le: nowISO(), modifie_le: nowISO() };
    await put("identifications", id, doc);
    let n = 0;
    for (const [k, v] of lotVues(m).entries()) {
      const p0 = ps[v.photo - 1];
      if (!p0) continue;
      const crop = await lotCrop(p0, v.box, 0.25);
      await uploadPhoto(new File([crop], `lot-${lot.code}-montre-${m.n}-${k + 1}.jpg`, { type: "image/jpeg" }), { cible_type: "identification", cible_id: id, identification_id: id, sujet: "montre", phase: "reception", legende: `Gros plan découpé dans la capture ${v.photo} du lot ${lot.code}` });
      n++;
    }
    for (const num of m.photos) {
      const p = ps[num - 1];
      const b = p && (await localStore.assets.get(p.asset_id));
      if (!b) continue;
      await uploadPhoto(new File([b], `lot-${lot.code}-${num}.jpg`, { type: b.type || "image/jpeg" }), { cible_type: "identification", cible_id: id, identification_id: id, sujet: "montre", phase: "reception", legende: `Capture du lot ${lot.code} : la montre visée est la n° ${m.n}${m.position ? ", " + m.position : ""}` });
      n++;
    }
    push({ t: "idf", id });
    toast(`Dossier ${code} ouvert avec ${n} image(s)`);
  } catch (e) { toast(e.message); }
}

/* ---------- Analyse par Gemini (ou par l'appli Claude en repli) ---------- */
function consigneLot(lot, ps, vues) {
  const reps = lotReperes().map((r) => `- ${r.id} : ${r.nom}${r.detail ? " (" + r.detail.slice(0, 120) + ")" : ""}`);
  return [
    "Tu aides un horloger amateur DÉBUTANT, en France, à juger un LOT de montres mis en vente sur Leboncoin. Il veut savoir si le lot vaut le coup pour apprendre à restaurer et s'il contient une pépite.",
    "",
    "Annonce :",
    lot.url ? `- lien : ${lot.url} (pour mémoire, inutile de l'ouvrir)` : null,
    `- titre saisi : ${lot.titre || "(non saisi, lis-le sur les captures)"}`,
    `- prix demandé saisi : ${lot.prix_centimes != null ? (lot.prix_centimes / 100).toFixed(2) + " €" : "(non saisi, lis-le sur les captures)"}`,
    `- description collée : ${lot.description ? "« " + lot.description.slice(0, 4000) + " »" : "(aucune, lis-la sur les captures s'il y en a)"}`,
    `- ${ps.length} image(s), numérotées de 1 à ${ps.length} : captures d'écran de l'annonce (photos du lot, texte) ou photos. Toutes montrent le MÊME lot : une même montre peut apparaître sur plusieurs images, sous d'autres angles (face, dos, mouvement). Appuie-toi sur toutes les images pour chaque montre.`,
    vues && vues.length ? `- Horologium a déjà repéré ${vues.length} vue(s) de montres et t'envoie, après les images entières, un gros plan de chacune, nommé v1, v2… avec son image d'origine : ${vues.map((v) => `${v.id} (image ${v.photo})`).join(", ")}.` : null,
    "- Les photos de lots sont souvent floues, sombres, petites, avec beaucoup de montres en vrac qui se chevauchent. C'est normal : fais au mieux sans rien inventer.",
    "",
    "Repères d'Horologium (montres qu'il cherche, modèles recherchés avec prix relevés, montres à éviter pour débuter) :",
    ...reps,
    "",
    "Règles :",
    vues && vues.length
      ? "- Chaque montre distincte du lot est une entrée de montres, au plus 40, les plus intéressantes d'abord. vues : la liste des gros plans qui la montrent. Si deux gros plans montrent la même montre (même boîtier, même cadran, ou face et dos du même modèle), mets-les dans la même entrée. Chaque gros plan va dans une seule entrée ; un gros plan qui n'est pas une montre (bracelet seul, boîte, objet) va dans pas_montre. Une montre visible sur une image mais sans gros plan va dans montres avec vues vide et sa position."
      : "- Compte les montres visibles (nb_montres), y compris celles à peine visibles. Détaille chaque montre distincte dans montres, au plus 40, les plus intéressantes d'abord. Une même montre vue sur plusieurs images n'apparaît qu'une fois, avec tous les numéros d'images.",
    "- Une montre floue n'est pas écartée : décris ce qui se voit (forme du boîtier, couleur du cadran, chiffres, bracelet, couronne, trotteuse, guichet de date) avec interet inconnue et un pourcentage bas.",
    vues && vues.length ? null : "- box : le cadre de la montre sur la PREMIÈRE image de sa liste photos, au format [ymin, xmin, ymax, xmax] avec des nombres de 0 à 1000 relatifs à l'image entière. Cadre serré autour du boîtier.",
    "- position : où la trouver sur l'image (« image 2, en haut à gauche, cadran blanc »), pour que l'utilisateur la retrouve.",
    "- texte_lu : recopie exactement le texte lisible sur la montre (cadran, fond, mouvement). N'invente jamais un texte que tu ne lis pas.",
    "- marque, modele, reference, calibre_fabricant, calibre_reference : laisse \"\" ce que tu ne peux pas estimer. Une marque non lisible n'est proposée que si le style est très caractéristique, et le pourcentage reste bas.",
    "- pourcentage : ta probabilité que l'identification soit juste, de 0 à 100 ; au plus 85, ou 95 si le nom est lisible et net.",
    "- mouvement : une valeur parmi mecanique_manuel, automatique, quartz, electrique, numerique, inconnu. Indice : trotteuse qui avance par sauts d'une seconde, mention QUARTZ, ELECTRIC, ELECTRONIC, ou affichage numérique.",
    "- etat : ce qui se voit (verre rayé ou manquant, aiguilles manquantes, cadran taché, boîtier piqué, couronne absente…).",
    "- repere : l'identifiant du repère d'Horologium qui correspond à cette montre (par exemple prio-3), ou \"\" si aucun ne correspond vraiment.",
    "- interet : pepite (rare ou recherchée, nettement plus intéressante que le reste), bonne_base (mécanique courante et réparable, idéale pour apprendre), courante, a_eviter (quartz ou électrique pour qui veut apprendre la mécanique, échappement à goupilles, mouvement de dame minuscule, trop abîmée), inconnue.",
    "- verdict du lot : pepite (au moins une montre très probablement recherchée), vaut_le_coup (plusieurs mécaniques réparables pour un débutant), a_voir (intéressant mais il faut d'autres photos ou réponses), sans_interet (surtout du quartz, de la fantaisie ou des montres à éviter), non_concluant (images insuffisantes).",
    "- N'avance AUCUN prix ni AUCUNE valeur en euros : Horologium affiche lui-même les prix relevés avec leur source. Tu peux dire si le prix demandé te paraît élevé par rapport au nombre de mécaniques, en le disant comme un avis.",
    "- prix_lu et titre_lu : le prix (nombre en euros) et le titre lus sur une capture, sinon null et \"\".",
    "- qualite : la qualité des images pour juger le lot, une valeur parmi bonne, moyenne, mauvaise ; conseil_photos : en une phrase, quoi refaire ou demander pour mieux voir (par exemple « zoomer sur le groupe de montres en bas à gauche »).",
    "- questions_vendeur : au plus 5 questions utiles à poser au vendeur (fonctionnement, fonds, mouvements, provenance). photos_a_demander : au plus 4 photos précises à réclamer.",
    "",
    "Réponds uniquement avec ce JSON, sans texte autour :",
    '{"titre_lu":"…","prix_lu":null,"nb_montres":0,"montres":[{"photos":[1],"position":"…","texte_lu":"…","marque":"…","modele":"…","reference":"…","calibre_fabricant":"…","calibre_reference":"…","box":[100,120,260,300],"pourcentage":40,"mouvement":"inconnu","etat":"…","repere":"","interet":"inconnue","pourquoi":"…"}],"verdict":"a_voir","raison":"…","points_forts":["…"],"points_faibles":["…"],"questions_vendeur":["…"],"photos_a_demander":["…"],"qualite":"moyenne","conseil_photos":"…"}',
    "",
    `(${LOT_CONSIGNE})`
  ].filter((x) => x != null).join("\n").replace('"montres":[{"photos":[1],', vues && vues.length ? '"pas_montre":[],"montres":[{"vues":["v1"],"photos":[1],' : '"montres":[{"photos":[1],');
}
/* Cadre [ymin, xmin, ymax, xmax] sur 0-1000 (format de détection de Gemini), ou null s'il est incohérent. */
function lotBox(b) {
  if (!Array.isArray(b) || b.length !== 4) return null;
  const v = b.map(Number);
  if (v.some((x) => !Number.isFinite(x))) return null;
  const [y0, x0, y1, x1] = v.map((x) => Math.max(0, Math.min(1000, x)));
  return y1 - y0 >= 8 && x1 - x0 >= 8 ? [y0, x0, y1, x1] : null;
}
const lotTxt = (v, n) => String(v == null ? "" : v).trim().slice(0, n || 400);
const lotListe = (v, max) => (Array.isArray(v) ? v : []).map((t) => lotTxt(t, 300)).filter(Boolean).slice(0, max);
function lireReponseLot(txt, nbPhotos, vues) {
  vues = vues || [];
  const vueDe = new Map(vues.map((v) => [v.id, v]));
  const utilisees = new Set();
  let s = String(txt || "").trim();
  const fence = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) s = fence[1].trim();
  const a = s.indexOf("{"), b = s.lastIndexOf("}");
  if (a < 0 || b <= a) throw new Error("Aucun bloc JSON trouvé dans la réponse.");
  let d;
  try { d = JSON.parse(s.slice(a, b + 1)); } catch { throw new Error("Le JSON de la réponse est mal formé."); }
  if (!d || typeof d !== "object") throw new Error("Réponse inattendue.");
  const ids = new Set(lotReperes().map((r) => r.id));
  const montres = (Array.isArray(d.montres) ? d.montres : []).slice(0, 40).map((m, i) => {
    m = m || {};
    const lisible = !!lotTxt(m.texte_lu);
    const mv = (Array.isArray(m.vues) ? m.vues : []).map((x) => vueDe.get(String(x).trim().toLowerCase())).filter((v) => v && !utilisees.has(v.id));
    mv.forEach((v) => utilisees.add(v.id));
    let pct = Number(m.pourcentage);
    pct = Number.isFinite(pct) ? Math.max(0, Math.min(lisible ? 95 : 85, Math.round(pct))) : null;
    return {
      n: i + 1,
      photos: [...new Set([...mv.map((v) => v.photo), ...(Array.isArray(m.photos) ? m.photos : [m.photos]).map(Number)].filter((x) => Number.isInteger(x) && x >= 1 && x <= nbPhotos))],
      vues: mv.map((v) => ({ photo: v.photo, box: v.box })),
      position: lotTxt(m.position, 200), texte_lu: lotTxt(m.texte_lu, 300),
      marque: lotTxt(m.marque, 60), modele: lotTxt(m.modele, 80), reference: lotTxt(m.reference, 60),
      calibre_fabricant: lotTxt(m.calibre_fabricant, 60), calibre_reference: lotTxt(m.calibre_reference, 60),
      pct, mouvement: LOT_MOUVEMENTS[m.mouvement] ? m.mouvement : "inconnu",
      etat: lotTxt(m.etat, 300), repere: ids.has(m.repere) ? m.repere : "",
      interet: LOT_INTERETS[m.interet] ? m.interet : "inconnue", pourquoi: lotTxt(m.pourquoi, 400),
      box: mv.length ? null : lotBox(m.box)
    };
  });
  // Toutes les montres repérées sont gardées : un gros plan que l'IA n'a rangé nulle part devient une montre à décrire.
  const pasMontre = new Set((Array.isArray(d.pas_montre) ? d.pas_montre : []).map((x) => String(x).trim().toLowerCase()));
  for (const v of vues) if (!utilisees.has(v.id) && !pasMontre.has(v.id) && montres.length < 60)
    montres.push({ n: montres.length + 1, photos: [v.photo], vues: [{ photo: v.photo, box: v.box }], position: "", texte_lu: "", marque: "", modele: "", reference: "", calibre_fabricant: "", calibre_reference: "", pct: null, mouvement: "inconnu", etat: "", repere: "", interet: "inconnue", pourquoi: "Repérée sur l'image mais non décrite par l'IA.", box: null });
  for (const m of montres) if (!m.vues.length && m.box && m.photos[0]) m.vues = [{ photo: m.photos[0], box: m.box }];
  // Recoupement côté Horologium : un modèle reconnu dans le référentiel qui figure dans les listes Brocante.
  if (REF.etat === "ok") for (const m of montres) if (!m.repere) {
    const l = liensModele({ valeurs: { marque: m.marque, famille: m.modele, reference: m.reference, calibre_fabricant: m.calibre_fabricant, calibre_reference: m.calibre_reference } });
    const r = lotReperes().find((x) => x.mod && l.modeles.includes(x.mod));
    if (r) m.repere = r.id;
  }
  const nb = Number(d.nb_montres);
  const prix = Number(d.prix_lu);
  return {
    titre_lu: lotTxt(d.titre_lu, 200), prix_lu: d.prix_lu != null && Number.isFinite(prix) && prix > 0 ? prix : null,
    nb_montres: Math.max(Number.isInteger(nb) && nb >= 0 ? nb : 0, montres.length), montres,
    verdict: LOT_VERDICTS[d.verdict] ? d.verdict : "non_concluant", raison: lotTxt(d.raison, 800),
    points_forts: lotListe(d.points_forts, 6), points_faibles: lotListe(d.points_faibles, 6),
    questions_vendeur: lotListe(d.questions_vendeur, 5), photos_a_demander: lotListe(d.photos_a_demander, 4),
    qualite: ["bonne", "moyenne", "mauvaise"].includes(d.qualite) ? d.qualite : null, conseil_photos: lotTxt(d.conseil_photos, 300)
  };
}
async function enregistrerAnalyseLot(lot, texte, outil, vues) {
  lot = byId("lots", lot.id) || lot;
  const res = lireReponseLot(texte, lotPhotos(lot).length, vues);
  const aid = uid();
  const analyses = [...(lot.analyses || []), { id: aid, recu_le: nowISO(), outil, consigne: LOT_CONSIGNE, detection: vues && vues.length ? { consigne: LOT_DETECTION, vues: vues.length } : null, brut: String(texte).slice(0, 60000) }].slice(-5);
  const upd = { analyses, resultat: { ...res, analyse_id: aid } };
  if (!lot.titre && res.titre_lu) upd.titre = res.titre_lu;
  if (lot.prix_centimes == null && res.prix_lu != null) upd.prix_centimes = Math.round(res.prix_lu * 100);
  await patch("lots", lot.id, upd);
  const v = LOT_VERDICTS[res.verdict];
  return `${v[0]} · ${res.montres.length} montre(s) repérée(s)`;
}
/* Analyse en deux temps, parce qu'un seul appel place mal les cadres quand il doit aussi tout identifier :
   1. repérage : chaque image seule, Gemini ne rend que les cadres des montres (box_2d, 0-1000) ;
   2. identification : toutes les images entières + un gros plan de chaque montre repérée, en un seul appel,
      pour que chaque montre soit jugée sur toutes les photos de l'annonce (face, dos, mouvement). */
async function lotJpeg(bmp, sx, sy, sw, sh, max, q) {
  const k = Math.min(1, max / Math.max(sw, sh));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(sw * k)); c.height = Math.max(1, Math.round(sh * k));
  c.getContext("2d").drawImage(bmp, sx, sy, sw, sh, 0, 0, c.width, c.height);
  const b = await new Promise((res) => c.toBlob(res, "image/jpeg", q));
  const url = await new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(b); });
  return String(url).split(",")[1];
}
const lotAttendre = (ms) => new Promise((res) => setTimeout(res, ms));
/* Appel Gemini qui patiente quand le quota par minute est atteint (offre gratuite). */
async function lotGemini(parts) {
  for (let essai = 0; ; essai++) {
    try { return await geminiGenerer(parts); }
    catch (e) {
      if (e.status !== 429 || essai >= 3) throw e;
      for (let t = 20; t > 0; t--) { LOTS.etape = `Quota par minute atteint, nouvel essai dans ${t} s…`; render(false); await lotAttendre(1000); }
    }
  }
}
function lotSurface(b) { return Math.max(0, b[2] - b[0]) * Math.max(0, b[3] - b[1]); }
function lotRecouvrement(a, b) {
  const i = lotSurface([Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])]);
  return i / Math.min(lotSurface(a), lotSurface(b));
}
function lireDetection(txt) {
  let s = String(txt || "").trim();
  const fence = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) s = fence[1].trim();
  let d; try { d = JSON.parse(s); } catch { const a = s.indexOf("["), b = s.lastIndexOf("]"); try { d = JSON.parse(s.slice(a, b + 1)); } catch { return []; } }
  const liste = Array.isArray(d) ? d : Array.isArray(d && d.montres) ? d.montres : [];
  const boxes = liste.map((x) => lotBox(x && (x.box_2d || x.box))).filter(Boolean).filter((b) => lotSurface(b) < 980000);
  // Doublons : un cadre presque entièrement contenu dans un plus grand est écarté.
  boxes.sort((a, b) => lotSurface(b) - lotSurface(a));
  const out = [];
  for (const b of boxes) if (!out.some((o) => lotRecouvrement(o, b) > 0.7)) out.push(b);
  return out.sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, 30);
}
const CONSIGNE_DETECTION = "Repère chaque montre visible sur cette image : montre-bracelet, montre de poche, boîtier seul, mouvement nu, même floue, petite ou partiellement cachée. Une montre vue de dos compte. Ignore les bracelets seuls, boîtes, papiers et le texte de la page. Donne pour chacune un cadre serré autour du boîtier (sans le bracelet) au format box_2d [ymin, xmin, ymax, xmax], coordonnées normalisées de 0 à 1000. Si l'image ne montre aucune montre (capture de texte), réponds []. Réponds uniquement avec un tableau JSON : [{\"box_2d\":[ymin,xmin,ymax,xmax],\"label\":\"montre\"}]";
async function lotDetecter(ps, bmps) {
  const vues = [];
  for (const [i, bmp] of bmps.entries()) {
    if (!bmp) continue;
    LOTS.etape = `Repérage des montres : image ${i + 1} sur ${ps.length}…`; render(false);
    const data = await lotJpeg(bmp, 0, 0, bmp.width, bmp.height, 2048, 0.9);
    let boxes = [];
    try { const { texte } = await lotGemini([{ text: CONSIGNE_DETECTION }, { inline_data: { mime_type: "image/jpeg", data } }]); boxes = lireDetection(texte); }
    catch (e) { if (e.status === 429 || e.status === 400 || e.status === 403) throw e; }
    for (const box of boxes) vues.push({ id: "v" + (vues.length + 1), photo: i + 1, box });
  }
  return vues;
}
async function lotPartsIdentification(ps, bmps, vues) {
  const parts = [];
  for (const [i, bmp] of bmps.entries()) if (bmp) parts.push({ text: `Image ${i + 1} entière :` }, { inline_data: { mime_type: "image/jpeg", data: await lotJpeg(bmp, 0, 0, bmp.width, bmp.height, 1280, 0.85) } });
  for (const v of vues.slice(0, 48)) {
    const bmp = bmps[v.photo - 1];
    const W = bmp.width, H = bmp.height, m = 0.12;
    let [y0, x0, y1, x1] = v.box.map((x) => x / 1000);
    const dy = (y1 - y0) * m, dx = (x1 - x0) * m;
    y0 = Math.max(0, y0 - dy); x0 = Math.max(0, x0 - dx); y1 = Math.min(1, y1 + dy); x1 = Math.min(1, x1 + dx);
    parts.push({ text: `Gros plan ${v.id} (image ${v.photo}) :` }, { inline_data: { mime_type: "image/jpeg", data: await lotJpeg(bmp, x0 * W, y0 * H, (x1 - x0) * W, (y1 - y0) * H, 768, 0.88) } });
  }
  return parts;
}
/* Gros plan d'une montre découpé dans l'image selon le cadre donné par Gemini (avec une marge). */
const LOT_CROPS = new Map();
function lotCrop(p, box, marge) {
  const cle = p.asset_id + ":" + box.join(",") + ":" + (marge || 0);
  if (LOT_CROPS.has(cle)) return LOT_CROPS.get(cle);
  const pr = (async () => {
    const b = await localStore.assets.get(p.asset_id);
    const bmp = await createImageBitmap(b);
    const W = bmp.width, H = bmp.height, m = marge || 0.15;
    let [y0, x0, y1, x1] = box.map((v) => v / 1000);
    const dy = (y1 - y0) * m, dx = (x1 - x0) * m;
    y0 = Math.max(0, y0 - dy); x0 = Math.max(0, x0 - dx); y1 = Math.min(1, y1 + dy); x1 = Math.min(1, x1 + dx);
    const c = document.createElement("canvas");
    const sw = (x1 - x0) * W, sh = (y1 - y0) * H, k = Math.min(1, 1200 / Math.max(sw, sh));
    c.width = Math.max(1, Math.round(sw * k)); c.height = Math.max(1, Math.round(sh * k));
    c.getContext("2d").drawImage(bmp, x0 * W, y0 * H, sw, sh, 0, 0, c.width, c.height);
    return await new Promise((res) => c.toBlob(res, "image/jpeg", 0.9));
  })();
  LOT_CROPS.set(cle, pr);
  return pr;
}
function lotCropImg(p, box) {
  const img = h("img", { class: "lot-crop", alt: "Gros plan de la montre" });
  lotCrop(p, box).then((b) => { img.src = URL.createObjectURL(b); }, () => img.remove());
  return img;
}
/* Plan d'une image : les cadres numérotés de chaque montre repérée. */
function lotPlan(p, n, montres) {
  const ici = [];
  for (const m of montres) for (const v of lotVues(m)) if (v.photo === n) ici.push({ m, box: v.box });
  if (!ici.length) return null;
  return h("figure", { class: "lot-plan" },
    h("div", { class: "lot-plan-img" },
      h("img", { src: blobUrl(p.asset_id), alt: "Image " + n, loading: "lazy" }),
      ici.map(({ m, box }) => { const [y0, x0, y1, x1] = box; const int = LOT_INTERETS[m.interet] || LOT_INTERETS.inconnue;
        return h("a", { class: "lot-cadre " + (int[1] || "neutre"), href: "#lot-m" + m.n, style: `top:${y0 / 10}%;left:${x0 / 10}%;height:${(y1 - y0) / 10}%;width:${(x1 - x0) / 10}%`, onclick: (e) => { e.preventDefault(); const el = document.getElementById("lot-m" + m.n); el && el.scrollIntoView({ behavior: "smooth", block: "start" }); } }, h("span", { text: String(m.n) })); })),
    h("figcaption", { class: "note", text: `Image ${n} : ${new Set(ici.map((x) => x.m.n)).size} montre(s) repérée(s). Touche un numéro pour voir sa fiche.` }));
}
async function analyserLot(lot) {
  if (!geminiCle()) { formGemini(); return; }
  if (lsGet("horologium-gemini-accord") !== "oui") { formGemini(); return; }
  lot = byId("lots", lot.id) || lot;
  const ps = lotPhotos(lot);
  if (!ps.length) { toast("Ajoute d'abord les captures de l'annonce."); return; }
  if (!navigator.onLine) { toast("Hors ligne : réessaie avec du réseau."); return; }
  refCharger();
  LOTS.analyse = lot.id; render(false);
  try {
    const liste = ps.slice(0, 20);
    const bmps = [];
    for (const p of liste) { const b = await localStore.assets.get(p.asset_id); try { bmps.push(b ? await createImageBitmap(b) : null); } catch { bmps.push(null); } }
    try {
      const vues = await lotDetecter(liste, bmps);
      LOTS.etape = `Identification de ${vues.length} vue(s) de montres sur ${liste.length} image(s)…`; render(false);
      const parts = [{ text: consigneLot(lot, liste, vues) }, ...(await lotPartsIdentification(liste, bmps, vues))];
      const { texte, modele } = await lotGemini(parts);
      toast(await enregistrerAnalyseLot(lot, texte, `Gemini (${modele}) via Google AI Studio, repérage puis identification`, vues));
    } finally { bmps.forEach((b) => b && b.close && b.close()); LOTS.etape = ""; }
  } catch (e) {
    LOTS.analyse = null; render(false);
    openSheet("Analyse impossible",
      h("p", { class: "banner warn", text: e.message || String(e) }),
      h("p", { class: "small", text: e.status === 429 ? "Le quota gratuit se recharge au bout d'un moment (par minute et par jour). En attendant, passe par ton appli Claude." : "Tu peux passer par ton appli Claude à la place." }),
      h("div", { class: "btns" },
        h("button", { class: "btn primary", type: "button", onclick: () => { closeSheet(); sheetLotClaude(lot); } }, "Envoyer à l'appli Claude"),
        h("button", { class: "btn", type: "button", onclick: () => { closeSheet(); formGemini(); } }, "Réglages Gemini")));
    return;
  }
  LOTS.analyse = null; render(false);
}
function sheetLotClaude(lot) {
  const ps = lotPhotos(lot);
  const consigne = consigneLot(lot, ps);
  let fichiers = null;
  const etat = h("p", { class: "note", text: "Préparation des images…" });
  const btn = h("button", { class: "btn primary", type: "button", disabled: true }, "1. Partager vers Claude");
  (async () => {
    const out = [];
    for (const [n, p] of ps.entries()) { const b = await localStore.assets.get(p.asset_id); if (b) out.push(new File([b], `${n + 1}.jpg`, { type: b.type || "image/jpeg" })); }
    return out;
  })().then((f) => {
    fichiers = f;
    const ok = typeof navigator.share === "function" && navigator.canShare && f.length && navigator.canShare({ files: f });
    btn.disabled = !ok;
    etat.textContent = ok ? `${f.length} image(s) prêtes.` : "Ce navigateur ne sait pas partager des images vers une autre appli. Copie la consigne et joins les images à la main dans Claude.";
  }, () => { etat.textContent = "Images illisibles depuis le stockage local."; });
  btn.addEventListener("click", () => {
    if (!fichiers) return;
    copier(consigne);
    navigator.share({ files: fichiers, text: consigne, title: `${lot.code} · lot de montres` }).then(() => toast("Partagé. Colle la réponse de Claude ici ensuite."))
      .catch((e) => { if (!e || e.name !== "AbortError") toast("Partage impossible : copie la consigne et joins les images à la main."); });
  });
  openSheet("Analyser avec Claude",
    h("ol", { class: "small", style: "margin:0;padding-left:18px;display:flex;flex-direction:column;gap:6px" },
      h("li", { text: "Partage vers l'appli Claude et envoie le message (la consigne est aussi dans le presse-papier)." }),
      h("li", { text: "Copie la réponse de Claude, reviens ici, touche « Coller la réponse »." })),
    etat,
    h("div", { class: "btns" }, btn,
      h("button", { class: "btn", type: "button", onclick: async () => toast((await copier(consigne)) ? "Consigne copiée" : "Copie impossible") }, "Copier la consigne seule"),
      h("button", { class: "btn", type: "button", onclick: () => { closeSheet(); openForm({ title: "Coller la réponse de Claude", fields: [{ name: "texte", label: "Réponse de Claude", type: "textarea", required: true }], submit: "Lire la réponse", onSubmit: async (v) => enregistrerAnalyseLot(lot, v.texte, "Claude (appli), réponse collée") }); } }, "2. Coller la réponse")),
    h("details", { class: "how" }, h("summary", { text: "Voir la consigne envoyée" }), h("pre", { class: "textblock small mono", style: "margin:8px 0 0" }, consigne)));
}

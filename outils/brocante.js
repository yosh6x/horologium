/* ---------- Brocante : montres à chercher pour débuter, modèles recherchés et prix relevés ----------
   Contenu : BROC_CHERCHER (outils/brocante/chercher.json, relevé à la main, citations mot pour mot)
   et BROC_COTES (outils/brocante/recherches.json, produit par outils/brocante/recherches.py).
   Rien n'est calculé ni converti : chaque prix est affiché avec sa source, sa date, sa devise et son type. */
const BROC_TYPES = {
  demande: ["Prix demandé", "warn", "Ce qu'un vendeur affiche dans une annonce. Ce n'est pas un prix de vente."],
  estimation: ["Estimation d'enchères", "warn", "Fourchette annoncée par la maison de ventes avant la vente."],
  editorial: ["Fourchette d'article", "warn", "Fourchette donnée par un article, sans méthode publiée."],
  cite: ["Prix cité", "warn", "Prix mentionné dans un message ou un article, à sa date."],
  vendu: ["Prix vendu", "ok", "Prix réellement payé."]
};
function brocMoney(v, dev) {
  if (v == null) return "—";
  try { return new Intl.NumberFormat("fr-FR", { style: "currency", currency: dev, maximumFractionDigits: 0 }).format(v); }
  catch { return `${v} ${dev}`; }
}
function brocLien(url, text) { return h("a", { href: url, target: "_blank", rel: "noopener", text: text || "ouvrir" }); }

/* Une citation : extrait mot pour mot (anglais), auteur, date, source et niveau de confiance. */
function brocCite(c, sources) {
  const s = sources[c.s] || {};
  const forum = s.type === "forum", article = s.type === "article";
  return h("div", { class: "ac-src" },
    h("span", { class: "ac-src-t" }, forum ? `${c.qui || "Intervenant"}, ${fmtDate(c.le)}` : s.titre || "Source",
      forum ? pill("Avis de forum · supposé", "warn") : article ? pill("Article · supposé", "warn") : pill("Probable", "accent")),
    c.texte ? h("span", { class: "muted", text: c.texte }) : null,
    h("q", { class: "ac-src-x", lang: "en", text: c.x }),
    h("span", { class: "ac-src-m" },
      forum ? h("span", { text: s.titre }) : h("span", { text: s.periode || "" }),
      s.licence ? h("span", { text: s.licence }) : null,
      s.url ? brocLien(s.url, "voir la source") : null));
}
function brocCites(label, cites, sources, open) {
  if (!cites || !cites.length) return null;
  return h("details", { class: "ac-srcs", open: open || null },
    h("summary", null, icon("book"), `${label} (${cites.length})`),
    h("div", { class: "ac-srcs-corps" }, cites.map((c) => brocCite(c, sources))));
}

/* Photo de reconnaissance : fichier copié dans le dépôt (photos/brocante/), sous licence libre, avec son crédit. */
function brocPhoto(m) {
  const ph = m.photo;
  if (!ph) return h("p", { class: "broc-sansphoto", text: "Aucune photo libre de droits trouvée : cherche-la sur Google Images ci-dessous, puis « Ajouter ma photo » pour la garder sur ton téléphone." });
  const img = h("img", { src: (typeof BROC_IMG !== "undefined" && BROC_IMG[ph.fichier]) || ph.fichier, alt: m.nom });
  img.addEventListener("error", () => img.replaceWith(h("p", { class: "broc-sansphoto", text: "Photo non disponible hors ligne sur cet appareil." })));
  return h("figure", { class: "broc-photo" }, img,
    h("figcaption", null, ph.legende ? h("span", { class: "broc-leg", text: ph.legende }) : null,
      h("span", null, `Photo : ${ph.auteur} · ${ph.licence} · `, brocLien(ph.page, "Wikimedia Commons"))));
}

/* Recherche d'images sur Google (réseau nécessaire) : rien n'est copié dans l'application. */
function brocGoogle(q) {
  if (!q) return null;
  const u = (s) => "https://www.google.com/search?tbm=isch&q=" + encodeURIComponent(s);
  return h("div", { class: "btns broc-google" },
    h("a", { class: "btn small", href: u(q), target: "_blank", rel: "noopener" }, icon("search"), "Photos sur Google Images"),
    h("a", { class: "btn small", href: u(q + " caseback"), target: "_blank", rel: "noopener" }, icon("search"), "Photos du dos"));
}

/* Mes photos : images que Léo enregistre lui-même (depuis Google Images ou ailleurs).
   Elles restent dans le stockage local du téléphone (comme les photos de l'atelier), ne sont jamais publiées,
   et partent dans l'export de sauvegarde. */
function brocCle(s) { return String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); }
function brocAjouter(cle, nom) {
  const ps = photosDe("brocante", cle);
  if (!S.assets) return h("p", { class: "note", text: "L'ajout de photos n'est pas disponible dans cette vue." });
  return h("button", { class: "btn small", type: "button", onclick: () => openForm({
    title: "Ajouter ma photo",
    fields: [
      { type: "info", text: "Dans Google Images, appuie longuement sur l'image puis « Enregistrer l'image », et choisis-la ici. Elle reste sur ce téléphone et n'est publiée nulle part." },
      { name: "fichier", label: "Photo", type: "file", required: true },
      { name: "sujet", label: "Ce qu'elle montre", type: "select", options: [["montre", "La montre (cadran)"], ["fond", "Le dos"], ["mouvement", "Le mouvement"], ["autre", "Autre"]], value: ps.some((p) => p.sujet === "montre") ? "fond" : "montre" },
      { name: "legende", label: "D'où vient-elle ?", hint: "Facultatif : le site d'origine, pour t'en souvenir." }
    ],
    submit: "Enregistrer",
    onSubmit: async (v) => { await uploadPhoto(v.fichier, { cible_type: "brocante", cible_id: cle, sujet: v.sujet, phase: "sans_objet", legende: v.legende || null }); return "Photo enregistrée sur ce téléphone"; }
  }) }, icon("camera"), ps.length ? "Ajouter une autre photo" : "Ajouter ma photo");
}
/* Ma photo, affichée comme les photos libres (même taille, même place). */
function brocMaPhoto(p, nom) {
  const img = h("img", { src: blobUrl(p.asset_id), alt: nom });
  img.addEventListener("error", () => img.replaceWith(h("p", { class: "broc-sansphoto", text: "Photo introuvable sur cet appareil." })));
  return h("figure", { class: "broc-photo" }, img,
    h("figcaption", null,
      h("span", null, "Ma photo, gardée sur ce téléphone" + (p.legende ? " · " + p.legende : "") + " · "),
      h("button", { class: "linklike", type: "button", onclick: () => photoSheet(p) }, "Voir ou retirer")));
}
/* Bloc photos d'une fiche : toutes les photos (cadran, dos, autres ; libres puis les miennes) dans un carrousel
   qu'on fait défiler du doigt, puis la recherche Google et l'ajout. */
function brocPhotos(cle, nom, photo, verso, versoNote, recherche) {
  const ps = photosDe("brocante", cle);
  const face = ps.filter((p) => p.sujet === "montre"), dos = ps.filter((p) => p.sujet === "fond"), autres = ps.filter((p) => p.sujet !== "montre" && p.sujet !== "fond");
  const tag = (el, t) => { el.prepend(h("span", { class: "broc-car-tag", text: t })); return el; };
  const vues = [
    photo ? tag(brocPhoto({ nom, photo }), "Cadran") : null,
    ...face.map((p) => tag(brocMaPhoto(p, nom), "Cadran")),
    verso ? tag(brocPhoto({ nom: nom + " (dos)", photo: verso }), "Dos") : null,
    ...dos.map((p) => tag(brocMaPhoto(p, nom + " (dos)"), "Dos")),
    ...autres.map((p) => tag(brocMaPhoto(p, nom), PHOTO_SUJETS.label(p.sujet)))
  ].filter(Boolean);
  let car = null;
  if (vues.length) {
    const piste = h("div", { class: "broc-car-piste" }, vues);
    const n = vues.length > 1 ? h("span", { class: "broc-car-n", text: `1 / ${vues.length}` }) : null;
    if (n) piste.addEventListener("scroll", () => { n.textContent = `${Math.round(piste.scrollLeft / Math.max(1, piste.clientWidth)) + 1} / ${vues.length}`; }, { passive: true });
    car = h("div", { class: "broc-car" }, piste, n);
  }
  return [
    car || brocPhoto({ nom }),
    !verso && !dos.length && versoNote ? h("p", { class: "note", text: versoNote }) : null,
    brocGoogle(recherche),
    h("div", { class: "broc-mes" }, brocAjouter(cle, nom))
  ];
}

/* ---------- Page 1 : montres à chercher ---------- */
function viewBrocChercher() {
  const D = BROC_CHERCHER, S0 = D.sources;
  if (!REF.data) refCharger();
  const nomCal = (id) => (REF.data && REF.data.calibres[id] ? refCalNom(id) : id.replace(/^cal-/, "").toUpperCase().replace(/-/g, " "));
  const nomMod = (id) => { const m = REF.data && REF.data.modeles[id]; if (!m) return id; const mq = REF.data.marques[m.marque]; return ((mq && (mq.nom || mq.n)) || m.marque) + " " + m.nom; };
  const nomLecon = (id) => { const l = typeof acadLecon === "function" && acadLecon(id); return l ? l.titre : id; };
  const carte = (m, cle) => h("article", { class: "card broc-cand" },
        m.rang ? h("div", { class: "broc-prio-h" }, h("span", { class: "broc-prio-n", text: String(m.rang) }), h("h3", { class: "broc-nom", text: m.nom })) : h("h3", { class: "broc-nom", text: m.nom }),
        brocPhotos(cle, m.nom, m.photo, m.verso, m.verso_note, m.recherche),
        h("p", { class: "small muted", text: "Mouvement : " + m.calibre }),
        m.reperes && m.reperes.length ? h("div", { class: "broc-reperes" }, h("span", { class: "ac-h", text: "Pour la reconnaître" }),
          h("ol", null, m.reperes.map((r) => h("li", null, h("span", { text: r.texte }),
            r.cite.k === "deduit"
              ? h("details", { class: "ac-srcs" }, h("summary", null, icon("book"), "Déduit"), h("div", { class: "ac-srcs-corps" }, h("div", { class: "ac-src" }, h("span", { class: "ac-src-t" }, "Raisonnement", pill("Déduit", "warn")), h("span", { class: "ac-src-x", text: r.cite.x }))))
              : brocCites("Source", [r.cite], S0))))) : null,
        m.regles ? h("div", { class: "broc-regles" },
          pill(m.regles.sources ? `${m.regles.sources} source${m.regles.sources > 1 ? "s" : ""} pour apprendre` : "Aucune source pour apprendre", m.regles.sources >= 2 ? "ok" : m.regles.sources ? "" : "warn"),
          pill(m.regles.manuel_sans_date ? "Manuel, sans date" : "Automatique ou date", m.regles.manuel_sans_date ? "ok" : ""),
          pill(m.regles.doc ? "Documentée dans l'appli" : "Pas dans l'appli", m.regles.doc ? "ok" : "")) : null,
        m.prix.map((p) => brocPrix(p, S0)),
        brocCites("Pourquoi", m.cites, S0),
        brocCites("Prudence", m.prudence, S0),
        h("p", { class: "note", text: m.cal_note }),
        (m.cal || m.mod) ? h("div", { class: "btns" },
          m.cal ? h("button", { class: "btn small", type: "button", onclick: () => push({ t: "refcal", id: m.cal }) }, icon("book"), "Calibre " + nomCal(m.cal)) : null,
          m.mod ? h("button", { class: "btn small", type: "button", onclick: () => push({ t: "refmod", id: m.mod }) }, icon("watch"), nomMod(m.mod)) : null) : null);
  return ["À chercher en brocante", [
    h("section", null,
      h("h1", { text: "Montres pour une première restauration" }),
      h("p", { text: "Ce qu'il faut chercher, ce qu'il vaut mieux laisser, et ce que l'application documente déjà pour chaque piste." }),
      h("p", { class: "note", text: D.methode })),
    h("section", null, secHead("Liste prioritaire"),
      h("p", { class: "note", text: D.priorite_regle }),
      h("div", { class: "broc-cands" }, D.priorites.map((m) => carte(m, "prio-" + m.rang)))),
    D.annees ? h("section", null, secHead("LIP et montres des années 50-60"),
      h("p", { class: "note", text: D.annees_regle }),
      h("div", { class: "broc-cands" }, D.annees.map((m) => carte(m, "an-" + m.id)))) : null,
    h("section", null, secHead("Sur place"),
      h("div", { class: "list" }, D.sur_place.map((p, i) => h("div", { class: "row static broc-pt" },
        h("span", { class: "ac-bloc-n", text: String(i + 1) }),
        h("span", { class: "grow" }, h("span", { class: "ttl", text: p.texte }),
          p.regle ? h("span", { class: "sub", text: p.regle }) : brocCites("Source", [p], S0)))))),
    h("section", null, secHead("Pistes à chercher"),
      h("div", { class: "broc-cands" }, D.candidats.map((c) => h("article", { class: "card broc-cand" },
        h("h3", { text: c.titre }),
        brocPhotos("piste-" + c.id, c.titre, c.photo, null, null, c.recherche),
        h("p", { class: "small", text: c.resume }),
        brocCites("Pourquoi", c.pourquoi, S0, true),
        c.pourquoi && !c.pourquoi.length ? h("p", { class: "note", text: "Aucune source lue ne la recommande pour débuter." }) : null,
        brocCites("Comment la reconnaître", c.reperer_cites, S0),
        brocCites("Prudence", c.prudence, S0),
        h("div", { class: "broc-appli" },
          h("span", { class: "ac-h", text: "Dans l'application" }),
          h("p", { class: "small", text: c.appli }),
          h("div", { class: "btns" },
            (c.calibres || []).map((id) => h("button", { class: "btn small", type: "button", onclick: () => push({ t: "refcal", id }) }, icon("book"), "Calibre " + nomCal(id))),
            (c.modeles || []).map((id) => h("button", { class: "btn small", type: "button", onclick: () => push({ t: "refmod", id }) }, icon("watch"), nomMod(id))),
            (c.lecons || []).map((id) => h("button", { class: "btn small", type: "button", onclick: () => push({ t: "acadl", id }) }, icon("cap"), nomLecon(id))))))))),
    h("section", null, secHead("Ce qui compte"),
      h("div", { class: "list" }, D.criteres.map((c) => h("div", { class: "row static" },
        h("span", { class: "grow" }, h("span", { class: "ttl", text: c.titre }), h("span", { class: "sub", text: c.texte }), brocCites("Sources", c.cites, S0)))))),
    h("section", null, secHead("À laisser pour plus tard"),
      h("div", { class: "list" }, D.eviter.map((c) => h("div", { class: "row static" },
        h("span", { class: "grow" }, h("span", { class: "ttl", text: c.titre }),
          brocCites("Sources", c.cites.concat(c.nuance ? [c.nuance] : []), S0)))))),
    h("section", null, secHead("Et pour le prix ?"),
      h("div", { class: "list" }, rowBtn({ onclick: () => push({ t: "broccotes" }), lead: h("span", { class: "thumb-ph" }, icon("euro")), title: "Modèles recherchés et prix relevés", sub: "Prix demandés, estimations d'enchères, avec leurs sources" }))),
    h("section", null, secHead("Sources"),
      h("div", { class: "card" }, h("ul", { class: "broc-srcs" }, Object.values(S0).map((s) => h("li", null, brocLien(s.url, s.titre), h("span", { class: "muted", text: ` · ${s.periode} · consulté le ${fmtDate(s.consulte_le)}${s.licence ? " · " + s.licence : ""}` })))),
        h("p", { class: "note", text: "Les citations sont gardées en anglais, mot pour mot. Un avis de forum est l'expérience d'une personne : il reste « supposé » tant que tu ne l'as pas vérifié toi-même." })))
  ]];
}

/* ---------- Page 2 : modèles recherchés et prix ---------- */
function brocPrix(p, sources) {
  const t = BROC_TYPES[p.type] || [p.type, "", ""];
  const s = sources[p.source] || {};
  let montant;
  if (p.mediane != null) montant = `${brocMoney(p.mediane, p.devise)} (médiane)` + (p.bas != null ? ` · ${brocMoney(p.bas, p.devise)} – ${brocMoney(p.haut, p.devise)}` : "");
  else if (p.valeur != null) montant = brocMoney(p.valeur, p.devise);
  else if (p.haut == null) montant = `${brocMoney(p.bas, p.devise)}${p.plus ? " et plus" : ""}`;
  else montant = `${brocMoney(p.bas, p.devise)} – ${brocMoney(p.haut, p.devise)}${p.plus ? " et plus" : ""}`;
  if (p.environ) montant = "environ " + montant;
  return h("div", { class: "broc-prix" },
    h("div", { class: "broc-prix-l" }, h("span", { class: "broc-montant", text: montant }), pill(t[0], t[1])),
    h("span", { class: "sub" }, [p.annonces ? `${p.annonces.toLocaleString("fr-FR")} annonces` : null, p.fourchette || null, `${p.date_type} ${fmtDate(p.le)}`, `devise : ${p.devise}`].filter(Boolean).join(" · ")),
    p.etat ? h("span", { class: "sub", text: "État : " + p.etat }) : null,
    p.note ? h("span", { class: "sub", text: p.note }) : null,
    h("span", { class: "sub" }, "Source : ", brocLien(p.url || s.url, p.url && p.url !== s.url ? `${new URL(p.url).hostname.replace(/^www\./, "")}, page consultée` : s.titre || "source"),
      p.url && p.url !== s.url && s.titre ? h("span", { text: ` (méthode : ${s.titre})` }) : null));
}
function viewBrocCotes() {
  const D = BROC_COTES, S0 = D.sources;
  const srcBloc = (id) => { const s = S0[id]; return h("details", { class: "ac-srcs" }, h("summary", null, icon("book"), "Méthode et source"),
    h("div", { class: "ac-srcs-corps" }, h("div", { class: "ac-src" }, h("span", { class: "ac-src-t", text: s.titre }), h("span", { text: s.methode }), s.x ? h("q", { class: "ac-src-x", lang: "en", text: s.x }) : null,
      h("span", { class: "ac-src-m" }, h("span", { text: "consulté le " + fmtDate(s.consulte_le) }), brocLien(s.url, "voir la source"))))); };
  return ["Modèles recherchés", [
    h("section", null,
      h("h1", { text: "Modèles recherchés et prix relevés" }),
      h("p", { text: `Relevé du ${fmtDate(D.maj)}. Trois classements publiés, chacun avec sa méthode, et des modèles anciens qu'on peut croiser en brocante.` }),
      h("div", { class: "banner warn", text: D.avertissement })),
    h("section", null, secHead("Anciens qu'on peut croiser en brocante"),
      h("p", { class: "note", text: "Sans classement : modèles du référentiel ou proches de la page « À chercher », pour lesquels un prix a été trouvé." }),
      h("div", { class: "broc-cands" }, D.anciens.map((m) => h("article", { class: "card broc-cand" },
        h("h3", { text: m.nom }),
        brocPhotos("ancien-" + brocCle(m.nom), m.nom, m.photo, null, null, m.recherche || m.nom.replace(/\s*\(.*\)\s*/g, " ").trim()),
        m.prix.map((p) => brocPrix(p, S0)),
        (m.ref || m.cal) ? h("div", { class: "btns", style: "margin-top:8px" },
          m.ref ? h("button", { class: "btn small", type: "button", onclick: () => push({ t: "refmod", id: m.ref }) }, icon("watch"), "Fiche du modèle") : null,
          m.cal ? h("button", { class: "btn small", type: "button", onclick: () => push({ t: "refcal", id: m.cal }) }, icon("book"), "Fiche du calibre") : null) : null)))),
    h("section", null, secHead("Les plus présentes en vente"),
      h("p", { class: "note", text: "Classement WatchPatrol : nombre d'annonces sur les forums et places de marché qu'il indexe, toutes périodes. Beaucoup d'annonces ne veut pas dire beaucoup d'acheteurs." }),
      srcBloc("wp-top"), srcBloc("wp-about"),
      h("div", { class: "list" }, D.classement_wp.map((m) => { const p = m.prix[0]; return h("div", { class: "row static" },
        h("span", { class: "broc-rang", text: String(m.rang) }),
        h("span", { class: "grow" }, h("span", { class: "ttl", text: m.nom + (m.taille ? " · " + m.taille : "") }),
          h("span", { class: "sub", text: `${brocMoney(p.mediane, p.devise)} médiane demandée · ${brocMoney(p.bas, p.devise)} – ${brocMoney(p.haut, p.devise)} · ${p.annonces.toLocaleString("fr-FR")} annonces` }))); }))),
    h("section", null, secHead("Les plus achetées aux États-Unis en 2025"),
      h("p", { class: "note", text: "Classement Chrono24 relayé par Hypebeast. L'article ne donne pas de prix : un prix n'est affiché que s'il a été relevé ailleurs pour la même référence." }),
      srcBloc("c24-us"),
      h("div", { class: "list" }, D.c24_us.map((m) => h("div", { class: "row static" },
        h("span", { class: "broc-rang", text: String(m.rang) }),
        h("span", { class: "grow" }, h("span", { class: "ttl", text: m.nom }), h("span", { class: "sub mono", text: "réf. " + m.ref }),
          m.prix.length ? m.prix.map((p) => brocPrix(p, S0)) : h("span", { class: "sub", text: "Prix : non relevé" })))))),
    h("section", null, secHead("Demande en plus forte hausse en 2025"),
      h("p", { class: "note", text: "Classement Chrono24 relayé par Hypebeast : hausse de la demande sur un an, mesure non expliquée par l'article. Aucun prix donné." }),
      srcBloc("c24-hype"),
      h("div", { class: "list" }, D.c24_hype.map((m) => h("div", { class: "row static" },
        h("span", { class: "broc-rang", text: String(m.rang) }),
        h("span", { class: "grow" }, h("span", { class: "ttl", text: m.nom }), h("span", { class: "sub", text: `réf. ${m.ref} · ${m.demande}` }), h("span", { class: "sub", text: "Prix : non relevé" })))))),
    h("p", { class: "note", text: "Prochaine étape possible : relever des prix réellement vendus (résultats d'enchères publiés, ventes terminées) quand une source lisible sera disponible." })
  ]];
}

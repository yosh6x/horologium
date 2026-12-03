/* ---------- Académie : leçons sourcées et évaluations ----------
   Contenu : ACAD_DATA (outils/academie/academie.json, produit par outils/academie/construire.py,
   qui refuse de construire si un extrait cité n'est pas retrouvé mot pour mot dans sa source).
   Progression : collection « academie », une tentative par document (évaluation d'une leçon
   ou révision rapide). Les réponses sont gardées telles quelles ; score, taux de réussite et
   questions à revoir sont recalculés à l'affichage. */
const ACAD_CHAMPS = { remontage: "Remontage", diametre_mm: "Diamètre (mm)", hauteur_mm: "Hauteur (mm)", rubis: "Rubis", frequence_aph: "Fréquence (A/h)", reserve_h: "Réserve de marche (h)", fonctions: "Fonctions" };
const ACAD_CONF = { probable: ["Probable", "accent"], suppose: ["Supposé", "warn"] };
const acadCalNom = (id) => (REF.data ? refCalNom(id) : id.replace(/^cal-/, "").toUpperCase().replace("-", " "));
const acadLecons = () => ACAD_DATA.lecons;
const acadLecon = (id) => ACAD_DATA.lecons.find((l) => l.id === id);
const acadQuestion = (qid) => { for (const l of ACAD_DATA.lecons) { const q = l.questions.find((x) => x.id === qid); if (q) return [q, l]; } return [null, null]; };
const acadTentatives = () => S.data.academie.filter((t) => t.fin).sort((a, b) => (b.fin || "").localeCompare(a.fin || ""));
const acadDeLecon = (lid) => acadTentatives().filter((t) => t.lecon_id === lid && t.mode === "evaluation");
const acadPct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
function acadMelange(arr) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function acadDuree(s) { s = Math.round(s || 0); return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, "0")} s`; }

/* Dernière réponse connue à chaque question (toutes tentatives confondues). */
function acadDernieres() {
  const out = {};
  for (const t of acadTentatives().slice().reverse()) for (const r of t.reponses || []) out[r.q] = { ok: r.ok, le: t.fin };
  return out;
}
function acadStatsLecon(l) {
  const der = acadDernieres(), ts = acadDeLecon(l.id);
  const vues = l.questions.filter((q) => der[q.id]);
  return {
    n: ts.length, derniere: ts[0] || null,
    meilleur: ts.length ? Math.max(...ts.map((t) => acadPct(t.score, t.total))) : null,
    acquises: vues.filter((q) => der[q.id].ok).length, aRevoir: vues.filter((q) => !der[q.id].ok).length, total: l.questions.length
  };
}
function acadARevoir() {
  const der = acadDernieres();
  return Object.entries(der).filter(([, r]) => !r.ok).map(([q]) => q).filter((q) => acadQuestion(q)[0]);
}

/* ---------- Sources ---------- */
function acadSrc(c) {
  const s = c.s ? ACAD_DATA.sources[c.s] || {} : {};
  const conf = c.conf && ACAD_CONF[c.conf];
  if (c.k === "appli") return h("div", { class: "ac-src" }, h("span", { class: "ac-src-t", text: "Règle de l'application" }), h("span", { class: "ac-src-x", text: c.x }));
  if (c.k === "deduit") return h("div", { class: "ac-src" }, h("span", { class: "ac-src-t" }, "Raisonnement", pill("Déduit", "warn")), h("span", { class: "ac-src-x", text: c.x }), h("span", { class: "ac-src-m" }, h("span", { text: "Tiré des sources citées, pas affirmé tel quel par une source." })));
  if (c.k === "calcul") return h("div", { class: "ac-src" }, h("span", { class: "ac-src-t", text: "Calcul" }), h("span", { class: "ac-src-x mono", text: c.x }));
  let titre, detail;
  if (c.k === "wp") { titre = s.titre; detail = h("q", { class: "ac-src-x", lang: "en", text: c.x }); }
  else if (c.k === "ref") {
    titre = "Référentiel : " + acadCalNom(c.cal);
    detail = h("span", { class: "ac-src-x" }, `${ACAD_CHAMPS[c.champ] || c.champ} = ${typeof c.v === "number" ? c.v.toLocaleString("fr-FR") : c.v}`, h("br"), h("span", { class: "muted", text: `d'après ${s.titre || "source du référentiel"}${c.x ? " · " + c.x : ""}` }));
  } else if (c.k === "notice") {
    titre = s.titre;
    detail = h("span", { class: "ac-src-x" }, `${c.groupe}, p. ${c.pages.join("–")} : `, c.etapes.join(" → "));
  }
  return h("div", { class: "ac-src" },
    h("span", { class: "ac-src-t" }, titre || "Source", conf ? pill(conf[0], conf[1]) : null),
    detail,
    h("span", { class: "ac-src-m" },
      s.edition ? h("span", { text: s.edition }) : null,
      s.revision_le ? h("span", { text: `révision du ${fmtDate(s.revision_le)}` }) : null,
      s.releve_le ? h("span", { text: `relevé le ${fmtDate(s.releve_le)}` }) : null,
      s.licence ? h("span", { text: s.licence }) : null,
      s.url ? h("a", { href: s.url, target: "_blank", rel: "noopener", text: "Ouvrir la source" }) : null,
      c.k === "ref" ? h("button", { class: "lien-btn", type: "button", onclick: () => push({ t: "refcal", id: c.cal }), text: "Fiche du calibre" }) : null));
}
function acadSources(cites, ouvert) {
  if (!cites || !cites.length) return null;
  const d = h("details", { class: "ac-srcs" }, h("summary", null, icon("book"), `Source${cites.length > 1 ? "s" : ""} (${cites.length})`), h("div", { class: "ac-srcs-corps" }, cites.map(acadSrc)));
  if (ouvert) d.open = true;
  return d;
}

const ACAD_NIVEAUX = ["Débutant", "Intermédiaire", "Expert"];
const acadParcoursListe = () => ACAD_DATA.parcours || [];
const acadParcours = (id) => acadParcoursListe().find((p) => p.id === id);
const acadLeconsDe = (pid) => acadLecons().filter((l) => l.parcours === pid);

/* Progression d'un parcours : questions acquises (dernière réponse juste) sur le total,
   et leçons dont l'évaluation a été faite au moins une fois. Recalculé à l'affichage. */
function acadStatsParcours(pid) {
  const ls = acadLeconsDe(pid), st = ls.map(acadStatsLecon);
  const total = st.reduce((n, x) => n + x.total, 0), acquises = st.reduce((n, x) => n + x.acquises, 0);
  return { lecons: ls.length, evaluees: st.filter((x) => x.n).length, total, acquises, pct: acadPct(acquises, total) };
}
function acadJauge(pct, label) {
  return h("div", { class: "ac-jauge", role: "progressbar", "aria-label": label, "aria-valuemin": "0", "aria-valuemax": "100", "aria-valuenow": String(pct) },
    h("span", { style: `width:${pct}%` }));
}

/* ---------- Accueil de l'Académie : les parcours ---------- */
function viewAcademie() {
  const ts = acadTentatives(), aRevoir = acadARevoir();
  const reps = ts.flatMap((t) => t.reponses || []);
  const ok = reps.filter((r) => r.ok).length;
  const tempsMoy = reps.length ? reps.reduce((s, r) => s + (r.temps_ms || 0), 0) / reps.length / 1000 : null;
  return ["Académie", [
    h("section", null,
      h("h1", { text: "Académie" }),
      h("p", { text: "Des parcours de leçons courtes, chacune suivie d'une évaluation. Chaque affirmation renvoie à sa source : un article encyclopédique à une révision précise, la notice du fabricant ou le référentiel de l'application." })),
    h("section", null, secHead("Parcours"),
      h("div", { class: "list" }, acadParcoursListe().map((p) => {
        const st = acadStatsParcours(p.id);
        return h("button", { class: "card ac-parc", type: "button", onclick: () => push({ t: "acadp", id: p.id }) },
          h("span", { class: "eyebrow", text: `Parcours ${p.numero} · ${st.lecons} leçons · ${st.total} questions` }),
          h("span", { class: "ttl", text: p.titre }),
          h("span", { class: "sub muted", text: p.resume }),
          acadJauge(st.pct, `Progression du parcours ${p.numero}`),
          h("span", { class: "sub", text: `${st.pct} % des questions acquises · ${st.evaluees}/${st.lecons} leçons évaluées` }),
          h("span", { class: "ac-parc-niv" }, ACAD_NIVEAUX.map((niv) => {
            const ls = acadLeconsDe(p.id).filter((l) => l.niveau === niv);
            if (!ls.length) return null;
            const f = ls.filter((l) => acadStatsLecon(l).n).length;
            return pill(`${niv} ${f}/${ls.length}`, f === ls.length ? "ok" : "");
          })));
      }))),
    h("section", null, secHead("Tous parcours"),
      h("div", { class: "kpis" },
        kpi("Questions répondues", String(reps.length)),
        kpi("Taux de réussite", reps.length ? acadPct(ok, reps.length) + " %" : "—"),
        kpi("Temps moyen", tempsMoy == null ? "—" : acadDuree(tempsMoy)),
        kpi("À revoir", String(aRevoir.length))),
      h("div", { class: "btns", style: "margin-top:12px" },
        h("button", { class: "btn primary", type: "button", disabled: !aRevoir.length, onclick: () => acadDemarrer(null) }, icon("wave"), "Révision rapide"),
        aRevoir.length ? null : h("span", { class: "note", text: "Les questions ratées reviendront ici." }))),
    ts.length ? h("section", null, secHead("Historique"),
      h("div", { class: "list" }, ts.slice(0, 8).map((t) => {
        const l = t.lecon_id && acadLecon(t.lecon_id);
        return h("div", { class: "row static" }, h("span", { class: "grow" },
          h("span", { class: "ttl", text: t.mode === "revision" ? "Révision rapide" : l ? l.titre : t.lecon_id }),
          h("span", { class: "sub", text: `${fmtDate(t.fin.slice(0, 10))} · ${acadDuree(t.duree_s)} · ${t.indices || 0} indice${(t.indices || 0) > 1 ? "s" : ""}` })),
          h("span", { class: "end" }, pill(`${t.score}/${t.total}`, t.score === t.total ? "ok" : "")));
      }))) : null,
    h("p", { class: "note", text: "Ces leçons ne remplacent ni une formation, ni l'outillage, ni la notice du calibre exact. Une règle dont la source est incertaine est signalée comme telle." })
  ]];
}

/* ---------- Parcours : ses leçons et évaluations, par niveau ---------- */
function viewAcadParcours(id) {
  const p = acadParcours(id);
  if (!p) return ["Parcours", [h("p", { class: "empty", text: "Parcours introuvable." })]];
  const st = acadStatsParcours(p.id), ls = acadLeconsDe(p.id);
  return [`Parcours ${p.numero}`, [
    h("section", null,
      h("p", { class: "eyebrow", text: `Parcours ${p.numero} · ${st.lecons} leçons · ${st.total} questions` }),
      h("h1", { text: p.titre }),
      h("p", { text: p.resume }),
      acadJauge(st.pct, `Progression du parcours ${p.numero}`),
      h("p", { class: "note", text: `${st.pct} % des questions acquises (${st.acquises}/${st.total}, dernière réponse juste) · ${st.evaluees}/${st.lecons} leçons évaluées` })),
    ...ACAD_NIVEAUX.filter((niv) => ls.some((l) => l.niveau === niv)).map((niv) => {
      const lsn = ls.filter((l) => l.niveau === niv);
      const faites = lsn.filter((l) => acadStatsLecon(l).n).length;
      return h("section", null, secHead(`${niv} · ${faites}/${lsn.length} évaluées`),
        h("div", { class: "list" }, lsn.map((l) => {
          const sl = acadStatsLecon(l), i = ls.indexOf(l);
          return rowBtn({
            onclick: () => push({ t: "acadl", id: l.id }),
            lead: h("span", { class: "thumb-ph ac-num", text: String(i + 1) }),
            title: l.titre,
            sub: `${l.duree_min} min · évaluation de ${l.questions.length} questions${sl.total && (sl.acquises || sl.aRevoir) ? ` · ${sl.acquises}/${sl.total} acquises` : ""}`,
            end: sl.n ? [pill(`${sl.meilleur} %`, sl.meilleur >= 80 ? "ok" : sl.meilleur >= 50 ? "accent" : "warn")] : [pill("À faire")]
          });
        })));
    })
  ]];
}

/* ---------- Leçon ---------- */
function viewAcadLecon(id) {
  const l = acadLecon(id);
  if (!l) return ["Leçon", [h("p", { class: "empty", text: "Leçon introuvable." })]];
  const st = acadStatsLecon(l), ts = acadDeLecon(l.id);
  const memes = acadLeconsDe(l.parcours), idx = memes.indexOf(l), suiv = memes[idx + 1], parc = acadParcours(l.parcours);
  return [`Leçon ${idx + 1}`, [
    h("section", null,
      h("p", { class: "eyebrow", text: `${parc ? `Parcours ${parc.numero} · ` : ""}${l.competence} · ${l.niveau} · ${l.duree_min} min` }),
      h("h1", { text: l.titre }),
      h("div", { class: "card" }, h("p", { class: "ac-h", text: "Objectifs" }), h("ul", { class: "ac-obj" }, l.objectifs.map((o) => h("li", { text: o }))))),
    h("section", { class: "ac-blocs" }, l.blocs.map((b, i) => h("div", { class: "ac-bloc" },
      h("span", { class: "ac-bloc-n", text: String(i + 1) }),
      h("div", { class: "ac-bloc-c" }, h("p", { text: b.t }), acadSources(b.c),
        b.pq ? h("div", { class: "ac-pc" }, h("p", null, h("span", { class: "ac-pc-k", text: "Pourquoi ? " }), b.pq.t), acadSources(b.pq.c)) : null,
        b.cm ? h("div", { class: "ac-pc" }, h("p", null, h("span", { class: "ac-pc-k", text: "Comment ? " }), b.cm.t), acadSources(b.cm.c)) : null)))),
    l.calibre || l.id === "timegrapher" ? h("section", null, h("div", { class: "list" },
      l.calibre ? rowBtn({ onclick: () => push({ t: "refcal", id: l.calibre }), lead: h("span", { class: "thumb-ph" }, icon("book")), title: "Ouvrir la fiche " + acadCalNom(l.calibre), sub: "Caractéristiques, vue 3D et démontage pas à pas" }) : null,
      l.id === "timegrapher" ? rowBtn({ onclick: () => push({ t: "tg" }), lead: h("span", { class: "thumb-ph" }, icon("wave")), title: "Ouvrir l'espace Timegrapher", sub: "Saisir de vrais relevés" }) : null)) : null,
    h("section", null, secHead("Vocabulaire"),
      h("div", { class: "tbl-scroll" }, h("table", { class: "cal-tbl ac-lex" },
        h("thead", null, h("tr", null, h("th", { text: "Français" }), h("th", { text: "Anglais (source)" }))),
        h("tbody", null, l.lexique.map((x) => h("tr", null,
          h("td", null, x.fr, x.src ? h("span", { class: "ac-lex-s", text: " · terme de la notice" }) : null),
          h("td", { lang: "en", text: x.en })))))),
      h("p", { class: "note", style: "margin-top:6px", text: "Les termes français sans mention sont la traduction usuelle : ils ne sont pas tirés d'une source citée ici." })),
    h("section", null, secHead("Évaluation"),
      h("div", { class: "card" },
        h("p", { text: `${l.questions.length} questions, indices disponibles, correction détaillée après chaque réponse.` }),
        st.n ? h("p", { class: "note", text: `Meilleur score ${st.meilleur} % · ${st.n} tentative${st.n > 1 ? "s" : ""} · ${st.acquises}/${st.total} questions acquises${st.aRevoir ? ` · ${st.aRevoir} à revoir` : ""}` }) : null,
        h("div", { class: "btns", style: "margin-top:10px" },
          h("button", { class: "btn primary", type: "button", onclick: () => acadDemarrer(l.id) }, ts.length ? "Refaire l'évaluation" : "Commencer l'évaluation"),
          suiv ? h("button", { class: "btn", type: "button", onclick: () => { S.stack.pop(); push({ t: "acadl", id: suiv.id }); } }, "Leçon suivante") : null)))
  ]];
}

/* ---------- Évaluation ---------- */
function acadDemarrer(lid) {
  let qids;
  if (lid) qids = acadLecon(lid).questions.map((q) => q.id);
  else qids = acadMelange(acadARevoir()).slice(0, 10);
  if (!qids.length) { toast("Rien à réviser pour l'instant."); return; }
  S.acad = { lid, mode: lid ? "evaluation" : "revision", qids, i: 0, reponses: [], debut: nowISO(), t0: Date.now() };
  acadPreparer();
  push({ t: "acadq" });
}
function acadPreparer() {
  const R = S.acad, [q] = acadQuestion(R.qids[R.i]);
  R.q = { t: Date.now(), indices: 0, fait: false, choix: null, saisie: "", ordre: [], reste: q.type === "ordre" ? acadMelange(q.items.map((_, k) => k)) : null,
          options: q.type === "choix" ? acadMelange(q.options.map((_, k) => k)) : null };
  if (q.type === "ordre" && R.q.reste.every((k, j) => k === j) && q.items.length > 1) R.q.reste.reverse();
}
function acadNombre(s) { const v = parseFloat(String(s).replace(/\s/g, "").replace("−", "-").replace(",", ".")); return Number.isFinite(v) ? v : null; }
function acadValider() {
  const R = S.acad, [q, l] = acadQuestion(R.qids[R.i]), Q = R.q;
  let ok, donnee;
  if (q.type === "choix") { if (Q.choix == null) return toast("Choisis une réponse."); ok = Q.choix === q.bonne; donnee = q.options[Q.choix]; }
  else if (q.type === "nombre") { const v = acadNombre(Q.saisie); if (v == null) return toast("Entre un nombre."); ok = Math.abs(v - q.valeur) <= (q.tolerance || 0) + 1e-9; donnee = v; }
  else { if (Q.reste.length) return toast("Place tous les éléments."); ok = Q.ordre.every((k, j) => k === j); donnee = Q.ordre.map((k) => q.items[k]); }
  Q.fait = true; Q.ok = ok;
  R.reponses.push({ q: q.id, lecon: l.id, ok, donnee, indices: Q.indices, temps_ms: Date.now() - Q.t });
  render(false);
}
async function acadSuivante() {
  const R = S.acad;
  if (R.i < R.qids.length - 1) { R.i++; acadPreparer(); render(true); return; }
  const score = R.reponses.filter((r) => r.ok).length;
  const doc = { mode: R.mode, lecon_id: R.lid, debut: R.debut, fin: nowISO(), duree_s: Math.round((Date.now() - R.t0) / 1000),
                score, total: R.reponses.length, indices: R.reponses.reduce((s, r) => s + r.indices, 0), reponses: R.reponses, contenu_format: ACAD_DATA.format, cree_le: nowISO() };
  R.fini = true; R.doc = doc;
  try { await put("academie", uid(), doc); } catch (e) { R.erreur = e.message; }
  render(true);
}
function acadQuitter() { S.acad = null; back(); }

function viewAcadQuiz() {
  const R = S.acad;
  if (!R) return ["Évaluation", [h("p", { class: "empty", text: "Aucune évaluation en cours." }), h("div", { class: "btns" }, h("button", { class: "btn", type: "button", onclick: back }, "Retour"))]];
  const titre = R.lid ? acadLecon(R.lid).titre : "Révision rapide";
  if (R.fini) return [titre, acadFin(R)];
  const [q, l] = acadQuestion(R.qids[R.i]), Q = R.q;
  const prog = h("div", { class: "ac-prog", role: "progressbar", "aria-valuemin": "0", "aria-valuemax": String(R.qids.length), "aria-valuenow": String(R.i + (Q.fait ? 1 : 0)) },
    h("span", { style: `width:${((R.i + (Q.fait ? 1 : 0)) / R.qids.length) * 100}%` }));
  let saisie;
  if (q.type === "choix") {
    saisie = h("div", { class: "ac-opts", role: "radiogroup" }, Q.options.map((k) => {
      const etat = Q.fait ? (k === q.bonne ? " bon" : k === Q.choix ? " faux" : "") : "";
      return h("button", { class: "ac-opt" + etat, type: "button", role: "radio", "aria-checked": Q.choix === k ? "true" : "false", disabled: Q.fait,
        onclick: () => { Q.choix = k; render(false); } }, h("span", { class: "ac-opt-r" }), h("span", { text: q.options[k] }));
    }));
  } else if (q.type === "nombre") {
    const inp = h("input", { class: "ac-num-in", type: "text", inputmode: "decimal", autocomplete: "off", value: Q.saisie, disabled: Q.fait, "aria-label": "Ta réponse" });
    inp.addEventListener("input", () => { Q.saisie = inp.value; });
    inp.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); acadValider(); } });
    saisie = h("label", { class: "ac-num" }, inp, h("span", { class: "muted", text: q.unite || "" }));
    if (!Q.fait) setTimeout(() => { try { inp.focus({ preventScroll: true }); } catch {} }, 0);
  } else {
    saisie = h("div", { class: "ac-ordre" },
      h("ol", { class: "ac-seq" }, Q.ordre.length ? Q.ordre.map((k, j) => {
        const etat = Q.fait ? (k === j ? " bon" : " faux") : "";
        return h("li", { class: "ac-seq-i" + etat },
          h("span", { class: "ac-seq-n", text: String(j + 1) }), h("span", { class: "grow", text: q.items[k] }),
          Q.fait ? null : h("button", { class: "icon-btn", type: "button", "aria-label": "Retirer " + q.items[k], onclick: () => { Q.ordre.splice(j, 1); Q.reste.push(k); render(false); } }, "×"));
      }) : h("li", { class: "ac-seq-vide", text: "Touche les éléments ci-dessous dans l'ordre." })),
      Q.fait ? null : h("div", { class: "ac-reste" }, Q.reste.map((k) => h("button", { class: "chip-btn", type: "button", onclick: () => { Q.reste = Q.reste.filter((x) => x !== k); Q.ordre.push(k); render(false); } }, q.items[k]))));
  }
  const bonneTxt = q.type === "choix" ? q.options[q.bonne] : q.type === "nombre" ? `${String(q.valeur).replace(".", ",")} ${q.unite || ""}${q.tolerance ? ` (± ${String(q.tolerance).replace(".", ",")})` : ""}` : q.items.map((x, j) => `${j + 1}. ${x}`).join("  ");
  const docs = (q.docs || []).map((d) => {
    if (d.k === "ref") return h("button", { class: "row", type: "button", onclick: () => push({ t: "refcal", id: d.cal }) },
      h("span", { class: "thumb-ph" }, icon("book")), h("span", { class: "grow" }, h("span", { class: "ttl", text: "Fiche " + acadCalNom(d.cal) }), h("span", { class: "sub", text: "Caractéristiques et sources, dans l'application" })), chevIcon());
    const s = ACAD_DATA.sources[d.s] || {};
    return h("a", { class: "row", href: s.url + "#page=" + d.pages[0], target: "_blank", rel: "noopener" },
      h("span", { class: "thumb-ph" }, icon("book")),
      h("span", { class: "grow" }, h("span", { class: "ttl", text: `${s.titre}, p. ${d.pages.join("–")}` }), h("span", { class: "sub", text: `${d.groupe} · ${s.edition || ""} · PDF du fabricant, réseau nécessaire` })), chevIcon());
  });
  return [titre, [
    h("section", null,
      h("p", { class: "eyebrow", text: `Question ${R.i + 1} sur ${R.qids.length}${R.lid ? "" : " · " + l.titre}` }), prog,
      h("h1", { class: "ac-q", text: q.q })),
    docs.length ? h("details", { class: "ac-docs", open: Q.docOuvert || null, ontoggle: (e) => { Q.docOuvert = e.target.open; } },
      h("summary", null, icon("book"), `Document à consulter (${docs.length})`), h("div", { class: "list" }, docs)) : null,
    h("section", null, saisie),
    !Q.fait && Q.indices ? h("div", { class: "ac-indices" }, q.indices.slice(0, Q.indices).map((t, j) => h("p", { class: "banner" }, h("strong", { text: `Indice ${j + 1} · ` }), t))) : null,
    Q.fait ? h("section", { class: "ac-corr " + (Q.ok ? "ok" : "bad") },
      h("p", { class: "ac-verdict", text: Q.ok ? "Juste" : "Pas tout à fait" }),
      Q.ok ? null : h("p", null, h("strong", { text: "Bonne réponse : " }), bonneTxt),
      h("p", { text: q.corrige }),
      acadSources(q.c, !Q.ok)) : null,
    h("div", { class: "btns ac-actions" },
      Q.fait
        ? h("button", { class: "btn primary", type: "button", onclick: acadSuivante }, R.i < R.qids.length - 1 ? "Question suivante" : "Voir le résultat")
        : [h("button", { class: "btn primary", type: "button", onclick: acadValider }, "Valider"),
           Q.indices < q.indices.length ? h("button", { class: "btn", type: "button", onclick: () => { Q.indices++; render(false); } }, `Indice (${Q.indices + 1}/${q.indices.length})`) : null],
      h("button", { class: "btn", type: "button", onclick: acadQuitter }, Q.fait && R.i === R.qids.length - 1 ? "Abandonner" : "Quitter"))
  ]];
}
function acadFin(R) {
  const d = R.doc, rates = d.reponses.filter((r) => !r.ok);
  const lecon = R.lid && acadLecon(R.lid);
  return [
    h("section", null,
      h("p", { class: "eyebrow", text: R.lid ? "Évaluation terminée" : "Révision terminée" }),
      h("h1", { text: `${d.score} / ${d.total}` }),
      h("p", { text: `${acadPct(d.score, d.total)} % de bonnes réponses en ${acadDuree(d.duree_s)}, avec ${d.indices} indice${d.indices > 1 ? "s" : ""}.` }),
      R.erreur ? h("div", { class: "banner bad", text: "Résultat non enregistré : " + R.erreur }) : h("p", { class: "note", text: "Résultat enregistré sur ce téléphone (compris dans l'export)." })),
    rates.length ? h("section", null, secHead("À revoir"),
      h("div", { class: "list" }, rates.map((r) => { const [q, l] = acadQuestion(r.q); return rowBtn({ onclick: () => push({ t: "acadl", id: l.id }), title: q.q, sub: "Leçon : " + l.titre }); })),
      h("p", { class: "note", style: "margin-top:6px", text: "Ces questions reviennent dans la révision rapide tant que ta dernière réponse est fausse." })) : null,
    h("div", { class: "btns" },
      rates.length ? h("button", { class: "btn primary", type: "button", onclick: () => { S.acad = null; S.stack.pop(); acadDemarrer(null); } }, "Réviser mes erreurs") : null,
      lecon ? h("button", { class: "btn", type: "button", onclick: () => { S.acad = null; S.stack.pop(); acadDemarrer(lecon.id); } }, "Recommencer") : null,
      h("button", { class: "btn", type: "button", onclick: acadQuitter }, "Terminer"))
  ];
}

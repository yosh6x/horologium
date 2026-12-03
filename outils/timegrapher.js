/* ---------- Timegrapher : saisie manuelle des relevés d'un appareil externe ----------
   Une session = une montre, un moment (avant, pendant, après intervention…), des conditions
   et réglages, et des relevés bruts par position. Les relevés ne se modifient jamais : une
   erreur se corrige en annulant la ligne (motif obligatoire) puis en ressaisissant.
   Tout ce qui est calculé (moyennes, écarts, comparaisons) est recalculé à l'affichage
   et n'est jamais enregistré à la place des valeurs saisies.
   Aucune connexion à un appareil n'est simulée : saisie = "manuelle" sur chaque ligne,
   pour pouvoir distinguer plus tard un import direct, une fois un protocole vérifié. */
const TG_MOMENTS = L([["avant", "Avant intervention"], ["pendant", "Pendant l'intervention"], ["apres", "Après intervention"], ["controle", "Contrôle (sans intervention)"]]);
const TG_MOMENT_CLASS = { avant: "warn", pendant: "accent", apres: "ok", controle: "" };
const TG_POSITIONS = L([["ch", "Cadran haut"], ["cb", "Cadran bas"], ["c_haut", "Couronne en haut"], ["c_bas", "Couronne en bas"], ["c_gauche", "Couronne à gauche"], ["c_droite", "Couronne à droite"], ["autre", "Autre position"]]);
const TG_POS_COURT = { ch: "CH", cb: "CB", c_haut: "Cour. haut", c_bas: "Cour. bas", c_gauche: "Cour. gauche", c_droite: "Cour. droite", autre: "Autre" };
const TG_PLAT = ["ch", "cb"], TG_VERTICAL = ["c_haut", "c_bas", "c_gauche", "c_droite"];
const TG_LEVEE_ORIGINES = L([["notice", "Notice ou fiche du fabricant du calibre"], ["doc_tiers", "Documentation tierce (fournisseur, forum…)"], ["defaut_appareil", "Réglage par défaut de l'appareil, non vérifié"], ["inconnue", "Je ne sais pas"]]);
const TG_FREQ_MODES = L([["auto", "Détectée par l'appareil"], ["manuel", "Réglée à la main"], ["inconnu", "Je ne sais pas"]]);
const TG_REMONTAGE = L([["plein", "Remontée à fond"], ["partiel", "Remontage partiel"], ["inconnu", "Inconnu"]]);
const TG_FIABILITE = L([["nette", "Lecture stable"], ["douteuse", "Lecture instable ou douteuse"], ["illisible", "Tracé illisible"]]);
const TG_FIAB_CLASS = { nette: "ok", douteuse: "warn", illisible: "bad" };
const TG_FIAB_COURT = { nette: "Stable", douteuse: "Douteuse", illisible: "Illisible" };
const TG_MESURES = [
  ["marche_s_j", "Marche", "s/j"], ["amplitude_deg", "Amplitude", "°"], ["erreur_repere_ms", "Erreur de repère", "ms"]
];

const tgSessions = () => S.data.mesures.filter((s) => !s.archive_le);
const tgDeMontre = (mid) => tgSessions().filter((s) => s.montre_id === mid).sort(tgTri);
const tgDeResto = (rid) => tgSessions().filter((s) => s.restauration_id === rid).sort(tgTri);
function tgTri(a, b) { return ((b.date || "") + (b.heure || "")).localeCompare((a.date || "") + (a.heure || "")) || (b.code || "").localeCompare(a.code || ""); }
const tgReleves = (s) => (s.releves || []).filter((r) => !r.annulee_le);
const tgNum = (v, d = 1) => (v == null || Number.isNaN(v) ? "—" : ((Math.round(v * 10 ** d) / 10 ** d) || 0).toLocaleString("fr-FR", { maximumFractionDigits: d }));
const tgSigne = (v, d = 1) => (v == null ? "—" : (v > 0 ? "+" : v < 0 ? "−" : "") + tgNum(Math.abs(v), d));
const tgMoy = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null);
function tgHz(aph) { return aph ? tgNum(aph / 7200, 2) + " Hz" : ""; }
function tgAppareil(s) { const a = s.appareil || {}; return [a.marque, a.modele, a.reference].filter(Boolean).join(" ") || null; }
function tgTitre(s) { const m = byId("montres", s.montre_id); return `${s.code} · ${montreLabel(m)}`; }

/* Moyennes par position, recalculées à l'affichage. Les relevés « illisibles » sont exclus du calcul (mais restent affichés). */
function tgParPosition(s) {
  const out = {};
  for (const r of tgReleves(s)) {
    const p = (out[r.position] = out[r.position] || { n: 0, exclus: 0, val: {} });
    if (r.fiabilite === "illisible") { p.exclus++; continue; }
    p.n++;
    for (const [k] of TG_MESURES) if (r[k] != null) (p.val[k] = p.val[k] || []).push(r[k]);
  }
  for (const p of Object.values(out)) { p.moy = {}; for (const [k] of TG_MESURES) p.moy[k] = p.val[k] ? tgMoy(p.val[k]) : null; }
  return out;
}
function tgSynthese(s) {
  const pp = tgParPosition(s);
  const pos = TG_POSITIONS.list.map(([k]) => k).filter((k) => pp[k] && pp[k].n);
  const marches = pos.map((k) => pp[k].moy.marche_s_j).filter((v) => v != null);
  const amp = (liste) => tgMoy(liste.filter((k) => pp[k] && pp[k].moy.amplitude_deg != null).map((k) => pp[k].moy.amplitude_deg));
  return {
    pp, pos,
    moyMarche: tgMoy(marches),
    ecartMarche: marches.length >= 2 ? Math.max(...marches) - Math.min(...marches) : null,
    ampPlat: amp(TG_PLAT), ampVert: amp(TG_VERTICAL),
    erMax: (() => { const v = pos.map((k) => pp[k].moy.erreur_repere_ms).filter((x) => x != null); return v.length ? Math.max(...v) : null; })()
  };
}

/* Fréquence du calibre d'après le référentiel (avec sa source), pour signaler une incohérence. */
function tgFreqReferentiel(s) {
  const m = byId("montres", s.montre_id);
  if (!m || typeof refCalibrePourMontre !== "function") return null;
  refCharger();
  if (REF.etat !== "ok") return null;
  const ids = refCalibrePourMontre(m);
  for (const id of ids) {
    const f = refPremier(REF.data.calibres[id], "frequence_aph");
    if (f && typeof f.v === "number") return { v: f.v, cal: refCalNom(id), source: (REF.data.sources[f.s] || {}).titre || f.s, conf: f.c, id };
  }
  return null;
}
function tgPrecisionReferentiel(s) {
  const m = byId("montres", s.montre_id);
  if (!m || typeof refCalibrePourMontre !== "function" || REF.etat !== "ok") return null;
  for (const id of refCalibrePourMontre(m)) {
    const f = refPremier(REF.data.calibres[id], "precision_s_j");
    if (f) return { v: f.v, cal: refCalNom(id), source: (REF.data.sources[f.s] || {}).titre || f.s, x: f.x };
  }
  return null;
}

/* Paramètres manquants ou incohérents. Ce sont des signalements, jamais un verdict. */
function tgAlertes(s) {
  const a = [];
  const rel = tgReleves(s);
  const microSeul = rel.length && rel.every((r) => r.saisie === "micro_experimental");
  if (microSeul) { /* l'angle de levée ne sert qu'à l'amplitude, que le micro ne mesure pas */ }
  else if (s.angle_levee_deg == null) a.push(["bad", "Angle de levée non renseigné : l'amplitude affichée par l'appareil ne peut pas être interprétée."]);
  else if (s.angle_levee_origine === "defaut_appareil" || s.angle_levee_origine === "inconnue" || !s.angle_levee_origine)
    a.push(["warn", `Angle de levée de ${tgNum(s.angle_levee_deg)}° d'origine non vérifiée : s'il ne correspond pas au calibre, l'amplitude affichée est faussée (pas la marche ni l'erreur de repère).`]);
  if (!s.frequence_reglee_aph) a.push(["warn", "Fréquence (alternances par heure) non renseignée."]);
  const fr = tgFreqReferentiel(s);
  if (fr && s.frequence_reglee_aph && fr.v !== s.frequence_reglee_aph)
    a.push(["warn", `Fréquence saisie ${s.frequence_reglee_aph.toLocaleString("fr-FR")} A/h, mais le référentiel indique ${fr.v.toLocaleString("fr-FR")} A/h pour le ${fr.cal} (${fr.source}, ${(REF_CONF[fr.conf] || [fr.conf])[0].toLowerCase()}). Vérifie le calibre ou le réglage de l'appareil.`]);
  const freqDiff = rel.filter((r) => r.frequence_mesuree_aph && s.frequence_reglee_aph && r.frequence_mesuree_aph !== s.frequence_reglee_aph);
  if (freqDiff.length) a.push(["warn", `${freqDiff.length} relevé(s) affichent une fréquence différente de celle de la session.`]);
  const modes = new Set(rel.map((r) => r.saisie || "manuelle"));
  if (modes.size > 1) a.push(["warn", "Cette session mélange des relevés saisis depuis un timegrapher et des relevés pris au micro du téléphone : ils ne se comparent pas directement."]);
  if (modes.has("micro_experimental")) a.push(["", "Relevés au micro : mesure expérimentale, sans amplitude ; la marche inclut l'écart inconnu de l'horloge du téléphone."]);
  if (!tgAppareil(s) && !(modes.size === 1 && modes.has("micro_experimental"))) a.push(["", "Appareil de mesure non renseigné."]);
  if (!s.duree_mesure_s && rel.some((r) => !r.duree_s)) a.push(["", "Durée de mesure non renseignée."]);
  if (!s.remontage || s.remontage === "inconnu") a.push(["", "État du remontage inconnu : l'amplitude dépend de l'armage du ressort."]);
  if (s.temperature_c == null) a.push(["", "Température non renseignée."]);
  const neg = rel.filter((r) => (r.amplitude_deg != null && r.amplitude_deg <= 0) || (r.erreur_repere_ms != null && r.erreur_repere_ms < 0));
  if (neg.length) a.push(["bad", `${neg.length} relevé(s) avec une amplitude nulle ou négative, ou une erreur de repère négative : vérifie la saisie.`]);
  const pos = new Set(rel.filter((r) => r.fiabilite !== "illisible").map((r) => r.position));
  if (rel.length && pos.size === 1) a.push(["", "Une seule position mesurée : on ne peut rien dire des écarts entre positions."]);
  return a;
}

/* ---------- Graphiques (SVG, une seule série, sans double axe) ---------- */
function sv(tag, attrs, ...kids) {
  const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
  if (attrs) for (const [k, v] of Object.entries(attrs)) if (v != null) el.setAttribute(k, String(v));
  for (const c of kids.flat(Infinity)) { if (c == null) continue; el.append(c instanceof Node ? c : document.createTextNode(String(c))); }
  return el;
}
function tgGraduations(min, max) {
  const span = max - min || 1;
  const pas0 = span / 4, p = 10 ** Math.floor(Math.log10(pas0));
  const pas = [1, 2, 2.5, 5, 10].map((m) => m * p).find((x) => x >= pas0) || pas0;
  const out = [];
  for (let v = Math.ceil(min / pas) * pas; v <= max + 1e-9; v += pas) out.push(Math.round(v * 1e6) / 1e6);
  return out;
}
/* Nuage de points par position : chaque relevé brut + un trait pour la moyenne. */
function tgGraphPositions(s, cle, unite, titre, inclureZero) {
  const lignes = TG_POSITIONS.list.map(([k, l]) => ({ k, l: TG_POS_COURT[k] || l, rel: tgReleves(s).filter((r) => r.position === k && r[cle] != null) })).filter((x) => x.rel.length);
  if (!lignes.length) return null;
  const vals = lignes.flatMap((x) => x.rel.map((r) => r[cle]));
  let mn = Math.min(...vals), mx = Math.max(...vals);
  if (inclureZero) { mn = Math.min(mn, 0); mx = Math.max(mx, 0); }
  const pad = (mx - mn || Math.abs(mx) || 10) * 0.12; mn -= pad; mx += pad;
  const W = 340, G = 84, D = 12, H = 24 + lignes.length * 32 + 22;
  const x = (v) => G + ((v - mn) / (mx - mn)) * (W - G - D);
  const ticks = tgGraduations(mn, mx);
  const svg = sv("svg", { viewBox: `0 0 ${W} ${H}`, class: "tg-graph", role: "img", "aria-label": titre },
    ticks.map((t) => [sv("line", { x1: x(t), x2: x(t), y1: 16, y2: H - 22, class: t === 0 && inclureZero ? "tg-zero" : "tg-grille" }),
      sv("text", { x: x(t), y: H - 6, "text-anchor": "middle", class: "tg-axe" }, tgNum(t, 1))]),
    lignes.map((ln, i) => {
      const y = 30 + i * 32;
      const moy = tgMoy(ln.rel.filter((r) => r.fiabilite !== "illisible").map((r) => r[cle]));
      return [
        sv("text", { x: 0, y: y + 4, class: "tg-lab" }, ln.l),
        moy != null ? sv("line", { x1: x(moy), x2: x(moy), y1: y - 10, y2: y + 10, class: "tg-moy" }, sv("title", null, `Moyenne ${ln.l} : ${tgSigne(moy)} ${unite} (calcul)`)) : null,
        ln.rel.map((r) => sv("circle", { cx: x(r[cle]), cy: y, r: 5, class: "tg-pt" + (r.fiabilite === "illisible" ? " exclu" : r.fiabilite === "douteuse" ? " doute" : "") },
          sv("title", null, `${ln.l} : ${cle === "marche_s_j" ? tgSigne(r[cle]) : tgNum(r[cle])} ${unite}${r.heure ? " · " + r.heure : ""} · ${TG_FIABILITE.label(r.fiabilite)}`)))
      ];
    }),
    sv("text", { x: W - D, y: 10, "text-anchor": "end", class: "tg-axe" }, unite));
  return h("figure", { class: "tg-fig" }, h("figcaption", { class: "tg-cap", text: titre }), svg);
}
/* Évolution d'une valeur de synthèse sur les sessions d'une montre (ordre chronologique). */
function tgGraphEvolution(sessions, f, unite, titre, inclureZero) {
  const pts = sessions.map((s) => ({ s, v: f(s) })).filter((p) => p.v != null);
  if (pts.length < 2) return null;
  const vals = pts.map((p) => p.v);
  let mn = Math.min(...vals), mx = Math.max(...vals);
  if (inclureZero) { mn = Math.min(mn, 0); mx = Math.max(mx, 0); }
  const pad = (mx - mn || Math.abs(mx) || 10) * 0.15; mn -= pad; mx += pad;
  const W = 340, G = 36, D = 14, H = 170, T = 18, B = 34;
  const x = (i) => G + (pts.length === 1 ? 0 : (i / (pts.length - 1)) * (W - G - D));
  const y = (v) => T + (1 - (v - mn) / (mx - mn)) * (H - T - B);
  const ticks = tgGraduations(mn, mx);
  const svg = sv("svg", { viewBox: `0 0 ${W} ${H}`, class: "tg-graph", role: "img", "aria-label": titre },
    ticks.map((t) => [sv("line", { x1: G, x2: W - D, y1: y(t), y2: y(t), class: t === 0 && inclureZero ? "tg-zero" : "tg-grille" }),
      sv("text", { x: G - 6, y: y(t) + 4, "text-anchor": "end", class: "tg-axe" }, tgNum(t, 1))]),
    sv("polyline", { points: pts.map((p, i) => `${x(i)},${y(p.v)}`).join(" "), class: "tg-ligne" }),
    pts.map((p, i) => [
      sv("circle", { cx: x(i), cy: y(p.v), r: 5, class: "tg-pt" }, sv("title", null, `${p.s.code} · ${fmtDate(p.s.date)} · ${TG_MOMENTS.label(p.s.moment)} : ${unite === "s/j" ? tgSigne(p.v) : tgNum(p.v)} ${unite}`)),
      sv("text", { x: x(i), y: H - 18, "text-anchor": i === 0 ? "start" : i === pts.length - 1 ? "end" : "middle", class: "tg-axe" }, p.s.code),
      sv("text", { x: x(i), y: H - 5, "text-anchor": i === 0 ? "start" : i === pts.length - 1 ? "end" : "middle", class: "tg-axe" }, (TG_MOMENTS.label(p.s.moment) || "").split(" ")[0])
    ]),
    sv("text", { x: 0, y: 10, class: "tg-axe" }, unite));
  return h("figure", { class: "tg-fig" }, h("figcaption", { class: "tg-cap", text: titre }), svg);
}

/* ---------- Listes ---------- */
function tgRow(s, avecMontre = true) {
  const syn = tgSynthese(s);
  const bits = [fmtDate(s.date) + (s.heure ? " " + s.heure : ""), `${tgReleves(s).length} relevé(s)`, syn.pos.length ? `${syn.pos.length} position(s)` : null];
  return rowBtn({
    onclick: () => push({ t: "tgs", id: s.id }),
    lead: h("span", { class: "thumb-ph" }, icon("wave")),
    title: avecMontre ? tgTitre(s) : s.code,
    sub: bits.filter(Boolean).join(" · "),
    end: [pill((TG_MOMENTS.label(s.moment) || "").split(" ")[0], TG_MOMENT_CLASS[s.moment]),
      syn.moyMarche != null ? h("span", { class: "num small", text: tgSigne(syn.moyMarche) + " s/j" }) : null]
  });
}
function tgSection(opts) {
  const { montre_id, restauration_id } = opts;
  const liste = restauration_id ? tgDeResto(restauration_id) : tgDeMontre(montre_id);
  return h("section", null,
    secHead("Timegrapher", addBtn("Mesure", () => formSession({ montre_id, restauration_id }))),
    listOrEmpty(liste.map((s) => tgRow(s, false)), restauration_id ? "Aucune mesure pour cette restauration. Mesure avant de démonter, puis après remontage." : "Aucune mesure pour cette montre."),
    liste.length >= 2 || (montre_id && tgDeMontre(montre_id).length >= 2)
      ? h("div", { class: "btns", style: "margin-top:8px" }, h("button", { class: "btn small", type: "button", onclick: () => push({ t: "tg", montre: montre_id || (byId("restaurations", restauration_id) || {}).montre_id }) }, "Évolution et comparaison"))
      : null);
}
function viewTimegrapher(montreFiltre) {
  const m = montreFiltre ? byId("montres", montreFiltre) : null;
  const all = (m ? tgDeMontre(m.id) : tgSessions().sort(tgTri));
  const chrono = all.slice().reverse();
  const montresAvec = [...new Set(tgSessions().map((s) => s.montre_id))].map((id) => byId("montres", id)).filter(Boolean);
  const sel = h("select", { class: "search", "aria-label": "Filtrer par montre" },
    h("option", { value: "" }, "Toutes les montres"), montresAvec.map((x) => h("option", { value: x.id }, `${x.code} · ${montreLabel(x)}`)));
  sel.value = m ? m.id : "";
  sel.addEventListener("change", () => { S.stack[S.stack.length - 1] = { t: "tg", montre: sel.value || null }; render(false); });
  return ["Timegrapher", [
    h("section", null,
      h("p", { class: "eyebrow", text: "Sessions, relevés, comparaisons" }),
      h("h1", { text: m ? montreLabel(m) : "Timegrapher" }),
      h("p", { text: "Recopie les relevés de ton timegrapher, position par position. Les valeurs saisies ne sont jamais modifiées ni lissées ; moyennes et écarts sont recalculés à l'affichage." }),
      h("div", { class: "btns" },
        h("button", { class: "btn primary", type: "button", onclick: () => formSession({ montre_id: m ? m.id : null }) }, icon("plus"), "Nouvelle session"),
        all.length >= 2 ? h("button", { class: "btn", type: "button", onclick: () => push({ t: "tgc", montre: m ? m.id : null }) }, "Comparer deux sessions") : null)),
    montresAvec.length > 1 || m ? h("section", null, sel) : null,
    m && chrono.length >= 2 ? h("section", null, secHead("Évolution"),
      h("div", { class: "card tg-figs" },
        tgGraphEvolution(chrono, (s) => tgSynthese(s).moyMarche, "s/j", "Marche, moyenne des positions mesurées", true),
        tgGraphEvolution(chrono, (s) => tgSynthese(s).ecartMarche, "s/j", "Écart de marche entre positions (plus grande − plus petite)", true),
        tgGraphEvolution(chrono, (s) => tgSynthese(s).ampPlat, "°", "Amplitude, moyenne à plat (CH, CB)", false),
        h("p", { class: "note", text: "Calculs faits à partir des relevés bruts. Deux sessions ne se comparent que si les positions mesurées et les réglages sont les mêmes : utilise « Comparer deux sessions » pour le vérifier." }))) : null,
    h("section", null, secHead(m ? "Sessions de cette montre" : "Toutes les sessions"),
      listOrEmpty(all.map((s) => tgRow(s, !m)), "Aucune session de mesure. Une session regroupe les relevés d'une montre à un moment donné, dans des conditions données.")),
    h("p", { class: "note", text: "Deux façons de mesurer : recopier les chiffres d'un timegrapher, ou faire écouter la montre au micro du téléphone (expérimental, marche et erreur de repère seulement, depuis une session). Aucune connexion à un timegrapher n'est simulée : un import direct ne sera ajouté qu'après vérification du protocole d'un appareil précis." })
  ]];
}

/* ---------- Session ---------- */
function tgCartes(s) {
  const syn = tgSynthese(s);
  return h("div", { class: "kpis" },
    kpi("Marche moyenne", syn.moyMarche != null ? tgSigne(syn.moyMarche) + " s/j" : "—", false, `Calcul · ${syn.pos.length} position(s)`),
    kpi("Écart entre positions", syn.ecartMarche != null ? tgNum(syn.ecartMarche) + " s/j" : "—", false, "Calcul · plus grande − plus petite"),
    kpi("Amplitude à plat", syn.ampPlat != null ? tgNum(syn.ampPlat, 0) + "°" : "—", false, s.angle_levee_deg != null ? `Levée ${tgNum(s.angle_levee_deg)}°` : "Levée inconnue"),
    kpi("Amplitude verticale", syn.ampVert != null ? tgNum(syn.ampVert, 0) + "°" : "—", false, syn.ampPlat != null && syn.ampVert != null ? `Chute ${tgNum(syn.ampPlat - syn.ampVert, 0)}° (calcul)` : "Moyenne couronne"),
    kpi("Erreur de repère max.", syn.erMax != null ? tgNum(syn.erMax) + " ms" : "—", false, "Moyenne par position, la plus haute"),
    kpi("Fréquence", s.frequence_reglee_aph ? s.frequence_reglee_aph.toLocaleString("fr-FR") + " A/h" : "—", false, s.frequence_reglee_aph ? tgHz(s.frequence_reglee_aph) + " · " + TG_FREQ_MODES.label(s.frequence_mode || "inconnu") : "Non renseignée"));
}
function viewSession(id) {
  const s = byId("mesures", id);
  if (!s) return ["Session", [h("p", { class: "empty", text: S.status === "loading" ? "Chargement…" : "Cette session n'existe plus." })]];
  const m = byId("montres", s.montre_id), r = s.restauration_id ? byId("restaurations", s.restauration_id) : null;
  const alertes = tgAlertes(s);
  const pp = tgParPosition(s);
  const rel = (s.releves || []).slice().sort((a, b) => TG_POSITIONS.list.findIndex((p) => p[0] === a.position) - TG_POSITIONS.list.findIndex((p) => p[0] === b.position) || (a.saisi_le || "").localeCompare(b.saisi_le || ""));
  const prec = tgPrecisionReferentiel(s);
  const autres = s.montre_id ? tgDeMontre(s.montre_id).filter((x) => x.id !== s.id) : [];
  const cond = [
    ["Date", fmtDate(s.date) + (s.heure ? " à " + s.heure : "")],
    ["Appareil", tgAppareil(s)],
    ["Angle de levée", s.angle_levee_deg != null ? `${tgNum(s.angle_levee_deg)}° · ${TG_LEVEE_ORIGINES.label(s.angle_levee_origine || "inconnue")}${s.angle_levee_source ? " · " + s.angle_levee_source : ""}` : null],
    ["Fréquence", s.frequence_reglee_aph ? `${s.frequence_reglee_aph.toLocaleString("fr-FR")} A/h (${tgHz(s.frequence_reglee_aph)}) · ${TG_FREQ_MODES.label(s.frequence_mode || "inconnu")}` : null],
    ["Durée de mesure", s.duree_mesure_s ? s.duree_mesure_s + " s par relevé" : null],
    ["Remontage", s.remontage ? TG_REMONTAGE.label(s.remontage) + (s.remontage_note ? " · " + s.remontage_note : "") : null],
    ["Température", s.temperature_c != null ? tgNum(s.temperature_c) + " °C" : null],
    ["Autres conditions", s.conditions_note],
    ["Notes", s.notes],
    ["Mode de mesure", tgModeSession(s)]
  ];
  return [s.code, [
    h("section", null,
      h("p", { class: "eyebrow mono", text: s.code + (s.archive_le ? " · archivée" : "") }),
      h("h1", { text: montreLabel(m) }),
      h("div", { class: "chips" }, pill(TG_MOMENTS.label(s.moment), TG_MOMENT_CLASS[s.moment]), pill(fmtDate(s.date)), r ? pill(r.code) : null),
      h("div", { class: "btns" },
        h("button", { class: "btn small primary", type: "button", onclick: () => formReleve(s) }, icon("plus"), "Relevé"),
        h("button", { class: "btn small", type: "button", onclick: () => formMicro(s) }, icon("wave"), "Micro (expérimental)"),
        h("button", { class: "btn small", type: "button", onclick: () => formSession({}, s) }, "Conditions"),
        m ? h("button", { class: "btn small", type: "button", onclick: () => push({ t: "montre", id: m.id }) }, "Montre") : null,
        r ? h("button", { class: "btn small", type: "button", onclick: () => push({ t: "resto", id: r.id }) }, "Restauration") : null,
        autres.length ? h("button", { class: "btn small", type: "button", onclick: () => push({ t: "tgc", montre: s.montre_id, a: tgAutreRef(s), b: s.id }) }, "Comparer") : null)),
    alertes.length ? h("section", null, secHead("Paramètres à vérifier"),
      h("div", { class: "tg-alertes" }, alertes.map(([cls, t]) => h("div", { class: "banner " + (cls || ""), text: t })))) : null,
    h("section", null, secHead("Synthèse (calculs)"), tgCartes(s),
      Object.values(pp).some((p) => p.exclus) ? h("p", { class: "note", text: "Les relevés marqués « tracé illisible » sont affichés mais exclus des moyennes." }) : null,
      prec ? h("p", { class: "note", text: `Précision annoncée pour le ${prec.cal} : ${prec.v} s/j selon « ${prec.source} ». C'est une donnée de la source, pas une tolérance de réglage ; aucune conclusion n'est tirée automatiquement.` }) : null),
    tgReleves(s).length ? h("section", null, secHead("Graphiques"),
      h("div", { class: "card tg-figs" },
        tgGraphPositions(s, "marche_s_j", "s/j", "Marche par position (points : relevés bruts ; trait : moyenne)", true),
        tgGraphPositions(s, "amplitude_deg", "°", "Amplitude par position", false),
        tgGraphPositions(s, "erreur_repere_ms", "ms", "Erreur de repère par position", true))) : null,
    h("section", null, secHead("Relevés bruts", addBtn("Relevé", () => formReleve(s))),
      listOrEmpty(rel.map((x) => rowBtn({
        struck: !!x.annulee_le,
        onclick: () => x.annulee_le ? toast("Relevé annulé : " + (x.motif_annulation || "")) : tgReleveSheet(s, x),
        title: TG_POSITIONS.label(x.position) + (x.position === "autre" && x.position_note ? " · " + x.position_note : ""),
        sub: [x.marche_s_j != null ? tgSigne(x.marche_s_j) + " s/j" : null, x.amplitude_deg != null ? tgNum(x.amplitude_deg, 0) + "°" : null, x.erreur_repere_ms != null ? tgNum(x.erreur_repere_ms) + " ms" : null,
          x.frequence_mesuree_aph ? x.frequence_mesuree_aph.toLocaleString("fr-FR") + " A/h" : null, (x.duree_s || s.duree_mesure_s) ? (x.duree_s || s.duree_mesure_s) + " s" : null, x.heure, x.saisie === "micro_experimental" ? "micro" : null, x.note, x.annulee_le ? "Annulé : " + x.motif_annulation : null].filter(Boolean).join(" · "),
        end: [pill(TG_FIAB_COURT[x.fiabilite] || "—", TG_FIAB_CLASS[x.fiabilite])]
      })), "Aucun relevé. Ajoute une ligne par position mesurée ; plusieurs relevés par position sont possibles.")),
    h("section", null, secHead("Conditions et réglages", h("button", { class: "btn small", type: "button", onclick: () => formSession({}, s) }, "Modifier")),
      h("div", { class: "card" }, h("dl", { class: "dl" }, cond.map(([k, v]) => [h("dt", { text: k }), h("dd", { class: "textblock" + (v ? "" : " muted"), text: v || "Non renseigné" })]))),
      (s.historique || []).length ? h("details", { class: "tg-hist" }, h("summary", { text: `Modifications des conditions (${s.historique.length})` }),
        h("ul", null, s.historique.slice().reverse().map((x) => h("li", { text: `${fmtDate(x.le)} : ` + Object.entries(x.champs).map(([k, [a, b]]) => `${tgChampNom(k)} ${tgFmtBrut(a)} → ${tgFmtBrut(b)}`).join(" ; ") })))) : null),
    h("section", null,
      h("p", { class: "note", text: "Une mesure sur timegrapher décrit la montre sur le moment, dans ces positions et ces conditions. Elle ne donne pas la précision au porté, et ne suffit pas à juger une montre bonne ou mauvaise : tout ce qui précède est une aide au diagnostic." }),
      h("p", { class: "note", text: `Créée le ${fmtDate(s.cree_le)} · modifiée le ${fmtDate(s.modifie_le)}` }),
      h("div", { class: "btns" }, s.archive_le
        ? h("button", { class: "btn small", type: "button", onclick: async () => { try { await patch("mesures", s.id, { archive_le: null }); toast("Session désarchivée"); } catch (e) { toast(e.message); } } }, "Désarchiver")
        : h("button", { class: "btn small danger", type: "button", onclick: () => openForm({
            title: "Archiver la session", submit: "Archiver", danger: true,
            fields: [{ type: "info", text: "La session sort des listes et des comparaisons. Ses relevés sont conservés dans le stockage et dans les sauvegardes." }],
            onSubmit: async () => { await patch("mesures", s.id, { archive_le: nowISO() }); back(); return "Session archivée"; }
          }) }, "Archiver")))
  ]];
}
const TG_CHAMPS_NOMS = { date: "Date", heure: "Heure", moment: "Moment", restauration_id: "Restauration", appareil: "Appareil", angle_levee_deg: "Angle de levée", angle_levee_origine: "Origine de l'angle", angle_levee_source: "Source de l'angle", frequence_reglee_aph: "Fréquence", frequence_mode: "Mode de fréquence", duree_mesure_s: "Durée", remontage: "Remontage", remontage_note: "Note de remontage", temperature_c: "Température", conditions_note: "Autres conditions", notes: "Notes" };
const tgChampNom = (k) => TG_CHAMPS_NOMS[k] || k;
const tgFmtBrut = (v) => (v == null || v === "" ? "vide" : typeof v === "object" ? Object.values(v).filter(Boolean).join(" ") || "vide" : String(v));
function tgAutreRef(s) {
  const autres = tgDeMontre(s.montre_id).filter((x) => x.id !== s.id);
  const avant = autres.find((x) => x.moment === "avant");
  return (s.moment === "apres" && avant ? avant : autres[0] || {}).id || null;
}
function tgModeReleve(x) { return x.saisie === "micro_experimental" ? "Micro du téléphone (expérimental)" : "Manuelle, recopiée depuis l'appareil"; }
function tgModeSession(s) {
  const m = new Set(tgReleves(s).map((x) => x.saisie || "manuelle"));
  return !m.size ? "—" : m.size > 1 ? "Mixte (saisie et micro)" : m.has("micro_experimental") ? "Micro du téléphone" : "Saisie manuelle";
}
/* Retrace le graphique d'un relevé au micro à partir des instants bruts conservés. */
function tgTraceDepuisBrut(x) {
  const t = x.micro.instants_s || [], k = x.micro.indices || [];
  if (t.length < 3 || t.length !== k.length) return [];
  const pts = t.map((v, i) => ({ k: k[i], t: v }));
  const f = micAjuster(pts); if (!f) return [];
  return pts.map((p, i) => ({ t: p.t, r: f.res[i] * 1000 + (p.k % 2 ? f.c * 1000 : 0), p: p.k % 2 }));
}
function tgReleveSheet(s, x) {
  openSheet("Relevé · " + TG_POSITIONS.label(x.position),
    h("div", { class: "card" }, h("dl", { class: "dl" },
      [["Marche", x.marche_s_j != null ? tgSigne(x.marche_s_j) + " s/j" : null], ["Amplitude", x.amplitude_deg != null ? tgNum(x.amplitude_deg) + "°" : null],
       ["Erreur de repère", x.erreur_repere_ms != null ? tgNum(x.erreur_repere_ms) + " ms" : null], ["Fréquence affichée", x.frequence_mesuree_aph ? x.frequence_mesuree_aph.toLocaleString("fr-FR") + " A/h" : null],
       ["Durée", (x.duree_s || s.duree_mesure_s) ? (x.duree_s || s.duree_mesure_s) + " s" + (x.duree_s ? "" : " (durée de la session)") : null], ["Heure", x.heure], ["Lecture", TG_FIABILITE.label(x.fiabilite)], ["Note", x.note],
       ["Saisi le", new Date(x.saisi_le).toLocaleString("fr-FR")], ["Saisie", tgModeReleve(x)],
       ...(x.micro ? [["Incertitude", `± ${tgNum(x.micro.incertitude_s_j, 2)} s/j (statistique, hors erreur d'horloge du téléphone)`], ["Battements", `${x.micro.n_retenus} retenus sur ${x.micro.n_attendus} · dispersion ${tgNum(x.micro.ecart_type_ms, 3)} ms · signal/bruit ${tgNum(x.micro.snr, 1)}`],
         ["Analyse", `${x.micro.version} · échantillonnage ${x.micro.fe} Hz · fréquence ${x.micro.frequence_detectee ? "reconnue" : "choisie"} · ${(x.micro.instants_s || []).length} instants bruts conservés`]] : [])]
        .map(([k, v]) => [h("dt", { text: k }), h("dd", { class: v ? "" : "muted", text: v || "—" })]))),
    x.micro ? micGraphTrace({ trace: tgTraceDepuisBrut(x) }) : null,
    h("p", { class: "note", text: "Un relevé n'est jamais modifié. En cas d'erreur de saisie, annule-le (il reste visible, barré) puis saisis la bonne valeur." }),
    h("div", { class: "btns" }, h("button", { class: "btn danger", type: "button", onclick: () => { closeSheet(); setTimeout(() => askCancel("Annuler le relevé", "Le relevé sort des moyennes et des graphiques.", async (motif) => {
      const cur = clone((byId("mesures", s.id) || s).releves || []);
      const i = cur.findIndex((y) => y.id === x.id); if (i < 0) throw new Error("Relevé introuvable.");
      cur[i] = { ...cur[i], annulee_le: nowISO(), motif_annulation: motif };
      await patch("mesures", s.id, { releves: cur });
    }), 60); } }, "Annuler ce relevé")));
}

/* ---------- Formulaires ---------- */
function tgDernieresConditions() {
  const d = tgSessions().sort(tgTri)[0];
  return d ? { appareil: d.appareil, duree_mesure_s: d.duree_mesure_s } : {};
}
function formSession(pre, s) {
  const ms = montresActives();
  if (!s && !ms.length) {
    openForm({ title: "Nouvelle session", fields: [{ type: "info", text: "Une session de mesure se rattache à une montre. Crée d'abord sa fiche." }], submit: "Créer la fiche de la montre", onSubmit: async () => { setTimeout(() => formMontre(), 50); return "Crée d'abord la montre"; } });
    return;
  }
  const base = s || { ...tgDernieresConditions(), montre_id: pre.montre_id || null, restauration_id: pre.restauration_id || null, date: today(), moment: pre.restauration_id ? "avant" : "controle", remontage: "plein", frequence_mode: "auto", angle_levee_origine: "notice" };
  if (!s && pre.restauration_id && !base.montre_id) base.montre_id = (byId("restaurations", pre.restauration_id) || {}).montre_id;
  const prev = !s && base.montre_id ? tgDeMontre(base.montre_id)[0] : null;
  if (prev && !s) { base.angle_levee_deg = prev.angle_levee_deg; base.angle_levee_origine = prev.angle_levee_origine; base.angle_levee_source = prev.angle_levee_source; base.frequence_reglee_aph = prev.frequence_reglee_aph; }
  const fr = base.montre_id ? tgFreqReferentiel({ montre_id: base.montre_id }) : null;
  const restos = restosActives().filter((r) => !base.montre_id || r.montre_id === base.montre_id);
  const a = base.appareil || {};
  openForm({
    title: s ? "Conditions de la session" : "Nouvelle session de mesure",
    intro: s ? h("p", { class: "note", text: "Les relevés ne changent pas. Chaque modification des conditions est gardée dans l'historique de la session." }) : null,
    fields: [
      s ? { type: "info", text: `Montre : ${montreLabel(byId("montres", s.montre_id))}` }
        : { name: "montre_id", label: "Montre", type: "select", required: true, options: opts(ms.map((m) => [m.id, `${m.code} · ${montreLabel(m)}`]), "Choisir…"), value: base.montre_id || "" },
      { name: "restauration_id", label: "Restauration", type: "select", options: opts(restos.map((r) => [r.id, `${r.code} · ${montreLabel(byId("montres", r.montre_id))}`]), "Aucune"), value: base.restauration_id || "" },
      { name: "moment", label: "Moment", type: "select", options: TG_MOMENTS.list, value: base.moment },
      { name: "date", label: "Date", type: "date", required: true, value: base.date, half: true },
      { name: "heure", label: "Heure", type: "text", placeholder: "21:30", value: base.heure || "", half: true },
      { name: "app_marque", label: "Appareil : marque", type: "text", value: a.marque || "", half: true },
      { name: "app_modele", label: "Modèle", type: "text", value: a.modele || "", half: true },
      { name: "app_reference", label: "Référence ou version (facultatif)", type: "text", value: a.reference || "" },
      { name: "angle_levee_deg", label: "Angle de levée réglé sur l'appareil", type: "decimal", unit: "°", value: base.angle_levee_deg != null ? String(base.angle_levee_deg).replace(".", ",") : "", hint: "Indispensable pour lire l'amplitude. Recopie la valeur réglée sur l'appareil, pas une valeur supposée." },
      { name: "angle_levee_origine", label: "D'où vient cette valeur ?", type: "select", options: TG_LEVEE_ORIGINES.list, value: base.angle_levee_origine || "inconnue" },
      { name: "angle_levee_source", label: "Source de l'angle (document, page)", type: "text", value: base.angle_levee_source || "", placeholder: "Notice technique ETA 2824-2, p. 3" },
      { name: "frequence_reglee_aph", label: "Fréquence", type: "int", unit: "A/h", value: base.frequence_reglee_aph != null ? String(base.frequence_reglee_aph) : "", placeholder: fr ? String(fr.v) : "28800",
        hint: fr ? `Référentiel : ${fr.v.toLocaleString("fr-FR")} A/h pour le ${fr.cal} (${fr.source}). Saisis ce que l'appareil affiche ou ce que tu as réglé.` : "Alternances par heure (A/h = vph). 28 800 A/h = 4 Hz." },
      { name: "frequence_mode", label: "Fréquence détectée ou réglée ?", type: "select", options: TG_FREQ_MODES.list, value: base.frequence_mode || "inconnu" },
      { name: "duree_mesure_s", label: "Durée de chaque relevé", type: "int", unit: "s", value: base.duree_mesure_s != null ? String(base.duree_mesure_s) : "", hint: "Réglage de l'appareil. Modifiable relevé par relevé." },
      { name: "remontage", label: "Remontage au début", type: "select", options: TG_REMONTAGE.list, value: base.remontage || "inconnu", half: true },
      { name: "temperature_c", label: "Température", type: "decimal", unit: "°C", value: base.temperature_c != null ? String(base.temperature_c).replace(".", ",") : "", half: true },
      { name: "remontage_note", label: "Précision sur le remontage", type: "text", value: base.remontage_note || "", placeholder: "30 tours de couronne, 2 h après remontage…" },
      { name: "conditions_note", label: "Autres conditions", type: "text", value: base.conditions_note || "", placeholder: "Mouvement hors boîte, sans cadran, micro externe…" },
      { name: "notes", label: "Notes", type: "textarea", value: base.notes || "" }
    ],
    submit: s ? "Enregistrer" : "Créer la session",
    onSubmit: async (v) => {
      if (v.heure && !/^([01]?\d|2[0-3])[:h][0-5]\d$/.test(v.heure)) throw new Error("« Heure » : format attendu 21:30.");
      if (v.angle_levee_deg != null && (v.angle_levee_deg <= 0 || v.angle_levee_deg >= 90)) throw new Error("« Angle de levée » : valeur en degrés attendue, entre 0 et 90.");
      if (v.frequence_reglee_aph != null && v.frequence_reglee_aph < 1000) throw new Error("« Fréquence » : saisis des alternances par heure (ex. 28800), pas des hertz.");
      const doc = {
        restauration_id: v.restauration_id || null, moment: v.moment, date: v.date, heure: v.heure ? v.heure.replace("h", ":") : null,
        appareil: { marque: v.app_marque || null, modele: v.app_modele || null, reference: v.app_reference || null },
        angle_levee_deg: v.angle_levee_deg, angle_levee_origine: v.angle_levee_deg == null ? null : v.angle_levee_origine, angle_levee_source: v.angle_levee_source || null,
        frequence_reglee_aph: v.frequence_reglee_aph, frequence_mode: v.frequence_mode, duree_mesure_s: v.duree_mesure_s,
        remontage: v.remontage, remontage_note: v.remontage_note || null, temperature_c: v.temperature_c,
        conditions_note: v.conditions_note || null, notes: v.notes || null
      };
      if (s) {
        const champs = {};
        for (const [k, val] of Object.entries(doc)) if (JSON.stringify(s[k] ?? null) !== JSON.stringify(val ?? null)) champs[k] = [s[k] ?? null, val ?? null];
        if (!Object.keys(champs).length) return "Rien n'a changé";
        await patch("mesures", s.id, { ...doc, historique: [...(s.historique || []), { le: nowISO(), champs }] });
        return "Conditions enregistrées";
      }
      const id = uid(), code = nextCode("T-", S.data.mesures, 4);
      await put("mesures", id, { ...doc, code, montre_id: v.montre_id, saisie: "manuelle", releves: [], historique: [], cree_le: nowISO(), modifie_le: nowISO() });
      push({ t: "tgs", id });
      setTimeout(() => formReleve(byId("mesures", id) || { id, releves: [] }), 350);
      return `Session ${code} créée`;
    }
  });
}
function tgPositionSuivante(s) {
  const faites = new Set(tgReleves(s).map((r) => r.position));
  const ordre = ["ch", "cb", "c_bas", "c_gauche", "c_haut", "c_droite"];
  return ordre.find((k) => !faites.has(k)) || "autre";
}
function formReleve(s0, posDefaut) {
  const s = byId("mesures", s0.id) || s0;
  const pos = posDefaut || tgPositionSuivante(s);
  openForm({
    title: "Relevé · " + (s.code || "session"),
    intro: h("p", { class: "note", text: "Recopie les chiffres affichés par l'appareil, tels quels. Signe « − » pour une montre qui retarde. Laisse vide ce que l'appareil n'affiche pas." }),
    fields: [
      { name: "position", label: "Position", type: "select", options: TG_POSITIONS.list, value: pos },
      { name: "position_note", label: "Si autre position : laquelle ?", type: "text", value: "" },
      { name: "marche_s_j", label: "Marche", type: "text", unit: "s/j", inputmode: "text", placeholder: "+4 ou −3", half: true },
      { name: "amplitude_deg", label: "Amplitude", type: "decimal", unit: "°", half: true },
      { name: "erreur_repere_ms", label: "Erreur de repère", type: "decimal", unit: "ms", half: true },
      { name: "frequence_mesuree_aph", label: "Fréquence affichée", type: "int", unit: "A/h", half: true },
      { name: "duree_s", label: "Durée de ce relevé", type: "int", unit: "s", placeholder: s.duree_mesure_s ? String(s.duree_mesure_s) : "", hint: s.duree_mesure_s ? `Vide = durée de la session (${s.duree_mesure_s} s).` : null, half: true },
      { name: "heure", label: "Heure", type: "text", placeholder: "21:34", half: true },
      { name: "fiabilite", label: "Lecture", type: "select", options: TG_FIABILITE.list, value: "nette" },
      { name: "note", label: "Note", type: "text", placeholder: "Tracé dédoublé, bruit ambiant…" },
      { name: "suivant", label: "Enchaîner sur la position suivante", type: "check", value: true }
    ],
    submit: "Enregistrer le relevé",
    onSubmit: async (v) => {
      const m = String(v.marche_s_j || "").replace(/[−–]/g, "-").replace(/^\+/, "").replace(/\s|s\/j/gi, "");
      v.marche_s_j = parseDecimal(m);
      if (Number.isNaN(v.marche_s_j)) throw new Error("« Marche » : nombre attendu, avec un signe si besoin. Exemples : +4, −3, 2,5");
      if (v.marche_s_j == null && v.amplitude_deg == null && v.erreur_repere_ms == null) throw new Error("Saisis au moins la marche, l'amplitude ou l'erreur de repère.");
      if (v.heure && !/^([01]?\d|2[0-3])[:h][0-5]\d$/.test(v.heure)) throw new Error("« Heure » : format attendu 21:34.");
      if (v.position === "autre" && !v.position_note) throw new Error("Précise la position (ex. couronne à 45°).");
      const cur = clone((byId("mesures", s.id) || s).releves || []);
      cur.push({ id: uid(), position: v.position, position_note: v.position === "autre" ? v.position_note : null,
        marche_s_j: v.marche_s_j, amplitude_deg: v.amplitude_deg, erreur_repere_ms: v.erreur_repere_ms, frequence_mesuree_aph: v.frequence_mesuree_aph,
        duree_s: v.duree_s, heure: v.heure ? v.heure.replace("h", ":") : null, fiabilite: v.fiabilite, note: v.note || null, saisie: "manuelle", saisi_le: nowISO() });
      await patch("mesures", s.id, { releves: cur });
      if (v.suivant) setTimeout(() => formReleve(byId("mesures", s.id)), 350);
      return TG_POSITIONS.label(v.position) + " enregistrée";
    }
  });
}

/* ---------- Comparaison ---------- */
function tgConditionsComparees(a, b) {
  const lignes = [
    ["Moment", TG_MOMENTS.label(a.moment), TG_MOMENTS.label(b.moment), false],
    ["Date", fmtDate(a.date), fmtDate(b.date), false],
    ["Angle de levée", a.angle_levee_deg != null ? tgNum(a.angle_levee_deg) + "°" : "—", b.angle_levee_deg != null ? tgNum(b.angle_levee_deg) + "°" : "—", true],
    ["Fréquence", a.frequence_reglee_aph ? a.frequence_reglee_aph.toLocaleString("fr-FR") + " A/h" : "—", b.frequence_reglee_aph ? b.frequence_reglee_aph.toLocaleString("fr-FR") + " A/h" : "—", true],
    ["Mode de mesure", tgModeSession(a), tgModeSession(b), true],
    ["Appareil", tgAppareil(a) || "—", tgAppareil(b) || "—", true],
    ["Durée de mesure", a.duree_mesure_s ? a.duree_mesure_s + " s" : "—", b.duree_mesure_s ? b.duree_mesure_s + " s" : "—", true],
    ["Remontage", TG_REMONTAGE.label(a.remontage || "inconnu"), TG_REMONTAGE.label(b.remontage || "inconnu"), true],
    ["Température", a.temperature_c != null ? tgNum(a.temperature_c) + " °C" : "—", b.temperature_c != null ? tgNum(b.temperature_c) + " °C" : "—", true],
    ["Positions mesurées", tgSynthese(a).pos.map((k) => TG_POS_COURT[k]).join(", ") || "—", tgSynthese(b).pos.map((k) => TG_POS_COURT[k]).join(", ") || "—", true],
    ["Autres conditions", a.conditions_note || "—", b.conditions_note || "—", true]
  ];
  return lignes.map(([k, va, vb, compte]) => ({ k, va, vb, diff: compte && va !== vb, inconnu: compte && (va === "—" || vb === "—" || /Inconnu/.test(va + vb)) }));
}
function viewComparer(montreId, aId, bId) {
  const pool = (montreId ? tgDeMontre(montreId) : tgSessions().sort(tgTri));
  if (pool.length < 2) return ["Comparer", [h("p", { class: "empty", text: "Il faut au moins deux sessions pour comparer." })]];
  let b = byId("mesures", bId) || pool[0];
  let a = byId("mesures", aId) || pool.find((x) => x.id !== b.id && x.montre_id === b.montre_id && x.moment === "avant") || pool.find((x) => x.id !== b.id && x.montre_id === b.montre_id) || pool.find((x) => x.id !== b.id);
  const choix = (cur, cle) => {
    const sel = h("select", { class: "search", "aria-label": cle === "a" ? "Première session" : "Seconde session" }, pool.map((x) => h("option", { value: x.id }, `${x.code} · ${fmtDate(x.date)} · ${(TG_MOMENTS.label(x.moment) || "").split(" ")[0]}${montreId ? "" : " · " + montreLabel(byId("montres", x.montre_id))}`)));
    sel.value = cur.id;
    sel.addEventListener("change", () => { const v = S.stack[S.stack.length - 1]; S.stack[S.stack.length - 1] = { ...v, [cle]: sel.value, a: cle === "a" ? sel.value : a.id, b: cle === "b" ? sel.value : b.id }; render(false); });
    return sel;
  };
  const conds = tgConditionsComparees(a, b);
  const memeMontre = a.montre_id === b.montre_id;
  const leveeDiff = a.angle_levee_deg == null || b.angle_levee_deg == null || a.angle_levee_deg !== b.angle_levee_deg;
  const diffs = conds.filter((c) => c.diff);
  const sa = tgSynthese(a), sb = tgSynthese(b);
  const posCommunes = sa.pos.filter((k) => sb.pos.includes(k));
  const tableau = (cle, unite, titre, d, signe, bloque) => {
    const lignes = TG_POSITIONS.list.filter(([k]) => sa.pp[k] || sb.pp[k]).map(([k, l]) => {
      const va = sa.pp[k] ? sa.pp[k].moy[cle] : null, vb = sb.pp[k] ? sb.pp[k].moy[cle] : null;
      const f = (v) => (v == null ? "—" : (signe ? tgSigne(v, d) : tgNum(v, d)));
      return h("tr", null, h("th", { scope: "row", text: l }), h("td", { class: "num", text: f(va) }), h("td", { class: "num", text: f(vb) }),
        h("td", { class: "num" + (bloque ? " vide" : ""), text: va != null && vb != null ? (bloque ? "non comparable" : tgSigne(vb - va, d)) : "—" }));
    });
    if (!lignes.length) return null;
    return h("div", null, h("h3", { class: "cal-h", text: `${titre} (${unite})` }),
      h("div", { class: "tbl-scroll" }, h("table", { class: "cal-tbl tg-cmp" },
        h("thead", null, h("tr", null, h("th", { text: "Position" }), h("th", { text: a.code }), h("th", { text: b.code }), h("th", { text: "Écart" }))),
        h("tbody", null, lignes))));
  };
  return ["Comparer", [
    h("section", null, h("h1", { text: "Comparer deux sessions" }),
      h("div", { class: "cmp-choix" }, choix(a, "a"), choix(b, "b")),
      h("p", { class: "note", text: "Écart = seconde − première, calculé sur les moyennes par position. Les relevés bruts restent dans chaque session." })),
    h("section", null, secHead("Conditions"),
      !memeMontre ? h("div", { class: "banner bad", text: "Ces deux sessions concernent deux montres différentes." }) : null,
      diffs.length || conds.some((c) => c.inconnu)
        ? h("div", { class: "banner warn" }, h("strong", { text: "Conditions pas entièrement comparables. " }),
            diffs.length ? `Différences : ${diffs.map((c) => c.k.toLowerCase()).join(", ")}. ` : "",
            conds.some((c) => c.inconnu) ? `Inconnues : ${conds.filter((c) => c.inconnu).map((c) => c.k.toLowerCase()).join(", ")}. ` : "",
            "Les écarts ci-dessous peuvent venir de ces différences autant que de l'intervention.")
        : h("div", { class: "banner", text: "Conditions renseignées et identiques sur les deux sessions." }),
      h("div", { class: "tbl-scroll", style: "margin-top:10px" }, h("table", { class: "cal-tbl cmp" },
        h("thead", null, h("tr", null, h("th", { text: "" }), h("th", { text: a.code }), h("th", { text: b.code }))),
        h("tbody", null, conds.map((c) => h("tr", { class: c.diff ? "diff" : null }, h("th", { scope: "row", text: c.k }), h("td", { text: c.va }), h("td", { text: c.vb }))))))),
    h("section", null, secHead("Mesures par position"),
      posCommunes.length ? null : h("div", { class: "banner warn", text: "Aucune position mesurée dans les deux sessions : pas d'écart calculable." }),
      h("div", { class: "tg-figs" },
        tableau("marche_s_j", "s/j", "Marche", 1, true, false),
        tableau("amplitude_deg", "°", "Amplitude", 0, false, leveeDiff),
        leveeDiff ? h("p", { class: "note", text: "Amplitudes non comparées : l'angle de levée est différent ou inconnu sur au moins une session. Les valeurs brutes sont affichées telles que saisies." }) : null,
        tableau("erreur_repere_ms", "ms", "Erreur de repère", 1, false, false))),
    h("section", null, secHead("Synthèse (calculs)"),
      h("div", { class: "tbl-scroll" }, h("table", { class: "cal-tbl tg-cmp" },
        h("thead", null, h("tr", null, h("th", { text: "" }), h("th", { text: a.code }), h("th", { text: b.code }))),
        h("tbody", null,
          h("tr", null, h("th", { scope: "row", text: "Marche moyenne (s/j)" }), h("td", { class: "num", text: tgSigne(sa.moyMarche) }), h("td", { class: "num", text: tgSigne(sb.moyMarche) })),
          h("tr", null, h("th", { scope: "row", text: "Écart entre positions (s/j)" }), h("td", { class: "num", text: tgNum(sa.ecartMarche) }), h("td", { class: "num", text: tgNum(sb.ecartMarche) })),
          h("tr", null, h("th", { scope: "row", text: "Amplitude à plat (°)" }), h("td", { class: "num", text: tgNum(sa.ampPlat, 0) }), h("td", { class: "num", text: tgNum(sb.ampPlat, 0) })),
          h("tr", null, h("th", { scope: "row", text: "Amplitude verticale (°)" }), h("td", { class: "num", text: tgNum(sa.ampVert, 0) }), h("td", { class: "num", text: tgNum(sb.ampVert, 0) })),
          h("tr", null, h("th", { scope: "row", text: "Positions mesurées" }), h("td", { class: "num", text: String(sa.pos.length) }), h("td", { class: "num", text: String(sb.pos.length) }))))),
      h("p", { class: "note", text: "Les moyennes ne portent que sur les positions mesurées : si les positions diffèrent d'une session à l'autre, elles ne se comparent pas directement. Aide au diagnostic, pas un diagnostic." }))
  ]];
}

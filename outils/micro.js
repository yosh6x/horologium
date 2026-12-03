/* ---------- Timegrapher : mesure expérimentale au micro du téléphone ----------
   Le téléphone écoute le tic-tac, repère l'instant de début de chaque battement, puis
   ajuste une droite sur ces instants (avec un terme qui sépare « tic » et « tac ») :
     instant(k) = a + b·k + c·(k mod 2)
   - b = durée mesurée d'une alternance ; nominale T0 = 3600 / (alternances par heure)
   - marche (s/j) = (T0 / b − 1) × 86 400  (positive si la montre avance)
   - erreur de repère (ms) = |c| × 1000 : les deux demi-périodes valent b + c et b − c,
     l'erreur de repère est la moitié de leur différence.
   L'amplitude n'est pas mesurée : il faudrait séparer les bruits à l'intérieur d'un même
   battement, ce que cette version ne fait pas.
   Limite connue : la marche est mesurée avec l'horloge audio du téléphone, dont l'écart
   propre est inconnu et s'ajoute au résultat. */
const MIC_VERSION = "micro-1";
const MIC_FREQS = [18000, 19800, 21600, 25200, 28800, 36000];
/* Seuils de qualité internes à l'application (pas une norme) : ils décident seulement si
   un résultat est proposé à l'enregistrement, et avec quelle mention de lecture. */
const MIC_SEUILS = { bonne: { taux: 0.9, sigma: 0.5, snr: 6 }, moyenne: { taux: 0.7, sigma: 1.5, snr: 3 } };

function micPasseHaut(x, fe, fc) {
  const w = 2 * Math.PI * fc / fe, cw = Math.cos(w), al = Math.sin(w) / (2 * Math.SQRT1_2);
  const b0 = (1 + cw) / 2, b1 = -(1 + cw), b2 = b0, a0 = 1 + al, a1 = -2 * cw, a2 = 1 - al;
  const y = new Float32Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = (b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v;
  }
  return y;
}
function micMediane(a) { const s = Float64Array.from(a).sort(); return s.length ? s[s.length >> 1] : 0; }
function micAutocorr(env, lag) {
  let m = 0; for (let i = 0; i < env.length; i++) m += env[i]; m /= env.length;
  let num = 0, d0 = 0;
  for (let i = 0; i + lag < env.length; i++) num += (env[i] - m) * (env[i + lag] - m);
  for (let i = 0; i < env.length; i++) d0 += (env[i] - m) ** 2;
  return d0 ? num / d0 : 0;
}
function micResoudre3(A, y) {
  // Élimination de Gauss sur un système 3×3.
  const M = A.map((r, i) => [...r, y[i]]);
  for (let c = 0; c < 3; c++) {
    let p = c; for (let r = c + 1; r < 3; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]];
    if (Math.abs(M[c][c]) < 1e-15) return null;
    for (let r = 0; r < 3; r++) if (r !== c) { const f = M[r][c] / M[c][c]; for (let k = c; k < 4; k++) M[r][k] -= f * M[c][k]; }
  }
  return [M[0][3] / M[0][0], M[1][3] / M[1][1], M[2][3] / M[2][2]];
}
function micAjuster(pts) {
  // Moindres carrés : t = a + b·k + c·p
  const S = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], Y = [0, 0, 0];
  for (const { k, t } of pts) { const v = [1, k, k % 2]; for (let i = 0; i < 3; i++) { Y[i] += v[i] * t; for (let j = 0; j < 3; j++) S[i][j] += v[i] * v[j]; } }
  const sol = micResoudre3(S, Y);
  if (!sol) return null;
  const [a, b, c] = sol;
  const res = pts.map((p) => p.t - (a + b * p.k + c * (p.k % 2)));
  const ddl = Math.max(1, pts.length - 3);
  const sigma = Math.sqrt(res.reduce((s, r) => s + r * r, 0) / ddl);
  // Écart-type de b : sigma / sqrt(Σ(k − k̄)²) (approximation, le terme de parité étant presque orthogonal).
  const km = pts.reduce((s, p) => s + p.k, 0) / pts.length;
  const sb = sigma / Math.sqrt(pts.reduce((s, p) => s + (p.k - km) ** 2, 0) || 1);
  return { a, b, c, res, sigma, sb };
}
/* Analyse d'un enregistrement. samples : Float32Array mono ; fe : fréquence d'échantillonnage (Hz) ;
   aph : alternances par heure attendues, ou null pour les reconnaître parmi les fréquences courantes. */
function micAnalyser(samples, fe, aph) {
  if (!samples || samples.length < fe * 3) return { erreur: "Enregistrement trop court (3 s minimum)." };
  const y = micPasseHaut(samples, fe, 1500);
  const bloc = Math.max(1, Math.round(fe * 0.0002)), fr = fe / bloc;
  const env = new Float32Array(Math.floor(y.length / bloc));
  for (let i = 0; i < env.length; i++) { let m = 0; for (let j = i * bloc, e = j + bloc; j < e; j++) { const v = Math.abs(y[j]); if (v > m) m = v; } env[i] = m; }
  let freq = aph && MIC_FREQS.includes(aph) ? aph : aph || null, detectee = false;
  if (!freq) {
    const scores = MIC_FREQS.map((f) => {
      const L = (3600 / f) * fr; let best = -1;
      for (let l = Math.floor(L * 0.98); l <= Math.ceil(L * 1.02); l++) best = Math.max(best, micAutocorr(env, l));
      return { f, s: best };
    });
    const max = Math.max(...scores.map((s) => s.s));
    if (max < 0.1) return { erreur: "Aucun battement régulier reconnu. Rapproche le micro de la montre et coupe les bruits autour." };
    freq = scores.filter((s) => s.s >= 0.7 * max).sort((a, b) => b.f - a.f)[0].f;
    detectee = true;
  }
  const T0 = 3600 / freq, Tb = T0 * fr;
  const bruit = micMediane(env) || 1e-9;
  // Premier battement : le plus fort pic de la première alternance.
  let i0 = 0; for (let i = 0; i < Math.min(env.length, Math.ceil(Tb)); i++) if (env[i] > env[i0]) i0 = i;
  const pics = [];
  let attendu = i0, k = 0, dernier = null;
  while (attendu - 0.3 * Tb < env.length) {
    const lo = Math.max(0, Math.round(attendu - 0.3 * Tb)), hi = Math.min(env.length - 1, Math.round(attendu + 0.3 * Tb));
    if (hi <= lo) break;
    let ip = lo; for (let i = lo; i <= hi; i++) if (env[i] > env[ip]) ip = i;
    const pic = env[ip];
    if (pic > 3 * bruit) {
      // Début du battement : premier échantillon (avant le pic) qui dépasse 30 % du pic.
      let j = ip; while (j > lo && env[j - 1] > 0.3 * pic) j--;
      let s = j * bloc; const fin = Math.min(y.length, (ip + 1) * bloc);
      while (s < fin && Math.abs(y[s]) < 0.3 * pic) s++;
      pics.push({ k, t: s / fe, pic });
      dernier = ip;
      attendu = j + Tb;
    } else attendu += Tb;
    k++;
  }
  const attendus = k;
  if (pics.length < 10) return { erreur: "Trop peu de battements repérés. Rapproche le micro de la montre et coupe les bruits autour.", aph: freq };
  let fit = micAjuster(pics), pts = pics;
  if (!fit) return { erreur: "Calcul impossible sur cet enregistrement.", aph: freq };
  const mad = micMediane(fit.res.map(Math.abs)) || 1e-6;
  const gardes = pics.filter((p, i) => Math.abs(fit.res[i]) <= Math.max(6 * mad, 0.0002));
  if (gardes.length >= 10 && gardes.length < pics.length) { const f2 = micAjuster(gardes); if (f2) { fit = f2; pts = gardes; } }
  const marche = (T0 / fit.b - 1) * 86400;
  const incertitude = (T0 / fit.b ** 2) * fit.sb * 86400 * 2; // ≈ 2 écarts-types
  const taux = pts.length / attendus;
  const snr = micMediane(pts.map((p) => p.pic)) / bruit;
  const sigmaMs = fit.sigma * 1000;
  const q = taux >= MIC_SEUILS.bonne.taux && sigmaMs <= MIC_SEUILS.bonne.sigma && snr >= MIC_SEUILS.bonne.snr ? "bonne"
    : taux >= MIC_SEUILS.moyenne.taux && sigmaMs <= MIC_SEUILS.moyenne.sigma && snr >= MIC_SEUILS.moyenne.snr ? "moyenne" : "insuffisante";
  return {
    aph: freq, frequence_detectee: detectee, fe, duree_s: samples.length / fe,
    marche_s_j: marche, erreur_repere_ms: Math.abs(fit.c) * 1000, incertitude_s_j: incertitude,
    n_attendus: attendus, n_retenus: pts.length, n_reperes: pics.length, taux, ecart_type_ms: sigmaMs, snr, qualite: q,
    trace: pts.map((p, i) => ({ t: p.t, r: (p.t - (fit.a + fit.b * p.k + fit.c * (p.k % 2))) * 1000 + (p.k % 2 ? fit.c * 1000 : 0), p: p.k % 2 })),
    instants_s: pts.map((p) => Math.round(p.t * 1e5) / 1e5), indices: pts.map((p) => p.k)
  };
}
if (typeof module !== "undefined") module.exports = { micAnalyser };

/* ---------- Capture ---------- */
const MIC = { etat: "repos", flux: null, ctx: null };
async function micEnregistrer(dureeS, surNiveau, surFin) {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error("Ce navigateur ne donne pas accès au micro.");
  const flux = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 } });
  const Ctx = window.AudioContext || window.webkitAudioContext;
  const ctx = new Ctx();
  if (ctx.state === "suspended") await ctx.resume();
  const src = ctx.createMediaStreamSource(flux);
  const proc = ctx.createScriptProcessor(4096, 1, 1);
  const muet = ctx.createGain(); muet.gain.value = 0;
  const morceaux = []; let n = 0; const total = Math.round(dureeS * ctx.sampleRate);
  MIC.flux = flux; MIC.ctx = ctx; MIC.etat = "ecoute";
  return new Promise((res) => {
    const arreter = (annule) => {
      try { proc.disconnect(); src.disconnect(); muet.disconnect(); } catch {}
      flux.getTracks().forEach((t) => t.stop());
      const fe = ctx.sampleRate; ctx.close().catch(() => {});
      MIC.etat = "repos"; MIC.flux = null; MIC.ctx = null; MIC.arreter = null;
      if (annule) return res(null);
      const x = new Float32Array(Math.min(n, total)); let o = 0;
      for (const m of morceaux) { const l = Math.min(m.length, x.length - o); x.set(m.subarray(0, l), o); o += l; if (o >= x.length) break; }
      res({ x, fe });
    };
    MIC.arreter = arreter;
    proc.onaudioprocess = (e) => {
      if (MIC.etat !== "ecoute") return;
      const d = e.inputBuffer.getChannelData(0);
      morceaux.push(new Float32Array(d)); n += d.length;
      let m = 0; for (let i = 0; i < d.length; i++) { const v = Math.abs(d[i]); if (v > m) m = v; }
      surNiveau && surNiveau(m, Math.min(1, n / total));
      if (n >= total) { MIC.etat = "fin"; setTimeout(() => arreter(false), 0); }
    };
    src.connect(proc); proc.connect(muet); muet.connect(ctx.destination);
  });
}
function micArreterTout() { if (MIC.arreter) MIC.arreter(true); }

/* ---------- Graphique de trace (comme le papier d'un timegrapher) ---------- */
function micGraphTrace(r) {
  if (!r.trace || r.trace.length < 2) return null;
  const W = 340, H = 180, G = 40, D = 10, T = 14, B = 24;
  const ts = r.trace.map((p) => p.t), rs = r.trace.map((p) => p.r);
  const t0 = Math.min(...ts), t1 = Math.max(...ts);
  let mn = Math.min(...rs, 0), mx = Math.max(...rs, 0); const pad = Math.max(0.2, (mx - mn) * 0.15); mn -= pad; mx += pad;
  const x = (t) => G + ((t - t0) / (t1 - t0 || 1)) * (W - G - D), y = (v) => T + (1 - (v - mn) / (mx - mn)) * (H - T - B);
  const ticks = tgGraduations(mn, mx);
  return h("figure", { class: "tg-fig" },
    h("figcaption", { class: "tg-cap", text: "Trace : écart de chaque battement à la droite ajustée (ms)" }),
    sv("svg", { viewBox: `0 0 ${W} ${H}`, class: "tg-graph", role: "img", "aria-label": "Trace des battements" },
      ticks.map((v) => [sv("line", { x1: G, x2: W - D, y1: y(v), y2: y(v), class: v === 0 ? "tg-zero" : "tg-grille" }), sv("text", { x: G - 6, y: y(v) + 4, "text-anchor": "end", class: "tg-axe" }, tgNum(v, 2))]),
      r.trace.map((p) => sv("circle", { cx: x(p.t), cy: y(p.r), r: 2.6, class: "tg-pt" + (p.p ? " tac" : "") }, sv("title", null, `${p.p ? "Tac" : "Tic"} à ${tgNum(p.t, 2)} s : ${tgSigne(p.r, 2)} ms`))),
      sv("text", { x: G, y: H - 6, class: "tg-axe" }, "0 s"), sv("text", { x: W - D, y: H - 6, "text-anchor": "end", class: "tg-axe" }, tgNum(t1 - t0, 0) + " s")),
    h("div", { class: "mic-leg" }, h("span", null, h("i", { class: "mic-pt" }), "Tic"), h("span", null, h("i", { class: "mic-pt tac" }), "Tac"),
      h("span", { class: "muted", text: "Deux lignes parallèles écartées = erreur de repère ; une pente = marche." })));
}

/* ---------- Écran de mesure ---------- */
function formMicro(s0) {
  const s = byId("mesures", s0.id) || s0;
  const position = h("select", { id: "mic-pos" }, TG_POSITIONS.list.filter(([k]) => k !== "autre").map(([k, l]) => h("option", { value: k }, l)));
  position.value = tgPositionSuivante(s) === "autre" ? "ch" : tgPositionSuivante(s);
  const duree = h("select", { id: "mic-duree" }, [10, 20, 30, 60].map((d) => h("option", { value: d }, d + " s")));
  duree.value = String(s.duree_mesure_s && [10, 20, 30, 60].includes(s.duree_mesure_s) ? s.duree_mesure_s : 20);
  const freq = h("select", { id: "mic-freq" }, h("option", { value: "" }, "Reconnaître"), MIC_FREQS.map((f) => h("option", { value: f }, `${f.toLocaleString("fr-FR")} A/h (${tgNum(f / 7200, 2)} Hz)`)));
  freq.value = s.frequence_reglee_aph && MIC_FREQS.includes(s.frequence_reglee_aph) ? String(s.frequence_reglee_aph) : "";
  const zone = h("div", { class: "mic-zone" });
  const btn = h("button", { class: "btn primary", type: "button" }, icon("wave"), "Écouter");
  const etat = h("p", { class: "note", role: "status" });
  const jauge = h("div", { class: "mic-jauge" }, h("div", { class: "mic-niv" }), h("div", { class: "mic-prog" }));
  jauge.hidden = true;
  const lancer = async () => {
    btn.disabled = true; zone.replaceChildren(); jauge.hidden = false;
    etat.textContent = "Écoute en cours… Ne touche plus la montre ni le téléphone.";
    let rec;
    try {
      rec = await micEnregistrer(parseInt(duree.value, 10), (niv, prog) => {
        jauge.firstChild.style.width = Math.min(100, Math.round(Math.sqrt(niv) * 100)) + "%";
        jauge.lastChild.style.width = Math.round(prog * 100) + "%";
      });
    } catch (e) {
      etat.textContent = e && e.name === "NotAllowedError" ? "Le micro a été refusé. Autorise-le pour ce site dans les réglages du navigateur, puis réessaie." : "Micro indisponible : " + ((e && e.message) || e);
      btn.disabled = false; jauge.hidden = true; return;
    }
    jauge.hidden = true; btn.disabled = false; btn.lastChild.textContent = "Recommencer";
    if (!rec) { etat.textContent = "Écoute arrêtée."; return; }
    etat.textContent = "Analyse…";
    await new Promise((r) => setTimeout(r, 20));
    const r = micAnalyser(rec.x, rec.fe, freq.value ? parseInt(freq.value, 10) : null);
    etat.textContent = "";
    zone.replaceChildren(...micResultat(s, r, position.value));
  };
  btn.addEventListener("click", lancer);
  openSheet("Mesure au micro · expérimental",
    h("div", { class: "form" },
      h("div", { class: "banner warn", text: "Fonction expérimentale. Elle donne la marche et l'erreur de repère, pas l'amplitude. La marche dépend aussi de l'horloge du téléphone, dont l'écart est inconnu : à recouper avec un vrai timegrapher avant d'en tirer une conclusion." }),
      h("ol", { class: "mic-consigne" },
        h("li", { text: "Pièce silencieuse. Pose le téléphone à plat sur une surface stable." }),
        h("li", { text: "Place la montre contre le micro du téléphone (souvent en bas, près du port de charge), dans la position choisie." }),
        h("li", { text: "Ne touche plus rien pendant l'écoute." })),
      h("div", { class: "two" },
        h("div", { class: "field" }, h("label", { for: "mic-pos", text: "Position" }), position),
        h("div", { class: "field" }, h("label", { for: "mic-duree", text: "Durée d'écoute" }), duree)),
      h("div", { class: "field" }, h("label", { for: "mic-freq", text: "Fréquence de la montre" }), freq,
        h("span", { class: "hint", text: s.frequence_reglee_aph ? "Reprise de la session." : "« Reconnaître » choisit parmi les fréquences courantes d'après l'enregistrement." })),
      h("div", { class: "btns" }, btn, h("button", { class: "btn", type: "button", onclick: () => { micArreterTout(); } }, "Arrêter")),
      jauge, etat, zone));
  const fermer = document.querySelector(".sheet-head .icon-btn");
  fermer && fermer.addEventListener("click", micArreterTout);
}
function micResultat(s, r, position) {
  if (r.erreur) return [h("div", { class: "banner bad", text: r.erreur })];
  const qcls = { bonne: "ok", moyenne: "warn", insuffisante: "bad" }[r.qualite];
  const out = [
    h("div", { class: "kpis" },
      kpi("Marche", tgSigne(r.marche_s_j) + " s/j", false, `± ${tgNum(r.incertitude_s_j)} s/j (statistique)`),
      kpi("Erreur de repère", tgNum(r.erreur_repere_ms) + " ms", false, "Calcul sur la trace"),
      kpi("Fréquence", r.aph.toLocaleString("fr-FR") + " A/h", false, r.frequence_detectee ? "Reconnue sur l'enregistrement" : "Choisie avant l'écoute"),
      kpi("Battements retenus", `${r.n_retenus} / ${r.n_attendus}`, false, `Dispersion ${tgNum(r.ecart_type_ms, 2)} ms · signal/bruit ${tgNum(r.snr, 0)}`)),
    h("p", null, pill("Qualité " + r.qualite, qcls), " ", h("span", { class: "note", text: "Seuils internes à l'appli, pas une norme." })),
    micGraphTrace(r)
  ];
  if (s.frequence_reglee_aph && s.frequence_reglee_aph !== r.aph) out.push(h("div", { class: "banner warn", text: `La session indique ${s.frequence_reglee_aph.toLocaleString("fr-FR")} A/h, l'écoute a retenu ${r.aph.toLocaleString("fr-FR")} A/h.` }));
  if (r.qualite === "insuffisante") {
    out.push(h("div", { class: "banner bad", text: "Lecture insuffisante : trop de battements manqués ou trop dispersés. Le résultat n'est pas proposé à l'enregistrement. Rapproche la montre du micro ou réduis le bruit, puis recommence." }));
    return out;
  }
  out.push(h("div", { class: "btns" }, h("button", { class: "btn primary", type: "button", onclick: async (e) => {
    e.currentTarget.disabled = true;
    try {
      const cur = clone((byId("mesures", s.id) || s).releves || []);
      const d = new Date();
      cur.push({ id: uid(), position, position_note: null,
        marche_s_j: Math.round(r.marche_s_j * 100) / 100, amplitude_deg: null, erreur_repere_ms: Math.round(r.erreur_repere_ms * 100) / 100,
        frequence_mesuree_aph: r.aph, duree_s: Math.round(r.duree_s), heure: `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`,
        fiabilite: r.qualite === "bonne" ? "nette" : "douteuse", note: null, saisie: "micro_experimental", saisi_le: nowISO(),
        micro: { version: MIC_VERSION, fe: r.fe, frequence_detectee: r.frequence_detectee, incertitude_s_j: Math.round(r.incertitude_s_j * 100) / 100,
          n_attendus: r.n_attendus, n_retenus: r.n_retenus, ecart_type_ms: Math.round(r.ecart_type_ms * 1000) / 1000, snr: Math.round(r.snr * 10) / 10,
          qualite: r.qualite, instants_s: r.instants_s, indices: r.indices } });
      await patch("mesures", s.id, { releves: cur });
      closeSheet(); toast(TG_POSITIONS.label(position) + " enregistrée (micro)");
    } catch (x) { toast(x.message); e.currentTarget.disabled = false; }
  } }, "Enregistrer comme relevé")));
  return out;
}

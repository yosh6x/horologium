function viewPlus() {
  const t = tauxEnVigueur();
  const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const importInput = h("input", { type: "file", accept: "application/json,.json", id: "import-file", hidden: true });
  importInput.addEventListener("change", () => { const f = importInput.files && importInput.files[0]; importInput.value = ""; if (f) importData(f); });
  return ["Plus", [
    h("section", null, secHead("Espaces"),
      h("div", { class: "list" }, rowBtn({ onclick: () => push({ t: "identifier" }), lead: h("span", { class: "thumb-ph" }, icon("scan")), title: "Identifier", sub: "Photos, indices relevés, analyse par ton appli Claude", end: idfEnCours() ? [pill(`${idfEnCours()} en cours`, "accent")] : null }),
        rowBtn({ onclick: () => push({ t: "tg" }), lead: h("span", { class: "thumb-ph" }, icon("wave")), title: "Timegrapher", sub: "Relevés par position, comparaison avant / après", end: tgSessions().length ? [pill(`${tgSessions().length} session${tgSessions().length > 1 ? "s" : ""}`)] : null }),
        rowBtn({ onclick: () => push({ t: "acad" }), lead: h("span", { class: "thumb-ph" }, icon("cap")), title: "Académie", sub: `${acadLecons().length} leçons sourcées, évaluations et révision rapide`, end: acadARevoir().length ? [pill(`${acadARevoir().length} à revoir`, "warn")] : null }))),
    h("section", null, secHead("Brocante"),
      h("div", { class: "list" }, rowBtn({ onclick: () => push({ t: "broc" }), lead: h("span", { class: "thumb-ph" }, icon("search")), title: "À chercher pour débuter", sub: `${BROC_CHERCHER.candidats.length} pistes, quoi éviter, que vérifier sur place` }),
        rowBtn({ onclick: () => push({ t: "broccotes" }), lead: h("span", { class: "thumb-ph" }, icon("euro")), title: "Modèles recherchés et prix", sub: `Classements publiés et prix relevés le ${fmtDate(BROC_COTES.maj)}, avec leurs sources` }),
        rowBtn({ onclick: () => push({ t: "lots" }), lead: h("span", { class: "thumb-ph" }, icon("scan")), title: "Lots de montres (Leboncoin)", sub: "Recherche « lot de montres anciennes », analyse du lot, pépites", end: S.data.lots.length ? [pill(`${S.data.lots.length} lot${S.data.lots.length > 1 ? "s" : ""}`)] : null }))),
    h("section", null, secHead("Espaces à venir"),
      h("div", { class: "tiles" }, Object.entries(SPACES).map(([k, s]) => h("button", { class: "tile", type: "button", onclick: () => push({ t: "space", id: k }) }, icon(s.ic), s.t, h("span", { class: "muted", text: s.phase }))))),
    standalone ? null : h("section", null, secHead("Installer sur le téléphone"),
      h("div", { class: "card" }, S.installEvt
        ? h("div", { class: "btns" }, h("button", { class: "btn primary", type: "button", onclick: async () => { const e = S.installEvt; S.installEvt = null; try { await e.prompt(); } catch {} render(false); } }, icon("download"), "Installer Horologium"))
        : h("p", { class: "small", text: ios ? "Dans Safari : bouton Partager, puis « Sur l'écran d'accueil »." : "Dans le menu du navigateur : « Installer l'application » ou « Ajouter à l'écran d'accueil »." }),
        h("p", { class: "note", style: "margin-top:8px", text: "Une fois installée, l'application s'ouvre sans barre de navigateur et fonctionne hors ligne." }))),
    h("section", null, secHead("Réglages"),
      h("div", { class: "list" },
        rowBtn({ onclick: () => formGemini(), title: "Analyse automatique des photos", sub: geminiCle() ? `Gemini activé (${geminiModele()}), clé gardée sur ce téléphone` : "Désactivée : passage par l'appli Claude", end: null }),
        rowBtn({ onclick: () => push({ t: "taux" }), title: "Taux horaire", sub: t ? `${fmtMoney(t.montant_centimes)}/h ${t.base || ""} depuis le ${fmtDate(t.applicable_depuis)}` : "Aucun taux défini", end: null }))),
    h("section", null, secHead("Sauvegarde"),
      h("div", { class: "card", style: "display:flex;flex-direction:column;gap:10px" },
        h("p", { class: "small", text: "Tes données n'existent que sur ce téléphone. Exporte régulièrement une sauvegarde et range-la ailleurs (Fichiers, Drive, ordinateur) : si l'application est supprimée ou le téléphone perdu, c'est la seule copie." }),
        S.lastExport ? h("p", { class: "note", text: "Dernier export sur cet appareil : " + fmtDate(S.lastExport) }) : h("p", { class: "note", text: "Aucun export fait depuis cet appareil." }),
        h("div", { class: "btns" },
          h("button", { class: "btn primary", type: "button", onclick: exportData }, icon("download"), "Exporter avec photos"),
          h("button", { class: "btn", type: "button", onclick: () => importInput.click() }, "Restaurer une sauvegarde")),
        importInput)),
    h("section", null, secHead("Sur cet appareil"),
      h("div", { class: "card" }, h("ul", { style: "margin:0;padding-left:18px;display:flex;flex-direction:column;gap:6px;font-size:.88rem" },
        h("li", { text: `Montres : ${S.data.montres.length} · identifications : ${S.data.identifications.length} · lots : ${S.data.lots.length} · sessions timegrapher : ${S.data.mesures.length} · évaluations : ${S.data.academie.length} · restaurations : ${S.data.restaurations.length} · photos : ${S.data.photos.length} · lignes d'argent : ${S.data.depenses.length + S.data.encaissements.length}` }),
        h("li", { text: S.usage ? `Espace utilisé : ${(S.usage.usage / 1048576).toFixed(1).replace(".", ",")} Mo` + (S.usage.quota ? ` sur ${Math.round(S.usage.quota / 1048576)} Mo disponibles` : "") : "Espace utilisé : inconnu" }),
        h("li", { text: S.persisted === true ? "Stockage protégé : le système ne l'effacera pas pour libérer de la place." : S.persisted === false ? "Stockage non protégé : le système peut l'effacer s'il manque de place. Installer l'application réduit ce risque ; garde des exports." : "Protection du stockage : inconnue." }),
        h("li", { text: "Version de l'application : " + HOROLOGIUM_VERSION }),
        h("li", { text: "Rien n'est envoyé sur internet : ni fiches, ni photos, ni montants. Seules les photos d'Identifier et les captures de lots sortent, vers Gemini (si tu as mis une clé) ou vers l'appli Claude quand tu la choisis." }),
        h("li", { text: "Les photos sont conservées en original. Une photo HEIC illisible ici est convertie en JPEG, et c'est indiqué sur la photo." }))))
  ]];
}
function blobToDataURL(b) { return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(b); }); }
async function exportData() {
  try {
    toast("Préparation de l'export…");
    const fichiers = {};
    for (const p of S.data.photos) {
      if (!p.asset_id || fichiers[p.asset_id]) continue;
      const b = await localStore.assets.get(p.asset_id);
      if (b) fichiers[p.asset_id] = await blobToDataURL(b);
    }
    const payload = { application: "Horologium", format: 2, exporte_le: nowISO(), donnees: S.data, fichiers };
    const blob = new Blob([JSON.stringify(payload)], { type: "application/json" });
    const name = `horologium-sauvegarde-${today()}.json`;
    const file = typeof File === "function" ? new File([blob], name, { type: "application/json" }) : null;
    if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: name }); }
      catch (e) { if (e && e.name === "AbortError") return; await S.downloads.save({ filename: name, data: blob }); }
    } else await S.downloads.save({ filename: name, data: blob });
    S.lastExport = nowISO();
    try { localStorage.setItem("horologium-dernier-export", S.lastExport); } catch {}
    render(false);
    toast(`Sauvegarde prête (${(blob.size / 1048576).toFixed(1).replace(".", ",")} Mo)`);
  } catch (e) { toast("Export impossible : " + ((e && e.message) || "erreur inconnue")); }
}
async function importData(file) {
  let payload;
  try { payload = JSON.parse(await file.text()); } catch { toast("Ce fichier n'est pas une sauvegarde lisible."); return; }
  const d = payload && payload.donnees;
  if (!d || typeof d !== "object" || !Array.isArray(d.montres)) { toast("Ce fichier n'est pas une sauvegarde Horologium."); return; }
  const n = (k) => (Array.isArray(d[k]) ? d[k].length : 0);
  const nbFichiers = payload.fichiers ? Object.keys(payload.fichiers).length : 0;
  const photosSansFichier = (d.photos || []).filter((p) => !(payload.fichiers && payload.fichiers[p.asset_id])).length;
  openForm({
    title: "Restaurer la sauvegarde", submit: "Remplacer mes données", danger: true,
    fields: [
      { type: "info", text: `Sauvegarde du ${fmtDate(payload.exporte_le)} : ${n("montres")} montres, ${n("restaurations")} restaurations, ${n("depenses") + n("encaissements")} lignes d'argent, ${n("identifications")} identifications, ${n("mesures")} sessions timegrapher, ${n("academie")} évaluations, ${n("lots")} lots, ${nbFichiers} photos.` },
      photosSansFichier ? { type: "info", text: `${photosSansFichier} photo(s) n'ont pas de fichier dans cette sauvegarde : leur fiche sera gardée sans image.` } : { type: "info", text: "" },
      { type: "info", text: "Toutes les données actuelles de ce téléphone seront remplacées. Exporte-les d'abord si tu veux les garder." },
      { name: "ok", label: "J'ai compris que mes données actuelles seront remplacées", type: "check" }
    ],
    onSubmit: async (v) => {
      if (!v.ok) throw new Error("Coche la case pour confirmer.");
      const fichiers = [];
      for (const [id, url] of Object.entries(payload.fichiers || {})) {
        if (typeof url !== "string" || !url.startsWith("data:image/")) continue;
        fichiers.push([id, await (await fetch(url)).blob()]);
      }
      const clean = {};
      for (const k of ["montres", "restaurations", "depenses", "encaissements", "taux", "photos", "identifications", "mesures", "academie", "lots"]) clean[k] = Array.isArray(d[k]) ? d[k].filter((x) => x && typeof x === "object" && typeof x.id === "string") : [];
      await localStore.replaceAll(clean, fichiers);
      setTimeout(() => location.reload(), 400);
      return "Sauvegarde restaurée";
    }
  });
}

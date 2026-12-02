import re, pathlib
base = pathlib.Path(__file__).parent
src = (base / 'horologium-artefact.html').read_text()
adapter = (base / 'local-adapter.js').read_text()
plus = (base / 'plus.js').read_text()
def rep(old, new, count=1):
    global src
    assert src.count(old) == count, (old, src.count(old))
    src = src.replace(old, new)
# blob urls
src = src.replace('"/_blob/" + p.asset_id', 'blobUrl(p.asset_id)').replace('"/_blob/" + ph.asset_id', 'blobUrl(ph.asset_id)')
assert '/_blob/' not in src
rep('''return (e && e.message) || "Erreur inconnue.";''', '''if (code === "quota_exceeded") return "Le téléphone n'a plus assez d'espace pour l'application.";
  return (e && e.message) || "Erreur inconnue.";''')
rep('"Le stockage n\'est pas disponible dans cette vue : rien ne peut être enregistré. Ouvre l\'application depuis son lien claude.ai en étant connecté."', '"Ce navigateur ne donne pas accès au stockage local (navigation privée ?) : rien ne peut être enregistré."')
# ---------- Espace Identifier (outils/identifier.js) ----------
identifier = (base / 'identifier.js').read_text()
rep('const COLS = ["montres", "restaurations", "depenses", "encaissements", "taux", "photos"];', 'const COLS = ["montres", "restaurations", "depenses", "encaissements", "taux", "photos", "identifications"];')
rep('["facture", "Facture"], ["autre", "Autre"]]);', '["facture", "Facture"], ["ia", "Analyse IA (proposition)"], ["autre", "Autre"]]);')
rep('  for (const f of fields) {\n    if (f.type === "info")', '  for (const f of fields.filter(Boolean)) {\n    if (f.type === "info")')
rep('      else if (cur.t === "taux") [title, content] = viewTaux();', '      else if (cur.t === "taux") [title, content] = viewTaux();\n      else if (cur.t === "identifier") [title, content] = viewIdentifier();\n      else if (cur.t === "idf") [title, content] = viewIdentification(cur.id);')
rep('"Saisir une recette", h("span", { class: "muted", text: "Argent réellement reçu" })))),',
    '"Saisir une recette", h("span", { class: "muted", text: "Argent réellement reçu" })),\n'
    '        h("button", { class: "tile", type: "button", style: "grid-column:1/-1", onclick: () => push({ t: "identifier" }) }, icon("scan"), "Identifier une montre", h("span", { class: "muted", text: idfEnCours() ? `${idfEnCours()} dossier(s) en cours` : "Photos, indices, analyse par Claude" })))),')
rep('text: "Touchez un champ pour voir ses sources et en ajouter une. Rien n\'est écrasé." })),',
    'text: "Touchez un champ pour voir ses sources et en ajouter une. Rien n\'est écrasé." }),\n'
    '      idfsDeMontre(m.id).length ? h("div", { class: "list", style: "margin-top:10px" }, idfsDeMontre(m.id).map((x) => idfRow(x, true))) : null,\n'
    '      h("div", { class: "btns", style: "margin-top:10px" }, h("button", { class: "btn small", type: "button", onclick: () => formIdentification(m.id) }, icon("scan"), "Identifier avec des photos"))),')
i = src.index('  identifier: { t: "Identifier"'); j = src.index('\n', i)
src = src[:i] + src[j+1:]
rep('function viewSpace(k) {', identifier + '\nfunction viewSpace(k) {')
# replace viewPlus .. viewTaux
i = src.index('function viewPlus() {'); j = src.index('function viewTaux() {')
src = src[:i] + plus.split('function blobToDataURL')[0] + src[j:]
i = src.index('async function exportData() {'); j = src.index('/* ---------- Démarrage')
src = src[:i] + 'function blobToDataURL' + plus.split('function blobToDataURL', 1)[1] + '\n' + src[j:]
# ---------- Référentiel calibres / modèles (outils/referentiel.js, données dans referentiel.json) ----------
referentiel = (base / 'referentiel.js').read_text()
rep('      else if (cur.t === "idf") [title, content] = viewIdentification(cur.id);',
    '      else if (cur.t === "idf") [title, content] = viewIdentification(cur.id);\n'
    '      else if (cur.t === "ref") [title, content] = viewReferentiel();\n'
    '      else if (cur.t === "refcal") [title, content] = viewRefCalibre(cur.id);\n'
    '      else if (cur.t === "refmod") [title, content] = viewRefModele(cur.id);\n'
    '      else if (cur.t === "refsrc") [title, content] = viewRefSources();\n'
    '      else if (cur.t === "refcals") [title, content] = viewRefCalibres();')
rep('function viewSpace(k) {', referentiel + '\nfunction viewSpace(k) {')
rep('''    h("p", { class: "note", text: "Le catalogue des modèles recherchés et leurs cotes arrivent en phase 5. Aucune cote n'est affichée sans source." })''',
    '''    h("section", null, secHead("Référentiel"), h("div", { class: "list" }, rowBtn({ onclick: () => push({ t: "ref" }), lead: h("span", { class: "thumb-ph" }, icon("book")), title: "Montres de référence", sub: "Chaque montre avec la fiche de son mouvement, photos et sources" }))),
    h("p", { class: "note", text: "Les cotes du marché arrivent en phase 5. Aucune cote n'est affichée sans source." })''')
rep('''      h("p", { class: "note", text: "Le mouvement est rattaché à cette montre. Un calibre saisi de mémoire reste « supposé » tant qu'aucun document ne le confirme." })),''',
    '''      h("p", { class: "note", text: "Le mouvement est rattaché à cette montre. Un calibre saisi de mémoire reste « supposé » tant qu'aucun document ne le confirme." }),
      refBlocMontre(m)),''')
rep('.fact:first-child { border-top: 0; }', '''.fact:first-child { border-top: 0; }
.ref-faits { display: flex; flex-direction: column; gap: 12px; }
.ref-fait .k { display: block; font-size: .78rem; color: var(--muted); }
.ref-fait .v { font-weight: 600; overflow-wrap: anywhere; }
.ref-src { margin: 4px 0 2px; font-size: .8rem; color: var(--muted); }
.ref-src summary { cursor: pointer; list-style: none; display: flex; align-items: center; gap: 6px; flex-wrap: wrap; overflow-wrap: anywhere; }
.ref-src summary::-webkit-details-marker { display: none; }
.ref-src-body { padding: 6px 0 2px 2px; }
.ref-x { margin: 0 0 4px; font-style: italic; color: var(--ink); overflow-wrap: anywhere; }
a.row { color: inherit; text-decoration: none; }
.ref-lien { margin-bottom: 8px; }
.ref-lien .ref-src { padding: 0 14px; }
.ref-groupe { margin-bottom: 10px; }
.ref-groupe h3 { font-size: .82rem; color: var(--muted); font-weight: 600; margin: 0 0 6px; text-transform: none; }
select.search { margin-top: 8px; }
.ref-commune { border-top: 1px solid var(--line); padding-top: 10px; }
.ref-commune .k { display: block; font-size: .78rem; color: var(--muted); }
.ref-photos { display: flex; gap: 10px; overflow-x: auto; scroll-snap-type: x mandatory; }
.ref-photo { margin: 0; flex: 0 0 100%; scroll-snap-align: start; min-width: 0; }
.ref-photo img { width: 100%; max-height: 320px; object-fit: contain; background: var(--surface-2); border-radius: var(--r); display: block; }
.ref-photo figcaption { font-size: .74rem; color: var(--muted); margin-top: 6px; overflow-wrap: anywhere; }
.ref-photo-origine { display: block; }
.ref-mvt { border: 1px solid var(--line); border-radius: var(--r); background: var(--surface); margin-bottom: 10px; }
.ref-mvt > summary { list-style: none; cursor: pointer; display: flex; align-items: center; gap: 10px; padding: 12px 14px; min-height: 44px; }
.ref-mvt > summary::-webkit-details-marker { display: none; }
.ref-mvt > summary::after { content: "›"; font-size: 1.3rem; color: var(--muted); transition: transform .15s; }
.ref-mvt[open] > summary::after { transform: rotate(90deg); }
.ref-mvt > summary .grow { display: flex; flex-direction: column; min-width: 0; flex: 1; }
.ref-mvt-t { font-size: .74rem; color: var(--muted); text-transform: uppercase; letter-spacing: .06em; font-weight: 600; }
.ref-mvt-nom { font-weight: 700; font-size: 1.05rem; overflow-wrap: anywhere; }
.ref-mvt > summary .sub { font-size: .82rem; color: var(--muted); overflow-wrap: anywhere; }
.ref-mvt-corps { padding: 0 14px 14px; display: flex; flex-direction: column; gap: 12px; }
.ref-mvt-corps section { margin: 0; }
.ref-mvt-h { font-size: .82rem; color: var(--muted); font-weight: 600; margin: 4px 0 0; }
.ref-photo-hs { padding: 30px 14px; text-align: center; font-size: .8rem; color: var(--muted); background: var(--surface-2); border-radius: var(--r); }''')
# boot extras
rep('boot();\n</script>', '''window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); S.installEvt = e; scheduleRender(); });
try { S.lastExport = localStorage.getItem("horologium-dernier-export"); } catch {}
(async () => {
  try { if (navigator.storage && navigator.storage.persist) S.persisted = (await navigator.storage.persisted()) || (await navigator.storage.persist()); } catch {}
  try { if (navigator.storage && navigator.storage.estimate) S.usage = await navigator.storage.estimate(); } catch {}
})();
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").then((reg) => {
      reg.addEventListener("updatefound", () => {
        const w = reg.installing;
        w && w.addEventListener("statechange", () => { if (w.state === "installed" && navigator.serviceWorker.controller) toast("Nouvelle version prête : ferme et rouvre l'application."); });
      });
    }).catch(() => {});
  });
}
boot();
</script>''')
title_end = src.index('<style>')
head = src[:title_end]
body = src[title_end:]
page = f'''<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#F2F3F1" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#0E1217" media="(prefers-color-scheme: dark)">
<meta name="description" content="Atelier horloger personnel : montres, restaurations, finances.">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Horologium">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" href="icon-192.png" type="image/png">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
{head.replace('<meta name="claude:viewport-fit-sides" content="cover">','').strip()}
<style>html{{color-scheme:light}}body{{margin:0}}img{{max-width:100%}}[hidden]{{display:none!important}}html{{padding-bottom:0}}</style>
<script>{adapter}</script>
{body.split('</style>',1)[0]}</style>
</head>
<body>
{body.split('</style>',1)[1].strip()}
</body>
</html>
'''
(base.parent).mkdir(exist_ok=True)
(base.parent / 'index.html').write_text(page)
print('ok', len(page))

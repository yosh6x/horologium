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

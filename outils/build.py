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
rep("  scan: '", """  trash: '<path d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M6.5 7l1 12a1.5 1.5 0 0 0 1.5 1.4h6a1.5 1.5 0 0 0 1.5-1.4l1-12M10 11v6M14 11v6"/>',
  scan: '""")
rep('.thumb-ph svg { width: 22px; height: 22px; }', """.thumb-ph svg { width: 22px; height: 22px; }
.idf-selbar { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin: 8px 0; }
.idf-selbar .small { flex: 1; min-width: 8em; color: var(--muted); }
.idf-selbar .btn { flex-shrink: 0; min-width: max-content; padding: 0 14px; }
.idf-selbar .btn svg { width: 16px; height: 16px; }
.idf-check { width: 22px; height: 22px; flex-shrink: 0; accent-color: var(--accent); pointer-events: none; margin: 0; }
.row.sel { background: var(--surface-2); }""")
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
referentiel = (base / 'referentiel.js').read_text() + '\n' + (base / 'vue3d.js').read_text()
rep('      else if (cur.t === "idf") [title, content] = viewIdentification(cur.id);',
    '      else if (cur.t === "idf") [title, content] = viewIdentification(cur.id);\n'
    '      else if (cur.t === "ref") [title, content] = viewReferentiel();\n'
    '      else if (cur.t === "refcal") [title, content] = viewRefCalibre(cur.id);\n'
    '      else if (cur.t === "refmod") [title, content] = viewRefModele(cur.id);\n'
    '      else if (cur.t === "refsrc") [title, content] = viewRefSources();\n'
    '      else if (cur.t === "refcals") [title, content] = viewRefCalibres();\n'
    '      else if (cur.t === "refcmp") [title, content] = viewRefComparer(cur.a, cur.b);')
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
.ref-photo-hs { padding: 30px 14px; text-align: center; font-size: .8rem; color: var(--muted); background: var(--surface-2); border-radius: var(--r); }
.cal { border: 1px solid var(--line); border-radius: var(--r); background: var(--surface); overflow: hidden; display: flex; flex-direction: column; gap: 14px; padding-bottom: 14px; }
.cal > section, .cal > details, .cal > p { margin: 0 14px; }
.cal-tete { padding: 16px 14px 14px; background: var(--surface-2); border-bottom: 1px solid var(--line); }
.cal-ctx { margin: 0; font-size: .74rem; text-transform: uppercase; letter-spacing: .07em; color: var(--muted); font-weight: 600; }
.cal-marque { margin: 8px 0 0; font-family: var(--f-display); font-size: .95rem; color: var(--brass); font-weight: 600; }
.cal-nom { font-family: var(--f-mono); font-size: 2.1rem; font-weight: 500; line-height: 1.1; overflow-wrap: anywhere; }
.cal-ligne { margin: 6px 0 0; color: var(--muted); font-size: .88rem; }
.cal-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
.cal-choix { display: flex; gap: 6px; overflow-x: auto; margin-top: 12px; padding-bottom: 2px; }
.cal-choix-b { flex: 0 0 auto; display: flex; flex-direction: column; align-items: flex-start; gap: 1px; min-height: 44px; padding: 6px 12px; border-radius: var(--r); border: 1px solid var(--line); background: var(--surface); color: var(--ink); cursor: pointer; text-align: left; font: inherit; }
.cal-choix-b[aria-selected="true"] { border-color: var(--accent); background: var(--accent-soft); color: var(--accent); }
.cal-choix-n { font-weight: 600; font-size: .88rem; }
.cal-choix-p { font-size: .74rem; color: var(--muted); }
.cal-specs { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1px; background: var(--line); border-top: 1px solid var(--line); border-bottom: 1px solid var(--line); margin-top: -14px; }
@media (min-width: 560px) { .cal-specs { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
.cal-spec { background: var(--surface); padding: 10px 14px 12px; display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.cal-spec-k { font-size: .7rem; text-transform: uppercase; letter-spacing: .07em; color: var(--muted); font-weight: 600; }
.cal-spec-v { font-family: var(--f-mono); font-variant-numeric: tabular-nums; font-size: 1.25rem; font-weight: 500; overflow-wrap: anywhere; }
.cal-spec-v small { font-size: .78rem; color: var(--muted); }
.cal-spec-v.txt { font-family: var(--f-body); font-size: 1.02rem; font-weight: 600; }
.cal .sec-head { margin-bottom: 8px; }
.cal .sec-head h2 { font-family: var(--f-body); font-size: .74rem; text-transform: uppercase; letter-spacing: .07em; color: var(--muted); font-weight: 600; }
.cal .empty { padding: 4px 0; text-align: left; font-size: .84rem; }
.cal-spec-s { font-size: .72rem; color: var(--muted); }
.cal-spec.vide .cal-spec-v { color: var(--muted); }
.cal-appel { font-family: var(--f-mono); font-size: .7rem; color: var(--accent); text-decoration: none; vertical-align: super; font-weight: 500; }
.cal-conf { display: inline-block; width: 7px; height: 7px; border-radius: 50%; background: var(--muted); margin-left: 3px; vertical-align: super; }
.cal-conf.accent { background: var(--accent); } .cal-conf.warn { background: var(--warn); }
.cal-h { font-size: .74rem; text-transform: uppercase; letter-spacing: .07em; color: var(--muted); font-weight: 600; margin: 0 0 8px; }
.cal-pli > summary { cursor: pointer; font-size: .74rem; text-transform: uppercase; letter-spacing: .07em; color: var(--muted); font-weight: 600; min-height: 32px; display: flex; align-items: center; }
.cal-pli > section { margin-top: 6px; }
.cal-kvs { display: flex; flex-direction: column; border-top: 1px solid var(--line); }
.cal-kv { display: flex; flex-direction: column; gap: 2px; padding: 8px 0; border-bottom: 1px solid var(--line); }
.cal-kv .k { font-size: .78rem; color: var(--muted); }
.cal-kv .v { overflow-wrap: anywhere; }
.cal-lignee { list-style: none; margin: 0; padding: 0 0 0 14px; border-left: 2px solid var(--line); display: flex; flex-direction: column; gap: 6px; }
.cal-et { position: relative; display: flex; align-items: center; gap: 8px; }
.cal-et::before { content: ""; position: absolute; left: -20px; top: 50%; width: 10px; height: 10px; margin-top: -5px; border-radius: 50%; background: var(--surface); border: 2px solid var(--line); }
.cal-et.ici::before { background: var(--accent); border-color: var(--accent); }
.cal-et-b { flex: 1; min-width: 0; display: flex; flex-direction: column; align-items: flex-start; padding: 6px 10px; min-height: 44px; border: 1px solid var(--line); border-radius: var(--r); background: var(--surface); color: var(--ink); font: inherit; text-align: left; cursor: pointer; }
.cal-et.ici .cal-et-b { border-color: var(--accent); background: var(--accent-soft); cursor: default; }
.cal-et-l { font-size: .72rem; color: var(--muted); }
.cal-et-n { font-weight: 600; overflow-wrap: anywhere; }
.cal-refs { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px; }
.cal-ref { border-radius: var(--r); transition: background .4s; }
.cal-ref.flash { background: var(--accent-soft); }
.cal-ref > summary { list-style: none; cursor: pointer; display: flex; align-items: flex-start; gap: 8px; font-size: .84rem; padding: 4px 2px; overflow-wrap: anywhere; }
.cal-ref > summary::-webkit-details-marker { display: none; }
.cal-ref-n { font-family: var(--f-mono); color: var(--accent); min-width: 1.6em; }
.cal-ref .ref-src-body { padding-left: 2.2em; font-size: .82rem; }
.cal-avert { font-size: .76rem; }
.cal-filtres { display: flex; gap: 6px; flex-wrap: wrap; margin: 0 0 10px; }
.cal-filtres .chip-btn[aria-pressed="true"], .chip-btn[aria-pressed="true"] { background: var(--ink); color: var(--bg); border-color: var(--ink); }
.tbl-scroll { overflow-x: auto; border: 1px solid var(--line); border-radius: var(--r); background: var(--surface); }
.cal-tbl { border-collapse: collapse; width: 100%; font-size: .84rem; }
.cal-tbl th, .cal-tbl td { padding: 8px 10px; border-bottom: 1px solid var(--line); text-align: left; vertical-align: top; }
.cal-tbl td.num { font-family: var(--f-mono); font-variant-numeric: tabular-nums; text-align: right; white-space: nowrap; }
.cal-tbl td.vide { color: var(--muted); }
.cal-tbl thead th { position: sticky; top: 0; background: var(--surface-2); white-space: nowrap; }
.cal-tbl thead th:not(:first-child) { text-align: right; }
.cal-tbl .tri { font: inherit; font-weight: 600; font-size: .78rem; background: none; border: 0; color: var(--ink); cursor: pointer; padding: 6px 0; min-height: 32px; }
.cal-tbl .tri small { color: var(--muted); font-weight: 400; }
.cal-tbl .lien { font: inherit; background: none; border: 0; padding: 0; color: var(--accent); cursor: pointer; text-align: left; display: flex; flex-direction: column; font-weight: 600; min-height: 32px; }
.cal-tbl-m { font-size: .72rem; color: var(--muted); font-weight: 400; }
.cal-tbl tbody th { font-weight: 400; }
.cmp th[scope="row"] { color: var(--muted); font-size: .78rem; width: 30%; }
.cmp thead th:not(:first-child) { text-align: left; }
.cmp tr.diff td { background: var(--warn-soft); }
.cmp-choix { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.v3d { display: flex; flex-direction: column; gap: 10px; --v3d-fond: var(--surface-2); }
.v3d-cadre { position: relative; border-radius: var(--r); background: radial-gradient(circle at 50% 40%, var(--surface) 0%, var(--surface-2) 75%); border: 1px solid var(--line); overflow: hidden; }
.v3d-scene { width: 100%; aspect-ratio: 1 / 1; max-height: 420px; perspective: 1100px; display: flex; align-items: center; justify-content: center; touch-action: none; cursor: grab; user-select: none; -webkit-user-select: none; }
.v3d-scene:active { cursor: grabbing; }
.v3d-obj { position: relative; width: 62%; aspect-ratio: 1 / 1; transform-style: preserve-3d; transition: transform .25s ease-out; }
.v3d-couche { position: absolute; inset: 0; transform-style: preserve-3d; transition: transform .45s ease, opacity .45s ease; }
.v3d-couche svg { width: 100%; height: 100%; display: block; filter: drop-shadow(0 2px 3px rgba(0,0,0,.25)); overflow: visible; }
.v3d-couche.sel svg { filter: drop-shadow(0 0 6px var(--accent)) drop-shadow(0 0 2px var(--accent)); }
.v3d-couche.cur svg { filter: drop-shadow(0 0 5px #E8A33A) drop-shadow(0 0 2px #E8A33A); }
.v3d-badge { position: absolute; top: 8px; left: 8px; font-size: .68rem; text-transform: uppercase; letter-spacing: .07em; font-weight: 600; background: var(--warn-soft); color: var(--warn); padding: 3px 8px; border-radius: 999px; }
.v3d-leg { margin: 0; font-size: .88rem; font-weight: 600; min-height: 1.3em; }
.v3d-pas { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.v3d-pas .chip-btn.primary { background: var(--accent); color: var(--accent-ink); border-color: var(--accent); }
.v3d-cpt { font-family: var(--f-mono); font-size: .85rem; color: var(--muted); flex: 1; text-align: center; }
.v3d-prec { min-width: 52px; justify-content: center; }
.v3d-liste { position: relative; }
.v3d-ecl { display: flex; align-items: center; gap: 10px; font-size: .8rem; color: var(--muted); }
.v3d-ecl input { flex: 1; accent-color: var(--accent); min-height: 32px; }
.v3d-btns { display: flex; flex-wrap: wrap; gap: 6px; }
.v3d-btns .chip-btn, .v3d-pas .chip-btn { min-height: 40px; }
.v3d-plateau { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }
.v3d-plateau .chip-btn.on { border-color: var(--accent); color: var(--accent); }
.v3d-avert { font-size: .76rem; margin: 0; }
.v3d-obj { width: 56%; }
.v3d-mode { min-height: 40px; font-weight: 600; }
.v3d-seq { display: flex; flex-direction: column; gap: 8px; margin-top: 8px; }
.v3d-seq .search { margin: 0; }
.v3d-seq .cal-filtres { margin: 0; }
.v3d-liste { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px; max-height: 420px; overflow-y: auto; }
.v3d-grp { font-size: .74rem; text-transform: uppercase; letter-spacing: .06em; color: var(--muted); font-weight: 600; margin: 8px 0 2px; }
.v3d-pg { text-transform: none; letter-spacing: 0; font-weight: 400; }
.v3d-et { width: 100%; display: flex; align-items: center; gap: 10px; padding: 6px 10px; min-height: 44px; border: 1px solid var(--line); border-radius: var(--r); background: var(--surface); color: var(--ink); font: inherit; text-align: left; cursor: pointer; }
.v3d-et .grow { display: flex; flex-direction: column; min-width: 0; flex: 1; }
.v3d-et .ttl { font-size: .88rem; overflow-wrap: anywhere; }
.v3d-et .sub { font-size: .74rem; color: var(--muted); font-family: var(--f-mono); }
.v3d-et.fait { opacity: .6; }
.v3d-et.cur { border-color: var(--accent); background: var(--accent-soft); opacity: 1; }
.v3d-n { font-family: var(--f-mono); font-size: .78rem; color: var(--muted); min-width: 1.8em; }
.v3d-etat { font-size: .7rem; color: var(--muted); }
.tg-figs { display: flex; flex-direction: column; gap: 16px; }
.tg-fig { margin: 0; }
.tg-cap { font-size: .8rem; color: var(--muted); font-weight: 600; margin-bottom: 4px; }
.tg-graph { width: 100%; height: auto; display: block; overflow: visible; }
.tg-graph .tg-grille { stroke: var(--line); stroke-width: 1; }
.tg-graph .tg-zero { stroke: var(--muted); stroke-width: 1.2; }
.tg-graph .tg-axe { fill: var(--muted); font-size: 10px; font-family: var(--f-mono); }
.tg-graph .tg-lab { fill: var(--ink); font-size: 11px; }
.tg-graph .tg-pt { fill: var(--accent); stroke: var(--surface); stroke-width: 2; }
.tg-graph .tg-pt.doute { fill: var(--warn); }
.tg-graph .tg-pt.exclu { fill: none; stroke: var(--muted); stroke-dasharray: 2 2; }
.tg-graph .tg-moy { stroke: var(--ink); stroke-width: 2; stroke-linecap: round; }
.tg-graph .tg-ligne { fill: none; stroke: var(--accent); stroke-width: 2; stroke-linejoin: round; }
.tg-alertes { display: flex; flex-direction: column; gap: 8px; }
.tg-cmp td.num { text-align: right; }
.tg-cmp thead th:not(:first-child) { text-align: right; }
.tg-hist { margin-top: 8px; font-size: .84rem; color: var(--muted); }
.tg-hist summary { cursor: pointer; min-height: 32px; display: flex; align-items: center; }
.tg-hist ul { margin: 4px 0 0; padding-left: 18px; }
.tg-graph .tg-pt.tac { fill: var(--brass); }
.mic-leg { display: flex; flex-wrap: wrap; gap: 6px 14px; font-size: .78rem; margin-top: 4px; align-items: center; }
.mic-leg span { display: inline-flex; align-items: center; gap: 5px; }
.mic-pt { display: inline-block; width: 9px; height: 9px; border-radius: 50%; background: var(--accent); }
.mic-pt.tac { background: var(--brass); }
.mic-consigne { margin: 0; padding-left: 20px; font-size: .88rem; display: flex; flex-direction: column; gap: 4px; }
.mic-zone { display: flex; flex-direction: column; gap: 12px; }
.mic-jauge { position: relative; height: 14px; border-radius: 7px; background: var(--surface-2); border: 1px solid var(--line); overflow: hidden; }
.mic-niv { position: absolute; left: 0; top: 0; bottom: 50%; width: 0; background: var(--accent); transition: width .1s; }
.mic-prog { position: absolute; left: 0; top: 50%; bottom: 0; width: 0; background: var(--muted); }''')
# ---------- Timegrapher (outils/timegrapher.js, collection « mesures ») ----------
timegrapher = (base / 'timegrapher.js').read_text() + '\n' + (base / 'micro.js').read_text()
rep('const COLS = ["montres", "restaurations", "depenses", "encaissements", "taux", "photos", "identifications"];', 'const COLS = ["montres", "restaurations", "depenses", "encaissements", "taux", "photos", "identifications", "mesures"];')
rep('      else if (cur.t === "refcmp") [title, content] = viewRefComparer(cur.a, cur.b);',
    '      else if (cur.t === "refcmp") [title, content] = viewRefComparer(cur.a, cur.b);\n'
    '      else if (cur.t === "tg") [title, content] = viewTimegrapher(cur.montre);\n'
    '      else if (cur.t === "tgs") [title, content] = viewSession(cur.id);\n'
    '      else if (cur.t === "tgc") [title, content] = viewComparer(cur.montre, cur.a, cur.b);')
i = src.index('  timegrapher: { t: "Timegrapher"'); j = src.index('\n', i)
src = src[:i] + src[j+1:]
rep('function viewSpace(k) {', timegrapher + '\nfunction viewSpace(k) {')
rep('''      h("p", { class: "note", text: "Le Timegrapher arrive en phase 2 : les relevés de marche, d'amplitude et d'erreur de repère s'afficheront ici." }))''',
    '''      secHead("Dernières mesures", tgSessions().length ? h("button", { class: "btn small", type: "button", onclick: () => push({ t: "tg" }) }, "Timegrapher") : addBtn("Mesure", () => formSession({}))),
      listOrEmpty(tgSessions().sort(tgTri).slice(0, 3).map((s) => tgRow(s)), "Aucune mesure. Saisis les relevés de ton timegrapher avant et après chaque intervention."))''')
rep('''    h("section", null, secHead("Restaurations", addBtn("Ouvrir", () => formResto(m.id))),
      listOrEmpty(restos.map(restoRow), "Aucune restauration pour cette montre.")),''',
    '''    h("section", null, secHead("Restaurations", addBtn("Ouvrir", () => formResto(m.id))),
      listOrEmpty(restos.map(restoRow), "Aucune restauration pour cette montre.")),
    tgSection({ montre_id: m.id }),''')
rep('''    photoStrip("restauration", r.id, "pendant"),''', '''    tgSection({ restauration_id: r.id, montre_id: r.montre_id }),
    photoStrip("restauration", r.id, "pendant"),''')
# ---------- Académie (outils/academie.js, contenu outils/academie/academie.json, collection « academie ») ----------
import json as _json
acad_data = _json.loads((base / 'academie' / 'academie.json').read_text())
academie = 'const ACAD_DATA = ' + _json.dumps(acad_data, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/') + ';\n' + (base / 'academie.js').read_text()
rep('const COLS = ["montres", "restaurations", "depenses", "encaissements", "taux", "photos", "identifications", "mesures"];', 'const COLS = ["montres", "restaurations", "depenses", "encaissements", "taux", "photos", "identifications", "mesures", "academie"];')
rep('      else if (cur.t === "tgc") [title, content] = viewComparer(cur.montre, cur.a, cur.b);',
    '      else if (cur.t === "tgc") [title, content] = viewComparer(cur.montre, cur.a, cur.b);\n'
    '      else if (cur.t === "acad") [title, content] = viewAcademie();\n'
    '      else if (cur.t === "acadp") [title, content] = viewAcadParcours(cur.id);\n'
    '      else if (cur.t === "acadl") [title, content] = viewAcadLecon(cur.id);\n'
    '      else if (cur.t === "acadq") [title, content] = viewAcadQuiz();')
i = src.index('  academie: { t: "Académie"'); j = src.index('\n', i)
src = src[:i] + src[j+1:]
rep('function viewSpace(k) {', academie + '\nfunction viewSpace(k) {')
rep('.mic-prog {', """.ac-jauge { height: 8px; border-radius: 4px; background: var(--surface-2); overflow: hidden; margin: 10px 0 6px; }
.ac-jauge span { display: block; height: 100%; background: var(--accent); }
.ac-parc { width: 100%; text-align: left; cursor: pointer; display: flex; flex-direction: column; gap: 4px; color: inherit; font: inherit; }
.ac-parc .ttl { font-weight: 600; font-size: 1.05rem; }
.ac-parc-niv { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 4px; }
.ac-num { font-family: var(--f-mono); font-weight: 600; color: var(--accent); }
.ac-h { font-size: .74rem; text-transform: uppercase; letter-spacing: .07em; color: var(--muted); font-weight: 600; margin: 0 0 6px; }
.ac-obj { margin: 0; padding-left: 18px; display: flex; flex-direction: column; gap: 4px; font-size: .92rem; }
.ac-blocs { display: flex; flex-direction: column; gap: 14px; }
.ac-bloc { display: flex; gap: 12px; align-items: flex-start; }
.ac-bloc-n { flex: 0 0 26px; height: 26px; border-radius: 50%; background: var(--accent-soft); color: var(--accent); font-family: var(--f-mono); font-size: .8rem; font-weight: 600; display: flex; align-items: center; justify-content: center; margin-top: 2px; }
.ac-bloc-c { flex: 1; min-width: 0; }
.ac-bloc-c > p { margin: 0 0 4px; line-height: 1.55; }
.ac-srcs { font-size: .82rem; color: var(--muted); }
.ac-srcs > summary { cursor: pointer; list-style: none; display: inline-flex; align-items: center; gap: 6px; min-height: 32px; color: var(--accent); font-weight: 500; }
.ac-srcs > summary::-webkit-details-marker { display: none; }
.ac-srcs > summary svg { width: 15px; height: 15px; }
.ac-srcs-corps { display: flex; flex-direction: column; gap: 8px; padding: 6px 0 2px; }
.ac-src { border-left: 2px solid var(--line); padding: 2px 0 2px 10px; display: flex; flex-direction: column; gap: 3px; min-width: 0; }
.ac-src-t { font-weight: 600; color: var(--ink); display: flex; flex-wrap: wrap; align-items: center; gap: 6px; overflow-wrap: anywhere; }
.ac-src-x { color: var(--ink); font-style: italic; overflow-wrap: anywhere; }
.ac-src-x.mono { font-style: normal; font-family: var(--f-mono); }
.ac-src-m { display: flex; flex-wrap: wrap; gap: 4px 12px; font-size: .76rem; }
.ac-src-m a, .lien-btn { color: var(--accent); }
.lien-btn { font: inherit; background: none; border: 0; padding: 0; cursor: pointer; text-decoration: underline; }
.ac-lex td { vertical-align: top; }
.ac-lex thead th:not(:first-child) { text-align: left; }
.ac-lex-s { font-size: .72rem; color: var(--muted); }
.row.static { cursor: default; }
.ac-pc { margin-top: 8px; padding: 8px 12px; border-radius: var(--r); background: var(--surface-2); }
.ac-pc > p { margin: 0 0 2px; line-height: 1.5; font-size: .94rem; }
.ac-pc-k { font-weight: 700; color: var(--accent); }
.ac-docs { border: 1px solid var(--line); border-radius: var(--r); background: var(--surface); }
.ac-docs > summary { list-style: none; cursor: pointer; display: flex; align-items: center; gap: 8px; min-height: 44px; padding: 0 14px; font-weight: 600; color: var(--accent); }
.ac-docs > summary::-webkit-details-marker { display: none; }
.ac-docs > summary svg { width: 18px; height: 18px; }
.ac-docs .list { border: 0; border-top: 1px solid var(--line); border-radius: 0 0 var(--r) var(--r); }
.ac-prog { height: 6px; border-radius: 3px; background: var(--surface-2); overflow: hidden; margin: 6px 0 12px; }
.ac-prog span { display: block; height: 100%; background: var(--accent); transition: width .25s; }
h1.ac-q { font-size: 1.25rem; line-height: 1.35; }
.ac-opts { display: flex; flex-direction: column; gap: 8px; }
.ac-opt { display: flex; align-items: center; gap: 12px; min-height: 52px; padding: 10px 14px; border: 1px solid var(--line); border-radius: var(--r); background: var(--surface); color: var(--ink); font: inherit; text-align: left; cursor: pointer; }
.ac-opt-r { flex: 0 0 18px; height: 18px; border-radius: 50%; border: 2px solid var(--line); }
.ac-opt[aria-checked="true"] { border-color: var(--accent); background: var(--accent-soft); }
.ac-opt[aria-checked="true"] .ac-opt-r { border-color: var(--accent); background: var(--accent); box-shadow: inset 0 0 0 3px var(--surface); }
.ac-opt:disabled { cursor: default; opacity: 1; }
.ac-opt.bon { border-color: var(--ok); background: var(--ok-soft); }
.ac-opt.faux { border-color: var(--bad); background: var(--bad-soft); }
.ac-num { display: flex; align-items: center; gap: 10px; }
.ac-num-in { flex: 0 1 180px; min-width: 0; min-height: 48px; font-size: 1.2rem; font-family: var(--f-mono); padding: 0 12px; border: 1px solid var(--line); border-radius: var(--r); background: var(--surface); color: var(--ink); }
.ac-ordre { display: flex; flex-direction: column; gap: 12px; }
.ac-seq { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
.ac-seq-i { display: flex; align-items: center; gap: 10px; min-height: 46px; padding: 4px 6px 4px 12px; border: 1px solid var(--line); border-radius: var(--r); background: var(--surface); }
.ac-seq-i.bon { border-color: var(--ok); background: var(--ok-soft); }
.ac-seq-i.faux { border-color: var(--bad); background: var(--bad-soft); }
.ac-seq-n { font-family: var(--f-mono); color: var(--muted); min-width: 1.4em; }
.ac-seq-i .grow { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.ac-seq-vide { padding: 14px; border: 1px dashed var(--line); border-radius: var(--r); color: var(--muted); font-size: .88rem; text-align: center; }
.ac-reste { display: flex; flex-wrap: wrap; gap: 8px; }
.ac-reste .chip-btn { min-height: 44px; text-align: left; }
.ac-indices { display: flex; flex-direction: column; gap: 6px; }
.ac-indices .banner { margin: 0; }
.ac-corr { border-radius: var(--r); padding: 12px 14px; border: 1px solid transparent; display: flex; flex-direction: column; gap: 6px; }
.ac-corr p { margin: 0; }
.ac-corr.ok { background: var(--ok-soft); }
.ac-corr.bad { background: var(--bad-soft); }
.ac-verdict { font-weight: 700; }
.ac-corr.ok .ac-verdict { color: var(--ok); } .ac-corr.bad .ac-verdict { color: var(--bad); }
.ac-actions { margin-top: 4px; }
.mic-prog {""")
# ---------- Brocante (outils/brocante.js, contenus outils/brocante/chercher.json et recherches.json) ----------
import base64 as _b64
_BROC_IMG = {}
def _broc_photos(o):
    """Relève les photos de la brocante pour les intégrer une seule fois à la page (data URI) : elles s'affichent dès que la page est à jour, même hors ligne."""
    if isinstance(o, dict):
        for k, v in o.items():
            if k == 'fichier' and isinstance(v, str) and v.startswith('photos/') and v not in _BROC_IMG:
                _BROC_IMG[v] = 'data:image/jpeg;base64,' + _b64.b64encode((base.parent / v).read_bytes()).decode()
            else: _broc_photos(v)
    elif isinstance(o, list):
        for x in o: _broc_photos(x)
    return o
broc = ('const BROC_CHERCHER = ' + _json.dumps(_broc_photos(_json.loads((base / 'brocante' / 'chercher.json').read_text())), ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/') + ';\n'
        + 'const BROC_COTES = ' + _json.dumps(_broc_photos(_json.loads((base / 'brocante' / 'recherches.json').read_text())), ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/') + ';\n'
        + 'const BROC_IMG = ' + _json.dumps(_BROC_IMG) + ';\n'
        + (base / 'brocante.js').read_text())
rep('      else if (cur.t === "acadq") [title, content] = viewAcadQuiz();',
    '      else if (cur.t === "acadq") [title, content] = viewAcadQuiz();\n'
    '      else if (cur.t === "broc") [title, content] = viewBrocChercher();\n'
    '      else if (cur.t === "broccotes") [title, content] = viewBrocCotes();')
rep('function viewSpace(k) {', broc + '\nfunction viewSpace(k) {')
rep('.mic-prog {', """.broc-cands { display: flex; flex-direction: column; gap: 12px; }
.broc-prio-h { display: flex; align-items: flex-start; gap: 10px; }
.broc-prio-n { flex: 0 0 30px; height: 30px; border-radius: 50%; background: var(--accent); color: #fff; font-family: var(--f-mono); font-weight: 700; display: flex; align-items: center; justify-content: center; }
.broc-nom { font-size: 1.2rem !important; }
.broc-photo { margin: 4px 0; }
.broc-photo img { width: 100%; max-height: 300px; object-fit: contain; background: var(--surface-2); border-radius: var(--r); display: block; }
.broc-photo figcaption { font-size: .74rem; color: var(--muted); margin-top: 4px; display: flex; flex-direction: column; gap: 2px; overflow-wrap: anywhere; }
.broc-photo figcaption a { color: var(--accent); }
.broc-photo .linklike { background: none; border: 0; padding: 0; font: inherit; color: var(--accent); text-decoration: underline; cursor: pointer; }
.broc-leg { color: var(--ink); }
.broc-sansphoto { margin: 4px 0; padding: 12px; border: 1px dashed var(--line); border-radius: var(--r); font-size: .84rem; color: var(--muted); }
.broc-reperes { background: var(--surface-2); border-radius: var(--r); padding: 10px 12px; }
.broc-reperes ol { margin: 4px 0 0; padding-left: 20px; display: flex; flex-direction: column; gap: 6px; font-size: .92rem; }
.broc-reperes li > span { font-weight: 600; }
.broc-google { margin: 2px 0 4px; }
.broc-car { position: relative; margin: 4px 0; }
.broc-car-piste { display: flex; overflow-x: auto; scroll-snap-type: x mandatory; gap: 0; scrollbar-width: none; }
.broc-car-piste::-webkit-scrollbar { display: none; }
.broc-car-piste > .broc-photo { flex: 0 0 100%; scroll-snap-align: start; margin: 0; position: relative; min-width: 0; }
.broc-car-piste .broc-photo img { height: 260px; max-height: none; }
.broc-car-tag { position: absolute; top: 6px; left: 6px; background: rgba(0,0,0,.6); color: #fff; font-size: .72rem; padding: 2px 8px; border-radius: 999px; z-index: 1; }
.broc-car-n { position: absolute; top: 6px; right: 6px; background: rgba(0,0,0,.6); color: #fff; font-size: .72rem; padding: 2px 8px; border-radius: 999px; }
.broc-mes { margin: 4px 0 8px; display: grid; gap: 6px; }
.broc-mes .btn { justify-self: start; }
a.btn { text-decoration: none; }
.broc-regles { display: flex; flex-wrap: wrap; gap: 6px; margin: 2px 0 4px; }
.broc-cand { display: flex; flex-direction: column; gap: 6px; }
.broc-cand h3 { margin: 0; font-size: 1.05rem; line-height: 1.3; }
.broc-cand > p { margin: 0; }
.broc-appli { border-top: 1px solid var(--line); padding-top: 10px; margin-top: 4px; }
.broc-appli p { margin: 0 0 8px; }
.broc-pt { align-items: flex-start; }
.broc-pt .ttl { white-space: normal; }
.row.static .ttl, .row.static .sub { white-space: normal; overflow-wrap: anywhere; }
.broc-rang { flex: 0 0 28px; font-family: var(--f-mono); font-weight: 600; color: var(--accent); align-self: flex-start; padding-top: 2px; }
.broc-prix { display: flex; flex-direction: column; gap: 2px; padding: 8px 0; border-top: 1px dashed var(--line); }
.broc-prix:first-of-type { border-top: 0; }
.broc-prix-l { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.broc-montant { font-family: var(--f-mono); font-weight: 600; }
.broc-prix .sub { font-size: .8rem; color: var(--muted); overflow-wrap: anywhere; }
.broc-prix a { color: var(--accent); }
.broc-srcs { margin: 0 0 8px; padding-left: 18px; display: flex; flex-direction: column; gap: 6px; font-size: .86rem; }
.broc-srcs a { color: var(--accent); }
.mic-prog {""")
# ---------- Lots de montres Leboncoin (outils/lots.js) ----------
rep('const COLS = ["montres", "restaurations", "depenses", "encaissements", "taux", "photos", "identifications", "mesures", "academie"];', 'const COLS = ["montres", "restaurations", "depenses", "encaissements", "taux", "photos", "identifications", "mesures", "academie", "lots"];')
rep('      else if (cur.t === "broccotes") [title, content] = viewBrocCotes();',
    '      else if (cur.t === "broccotes") [title, content] = viewBrocCotes();\n'
    '      else if (cur.t === "lots") [title, content] = viewLots();\n'
    '      else if (cur.t === "lot") [title, content] = viewLot(cur.id);')
rep('function viewSpace(k) {', 'const LOT_COTES = ' + _json.dumps(_json.loads((base / 'brocante' / 'cotes.json').read_text()), ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/') + ';\n' + (base / 'lots.js').read_text() + '\nfunction viewSpace(k) {')
rep('.mic-prog {', """.lot-chips { display: flex; flex-wrap: wrap; gap: 6px; }
.lot-verdict { display: flex; flex-direction: column; gap: 10px; }
.lot-verdict-l { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
.pill.big { font-size: 1rem; padding: 6px 14px; font-weight: 700; }
.lot-ul { margin: 4px 0 0; padding-left: 20px; display: flex; flex-direction: column; gap: 4px; }
.lot-repere { background: var(--surface-2); border-radius: var(--r); padding: 10px 12px; display: flex; flex-direction: column; gap: 4px; }
.lot-repere .btn { align-self: flex-start; margin-top: 4px; }
.lot-retour { position: sticky; top: 0; z-index: 5; background: var(--accent-soft); border-radius: var(--r); padding: 12px; margin-bottom: 12px; display: flex; flex-direction: column; gap: 8px; box-shadow: 0 2px 8px rgba(0,0,0,.08); }
.lot-crop { width: 100%; max-height: 280px; object-fit: contain; background: var(--surface-2); border-radius: var(--r); display: block; }
.lot-vues { display: grid; gap: 6px; }
.linklike { background: none; border: 0; padding: 0; font: inherit; color: var(--accent); text-decoration: underline; cursor: pointer; }
.lot-vues.multi { grid-template-columns: 1fr 1fr; }
.lot-vues figure { margin: 0; }
.lot-vues.multi .lot-crop { height: 150px; }
.lot-vues figcaption { font-size: .72rem; color: var(--muted); margin-top: 2px; }
.lot-plan { margin: 0 0 12px; }
.lot-plan-img { position: relative; line-height: 0; }
.lot-plan-img img { width: 100%; border-radius: var(--r); display: block; }
.lot-cadre { position: absolute; border: 2px solid var(--muted); border-radius: 4px; box-sizing: border-box; text-decoration: none; }
.lot-cadre.ok { border-color: var(--ok); } .lot-cadre.bad { border-color: var(--bad); } .lot-cadre.warn { border-color: var(--warn); } .lot-cadre.accent { border-color: var(--accent); }
.lot-cadre span { position: absolute; top: -2px; left: -2px; min-width: 20px; height: 20px; padding: 0 4px; line-height: 20px; font-size: .72rem; font-weight: 700; text-align: center; color: #fff; background: rgba(0,0,0,.7); border-radius: 4px 0 4px 0; }
.lot-plan figcaption { margin-top: 4px; line-height: 1.4; }
.mic-prog {""")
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

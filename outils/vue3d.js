/* ---------- Vue éclatée en 3D (schéma illustratif) ----------
   Présentation inspirée de la vue 3D de calibremovements.com : orbite au doigt, éclaté réglable,
   démontage couche par couche, retournement côté cadran, plateau des pièces retirées.
   Honnêteté : c'est un SCHÉMA GÉNÉRIQUE. Forme, nombre et position des pièces ne sont pas ceux du
   calibre. Seuls viennent des sources : le type de remontage (choix du schéma : automatique, manuel,
   quartz), la présence d'une date (fonctions), et le rapport hauteur / diamètre (épaisseur de la pile).
   Sans ces valeurs, le schéma le dit et prend un mouvement manuel sans date. Rendu en CSS 3D : aucune
   bibliothèque, fonctionne hors ligne. */
const V3D_COUL = { platine: "#B9BEC4", pont: "#C9CDD2", laiton: "#C9A75A", acier: "#8E959D", rubis: "#B0283A", or: "#D2B160", vert: "#3F7D4E", noir: "#2A2F36" };
function v3dRoue(cx, cy, r, dents, coul) {
  const n = dents || Math.max(12, Math.round(r * 1.6)), pts = [];
  for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * Math.PI * 2, rr = i % 2 ? r : r - Math.max(1.2, r * 0.08); pts.push((cx + rr * Math.cos(a)).toFixed(1) + "," + (cy + rr * Math.sin(a)).toFixed(1)); }
  const bras = [0, 1, 2, 3].map((k) => { const a = k * Math.PI / 2 + 0.4; return `<line x1="${cx}" y1="${cy}" x2="${(cx + r * 0.72 * Math.cos(a)).toFixed(1)}" y2="${(cy + r * 0.72 * Math.sin(a)).toFixed(1)}" stroke="rgba(0,0,0,.25)" stroke-width="${Math.max(1, r * 0.12).toFixed(1)}"/>`; }).join("");
  return `<polygon points="${pts.join(" ")}" fill="${coul || V3D_COUL.laiton}" stroke="rgba(0,0,0,.35)" stroke-width=".6"/>${r > 10 ? `<circle cx="${cx}" cy="${cy}" r="${(r * 0.72).toFixed(1)}" fill="rgba(0,0,0,.18)"/>` + bras : ""}<circle cx="${cx}" cy="${cy}" r="${Math.max(1.6, r * 0.14).toFixed(1)}" fill="${V3D_COUL.acier}"/>`;
}
const v3dRubis = (pts) => pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.6" fill="${V3D_COUL.rubis}" stroke="#fff" stroke-opacity=".5" stroke-width=".6"/>`).join("");
const v3dVis = (pts) => pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.2" fill="#5E7EA8"/><line x1="${x - 2.4}" y1="${y}" x2="${x + 2.4}" y2="${y}" stroke="#20324A" stroke-width="1"/>`).join("");
/* Pièces du schéma, du fond (côté cadran) vers le dessus (côté fond de boîte). cote : "cadran" | "mouvement". */
function v3dPieces(type, date) {
  const P = [];
  if (date) P.push({ id: "quantieme", nom: "Disque de quantième (date)", cote: "cadran",
    svg: `<circle cx="100" cy="100" r="93" fill="#EDEBE4" stroke="#999" stroke-width="1"/><circle cx="100" cy="100" r="76" fill="var(--v3d-fond)"/>` + Array.from({ length: 31 }, (_, i) => { const a = i / 31 * Math.PI * 2; return `<text x="${(100 + 85 * Math.cos(a)).toFixed(1)}" y="${(100 + 85 * Math.sin(a) + 2.5).toFixed(1)}" font-size="6.5" text-anchor="middle" fill="#333" font-family="sans-serif">${i + 1}</text>`; }).join("") });
  P.push({ id: "minuterie", nom: type === "quartz" ? "Minuterie (roues des aiguilles)" : "Remontoir, mise à l'heure et minuterie", cote: "cadran",
    svg: v3dRoue(100, 100, 14, 24, V3D_COUL.laiton) + v3dRoue(122, 112, 9, 16, V3D_COUL.laiton) + (type === "quartz" ? "" : v3dRoue(170, 100, 10, 16, V3D_COUL.acier) + v3dRoue(152, 88, 8, 14, V3D_COUL.acier) + `<rect x="150" y="97" width="48" height="6" rx="3" fill="${V3D_COUL.acier}"/><path d="M135 120 L165 112 L168 120 L138 128 Z" fill="${V3D_COUL.acier}" opacity=".9"/>`) });
  P.push({ id: "platine", nom: "Platine (plaque de base)", cote: "base",
    svg: `<circle cx="100" cy="100" r="95" fill="${V3D_COUL.platine}" stroke="rgba(0,0,0,.35)" stroke-width="1"/>` +
      Array.from({ length: 40 }, (_, i) => `<circle cx="${30 + (i % 8) * 20}" cy="${40 + Math.floor(i / 8) * 30}" r="7" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="1"/>`).join("") +
      `<rect x="186" y="96" width="12" height="8" fill="var(--v3d-fond)"/>` + v3dRubis([[100, 100], [70, 85], [125, 80], [148, 100], [150, 124], [140, 130]]) });
  if (type === "quartz") {
    P.push({ id: "rouage", nom: "Rouage", cote: "mouvement", svg: v3dRoue(100, 100, 22, 40) + v3dRoue(126, 78, 14, 28) + v3dRoue(80, 128, 11, 22) });
    P.push({ id: "moteur", nom: "Moteur pas à pas (bobine, stator, rotor)", cote: "mouvement",
      svg: `<rect x="30" y="60" width="62" height="20" rx="6" fill="#B06A2C" stroke="#5a3a1a"/><path d="M92 62 h24 v34 h-24 z" fill="${V3D_COUL.acier}"/><circle cx="104" cy="104" r="9" fill="${V3D_COUL.noir}"/>` });
    P.push({ id: "circuit", nom: "Circuit électronique et quartz", cote: "mouvement",
      svg: `<path d="M120 40 h50 a95 95 0 0 1 20 50 v20 h-70 z" fill="${V3D_COUL.vert}" stroke="#20402a"/><rect x="132" y="58" width="22" height="8" rx="4" fill="#C8CCD0"/><rect x="160" y="80" width="14" height="14" fill="${V3D_COUL.noir}"/>` });
    P.push({ id: "pile", nom: "Pile", cote: "mouvement", svg: `<circle cx="78" cy="132" r="34" fill="#C8CCD0" stroke="#777" stroke-width="1.5"/><circle cx="78" cy="132" r="26" fill="none" stroke="#999"/><text x="78" y="136" font-size="10" text-anchor="middle" fill="#555" font-family="sans-serif">+</text>` });
    return P;
  }
  P.push({ id: "barillet", nom: "Barillet (ressort moteur)", cote: "mouvement", svg: v3dRoue(70, 85, 33, 60) + `<circle cx="70" cy="85" r="27" fill="${V3D_COUL.laiton}" stroke="rgba(0,0,0,.35)"/><path d="M70 85 m-4 0 a4 4 0 1 1 8 0 a8 8 0 1 1 -16 0 a12 12 0 1 1 24 0 a16 16 0 1 1 -32 0 a20 20 0 1 1 40 0" fill="none" stroke="rgba(0,0,0,.35)" stroke-width="1.2"/>` });
  P.push({ id: "rouage", nom: "Rouage (roues de centre, moyenne, seconde)", cote: "mouvement", svg: v3dRoue(100, 100, 24, 64) + v3dRoue(125, 78, 17, 48) + v3dRoue(146, 100, 13, 40) });
  P.push({ id: "echappement", nom: "Échappement (roue d'échappement et ancre)", cote: "mouvement",
    svg: v3dRoue(152, 122, 9, 15, V3D_COUL.acier) + `<path d="M150 133 L160 140 L146 150 L141 146 Z" fill="${V3D_COUL.acier}"/><path d="M146 142 L136 132" stroke="${V3D_COUL.acier}" stroke-width="3"/>` + v3dRubis([[158, 141], [147, 147]]) });
  P.push({ id: "ponts", nom: type === "automatique" ? "Pont de barillet et pont de rouage" : "Pont de barillet et pont de rouage (côtes)", cote: "mouvement",
    svg: `<defs><clipPath id="__ID__-ponts"><path d="M14 70 A95 95 0 0 1 75 7 L120 40 L95 112 L40 120 Z"/><path d="M105 60 L170 52 A95 95 0 0 1 188 110 L150 108 L110 118 Z"/></clipPath></defs><path d="M14 70 A95 95 0 0 1 75 7 L120 40 L95 112 L40 120 Z" fill="${V3D_COUL.pont}" stroke="rgba(0,0,0,.35)"/><path d="M105 60 L170 52 A95 95 0 0 1 188 110 L150 108 L110 118 Z" fill="${V3D_COUL.pont}" stroke="rgba(0,0,0,.35)"/>` +
      `<g clip-path="url(#__ID__-ponts)">` + Array.from({ length: 12 }, (_, i) => `<line x1="${i * 20}" y1="0" x2="${i * 20 - 40}" y2="200" stroke="rgba(255,255,255,.4)" stroke-width="5"/>`).join("") + `</g>` +
      v3dRubis([[70, 85], [100, 100], [125, 78], [146, 100]]) + v3dVis([[40, 60], [90, 40], [60, 110], [130, 66], [170, 98]]) });
  P.push({ id: "balancier", nom: "Balancier-spiral et coq", cote: "mouvement",
    svg: `<circle cx="140" cy="140" r="25" fill="none" stroke="${V3D_COUL.or}" stroke-width="4"/><path d="M140 140 m-3 0 a3 3 0 1 1 6 0 a6 6 0 1 1 -12 0 a9 9 0 1 1 18 0 a12 12 0 1 1 -24 0 a15 15 0 1 1 30 0" fill="none" stroke="#3B5D8F" stroke-width=".9"/><line x1="115" y1="140" x2="165" y2="140" stroke="${V3D_COUL.or}" stroke-width="2.5"/>` +
      `<path d="M140 140 L176 172 L190 150 L162 128 Z" fill="${V3D_COUL.pont}" stroke="rgba(0,0,0,.35)"/>` + v3dRubis([[140, 140]]) + v3dVis([[178, 156]]) });
  if (type === "automatique") {
    P.push({ id: "automatique", nom: "Mécanisme automatique (pont et roues d'inverseur)", cote: "mouvement",
      svg: `<path d="M40 40 L160 40 L170 70 L100 100 L30 70 Z" fill="${V3D_COUL.pont}" stroke="rgba(0,0,0,.35)"/>` + v3dRoue(70, 58, 11, 22, V3D_COUL.acier) + v3dRoue(128, 58, 11, 22, V3D_COUL.acier) + v3dVis([[48, 50], [152, 50]]) });
    P.push({ id: "rotor", nom: "Masse oscillante (rotor)", cote: "mouvement",
      svg: `<path d="M5 100 A95 95 0 0 1 195 100 L120 100 A20 20 0 0 0 80 100 Z" fill="${V3D_COUL.or}" stroke="rgba(0,0,0,.4)"/><circle cx="100" cy="100" r="14" fill="${V3D_COUL.acier}"/>` + v3dVis([[100, 100]]) +
        `<path d="M25 92 A78 78 0 0 1 175 92" fill="none" stroke="rgba(0,0,0,.15)" stroke-width="10"/>` });
  }
  return P;
}
/* Séquence : étapes de la notice du fabricant quand le référentiel en a une (c.montage), sinon l'empilement du schéma.
   Chaque étape : nom, sous-titre, groupe, couche du schéma qui disparaît quand l'étape est démontée. */
function v3dSequence(c, pieces) {
  if (c.montage) return { source: "notice", etapes: c.montage.groupes.flatMap((g, gi) => g.etapes.map((e) => ({
    nom: e.nom, sous: "Pos. " + e.pos, groupe: g.titre, gi, pages: g.pages, couche: e.couche || null }))) };
  const mvt = pieces.filter((p) => p.cote === "mouvement"), cad = pieces.filter((p) => p.cote === "cadran").reverse();
  // montage du schéma : côté cadran d'abord (de la platine vers l'extérieur), puis côté mouvement
  return { source: "schema", etapes: [...cad.reverse(), ...mvt].map((p) => ({ nom: p.nom, sous: "", groupe: p.cote === "cadran" ? "Côté cadran" : "Côté mouvement", gi: p.cote === "cadran" ? 0 : 1, couche: p.id })) };
}

/* Schéma pièce par pièce pour les calibres dont la notice donne l'ordre de montage : une pièce dessinée
   par étape. La forme vient du nom imprimé dans la notice (roue, pont, vis, ressort…), la place et la
   taille sont schématiques (réparties sur la platine), le côté (cadran ou mouvement) suit le titre du
   sous-ensemble. Rien de tout cela ne reproduit la géométrie du calibre. */
const V3D_FORMES = [
  ["platine", /^(platine|main plate)/i],
  ["vis", /^(vis\b|countersunk|cylindrical head screw|.*\bscrew\b)/i],
  ["rotor", /^(masse oscillante|oscillating weight)/i],
  ["balancier", /^(balancier|timed balance|balance with)/i],
  ["barillet", /^(barillet|movement barrel|barrel complete|mainspring barrel)/i],
  ["ancre", /^(ancre|pallet fork)/i],
  ["anneau", /^(indicateur|disque|date indicator|date disc|day|cercle|enlargement)/i],
  ["tige", /^(tige|winding stem|setting stem)/i],
  ["pont", /^(pont|bâti|planche|plaque|support|bague|bridge|.*\bbridge\b|framework|.*\bplate\b|dial support)/i],
  ["ressort", /^(ressort|sautoir|cliquet|.*\bspring\b|.*\bjumper\b|click)/i],
  ["levier", /^(levier|bascule|tirette|correcteur|commande|.*\blever\b|yoke|.*\bcorrector\b|verrou|stop)/i],
  ["chaussee", /^(chaussée|cannon pinion)/i],
  ["pignon", /^(pignon|.*\bpinion$|sliding pinion|winding pinion)/i],
  ["grande", /^(rochet|roue de couronne|roue de centre|ratchet|crown wheel|center wheel)/i],
  ["roue", /^(roue|renvoi|.*\bwheel\b)/i],
];
const V3D_CADRAN = /mise à l|handsetting|calendrier|quantième|date|heure universelle|wheel train|^montage du (module )?rouage$|hand-winding/i;
function v3dForme(nom) { return (V3D_FORMES.find(([, rx]) => rx.test(nom)) || ["piece"])[0]; }
function v3dPiecesNotice(m) {
  const P = [], tailles = { roue: 12, grande: 17, pignon: 6, chaussee: 9, pont: 26, ressort: 14, levier: 15, barillet: 27, balancier: 22, ancre: 10, piece: 7 };
  let kMvt = 0, kCad = 0, place = 0, dernier = { x: 100, y: 100, r: 10 };
  m.groupes.forEach((g) => g.etapes.forEach((e) => {
    const f = v3dForme(e.nom), i = P.length;
    const cote = f === "platine" ? "base" : V3D_CADRAN.test(g.titre) ? "cadran" : "mouvement";
    const z = cote === "base" ? 0 : cote === "cadran" ? -(++kCad) : ++kMvt;
    let svg, cx = 100, cy = 100;
    const r = tailles[f] || 8;
    if (!["platine", "rotor", "anneau", "tige", "vis"].includes(f)) {
      // répartition schématique : angle d'or, rayon borné pour rester sur la platine
      const a = (place++) * 2.39996, d = Math.min(92 - r, 18 + ((place * 23) % 60));
      cx = 100 + d * Math.cos(a); cy = 100 + d * Math.sin(a);
    }
    const id = "p" + i;
    if (f === "platine") svg = `<circle cx="100" cy="100" r="95" fill="${V3D_COUL.platine}" stroke="rgba(0,0,0,.35)"/>` + Array.from({ length: 40 }, (_, j) => `<circle cx="${30 + (j % 8) * 20}" cy="${40 + Math.floor(j / 8) * 30}" r="7" fill="none" stroke="rgba(255,255,255,.35)"/>`).join("") + `<rect x="186" y="96" width="12" height="8" fill="var(--v3d-fond)"/>`;
    else if (f === "rotor") svg = `<path d="M5 100 A95 95 0 0 1 195 100 L120 100 A20 20 0 0 0 80 100 Z" fill="${V3D_COUL.or}" stroke="rgba(0,0,0,.4)"/><circle cx="100" cy="100" r="14" fill="${V3D_COUL.acier}"/>`;
    else if (f === "anneau") svg = `<path d="M100 7 a93 93 0 1 1 -0.1 0 Z M100 24 a76 76 0 1 0 0.1 0 Z" fill="#EDEBE4" fill-rule="evenodd" stroke="#999"/>`;
    else if (f === "tige") { svg = `<rect x="150" y="97" width="58" height="6" rx="3" fill="${V3D_COUL.acier}"/>`; cx = 180; cy = 100; }
    else if (f === "vis") {
      const q = Number((e.nom.match(/\((\d+)x/) || [])[1]) || 1;
      svg = Array.from({ length: Math.min(q, 6) }, (_, j) => { const a = j * 2 * Math.PI / Math.min(q, 6) + 0.6, x = dernier.x + (dernier.r + 5) * Math.cos(a), y = dernier.y + (dernier.r + 5) * Math.sin(a);
        return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.4" fill="#5E7EA8" stroke="#20324A" stroke-width=".6"/><line x1="${(x - 2.4).toFixed(1)}" y1="${y.toFixed(1)}" x2="${(x + 2.4).toFixed(1)}" y2="${y.toFixed(1)}" stroke="#20324A" stroke-width="1"/>`; }).join("");
      cx = dernier.x; cy = dernier.y;
    }
    else if (["roue", "grande", "pignon", "chaussee"].includes(f)) svg = v3dRoue(cx, cy, r, null, f === "grande" && /rochet|ratchet|couronne|crown/i.test(e.nom) ? V3D_COUL.acier : V3D_COUL.laiton) + (f === "chaussee" ? `<circle cx="${cx}" cy="${cy}" r="${r * 0.45}" fill="${V3D_COUL.acier}"/>` : "");
    else if (f === "barillet") svg = v3dRoue(cx, cy, r, 60) + `<circle cx="${cx}" cy="${cy}" r="${r - 4}" fill="${V3D_COUL.laiton}" stroke="rgba(0,0,0,.3)"/><circle cx="${cx}" cy="${cy}" r="5" fill="${V3D_COUL.acier}"/>`;
    else if (f === "balancier") svg = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${V3D_COUL.or}" stroke-width="4"/><line x1="${cx - r}" y1="${cy}" x2="${cx + r}" y2="${cy}" stroke="${V3D_COUL.or}" stroke-width="2.5"/><path d="M${cx} ${cy} m-3 0 a3 3 0 1 1 6 0 a6 6 0 1 1 -12 0 a9 9 0 1 1 18 0 a12 12 0 1 1 -24 0" fill="none" stroke="#3B5D8F" stroke-width=".9"/>`;
    else if (f === "ancre") svg = `<path d="M${cx - 8} ${cy - 6} L${cx + 8} ${cy - 6} L${cx + 2} ${cy + 10} L${cx - 2} ${cy + 10} Z" fill="${V3D_COUL.acier}"/>` + v3dRubis([[cx - 7, cy - 6], [cx + 7, cy - 6]]);
    else if (f === "pont") { const a = Math.atan2(cy - 100, cx - 100) * 180 / Math.PI; svg = `<g transform="rotate(${a.toFixed(0)} ${cx.toFixed(1)} ${cy.toFixed(1)})"><path d="M${cx - r} ${cy - r * 0.45} Q${cx} ${cy - r * 0.8} ${cx + r} ${cy - r * 0.45} L${cx + r * 0.7} ${cy + r * 0.5} L${cx - r * 0.7} ${cy + r * 0.5} Z" fill="${V3D_COUL.pont}" stroke="rgba(0,0,0,.35)"/></g>` + v3dRubis([[cx, cy]]); }
    else if (f === "ressort") svg = `<path d="M${cx - r} ${cy} q${r / 2} ${-r} ${r} 0 t${r} 0" fill="none" stroke="${V3D_COUL.acier}" stroke-width="2.6" stroke-linecap="round"/>`;
    else if (f === "levier") svg = `<path d="M${cx - r} ${cy - 3} L${cx + r} ${cy - 5} L${cx + r} ${cy + 3} L${cx - r} ${cy + 4} Z" fill="${V3D_COUL.acier}"/><circle cx="${cx - r + 4}" cy="${cy}" r="2" fill="var(--v3d-fond)"/>`;
    else svg = `<rect x="${cx - r}" y="${cy - r / 2}" width="${2 * r}" height="${r}" rx="2" fill="${V3D_COUL.acier}"/>`;
    if (f !== "vis") dernier = { x: cx, y: cy, r: f === "platine" || f === "rotor" || f === "anneau" ? 20 : r };
    P.push({ id, nom: e.nom, cote, z, svg, forme: f });
  }));
  return P;
}

/* État par calibre : éclaté, angles, mode (démontage ou montage), nombre d'étapes faites, côté visible. */
const V3D = {};
let v3dSeq = 0;
function refVue3D(cid, appel) {
  const c = REF.data.calibres[cid];
  const rem = refPremier(c, "remontage"), fon = refPremier(c, "fonctions"), dia = refPremier(c, "diametre_mm"), hau = refPremier(c, "hauteur_mm");
  const type = rem && ["automatique", "manuel", "quartz"].includes(rem.v) ? rem.v : "manuel";
  const date = !!(fon && /date|quantième|calendrier/i.test(String(fon.v)));
  const parPiece = !!c.montage;
  const pieces = parPiece ? v3dPiecesNotice(c.montage) : v3dPieces(type, date).map((p, i, a) => ({ ...p, z: i - a.findIndex((x) => x.cote === "base") }));
  const seq = v3dSequence(c, pieces);
  if (parPiece) seq.etapes.forEach((e, i) => { e.couche = pieces[i].cote === "base" ? null : pieces[i].id; });
  const montage = seq.etapes, demontage = [...montage].reverse(), N = montage.length;
  const st = V3D[cid] = V3D[cid] || { ecl: 0.35, rx: 55, rz: -25, mode: "demontage", n: 0, cadran: false, sel: null, q: "", filtre: "" };
  const ordre = () => st.mode === "demontage" ? demontage : montage;
  // étapes « retirées » : en démontage, celles déjà faites ; en montage, celles pas encore faites
  const retirees = () => st.mode === "demontage" ? demontage.slice(0, st.n) : montage.slice(st.n);
  const coteDe = (id) => (pieces.find((p) => p.id === id) || {}).cote;
  const ratio = dia && hau && typeof dia.v === "number" && typeof hau.v === "number" ? hau.v / dia.v : null;
  const scene = h("div", { class: "v3d-scene", "aria-label": "Schéma 3D, faites glisser pour tourner" });
  const obj = h("div", { class: "v3d-obj" });
  scene.append(obj);
  const uid = "v3d" + (++v3dSeq);
  const couches = pieces.map((p) => {
    const el = h("div", { class: "v3d-couche", "data-id": p.id, title: p.nom });
    el.innerHTML = `<svg viewBox="0 0 200 200" aria-hidden="true">${p.svg.replace(/__ID__/g, uid)}</svg>`;
    obj.append(el);
    return el;
  });
  const legende = h("p", { class: "v3d-leg" });
  const compteur = h("span", { class: "v3d-cpt" });
  const liste = h("ol", { class: "v3d-liste" });
  const maj = () => {
    const zmax = Math.max(1, ...pieces.map((p) => p.z)) - Math.min(0, ...pieces.map((p) => p.z));
    const T = scene.clientWidth || 300, ep = (ratio || 1 / 6) * T * 0.62, pas = ep / (zmax + 1), gap = st.ecl * T * (parPiece ? 0.9 / zmax : 0.13);
    obj.style.transform = `rotateX(${st.rx}deg) rotateZ(${st.rz}deg)` + (st.cadran ? " rotateY(180deg)" : "");
    const out = new Set(retirees().map((e) => e.couche).filter(Boolean));
    const suivant = ordre()[st.n]; // pièce à retirer ou à poser : mise en évidence
    const zs = pieces.map((p) => p.z * (pas + gap));
    const vis = zs.filter((z, i) => !out.has(pieces[i].id));
    const mil = vis.length ? (Math.min(...vis) + Math.max(...vis)) / 2 : 0;
    pieces.forEach((p, i) => {
      const k = p.z, fantome = st.mode === "montage" && !!suivant && suivant.couche === p.id, o = out.has(p.id) && !fantome, el = couches[i];
      el.style.transform = `translateZ(${(o ? zs[i] + Math.sign(k || 1) * T * 1.2 : zs[i]) - mil}px)`;
      el.style.opacity = o ? "0" : fantome ? "0.45" : "1";
      el.style.pointerEvents = o ? "none" : "";
      el.classList.toggle("sel", st.sel === p.id);
      el.classList.toggle("cur", !!suivant && suivant.couche === p.id);
    });
    compteur.textContent = `${st.n} / ${N}`;
    const sel = pieces.find((x) => x.id === st.sel), suiv = ordre()[st.n];
    legende.textContent = sel ? sel.nom + " (schéma)" : suiv ? (st.mode === "demontage" ? "À retirer : " : "À poser : ") + suiv.nom + (suiv.sous ? " · " + suiv.sous : "")
      : st.mode === "demontage" ? "Démontage terminé : il reste la platine." : "Montage terminé.";
    majListe();
  };
  const aller = (n) => {
    st.n = Math.max(0, Math.min(N, n)); st.sel = null;
    // le schéma se retourne quand l'étape suivante (ou la dernière faite) touche une pièce côté cadran
    const e = ordre()[st.n] || ordre()[st.n - 1];
    if (e && e.couche && coteDe(e.couche) !== "base") st.cadran = coteDe(e.couche) === "cadran";
    if (st.ecl < 0.2) { st.ecl = 0.35; syncEcl(); }
    maj();
  };
  // orbite au doigt ou à la souris
  let drag = null, bouge = false;
  scene.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, y: e.clientY, rx: st.rx, rz: st.rz }; bouge = false; scene.setPointerCapture(e.pointerId); });
  scene.addEventListener("pointermove", (e) => { if (!drag) return; if (Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) > 4) bouge = true; st.rz = drag.rz + (e.clientX - drag.x) * 0.5; st.rx = Math.max(0, Math.min(88, drag.rx - (e.clientY - drag.y) * 0.4)); maj(); });
  const fin = (e) => {
    if (drag && !bouge) { const el = document.elementsFromPoint(e.clientX, e.clientY).find((x) => x.classList && x.classList.contains("v3d-couche") && x.style.opacity !== "0"); if (el) { st.sel = st.sel === el.dataset.id ? null : el.dataset.id; maj(); } }
    drag = null;
  };
  scene.addEventListener("pointerup", fin); scene.addEventListener("pointercancel", () => { drag = null; });
  const ecl = h("input", { type: "range", min: "0", max: "100", value: String(Math.round(st.ecl * 100)), "aria-label": "Éclaté" });
  const eclVal = h("span", { class: "mono" });
  const syncEcl = () => { ecl.value = String(Math.round(st.ecl * 100)); eclVal.textContent = ecl.value + " %"; };
  ecl.addEventListener("input", () => { st.ecl = Number(ecl.value) / 100; syncEcl(); maj(); });
  syncEcl();
  const vue = (rx, rz) => () => { st.rx = rx; st.rz = rz; maj(); };
  const b = (txt, fn, cls) => h("button", { type: "button", class: "chip-btn" + (cls ? " " + cls : ""), onclick: fn }, txt);
  const modeB = (m, l) => h("button", { type: "button", role: "tab", class: "cal-choix-b v3d-mode", "aria-selected": st.mode === m ? "true" : "false", onclick: () => { if (st.mode !== m) { st.mode = m; st.n = 0; st.cadran = false; render(false); } } }, l);
  // Séquence illustrée : liste des étapes, recherche, filtre posées / retirées
  const q = h("input", { class: "search", type: "search", placeholder: "Chercher dans la séquence (pont, roue, 31…)", value: st.q, "aria-label": "Chercher dans la séquence" });
  q.addEventListener("input", () => { st.q = q.value; majListe(); });
  const filtres = h("div", { class: "cal-filtres", role: "group", "aria-label": "Afficher" }, [["", "Toutes"], ["posee", "Posées"], ["retiree", "Retirées"]].map(([v, l]) =>
    h("button", { type: "button", class: "chip-btn", "aria-pressed": st.filtre === v ? "true" : "false", onclick: () => { st.filtre = v; render(false); } }, l)));
  function majListe() {
    const r = new Set(retirees()), qq = st.q.trim().toLowerCase();
    let gPrec = null;
    const items = [];
    ordre().forEach((e, i) => {
      const etat = r.has(e) ? "retiree" : "posee";
      if (st.filtre && st.filtre !== etat) return;
      if (qq && !(e.nom + " " + e.sous + " " + e.groupe).toLowerCase().includes(qq)) return;
      if (e.groupe !== gPrec) { gPrec = e.groupe; items.push(h("li", { class: "v3d-grp" }, e.groupe, e.pages ? h("span", { class: "v3d-pg", text: " · notice p. " + e.pages.join("–") }) : null)); }
      items.push(h("li", null, h("button", { type: "button", class: "v3d-et" + (i === st.n ? " cur" : "") + (i < st.n ? " fait" : ""), onclick: () => aller(i + 1) },
        h("span", { class: "v3d-n", text: i + 1 }), h("span", { class: "grow" }, h("span", { class: "ttl", text: e.nom }), e.sous ? h("span", { class: "sub", text: e.sous }) : null),
        h("span", { class: "v3d-etat", text: etat === "retiree" ? "retirée" : "posée" }))));
    });
    liste.replaceChildren(...(items.length ? items : [h("li", { class: "empty", text: "Aucune étape ne correspond." })]));
    // garde l'étape en cours visible dans la liste, sans faire défiler la page
    const cur = liste.querySelector(".v3d-et.cur");
    if (cur) requestAnimationFrame(() => { const t = cur.offsetTop; if (t < liste.scrollTop || t > liste.scrollTop + liste.clientHeight - cur.offsetHeight) liste.scrollTop = Math.max(0, t - 60); });
  }
  const doc = c.montage;
  const racine = h("div", { class: "v3d" },
    h("div", { class: "cal-choix", role: "tablist", "aria-label": "Sens" }, modeB("demontage", "Démontage"), modeB("montage", "Montage")),
    h("div", { class: "v3d-cadre" }, scene, h("span", { class: "v3d-badge", text: "Schéma illustratif" })),
    legende,
    h("div", { class: "v3d-pas" }, b("◀", () => aller(st.n - 1), "v3d-prec"), compteur, b("Suivante ▶", () => aller(st.n + 1), "primary")),
    h("label", { class: "v3d-ecl" }, h("span", { text: "Éclaté" }), ecl, eclVal),
    h("div", { class: "v3d-btns" },
      b("Dessus", vue(0, 0)), b("3/4", vue(55, -25)), b("Profil", vue(86, 0)),
      b("⟲ Retourner", () => { st.cadran = !st.cadran; maj(); }),
      b("Tout faire", () => aller(N)), b("Recommencer", () => { st.n = 0; st.cadran = false; st.sel = null; maj(); })),
    h("details", { class: "cal-pli", open: doc ? "" : null },
      h("summary", null, doc ? `Séquence selon la notice (${N} étapes)` : `Séquence du schéma (${N} pièces)`),
      h("div", { class: "v3d-seq" }, q, filtres, liste)),
    doc ? h("p", { class: "note v3d-avert" },
      "Étapes relevées le ", fmtDate(doc.releve_le), " dans la ", h("a", { href: doc.url, target: "_blank", rel: "noopener", text: doc.document }), " (", doc.editeur, ", ", doc.edition, ") : ",
      "pièces et vis dans l'ordre de ses listes « par ordre d'assemblage », avec leur numéro de position",
      doc.langue === "esi" ? " (noms en anglais, tels que les imprime cette édition de la notice). " : ". ",
      h("strong", { text: "Le démontage est l'ordre inverse du montage : c'est une déduction, la notice ne l'imprime pas." }),
      " Dessins, lubrification et réglages : voir les pages indiquées de la notice. La vue 3D dessine une pièce par étape : sa forme est choisie d'après le nom imprimé (roue, pont, vis, ressort…), sa place et sa taille sont schématiques. Elle ne reproduit ni la forme ni la position réelles des pièces de ce calibre.") : null,
    h("p", { class: "note v3d-avert" },
      "Schéma générique d'un mouvement ", h("strong", { text: type }), date ? " avec date" : "", " : forme, nombre et position des pièces ne sont pas ceux du ", refCalNom(cid), ". ",
      "Repris des sources : le type de remontage", rem ? [" ", appel(rem)] : " (absent : schéma manuel par défaut)", date ? [", la date ", appel(fon)] : "",
      ratio ? [", et l'épaisseur de la pile, au rapport hauteur / diamètre (", refNombre(hau.v), " / ", refNombre(dia.v), " mm ", appel(dia), ")"] : ", l'épaisseur est arbitraire faute de hauteur et de diamètre sourcés",
      ".", doc ? "" : " Aucune notice de montage relevée pour ce calibre : la séquence suit l'empilement du schéma, ce n'est pas la procédure du fabricant."));
  requestAnimationFrame(maj);
  if (window.ResizeObserver) new ResizeObserver(() => maj()).observe(scene);
  return racine;
}

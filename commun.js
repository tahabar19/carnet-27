"use strict";
/* Outils communs au site de l'élève (app.js) et à la page admin locale (admin.js) :
   notes, formats, textes des questions, bilan par chapitre et par type, journal. */

const CFG = window.CONFIG || {};
const LETTRES = ["A", "B", "C", "D", "E"];
const MATIERES = ["SVT", "Physique", "Chimie", "Maths"];
const ELEVE = { id: "frere", nom: CFG.eleve || "Élève" };
const $ = (s, r = document) => r.querySelector(s);
const vue = $("#vue");

const fr = x => String(x).replace(".", ",");  // 12.5 → 12,5
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const concoursParId = id => window.CONCOURS.find(c => c.id === id);
const testDe = t => concoursParId(t.concours || t.erreursDe);  // « erreursDe » : copie où il refait ses erreurs (voir bilanErreurs)
const echap = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
// ---------- textes des questions : formules $…$, tableaux (lignes « | a | b »), figures, exercices ----------
const FONCTIONS = ["ln", "log", "exp", "cos", "sin", "tan", "arg", "det", "max", "min", "Re", "Im"];
const SIGNES = { to: "\u2009→\u2009", inf: "∞", in: "∈", ne: "≠", le: "≤", ge: "≥", times: "×", cdot: "·", pm: "±", iff: "⇔", quad: "\u2003" };
const PAR = d => `<svg class="pt" viewBox="0 0 8 20" preserveAspectRatio="none" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="1.2" vector-effect="non-scaling-stroke"/></svg>`;
/* Écriture proche de LaTeX : \frac{a}{b}, \sqrt{x}, \sqrt[3]{x}, x^{2}, u_{n}, \lim_{x\to 0}, \int_{0}^{1}, \sum_{k=0}^{n}, \vec{AB}, \bar{z}, \pa{…} (grandes parenthèses), \ch{Cu} (droit, pas en italique). */
function formule(src) {
  let i = 0;
  const car = c => /[a-zA-Z]/.test(c) ? `<i>${c}</i>` : c === "-" ? "−" : c === "*" ? "·" : echap(c);
  const bloc = () => {
    while (src[i] === " ") i++;
    if (src[i] === "{") { i++; const r = suite("}"); i++; return r; }
    return src[i] === "\\" ? commande() : car(src[i++] || "");
  };
  const bornes = () => { let b = "", h = ""; for (;;) { if (src[i] === "_") { i++; b = bloc(); } else if (src[i] === "^") { i++; h = bloc(); } else return [b, h]; } };
  function commande() {
    const m = /^\\([a-zA-Z]+)/.exec(src.slice(i));
    if (!m) { i += 2; return src[i - 1] === "," ? "\u2009" : echap(src[i - 1] || ""); }
    i += m[0].length; const nom = m[1];
    if (nom === "frac") { const a = bloc(), b = bloc(); return `<span class="fr"><span>${a}</span><span>${b}</span></span>`; }
    if (nom === "sqrt") { let n = ""; if (src[i] === "[") { i++; n = suite("]"); i++; }
      return `${n ? `<sup class="rn">${n}</sup>` : ""}<span class="rac"><svg class="rs" viewBox="0 0 10 20" preserveAspectRatio="none" aria-hidden="true"><path d="M0 12.5L2.6 11L6 19.4L10 .5" fill="none" stroke="currentColor" stroke-width="1.2" vector-effect="non-scaling-stroke"/></svg><span class="rc">${bloc()}</span></span>`; }
    if (nom === "pa") { const p = `<span class="gp">${PAR("M7 .5Q1 10 7 19.5")}<span>${bloc()}</span>${PAR("M1 .5Q7 10 1 19.5")}</span>`;
      if (src[i] !== "^") return p; i++; return `${p}<sup class="ht">${bloc()}</sup>`; }
    if (nom === "ch") return `<span class="ch">${bloc()}</span>`;
    if (nom === "to") while (src[i] === " ") i++;
    if (nom === "vec") return `<span class="vec">${bloc()}</span>`;
    if (nom === "bar") return `<span class="bar">${bloc()}</span>`;
    if (nom === "lim") { const [b] = bornes(); return `<span class="lim"><span>lim</span><span>${b}</span></span>`; }
    if (nom === "int") { const [b, h] = bornes(); return `<span class="op">∫</span><span class="bo"><span>${h}</span><span>${b}</span></span>`; }
    if (nom === "sum" || nom === "prod") { const [b, h] = bornes(); return `<span class="som"><span>${h}</span><span class="op">${nom === "sum" ? "Σ" : "Π"}</span><span>${b}</span></span>`; }
    return SIGNES[nom] || nom;
  }
  function suite(stop) {
    let r = "";
    while (i < src.length && src[i] !== stop) {
      const c = src[i];
      if (c === "\\") r += commande();
      else if (c === "{") r += bloc();
      else if (c === "^") { i++; r += `<sup>${bloc()}</sup>`; }
      else if (c === "_") { i++; r += `<sub>${bloc()}</sub>`; }
      else { const f = FONCTIONS.find(x => src.startsWith(x, i) && !/[a-zA-Z]/.test(src[i + x.length] || "") && !/[a-zA-Z]/.test(src[i - 1] || ""));
        if (f) { r += f; i += f.length; } else { r += car(c); i++; } }
    }
    return r;
  }
  return suite("");
}
/* Hors formule, « x_max », « u_(n+1) », « e^(2x) », « 10^(−2,7) » s'affichent en indice ou en exposant. */
function indices(s) {
  let r = "", i = 0;
  while (i < s.length) {
    const k = s.slice(i).search(/[_^]/); if (k < 0) return r + echap(s.slice(i));
    r += echap(s.slice(i, i + k)); i += k;
    let j = i + 1, x = "";
    if (s[j] === "(") { let p = 0; do { p += s[j] === "(" ? 1 : s[j] === ")" ? -1 : 0; j++; } while (p && j < s.length); x = s.slice(i + 2, j - 1); }
    else { const m = (s[i] === "_" ? /^[\p{L}\p{M}\d]+/u : /^[\p{L}\d]+(,\d+)?/u).exec(s.slice(j)); if (m) { x = m[0]; j += x.length; } }
    const b = s[i] === "_" ? "sub" : "sup"; r += x ? `<${b}>${indices(x)}</${b}>` : s[i]; i = x ? j : i + 1;
  }
  return r;
}
const ligneQ = s => String(s).split("$").map((p, k) => k % 2 ? `<span class="mf">${formule(p)}</span>` : indices(p)).join("");
function texteQ(s) {
  let r = "", tab = [], texte = false;
  const vider = () => { if (!tab.length) return;
    r += `<span class="tdoc-boite"><table class="tdoc">${tab.map((l, k) => `<tr>${l.replace(/^\||\|\s*$/g, "").split("|").map(x => k ? `<td>${ligneQ(x.trim())}</td>` : `<th>${ligneQ(x.trim())}</th>`).join("")}</tr>`).join("")}</table></span>`; tab = []; texte = false; };
  for (const l of String(s).split("\n")) { if (/^\|\s.*\|\s*$/.test(l)) tab.push(l); else { vider(); r += (texte ? "\n" : "") + ligneQ(l); texte = true; } }
  vider(); return r;
}
const figureQ = nom => nom && window.FIGURES && window.FIGURES[nom] ? `<div class="fig">${window.FIGURES[nom]}</div>` : "";
/* Énoncé d'un exercice de plusieurs questions : en entier devant la première, repliable devant les suivantes. */
function exoQ(q, k, replie = true) {
  if (!q.exo) return "";
  const corps = `<div class="qcontexte">${texteQ(q.exo.texte)}</div>${figureQ(q.exo.fig)}`;
  return q.exo.de === k || !replie ? `<div class="exo"><h4>${echap(q.exo.titre)}</h4>${corps}</div>`
    : `<details class="exo-rappel"><summary>Revoir l'énoncé : ${echap(q.exo.titre)}</summary>${corps}</details>`;
}
/* Réponse sûre : juste, et pas cochée « au hasard » par l'élève (la note, elle, ne change pas). */
const auHasard = (t, q) => (t.hasard || []).includes(q);
const sait = (t, c, q) => t.reponses[q] === c.reponses[q - 1] && !auHasard(t, q);

/* Un test à plusieurs matières se passe en entier (« complet ») ou par partie, au choix de l'élève. */
const PARTIES = { SVT: ["SVT"], PC: ["Physique", "Chimie"], Maths: ["Maths"] };
function questionsDuMode(c, mode) {
  if (mode === "complet") return c.matieres;
  return c.matieres.filter(m => (PARTIES[mode] || [mode]).includes(m.nom));
}
/* Ce que voit l'élève : la matière et un numéro, jamais le thème du test (le titre complet reste dans l'admin). */
const CHOIX = [["complet", "Test complet", "4 matières"], ["svt", "SVT"], ["physique", "Physique"], ["chimie", "Chimie"], ["maths", "Maths"]];
// Rubriques de l'accueil de l'élève, reprises telles quelles dans l'admin : [choix, titre, tests].
const rubriques = () => [...CHOIX.map(([id, lib]) => [id, lib, testsDe(id)]), ["complet", "Vrais concours (sujets officiels)", window.CONCOURS.filter(c => !c.blanc)],
  ["complet", "Concours blancs", window.CONCOURS.filter(c => c.blanc && !c.diag && !c.serie && c.id !== "blanc-00")]];
// Accès : la liste « ouverts » contient les tests ouverts ; « !id » = retiré de l'affichage de l'élève ; absent = grisé.
// Une copie rendue grise le test ; « id#2 » = rouvert par l'admin après 2 passages.
const etatAcces = (acces, id, passages) => { const l = acces.ouverts || [];
  const permis = !passages || l.some(x => x.startsWith(id + "#") && +x.split("#")[1] >= passages);
  return l.includes(id) && permis ? "ouvert" : l.includes("!" + id) ? "retire" : "grise"; };
// Ce que l'élève peut faire d'un test rendu : « id=refaire » (refaire ses erreurs), « id=erreurs » (voir où il s'est trompé) ou « id=corrige » (avec les bonnes réponses).
const correctionDe = (acces, id) => ["corrige", "erreurs", "refaire"].find(x => (acces.ouverts || []).includes(id + "=" + x)) || "";
/* Refaire ses erreurs : une copie à part, { erreursDe: le test, copie: l'heure de début de la copie rendue, questions: celles à refaire }.
   Elle a sa propre note et ne change jamais celle du test. Une question réussie est grisée à son tour la fois suivante.
   « copie » est la copie rendue, « refaites » les copies d'erreurs rendues de ce test. */
function bilanErreurs(c, copie, refaites) {
  const r = refaites.filter(x => x.copie === copie.debut), juste = (x, q) => (x.reponses || {})[q] === c.reponses[q - 1];
  const erreurs = [...c.reponses].map((_, i) => i + 1).filter(q => !juste(copie, q)), restantes = erreurs.filter(q => !r.some(x => juste(x, q)));
  return { total: erreurs.length, corrigees: erreurs.length - restantes.length, restantes, n: r.length };
}
const passages = (ts, id) => ts.filter(t => t.concours === id && t.termine).length;
const numSerie = c => +c.id.slice(4);
const choixDe = c => c.serie ? c.serie.toLowerCase() : "complet";
const testsDe = ch => window.CONCOURS.filter(c => choixDe(c) === ch && (c.serie || c.diag || c.id === "blanc-00"));
const nomTest = c => c.id === "blanc-00" ? "Grand test (comme le jour J)" : c.serie ? "Test " + (testsDe(choixDe(c)).indexOf(c) + 1) : c.diag ? "Test " + numSerie({ id: c.id.slice(1) }) : c.titre.split(" — ")[0];
const titreEleve = c => c.serie || c.diag ? `${CHOIX.find(x => x[0] === choixDe(c))[1]} · ${nomTest(c)}` : nomTest(c);
const dureeMode = (c, mode) => Math.round(c.dureeMin * questionsDuMode(c, mode).length / c.matieres.length);
// Test fait : toutes ses matières ont été rendues, en une ou plusieurs fois.
const testFait = (c, ts) => { const f = new Set(ts.filter(t => t.concours === c.id && t.termine).flatMap(t => questionsDuMode(c, t.mode).map(m => m.nom))); return c.matieres.every(m => f.has(m.nom)); };
function pts(c, q) { return c.points ? c.points[q - 1] : 1; }
function noter(t) {
  const c = testDe(t), refaites = t.erreursDe ? t.questions || [] : null;  // erreurs refaites : 1 point chacune, donc 3 justes sur 5 = 12/20
  const mats = questionsDuMode(c, t.mode).map(m => {
    let obtenu = 0, total = 0, justes = 0, faux = 0, vides = 0;
    for (let q = m.de; q <= m.a; q++) {
      if (refaites && !refaites.includes(q)) continue;
      const p = refaites ? 1 : pts(c, q); total += p;
      const r = t.reponses[q];
      if (!r) vides++;
      else if (r === c.reponses[q - 1]) { justes++; obtenu += p; }
      else faux++;
    }
    const sur20 = Math.round((obtenu / total) * 20 * 100) / 100;
    return { nom: m.nom, obtenu, total, sur20, justes, faux, vides, elimine: !refaites && sur20 < c.eliminatoire };
  }).filter(m => m.total);
  const totalSur = mats.length * 20;
  const total = Math.round(mats.reduce((s, m) => s + m.sur20, 0) * 100) / 100, n = compteJustes({ matieres: mats });
  return { matieres: mats, total, totalSur, sur20: Math.round((refaites ? n.justes / n.total : total / totalSur) * 20 * 100) / 100,
           elimine: t.mode === "complet" && mats.some(m => m.elimine) };
}
const fmtDuree = s => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60;
  return (h ? h + "h" + String(m).padStart(2, "0") : m) + "min" + (h ? "" : " " + String(x).padStart(2, "0") + "s"); };
const fmtChrono = s => { s = Math.max(0, Math.ceil(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60;
  return (h ? h + ":" : "") + String(m).padStart(2, "0") + ":" + String(x).padStart(2, "0"); };
const fmtDate = ms => new Date(ms).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
const nomMode = m => m === "complet" ? "Épreuve complète" : m === "PC" ? "Physique-Chimie seulement" : echap(m) + " seulement";
const tempsReel = t => t.travailS !== undefined ? t.travailS : (t.actifS || 0);  // travail réel (anciennes copies : chrono)
/* Sortie : il change d'onglet, de fenêtre ou d'application, puis revient sur l'épreuve restée ouverte.
   Changer d'onglet donne deux événements (fenêtre puis page) : une seule sortie.
   Si l'épreuve a été fermée (ou quittée pour l'accueil) puis reprise, ce n'est pas une sortie : compté dans « rouvert ». */
function sortiesDe(t) {
  let n = 0, dehorsMs = 0, rouvert = 0, depuis = null;
  for (const e of t.journal || []) {
    if (e.type === "page-quittee" || e.type === "fenetre-quittee") { if (depuis === null) depuis = e.t; continue; }
    if (e.type === "reprise") rouvert++;
    else if (depuis !== null) { n++; dehorsMs += e.t - depuis; }
    depuis = null;
  }
  return { n, dehorsS: dehorsMs / 1000, rouvert };
}
const txtSorties = t => { const s = sortiesDe(t);
  return (s.n ? `sorti ${s.n} fois de l'épreuve (${fmtDuree(s.dehorsS)} dehors)` : "n'est pas sorti de l'épreuve") + (s.rouvert ? ` · test fermé puis rouvert ${s.rouvert} fois` : ""); };
// Appareil d'après le navigateur (un iPad récent se présente comme un Mac, mais avec un écran tactile).
function appareilDe(ua, tactile) {
  return /iPhone|iPod/.test(ua) ? "iPhone" : /iPad/.test(ua) || (/Macintosh/.test(ua) && tactile > 1) ? "iPad"
    : /Android/.test(ua) ? (/Mobile/.test(ua) ? "téléphone Android" : "tablette Android") : /Macintosh/.test(ua) ? "Mac" : "PC";
}
// Questions justes d'un résultat : { justes, total }.
const compteJustes = r => r.matieres.reduce((s, m) => ({ justes: s.justes + m.justes, total: s.total + m.justes + m.faux + m.vides }), { justes: 0, total: 0 });
const jourDe = ms => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

// ---------- bilan par chapitre (concours blancs : chaque question porte son chapitre) ----------
function niveauChap(x) {
  if (!x.n) return ["pas encore testé", ""];
  if (x.n < 2) return [x.pct ? "à confirmer (1/1)" : "à confirmer (0/1)", ""];
  if (x.pct >= 75) return ["acquis", "ok"];
  if (x.pct >= 50) return ["fragile", "att"];
  return ["lacune", "ko"];
}
function bilanChapitres(tentatives) {
  const b = {};
  for (const t of tentatives) {
    if (!t.termine) continue;
    const c = concoursParId(t.concours); if (!c || !c.questions) continue;
    for (const m of questionsDuMode(c, t.mode)) for (let q = m.de; q <= m.a; q++) {
      const ch = c.questions[q - 1].chapitre; if (!ch) continue;
      const x = b[m.nom + "|" + ch] = b[m.nom + "|" + ch] || { matiere: m.nom, chapitre: ch, n: 0, justes: 0, vides: 0 };
      const r = t.reponses[q];
      x.n++;
      if (!r) x.vides++; else if (sait(t, c, q)) x.justes++;
    }
  }
  return Object.values(b).map(x => ({ ...x, pct: Math.round(x.justes / x.n * 100) }));
}
function tableauChapitres(bilan, avecNonTestes) {
  const couleur = { ok: "vert", att: "orange", ko: "rouge", "": "doux" };
  return `<div class="chapitres">${MATIERES.map(mn => {
    let lignes = bilan.filter(x => x.matiere === mn).sort((a, b) => a.pct - b.pct || b.n - a.n);
    if (avecNonTestes && window.CHAPITRES) lignes = lignes.concat((window.CHAPITRES[mn] || [])
      .filter(ch => !lignes.some(x => x.chapitre === ch)).map(ch => ({ matiere: mn, chapitre: ch, n: 0 })));
    if (!lignes.length) return "";
    return `<div class="carte"><h3>${mn}</h3><table class="tab-chap">${lignes.map(x => { const [lib, cl] = niveauChap(x);
      return `<tr><td>${echap(x.chapitre)}</td><td class="num">${x.n ? `${x.justes}/${x.n}` : "—"}</td>
        <td class="jauge">${x.n ? `<div class="barre-prog"><span style="width:${Math.max(x.pct, 3)}%;background:var(--${couleur[cl]})"></span></div>` : ""}</td>
        <td><span class="pastille ${cl}">${lib}</span></td></tr>`; }).join("")}</table></div>`;
  }).join("")}</div>`;
}

// ---------- bilan par type de question (tests de niveau) ----------
const TYPES_Q = { cours: "Connaissance du cours", application: "Application directe (calcul, formule)", document: "Exploitation d'un document (tableau, courbe, expérience)",
  "piège": "Pièges et erreurs classiques", raisonnement: "Raisonnement en plusieurs étapes" };
function bilanTypes(tentatives) {
  const b = {};
  for (const t of tentatives) {
    if (!t.termine) continue;
    const c = concoursParId(t.concours); if (!c || !c.questions) continue;
    for (const m of questionsDuMode(c, t.mode)) for (let q = m.de; q <= m.a; q++) {
      const ty = c.questions[q - 1].type; if (!ty) continue;
      const x = b[ty] = b[ty] || { type: ty, n: 0, justes: 0, parMat: {} };
      const pm = x.parMat[m.nom] = x.parMat[m.nom] || { n: 0, justes: 0 };
      const ok = sait(t, c, q);
      x.n++; pm.n++; if (ok) { x.justes++; pm.justes++; }
    }
  }
  return Object.keys(TYPES_Q).filter(k => b[k]).map(k => ({ ...b[k], pct: Math.round(b[k].justes / b[k].n * 100) }));
}
function tableauTypes(bil) {
  const coul = p => p >= 75 ? "vert" : p >= 50 ? "orange" : "rouge";
  return `<div class="scroll"><table class="tab-chap"><thead><tr><th>Type de question</th><th class="num">Total</th><th></th>${MATIERES.map(m => `<th class="num">${m}</th>`).join("")}</tr></thead><tbody>
  ${bil.map(x => `<tr><td>${TYPES_Q[x.type]}</td><td class="num">${x.justes}/${x.n} · <b>${x.pct} %</b></td>
    <td class="jauge"><div class="barre-prog"><span style="width:${Math.max(x.pct, 3)}%;background:var(--${coul(x.pct)})"></span></div></td>
    ${MATIERES.map(m => { const pm = x.parMat[m]; return `<td class="num">${pm ? `<span style="color:var(--${coul(pm.justes / pm.n * 100)})">${pm.justes}/${pm.n}</span>` : "—"}</td>`; }).join("")}</tr>`).join("")}
  </tbody></table></div>`;
}

// ---------- journal d'une épreuve ----------
function analyseJournal(t) {
  const par = {};
  for (const e of t.journal) if (e.q && (e.type === "choix" || e.type === "efface")) {
    const x = par[e.q] || (par[e.q] = { premier: null, changements: 0 });
    if (e.type === "choix" && x.premier === null) x.premier = e.actif; else x.changements++;
  }
  return par;
}
function texteJournal(t) {
  return t.journal.map(e => {
    const h = new Date(e.t).toLocaleTimeString("fr-FR"), ch = "[" + fmtChrono(e.actif) + "]";
    const txt = { debut: "Début de l'épreuve", reprise: "Reprise de l'épreuve", "page-quittee": "A quitté la page", "page-revenue": "Est revenu sur la page",
      choix: `Q${e.q} : ${e.de ? e.de + " → " : ""}${e.a}`, efface: `Q${e.q} : réponse ${e.de} effacée`, drapeau: `Q${e.q} : ${e.on ? "marquée à revoir" : "plus à revoir"}`, hasard: `Q${e.q} : ${e.on ? "dit avoir répondu au hasard" : "n'est plus au hasard"}`,
      saut: `Aller à ${e.vers}`, inactif: "Plus aucune action depuis 3 min (inactif)", "reprise-activite": "Reprise de l'activité",
      "fenetre-quittee": "A changé de fenêtre ou d'application", "fenetre-revenue": "Est revenu sur la fenêtre", fin: e.raison === "temps-ecoule" ? "Fin : temps écoulé" : "Fin : copie rendue" }[e.type] || e.type;
    return `${h} ${ch} ${txt}`;
  }).join("\n");
}

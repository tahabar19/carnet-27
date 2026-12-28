"use strict";
/* Page admin — sur le PC uniquement (servie par serveur.py, jamais publiée sur GitHub).
   Le serveur va chercher les copies de l'élève dans Supabase avec la clé service (/api/admin).
   notions.js (jamais publié non plus) donne pour chaque notion du programme : le cours vu ou non en Sciences Maths,
   et les années où elle est tombée au concours national. */

let donnees = null, acces = { ouverts: [], maj: 0 }, erreur = "", filtreNotions = "toutes";
const toutesT = () => (donnees || []);
const estOuvert = id => etatAcces(acces, id, passages(toutesT(), id)) === "ouvert";
const prenom = echap(ELEVE.nom.split(" ")[0]);
const titreCourt = c => c.titre.split(" — ")[0];
/* Erreurs refaites (« erreursDe », voir bilanErreurs dans commun.js) : montrées avec les copies et comptées dans le temps de travail,
   mais jamais dans les notes, les tests faits ni la carte des notions. */
const copiesT = () => toutesT().filter(testDe).sort((a, b) => b.debut - a.debut);
const derniereCopie = id => toutesT().filter(t => t.concours === id && t.termine).sort((a, b) => b.debut - a.debut)[0];
const nomCopie = t => echap(titreCourt(testDe(t))) + (t.erreursDe ? ` <span class="pastille">erreurs refaites</span>` : "");
const nbQuestions = t => t.erreursDe ? (t.questions || []).length : questionsDuMode(testDe(t), t.mode).reduce((s, m) => s + m.a - m.de + 1, 0);
const lettre = (t, q) => LETTRES.includes(t.reponses[q]) ? t.reponses[q] : "";
const justesSur = t => (n => `${n.justes}/${n.total} justes`)(compteJustes(noter(t)));
function pastilleErreurs(c) {
  const d = derniereCopie(c.id), b = d && bilanErreurs(c, d, toutesT().filter(t => t.erreursDe === c.id && t.termine));
  return b && b.n ? ` <span class="pastille">erreurs corrigées : ${b.corrigees}/${b.total}</span>` : "";
}

async function api(chemin, corps) {
  if (window.API_DISTANTE) return window.API_DISTANTE(chemin, corps);  // version téléphone (projet séparé)
  const r = await fetch(chemin, corps ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) } : {});
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.erreur || "HTTP " + r.status);
  return j;
}
async function charger() {
  erreur = "";
  try { const d = await api("api/admin"); donnees = d.tentatives || []; acces = d.acces || acces; if (d.avertissement) erreur = d.avertissement; }
  catch (e) { erreur = "Impossible de lire les résultats : " + e.message; donnees = donnees || []; }
}

// ---------- routeur ----------
function route() {
  const h = location.hash.replace(/^#\/?/, "").split("/");
  window.scrollTo(0, 0);
  if (!donnees) { vue.innerHTML = `<div class="carte vide-etat">Chargement des résultats…</div>`; charger().then(route); return; }
  if (h[0] === "resultat") return pageResultat(h[1]);
  return pageTableau();
}
window.addEventListener("hashchange", route);

// ---------- niveau par notion ----------
/* Chaque question compte une seule fois : si un test est refait, seule la première copie compte (sinon on mesure la mémoire).
   Le niveau d'une notion ou d'un chapitre se lit sur ses dernières questions, pour suivre ses progrès.
   Une bonne réponse cochée « au hasard » compte comme pas sue. */
const DERNIERES = { notion: 6, chapitre: 15 };
const NIVEAUX_Q = { 1: "Bases du cours", 2: "Application", 3: "Niveau concours" };
function questionsVues(finies) {
  const deja = new Set(), r = [];
  for (const t of [...finies].sort((a, b) => a.debut - b.debut)) {
    const c = concoursParId(t.concours); if (!c || !c.questions) continue;
    for (const m of questionsDuMode(c, t.mode)) for (let q = m.de; q <= m.a; q++) {
      const cle = c.id + "/" + q; if (deja.has(cle)) continue; deja.add(cle);
      const qq = c.questions[q - 1];
      r.push({ t, c, q, qq, matiere: m.nom, ok: sait(t, c, q), vide: !t.reponses[q], hasard: auHasard(t, q) });
    }
  }
  return r;
}
function resume(liste, dernieres) {
  const l = liste.slice(-dernieres), justes = l.filter(x => x.ok).length;
  return { n: l.length, justes, pct: l.length ? Math.round(justes / l.length * 100) : 0 };
}
function bilanNotions(vues) {
  const par = {}, chap = {};
  for (const x of vues) {
    for (const n of x.qq.notions || []) (par[n] = par[n] || []).push(x);
    const k = x.matiere + "|" + x.qq.chapitre; (chap[k] = chap[k] || []).push(x);
  }
  return {
    notions: Object.entries(window.NOTIONS || {}).map(([code, n]) => ({ code, ...n, ...resume(par[code] || [], DERNIERES.notion) })),
    chapitre: (m, ch) => resume(chap[m + "|" + ch] || [], DERNIERES.chapitre),
  };
}
const nbConcours = x => x.avant + x.recent;
const annees = x => Object.entries(x.annees).map(([a, k]) => a + (k > 1 ? ` (${k})` : "")).join(", ");
const poids = x => 1 + x.avant + 2 * x.recent;           // une notion tombée depuis 2023 pèse double
const aTravailler = x => x.n >= 2 && x.pct < 75;
const urgence = x => poids(x) * (100 - x.pct);
const conseil = x => x.vu === 0 ? "cours à apprendre (jamais vu en Sciences Maths)" : x.vu === 1 ? "cours à compléter (vu en partie)" : "cours à revoir";
const jauge = x => { const cl = niveauChap(x)[1]; return x.n ? `<div class="barre-prog"><span style="width:${Math.max(x.pct, 3)}%;background:var(--${{ ok: "vert", att: "orange", ko: "rouge", "": "doux" }[cl]})"></span></div>` : ""; };
const pastilleN = x => { const [lib, cl] = niveauChap(x); return `<span class="pastille ${cl || "neutre"}">${lib}</span>`; };

const FILTRES = {
  "toutes": () => true,
  "lacunes": x => x.n >= 2 && x.pct < 50,
  "fragiles": x => x.n >= 2 && x.pct >= 50 && x.pct < 75,
  "acquises": x => x.n >= 2 && x.pct >= 75,
  "à confirmer": x => x.n === 1,
  "pas encore testées": x => !x.n,
  "jamais vues en Sciences Maths": x => x.vu === 0,
  "tombées au concours": x => nbConcours(x) > 0,
};
function carteNotions(bn) {
  const ok = FILTRES[filtreNotions], tout = filtreNotions === "toutes";
  return `<div class="filtres" id="filtresN">${Object.entries(FILTRES).map(([f, g]) =>
    `<button class="btn${f === filtreNotions ? " on" : ""}" data-n="${f}">${f} (${bn.notions.filter(g).length})</button>`).join("")}</div>
  <div class="chapitres">${MATIERES.map(m => {
    const blocs = [...new Set(bn.notions.filter(x => x.matiere === m).map(x => x.chapitre))].map(ch => {
      const lignes = bn.notions.filter(x => x.matiere === m && x.chapitre === ch && ok(x)); if (!lignes.length) return "";
      const r = bn.chapitre(m, ch);
      return `<details class="chap"${tout ? "" : " open"}><summary><span class="nom">${echap(ch)}</span><span class="num">${r.n ? `${r.justes}/${r.n}` : ""}</span>${pastilleN(r)}</summary>
        <table class="tab-chap">${lignes.map(x => `<tr><td>${echap(x.nom)}<div class="meta">${nbConcours(x) ? "tombée en " + annees(x) : "pas tombée de 2020 à 2026"}${x.vu === 0 ? " · <b>jamais vue en Sciences Maths</b>" : x.vu === 1 ? " · vue en partie en Sciences Maths" : ""}${x.hors ? ` · ${echap(x.hors)}` : ""}</div></td>
          <td class="num">${x.n ? `${x.justes}/${x.n}` : "—"}</td><td class="jauge">${jauge(x)}</td><td>${pastilleN(x)}</td></tr>`).join("")}</table></details>`;
    }).join("");
    return `<div class="carte"><h3>${m}</h3>${blocs || `<div class="meta">Aucune notion dans ce filtre.</div>`}</div>`;
  }).join("")}</div>`;
}
function tableauPriorites(bn) {
  const l = bn.notions.filter(aTravailler).sort((a, b) => urgence(b) - urgence(a) || a.pct - b.pct).slice(0, 15);
  if (!l.length) return `<div class="note-info">Aucune lacune repérée pour l'instant.</div>`;
  return `<div class="scroll"><table><thead><tr><th>Notion</th><th>Matière</th><th>Réussite</th><th>Au concours national depuis 2020</th><th>À faire</th></tr></thead><tbody>
  ${l.map(x => `<tr><td><b>${echap(x.nom)}</b></td><td>${x.matiere}</td><td style="white-space:nowrap">${x.justes}/${x.n} ${pastilleN(x)}</td><td>${nbConcours(x) ? `${nbConcours(x)} question(s) : ${annees(x)}` : "pas tombée de 2020 à 2026"}</td><td>${conseil(x)}</td></tr>`).join("")}</tbody></table></div>`;
}
function tableauNiveaux(vues) {
  const b = {}; for (const x of vues) if (x.qq.niveau) { const k = x.matiere + x.qq.niveau; (b[k] = b[k] || []).push(x); }
  if (!Object.keys(b).length) return "";
  return `<div class="scroll"><table class="tab-chap"><thead><tr><th>Matière</th>${Object.values(NIVEAUX_Q).map(n => `<th>${n}</th>`).join("")}</tr></thead><tbody>
  ${MATIERES.map(m => `<tr><td><b>${m}</b></td>${Object.keys(NIVEAUX_Q).map(n => { const l = b[m + n]; if (!l) return "<td>—</td>";
    const r = resume(l, 1e9); return `<td>${r.justes}/${r.n} · <b>${r.pct} %</b> ${pastilleN(r)}</td>`; }).join("")}</tr>`).join("")}</tbody></table></div>`;
}

// ---------- notes par matière : un petit graphique par matière ----------
const G = { l: 232, h: 130, gauche: 20, droite: 12, haut: 14, bas: 22 };
function courbe(m, pts) {
  const n = pts.length, X = i => n === 1 ? (G.gauche + G.l - G.droite) / 2 : G.gauche + i * (G.l - G.gauche - G.droite) / (n - 1), Y = v => G.haut + (20 - v) * (G.h - G.haut - G.bas) / 20;
  const dernier = pts[n - 1], jour = d => new Date(d).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" });
  return `<div class="carte courbe" data-courbe="${m}"><div class="meta">${m}</div><div class="note">${n ? `${fr(dernier.note)}/20` : "—"}</div>
    <div class="meta">${n ? `dernière note · moyenne ${fr(Math.round(pts.reduce((s, p) => s + p.note, 0) / n * 10) / 10)}/20 sur ${n} épreuve${n > 1 ? "s" : ""}` : "aucune épreuve terminée"}</div>
    ${n ? `<svg viewBox="0 0 ${G.l} ${G.h}" role="group" aria-label="Notes en ${m}">
      ${[0, 10, 20].map(v => `<line x1="${G.gauche}" x2="${G.l - G.droite}" y1="${Y(v)}" y2="${Y(v)}" stroke="${v ? "var(--ligne)" : "#c2c7d0"}"/><text x="${G.gauche - 6}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`).join("")}
      <line class="repere" y1="${G.haut}" y2="${G.h - G.bas}" visibility="hidden"/>
      <polyline fill="none" stroke="var(--bleu)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" points="${pts.map((p, i) => X(i) + "," + Y(p.note)).join(" ")}"/>
      ${pts.map((p, i) => `<circle cx="${X(i)}" cy="${Y(p.note)}" r="4.5" fill="var(--bleu)" stroke="var(--carte)" stroke-width="2"/><circle class="cible" data-i="${i}" cx="${X(i)}" cy="${Y(p.note)}" r="13" fill="transparent" tabindex="0" role="img" aria-label="${echap(p.titre)}, ${jour(p.date)} : ${fr(p.note)} sur 20"/>`).join("")}
      <text x="${n === 1 ? X(0) : G.gauche}" y="${G.h - 6}" text-anchor="${n === 1 ? "middle" : "start"}">${jour(pts[0].date)}</text>${n > 1 ? `<text x="${G.l - G.droite}" y="${G.h - 6}" text-anchor="end">${jour(dernier.date)}</text>` : ""}
    </svg>` : ""}</div>`;
}
function animerCourbes(parM) {
  const bulle = document.createElement("div"); bulle.className = "bulle"; bulle.hidden = true; vue.append(bulle);
  vue.querySelectorAll("[data-courbe]").forEach(carte => {
    const svg = $("svg", carte); if (!svg) return;
    const pts = parM[carte.dataset.courbe], cibles = [...svg.querySelectorAll(".cible")], repere = $(".repere", svg);
    const montrer = i => {
      const p = pts[i], r = cibles[i].getBoundingClientRect(), x = cibles[i].getAttribute("cx");
      repere.setAttribute("x1", x); repere.setAttribute("x2", x); repere.setAttribute("visibility", "visible");
      bulle.replaceChildren(...[["b", fr(p.note) + "/20"], ["div", p.titre], ["div", fmtDate(p.date) + (p.refait ? " · refait" : "")]].map(([b, x]) => { const e = document.createElement(b); e.textContent = x; return e; }));
      bulle.hidden = false;
      const l = bulle.offsetWidth; bulle.style.left = Math.min(Math.max(8, r.left + r.width / 2 - l / 2), innerWidth - l - 8) + "px"; bulle.style.top = Math.max(8, r.top - bulle.offsetHeight - 4) + "px";
    };
    const cacher = () => { bulle.hidden = true; repere.setAttribute("visibility", "hidden"); };
    svg.addEventListener("pointermove", e => {
      const b = svg.getBoundingClientRect(), x = (e.clientX - b.left) * G.l / b.width;
      montrer(cibles.reduce((m, c, i) => Math.abs(c.getAttribute("cx") - x) < Math.abs(cibles[m].getAttribute("cx") - x) ? i : m, 0));
    });
    svg.addEventListener("pointerleave", cacher); svg.addEventListener("focusout", cacher);
    cibles.forEach((c, i) => c.addEventListener("focus", () => montrer(i)));
  });
}

// ---------- détail d'une copie ----------
function pageResultat(id) {
  const t = toutesT().find(x => x.id === id); if (!t) { location.hash = "#/"; return; }
  const c = testDe(t), r = noter(t), a = analyseJournal(t), refait = !!t.erreursDe;
  const origine = refait ? toutesT().find(x => x.concours === t.erreursDe && x.debut === t.copie) : null;  // la copie où il a fait ces erreurs
  const refaites = refait ? [] : toutesT().filter(x => x.erreursDe === t.concours && x.copie === t.debut).sort((x, y) => x.debut - y.debut);
  const compte = type => t.journal.filter(e => e.type === type).length;
  const pauses = compte("inactif");
  const lignes = questionsDuMode(c, t.mode).flatMap(m => Array.from({ length: m.a - m.de + 1 }, (_, i) => {
    const q = m.de + i, bonne = c.reponses[q - 1], rep = lettre(t, q), etatQ = !rep ? "vide" : rep === bonne ? "juste" : "faux";
    return { q, m: m.nom, bonne, rep, etatQ, p: pts(c, q), premier: a[q] ? a[q].premier : null, ch: a[q] ? a[q].changements : 0, drap: t.drapeaux.includes(q), has: auHasard(t, q), avant: origine ? lettre(origine, q) : "" };
  })).filter(l => !refait || (t.questions || []).includes(l.q));
  const chances = lignes.filter(l => l.has && l.etatQ === "juste").length, devines = lignes.filter(l => l.has).length;
  const attr = l => `class="${l.etatQ}" data-etat="${l.etatQ}" data-ch="${l.ch}" data-dr="${l.drap ? 1 : 0}" data-has="${l.has ? 1 : 0}"`;
  const correction = l => {
    const q = c.questions[l.q - 1], choix = L => `<b>${L}</b> — ${ligneQ(q.choix[LETTRES.indexOf(L)])}`;
    const noms = (q.notions || []).map(n => window.NOTIONS && window.NOTIONS[n] ? window.NOTIONS[n].nom : n).join(" · ");
    return `<tr ${attr(l).replace('class="', 'class="explic ')}><td></td><td colspan="6"><div class="meta">${echap(noms || q.chapitre || "")}${q.niveau ? " · niveau : " + NIVEAUX_Q[q.niveau].toLowerCase() : ""}${q.type ? " · type : " + echap(q.type) : ""}</div>
      ${exoQ(q, l.q)}${q.contexte ? `<div class="qcontexte">${texteQ(q.contexte)}</div>` : ""}${figureQ(q.fig)}<div class="qtexte">${texteQ(q.texte)}</div>
      ${l.rep && l.rep !== l.bonne ? `<div>Sa réponse : ${choix(l.rep)}</div>` : ""}<div>Bonne réponse : ${choix(l.bonne)}</div><div class="meta">${texteQ(q.e || "")}</div></td></tr>`;
  };
  vue.innerHTML = `<p><a href="#/">← Tableau de bord</a></p>
  <h1>${echap(ELEVE.nom)} — ${echap(c.titre)}${refait ? " · erreurs refaites" : ""}</h1>
  <p class="sous">${refait ? `<a href="#/${origine ? `resultat/${origine.id}` : ""}">copie du ${fmtDate(t.copie)}</a>, erreurs refaites le` : `${nomMode(t.mode)} ·`} ${fmtDate(t.debut)} · <b>travail réel ${fmtDuree(tempsReel(t))}</b> · chrono ${fmtDuree(t.actifS)}${t.dureeS ? ` sur ${fmtDuree(t.dureeS)}` : ""}${pauses ? ` · ${pauses} période(s) d'inactivité` : ""} · <b>${txtSorties(t)}</b>${t.termine ? "" : " · <b>pas encore terminée</b>"}</p>
  <div class="carte"><div class="score-grand">${fr(r.sur20)} / 20</div>
    <div class="meta">${refait ? `${justesSur(t)}, sur les questions qu'il avait ratées` : `${r.matieres.length > 1 ? `soit ${fr(r.total)}/${r.totalSur} · ` : ""}barème ${echap(c.bareme)}`}</div>
    ${refaites.length ? `<p>Erreurs refaites : ${refaites.map(x => `<a href="#/resultat/${x.id}">${fmtDate(x.debut)}</a> (${x.termine ? justesSur(x) : "en cours"})`).join(" · ")}</p>` : ""}
    ${devines ? `<p><b>${devines} réponse(s) données au hasard</b>, dont ${chances} juste(s) par chance : elles comptent dans la note, mais pas dans son niveau.</p>` : ""}
    ${t.mode === "complet" && c.eliminatoire && !refait ? (r.elimine ? `<p><span class="pastille ko">Éliminé</span> une matière est sous ${c.eliminatoire}/20</p>` : `<p><span class="pastille ok">Pas d'élimination</span></p>`) : ""}
    <div class="matieres">${r.matieres.map(m => `<div class="carte matiere"><div class="meta">${m.nom}</div><div class="note">${fr(m.sur20)}/20</div>
      <div class="meta">${m.justes} justes · ${m.faux} fausses · ${m.vides} vides</div>
      <div class="barre-prog"><span style="width:${m.sur20 * 5}%;background:${m.elimine ? "var(--rouge)" : "var(--vert)"}"></span></div></div>`).join("")}</div>
  </div>
  ${c.questions && !refait ? `${bilanTypes([t]).length ? `<h2>Par type de question (cette épreuve)</h2>${tableauTypes(bilanTypes([t]))}` : ""}
  <h2>Bilan par chapitre (cette épreuve)</h2>
  <p class="sous">Les chapitres les plus faibles sont en haut.</p>
  ${tableauChapitres(bilanChapitres([t]), false)}` : ""}
  <h2>Correction question par question</h2>
  <div class="filtres" id="filtres">${["toutes", "fausses", "vides", "au hasard", "changées", "à revoir"].map((f, i) => `<button class="btn${i ? "" : " on"}" data-f="${f}">${f}</button>`).join("")}</div>
  <div class="scroll"><table><thead><tr><th>Q</th><th>Matière</th><th>${refait ? "Cette fois" : "Sa réponse"}</th><th>Bonne</th><th>${refait ? "La 1re fois" : "Points"}</th><th>1re réponse à</th><th>Changements</th></tr></thead>
  <tbody id="corps">${lignes.map(l => `<tr ${attr(l)}>
    <td>Q${l.q}${l.drap ? " ⚑" : ""}</td><td>${l.m}</td><td class="r">${l.rep || "—"}${l.has ? ` <span class="pastille att">au hasard</span>` : ""}</td><td><b>${l.bonne}</b></td><td>${refait ? `${l.avant || "—"}${l.rep && l.rep === l.avant ? ` <span class="pastille ko">même erreur</span>` : ""}` : `${l.etatQ === "juste" ? fr(l.p) : 0}/${fr(l.p)}`}</td>
    <td>${l.premier === null ? "—" : fmtChrono(l.premier)}</td><td>${l.ch || ""}</td></tr>${c.questions ? correction(l) : ""}`).join("")}</tbody></table></div>
  <h2>Journal de l'épreuve</h2>
  <div class="journal">${echap(texteJournal(t))}</div>`;
  $("#filtres").onclick = e => {
    const b = e.target.closest("button"); if (!b) return;
    $("#filtres").querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b));
    const f = b.dataset.f;
    $("#corps").querySelectorAll("tr[data-etat]").forEach(tr => {
      const ok = f === "toutes" || (f === "fausses" && tr.dataset.etat === "faux") || (f === "vides" && tr.dataset.etat === "vide") || (f === "au hasard" && tr.dataset.has === "1")
        || (f === "changées" && +tr.dataset.ch > 0) || (f === "à revoir" && tr.dataset.dr === "1");
      tr.style.display = ok ? "" : "none";
    });
  };
}

// ---------- indicateurs ----------
function indicateurs(ts, copies) {  // ts : les tests ; copies : les tests et les erreurs refaites
  const finies = ts.filter(t => t.termine).sort((a, b) => a.debut - b.debut);
  let justes = 0, vues = 0, vides = 0, hasard = 0, chance = 0, versFaux = 0, versJuste = 0, sorties = 0;
  for (const t of finies) {
    const c = concoursParId(t.concours);
    for (const m of questionsDuMode(c, t.mode)) for (let q = m.de; q <= m.a; q++) {
      vues++; const juste = t.reponses[q] === c.reponses[q - 1];
      if (!t.reponses[q]) vides++; else if (juste) justes++;
      if (auHasard(t, q)) { hasard++; if (juste) chance++; }
    }
    for (const e of t.journal) {
      if (e.type === "choix" && e.de) {
        const bonne = c.reponses[e.q - 1];
        if (e.de === bonne && e.a !== bonne) versFaux++;
        if (e.de !== bonne && e.a === bonne) versJuste++;
      }
    }
  }
  let dehors = 0; for (const t of ts) { const s = sortiesDe(t); sorties += s.n; dehors += s.dehorsS; }
  const temps = copies.reduce((s, t) => s + tempsReel(t), 0), parQuestion = vues > vides ? finies.reduce((s, t) => s + tempsReel(t), 0) / (vues - vides) : 0, chronoTot = copies.reduce((s, t) => s + (t.actifS || 0), 0);
  const parJour = {};
  for (const t of copies) parJour[jourDe(t.debut)] = (parJour[jourDe(t.debut)] || 0) + tempsReel(t);
  const jours = Array.from({ length: 14 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - 13 + i); return jourDe(d.getTime()); });
  const parM = Object.fromEntries(MATIERES.map(m => [m, []])), faits = new Set(), rendues = new Set();
  for (const t of finies) { const c = concoursParId(t.concours);
    for (const m of noter(t).matieres) if (parM[m.nom]) parM[m.nom].push({ date: t.debut, note: m.sur20, titre: titreCourt(c), refait: rendues.has(c.id + m.nom) });
    for (const m of questionsDuMode(c, t.mode)) rendues.add(c.id + m.nom);
    if (testFait(c, finies)) faits.add(c.id);
  }
  return { finies, justes, vues, vides, hasard, chance, versFaux, versJuste, sorties, dehors, temps, parQuestion, chronoTot, parJour, jours, parM, faits,
    dernierT: copies.length ? Math.max(...copies.map(t => t.maj || t.debut)) : null, joursActifs: jours.filter(j => parJour[j] > 60).length };
}

// ---------- ce que l'élève voit ----------
const OEIL = ferme => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>${ferme ? '<path d="M4 20 20 4"/>' : ""}</svg>`;
const ETATS = { ouvert: ["ouvert", "ok"], grise: ["grisé", ""], retire: ["retiré", "ko"] };
let messageAcces = "", envoiAcces = null, accesARenvoyer = false;
function panneauAcces() {
  const et = c => etatAcces(acces, c.id, passages(toutesT(), c.id));
  return `<h2>Ce que ${prenom} voit</h2>
  <p class="sous">Même ordre et mêmes numéros que sur son site ; le thème, en gris, n'est visible qu'ici.
  L'œil ouvre ou grise un test. Dès qu'il rend sa copie, le test se grise tout seul : clique sur l'œil pour qu'il puisse le refaire. Sous chaque test rendu, tu choisis s'il refait ses erreurs, ou s'il voit ses erreurs et les bonnes réponses. « Retirer » l'enlève complètement de son affichage. <span id="statutAcces" role="status">${echap(messageAcces)}</span></p>
  <div class="chapitres">${rubriques().map(([, titre, l], i) => { const ids = l.map(c => c.id).join(","), nb = e => l.filter(c => et(c) === e).length;
    return `<div class="carte acces"><h3>${titre} <span class="meta">${nb("ouvert")} ouvert(s) · ${nb("grise")} grisé(s) · ${nb("retire")} retiré(s)</span></h3>
    <div class="tous">${[["ouvert", "tout ouvrir"], ["grise", "tout griser"], ["retire", "tout retirer"]].map(([v, t]) => `<button class="lien" data-cle="g${i}${v}" data-ids="${ids}" data-vers="${v}">${t}</button>`).join(" · ")}</div>
    ${l.map(c => { const e = et(c), nom = nomTest(c), t = c.titre.split(" — ")[0], theme = c.titre.slice(t.length + 3), detail = [t === nom || c.diag || c.id === "blanc-00" ? "" : t, theme].filter(Boolean).join(" — ");
      return `<div class="ligne-acces ${e}"><button class="oeil" data-cle="o${c.id}" data-ids="${c.id}" data-vers="${e === "ouvert" ? "grise" : "ouvert"}" aria-label="${e === "ouvert" ? "Griser" : "Ouvrir"} ${echap(titreEleve(c))}" title="${e === "ouvert" ? "Griser" : "Ouvrir"}">${OEIL(e !== "ouvert")}</button>
        <div class="nom"><b>${echap(nom)}</b>${(d => d ? ` <span class="pastille ok">passé ${passages(toutesT(), c.id)} fois · ${fr(noter(d).sur20)}/20</span>${pastilleErreurs(c)}` : "")(derniereCopie(c.id))}${detail ? `<div class="meta">${echap(detail)}</div>` : ""}</div><span class="pastille ${ETATS[e][1]}">${ETATS[e][0]}</span>
        <button class="lien" data-cle="r${c.id}" data-ids="${c.id}" data-vers="${e === "retire" ? "grise" : "retire"}" aria-label="${e === "retire" ? "Remettre" : "Retirer"} ${echap(titreEleve(c))}">${e === "retire" ? "remettre" : "retirer"}</button></div>${derniereCopie(c.id) ? choixCorrection(c, e) : ""}`; }).join("")}</div>`; }).join("")}</div>`;
}
function choixCorrection(c, e) {
  const v = correctionDe(acces, c.id);
  return `<div class="ligne-corr" role="group" aria-label="Après le test : ${echap(titreEleve(c))}"><span class="meta">Il peut :</span>${[["", "voir seulement sa note"], ["refaire", "refaire ses erreurs"], ["erreurs", "voir ses erreurs"], ["corrige", "voir ses erreurs + bonnes réponses"]].map(([x, t]) =>
    `<button class="btn${v === x ? " on" : ""}" aria-pressed="${v === x}" data-cle="c${c.id}${x}" data-corr="${c.id}" data-vers="${x}">${t}</button>`).join("")}${v && e !== "grise" ? `<span class="meta">${e === "ouvert" ? "caché tant que le test est ouvert" : "caché : test retiré"}</span>` : ""}</div>`;
}
const peindreAcces = () => { const z = $("#acces"); if (z) z.innerHTML = panneauAcces(); };
function changerAcces(ids, vers) {
  const reste = (acces.ouverts || []).filter(x => !ids.includes(x.replace("!", "").split("#")[0]));  // la correction (« id=… ») est gardée
  acces = { ...acces, ouverts: vers === "ouvert" ? [...reste, ...ids, ...ids.filter(x => passages(toutesT(), x)).map(x => `${x}#${passages(toutesT(), x)}`)] : vers === "retire" ? [...reste, ...ids.map(x => "!" + x)] : reste };
  envoyerAcces();
}
function changerCorrection(id, vers) {
  acces = { ...acces, ouverts: [...(acces.ouverts || []).filter(x => x.split("=")[0] !== id || !x.includes("=")), ...(vers ? [`${id}=${vers}`] : [])] };
  envoyerAcces();
}
let versionAcces = 0;
function envoyerAcces() {
  versionAcces++;
  accesARenvoyer = true; messageAcces = "Enregistrement…"; peindreAcces();
  if (!envoiAcces) envoiAcces = enregistrerAcces().finally(() => { envoiAcces = null; });
}
// Un envoi à la fois : les clics faits pendant l'envoi partent dans le suivant.
async function enregistrerAcces() {
  try {
    while (accesARenvoyer) { accesARenvoyer = false; await api("api/admin/acces", { ouverts: acces.ouverts }); }
    messageAcces = "✓ Enregistré. Son site change dès qu'il l'ouvre ou y revient.";
  } catch (e) {
    accesARenvoyer = false; messageAcces = "Pas enregistré : " + e.message;
    try { acces = (await api("api/admin")).acces || acces; } catch { /* serveur arrêté : le message suffit */ }
  }
  const z = $("#statutAcces"); if (messageAcces[0] === "✓" && z) z.textContent = messageAcces; else peindreAcces();
}

// ---------- tableau de bord ----------
function pageTableau() {
  const ts = toutesT().filter(t => concoursParId(t.concours)).sort((a, b) => b.debut - a.debut);
  const copies = copiesT(), k = indicateurs(ts, copies), vues = questionsVues(k.finies), bn = bilanNotions(vues);
  const nb = f => bn.notions.filter(FILTRES[f]).length, testees = bn.notions.length - nb("pas encore testées");
  const maxJour = Math.max(1, ...k.jours.map(j => k.parJour[j] || 0));
  const derniere = k.finies[k.finies.length - 1], ouvertes = window.CONCOURS.filter(c => estOuvert(c.id));
  const kpi = (lib, val, sous = "") => `<div class="carte kpi"><div class="meta">${lib}</div><div class="note">${val}</div>${sous ? `<div class="meta">${sous}</div>` : ""}</div>`;

  vue.innerHTML = `<h1>Suivi de ${echap(ELEVE.nom)}</h1>
  <p class="sous">${k.dernierT ? "Dernière activité : " + fmtDate(k.dernierT) : "Aucune activité pour l'instant."} · <a href="#/" id="rafraichir">actualiser</a> · <a href="#/" id="versAcces">ce que ${prenom} voit</a> · <a href="#/" id="exporter">exporter les résultats (fichier)</a></p>
  ${erreur ? `<div class="note-info" style="background:var(--rouge-clair)">${echap(erreur)}</div>` : ""}
  <div class="kpis">
    ${kpi("Tests faits", `${k.faits.size}/${window.CONCOURS.filter(c => estOuvert(c.id) || k.faits.has(c.id)).length}`, `${ouvertes.length} ouvert(s) sur son site · ${ts.filter(t => !t.termine).length} en cours`)}
    ${kpi("Dernière note", derniere ? fr(noter(derniere).sur20) + "/20" : "—", derniere ? echap(titreCourt(concoursParId(derniere.concours))) : "")}
    ${kpi("Notions acquises", testees ? `${nb("acquises")}/${testees}` : "—", testees ? `${nb("fragiles")} fragiles · ${nb("lacunes")} lacunes · ${nb("à confirmer")} à confirmer` : `sur ${bn.notions.length} notions du programme`)}
    ${kpi("Temps de travail réel", fmtDuree(k.temps), `sur ${fmtDuree(k.chronoTot)} de chrono · ${k.joursActifs} jour(s) actif(s) sur 14`)}
    ${kpi("Vitesse", k.parQuestion ? fmtDuree(k.parQuestion) : "—", `par question · le concours laisse ${fmtDuree(7200 / 56)}`)}
    ${kpi("Réponses justes", k.vues ? Math.round(k.justes / k.vues * 100) + " %" : "—", k.vues ? `${k.justes}/${k.vues} · ${k.vides} vides` : "")}
    ${kpi("Réponses au hasard", k.hasard, k.hasard ? `dont ${k.chance} juste(s) par chance` : "il le signale lui-même sous la question")}
    ${kpi("Quand il change sa réponse", k.versJuste + k.versFaux ? `${k.versJuste} gagné(s), ${k.versFaux} perdu(s)` : "—",
      k.versJuste + k.versFaux ? `${k.versJuste} fois il a corrigé une erreur · ${k.versFaux} fois il avait bon et a mis faux` : "aucun changement qui compte pour l'instant")}
    ${kpi("Sorties de l'épreuve", k.sorties, k.sorties ? `${fr(Math.round(k.sorties / ts.length * 10) / 10)} par test · ${fmtDuree(k.dehors)} dehors au total` : "autre onglet, autre fenêtre ou autre application")}
  </div>
  <h2>À travailler en premier</h2>
  ${vues.length ? `<p class="sous">Notions ratées, classées selon leur poids au concours : une notion tombée depuis 2023 compte double.</p>${tableauPriorites(bn)}` : `<div class="note-info">Cette liste se remplira dès que ${prenom} aura rendu ses premiers tests.</div>`}
  <h2>Notes par matière</h2>
  <div class="courbes">${MATIERES.map(m => courbe(m, k.parM[m])).join("")}</div>
  <h2>Carte de ses connaissances : ${bn.notions.length} notions du programme</h2>
  <p class="sous">Acquis : 75 % de réponses justes ou plus · fragile : 50 à 75 % · lacune : moins de 50 % · à confirmer : une seule question vue. Le niveau se lit sur ses 6 dernières questions de la notion ; si un test est refait, seule la première copie compte. Clique un chapitre pour voir ses notions.</p>
  <div id="carteN">${carteNotions(bn)}</div>
  ${tableauNiveaux(vues) ? `<h2>Jusqu'où il réussit (tests par matière)</h2>
  <p class="sous">S'il rate les bases, il faut reprendre le cours. S'il réussit les bases mais rate le niveau concours, il lui faut des exercices.</p>${tableauNiveaux(vues)}` : ""}
  <h2>D'où viennent ses erreurs</h2>
  ${(() => { const bt = bilanTypes(k.finies); if (!bt.length) return `<div class="note-info">Ce bilan apparaîtra avec les premières copies : chaque question est classée par type.</div>`;
    const faible = bt.filter(x => x.n >= 4).sort((a, b) => a.pct - b.pct)[0];
    return `<p class="sous">Un type faible montre <i>pourquoi</i> il se trompe : cours pas su, calcul, lecture de document, pièges ou raisonnement.</p>
    ${faible && faible.pct < 60 ? `<div class="note-info"><b>Point faible principal :</b> ${TYPES_Q[faible.type].toLowerCase()} (${faible.pct} % de réussite).</div>` : ""}
    ${tableauTypes(bt)}`; })()}
  <h2>Temps de travail réel par jour (14 derniers jours)</h2>
  <p class="sous">Travail réel : page ouverte, fenêtre active et au moins une action toutes les 3 minutes. Les pauses et l'inactivité ne comptent pas.</p>
  <div class="carte jours">${k.jours.map(j => { const s = k.parJour[j] || 0; return `<div class="jour" title="${j} : ${fmtDuree(s)}">
    <div class="col"><span style="height:${Math.round(s / maxJour * 100)}%"></span></div><div class="meta">${j.slice(8)}/${j.slice(5, 7)}</div><div class="meta">${s ? Math.round(s / 60) + " min" : ""}</div></div>`; }).join("")}</div>
  <h2>Toutes les épreuves</h2>
  ${copies.length ? `<div class="scroll"><table><thead><tr><th>Date</th><th>Épreuve</th><th>Travail réel</th><th>Chrono</th><th>Sorties</th><th>Note</th><th>Par matière</th><th></th></tr></thead><tbody>
  ${copies.map(t => { const r = t.termine ? noter(t) : null;
    return `<tr><td class="fixe">${fmtDate(t.debut)}${t.appareils ? `<div class="meta">${echap(t.appareils.join(", "))}</div>` : ""}</td><td class="fixe">${nomCopie(t)}${t.mode === "complet" ? "" : ` <span class="meta">${nomMode(t.mode)}</span>`}</td><td class="fixe"><b>${fmtDuree(tempsReel(t))}</b></td><td class="fixe">${fmtDuree(t.actifS)}</td><td class="fixe">${(s => s.n ? `<b>${s.n}</b> <span class="meta">${fmtDuree(s.dehorsS)} dehors</span>` : "0")(sortiesDe(t))}</td>
    <td class="fixe">${r ? `<b>${fr(r.sur20)}/20</b>${r.elimine ? ' <span class="pastille ko">éliminé</span>' : ""}` : `<span class="pastille att">en cours (${Object.keys(t.reponses).length} rép.)</span>`}</td>
    <td class="meta">${r && t.erreursDe ? justesSur(t) : r && r.matieres.length > 1 ? r.matieres.map(m => `${m.nom} ${fr(m.sur20)}`).join(" · ") : ""}</td>
    <td class="fixe"><a href="#/resultat/${t.id}">détails</a> · <button class="lien" data-suppr="${t.id}">supprimer</button></td></tr>`; }).join("")}</tbody></table></div>`
  : `<div class="carte vide-etat">Aucune épreuve pour l'instant.</div>`}
  <div id="acces">${panneauAcces()}</div>`;

  animerCourbes(k.parM);
  $("#carteN").onclick = e => { const b = e.target.closest("[data-n]"); if (!b) return; filtreNotions = b.dataset.n; $("#carteN").innerHTML = carteNotions(bn); };
  $("#rafraichir").onclick = e => { e.preventDefault(); donnees = null; route(); };
  $("#exporter").onclick = e => {
    e.preventDefault();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify({ eleve: ELEVE.nom, acces, tentatives: toutesT() }, null, 1)], { type: "application/json" }));
    a.download = `qcm-medecine-resultats-${jourDe(Date.now())}.json`; a.click();
  };
  vue.querySelectorAll("[data-suppr]").forEach(b => b.onclick = async () => {
    if (!confirm("Supprimer définitivement cette épreuve ?")) return;
    try { await api("api/admin/supprimer", { id: b.dataset.suppr }); donnees = donnees.filter(t => t.id !== b.dataset.suppr); route(); }
    catch (e) { alert("Suppression impossible : " + e.message); }
  });
  $("#versAcces").onclick = e => { e.preventDefault(); $("#acces").scrollIntoView({ behavior: "smooth" }); };
  $("#acces").onclick = e => {
    const b = e.target.closest("[data-ids], [data-corr]"); if (!b) return;
    if (b.dataset.corr) changerCorrection(b.dataset.corr, b.dataset.vers); else changerAcces(b.dataset.ids.split(","), b.dataset.vers);
    const cle = b.dataset.cle; ($(`[data-cle="${cle}"]`) || b).focus();
  };
}

// ---------- en direct ----------
/* Le site envoie la copie en cours toutes les 15 s tant que la page est à l'écran.
   signaux : heure (de ce PC) du dernier changement de chaque copie, pour ne pas dépendre de l'heure du téléphone. */
const TITRE_PAGE = document.title, SILENCE_MS = 50000, signaux = {};
function noterSignaux() {
  for (const t of toutesT()) { const s = signaux[t.id];
    if (!s) signaux[t.id] = { maj: t.maj, a: Math.min(t.maj || t.debut, Date.now()) };
    else if (s.maj !== t.maj) { s.maj = t.maj; s.a = Date.now(); } }
}
const dernierDe = (t, types) => ([...(t.journal || [])].reverse().find(e => types.includes(e.type)) || {}).type;
function presence(t) {
  if (Date.now() - signaux[t.id].a > SILENCE_MS || dernierDe(t, ["page-quittee", "page-revenue", "debut", "reprise"]) === "page-quittee") return "parti";
  return dernierDe(t, ["inactif", "reprise-activite", "debut", "reprise", "choix"]) === "inactif" ? "inactif" : "actif";
}
const ilYA = ms => { const m = Math.floor((Date.now() - ms) / 60000); return m < 1 ? "il y a moins d'une minute" : m < 60 ? `il y a ${m} min` : "le " + fmtDate(ms); };
let dernierDirect = "";
function peindreDirect() {
  const ts = toutesT().filter(testDe); let html, present = false;
  if (erreur) html = `<div class="direct"><span class="point"></span><div><b>Suivi en direct interrompu</b><div class="meta">${echap(erreur)}</div></div></div>`;
  else {
    const t = ts.filter(t => !t.termine).sort((a, b) => signaux[b.id].a - signaux[a.id].a)[0], p = t && presence(t);
    present = !!p && p !== "parti";
    if (present) {
      const c = testDe(t), n = nbQuestions(t), titre = c.titre.split(" — ").slice(1).join(" — ");
      html = `<div class="direct ${p}"><span class="point"></span><div><b>${prenom} ${t.erreursDe ? "refait ses erreurs" : "est sur un test"} : ${echap(titreEleve(c))}</b>${t.appareil ? ` <span class="pastille ok">sur ${echap(t.appareil)}</span>` : ""}${titre ? ` <span class="meta">${echap(titre)}</span>` : ""}
        <div class="meta">${p === "inactif" ? "page ouverte, mais ne fait rien depuis plus de 3 min · " : ""}${Object.keys(t.reponses).length}/${n} répondues · commencé le ${fmtDate(t.debut)} · travail réel ${fmtDuree(tempsReel(t))} · <b>${txtSorties(t)}</b></div></div><a class="btn" href="#/resultat/${t.id}">voir sa copie</a></div>`;
    } else {
      const d = ts.sort((a, b) => signaux[b.id].a - signaux[a.id].a)[0];
      html = `<div class="direct"><span class="point"></span><div><b>${prenom} n'est pas sur un test</b><div class="meta">${d ? `Dernier : ${echap(titreEleve(testDe(d)))}${d.erreursDe ? " (erreurs refaites)" : ""}, ${d.termine ? "rendu" : "quitté sans rendre"} ${ilYA(signaux[d.id].a)} · ${txtSorties(d)}${d.appareil ? ` · sur ${echap(d.appareil)}` : ""}` : "Aucun test commencé pour l'instant."}</div></div></div>`;
    }
  }
  document.title = (present ? "🟢 En test · " : "") + TITRE_PAGE;
  if (html !== dernierDirect) $("#direct").innerHTML = dernierDirect = html;
}
async function suivre() {
  if (window.API_DISTANTE && document.hidden) return void setTimeout(suivre, 2000);  // téléphone en poche : on ne consomme rien
  const cle = () => toutesT().map(t => t.id + t.termine).sort().join(), avant = donnees && cle();
  try {
    const v = versionAcces, d = await api("api/admin");
    if (d.avertissement) erreur = d.avertissement; else { erreur = ""; donnees = d.tentatives || [];
      // Réglage changé depuis l'autre page admin (PC ou téléphone) : on le reprend, sauf si on vient de cliquer ici.
      if (d.acces && !envoiAcces && v === versionAcces && JSON.stringify(d.acces.ouverts) !== JSON.stringify(acces.ouverts)) { acces = d.acces; peindreAcces(); } }
  } catch (e) { erreur = (window.API_DISTANTE ? "Connexion impossible : " : "Serveur local injoignable : ") + e.message; }
  noterSignaux(); peindreDirect();
  // Test commencé ou rendu : le tableau de bord se met à jour sans bouger la page.
  if (!erreur && avant !== null && cle() !== avant && !envoiAcces && !/^#\/resultat/.test(location.hash)) { const y = scrollY; pageTableau(); scrollTo(0, y); }
  setTimeout(suivre, 10000);
}

route();
suivre();

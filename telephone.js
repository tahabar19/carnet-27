"use strict";
/* Version téléphone de la page admin : 3 onglets courts, l'essentiel seulement (le détail complet reste sur le PC).
   Mêmes données et mêmes réglages que admin.js, dont on réutilise les fonctions. */
(() => {
  const ICONES = { suivi: "M12 3v3m0 12v3M3 12h3m12 0h3", tests: "M4 6h16M4 12h16M4 18h10", niveau: "M5 20V11m7 9V5m7 15v-6" };
  const ONGLETS = [["suivi", "Suivi"], ["tests", "Tests"], ["niveau", "Niveau"]];
  const RUBS = [["Complet", 0], ["SVT", 1], ["Physique", 2], ["Chimie", 3], ["Maths", 4], ["Concours", 5]];  // Concours = vrais concours + blancs
  let onglet = sessionStorage.getItem("carnet-onglet") || "suivi", rub = +(sessionStorage.getItem("carnet-rub") || 0), voirRetires = false, toutes = false;

  const barre = document.createElement("nav"); barre.className = "onglets-tel"; barre.setAttribute("aria-label", "Rubriques");
  barre.innerHTML = ONGLETS.map(([id, lib]) => `<button data-onglet="${id}"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="${ICONES[id]}"/></svg>${lib}</button>`).join("");
  document.body.append(barre);
  const marquer = () => barre.querySelectorAll("button").forEach(b => b.setAttribute("aria-current", b.dataset.onglet === onglet && !location.hash.startsWith("#/resultat") ? "page" : "false"));
  barre.onclick = e => { const b = e.target.closest("[data-onglet]"); if (!b) return;
    onglet = b.dataset.onglet; sessionStorage.setItem("carnet-onglet", onglet);
    if (location.hash.startsWith("#/resultat")) location.hash = "#/"; else { pageTableau(); scrollTo(0, 0); } };
  window.addEventListener("hashchange", marquer);

  const ts = () => toutesT().filter(t => concoursParId(t.concours)).sort((a, b) => b.debut - a.debut);
  const chiffre = (lib, val) => `<div class="chiffre"><div class="meta">${lib}</div><b>${val}</b></div>`;

  // ----- Suivi : 4 chiffres et la liste de ses tests -----
  function suivi() {
    const l = ts(), k = indicateurs(l), d = k.finies[k.finies.length - 1];
    const ligne = t => { const c = concoursParId(t.concours), r = t.termine ? noter(t) : null, s = sortiesDe(t);
      return `<a class="ligne-tel" href="#/resultat/${t.id}"><div><b>${echap(titreCourt(c))}</b><div class="meta">${fmtDate(t.debut).slice(0, 5)} ${fmtDate(t.debut).slice(-5)} · ${fmtDuree(tempsReel(t))}${s.n ? ` · <span class="ko-txt">${s.n} sortie(s)</span>` : ""}${t.appareil ? " · " + echap(t.appareil) : ""}</div></div>
        <span class="${r ? "note-tel" : "pastille att"}">${r ? fr(r.sur20) : "en cours"}</span></a>`; };
    return `<div class="chiffres">${chiffre("Tests faits", `${k.faits.size}/${window.CONCOURS.filter(c => estOuvert(c.id) || k.faits.has(c.id)).length}`)}
      ${chiffre("Dernière note", d ? fr(noter(d).sur20) + "/20" : "—")}${chiffre("Réponses justes", k.vues ? Math.round(k.justes / k.vues * 100) + " %" : "—")}${chiffre("Travail réel", fmtDuree(k.temps))}</div>
    <h2>Ses tests</h2>
    ${l.length ? `<div class="liste-tel">${l.slice(0, toutes ? 999 : 6).map(ligne).join("")}</div>${l.length > 6 && !toutes ? `<button class="btn plein" id="toutes">Voir les ${l.length} tests</button>` : ""}`
      : `<div class="carte vide-etat">Aucun test pour l'instant.</div>`}`;
  }

  // ----- Niveau : une ligne par matière et les 5 notions à travailler -----
  function niveau() {
    const l = ts(), k = indicateurs(l), bn = bilanNotions(questionsVues(k.finies));
    const prio = bn.notions.filter(aTravailler).sort((a, b) => urgence(b) - urgence(a) || a.pct - b.pct).slice(0, 5);
    const moy = a => fr(Math.round(a.reduce((s, x) => s + x.note, 0) / a.length * 10) / 10);
    return `<h2>Par matière</h2><div class="liste-tel">${MATIERES.map(m => { const p = k.parM[m];
      return `<div class="ligne-tel"><div><b>${m}</b><div class="meta">${p.length ? `${p.length} test(s) · moyenne ${moy(p)}/20` : "pas encore testé"}</div></div><span class="note-tel">${p.length ? fr(p[p.length - 1].note) : "—"}</span></div>`; }).join("")}</div>
    <h2>À travailler en premier</h2>
    ${prio.length ? `<div class="liste-tel">${prio.map(x => `<div class="ligne-tel"><div><b>${echap(x.nom)}</b><div class="meta">${x.matiere} · ${x.justes}/${x.n} justes${nbConcours(x) ? ` · tombée ${nbConcours(x)} fois au concours` : ""}</div></div>${pastilleN(x)}</div>`).join("")}</div>`
      : `<div class="carte vide-etat">Rien à signaler pour l'instant.</div>`}
    <p class="meta">Le détail (les ${bn.notions.length} notions, les types d'erreurs, le temps par jour) est sur la page admin du PC.</p>`;
  }

  // ----- Tests : une matière à la fois, une ligne par test (remplace le panneau du PC, aussi quand admin.js le redessine) -----
  const rubriquesTel = () => { const r = rubriques(); return [...r.slice(0, 5), ["complet", "Concours", [...r[5][2], ...r[6][2]]]]; };
  window.panneauAcces = function () {
    const [, , liste] = rubriquesTel()[rub], n = c => passages(toutesT(), c.id), et = c => etatAcces(acces, c.id, n(c));
    const visibles = liste.filter(c => voirRetires || et(c) !== "retire"), retires = liste.filter(c => et(c) === "retire").length;
    const ligne = c => { const e = et(c), d = toutesT().filter(t => t.concours === c.id && t.termine).sort((a, b) => b.debut - a.debut)[0];
      const theme = c.titre.split(" — ").slice(1).join(" — "), v = correctionDe(acces, c.id);
      const opts = [...(d ? [["note", "Il voit sa note"], ["erreurs", "Il voit ses erreurs"], ["corrige", "Erreurs + bonnes réponses"]] : [["", e === "retire" ? "Retiré" : "Options"]]),
        e === "retire" ? ["remettre", "Remettre sur son site"] : ["retirer", "Retirer de son site"]];
      return `<div class="test-tel ${e}"><button class="oeil" data-ids="${c.id}" data-vers="${e === "ouvert" ? "grise" : "ouvert"}" aria-label="${e === "ouvert" ? "Griser" : "Ouvrir"} ${echap(titreEleve(c))}"${e === "retire" ? " disabled" : ""}>${OEIL(e !== "ouvert")}</button>
        <div class="nom"><b>${echap(nomTest(c))}</b>${d ? ` <span class="note-mini">${fr(noter(d).sur20)}</span>` : ""}<div class="meta">${echap(theme || (e === "ouvert" ? "ouvert" : e === "grise" ? "grisé" : "retiré"))}</div></div>
        <select data-test="${c.id}" aria-label="Réglage de ${echap(titreEleve(c))}">${opts.map(([val, t]) => `<option value="${val}"${val === (v || "note") || (!d && !val) ? " selected" : ""}>${t}</option>`).join("")}</select></div>`; };
    return `<div class="puces-tel" role="tablist">${RUBS.map(([t, i]) => `<button role="tab" data-rub="${i}" aria-selected="${i === rub}">${t}</button>`).join("")}</div>
    <div class="tete-tel"><span class="meta">${liste.filter(c => et(c) === "ouvert").length} ouvert(s)</span>
      <span><button class="lien" data-ids="${liste.filter(c => et(c) !== "retire").map(c => c.id)}" data-vers="ouvert">tout ouvrir</button> · <button class="lien" data-ids="${liste.filter(c => et(c) !== "retire").map(c => c.id)}" data-vers="grise">tout griser</button></span></div>
    <div class="liste-tel">${visibles.map(ligne).join("") || `<div class="ligne-tel meta">Tous les tests sont retirés.</div>`}</div>
    ${retires ? `<button class="lien" id="voirRetires">${voirRetires ? "cacher" : "voir"} les ${retires} test(s) retiré(s)</button>` : ""}
    <p class="meta" id="statutAcces" role="status">${echap(messageAcces)}</p>`;
  };

  window.pageTableau = function () {
    vue.className = "tel";
    vue.innerHTML = onglet === "tests" ? `<div id="acces">${panneauAcces()}</div>` : onglet === "niveau" ? niveau() : suivi();
    marquer();
    const z = $("#acces"); if (z) {
      z.onclick = e => { const b = e.target.closest("[data-rub], [data-ids], #voirRetires"); if (!b) return;
        if (b.dataset.rub) { rub = +b.dataset.rub; sessionStorage.setItem("carnet-rub", rub); voirRetires = false; peindreAcces(); }
        else if (b.id === "voirRetires") { voirRetires = !voirRetires; peindreAcces(); }
        else changerAcces(b.dataset.ids.split(",").filter(Boolean), b.dataset.vers); };
      z.onchange = e => { const s = e.target.closest("select[data-test]"); if (!s) return; const id = s.dataset.test, v = s.value;
        if (v === "retirer") changerAcces([id], "retire"); else if (v === "remettre") changerAcces([id], "grise");
        else if (v) changerCorrection(id, v === "note" ? "" : v); };
    }
    const b = $("#toutes"); if (b) b.onclick = () => { toutes = true; pageTableau(); };
  };
  if (document.querySelector(".kpis")) pageTableau();
})();

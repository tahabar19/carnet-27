"use strict";
/* Version téléphone de la page admin : mêmes données que sur le PC, rangées en 4 onglets.
   Le tableau de bord (admin.js) est découpé après chaque affichage ; la page du PC n'est pas touchée. */
(() => {
  const ONGLETS = [["direct", "Direct", "M12 3v3m0 12v3M3 12h3m12 0h3"], ["tests", "Tests", "M4 6h16M4 12h16M4 18h10"],
    ["copies", "Copies", "M7 3h8l4 4v14H7zM15 3v4h4"], ["niveau", "Niveau", "M5 20V11m7 9V5m7 15v-6"]];
  // Rubrique du tableau de bord → onglet (d'après son titre).
  const ranger = t => /travailler/i.test(t) ? "direct" : /Toutes les épreuves/.test(t) ? "copies" : /Ce que .* voit/.test(t) ? "tests" : "niveau";
  let actif = sessionStorage.getItem("carnet-onglet") || "direct", rub = +(sessionStorage.getItem("carnet-rub") || 0), voirRetires = false;

  const barre = document.createElement("nav"); barre.className = "onglets-tel"; barre.setAttribute("aria-label", "Rubriques");
  barre.innerHTML = ONGLETS.map(([id, lib, d]) => `<button data-onglet="${id}"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>${lib}</button>`).join("");
  document.body.append(barre);
  barre.onclick = e => { const b = e.target.closest("[data-onglet]"); if (!b) return; choisir(b.dataset.onglet);
    if (location.hash.startsWith("#/resultat")) location.hash = "#/"; else scrollTo(0, 0); };
  function choisir(id) {
    actif = id; sessionStorage.setItem("carnet-onglet", id);
    barre.querySelectorAll("button").forEach(b => b.setAttribute("aria-current", b.dataset.onglet === id && !location.hash.startsWith("#/resultat") ? "page" : "false"));
    document.querySelectorAll("#vue > .panneau").forEach(p => p.hidden = p.dataset.onglet !== id);
  }

  function decouper() {
    const vue = document.querySelector("#vue"); if (!vue.querySelector(".kpis") || vue.querySelector(".panneau")) return;
    const panneaux = Object.fromEntries(ONGLETS.map(([id]) => { const p = document.createElement("section"); p.className = "panneau"; p.dataset.onglet = id; return [id, p]; }));
    let ici = "direct";
    for (const n of [...vue.children]) {
      if (n.tagName === "H2") ici = ranger(n.textContent);
      if (n.id === "acces") ici = "tests";
      panneaux[ici].append(n);
    }
    vue.append(...Object.values(panneaux));
    // Copies : une carte par épreuve, chaque case garde le nom de sa colonne.
    panneaux.copies.querySelectorAll("table").forEach(t => { const tetes = [...t.querySelectorAll("thead th")].map(th => th.textContent);
      t.classList.add("cartes-tel"); t.querySelectorAll("tbody tr").forEach(tr => [...tr.children].forEach((td, i) => td.dataset.col = tetes[i] || "")); });
    // Tests : une matière à la fois, les tests retirés repliés.
    const acces = panneaux.tests.querySelector("#acces");
    const puces = document.createElement("div"); puces.className = "puces-tel"; puces.setAttribute("role", "tablist");
    puces.innerHTML = ["Complet", "SVT", "Physique", "Chimie", "Maths", "Concours", "Blancs"].map((t, i) => `<button role="tab" data-rub="${i}">${t}</button>`).join("")
      + `<label class="retires"><input type="checkbox"${voirRetires ? " checked" : ""}> voir les tests retirés</label>`;
    acces.before(puces);
    const appliquer = () => { acces.dataset.rub = rub; acces.classList.toggle("sans-retires", !voirRetires);
      puces.querySelectorAll("[data-rub]").forEach(b => b.setAttribute("aria-selected", +b.dataset.rub === rub)); };
    puces.onclick = e => { const b = e.target.closest("[data-rub]"); if (!b) return; rub = +b.dataset.rub; sessionStorage.setItem("carnet-rub", rub); appliquer(); };
    puces.querySelector("input").onchange = e => { voirRetires = e.target.checked; appliquer(); };
    appliquer();
    const lien = document.querySelector("#versAcces"); if (lien) lien.onclick = e => { e.preventDefault(); choisir("tests"); scrollTo(0, 0); };
    choisir(actif);
  }
  const avant = window.pageTableau;
  window.pageTableau = function () { const r = avant.apply(this, arguments); decouper(); return r; };
  window.addEventListener("hashchange", () => choisir(actif));
  decouper(); choisir(actif);
})();

"use strict";
/* Version téléphone de la page admin. Sur un grand écran, rien ne change : la page est exactement celle du PC.
   Sur un téléphone, rien n'est retiré : le tableau de bord d'admin.js est rangé en 4 onglets, les rubriques longues
   se replient, et l'accès aux tests a son propre panneau, pensé pour le doigt. */
(() => {
  const ETROIT = matchMedia("(max-width: 760px), (max-height: 500px) and (pointer: coarse)");
  ETROIT.addEventListener("change", () => location.reload());
  if (!ETROIT.matches) return;
  document.documentElement.classList.add("tel");

  const svg = d => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  const ONGLETS = [["suivi", "Suivi", "M3 12h4l3-8 4 16 3-8h4"], ["acces", "Accès", "M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z"],
    ["copies", "Copies", "M7 3h8l4 4v14H7zM15 3v4h4M10 12h6M10 16h6"], ["niveau", "Niveau", "M5 20V11m7 9V5m7 15v-6"]];
  const PUCES = ["Complet", "SVT", "Physique", "Chimie", "Maths", "Concours", "Blancs"];  // même ordre que rubriques()
  const garde = (k, v) => sessionStorage.setItem("carnet-" + k, v), lu = k => sessionStorage.getItem("carnet-" + k);
  let actif = ({ direct: "suivi", tests: "acces" })[lu("onglet")] || lu("onglet");
  if (!ONGLETS.some(o => o[0] === actif)) actif = "suivi";
  let rub = Math.min(+(lu("rub") || 0), PUCES.length - 1) || 0;

  // ---------- barre d'onglets ----------
  const barre = document.createElement("nav"); barre.className = "onglets-tel"; barre.setAttribute("aria-label", "Rubriques");
  barre.innerHTML = ONGLETS.map(([id, lib, d]) => `<button data-onglet="${id}">${svg(d)}${lib}</button>`).join("");
  document.body.append(barre);
  const surCopie = () => /^#\/resultat/.test(location.hash);
  function choisir(id, enHaut) {
    actif = id; garde("onglet", id);
    barre.querySelectorAll("button").forEach(b => b.setAttribute("aria-current", b.dataset.onglet === id && !surCopie() ? "page" : "false"));
    document.querySelectorAll("#vue > .panneau-tel").forEach(p => p.hidden = p.dataset.onglet !== id);
    if (enHaut) scrollTo(0, 0);
  }
  barre.onclick = e => { const b = e.target.closest("[data-onglet]"); if (!b) return;
    if (surCopie()) { actif = b.dataset.onglet; garde("onglet", actif); location.hash = "#/"; } else choisir(b.dataset.onglet, true); };
  window.addEventListener("hashchange", () => choisir(actif));

  // ---------- accès : ouvert / grisé / retiré, et ce qu'il voit d'un test rendu ----------
  // Mêmes attributs que le panneau du PC (data-ids, data-corr, data-vers) : c'est le gestionnaire d'admin.js qui enregistre.
  const NOMS_ETAT = { ouvert: "Ouvert", grise: "Grisé", retire: "Retiré" };
  window.panneauAcces = function () {
    const rs = rubriques(), [, titre, liste] = rs[rub] || rs[0], n = c => passages(toutesT(), c.id), et = c => etatAcces(acces, c.id, n(c));
    const dernier = c => toutesT().filter(t => t.concours === c.id && t.termine).sort((a, b) => b.debut - a.debut)[0];
    const nb = e => liste.filter(c => et(c) === e).length;
    const bouton = (attrs, lib, choisi, cle, cl = "") => `<button class="${cl}" data-cle="${cle}" aria-pressed="${choisi}"${choisi ? "" : " " + attrs}>${lib}</button>`;
    const ligne = c => {
      const e = et(c), d = dernier(c), v = correctionDe(acces, c.id), t0 = c.titre.split(" — ")[0], theme = c.titre.slice(t0.length + 3);
      const detail = [t0 === nomTest(c) || c.diag || c.id === "blanc-00" ? "" : t0, theme].filter(Boolean).join(" — ");
      return `<div class="test-tel ${e}">
        <div class="haut"><div class="nom"><b>${echap(nomTest(c))}</b>${detail ? `<div class="meta">${echap(detail)}</div>` : ""}</div>
          ${d ? `<span class="pastille ok">passé ${n(c)}× · ${fr(noter(d).sur20)}</span>` : ""}</div>
        <div class="seg trois" role="group" aria-label="Accès de ${prenom} à ${echap(titreEleve(c))}">
          ${["ouvert", "grise", "retire"].map(x => bouton(`data-ids="${c.id}" data-vers="${x}"`, NOMS_ETAT[x], e === x, `a${c.id}${x}`, x)).join("")}</div>
        ${d && e !== "retire" ? `<div class="corr-tel"><span class="meta">Il voit</span><div class="seg" role="group" aria-label="Correction de ${echap(titreEleve(c))}">
          ${[["", "sa note"], ["erreurs", "ses erreurs"], ["corrige", "+ réponses"]].map(([x, lib]) => bouton(`data-corr="${c.id}" data-vers="${x}"`, lib, v === x, `c${c.id}${x}`)).join("")}</div></div>
          ${v && e === "ouvert" ? `<div class="meta petit">La correction reste cachée tant que le test est ouvert.</div>` : ""}` : ""}
      </div>`;
    };
    return `<h2>Ce que ${prenom} voit</h2>
    <p class="aide"><b class="ok-txt">Ouvert</b> : il peut le passer · <b>Grisé</b> : il le voit sans pouvoir l'ouvrir · <b class="ko-txt">Retiré</b> : il ne le voit pas. Un test rendu se grise tout seul : remets-le sur « Ouvert » pour qu'il le refasse.</p>
    <div class="puces-tel" role="tablist" aria-label="Matière">${rs.map(([, , l], i) => `<button role="tab" data-rub="${i}" aria-selected="${i === rub}">${PUCES[i]} <span class="nb">${l.filter(c => et(c) === "ouvert").length}</span></button>`).join("")}</div>
    <div class="tete-tel"><b>${echap(titre)}</b><span class="meta">${nb("ouvert")} ouvert(s) · ${nb("grise")} grisé(s) · ${nb("retire")} retiré(s)</span></div>
    <div class="tous-tel">${[["ouvert", "Tout ouvrir"], ["grise", "Tout griser"], ["retire", "Tout retirer"]].map(([x, lib]) => `<button class="btn" data-cle="t${rub}${x}" data-ids="${liste.map(c => c.id).join(",")}" data-vers="${x}">${lib}</button>`).join("")}</div>
    <div class="liste-acces">${liste.map(ligne).join("") || `<div class="meta">Aucun test dans cette rubrique.</div>`}</div>
    <p id="statutAcces" class="toast-tel${messageAcces.startsWith("Pas") ? " ko" : ""}" role="status">${echap(messageAcces)}</p>`;
  };

  // ---------- copies : une carte courte par épreuve ----------
  const carteCopie = t => {
    const c = concoursParId(t.concours), r = t.termine ? noter(t) : null, s = sortiesDe(t), app = t.appareils || (t.appareil ? [t.appareil] : []);
    return `<div class="copie-tel">
      <a class="corps" href="#/resultat/${t.id}"><div class="nom"><b>${echap(titreCourt(c))}</b>${t.mode === "complet" ? "" : ` <span class="meta">${nomMode(t.mode)}</span>`}
        <div class="meta">${fmtDate(t.debut)}${app.length ? " · " + echap(app.join(", ")) : ""}</div>
        <div class="meta">travail réel <b>${fmtDuree(tempsReel(t))}</b> · chrono ${fmtDuree(t.actifS)} · ${s.n ? `<b class="ko-txt">${s.n} sortie(s)</b> (${fmtDuree(s.dehorsS)} dehors)` : "0 sortie"}</div>
        ${r && r.matieres.length > 1 ? `<div class="meta">${r.matieres.map(m => `${m.nom} ${fr(m.sur20)}`).join(" · ")}</div>` : ""}</div>
        <div class="note-tel">${r ? `${fr(r.sur20)}<span>/20</span>${r.elimine ? '<div class="pastille ko">éliminé</div>' : ""}` : `<span class="pastille att">en cours</span>`}</div></a>
      <div class="pied-copie"><a href="#/resultat/${t.id}">voir la copie</a><button class="lien" data-suppr-tel="${t.id}">supprimer</button></div></div>`;
  };

  // ---------- rangement du tableau de bord ----------
  const CLES = [[/travailler/i, "prio", true], [/Notes par mati/i, "notes", true], [/Carte de ses/i, "carte", false], [/Jusqu'où/i, "niveaux", false],
    [/D'où viennent/i, "types", false], [/Temps de travail/i, "jours", false]];
  function plier(h2, noeuds) {
    const [, cle, ouvert] = CLES.find(([re]) => re.test(h2.textContent)) || [null, h2.textContent.slice(0, 20), false];
    const d = document.createElement("details"); d.className = "rubrique-tel";
    d.open = lu("pli-" + cle) ? lu("pli-" + cle) === "1" : ouvert;
    const s = document.createElement("summary"); s.innerHTML = `<span>${h2.innerHTML}</span>`;
    d.append(s, ...noeuds); d.ontoggle = () => garde("pli-" + cle, d.open ? "1" : "0");
    return d;
  }
  function ranger() {
    if (!vue.querySelector(".kpis") || vue.querySelector(".panneau-tel")) return;
    const p = Object.fromEntries(ONGLETS.map(([id]) => { const s = document.createElement("section"); s.className = "panneau-tel"; s.dataset.onglet = id; return [id, s]; }));
    const groupes = [{ h2: null, noeuds: [] }];
    for (const nd of [...vue.children]) {
      if (nd.id === "acces") p.acces.append(nd);
      else if (nd.tagName === "H2") groupes.push({ h2: nd, noeuds: [] });
      else groupes[groupes.length - 1].noeuds.push(nd);
    }
    const ts = toutesT().filter(t => concoursParId(t.concours)).sort((a, b) => b.debut - a.debut);
    const vide = `<div class="carte vide-etat">Aucune épreuve pour l'instant.</div>`;
    p.suivi.append(...groupes.shift().noeuds);  // titre, liens, chiffres
    p.suivi.insertAdjacentHTML("beforeend", `<h2>Dernières copies</h2>${ts.length ? `<div class="liste-copies">${ts.slice(0, 3).map(carteCopie).join("")}</div>
      ${ts.length > 3 ? `<button class="btn plein" id="versCopies">Toutes les copies (${ts.length})</button>` : ""}` : vide}`);
    for (const g of groupes) {
      if (/Toutes les épreuves/.test(g.h2.textContent)) {
        p.copies.innerHTML = `<h2>Toutes les épreuves <span class="meta">${ts.length}</span></h2>${ts.length ? `<div class="liste-copies">${ts.map(carteCopie).join("")}</div>` : vide}`;
        const cache = document.createElement("div"); cache.hidden = true; cache.append(...g.noeuds);  // gardé caché : ses boutons « supprimer » servent encore
        p.copies.append(cache);
      } else p.niveau.append(plier(g.h2, g.noeuds));
    }
    for (const g of groupes) g.h2.remove();  // les titres d'origine : repris dans les onglets
    vue.append(...Object.values(p));
    vue.querySelectorAll("[data-suppr-tel]").forEach(b => b.onclick = () => { const o = vue.querySelector(`[data-suppr="${b.dataset.supprTel}"]`); if (o) o.click(); });
    const lien = $("#versAcces"); if (lien) lien.onclick = e => { e.preventDefault(); choisir("acces", true); };
    const tout = $("#versCopies"); if (tout) tout.onclick = () => choisir("copies", true);
    $("#acces").addEventListener("click", e => { const b = e.target.closest("[data-rub]"); if (!b) return;
      rub = +b.dataset.rub; garde("rub", rub); peindreAcces(); const r = $(`[data-rub="${rub}"]`); if (r) { r.focus(); r.scrollIntoView({ inline: "center", block: "nearest" }); } });
    // Dans l'appli Android, le fichier exporté part dans « Téléchargements ».
    const ex = $("#exporter"); if (ex && window.CarnetAndroid) ex.onclick = e => { e.preventDefault();
      CarnetAndroid.enregistrer(`qcm-medecine-resultats-${jourDe(Date.now())}.json`, JSON.stringify({ eleve: ELEVE.nom, acces, tentatives: toutesT() }, null, 1)); };
    choisir(actif);
  }
  const avant = window.pageTableau;
  window.pageTableau = function () { const r = avant.apply(this, arguments); ranger(); return r; };
  // Le tableau de bord a pu s'afficher avant ce fichier : on le redessine pour avoir le panneau d'accès du téléphone.
  if (typeof vue !== "undefined" && vue.querySelector(".kpis")) pageTableau(); else choisir(actif);
})();

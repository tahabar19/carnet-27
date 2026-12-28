"use strict";
/* Connexion : le code est vérifié par la base (fonction qcm_admin). Sans lui, rien n'est envoyé à cette page. */
(() => {
  const CLE = "carnet-code", { url, cle } = window.CONFIG.supabase;
  async function appel(code, action, corps = {}) {
    let r;
    try {
      r = await fetch(`${url}/rest/v1/rpc/qcm_admin`, { method: "POST", signal: AbortSignal.timeout(20000),
        headers: { apikey: cle, Authorization: "Bearer " + cle, "Content-Type": "application/json" }, body: JSON.stringify({ code, action, corps }) });
    } catch { throw new Error("pas de connexion Internet"); }
    const j = await r.json().catch(() => null);
    if (j && j.refuse) throw Object.assign(new Error("code refusé"), { refuse: true });
    if (j && j.bloque) throw new Error("trop de codes faux, réessaie dans 15 minutes");
    if (r.ok) return j;
    throw new Error((j && j.message) || "HTTP " + r.status);
  }
  const sortir = () => { localStorage.removeItem(CLE); localStorage.removeItem("carnet-nom"); location.reload(); };
  window.API_DISTANTE = async (chemin, corps) => {
    try { return await appel(localStorage.getItem(CLE), chemin === "api/admin" ? "lire" : chemin.replace("api/admin/", ""), corps); }
    catch (e) { if (e.refuse) sortir(); throw e; }
  };
  document.querySelector("#sortir").onclick = sortir;
  /* Nouvelle version publiée : la page se recharge toute seule, à l'ouverture et quand on y revient. Sans cela, le téléphone
     peut garder l'ancienne page 10 minutes. Une seule fois par version, et jamais pendant l'enregistrement d'un réglage. */
  let derniereVerif = 0;
  async function mettreAJour() {
    if (document.hidden || Date.now() - derniereVerif < 30000) return; derniereVerif = Date.now();
    try {
      const h = await (await fetch("index.html?t=" + Date.now(), { cache: "no-store", signal: AbortSignal.timeout(20000) })).text(), v = (/VERSION = "(\w+)"/.exec(h) || [])[1];
      if (!v || v === window.VERSION || sessionStorage.getItem("carnet-version") === v || (typeof envoiAcces !== "undefined" && envoiAcces)) return;
      sessionStorage.setItem("carnet-version", v); location.reload();
    } catch { /* hors ligne : on garde la page actuelle */ }
  }
  mettreAJour(); document.addEventListener("visibilitychange", mettreAJour);
  const charger = src => new Promise((ok, ko) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = ko; document.body.append(s); });
  async function ouvrir() {
    document.body.classList.add("ouvert");
    for (const f of window.FICHIERS) await charger(f);
  }
  if (localStorage.getItem(CLE) && localStorage.getItem("carnet-nom")) return ouvrir();
  const f = document.querySelector("#connexion"), m = document.querySelector("#message");
  f.hidden = false;
  f.onsubmit = async e => {
    e.preventDefault(); const code = f.code.value.trim().toLowerCase().replace(/[^a-z0-9]/g, "");
    if (!code) return; m.textContent = "Vérification…";
    try { const d = await appel(code, "lire"); localStorage.setItem("carnet-nom", d.nom || "Élève"); localStorage.setItem(CLE, code); location.reload(); }
    catch (x) { m.textContent = x.refuse ? "Code refusé." : "Impossible : " + x.message + "."; }
  };
})();

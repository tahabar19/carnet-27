#!/usr/bin/env python3
"""Recopie les fichiers communs depuis ../qcm-medecine et refait index.html. À lancer avant chaque publication."""
import hashlib, pathlib, shutil
ICI = pathlib.Path(__file__).resolve().parent; SOURCE = ICI.parent / "qcm-medecine"
FICHIERS = ["donnees.js", "donnees-blancs.js", "notions.js", "commun.js", "admin.js"]
PROPRES = ["telephone.js"]  # propres à ce projet, après admin.js
for f in [*FICHIERS, "style.css"]: shutil.copy(SOURCE / f, ICI / f)
v = lambda f: f"{f}?v={hashlib.md5((ICI / f).read_bytes()).hexdigest()[:8]}"
VERSION = hashlib.md5("".join(v(f) for f in [*FICHIERS, *PROPRES, "style.css", "telephone.css", "config.js", "acces.js"]).encode()).hexdigest()[:8]  # lue par acces.js
(ICI / "index.html").write_text(f"""<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Carnet</title>
<link rel="stylesheet" href="{v('style.css')}">
<link rel="stylesheet" href="{v('telephone.css')}">
<link rel="manifest" href="manifest.json">
<link rel="apple-touch-icon" href="icone-180.png">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Carnet">
<meta name="theme-color" content="#ffffff">
<style>
body:not(.ouvert) .barre, body:not(.ouvert) #direct {{ display: none }}
#connexion {{ max-width: 340px; margin: 18vh auto 0; display: grid; gap: 12px }} #connexion[hidden] {{ display: none }}
#connexion input {{ font: inherit; font-size: 17px; padding: 11px 12px; border: 1px solid var(--ligne); border-radius: 8px; width: 100% }}
</style>
</head>
<body>
<header class="barre"><a href="#/" class="logo"><b>Carnet</b></a><nav><a href="#/">Tableau de bord</a></nav><div class="profil"><button class="lien" id="sortir">se déconnecter</button></div></header>
<div id="direct" role="status" aria-live="polite"></div>
<main id="vue"><form id="connexion" class="carte" hidden><label for="code"><b>Code d'accès</b></label>
<input id="code" name="code" type="password" autocomplete="current-password" autocapitalize="none" autocorrect="off" spellcheck="false">
<button class="btn principal">Entrer</button><div id="message" class="meta" role="status"></div></form></main>
<script src="{v('config.js')}"></script>
<script>window.VERSION = "{VERSION}"; window.FICHIERS = {[v(f) for f in FICHIERS + PROPRES]};</script>
<script src="{v('acces.js')}"></script>
</body>
</html>
""", encoding="utf-8")
print("à jour")

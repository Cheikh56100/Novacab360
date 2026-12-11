# Novacab Process 0.6.172 — Indicateurs interactifs et PDF amélioré

## Indicateurs interactifs
- Les volumes par collaborateur et les nombres de dossiers dans la répartition CDM sont cliquables.
- Un clic sur un collaborateur (par exemple GABA Nadine — 55 dossiers) ouvre une fenêtre listant tous ses dossiers du périmètre filtré.
- Le détail affiche les 12 champs budgétaires individuels, avec les valeurs manquantes clairement signalées.
- Les portefeuilles CDM, les dossiers du Top 10, les KPI de budgets renseignés et les budgets manquants ouvrent également leur liste détaillée.
- Les affectations et les budgets proviennent des données Novacab déjà chargées ; aucune donnée n’est créée ou modifiée par cette consultation.

## Export PDF
- Les quatre indicateurs de synthèse ont été réorganisés en cartes verticales.
- Les libellés et montants disposent désormais d’un espacement visuel plus important et d’une séparation dédiée, notamment pour les totaux HT et TTC.
- Le détail budgétaire et la synthèse CDM/collaborateurs sont conservés.

## Vérifications
- Tests ciblés des indicateurs interactifs et de la mise en page PDF : 10 réussis.
- Tests automatisés complets : 432 réussis, 1 ignoré, 0 échec.
- JSX vérifié par le compilateur TypeScript.
- Build Vite non exécuté : exécutable Vite absent de l’environnement.

# 0.6.158 — Cockpit financier alimenté par le Budget

- Lecture en temps réel des lignes `process_client_budgets` dans Administration & Direction / Cockpit financier.
- Synthèse financière enrichie des budgets annuels HT/TTC et de leur équivalent mensuel HT.
- Onglet Honoraires : ajout d’une vue de référence par client reprenant périodicité, comptabilité, BOX, paie, bilan/AG et totaux HT/TTC.
- Seuls les clients actifs du portefeuille sont intégrés ; dossiers inactifs, transférés et archivés exclus.
- Les factures émises, encaissements et charges restent des données réelles séparées du budget contractuel : aucun double comptage.
- Les anciens profils et historiques d’honoraires sont conservés pour les outils de suivi historiques.

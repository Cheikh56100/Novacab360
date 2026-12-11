# Novacab Process 0.6.151 — Périodicité de facturation et exclusion des dossiers sortis

- Ajout d’un champ modifiable « Périodicité de facturation » par dossier : Mensuel ou Annuel, avec sauvegarde dans `process_client_budgets.billing_mode` et mise à jour du nombre de factures (12 en mensuel, 1 en annuel).
- Les montants mensuels et annuels restent modifiables séparément ; changer la périodicité ne modifie pas le prix annuel du contrat ni ne multiplie artificiellement le chiffre d’affaires prévisionnel.
- Les dossiers dont le statut Novacab est Transféré ou Archivé, ainsi que ceux portant le marqueur d’archivage administratif, sont exclus du comparatif budgétaire, des indicateurs et des totaux HT/TTC.
- Les dossiers et leurs budgets enregistrés ne sont pas supprimés : ils restent dans le référentiel Novacab et dans la table de budgets pour conserver l’historique.
- Aucun changement de schéma Supabase requis.

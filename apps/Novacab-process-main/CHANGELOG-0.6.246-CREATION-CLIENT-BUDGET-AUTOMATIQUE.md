# Novacab Process 0.6.246 — Budget automatique à la création d'un client

- Dans **Création de clients > Budget du client**, seules cinq données sont saisies : NB PAIE, P.U PAIE HT, COMPTA HT mensuelle, BILAN HT annuel et AG HT annuel.
- Les autres montants sont calculés et affichés en lecture seule : paie mensuelle et annuelle, cumul bilan + AG, équivalent mensuel bilan + AG, total comptabilité mensuel et annuel, total paie + comptabilité mensuel et annuel, TTC.
- Formules : paie mensuelle = nombre de paies × prix unitaire ; bilan + AG annuel = bilan annuel + AG annuel ; mensualisation = annuel / 12 ; total annuel HT = (comptabilité mensuelle + bilan/AG mensualisé + paie mensuelle) × 12.
- TVA affichée à 20 % par défaut, 0 % pour « Franchise en base » et « Non applicable ».
- Les montants bilan et AG restent stockés séparément dans `ldm_prospects`.
- À l'approbation de l'ouverture, le budget calculé est synchronisé dans `process_client_budgets` et rattaché au nouveau client, pour alimenter le module Budget existant.
- Migration à appliquer : `supabase/migrations/20270111_process_client_creation_budget_automation.sql`.
- Novacab Compta n'est pas modifié.

# Novacab Compta 0.6.76 — Budget automatique à la création d'un client

- Formulaire aligné sur Novacab Process : cinq champs seulement (NB PAIE, P.U PAIE HT, COMPTA HT / MOIS, BILAN HT / AN, AG HT / AN).
- Les autres montants sont calculés automatiquement et affichés en lecture seule : paie mensuelle et annuelle, bilan + AG annuel et mensuel, totaux comptabilité et totaux HT/TTC annuels.
- Les données bilan et AG sont persistées séparément dans `ldm_prospects`.
- À la validation de l'ouverture, Compta synchronise le budget initial dans `process_client_budgets`, rattaché au client créé.
- La migration `20270111_process_client_creation_budget_automation.sql` est commune à Process et Compta. Si elle a déjà été appliquée pour Process sur le même projet Supabase, ne pas la rejouer : les colonnes et la fonction sont partagées.

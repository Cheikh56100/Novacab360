# Changelog — NOVACAB 360 v0.8.13

## Facturation mutualisée
- Ajout de `@novacab/billing` : calcul commercial, soldes, créances échues, validation des règlements et dépôt Supabase injecté.
- Raccordement du cockpit financier Process, du suivi des encaissements et des fiches clients Process/Compta.
- Les RPC `pilotage_register_receipt` et `pilotage_confirm_bank_match` restent les seules voies d’écriture pour les opérations d’encaissement/rapprochement.
- `fee_invoices` est conservée comme source legacy à rapprocher ; aucune migration de données automatique.
- Aucune migration ni donnée Supabase modifiée.

## Tests
- CORE : 66/66.
- Process : 766 réussis, 1 ignoré, 0 échec.
- Compta : 320/320.

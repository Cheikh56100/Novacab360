# Rapport — 0.8.126

## Cause
La requête du tableau de bord demandait `invoice_id` directement dans `pilotage_receipts`. L'inspection du schéma réel Supabase confirme que cette colonne n'existe pas. Les affectations facture/règlement sont stockées dans `pilotage_receipt_allocations` (et les rapprochements bancaires dans `pilotage_bank_matches`).

## Correctif
La requête du tableau de bord sélectionne maintenant uniquement `id, client_id, receipt_date, amount, payment_method, payer_label`. Le total des encaissements par date n'a pas besoin de l'identifiant de facture.

## Vérification
- Requête SQL de contrôle sur les colonnes sélectionnées exécutée avec succès sur le projet Supabase.
- 30 tests Node réussis.
- Transpilation JSX de DashboardPage.jsx réussie.
- Aucun changement de base de données / aucune migration nécessaire.
- Build Vite non exécuté dans cet environnement.

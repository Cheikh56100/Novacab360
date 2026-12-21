# Rapport de correction 0.8.121

## Diagnostic confirmé en production
Les journaux Supabase du 18/12/2026 montrent que les POST vers `pilotage_invoices` échouaient avec le code PostgreSQL `42703` : `record "new" has no field "quote_number"`. Le trigger `pilotage_assign_commercial_number()` évaluait une condition qui accédait à `NEW.quote_number` même lors d’un INSERT dans `pilotage_invoices`. Ce défaut explique les échecs systématiques de la reprise.

## Correctifs
- Trigger corrigé et migration appliquée au projet Supabase `ybewryneaksqhtlagvxk`.
- Chargement des adresses depuis `pilotage_client_profiles.legal` (head_office, address_extra, postal_code, city, country), en complément de `clients.data`.
- Messages d’erreur d’import enrichis avec code, numéro de pièce et détails Supabase.

## Vérifications
- Tests unitaires facturation et packages billing : 25 réussis, 0 échec, dont 2 tests de récupération des adresses.
- Contrôle Supabase : 0 facture MyUnisoft présente avant la reprise ; aucune facture n’a été créée automatiquement pendant le correctif. L’utilisateur peut relancer les 29 factures depuis l’écran. Les doublons restent protégés par les références source et les numéros de pièce.
- Build Vite tenté : non exécuté, car `vite` n’est pas installé dans cet environnement (`vite: not found`).

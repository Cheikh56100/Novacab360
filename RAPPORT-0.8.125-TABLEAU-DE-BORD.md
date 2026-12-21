# Rapport de vérification — 0.8.125

## Fonctionnalités
Le menu principal propose désormais Tableau de bord, Facturation et Encaissements. Dans Facturation > Factures, les listes peuvent être filtrées par client et par famille de mission. Le tableau de bord présente CA HT/TTC net des avoirs, règlements reçus sur la période, encours après règlements et avoirs, retards, évolution mensuelle, ventilation client et ventilation mission. Les périodes peuvent être choisies par exercice ou dates personnalisées.

## Vérifications réalisées
- 29 tests Node réussis (0 échec), dont tests de calcul des indicateurs, déduction des avoirs et filtres client/mission.
- Transpilation JSX validée pour App.jsx, BillingPage.jsx et DashboardPage.jsx.
- Aucune migration Supabase requise.
- Le build Vite n’a pas pu être exécuté : l’exécutable `vite` n’est pas présent dans l’environnement (`vite: not found`).

# Correctif 0.6.110 — Harmonisation des cartes encore claires

## Périmètre
- Rapports personnalisés : cartes KPI et indicateurs secondaires en bleu nuit, textes blancs / gris clair.
- Référentiel Novacab / clients : bandeau de connexion, compteurs actifs/inactifs/archivés/tous, panneau de liste et recherche en Dark Premium.
- Tableau de pilotage : cartes de synthèse, KPI, graphiques et filtres avec fonds sombres et contrastes renforcés.
- Suivi des bilans : cartes KPI et synthèses en bleu nuit.

## Compatibilité
- Styles limités à l'affichage écran (`@media screen`).
- Les exports et impressions PDF conservent leurs fonds clairs.
- Aucune modification métier, donnée, règle d'accès ou migration Supabase.

## Vérifications
- `npm test` : 362 réussis, 0 échec, 1 ignoré (363 tests au total).
- Compilation Vite non exécutée : le binaire `vite` n'est pas présent dans `node_modules/.bin` de l'environnement.

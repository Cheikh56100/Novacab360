# NOVACAB 360 — v0.8.31 — Suivi Avis phase 3

## Historique multi-imports et comparaison

- L’onglet Imports affiche les 100 derniers imports visibles du portefeuille, avec campagne, dates, volumes enregistrés/ignorés et accès à chaque instantané.
- Possibilité de recharger un ancien instantané dans l’onglet Dossiers sans écraser les autres imports.
- Comparaison de deux imports existants par SIREN et avis par taxe, année et référence/identifiants source disponibles.
- Détection des nouveaux dossiers, dossiers absents du nouvel export, nouveaux avis, avis absents du nouvel export et changements de montants/statuts/libellés/variations/anomalies.
- Les instantanés ne sont jamais modifiés. « Avis disparu » signifie seulement absent du nouvel export comparé, pas extinction d’une dette.
- Comparaison exécutée à la demande depuis les lignes déjà protégées par RLS ; aucune nouvelle table, RPC, migration ou modification Supabase.
- Aucune nouvelle règle métier ne qualifie un montant fiscal comme dette exigible.

## Tests exécutés dans cet environnement

- Tests ciblés `@novacab/tax-notices` : 10 réussis, 0 échec.
- `node --check` sur le module métier : réussi.
- Transpilation syntaxique JSX via TypeScript : 0 diagnostic.
- Build Vite complet non exécuté ; recette Windows et recette des habilitations multi-profils restent nécessaires.

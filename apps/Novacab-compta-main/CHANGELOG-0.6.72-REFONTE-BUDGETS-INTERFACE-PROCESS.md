# Novacab Compta 0.6.72 — Refonte de l’espace Budgets

## Objectif

Novacab Compta reprend désormais le composant `StrategicDashboard` déjà utilisé par Novacab Process pour afficher le budget. Les deux logiciels utilisent ainsi la même interface et les mêmes interactions pour le tableau budgétaire.

## Changements

- Remplacement de l’ancienne page de saisie simplifiée `BudgetsClientsPage` dans le parcours Suivi annuel > Budgets.
- Réutilisation du composant `src/strategic/StrategicDashboard.jsx`, identique à celui de Novacab Process 0.6.242.
- Conservation des trois onglets interactifs : « Tableau des budgets », « Exports » et « Indicateurs ».
- Conservation de la passerelle vers le référentiel budgétaire partagé `process_client_budgets`.
- Ajout du bouton d’actualisation relié au rafraîchissement du workspace partagé.
- Aucun changement de schéma Supabase, de RLS, de fonction SQL ou d’Edge Function.
- Novacab Process n’a pas été modifié.

## Contrôles

- Tests automatisés Compta : 202 réussis, 0 échec.
- Tests ciblés de parité des trois onglets : réussis.
- Le build Vite n’a pas été exécuté dans cet environnement (dépendances `node_modules` absentes).

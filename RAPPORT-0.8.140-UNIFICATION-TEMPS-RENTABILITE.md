# NOVACAB 360 — 0.8.140 : unification NOVACAB Temps / rentabilité Process

## Diagnostic confirmé

- NOVACAB Temps écrit dans `public.novacab_time_entries`, avec `owner_id`, `entry_date`, `client_id`, `activity_scope`, `duration_minutes` et `is_billable`.
- La validation hebdomadaire personnelle est enregistrée dans `public.novacab_time_week_validations` (une ligne par collaborateur, portefeuille et semaine).
- L'ancien suivi Process utilisait `public.process_client_time_entries`, avec un autre modèle et un workflow de validation par responsable.
- Les deux tables de temps contenaient **0 ligne** lors de l'audit du 19/12/2026 : aucune reprise de saisie n'était nécessaire.
- `process_collaborator_costs.annual_productive_hours` existe déjà en base mais n'était pas exposé dans le formulaire de paramétrage.

## Réalisation

1. NOVACAB Temps devient la source de vérité consommée par le calcul de rentabilité de Process.
2. Ajout d'un adaptateur qui associe `owner_id` à `team.id` via `team.auth_user_id` et transforme `entry_date` en `work_date`.
3. Seules les saisies client des semaines validées par le collaborateur sont prises en compte. Une semaine validée mais incomplète reste comptabilisée ; les activités internes sont exclues de la marge client.
4. Le panneau de rentabilité Process charge les heures de NOVACAB Temps, les validations hebdomadaires, les factures, les encaissements et les coûts collaborateurs.
5. Ajout d'un tableau de rentabilité réelle par dossier : CA HT net des avoirs, encaissé, temps validé, coût de production, marge brute et budget HT.
6. Le champ « Heures productives annuelles » est désormais paramétrable avec le coût employeur. Le calcul du coût horaire est `coût employeur annuel / heures productives annuelles`.
7. L'ancien écran de saisie Process est neutralisé et renvoie vers NOVACAB Temps. Il n'écrit plus dans le référentiel parallèle.
8. La table historique `process_client_time_entries` est conservée ; aucune suppression ni migration destructive n'a été effectuée.

## Sécurité Supabase

Migration appliquée au projet `ybewryneaksqhtlagvxk` : `20261219013140_process_novacab_temps_profitability_read`.

Elle ajoute uniquement des policies `SELECT` pour les responsables autorisés par `process_can_manage_collaborator_costs(portefeuille_id)` sur les saisies et validations NOVACAB Temps, ainsi que deux index de lecture. Les droits d'écriture personnels du module Temps ne sont pas modifiés. Les coûts collaborateurs restent protégés par leurs policies existantes.

Vérification après application : les deux policies de lecture sont présentes sur les tables attendues.

## Vérifications

- NOVACAB Process : 779 tests, 778 réussis, 0 échec, 1 ignoré.
- NOVACAB Temps : 20 tests réussis, 0 échec.
- Transpilation JSX/JS des trois fichiers modifiés : OK.
- Build Vite Process non exécuté : `vite` n'est pas installé dans l'environnement de travail.

## À poursuivre dans le lot suivant

- Budgets d'heures par dossier et comparaison réalisé / budgété.
- Vue des temps internes et taux d'utilisation global, sans les imputer à la marge client.
- Vérification de bout en bout avec de vraies saisies, après utilisation du module par les collaborateurs.
- Retrait définitif de l'ancien référentiel Process uniquement après une période de confirmation sans dépendance.

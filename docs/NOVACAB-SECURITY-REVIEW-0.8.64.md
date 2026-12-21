# Revue de sécurité NOVACAB 360 — 0.8.64

Date : 16 décembre 2026

## Périmètre contrôlé

- Accès équipe (`public.team`) : lecture au périmètre du portefeuille ; écritures réservées au Super Admin ou à l'administrateur du cabinet via le helper serveur.
- Prévention de l'élévation de privilèges : un administrateur de cabinet ne peut pas attribuer `super_admin` dans `role` ou `roles`, rattacher directement un `auth_user_id` existant, ni déplacer un membre vers un autre portefeuille.
- Les opérations d'invitation des Edge Functions de confiance utilisant `service_role` restent compatibles.
- Abonnements : lecture du cabinet sur son propre abonnement ; INSERT, UPDATE et DELETE réservés au Super Admin.
- Accès logiciels : vérification des policies cabinet et collaborateur ; les dérogations individuelles restent subordonnées à l'accès du cabinet et à l'état disponible du logiciel.
- Dossiers et tâches : relecture des policies clients et tâches, notamment du garde-fou restrictif de périmètre dossier.

## Modifications appliquées

- Migration `novacab_team_member_admin_write_scope_20261216` : suppression de la policy globale permissive sur `team` et séparation SELECT / INSERT / UPDATE / DELETE.
- Migration `novacab_team_admin_privilege_escalation_guard_20261216` : trigger serveur sur INSERT/UPDATE de `team` et contrôle anti-élévation.
- Migration `novacab_team_admin_superadmin_update_policy_fix_20261216` : le Super Admin conserve ses droits de plateforme, tandis que le cabinet ne peut pas s'attribuer le rôle plateforme.
- Nettoyage de la fonction temporaire de garde remplacée.

## Vérifications réalisées

- Policies RLS relues dans `pg_policies` après déploiement.
- Trigger `novacab_guard_team_admin_write` confirmé actif sur `public.team`.
- Fonctions existantes `enforce_team_role_permissions`, `protect_super_admin_team`, `validate_team_roles` et `validate_manager_team_hierarchy` relues pour contrôler leur compatibilité.
- `pilotage_can_access_client_data` et `pilotage_can_access_client_id` relues : elles conservent le chemin Super Admin et les règles de périmètre des dossiers.
- Suite de tests complète : 1 461 réussis, 1 ignoré, 0 échec (1 462 tests).
- Transpilation TypeScript/JSX de `apps/portal/src/App.jsx` : 0 diagnostic.

## Limites explicites

- Le build Vite des applications n'a pas été exécuté : les dépendances de build ne sont pas présentes dans cet environnement. Aucun `npm install` n'a été lancé afin d'éviter un téléchargement volumineux et une consommation de stockage non demandée.
- Les scénarios RLS avec sessions authentifiées de chaque rôle n'ont pas été simulés en production. Les règles et triggers ont été vérifiés dans le schéma déployé ; une recette fonctionnelle avec comptes réels reste à effectuer lors de la prochaine connexion au portail.
- Aucune donnée client, identité, invitation, licence, souscription ou paiement n'a été modifiée par les contrôles.

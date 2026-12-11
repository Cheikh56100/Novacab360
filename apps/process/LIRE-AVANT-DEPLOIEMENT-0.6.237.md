# Déploiement Novacab Process 0.6.237

1. Sauvegarder le projet et vérifier que le projet Supabase ciblé est bien celui de Novacab Process.
2. Lire intégralement `supabase/migrations/20270115_process_platform_admin_cabinets.sql`.
3. Vérifier que `public.process_platform_assert_owner()` et `public.process_platform_audit_log` existent dans le projet.
4. Comparer les signatures et contraintes avec le schéma réel avant d'exécuter la migration.
5. Exécuter la migration manuellement dans Supabase SQL Editor uniquement après validation.
6. Déployer le frontend 0.6.237.
7. Tester avec le propriétaire plateforme : liste, création d'un cabinet test, modification, actualisation, vérification de l'audit.
8. Supprimer le cabinet de test uniquement via une procédure contrôlée si cela est nécessaire ; aucune fonction de suppression n'est fournie dans cette version.

## Fonctions ajoutées
- `process_platform_admin_list_cabinets()`
- `process_platform_create_cabinet(text,text)`
- `process_platform_update_cabinet(text,text,text)`

Toutes vérifient le propriétaire via `process_platform_assert_owner()`. Les droits d'exécution sont accordés à `authenticated`, mais les contrôles d'autorisation sont effectués dans chaque fonction.

## Limites explicites de la version
La suspension des cabinets/utilisateurs n'est pas activée. Une simple mise à jour de statut ou une révocation de session ne suffirait pas à prouver le blocage de tous les accès directs aux données. Cette fonctionnalité exige un audit et un renforcement coordonné des règles d'accès, qui ne sont pas inclus dans cette migration additive.

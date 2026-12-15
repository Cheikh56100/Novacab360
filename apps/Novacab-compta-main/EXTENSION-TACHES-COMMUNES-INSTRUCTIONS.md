# Extension des tâches communes — Compta 0.6.32 / Process 0.6.219

## Périmètre

Cette évolution étend `public.novacab_mission_tasks` pour prendre en charge :
- les tâches autonomes (`mission_id IS NULL`) et les tâches liées à une mission ;
- les tâches autonomes avec ou sans client ;
- le rattachement client, la catégorie, l'heure de début, la durée, l'élément attendu et la récurrence ;
- l'archivage logique ;
- l'historique des tâches dans `public.novacab_mission_events` via `task_id` ;
- les relances J+7, J+15, J+30 et J+45 dans le système `automation_runs` / `notifications` existant.

Les tables historiques et leurs données sont conservées. `public.tasks` n'est ni supprimée ni vidée.

## Règle RLS des tâches autonomes sans client — option B confirmée

- Le créateur peut consulter et modifier sa tâche s'il est membre actif du portefeuille.
- Le responsable désigné peut consulter et modifier la tâche s'il est membre actif du même portefeuille.
- Les gestionnaires complets du portefeuille et les super-administrateurs conservent leurs droits de gestion.
- Les autres collaborateurs n'obtiennent pas automatiquement accès.
- La suppression physique reste réservée aux gestionnaires complets et super-administrateurs ; les interfaces doivent privilégier l'archivage logique.
- Les événements héritent des droits de la tâche et vérifient la cohérence entre `task_id`, `mission_id` et `portefeuille_id`.

Les tâches autonomes avec client restent soumises à la règle B ci-dessus dans cette migration : l'accès repose sur le créateur, le responsable ou les gestionnaires, pas sur une ouverture à tous les collaborateurs ayant accès au client.

## Relances et Cron

Le contrôle Supabase a confirmé :
- la présence de `automation_runs`, `notifications` et `team` ;
- l'unicité des relances par portefeuille / règle / type / identifiant ;
- le Cron `novacab-task-followups-daily`, actif à `5 6 * * *`, qui appelle `SELECT public.process_due_automation_runs(500);`.

La migration conserve ce Cron et remplace la fonction appelée pour traiter d'abord `novacab_mission_tasks`, puis `public.tasks` pour les anciennes relances. Pour les tâches communes, le responsable reçoit la notification en priorité ; le créateur est utilisé comme repli. Pour les anciennes tâches de `public.tasks`, le destinataire reste le responsable/assignee, comme dans la fonction historique. Les tâches terminées, annulées ou archivées clôturent leurs relances en attente.

## Fichier SQL

`supabase/migrations/20261124_novacab_shared_tasks_extension.sql`

## Ordre d'installation

1. Faire une sauvegarde / vérifier le point de restauration Supabase.
2. Vérifier que les contrôles RLS et AUTOMATIONS transmis correspondent toujours au projet cible.
3. Exécuter la migration dans Supabase SQL Editor, de préférence d'abord en préproduction.
4. Vérifier les colonnes, contraintes, policies et triggers ajoutés.
5. Vérifier que le Cron `novacab-task-followups-daily` est toujours actif et conserve sa commande.
6. Tester avec un compte créateur, un responsable, un gestionnaire et un compte sans droit ; tester également un super-administrateur.
7. Tester les créations, modifications, clôtures, archivages, événements et relances dans les deux applications.

## Points de validation restant obligatoires

- La migration SQL a été préparée à partir des résultats de structure, contraintes, RLS, fonctions et Cron communiqués. Elle n'a pas été exécutée sur le projet Supabase.
- Les tests SQL réels des policies, triggers et relances restent à effectuer dans Supabase.
- Les builds de production des deux applications doivent être exécutés dans un environnement où les dépendances sont installées.
- Les récurrences sont stockées dans les colonnes dédiées ; la génération automatique de nouvelles occurrences récurrentes n'est pas incluse dans cette migration.

## Contrôle après migration

Après l'exécution, lancer `VERIFY-HARMONISATION-TACHES-POST-MIGRATION.sql` dans Supabase SQL Editor et conserver les résultats. Ce contrôle est en lecture seule ; il vérifie les colonnes, les policies RLS, les triggers, la fonction quotidienne, le Cron et les fonctions d'autorisation.

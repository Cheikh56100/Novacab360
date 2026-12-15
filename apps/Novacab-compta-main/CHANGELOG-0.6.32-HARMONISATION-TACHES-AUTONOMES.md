# Novacab Compta 0.6.32 — Planning partagé

- Planning & Échéances lit et écrit désormais dans `novacab_mission_tasks`.
- Les tâches autonomes sont rattachées au portefeuille sans mission ; les tâches liées à une mission restent dans le même référentiel.
- Conservation des champs de planning : client, catégorie, responsable, statut, priorité, échéance, heure, durée, consignes, élément attendu et récurrence.
- Création, modification, changement de statut et archivage inscrits dans `novacab_mission_events` via `task_id`.
- Les suppressions depuis le Planning sont remplacées par un archivage logique pour préserver l'historique.
- Les anciennes tables `public.tasks` et leurs données ne sont pas supprimées.
- L'extension SQL ajoute la prise en charge des relances automatiques sur le référentiel commun.

Avant production : exécuter le contrôle RLS fourni, appliquer la migration additive après validation des politiques, puis tester les relances et les droits sur Supabase.

### Complément SQL — contrôle RLS et relances (24/11/2026)
- Règle B confirmée pour les tâches autonomes sans client : créateur, responsable actif du portefeuille et gestionnaires ; les autres collaborateurs n'ont pas d'accès implicite.
- Les tâches autonomes avec client conservent le contrôle d'accès client existant.
- Les événements vérifient la cohérence tâche / mission / portefeuille.
- Le déclencheur du référentiel partagé programme et actualise les relances J+7/J+15/J+30/J+45, et clôture les relances en attente pour les tâches terminées, annulées ou archivées.
- La fonction quotidienne traite d'abord le référentiel partagé puis conserve le repli historique sur `public.tasks`. Le Cron existant est conservé.
- Migration SQL préparée mais non exécutée sur Supabase ; validation réelle toujours requise.

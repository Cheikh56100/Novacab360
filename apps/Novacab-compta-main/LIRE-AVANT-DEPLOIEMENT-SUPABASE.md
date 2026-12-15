# NOVACAB — Livraison des sources et procédure Supabase
Date : 25 novembre 2026

## Contenu livré
- `Novacab-Process-0.6.223-AJOUR.zip` : sources Process mises à jour.
- `Novacab-Compta-0.6.58-AJOUR.zip` : sources Compta mises à jour.
- `Novacab-MIGRATIONS-ET-DIAGNOSTIC-SUPABASE.zip` : migrations Process, migrations Compta, références Process présentes dans Compta, scripts SQL annexes et diagnostic en lecture seule.
- `DIAGNOSTIC-SUPABASE-LECTURE-SEULE.sql` : script à exécuter en premier.

## Résultats des tests locaux
- Process : 551 tests réussis, 0 échec, 1 ignoré (fixture Excel absente).
- Compta : 173 tests réussis, 0 échec, 0 ignoré.
- Compilation Vite / build de production : non validée dans cet environnement. L'accès au registre npm a échoué (DNS), donc ne pas considérer ces ZIP comme une validation de build ou de déploiement.

## IMPORTANT — ne pas lancer toutes les migrations en bloc
La base Supabase est partagée par Process et Compta. Les migrations des deux dossiers ne constituent pas deux séquences indépendantes à exécuter intégralement l'une après l'autre. Les références Process copiées dans Compta ne sont pas un ordre d'exécution.

L'audit statique a identifié des prérequis non fournis ou non confirmés :
1. `20261122_novacab_compta_018_vault.sql` annonce une dépendance à la migration coffre 0.1.7, absente des sources reçues. Ne pas lancer 0.1.8 tant que la 0.1.7 et l'état réel des tables/policies ne sont pas retrouvés.
2. `20261124_novacab_shared_tasks_extension.sql` suppose déjà présents `novacab_missions`, `novacab_mission_tasks`, `novacab_mission_events` et d'autres objets. Le socle initial de ces tables n'est pas livré dans les deux dossiers de migrations.
3. `20261124_tasks_followups_automation.sql` et `20261124_tasks_followups_cron.sql` sont des scripts hors migrations. L'automation doit être vérifiée avant la configuration cron; le cron dépend de `pg_cron`.
4. La présence d'un fichier SQL ne prouve jamais que la migration a été appliquée dans le projet Supabase.

## Procédure à suivre
1. Faire une sauvegarde de la base et travailler d'abord sur un projet Supabase de préproduction.
2. Ouvrir Supabase > SQL Editor sur le projet partagé.
3. Exécuter uniquement `DIAGNOSTIC-SUPABASE-LECTURE-SEULE.sql`. Ce script ne modifie ni schéma ni données.
4. Exporter/copier les résultats : historique `supabase_migrations.schema_migrations`, tables/colonnes, fonctions, policies/RLS, buckets et présence des jobs cron.
5. Transmettre les résultats pour établir une liste précise des migrations réellement manquantes et leur ordre. Ne pas exécuter le lot de migrations avant cette comparaison.
6. Après validation en préproduction, appliquer uniquement les migrations manquantes, dans l'ordre validé, puis vérifier les tests fonctionnels et les permissions RLS.
7. Configurer les scripts d'automatisation et le cron séparément, seulement après vérification des prérequis.

## Pourquoi aucun script global d'application n'est fourni
À ce stade, un script qui exécuterait automatiquement tous les SQL serait dangereux : il pourrait rejouer des migrations, échouer sur des prérequis absents, ou modifier des policies/fonctions d'une base partagée. Le seul script prêt à exécuter maintenant est donc le diagnostic en lecture seule. La liste d'application sera produite à partir de son résultat, pas devinée.

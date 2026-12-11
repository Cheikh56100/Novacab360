# Novacab Process 0.6.117

## Correction de la suppression définitive des dossiers

- Archive dans `pilotage_client_deletion_audit.dependency_records` les lignes `activity_log`, `pilotage_depots_bilans`, `pilotage_depots_bilans_exercices` et `pilotage_fe_followup` avant nettoyage.
- Supprime ensuite les dépendances Process dans la même transaction que la suppression du dossier.
- Les documents du dossier sont supprimés en base et leurs chemins Storage sont renvoyés au client pour nettoyage des fichiers physiques.
- Les autres tables publiques comportant `client_id` restent bloquantes et ne sont jamais supprimées automatiquement.
- Conservation des contrôles d'authentification, de rôle, de portefeuille et de confirmation nominative.

## Migration à appliquer

`supabase/migrations/20270103_pilotage_client_delete_archive_process_dependencies.sql`

Cette migration modifie la fonction de suppression côté Supabase. Elle n'est pas appliquée automatiquement par le déploiement front-end.

# Novacab Compta 0.6.30

## Corrections
- La liste et la fiche client lisent le lien SharePoint depuis `pilotage_client_profiles.relationship.sharepoint_url`, avant les anciennes clés de `clients.data`.
- La modification du lien SharePoint depuis l'édition rapide Compta synchronise également le profil partagé.
- Actualisation du portefeuille Compta lors des changements du profil client partagé.
- Ajout d'une action de suppression définitive des tâches dans Planning & Échéances, avec confirmation.
- La suppression utilise le RPC sécurisé `novacab_delete_task`, qui supprime aussi les relances `automation_runs` et les notifications associées.

## Migration Supabase requise
Exécuter une seule fois `supabase/migrations/20261124_novacab_task_permanent_delete.sql` dans le projet Supabase partagé.

La suppression est autorisée au créateur de la tâche, à son responsable, ou aux profils de direction/admin du même portefeuille.

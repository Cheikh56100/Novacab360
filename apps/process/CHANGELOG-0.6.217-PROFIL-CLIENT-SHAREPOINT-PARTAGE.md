# Novacab Process 0.6.217

## Corrections
- Le référentiel client lit désormais le lien SharePoint depuis `pilotage_client_profiles.relationship.sharepoint_url`, avant les anciennes clés JSON de `clients.data`.
- La liste des clients expose ce lien partagé et la fiche client conserve son affichage dans Contacts & suivi.
- Actualisation du référentiel Process lors des changements du profil client partagé.

## Migration Supabase
La migration `20261124_novacab_task_permanent_delete.sql` est incluse pour garder les sources des deux applications alignées. Le projet Supabase étant commun, cette migration ne doit être exécutée qu'une seule fois.

# Évolution 0.6.96 — Suppression du dossier et de ses documents

La suppression définitive d’un dossier client supprime désormais également les lignes de `pilotage_client_documents` qui lui sont rattachées. Les chemins des fichiers associés sont transmis à l’application afin que les objets physiques du bucket privé `pilotage-client-documents` soient supprimés après validation de la suppression en base.

Les autres dépendances du dossier continuent de bloquer la suppression et restent détaillées dans le message d’erreur. Le nettoyage Storage après suppression bénéficie d’une autorisation temporaire limitée au membre ayant déclenché l’opération.

Migration à appliquer : `supabase/migrations/20261118_pilotage_client_delete_documents_with_folder.sql`.

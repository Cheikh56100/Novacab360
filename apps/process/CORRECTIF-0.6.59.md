# Correctif Novacab Process 0.6.59

## Répartition des dossiers par personne

La fonction « Directeur de mission » est désormais exclue de la répartition des dossiers, des compteurs individuels, des rôles détaillés et du périmètre des rapports programmés par collaborateur.

Les quatre fonctions conservées sont : Expert, Chef de mission, Collaborateur et Collaborateur assistant.

Les données Novacab relatives au directeur de mission restent intactes dans Supabase et dans le bridge ; elles ne sont simplement plus utilisées pour cette répartition. Aucun changement de schéma ni aucune migration n'est nécessaire.

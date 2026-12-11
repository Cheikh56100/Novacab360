# Novacab 0.6.269 — Affectations des dossiers

- Ajout d’un onglet « Équipe du dossier » dans la fiche client.
- Gestion des affectations du collaborateur responsable, du collaborateur assistant et du chef de mission.
- Ajout, retrait et transfert réalisés par une fonction SQL atomique avec contrôle du rôle, du cabinet et du statut actif.
- Historique partagé des changements, avec auteur et horodatage.
- Les experts et directeurs de mission restent exclus des affectations individuelles et conservent leur accès global au portefeuille.
- Migration : `supabase/migrations/20261126_pilotage_client_assignment_history.sql` (à appliquer une seule fois sur le projet Supabase partagé).

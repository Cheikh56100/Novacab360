# Novacab 0.6.286 — Facturation électronique : Annuaire simplifié

- Suppression de l’« Annuaire vérifié », de son historique visible et de l’« Inscription annuaire déclarée ».
- Remplacement par une seule case à cocher « Annuaire », renseignée manuellement par le cabinet.
- La case est indépendante du choix de plateforme et est modifiable directement depuis la ligne du dossier.
- La nouvelle valeur est partagée via `pilotage_fe_followup.directory_registered` entre Process et Compta.
- Les anciennes colonnes et journaux sont conservés en base ; aucune ancienne donnée n’est supprimée.

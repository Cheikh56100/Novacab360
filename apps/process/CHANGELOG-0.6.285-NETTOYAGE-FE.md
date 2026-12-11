# Novacab Process 0.6.285 — Nettoyage de Facturation électronique

- Suppression des champs Code client et Équipe de l'écran Facturation électronique.
- Suppression des trois indicateurs Annuaire : PA active / PA à venir / PA absente et de leurs filtres.
- Suppression complète de la notion de Périmètre FE dans les écrans, filtres et tableaux.
- Conservation du suivi « Annuaire vérifié » dans le détail du dossier et de son historique existant.
- Export Excel FE allégé : retrait des colonnes Code client et Équipe.
- Aucune migration SQL : les anciennes données restent conservées en base pour préserver l'historique.

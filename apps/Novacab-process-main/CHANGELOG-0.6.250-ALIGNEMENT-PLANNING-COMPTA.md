# Novacab Process 0.6.251 — Alignement Planning & Échéances

- Alignement du module Planning & Échéances sur le fonctionnement partagé de Novacab Compta : mêmes données Supabase, mêmes statuts, filtres, vues liste/calendrier, création, modification, archivage et historique.
- État vide réorganisé : distinction explicite entre absence de tâches et filtres sans résultat, avec accès direct à la création.
- Message de sécurité et de partage clarifié.
- Message explicite si la session ne possède aucun portefeuille Novacab.
- Icône calendrier renommée et accessible.
- Pied de page et métadonnées de version alignés sur 0.6.251.
- Aucune migration SQL : réutilisation de `novacab_mission_tasks` et `novacab_mission_events`.

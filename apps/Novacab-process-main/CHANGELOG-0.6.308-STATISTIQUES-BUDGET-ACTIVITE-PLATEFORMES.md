# Novacab Process 0.6.308 — Statistiques budgétaires par activité et plateformes

- Ajout dans Indicateurs du suivi des plateformes électroniques choisies par les clients.
- Comptage par client unique et par plateforme ; un client multi-plateformes est visible dans chaque plateforme choisie.
- Ajout du budget annuel HT total, moyen et médian par activité, avec nombre de dossiers et de budgets pris en compte.
- Réutilisation du suivi existant `pilotage_fe_followup` et des données d'activité des fiches clients ; aucune nouvelle table ni migration.
- Les indicateurs utilisent le même périmètre de filtres (exercice, CDM, collaborateur, statut et activité).

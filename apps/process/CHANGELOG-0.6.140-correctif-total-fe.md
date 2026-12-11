# 0.6.140 — Correctif du total Facturation électronique

- Le compteur « lettres signées » FE additionne désormais le nombre de lettres envoyées (considérées signées selon la règle métier communiquée) et le nombre de choix de plateforme effectués par les clients.
- Le pourcentage et le reste à traiter sont recalculés sur cette base.
- Ajout d'un test de non-régression couvrant 40 lettres envoyées et 7 choix client, avec un total attendu de 47/254.

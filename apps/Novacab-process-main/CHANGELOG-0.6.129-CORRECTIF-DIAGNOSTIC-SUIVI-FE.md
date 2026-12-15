# Novacab Process 0.6.129 — Correctif du diagnostic du suivi de facturation électronique

- Distinction entre table FE absente (`42P01` / `PGRST205`) et colonne FE absente (`42703` / `PGRST204`).
- Les erreurs de permissions et les autres erreurs ne sont plus présentées à tort comme une table inexistante.
- Les messages de correction indiquent les migrations adaptées, dont `20270104_pilotage_fe_register_columns.sql`, requise par les colonnes utilisées dans la version 0.6.128.
- Le même diagnostic est utilisé au chargement et lors de l’enregistrement du suivi FE.

## Contrôles
- Suite de tests : 401 réussis, 1 ignoré, aucun échec (402 tests).
- Compilation Vite non confirmée : le binaire `vite` n’était pas installé et `npm ci` a expiré dans l’environnement de correction.

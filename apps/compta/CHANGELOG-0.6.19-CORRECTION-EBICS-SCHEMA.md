# Novacab Compta 0.6.19 — Correction du stockage EBICS

- Correction du chargement de la fiche client : `administration` est lu depuis `clients.data.administration` (JSONB), et non comme une colonne SQL indépendante.
- Correction de l’enregistrement : les banques EBICS et les champs complémentaires sont écrits dans `clients.data` uniquement.
- Aucun ajout de colonne ni migration SQL nécessaire.
- Compatibilité avec la projection `data->administration` déjà utilisée par Novacab Process.

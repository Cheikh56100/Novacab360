# Novacab Process 0.6.243 — SIREN obligatoire et anti-doublon

- Le SIREN est obligatoire à la création d’un client et doit contenir exactement 9 chiffres.
- Le formulaire normalise la saisie et interroge le contrôle centralisé avant l’enregistrement du prospect.
- Un dossier existant avec le même SIREN dans le même portefeuille bloque la création.
- Le contrôle définitif est également appliqué au niveau de `public.clients` pour couvrir les insertions concurrentes et les autres parcours de création.
- Les anciens dossiers sans SIREN restent inchangés et restent éditables tant que leur SIREN/portefeuille n’est pas modifié.
- La règle est limitée au portefeuille : le même SIREN peut exister dans un autre portefeuille.

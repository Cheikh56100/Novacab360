# NOVACAB 360 — Changelog 0.8.5

## Mutualisation de la gestion des prospects clients

- Création de `@novacab/clients/clientProspects` pour centraliser `mapProspectRow` et `buildProspectRow`.
- Process et Compta appellent les mêmes transformations de données pour `ldm_prospects`.
- Une option `includeBillingMode` préserve explicitement la divergence historique : Process lit/écrit `billing_mode`, Compta ne l’expose pas dans son API de prospects.
- Les valeurs par défaut, conversions numériques, valeurs NULL, affectations, notes et métadonnées d’ouverture sont conservées dans le mapping commun.
- Les tests statiques existants ont été adaptés pour vérifier les fonctions partagées plutôt que la présence du mapping dans chaque adaptateur.
- Ajout de quatre tests de caractérisation du mapping prospect et de la compatibilité Process/Compta.

## Résultats des tests

- CORE : 26 réussis, 0 échec.
- Process : 760 réussis, 1 ignoré, 0 échec.
- Compta : 320 réussis, 0 échec.
- Total : **1 106 réussis, 1 ignoré, 0 échec**.
- `npm run test:all` exécuté avec succès.
- Les builds Vite ne sont pas déclarés comme validés ; ils n’ont pas été exécutés dans cette tranche.
- Aucun déploiement applicatif, aucune migration Supabase et aucune donnée métier n’ont été modifiés.

## Point de vigilance conservé

La mutualisation porte uniquement sur la transformation des données prospects. Les règles d’accès, les écrans, les appels Supabase et les différences métier restent dans leurs applications respectives.

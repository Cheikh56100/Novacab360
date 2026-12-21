# NOVACAB 360 — 0.8.193

## Réintégration Prospects & Clients

- Réactivation de l'écran Prospects & création de clients dans NOVACAB Process et NOVACAB Compta.
- Mutualisation du dépôt de création dans `packages/clients`.
- Création directe du dossier par un membre actif du portefeuille, sans validation à quatre yeux.
- Collaborateur comptable facultatif à l'ouverture ; affectation possible après création.
- Calcul du budget initial à partir des volumes et honoraires de base : paie, comptabilité, bilan et AG.
- Distinction entre régime déclaratif TVA, périodicité et taux de TVA facturé.
- Retrait du suivi/rédaction des lettres de mission de l'écran de création ; le suivi reste dans la fiche client et Administration.

## Supabase

- Migration `20261221113228_novacab_reintegrate_prospect_creation_20261221_fix_privileges` appliquée au projet **Pilotage Cabinet comptable**.
- Restauration idempotente des 6 prospects historiques, avec leurs identifiants d'origine.
- Les 6 prospects restent liés à leurs 6 dossiers clients existants ; 1 lien de lettre de mission historique est conservé.
- RLS activée avec 3 politiques sur `public.ldm_prospects`.
- Les RPC publiques sont `SECURITY INVOKER`; les fonctions privilégiées sont isolées dans `novacab_private`.
- L'exécution des RPC de création est refusée à `anon` et autorisée à `authenticated`.

## Vérifications

- `npm run test:all` : 1 542 tests, 1 541 réussis, 0 échec, 1 ignoré.
- Le build Vite des deux applications n'a pas pu être exécuté : les binaires de dépendances sont absents/inaccessibles dans l'environnement de travail (`vite: Permission denied`).
- Aucun push GitHub ni déploiement applicatif n'a été effectué.

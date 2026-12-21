# Audit de préproduction — NOVACAB 360 0.8.193

Date : 21 décembre 2026

## État Supabase

Projet : **Pilotage Cabinet comptable** (`ybewryneaksqhtlagvxk`), région `eu-west-1`.

Migration appliquée :
`20261221113228_novacab_reintegrate_prospect_creation_20261221_fix_privileges`

Vérifications après application :
- `public.ldm_prospects` existe.
- 6 prospects historiques restaurés.
- 6 prospects ont un `converted_client_id`.
- 6 liens pointent vers un client existant du même portefeuille.
- 1 lettre de mission historique est rattachée à un prospect restauré.
- RLS activée sur `public.ldm_prospects` avec 3 politiques.
- `anon` ne peut pas exécuter la RPC de création.
- `authenticated` peut l'exécuter, sous contrôles d'identité active et de portefeuille.
- `anon` ne dispose ni de SELECT ni d'INSERT sur la table.
- `authenticated` ne dispose pas de DELETE direct ni de droit de modifier directement `opening_status` ; ces transitions passent par les RPC.
- Les wrappers du schéma `public` sont `SECURITY INVOKER`.
- Les fonctions `SECURITY DEFINER` sont isolées dans le schéma `novacab_private`, non exposé par le schéma API public.

## Sécurité globale — avis Supabase

Les contrôles après migration signalent encore des points préexistants à traiter :
- 11 tables avec RLS activée mais sans politique (niveau INFO).
- 135 fonctions `SECURITY DEFINER` du schéma public exécutables par `authenticated` (niveau WARN).
- Protection des mots de passe compromis désactivée (1 avis WARN).

Ces constats ne concernent pas les nouvelles RPC de création, mais doivent être traités dans un lot de sécurisation séparé, après revue de chaque fonction/table afin de ne pas casser les parcours existants.

## Application

- Écran de création actif dans Process et Compta.
- Dépôt métier commun dans `packages/clients`.
- Création directe sans validation à quatre yeux.
- Collaborateur comptable facultatif.
- Calcul du budget initial partagé et paramètres TVA distincts.

## Tests

`npm run test:all` :
- 1 542 tests exécutés
- 1 541 réussis
- 0 échec
- 1 ignoré volontairement

## Limite restante

Le build Vite n'a pas pu être vérifié dans cet environnement : `vite: Permission denied` (dépendances locales absentes/inaccessibles). Aucun déploiement GitHub/Netlify n'a été lancé.

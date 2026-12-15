# Fiche client enrichie — v0.6.8

## Architecture

Le référentiel `public.clients` de Novacab reste la source maître et n'est ni modifié ni dupliqué. Les compléments sont stockés dans :

- `public.pilotage_client_profiles` : informations juridiques, activité, dirigeants, associés, bénéficiaires effectifs, finances, contacts, relation et métadonnées de provenance ; une ligne par couple portefeuille/client.
- `public.pilotage_client_documents` : métadonnées des fichiers ; les fichiers eux-mêmes résident dans le bucket privé `pilotage-client-documents`.

Les politiques RLS vérifient le portefeuille actif dans `public.team` et l'existence du client dans `public.clients` avec le même portefeuille. Le chemin des fichiers est `portefeuille_id/client_id/nom-unique`.

## Enrichissement public

La recherche SIREN/SIRET utilise l'API publique Recherche d'entreprises (`https://recherche-entreprises.api.gouv.fr/search`). Les champs vides sont proposés pour intégration. Les divergences avec des valeurs déjà saisies sont présentées à l'utilisateur et ne sont jamais écrasées silencieusement. La provenance, la date de récupération et le statut « à vérifier » sont conservés dans `source_meta`.

L'API Recherche d'entreprises ne fournit pas à elle seule tous les champs demandés. Les dirigeants, bénéficiaires effectifs et comptes annuels doivent être complétés à partir de sources officielles complémentaires ou de documents fournis par le client. Les informations non disponibles ne sont pas inventées.

## Déploiement

1. Sauvegarder le projet et la base.
2. Appliquer `supabase/migrations/20261120_pilotage_client_profiles.sql` après les migrations précédentes de Novacab Process.
3. Vérifier les policies de `public.clients` : les membres doivent pouvoir lire uniquement les clients de leur périmètre.
4. Vérifier que le bucket `pilotage-client-documents` est privé et que les policies Storage ont été créées.
5. Installer les dépendances avec `npm ci`.
6. Lancer `npm test`, puis `npm run build`.
7. Tester deux portefeuilles différents avec des clients de chacun : lecture, enregistrement, upload, téléchargement et suppression de documents.

## Fichiers principaux

- `src/main.jsx` : ouverture de la fiche depuis la liste Clients Novacab.
- `src/clients/ClientProfilePage.jsx` : fiche CRM et ses onglets.
- `src/clients/client-profile.css` : interface responsive.
- `src/clients/clientProfile.js` : complétude, mapping public et fusion sans écrasement.
- `supabase/migrations/20261120_pilotage_client_profiles.sql` : tables, RLS et stockage privé.
- `tests/client-profile.test.js` : tests des règles métier et vérifications statiques de la migration.

## Limites connues de cette tranche

- L'enrichissement automatique appelle l'API Recherche d'entreprises ; il ne constitue pas une intégration exhaustive Sirene/RNE/INPI.
- Les comptes annuels sont structurés et visualisables lorsqu'ils sont saisis, mais leur collecte automatisée depuis les sources financières publiques reste à connecter.
- Les dirigeants, associés et bénéficiaires effectifs sont saisissables manuellement ; aucune donnée personnelle non accessible légalement n'est recherchée.
- Les tests d'isolation multi-sociétés nécessitent deux sessions et une base Supabase de test ; ils ne peuvent pas être validés depuis le dépôt seul.
- La compilation Vite doit être exécutée dans un environnement où les dépendances peuvent être installées.

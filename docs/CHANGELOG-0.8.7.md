# NOVACAB 360 — Changelog 0.8.7

## Référentiel client commun Process / Compta

- Extraction dans `@novacab/clients/novacabClientMapping` des fonctions de normalisation des clients Novacab, des lignes équipe et des profils client.
- Process et Compta utilisent désormais le même mapping pour les identifiants, le portefeuille, la dénomination, SIREN/SIRET, numéros de dossier/compte, statut, archivage, corbeille, affectations et données historiques.
- Les champs historiques propres à Process (`syncVersion`, `confirmationName`, `sharepointUrl`, `logiciel`) sont activés explicitement par `includeProcessFields`; Compta conserve son contrat historique sans ces champs.
- Les adaptateurs `novacabMapping.js` restent en place afin de préserver les chemins d’import existants. La logique métier de mapping est désormais dans CORE.
- Compta utilise le filtrage commun `filterDossiersForMember` de `@novacab/permissions`, avec contrôle du portefeuille, du statut du membre, des affectations par identifiant ou nom et exclusion de la corbeille. La RLS Supabase reste l’autorité de sécurité.
- Les tests Process qui inspectaient l’ancien emplacement du mapping vérifient désormais l’implémentation CORE et l’adaptateur. Trois tests nouveaux couvrent le mapping commun et les champs propres à Process.

## Résultats des tests

- CORE : 33 réussis, 0 échec.
- Process : 760 réussis, 1 ignoré, 0 échec.
- Compta : 320 réussis, 0 échec.
- Total : **1 113 réussis, 1 ignoré, 0 échec**.
- `npm run test:all` exécuté avec succès.
- `npm run audit:shared` : Process 870 fichiers, Compta 579, 165 chemins communs, 107 identiques et 58 divergents.
- Les builds Vite n’ont pas été exécutés dans cette tranche.
- Aucun déploiement applicatif, aucune migration Supabase et aucune donnée métier n’ont été modifiés.

## Limites

Les requêtes Supabase et leurs projections restent dans les bridges applicatifs ; les workflows et écrans propres à chaque espace ne sont pas fusionnés. Les tests utilisent des données et clients simulés : aucun dossier réel n’a été modifié.

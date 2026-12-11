# NOVACAB 360 — Phase 3 : référentiel client partagé

Version du monorepo : **0.4.0**  
Date : 10 décembre 2026

## Objectif

Centraliser les règles d'identité et de profil juridique client utilisées par NOVACAB Process et NOVACAB Compta, sans fusionner leurs écrans ni leurs flux métiers.

## Réalisations

### 1. Profil client déplacé dans NOVACAB CORE

- Nouvelle implémentation commune : `packages/clients/src/clientProfile.js`.
- Les façades historiques `apps/process/src/clients/clientProfile.js` et `apps/compta/src/clients/clientProfile.js` réexportent désormais le package `@novacab/clients/clientProfile`.
- Les deux applications partagent ainsi les mêmes fonctions `normalizeLegalForm`, `EMPTY_PROFILE`, `completeness`, `mapSearchResult` et `mergeEnrichment`.
- La résolution NAF utilise le code et le libellé fournis par la source, y compris les informations de l'établissement siège. Aucun libellé d'activité n'est inventé.

### 2. Contrôle SIREN mutualisé

- Nouveau service pur et testable : `packages/clients/src/clientIdentity.js`.
- Fonctions exportées : `normalizeSiren` et `findExistingClientBySiren`.
- Les adaptateurs `clientCreationApi.js` des deux applications appellent le même service en lui injectant leur client Supabase.
- Le contrôle utilise la RPC `pilotage_find_client_by_siren` et conserve la validation du portefeuille.

### 3. Protection contre les doublons harmonisée

- Process conservait déjà le contrôle du SIREN avant enregistrement du prospect.
- Compta applique désormais la même validation : SIREN obligatoire sur neuf chiffres, contrôle du doublon dans le portefeuille cible et message bloquant explicite.
- Le contrôle applicatif améliore le retour utilisateur ; la contrainte SQL et le trigger existants restent l'autorité finale contre les créations concurrentes.
- La migration `20270119_novacab_siren_required_and_unique.sql` existe dans les deux sources et est identique. Aucune migration n'a été créée ou exécutée pendant cette phase.

## Tests

| Périmètre | Résultat |
|---|---:|
| Tests CORE | 21 réussis, 0 échec |
| Tests Process | 751 réussis, 0 échec, 1 ignoré |
| Tests Compta | 313 réussis, 0 échec |
| Total | 1 085 réussis, 0 échec, 1 ignoré |

Tests complémentaires ajoutés : normalisation SIREN, validation des paramètres, appel RPC, mapping NAF du siège, normalisation des formes juridiques, fusion sans écrasement des données, et présence du garde-fou SIREN dans Compta.

## Limites de validation

- Les builds Vite n'ont pas pu être exécutés : la commande `vite` est absente de l'environnement (`vite: not found`). Ce n'est pas un échec de compilation constaté ; le build reste à exécuter après installation des dépendances npm.
- Aucun accès au projet Supabase distant n'a été effectué. La présence des migrations dans les archives ne prouve pas qu'elles sont déployées sur le projet.
- Aucune migration SQL, aucun déploiement et aucune modification de données en production n'ont été réalisés.

## Fichiers principaux

- `packages/clients/src/clientIdentity.js`
- `packages/clients/src/clientProfile.js`
- `packages/clients/src/index.js`
- `packages/clients/package.json`
- `apps/process/src/clients/clientProfile.js` (façade)
- `apps/compta/src/clients/clientProfile.js` (façade)
- `apps/process/src/clients/clientCreationApi.js`
- `apps/compta/src/clients/clientCreationApi.js`
- `apps/compta/src/clients/ClientCreationPage.jsx`
- `packages/clients/tests/client-identity-profile.test.js`
- `apps/compta/tests/client-duplicate-protection.test.js`

## Prochaine tranche proposée

1. Définir un contrat canonique `ClientRecord` et `ClientProfile` (identifiants, SIREN/SIRET, statut, portefeuille, responsables, identité juridique, activité, contacts et métadonnées de source).
2. Cartographier les tables et vues client déjà utilisées dans les deux applications avant de choisir la source de vérité SQL.
3. Concevoir une vue/API de lecture commune et une stratégie de compatibilité avec les formats historiques `clients.data` et profils structurés.
4. Ne déplacer aucune écriture métier ni modifier les tables avant validation du contrat, des RLS et des migrations existantes.


## Complément livré en NOVACAB 360 0.8.8 — cinq volets du référentiel

- Contrat canonique dans `packages/clients/src/clientReference.js` : identité, contacts, dirigeants, bénéficiaires effectifs, affectations et statuts.
- Dépôt partagé dans `clientReferenceRepository.js` : lecture croisée `clients` / `pilotage_client_profiles`, enregistrement des sections structurées et lecture de l’historique des affectations, avec filtres explicites client/portefeuille.
- Les deux façades applicatives `clientStatus.js` utilisent désormais la même implémentation CORE. Les différences historiques de comportement (notamment corbeille vs archivage opérationnel) ont été conservées.
- Les panneaux d’équipe Process et Compta utilisent le dépôt commun et les quatre slots d’affectation. Les modifications restent soumises au workflow Transitions déjà présent.
- Migration de journalisation préparée : `supabase/migrations/20270210100000_novacab_client_reference_history.sql`. Elle n’est pas appliquée ; la fonction `pilotage_can_access_client_id(text,text)` doit être confirmée sur le projet cible avant exécution.

# NOVACAB 360 — Changelog 0.8.8

## Référentiel client commun : les cinq volets

1. **Identité juridique et activité** : normalisation commune de la dénomination, SIREN/SIRET, forme juridique, adresse, code APE/NAF et libellé d’activité, avec priorité aux données structurées et repli sur `clients.data`.
2. **Contacts** : normalisation des noms, fonctions, emails, téléphones et indicateur de contact principal.
3. **Dirigeants et bénéficiaires effectifs** : normalisation des dirigeants, qualités, dates de fonction et coordonnées ; conservation des listes d’associés et bénéficiaires effectifs du profil structuré.
4. **Responsabilités et statuts** : référentiel commun des quatre affectations (collaborateur, assistant, chef de mission, directeur de mission) et des états actif, inactif, transféré, archivé et corbeille. Les façades `clientStatus.js` de Process et Compta réexportent désormais le CORE. Les règles historiques de filtrage opérationnel restent distinctes de la corbeille.
5. **Historique** : accès partagé à l’historique des affectations ; ajout d’une migration préparée pour journaliser les changements d’identité, activité, contacts, dirigeants, bénéficiaires effectifs et responsabilités. La migration n’a pas été appliquée au projet Supabase.

## Services partagés

- `@novacab/clients/clientReference` : contrat canonique et fonctions de normalisation.
- `@novacab/clients/clientReferenceRepository` : lecture du référentiel client, enregistrement contrôlé des sections de profil et lecture de l’historique des affectations.
- `@novacab/clients/clientStatus` : règles de statut communes, utilisées par Process et Compta via façades de compatibilité.
- Les pages de fiche client Process et Compta chargent désormais le profil et le dossier via `loadClientReference`, sans modifier leurs règles de présentation propres.
- `ClientTeamAssignmentsPanel` des deux applications consomme désormais le dépôt partagé et la liste centrale des quatre responsabilités. Les changements restent en lecture seule dans ce panneau et doivent passer par le workflow Transitions.

## Sécurité et compatibilité

- Les requêtes partagées filtrent explicitement par identifiant de client et portefeuille ; les contrôles RLS Supabase restent l’autorité.
- L’écriture du profil utilise la table `pilotage_client_profiles` existante, `upsert` sur la clé portefeuille/client et renseigne `updated_by` avec l’utilisateur connecté fourni par l’appelant.
- Aucun changement d’affectation ne contourne `pilotage_dossier_transition_action` ni les contrôles de passation/validation existants.
- La migration `20270210100000_novacab_client_reference_history.sql` crée un journal append-only avec lecture limitée par `pilotage_can_access_client_id`. À faire examiner et appliquer séparément après validation de la signature de cette fonction sur le projet cible.
- Aucune table métier existante n’est remplacée ; `clients` et `pilotage_client_profiles` conservent leurs rôles actuels.

## Résultats

- CORE : 43 réussis, 0 échec.
- Process : 760 réussis, 1 ignoré, 0 échec.
- Compta : 320 réussis, 0 échec.
- Total : **1 123 réussis, 1 ignoré, 0 échec**.
- `npm run test:all` exécuté avec succès.
- `npm run audit:shared` : Process 870 fichiers, Compta 579, 165 chemins communs, 107 identiques et 58 divergents.
- Builds Vite et tests fonctionnels sur données réelles non exécutés.
- Aucun déploiement applicatif, aucune migration Supabase appliquée et aucune donnée métier réelle modifiée.

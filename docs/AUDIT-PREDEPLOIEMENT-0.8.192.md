# NOVACAB 360 — Audit de stabilisation 0.8.192
Date : 21 décembre 2026
Périmètre : archive source 0.8.190 fournie dans cette conversation, corrections de stabilisation 0.8.191 et réintégration des parcours prospects/clients 0.8.192.

## Résumé exécutif

Les écrans de création et d'ouverture des prospects et clients sont réintégrés dans NOVACAB Process et NOVACAB Compta. Les deux applications utilisent le même composant, la même API et le dépôt métier partagé `packages/clients`.

L'ouverture est directe pour tout membre actif du portefeuille. Il n'y a plus de validation à quatre yeux. L'affectation du collaborateur comptable est facultative à l'ouverture et peut être réalisée ultérieurement depuis la fiche client. Les contrôles d'authentification, d'appartenance au portefeuille, de cohérence des dates, de doublons SIREN côté serveur et de validation des rôles renseignés restent maintenus.

**État : tests automatisés réussis ; compilation Vite non vérifiée ; migration additive Supabase préparée mais non appliquée.** Aucun déploiement ni push GitHub n'a été effectué.

## Changements réalisés

### NOVACAB Process et NOVACAB Compta

- Réintégration de `src/clients/ClientCreationPage.jsx` dans les deux applications.
- Ajout de `src/clients/clientCreationApi.js` dans les deux applications ; les deux adaptateurs délèguent au dépôt partagé `packages/clients/src/clientCreationRepository.js`.
- Ajout d'une entrée de navigation dédiée dans chaque application.
- Les composants et API sont identiques dans Process et Compta pour limiter les divergences.
- Le formulaire conserve les informations d'identification, dates du premier exercice, budgets et affectations.
- Après conversion, l'utilisateur peut actualiser le référentiel et ouvrir la fiche client ou la fiche documentaire permanente.
- Le suivi des lettres reste géré dans la fiche client et Administration ; aucun module de devis ou de rédaction de lettres n'est réintroduit.

### Ouverture directe et sécurité

- Le bouton « Créer le dossier Novacab » enregistre le prospect, initialise l'état historique via `pilotage_request_client_opening`, puis appelle `pilotage_create_client_from_prospect`.
- Le dépôt partagé appelle ensuite `pilotage_sync_initial_client_budget` pour créer le budget de départ à partir des cinq données de base.
- La création reste transactionnelle et idempotente côté SQL.
- La migration `20270210_process_prospect_direct_opening.sql` retire les contrôles d'approbation par rôle et la règle des quatre yeux.
- L'identité de l'utilisateur, son statut actif et son périmètre de portefeuille restent vérifiés.
- L'affectation du collaborateur comptable est facultative ; les rôles qui sont renseignés sont toujours vérifiés comme membres actifs du bon portefeuille.
- La migration est présente dans `apps/Novacab-process-main/supabase/migrations/` et dans les références de migration de Compta. Elle n'a pas été appliquée à un projet distant.

### TVA prospects

- Le budget est saisi à partir de cinq données de base : nombre de paies, prix unitaire paie, comptabilité HT mensuelle, bilan HT annuel et AG HT annuel. Les totaux mensuels et annuels sont calculés dans l'interface et synchronisés par le dépôt partagé.
- Ajout des champs « Régime déclaratif TVA », « Jour d'échéance TVA » et « Taux de TVA facturé (%) ».
- Les valeurs `vat_periodicity`, `vat_due_day` et `vat_billing_rate` sont lues et sauvegardées dans `ldm_prospects`.
- Les contrôles de saisie du jour (1–31) et du taux (0–100 %) sont présents dans le formulaire.
- Le régime déclaratif et le taux de TVA facturé restent deux notions distinctes.

### Stabilisation monorepo

- Version racine synchronisée sur `0.8.192`.
- `package-lock.json` synchronisé sur `0.8.192`.
- L'ancien workspace `apps/novacab-entree-mission` n'est pas référencé dans le lockfile.
- La CI GitHub Actions et Dependabot préparés en 0.8.191 restent inclus.
- Le rapport historique 0.8.191 est conservé pour la traçabilité.

## Résultats des tests

Exécution de `npm run test:all` :

| Suite | Tests | Réussis | Échecs | Ignorés |
|---|---:|---:|---:|---:|
| CORE | 97 | 97 | 0 | 0 |
| Process | 677 | 676 | 0 | 1 |
| Compta | 533 | 533 | 0 | 0 |
| Portail | 57 | 57 | 0 | 0 |
| UI partagée | 48 | 48 | 0 | 0 |
| Auto-Saisie | 44 | 44 | 0 | 0 |
| Suivi Avis | 9 | 9 | 0 | 0 |
| Temps | 26 | 26 | 0 | 0 |
| Facturation | 51 | 51 | 0 | 0 |
| **Total** | **1 542** | **1 541** | **0** | **1** |

Le test Process ignoré est un test explicitement marqué skip dans la suite ; aucun test n'a été désactivé pour faire passer la livraison.

`npm run audit:shared` s'est exécuté avec le code de sortie 0. Il signale 60 chemins communs divergents entre Process et Compta, dont plusieurs sont des divergences historiques de configuration, d'écrans ou de styles. Ce rapport n'indique pas à lui seul une régression ; il faudra continuer à contrôler les fichiers fonctionnels partagés.

## État Supabase distant (lecture seule)

Le projet Supabase relié au code a été contrôlé en lecture seule :

- Historique distant : 240 migrations ; dernière version enregistrée `20261221095952`.
- La table active `public.ldm_prospects` est absente.
- L'ancien référentiel existe encore dans `retired_novacab_entree_mission.prospects` : 6 prospects archivés.
- Les 6 prospects archivés sont déjà convertis et reliés à 6 dossiers clients existants ; aucune duplication de lien prospect/client n'a été détectée.
- Une ligne de suivi de lettre de mission est encore liée à un de ces UUID ; la migration conserve les UUID d'origine afin de rétablir ce lien.
- Les RPC `pilotage_list_opening_team`, `pilotage_request_client_opening`, `pilotage_create_client_from_prospect`, `pilotage_sync_initial_client_budget` et `pilotage_delete_prospect` sont absentes du projet actif.
- Les fonctions de recherche SIREN et de liste des portefeuilles nécessaires sont déjà présentes.
- Les Security Advisors relèvent 11 tables RLS sans politique et 135 fonctions `SECURITY DEFINER` exposées aux utilisateurs authentifiés dans le schéma public. Ces constats sont préexistants ; les nouvelles fonctions privilégiées sont placées dans le schéma non exposé `novacab_private`, avec des wrappers RPC publics `SECURITY INVOKER`.
- L'audit Health ne retourne aucun lint. Aucun correctif global n'a été appliqué aux 11 tables ou aux 135 fonctions : elles nécessitent une revue fonction par fonction.

La migration `20261221120000_novacab_reintegrate_prospect_creation.sql` est préparée dans le dépôt racine, Process et les références Compta. Elle recrée le référentiel actif, restaure les six prospects déjà convertis, configure RLS et les RPC sécurisées, et synchronise les budgets/paramètres TVA. **Elle n'a pas été appliquée au projet distant.**

## Build et dépendances

Le build unifié n'a pas pu être validé dans cet environnement :
- l'archive ne contenait pas une installation `node_modules` complète ;
- `npm ci` a dépassé le délai disponible ;
- `npm ci --offline` a confirmé que les dépendances nécessaires, dont Vite, ne sont pas dans le cache local ;
- `npm run build:all` a été tenté et échoue sur `sh: 1: vite: Permission denied`.
Le build doit être rejoué dans un runner propre avec une installation `npm ci` complète.

La CI GitHub ajoutée en 0.8.191 effectuera `npm ci`, `npm audit`, `npm run test:all` et `npm run build:all` dans un runner propre disposant de l'accès au registre npm.

## Contrôles restant avant production

1. Installer les dépendances sur un runner propre et obtenir les builds réussis de Portal, Process, Compta, Suivi Avis, Temps et Facturation.
2. Appliquer la migration `20270210_process_prospect_direct_opening.sql` d'abord en préproduction, après comparaison de l'historique de migrations réel.
3. Tester le parcours complet avec un membre actif sans rôle d'approbateur et sans collaborateur comptable affecté.
4. Tester le cloisonnement avec deux cabinets distincts et le Super Admin.
5. Vérifier la conversion idempotente, le contrôle SIREN, les dates de premier exercice et les champs TVA.
6. Connecter le dépôt GitHub réel, activer les protections de branche et faire passer la CI.
7. Réaliser sauvegarde et test de restauration avant tout changement de schéma en production.

## Actions non réalisées

- Aucun push GitHub.
- Aucun déploiement.
- Aucune migration Supabase exécutée.
- Aucune donnée distante modifiée.
- Aucun secret ou identifiant d'accès ajouté à l'archive.
- L'audit Supabase distant est resté en lecture seule ; aucun test de session utilisateur ni test dynamique RLS/Storage avec deux cabinets n'a été exécuté.
- Aucun audit `npm audit` n'a été finalisé localement ; la CI GitHub est configurée pour l'exécuter.

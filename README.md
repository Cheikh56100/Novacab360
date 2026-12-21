# NOVACAB 360 — monorepo de consolidation

> **Version de travail : 0.8.190 — stabilisation pré-déploiement.** Cette archive n'est pas encore certifiée pour la production : voir `docs/AUDIT-PRE-DEPLOIEMENT-0.8.190.md` pour les tests, les limites de build et les contrôles Supabase bloquants.

## Version 0.8.50 — Backend multi-cabinets, lot 1

Socle backend de catalogue logiciel, familles, activation par cabinet et restrictions individuelles. Voir `docs/NOVACAB-BACKEND-MULTI-CABINETS-LOT1.md`.

## Version 0.8.49 — Refonte visuelle multi-profils et OFX Bridge\n\nVoir `docs/NOVACAB-360-REFONTE-PLATEFORME-MULTI-CABINETS.md` pour le périmètre, les limites backend et les contrôles.\n\n## Refonte portail modulaire multi-cabinets — 0.8.48

Le portail NOVACAB 360 est réorganisé autour de cinq familles de logiciels et d'un espace Super Admin. Les logiciels existants conservent leurs routes. Les logiciels non encore connectés sont signalés comme en préparation. La gestion multi-cabinets effective (attributions, licences et cloisonnement RLS) reste une étape backend distincte ; aucune migration Supabase n'a été exécutée dans cette livraison. Voir `docs/NOVACAB-360-REFONTE-PLATEFORME-MULTI-CABINETS.md`.

## OFX Bridge intégré au portail (0.8.48)

OFX Bridge est accessible depuis le portail à tous les profils NOVACAB actifs. L'application est servie sous `/ofx-bridge/`; le moteur PDF reste exécuté localement dans le navigateur avec Pyodide. Le bundle fourni conserve pour le moment son authentification Supabase séparée : le SSO NOVACAB sera traité lors de la réorganisation. Voir `docs/INTEGRATION-OFX-BRIDGE-0.8.48.md`.

## Version 0.8.23 — préparation du déploiement unifié

La commande `npm run build:unified` construit le portail, Process et Compta sous une même origine (`/`, `/process/`, `/compta/`) puis assemble leurs fichiers dans `dist/`. Une configuration Netlify racine et les règles de repli SPA sont fournies. Le portail gère aussi les liens de récupération de mot de passe et les invitations de plateforme. Le SSO réel reste à valider sur une URL de préproduction commune ; aucun déploiement ni changement Supabase distant n'a été effectué. Voir `docs/PHASE-13-PORTAIL-HEBERGEMENT-SSO.md`.

## Version 0.8.21 — cohérence des dates métier

Les dates métier par défaut et leurs comparaisons utilisent désormais le calendrier local dans Process et Compta, au lieu de basculer au jour UTC pendant les premières heures locales. AGE/AGO et le périmètre EBICS Compta restent sécurisés par les correctifs précédents. Aucun changement de schéma ni de données Supabase. Tests : Core 82 ; Process 772 réussis, 1 ignoré ; Compta 324 ; total 1 178 réussis, 1 ignoré, 0 échec. Voir `docs/CHANGELOG-0.8.21.md` et `docs/AUDIT-TECHNIQUE-0.8.21.md`.

# NOVACAB 360 — monorepo de consolidation (v0.8.23)


## Portail NOVACAB 360 (v0.8.22)

Une première application portail est disponible dans `apps/portal`. Elle centralise la connexion Supabase, contrôle le rattachement au profil actif de `public.team` et affiche les espaces selon le rôle.

Commandes :

```bash
npm run dev:portal
npm run build:portal
npm run test:portal
```

Pour préparer un hébergement sur une même origine avec les chemins `/`, `/process/` et `/compta/`, les bases Vite des applications historiques sont configurables :

```bash
# PowerShell
$env:VITE_BASE_PATH='/process/'; npm run build:process
$env:VITE_BASE_PATH='/compta/'; npm run build:compta
```

Le portail utilise `VITE_PROCESS_URL` et `VITE_COMPTA_URL` pour les liens de lancement (par défaut `/process/` et `/compta/`). Le SSO automatique exige le même protocole, hôte, port et projet Supabase. Il faut également configurer le serveur d'hébergement pour servir chaque application sur son chemin et prévoir le repli vers son `index.html`.

Voir `docs/PHASE-12-PORTAIL-UNIQUE.md` pour les limites, la sécurité et la recette. La visibilité des cartes est une aide de navigation ; elle ne remplace jamais les contrôles d'autorisation serveur et RLS.

Cette archive est un **monorepo de consolidation progressive** qui conserve les applications et leurs historiques, avec des services CORE mutualisés.

## Contenu

- `apps/Novacab-process-main/` : source NOVACAB Process complète, conservée dans son arborescence.
- `apps/Novacab-compta-main/` : source NOVACAB Compta complète, conservée dans son arborescence.
- `extensions/suivi-avis/` : extension Suivi Avis complète.
- `extensions/suivi-ago/` : extension Suivi AGO complète.
- `legacy/compta_remove_hamb/` : ancienne sauvegarde Compta conservée hors du code actif, non incluse dans le workspace.
- `packages/` : services mutualisés actifs (`auth`, `database`, `permissions`, `tasks`, `clients`, `notifications`, `workflows`, `budgets`, etc.).
- `supabase/` : migrations centralisées NOVACAB 360 dont l’application sur le projet Supabase partagé est vérifiée pour les versions 0.8.1 et 0.8.2 ; les historiques Process/Compta restent à réconcilier avant toute fusion globale.
- `docs/inventaire-fichiers-communs.csv` : comparaison SHA-256 des fichiers portant le même chemin.
- `docs/cartographie-candidats-mutualisation.csv` : première classification des candidats dans `src/`.

## Comparaison de départ

- Process : 870 fichiers inventoriés (audit source du 10/12/2026).
- Compta : 579 fichiers inventoriés (le dossier de sauvegarde historique a été isolé sous `legacy/`).
- Chemins communs : 165.
- Fichiers identiques : 107.
- Fichiers divergents : 58.
- Migrations SQL Process : 141.
- Migrations SQL Compta : 35.

Les chiffres sont calculés sur les sources actives des archives fournies, après extraction, en excluant les répertoires `node_modules`, `.git`, `dist` et en isolant `compta_remove_hamb` sous `legacy/`. La comparaison par chemin ne démontre pas à elle seule une équivalence fonctionnelle.

## Démarrage actuel

Le dépôt utilise désormais les workspaces npm. Installer les dépendances une seule fois depuis la racine :

```bash
npm install
npm run dev:process
# dans un autre terminal
npm run dev:compta
```

Les deux applications utilisent le même projet Supabase selon leurs fichiers de configuration. Les sessions navigateur entre origines ne sont pas automatiquement partagées.

## Commandes de build et tests

Depuis la racine, après `npm install` :

```bash
npm run build:process
npm run test:process
npm run build:compta
npm run test:compta
```

Les workspaces npm sont activés. Les applications conservent leurs dépendances applicatives propres, tandis que les packages CORE sont référencés localement. Un lockfile racine devra être généré et versionné après installation complète dans l’environnement de développement du projet.

## Suivi Avis (v0.8.16)

Suivi Avis est un module natif de Process. Il importe les exports JSON de l’extension existante et conserve les données dans Supabase NOVACAB. Aucune API fiscale externe n’est requise. Les migrations de persistance et de publication Realtime des métadonnées sont appliquées sur le projet Supabase partagé. Les avis détaillés restent filtrés par RLS selon le périmètre dossier ; seuls les en-têtes d'import sont diffusés en Realtime.

## Règles de sécurité et de migration

1. Ne jamais copier de clé `service_role` ou secret dans le code client ou une variable `VITE_`.
2. Ne pas fusionner les migrations SQL uniquement sur la base de leurs noms.
3. Vérifier l'état réel du schéma et des policies RLS sur Supabase avant toute migration.
4. Ne pas exécuter automatiquement les migrations présentes dans les répertoires de référence.
5. Préserver la validation humaine des opérations sensibles, l'audit append-only et le contrôle à quatre yeux.
6. Respecter les licences et notices des extensions, notamment la licence EUPL 1.2 de Suivi Avis.
7. Les extensions navigateur ne contournent ni CAPTCHA, ni authentification, ni restriction d'accès.

## Prochaine tranche

1. Tests de caractérisation Process/Compta (build + tests existants).
2. Revue des divergences `src/` et extraction du premier service commun sans changement de comportement.
3. Définition du contrat d'identité client et des événements d'automatisation.
4. Connecteur API sécurisé pour Suivi Avis, puis synchronisation AGO avec validation humaine.


## Version 0.3.0 — Mutualisation Clients & Notifications

Voir `docs/PHASE-2-CLIENTS-NOTIFICATIONS.md`. Les packages `@novacab/clients` et `@novacab/notifications` contiennent désormais les implémentations partagées.


## Version 0.3.0 — Mutualisation Clients & Notifications

Voir `docs/PHASE-2-CLIENTS-NOTIFICATIONS.md` et `docs/phase-2-modules-mutualises.csv`.


## Version 0.4.0 — Référentiel client partagé

Voir `docs/PHASE-3-REFERENTIEL-CLIENTS.md`. Les règles de profil juridique, le contrôle de doublon SIREN, les mappings de prospects et le service Supabase de création/ouverture des dossiers sont mutualisés dans `@novacab/clients`. Process et Compta conservent leurs interfaces et leurs adaptateurs Supabase, avec le mode de facturation prospect activé uniquement dans Process.

## Phase 4 — Audit du modèle de données client

Voir `docs/PHASE-4-DATA-MODEL-AUDIT.md`. La source de référence observée reste `public.clients`, complétée par `pilotage_client_profiles`. Aucun nouveau référentiel SQL n'est créé avant la réconciliation des migrations et la vérification des RLS.


## Version 0.5.0 — Audit SQL et RLS

- Consulter `docs/AUDIT-SUPABASE-MIGRATIONS-RLS-0.5.0.md` pour les conclusions.
- Consulter `docs/AUDIT-MIGRATIONS-SQL-0.5.0.csv` pour l'inventaire des migrations.
- Consulter `docs/AUDIT-FONCTIONS-DIVERGENTES-0.5.0.csv` pour les fonctions à arbitrer.
- Le SQL `docs/DIAGNOSTIC-SUPABASE-LECTURE-SEULE-NOVACAB360.sql` est en lecture seule.
- Aucun script n'a été exécuté sur Supabase ; ne pas déployer une fusion de migrations avant réconciliation de l'historique distant.

## Audit des habilitations 0.6.0

Voir `docs/MATRICE-HABILITATIONS-0.6.0.md` et `docs/MATRICE-ROLES-0.6.0.csv` pour l'inventaire des rôles, les différences de périmètre et les contrôles de non-régression proposés. La matrice distingue les droits constatés dans les sources de la cible recommandée ; elle ne certifie pas l'état de la base Supabase distante.

Version de livraison : **0.6.0**.


## Audit sécurité RLS — 0.7.0

Voir `docs/AUDIT-RLS-TABLE-PAR-TABLE-0.7.0.md`, `docs/AUDIT-RLS-TABLES-0.7.0.csv` et `docs/AUDIT-RLS-POLICIES-0.7.0.csv`. Cet audit est statique et ne modifie pas la base distante.

## Version 0.8.0 — Facturation annuelle des prestations versionnées

Voir `docs/PHASE-8-BUDGETS-FACTURATION.md`. Les deux applications conservent les montants annuels des dossiers facturés annuellement et excluent leurs montants des colonnes mensuelles. 12 tests ciblés réussis.


## Version 0.8.1 — Mode de facturation initial et totaux mensuels

Voir `docs/CHANGELOG-0.8.1.md` et `docs/PHASE-8-BUDGETS-FACTURATION.md`. Le mode de facturation est désormais explicite à l'ouverture ; les budgets annuels et à confirmer ne sont pas inclus dans les totaux mensuels. La migration SQL distante est conservée dans l'arborescence Process en attendant la centralisation des historiques.

Version de livraison : **0.8.1**.


## Version 0.8.2 — Durcissement complémentaire Supabase

Voir `docs/CHANGELOG-0.8.2.md`. Les migrations de verrouillage des RPC internes et de restriction MIME Storage ont été appliquées et vérifiées sur le projet Supabase partagé.

Version de livraison : **0.8.2**.


## Version 0.8.4 — Audit sécurité complémentaire et alignement Supabase

Voir `docs/CHANGELOG-0.8.4.md`. Cette livraison ajoute les migrations de périmètre client LCB-FT (vigilance, cycle de vie et questionnaires), retire l'exécution client d'une RPC de facturation legacy orpheline et supprime les grants Power BI sur les tables sensibles. Les fonctions RLS nécessaires restent exécutables par `authenticated`.

La livraison reflète les migrations appliquées et confirmées dans l'historique du projet Supabase partagé au 10 décembre 2026. La réconciliation des historiques historiques Process/Compta reste distincte et n'est pas déclarée terminée.

Version de livraison : **0.8.4**.


## Version 0.8.5 — Mutualisation des prospects clients

- Extraction dans `@novacab/clients/clientProspects` des mappings de lecture et d’écriture de `ldm_prospects`.
- Process et Compta utilisent désormais les mêmes fonctions de transformation, sans mutualiser leurs contrats divergents.
- Process conserve explicitement `billingMode` / `billing_mode` ; Compta conserve le comportement antérieur qui n’expose pas ce champ dans son API de prospects.
- Les conversions numériques, valeurs NULL, valeurs par défaut et dates de mise à jour sont centralisées et couvertes par des tests.
- Tests : CORE 26/26 ; Process 760 réussis, 1 ignoré ; Compta 321/321. Total : 1 106 réussis, 1 ignoré, 0 échec.
- Builds Vite non exécutés ; aucun déploiement applicatif ni migration Supabase réalisé dans cette tranche.


## Version 0.8.6 — API de création des dossiers mutualisée

Voir `docs/CHANGELOG-0.8.6.md`. Les deux applications délèguent désormais leurs opérations de prospects et d’ouverture à `@novacab/clients/clientCreationRepository`.


## Version 0.8.9 — Référentiel client commun Process / Compta

Voir `docs/CHANGELOG-0.8.9.md`. Le référentiel client (identité, contacts, dirigeants, affectations et statuts) est centralisé dans `@novacab/clients`. Les deux applications conservent leurs champs historiques propres via des adaptateurs explicites ; le filtrage complémentaire des dossiers s’appuie sur `@novacab/permissions`.

## Référentiel client canonique (0.8.9)

Les cinq volets du référentiel sont structurés dans `@novacab/clients` : identité juridique et activité, contacts, dirigeants/bénéficiaires effectifs, affectations et statuts, historique des changements. Les écrans Process et Compta restent distincts et consomment les mêmes fonctions de normalisation et dépôts de données. Les affectations restent soumises aux transitions et contrôles serveur existants.


## Version 0.8.10 — Workflows d’administration et de fin de mission

Voir `docs/CHANGELOG-0.8.10.md`. Les règles de transition, la validation des passations, les délégations et les libellés de fin de mission sont mutualisés dans `@novacab/workflows`. Les opérations de création, modification et archivage logique des fins de mission passent par des RPC atomiques, avec écriture de l’événement dans la même transaction. Les contrôles d’autorisation, les validations sensibles et les quatre yeux restent exécutés côté Supabase.

## Workflows transverses (0.8.10)

`@novacab/workflows` centralise les règles de saisie des transitions, les payloads de transfert, l'API des délégations et les motifs/statuts de fin de mission. Les contrôles d'accès, de passation, de validation distincte, de quatre yeux et les écritures atomiques restent côté Supabase. Voir `docs/AUDIT-WORKFLOWS-0.8.10.md`.


## Version 0.8.11 — Budgets et prestations mutualisés

Le package `@novacab/budgets` centralise le catalogue des cinq prestations, les calculs HT/TTC, l'agrégation des versions et le dépôt Supabase injecté. Process et Compta conservent leurs façades locales, mais utilisent la même implémentation. Voir `docs/PHASE-9-BUDGETS-CORE.md`.


## Version 0.8.13 — Réconciliation SQL du modèle budgétaire

La migration distante `20261210215852_novacab360_budget_service_active_unique_20261210.sql` est désormais représentée dans le dépôt central avec le nom exact de l'index partiel observé sur Supabase. Le Lot 5 historique est conservé en référence non exécutable sous `supabase/reference/budgets/`. Les deux définitions live des RPC sont archivées dans un snapshot de référence ; `supabase/audit/verify-budget-services-readonly.sql` permet de vérifier le schéma, les ACL et la qualité des données sans les modifier. Aucune migration n'a été appliquée dans cette version. Voir `docs/PHASE-9-BUDGETS-CORE.md`.

## Vérifications version 0.8.13

- CORE : 60 tests réussis.
- Process : 766 tests réussis, 1 ignoré.
- Compta : 320 tests réussis.
- Total : 1 146 réussis, 1 ignoré, 0 échec.
- Audit des sources : 872 fichiers Process, 580 Compta, 165 chemins communs, 107 identiques et 58 divergents.
- Archive vérifiée ; builds Vite non exécutés ; aucune migration Supabase appliquée.


## Facturation mutualisée (v0.8.13)

Le package `@novacab/billing` centralise les calculs commerciaux, les lectures devis/factures et le dépôt des encaissements. Voir `docs/PHASE-10-BILLING-CORE.md`. La table historique `fee_invoices` reste en coexistence jusqu’au rapprochement des données.

## Version 0.8.14 — Intégration native Suivi Avis (première tranche)

Vérifications : CORE 71 tests réussis ; Process 766 réussis et 1 ignoré ; Compta 320 réussis. Total : 1 157 réussis, 1 ignoré, 0 échec. Builds Vite non exécutés faute de dépendances applicatives installées dans cet environnement.

Le module Suivi Avis est accessible dans NOVACAB Process. Il importe les exports JSON `suivi-avis/1` de l'extension existante, contrôle les données, rapproche les dossiers par SIREN et affiche les indicateurs, impayés, actions urgentes, créances et échéances. Aucun appel API externe ni stockage serveur/navigateur n'est effectué par cette première tranche. Voir `docs/PHASE-11-SUIVI-AVIS.md`.


## Version 0.8.17 — pont de preuves Suivi AGO

- Import de la sauvegarde JSON de l’extension Suivi AGO dans le module AGE / AGO de Process.
- Rapprochement par SIREN, puis rattachement au dossier Novacab et à l’exercice existant.
- Les résultats Infogreffe sont stockés dans `record.externalChecks.infogreffe` comme preuves à confirmer.
- Aucun statut opérationnel de dépôt ou de tenue d’AGO n’est modifié automatiquement.
- La table existante `pilotage_ago_records`, ses policies RLS et son trigger de validation quatre yeux sont réutilisés ; aucune nouvelle table ni migration SQL n’est nécessaire.
- Tests dédiés : format JSON, SIREN invalides/doublons, statut ambigu et préservation du workflow quatre yeux.


## Version 0.8.18 — import CSV Suivi AGO

- Le module AGE / AGO de Process accepte désormais les exports JSON et CSV de l’extension Suivi AGO.
- Le CSV est lu avec ses colonnes annuelles (ex. 2021 à 2025), son SIREN, son horodatage et son résultat de contrôle.
- `Déposé` et `Non déposé` sont repris comme détections ; `Non listé` reste `À vérifier` et n’est jamais assimilé à une absence de dépôt.
- Les dossiers sans résultat annuel exploitable ou sans procédure Novacab correspondante ne créent pas de procédure artificielle.
- Les preuves sont rapprochées par SIREN et exercice, puis conservées dans `record.externalChecks.infogreffe`. Les statuts métier et la validation quatre yeux restent inchangés.
- Tests dédiés du parseur CSV : BOM UTF-8, séparateur point-virgule, colonnes annuelles, statuts ambigus et doublons SIREN.
- Recette automatisée : CORE 80/80 ; Process 772 réussis, 1 ignoré ; Compta 321/321 ; total 1 172 réussis, 0 échec, 1 ignoré. Le contrôle TypeScript/JSX passe. Le build Vite Process reste à exécuter dans un environnement où les dépendances sont installées (`vite` absent ici).


## Identité visuelle partagée

Le package `@novacab/ui` fournit le socle visuel commun dérivé de NOVACAB Process. Il est chargé par les deux applications et harmonise la navigation, les tableaux/répertoires, les fiches/formulaires, les tableaux de bord, les fenêtres et les notifications. Voir `docs/PHASE-14-HARMONISATION-VISUELLE-5-ETAPES.md`.


## NOVACAB 0.8.71 — Applications indépendantes

- Portail : `npm run dev:portal`
- NOVACAB Process : `npm run dev:process`
- NOVACAB Compta : `npm run dev:compta`
- NOVACAB Temps : `npm run dev:temps`
- NOVACAB Facturation : `npm run dev:facturation`
- Build unifié : `npm run build:all` (après installation des dépendances)

NOVACAB Facturation réutilise les écrans métier existants de devis/factures et d’encaissements. Son accès est soumis à l’habilitation `encaissement` du catalogue ; aucun droit cabinet ou collaborateur n’est attribué automatiquement.

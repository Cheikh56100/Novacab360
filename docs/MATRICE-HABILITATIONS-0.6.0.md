# NOVACAB 360 — Matrice des habilitations (audit source)

**Version de travail :** 0.6.0  
**Périmètre :** code et migrations SQL fournis dans les archives Process et Compta, intégrés dans le monorepo.  
**Nature :** audit statique des sources ; ne décrit pas l'état effectif de la base Supabase distante.

## 1. Principes cibles pour NOVACAB 360

1. Un compte utilisateur et une identité Supabase uniques pour l'ensemble du portail.
2. Un membre est rattaché à un portefeuille/cabinet et doit être actif pour bénéficier des droits métier.
3. Les rôles sont cumulables : le rôle principal doit figurer dans `roles`. La RPC actuelle limite la sélection à trois rôles.
4. Les droits d'accès aux dossiers sont distincts des droits d'administration fonctionnelle et des droits de plateforme.
5. Le front masque ou désactive les actions non autorisées, mais la décision de sécurité reste imposée côté serveur (RLS/RPC/Edge Functions).
6. Les actions sensibles conservent leurs contrôles dédiés et leur journalisation. En particulier, la suppression définitive d'un client doit rester soumise à une demande et à une validation par deux personnes distinctes.

## 2. Rôles présents dans les sources

La liste d'attribution dans `apps/process/src/platform/PlatformPage.jsx` et la validation SQL de `process_platform_update_user_roles` reconnaissent les rôles suivants :

| Clé | Libellé de l'interface | Attribution depuis l'espace Plateforme |
|---|---|---|
| `admin` | Administrateur | Oui |
| `expert` | Expert-comptable | Oui |
| `directeur_mission` | Directeur de mission | Oui |
| `chef_mission` | Chef de mission | Oui |
| `collaborateur` | Collaborateur comptable | Oui |
| `collaborateur_assistant` | Collaborateur assistant | Oui |
| `gestionnaire_paie` | Gestionnaire de paie | Oui |
| `super_admin` | Non proposé | Non, explicitement interdit par la RPC |

La fonction SQL `enforce_team_role_permissions` empêche un manager non administrateur de modifier ou attribuer les rôles `admin`, `expert` et `super_admin`. La RPC propriétaire interdit également la modification d'un compte `super_admin`.

## 3. Comportement des habilitations observé

| Domaine | Rôles / condition reconnus dans les sources | Portée constatée |
|---|---|---|
| Accès complet aux dossiers | `admin`, `super_admin`, `expert`, `directeur_mission` (et alias `directeur_de_mission` dans la fonction SQL) | Tous les dossiers du portefeuille, sous réserve d'appartenance active au portefeuille |
| Accès limité aux dossiers affectés | `chef_mission`, `collaborateur`, `collaborateur_assistant`, `gestionnaire_paie` | Dossiers où le membre est affecté par identifiant ; compatibilité par nom sur les anciens dossiers |
| Bascule « portefeuille / mes dossiers » dans le package partagé | `expert`, `directeur_mission` ; pas `admin` / `super_admin` | Un expert ou directeur de mission peut passer de la vue complète à ses dossiers affectés. Un admin voit le portefeuille complet sans bascule |
| Cockpit Administration & Direction | `admin`, `super_admin`, `expert`, `direction`, `directeur`, `associe` / `associé` | Fonctions d'administration du portefeuille contrôlées par `process_is_admin(portefeuille_id)` |
| Modification des budgets | Même liste que `process_is_admin` dans les deux tableaux de bord | Contrôle actuellement effectué dans le front ; doit rester doublé d'un contrôle serveur |
| Paramètres des règles de validation | `admin`, `super_admin` dans `SettingsPage.jsx` | Modification des paramètres de validation du cabinet |
| Déclarations LCB-FT confidentielles | `expert`, `associe`, `admin`, `super_admin` dans `LcbftPage.jsx` | Affichage de l'onglet confidentiel côté interface ; l'accès réel doit être contrôlé par les RPC/RLS spécialisées |
| Gestion des rôles des membres | Propriétaire de plateforme via `process_platform_assert_owner()` pour la RPC dédiée ; exceptions spécifiques pour admin/management dans le trigger | Modification des rôles, journalisée dans `process_platform_audit_log` |
| Propriétaire de plateforme | Présence active dans `process_platform_owners` | Droit transversal de plateforme, séparé du rôle métier `super_admin` |

## 4. Points d'attention et écarts à traiter

### 4.1 Deux notions à ne pas confondre : `super_admin` et propriétaire de plateforme

- `super_admin` apparaît dans les anciennes fonctions de droits métier et dans plusieurs contrôles de périmètre.
- La gestion actuelle de la plateforme repose sur la table dédiée `process_platform_owners` et la fonction `process_is_platform_owner()`.
- La RPC d'attribution des rôles interdit d'attribuer `super_admin` depuis l'interface Plateforme.

**Décision d'architecture proposée :** conserver le propriétaire de plateforme comme habilitation technique séparée, non attribuable depuis les écrans métier. Traiter `super_admin` comme un rôle historique à inventorier et à migrer explicitement, pas comme un synonyme automatique du propriétaire de plateforme.

### 4.2 Variantes et normalisation des rôles

Les règles SQL et JavaScript n'emploient pas toutes exactement la même normalisation. Certaines normalisent accents, espaces et tirets ; d'autres font des comparaisons directes. Les alias `directeur_mission`, `directeur_de_mission`, `directeur`, `direction`, `associe` et `associé` ne sont pas interchangeables dans toutes les fonctions.

**Action requise :** centraliser une fonction de normalisation et un catalogue canonique des rôles, puis remplacer les listes dispersées par des permissions explicites.

### 4.3 Accès complet au portefeuille vs accès au cockpit

`pilotage_is_full_dossier_manager()` et `process_is_admin()` ne portent pas le même périmètre : l'accès complet aux dossiers reconnaît notamment `directeur_mission`, tandis que le cockpit Administration & Direction utilise `direction`, `directeur` et `associe` mais ne liste pas `directeur_mission` dans sa dernière définition observée.

Cette séparation peut être volontaire ; elle doit être documentée et testée pour éviter qu'un droit d'administration de portefeuille ne soit assimilé à un accès global à tous les dossiers.

### 4.4 Droits LCB-FT confidentiels

Le front autorise l'affichage confidentiel pour `expert`, `associe`, `admin`, `super_admin`, alors que la fonction `process_is_admin` reconnaît aussi `direction` et `directeur`. Les règles LCB-FT ont leur propre logique d'accès et d'audit.

**Action requise :** définir une permission dédiée, par exemple `lcbft.confidential.read`, et la faire vérifier par le serveur ; ne pas déduire ce droit du seul statut « admin » ou « direction ».

### 4.5 Affectation par nom

Les règles de dossiers permettent encore une correspondance par nom pour les dossiers historiques sans identifiant d'affectation. Cette compatibilité est utile pour la transition mais moins fiable que les identifiants `team.id`.

**Action requise :** conserver temporairement le fallback, produire un rapport des affectations sans identifiant, puis le retirer après régularisation des données.

### 4.6 `SuiviBilansPage.jsx` : nommage trompeur du booléen `admin`

Dans Process et Compta, `const isAdmin=member=>Boolean(member)` traite tout objet membre comme « admin ». Le commentaire fonctionnel de la page précise toutefois que le suivi est collaboratif et que les membres peuvent consulter, affecter et modifier les dossiers. Le code semble donc utiliser ce booléen comme indicateur de membre connecté, pas comme véritable habilitation d'administrateur.

**Action requise :** renommer cette notion (`canEditCollaborativeFollowup` ou équivalent) et définir séparément les permissions des actions particulières (TDFC, données financières, exercices historiques). Ne pas remplacer mécaniquement ce booléen par `process_is_admin` sans validation métier : cela pourrait retirer des capacités collaboratives prévues.

### 4.7 Protection serveur indispensable

Le package `packages/permissions` réalise un filtrage côté client. Il améliore l'expérience utilisateur mais ne constitue pas une barrière de sécurité. Les politiques RLS restrictives et les contrôles des RPC doivent rester la source d'autorité. Les tests front ne démontrent pas la sécurité effective de la base distante.

## 5. Matrice cible recommandée par permission

La cible doit exprimer des permissions indépendantes des rôles, avec les rôles servant de profils initiaux. Proposition de départ à valider métier :

| Permission canonique | Admin | Expert | Directeur mission | Chef mission | Collaborateur | Assistant | Gestionnaire paie |
|---|---:|---:|---:|---:|---:|---:|---:|
| `portal.access` | Oui | Oui | Oui | Oui | Oui | Oui | Oui |
| `process.access` | Oui | Oui | Oui | Selon habilitation cabinet | Selon habilitation cabinet | Selon habilitation cabinet | Selon habilitation cabinet |
| `compta.access` | Oui | Oui | Oui | Oui | Oui | Oui | Oui |
| `dossiers.portfolio.read` | Oui | Oui | Oui | Non par défaut | Non par défaut | Non par défaut | Non par défaut |
| `dossiers.assigned.read` | Oui | Oui | Oui | Oui | Oui | Oui | Oui |
| `cabinet.settings.manage` | Oui | Non par défaut | Non par défaut | Non | Non | Non | Non |
| `members.roles.manage` | Oui, dans son cabinet et hors super-admin | Non par défaut | Non par défaut | Non | Non | Non | Non |
| `budgets.manage` | Oui | Oui | À confirmer | Non par défaut | Non | Non | Non |
| `lcbft.confidential.read` | À habiliter explicitement | À habiliter explicitement | À habiliter explicitement | Non par défaut | Non | Non | Non |
| `client.permanent_delete.request` | Oui | Oui | Oui selon rôle métier | Selon affectation | Selon affectation | Non par défaut | Non par défaut |
| `client.permanent_delete.approve` | Oui si habilité et distinct du demandeur | Oui si habilité et distinct du demandeur | Selon habilitation explicite | Non par défaut | Non | Non | Non |

**Important :** cette matrice est une proposition d'architecture, pas une transcription de tous les droits actuellement appliqués. Les cases « à confirmer » ne doivent pas être converties en accès ouverts par défaut.

## 6. Contrôles de non-régression à écrire

1. Un membre inactif ne lit ni ne modifie aucune donnée métier du portefeuille.
2. Un collaborateur ne lit que les dossiers qui lui sont affectés.
3. Un chef de mission ne reçoit pas automatiquement l'accès complet au portefeuille.
4. Un expert et un directeur de mission conservent le périmètre complet actuellement défini, sous réserve de validation de la règle métier.
5. Un admin de cabinet ne peut pas accéder à la gestion globale de plateforme sans être propriétaire de plateforme.
6. Un membre ne peut pas s'attribuer lui-même le rôle `admin`, `expert` ou `super_admin`.
7. Les rôles cumulés sont normalisés et le rôle principal appartient à la liste cumulée.
8. Les données LCB-FT confidentielles sont contrôlées par une permission dédiée et journalisées.
9. Une demande de suppression définitive ne peut pas être validée par son demandeur.
10. Les lectures, créations, modifications et suppressions sont testées directement contre PostgreSQL/RLS, pas seulement au niveau du front.

## 7. Fichiers sources examinés

- `apps/process/src/platform/PlatformPage.jsx`
- `apps/process/src/administration/permissions.js`
- `apps/process/src/SettingsPage.jsx`
- `apps/process/src/lcbft/LcbftPage.jsx`
- `apps/process/src/strategic/StrategicDashboard.jsx`
- `apps/compta/src/strategic/StrategicDashboard.jsx`
- `packages/permissions/src/dossierAccess.js`
- `packages/permissions/tests/dossierAccess.test.js`
- `apps/process/supabase/migrations/20261116_role_based_dossier_access.sql`
- `apps/process/supabase/migrations/20270109_process_admin_role_normalization.sql`
- `apps/process/supabase/migrations/20270112_pilotage_ldm_active_membership_guard.sql`
- `apps/process/supabase/migrations/20270114_process_platform_owner_space.sql`
- `apps/process/supabase/migrations/20270118_process_platform_update_user_roles.sql`
- `apps/process/supabase/migrations/20270113_process_remove_client_level_director_assignment.sql`

## 8. Validation exécutée

- `npm run test:core` : **21 tests réussis, 0 échec**.
- Ces tests portent sur les packages du noyau ; ils ne constituent pas des tests PostgreSQL/RLS ni une validation de la base Supabase distante.
- Aucune migration n'a été exécutée sur Supabase.

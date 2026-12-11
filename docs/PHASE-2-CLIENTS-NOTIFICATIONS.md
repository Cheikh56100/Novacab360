# NOVACAB 360 — Livraison 0.3.0

## Phase 2 : mutualisation du référentiel client et des notifications

### Résultat

Deux packages auparavant vides sont maintenant alimentés et consommés par Process et Compta :

- `@novacab/clients` : 7 modules de règles métier et d'exports partagés.
- `@novacab/notifications` : 2 composants React et 2 feuilles de style partagés.

Les anciens chemins d'import sont conservés comme façades de compatibilité. Les écrans métiers, les migrations SQL et les politiques RLS ne sont pas déplacés.

### Modules clients mutualisés

1. `nafActivity.js` — normalisation et recherche du libellé NAF ;
2. `clientBillingRules.js` — taux de TVA facturé et suspension/reprise des honoraires ;
3. `clientBudgetCalculations.js` — calcul du budget initial ;
4. `clientHealthScore.js` — calcul de l'indice de santé client ;
5. `clientRiskInsights.js` — facteurs et synthèse des risques ;
6. `clientPortfolioExport.js` — export Excel du portefeuille ;
7. `clientKnowledgeDocuments.js` — génération des documents de connaissance client.

Les modules `clientProfile.js` et `clientCreationApi.js` restent spécifiques aux applications. Leurs contenus divergent et ne sont pas fusionnés à ce stade.

### Modules notifications mutualisés

- `NotificationsPopover.jsx` et `notifications.css` ;
- `PopsCenter.jsx` et `pops.css`.

Les fonctionnalités restent inchangées : filtrage des notifications par utilisateur, lecture, Realtime, POP partagés, accusés de lecture, fermeture synchronisée et édition par l'auteur. Les migrations SQL et RLS restent dans les applications.

### Façades de compatibilité

Les imports historiques dans `apps/process/src` et `apps/compta/src` pointent désormais vers les packages canoniques. Les appels métier existants n'ont pas besoin d'être réécrits en masse. Les packages sont ajoutés aux dépendances de chaque application et inclus dans les workspaces npm.

### Tests exécutés

| Suite | Résultat |
|---|---:|
| NOVACAB CORE | 15 réussis / 15 |
| Process | 751 réussis / 752, 1 ignoré volontairement |
| Compta | 312 réussis / 312 |

Les tests Process et Compta ont été exécutés avec `node --test`. Les tests CORE valident également les exports publics du package clients et les invariants principaux des composants de notifications.

### Non vérifié / limites

- Les builds Vite Process et Compta n'ont pas été exécutés : les dépendances applicatives ne sont pas installées dans l'environnement de travail.
- Aucun test de navigateur/E2E n'a été exécuté.
- Aucune migration Supabase n'a été appliquée et aucun déploiement n'a été effectué.
- Les composants notifications restent dépendants du schéma et des politiques RLS existantes.

### Installation locale

Depuis la racine du monorepo :

```bash
npm install
npm run test:core
npm run test:process
npm run test:compta
npm run build:process
npm run build:compta
```

Les builds doivent être exécutés avant tout déploiement.

### Prochaine étape recommandée

1. Mutualiser les contrats d'accès au référentiel client sans fusionner prématurément `clientProfile.js` et `clientCreationApi.js`.
2. Définir un service de référentiel unique : identité dossier, SIREN, portefeuille, statut et responsables.
3. Préparer ensuite le portail NOVACAB 360 et les connecteurs Suivi Avis / Suivi AGO.

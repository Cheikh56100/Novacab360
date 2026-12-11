# Audit technique NOVACAB 360 — base 0.8.18, correctif 0.8.19

Date de contrôle : 11 décembre 2026. Projet Supabase contrôlé en lecture seule : `ybewryneaksqhtlagvxk`.

## 1. Comparaison Process / Compta

L'audit `npm run audit:shared` recense :
- Process : 875 fichiers ; Compta : 581 fichiers.
- 165 chemins relatifs présents dans les deux applications.
- 106 fichiers strictement identiques ; 59 divergents.

Les 59 divergences sont réparties ainsi :
- 12 fichiers de métadonnées, documentation, configuration et packaging ;
- 11 fichiers de tests ;
- 8 fichiers d'habillage ou de shell applicatif (`main.jsx`, styles et CSS) ;
- 26 fichiers candidats à une revue de mutualisation métier ;
- 1 configuration Supabase locale.

Après centralisation des règles AGE / AGO dans la version 0.8.19, le nouvel audit compte 107 fichiers identiques et 58 divergents. Cette classification n'implique pas que les 26 fichiers métiers doivent devenir identiques. Les écrans, menus, exports, droits et fonctions d'administration peuvent légitimement varier selon l'espace. Une fusion mécanique est donc proscrite.

### Divergence métier corrigée en 0.8.19

`apps/process/src/ageAgo/rules.js` et `apps/compta/src/ageAgo/rules.js` contenaient presque les mêmes règles AGE / AGO, mais calculaient les retards avec des calendriers différents : date locale dans Process et date UTC dans Compta. Les règles communes ont été déplacées dans `packages/annual-filings/src/annualAssemblyRules.js`. Les deux applications importent maintenant le même moteur via `@novacab/annual-filings`.

L'import CSV/JSON Infogreffe reste disponible dans Process uniquement ; les statuts métier, preuves externes et validations quatre yeux restent séparés.

## 2. Tests

Exécution locale de `npm run test:all` après correction :
- Core : 82 tests réussis, 0 échec.
- Process : 772 réussis, 1 ignoré, 0 échec.
- Compta : 321 réussis, 0 échec.
- Total : 1 175 réussis, 1 ignoré, 0 échec.

Le test ignoré est le test facultatif de compatibilité CSV issus d'Excel. Les tests ne remplacent pas une recette navigateur avec comptes de profils différents.

## 3. Supabase — sécurité

Diagnostics Supabase Security Advisor et requêtes SQL en lecture seule :
- 213 fonctions `SECURITY DEFINER` dans `public`.
- 145 sont exécutables par `authenticated` ; aucune des 213 n'est exécutable par `anon` ni par `PUBLIC` selon les privilèges PostgreSQL contrôlés.
- 11 tables ont RLS activée sans policy. Pour ces 11 tables, les privilèges directs `SELECT/INSERT/UPDATE/DELETE` sont absents pour `anon` et `authenticated` ; elles sont donc fermées à ces rôles, ce qui correspond à un modèle d'accès exclusivement privilégié/service, à confirmer au regard de chaque usage.
- Le conseiller signale la protection des mots de passe compromis désactivée. Cette option Auth doit être activée dans les paramètres Supabase Auth ; aucun outil de ce projet connecté ne permet de la modifier ici. Documentation : https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection.

Les alertes sur les fonctions `SECURITY DEFINER` ne doivent pas être corrigées par révocation massive : les RPC métiers authentifiées peuvent être intentionnelles. Chaque fonction doit être examinée individuellement avant changement de droits.

Quatre policies `ago_watch_*` (tables `ago_watch_checks`, `ago_watch_companies`, `ago_watch_filings`, `ago_watch_notifications`) utilisent un UUID utilisateur codé en dur ; l'UPDATE des notifications applique le même filtre. Ces tables ne sont pas référencées dans le code livré sous `apps/`, `packages/`, `supabase/` ou `extensions/`. Il faut confirmer si cet accès historique est encore voulu avant de le remplacer par une habilitation de service dédiée.

## 4. Supabase — performance

Le conseiller Performance signale :
- 199 policies RLS où les fonctions `auth.*` ou `current_setting()` peuvent être évaluées par ligne ; optimisation possible avec des sous-requêtes scalaires `(select auth.uid())` lorsque la sémantique le permet ;
- 36 ensembles de policies permissives qui se recouvrent ; à consolider uniquement après comparaison de leurs prédicats OR et des tests d'accès ;
- 150 clés étrangères sans index couvrant ; à prioriser selon volumes et plans de requêtes ;
- 8 paires d'index identiques ; définitions vérifiées identiques ;
- 143 index non utilisés au moment du relevé ; ne pas supprimer sans historique de charge et revue des contraintes.

Les huit doublons signalés concernent `clients`, `notifications`, `sector_kpis`, `team` et `tva_keyword_rules`. Certains index uniques peuvent être liés à des contraintes ; aucune suppression n'a été tentée.

## 5. État de production et limites

- Aucun SQL DDL/DML n'a été exécuté ; aucun index, policy, fonction ou enregistrement n'a été modifié.
- Les builds Process et Compta de la 0.8.18 avaient été confirmés réussis sur le poste Windows de l'utilisateur.
- Dans l'environnement de travail courant, `vite` n'est pas installé ; les builds 0.8.19 ne peuvent donc pas être certifiés ici. La suite de tests Node passe.
- Les contrôles de navigateur, multi-profils et de bout en bout sur les données réelles restent à faire après déploiement local de l'archive.

## 6. Suite recommandée

1. Installer la version 0.8.19 et exécuter les deux builds Vite.
2. Effectuer une recette AGE / AGO autour du changement de jour local, avec un profil Process et un profil Compta.
3. Activer la protection des mots de passe compromis dans Supabase Auth.
4. Revoir en priorité les 36 groupes de policies permissives et les 199 optimisations RLS, sans modifier les prédicats d'accès sans tests de non-régression.
5. Prioriser les index FK sur les tables à fort volume et ne retirer les index dupliqués qu'après vérification des contraintes et des usages.

## 7. Correctif 0.8.20 — périmètre EBICS Compta

La revue des divergences a identifié un écart concret dans `apps/compta/src/administration/administrationApi.js` : `listEbicsProcedures()` ne demandait pas le portefeuille et ne filtrait que sur `category = 'ebics'`, contrairement à Process. Même si RLS reste le contrôle serveur déterminant, la requête applicative devait elle aussi expliciter le périmètre attendu.

Correction appliquée : le portefeuille est désormais obligatoire, le filtre `portefeuille_id` est ajouté, et les deux appels du hub Administration Compta transmettent `portefeuilleId`. Deux tests dédiés couvrent ces garde-fous. Aucun changement Supabase n'a été exécuté.

Les écarts de suivi des bilans ne nécessitent pas de correction à ce stade : les deux pages appellent déjà la RPC `pilotage_sync_suivi_bilans_clients` avant le chargement ; Process encapsule simplement l'appel dans `bilansApi.js`, alors que Compta l'effectue dans la page. Il s'agit d'une différence d'organisation du code, pas d'une différence fonctionnelle démontrée.

Validation 0.8.20 : Core 82/82 ; Process 772 réussis, 1 ignoré ; Compta 323/323 ; total 1 177 réussis, 1 ignoré, 0 échec. Les builds 0.8.19 Process et Compta ont été confirmés par l'utilisateur ; les builds 0.8.20 restent à valider.

# Audit pré-déploiement NOVACAB 360 — 0.8.190

Date : 21 décembre 2026  
Base examinée : archive 0.8.189 avec masquage de la famille Automatisation réservé au Super Admin.  
Nature : audit local de fichiers et tests automatisés ; aucune connexion Supabase distante ni aucun déploiement n'ont été réalisés pendant cet audit.

## Synthèse

**Statut : NON PRÊT POUR LA PRODUCTION.** Le portail et plusieurs modules passent leurs tests, mais les suites Process, Compta et UI comportent des échecs, les builds Vite ne sont pas vérifiés et l'état distant des migrations n'est pas réconcilié.

## 1. Corrections locales

- Version racine mise à `0.8.190`.
- Lockfile racine synchronisé : version 0.8.190 et liste des workspaces identique à `package.json`.
- Ancien workspace `apps/novacab-entree-mission` retiré du lockfile.
- Aucun code métier, aucune donnée et aucune migration Supabase modifiés.

## 2. Tests exécutés

Environnement : Node.js 22.16.0.

| Suite | Réussis | Échecs | Ignorés |
|---|---:|---:|---:|
| CORE | 96 | 0 | 0 |
| Portail | 57 | 0 | 0 |
| Auto-Saisie | 44 | 0 | 0 |
| Facturation | 51 | 0 | 0 |
| Temps | 26 | 0 | 0 |
| Suivi Avis | 9 | 0 | 0 |
| Process | 645 | 47 | 1 |
| Compta | 525 | 5 | 0 |
| UI | 46 | 2 | 0 |
| **Total** | **1 499** | **54** | **1** |

### Nature des échecs identifiés

- Process et Compta : tests recherchant `src/clients/ClientCreationPage.jsx` ou `src/clients/clientCreationApi.js`, alors que certains fichiers sont désormais sous `clients/` ou que les flux ont été mutualisés dans `packages/clients`.
- Process : tests qui attendent des chemins, modules, états de navigation ou libellés historiques (ex. passerelle LCB-FT, cockpit Administration, checklist documentaire, rapport global).
- UI : deux tests Temps attendent une ancienne annotation de version et une ancienne forme de media query ; la feuille de style actuelle doit être examinée pour déterminer si le comportement mobile est conservé.

Ces échecs ne sont pas considérés comme de simples faux positifs sans revue. Les tests doivent être mis à jour pour vérifier les comportements actuels, et les défauts réels doivent être corrigés dans le code.

## 3. Builds et dépendances

La tentative `npm install --ignore-scripts --no-audit --no-fund` n'a pas terminé dans le délai de l'environnement. `vite` n'est donc pas installé et les commandes suivantes échouent avec `vite: not found` :

- `npm run build:portal`
- `npm run build:process`
- `npm run build:compta`
- `npm run build:facturation`
- `npm run build:temps`
- `npm run build:suivi-avis`
- `npm run build:unified`

Aucune conclusion positive sur la compilation ne doit être tirée de cet audit.

## 4. Sécurité du dépôt

- Le `.gitignore` racine ignore `node_modules/`, `dist/`, `.env`, `.env.*` et réautorise `.env.example`.
- Une recherche statique de motifs sensibles (`service_role`, `SUPABASE_SERVICE_ROLE_KEY`, clés AWS, clés privées PEM) n'a pas révélé de valeur de secret évidente dans les sources examinées. Les occurrences trouvées sont des noms de rôles, des commentaires, des docs et des instructions.
- Aucun fichier `.env` n'a été trouvé dans les chemins examinés.
- Cette recherche statique ne remplace pas un scan d'historique Git : l'archive ne contient pas le dépôt `.git` et ne permet pas de détecter un secret supprimé dans un commit antérieur.
- Aucun workflow GitHub Actions n'est présent dans l'archive.

## 5. Supabase : points de contrôle bloquants

### 5.1 Incohérence de migration 0.8.189

`CHANGELOG-0.8.189-GESTION-DOCUMENTAIRE-RESSOURCES.md` indique que `20270210140000_novacab_cabinet_resources_manager_roles.sql` est **à appliquer**. L'en-tête de ce même fichier SQL indique **APPLIQUÉE**. L'état distant n'est pas vérifiable depuis les seuls fichiers. Il faut contrôler la table `supabase_migrations.schema_migrations`, les politiques effectives et la fonction distante avant toute décision.

### 5.2 Migrations datées après la date de l'audit

Les migrations racine suivantes sont datées de février 2027, après la date de cet audit (21 décembre 2026) :

- `20270210100000_novacab_client_reference_history.sql`
- `20270210120000_novacab_suivi_ago_integre_compta_juridique.sql`
- `20270210130000_novacab_facturation_identite_code_ape.sql`
- `20270210140000_novacab_cabinet_resources_manager_roles.sql`

Elles doivent être considérées comme migrations préparées/non réconciliées tant que leur provenance, leur date prévue et leur état distant ne sont pas confirmés. Ne pas les appliquer automatiquement.

### 5.3 Revue historique de sécurité

Le dernier rapport de sécurité livré dans l'archive est `docs/NOVACAB-SECURITY-REVIEW-0.8.68.md`, daté du 17 décembre 2026. Il rapporte notamment :

- 239 fonctions `SECURITY DEFINER` dans `public`, toutes avec `search_path` fixé ;
- aucune exécutable par `anon`, 163 exécutables par `authenticated` (à examiner fonction par fonction) ;
- deux avertissements de politiques SELECT permissives multiples ;
- protection des mots de passe compromis Supabase Auth désactivée ;
- limites de tests RLS par sessions réelles et de recette navigateur.

Ces éléments sont des constats historiques consignés dans le rapport 0.8.68, pas une mesure distante actualisée au 21 décembre 2026. Ils doivent être revérifiés dans le projet Supabase courant. Ne pas révoquer massivement les fonctions `SECURITY DEFINER`.

### 5.4 Cloisonnement multi-cabinets

Avant production, exécuter une matrice de tests avec au minimum deux cabinets et des comptes distincts : Super Admin, administrateur cabinet, expert, directeur de mission, chef de mission et collaborateur. Vérifier les lectures, créations, modifications, suppressions, exports, fichiers Storage et appels RPC. Les tests doivent tenter explicitement l'accès croisé par identifiant de portefeuille, dossier, document et URL directe.

## 6. Actions recommandées

1. Refaire une installation npm propre avec `npm ci` sur une machine/runner disposant d'un accès au registre npm, puis lancer tous les builds.
2. Mettre à jour les tests obsolètes Process/Compta/UI après inspection des sources réelles ; conserver les tests de sécurité et ne pas les supprimer pour obtenir du vert.
3. Réconcilier toutes les migrations centrales et historiques avec le projet Supabase distant, puis produire un plan d'application ordonné et réversible.
4. Rejouer les contrôles RLS, Storage, fonctions RPC et privilèges sur la base de préproduction avec plusieurs profils.
5. Vérifier/activer la protection contre les mots de passe compromis dans Supabase Auth après validation de l'impact sur les parcours de connexion et de changement de mot de passe.
6. Ajouter les workflows GitHub Actions (installation reproductible, tests, builds, scan de secrets et audit des dépendances) quand les suites de tests sont corrigées.
7. Protéger `main`, exiger les checks CI et interdire les déploiements directs non validés.
8. Effectuer une recette fonctionnelle navigateur et mobile avant promotion en production.

## Conclusion

La version 0.8.190 constitue un lot de préparation et de diagnostic, pas une version certifiée production. Le dépôt GitHub et la production doivent rester en attente jusqu'à résolution des 54 échecs de tests, compilation réussie, et réconciliation Supabase.

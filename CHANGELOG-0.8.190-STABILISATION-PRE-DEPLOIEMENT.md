# NOVACAB 360 — 0.8.190 — Stabilisation pré-déploiement

Date : 21 décembre 2026

## Périmètre

Préparation technique à partir de la livraison 0.8.189. Aucun changement de données métier et aucune migration n'ont été exécutés sur Supabase. Aucun déploiement GitHub ou hébergeur n'a été effectué.

## Corrections sûres intégrées

- Version racine portée à `0.8.190`.
- `package-lock.json` régénéré/synchronisé avec la version racine `0.8.190` et les workspaces actuellement déclarés.
- Retrait de l'ancien workspace `apps/novacab-entree-mission` du lockfile, car il n'est plus déclaré dans `package.json`.
- Ajout du rapport `docs/AUDIT-PRE-DEPLOIEMENT-0.8.190.md`.

## Résultats de tests

Les suites ont été exécutées individuellement avec Node.js 22.16.0 :

- CORE : 96/96 réussis.
- Portail : 57/57 réussis.
- Auto-Saisie : 44/44 réussis.
- Facturation : 51/51 réussis.
- Temps : 26/26 réussis.
- Suivi Avis : 9/9 réussis.
- Process : 645 réussis, 47 échecs, 1 ignoré.
- Compta : 525 réussis, 5 échecs.
- UI : 46 réussis, 2 échecs.

Les échecs Process/Compta/UI sont détaillés dans le rapport d'audit. Plusieurs tests référencent des fichiers déplacés ou des sélecteurs/libellés historiques ; ils ne sont pas neutralisés ni supprimés dans ce lot. Ils doivent être remis en cohérence avec les sources actuelles et les parcours métier avant de rendre la CI bloquante.

## Build

Les builds Vite n'ont pas pu être vérifiés : l'installation complète des dépendances npm a expiré dans l'environnement de travail et `vite` n'est pas disponible. Aucun résultat de build n'est donc revendiqué.

## Bloquants avant production

- Réconcilier l'état réel Supabase et l'historique des migrations, notamment les quatre migrations datées de février 2027 et la migration `20270210140000_novacab_cabinet_resources_manager_roles.sql` dont le changelog 0.8.189 dit « À appliquer » alors que l'en-tête SQL dit « APPLIQUÉE ».
- Effectuer une revue RLS/Storage et des fonctions `SECURITY DEFINER` sur le projet distant avec les rôles réels.
- Vérifier le réglage Supabase Auth « Leaked Password Protection » signalé désactivé lors de la revue 0.8.68 du 17 décembre 2026.
- Réparer et faire passer les suites Process, Compta et UI.
- Installer proprement les dépendances, exécuter tous les builds et les tests de bout en bout.
- Ajouter la CI GitHub après stabilisation des suites, puis protéger la branche principale.

## Sécurité des opérations

Ne pas exécuter de migration SQL de cette archive en production avant comparaison avec `supabase_migrations.schema_migrations`, les définitions distantes, les policies et les fonctions existantes. Ne pas révoquer en masse les fonctions `SECURITY DEFINER`.

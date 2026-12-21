# Rapport d'audit — NOVACAB 360 0.8.191
Date : 21 décembre 2026
Périmètre : archive source 0.8.190 fournie dans cette conversation, puis corrections locales 0.8.191.

## Résumé exécutif

La version 0.8.191 apporte des corrections de garde de routes, une harmonisation des couleurs des écrans Bilans et Documentaire sur les tokens NOVACAB, la mise à jour de la clé client Supabase par défaut, le retrait du bouton de nettoyage DAVIDSEN, la mise à jour des tests et la préparation d'une CI GitHub sans déploiement automatique.

**La version n'est pas encore certifiée pour la production.** Les suites Process et Compta conservent 11 échecs concentrés sur l'interface et le workflow de création/ouverture des prospects et clients. Le build Vite n'a pas pu être exécuté faute d'installation npm aboutie. L'audit Supabase distant a été effectué en lecture seule ; aucune migration, permission ou donnée distante n'a été modifiée.

## Corrections appliquées

1. `apps/Novacab-process-main/src/processRouteAccess.js` : les routes historiques `lcbft` et `maintien` sont maintenant bloquées comme `billing` et `collections`, y compris en accès direct par URL.
2. `packages/ui/tests/time-admin-form-presentation.test.js` : les contrôles CSS de NOVACAB Temps tolèrent les espacements de formatage et ne dépendent plus d'un ancien commentaire de version.
3. `package-lock.json` : suppression de l'entrée orpheline `apps/novacab-entree-mission`, qui n'appartient plus aux workspaces.
4. Version racine synchronisée sur `0.8.191`.
5. Les styles Bilans et Documentaire utilisent désormais les tokens de couleurs partagés NOVACAB.
6. La clé Supabase par défaut dans les points d'entrée actifs a été remplacée par la clé publishable actuellement enregistrée ; `VITE_SUPABASE_PUBLISHABLE_KEY` est prioritaire, avec compatibilité de l'ancien nom d'environnement.
7. Le bouton temporaire de suppression des factures test DAVIDSEN a été retiré du code local après vérification qu'aucune facture importée correspondante n'existe dans la base distante. La RPC historique n'a pas été révoquée : cette action reste à faire dans une migration après déploiement du code.
5. Ajout d'une CI GitHub Actions : `npm ci`, `npm audit --audit-level=high`, `npm run test:all`, puis `npm run build:all`.
6. Ajout de Dependabot hebdomadaire et de `SECURITY.md`.

## Résultats des tests

| Suite | Réussis | Échecs | Ignorés |
|---|---:|---:|---:|
| CORE | 97 | 0 | 0 |
| Process | 666 | 6 | 1 |
| Compta | 525 | 5 | 0 |
| Portail | 57 | 0 | 0 |
| UI partagée | 48 | 0 | 0 |
| Auto-Saisie | 44 | 0 | 0 |
| Suivi Avis | 9 | 0 | 0 |
| Temps | 26 | 0 | 0 |
| Facturation | 51 | 0 | 0 |
| **Total** | **1523** | **11** | **1** |

Les 6 échecs Process et 5 échecs Compta concernent tous le workflow d'interface de création/ouverture de prospects et clients (page `ClientCreationPage`, suppression de prospect, affectation d'un collaborateur et ouverture sans double validation). La logique de données partagée et les migrations existent, et un ancien composant de création est conservé hors du point d'entrée actif Compta, mais aucune page de création n'est actuellement montée dans les points d'entrée actifs Process/Compta. Il faut confirmer si cette absence est volontaire ou si le parcours doit être réintégré. Les 22 tests historiques LCB-FT/Maintien ont été archivés dans `apps/Novacab-process-main/legacy/tests/retired-modules/`; les migrations historiques ne sont pas supprimées et les tests actifs vérifient que les routes et interfaces retirées ne sont pas exposées.

Les tests ciblés ajoutés/corrigés pour les routes masquées et la présentation Temps/UI passent.

## Contrôles Supabase distants et statiques

- Le projet Supabase correspondant à l'URL intégrée au code est actif et en bonne santé ; aucun problème de sévérité critique n'a été retourné par le contrôle distant.
- La protection contre les mots de passe compromis est désactivée.
- 135 fonctions `SECURITY DEFINER` sont exécutables par `authenticated`, aucune par `anon`. Les fonctions sensibles échantillonnées appellent des contrôles de propriétaire, de rôle ou de périmètre ; une revue exhaustive des 135 définitions reste requise.
- 11 tables ont RLS activé sans politique, mais les privilèges directs SELECT/INSERT/UPDATE/DELETE sont absents pour `anon` et `authenticated` sur ces tables.
- Les fonctions `ago-watch-scan` et `stripe-webhook` ont `verify_jwt=false` ; la première vérifie un en-tête `x-ago-watch-key`, la seconde la signature Stripe. Les autres fonctions observées utilisent la vérification JWT.
- 228 fonctions PostgreSQL `SECURITY DEFINER` repérées dans les migrations locales inspectées fixent explicitement un `search_path`.
- Le code source contenait une ancienne clé client par défaut qui ne correspondait pas aux clés publiques actuellement enregistrées. Les points d'entrée actifs utilisent désormais la clé publishable active et acceptent `VITE_SUPABASE_PUBLISHABLE_KEY` en priorité. Une variable d'environnement `VITE_SUPABASE_ANON_KEY` déjà définie prendra encore priorité sur le fallback : elle doit être vérifiée dans l'hébergeur.
- Aucun fichier `.env`, fichier PEM/clé privée ou `id_rsa` n'a été trouvé. Les règles `.gitignore` excluent `.env` et `.env.*`, avec exception pour `.env.example`.
- Aucun enregistrement de facture importée correspondant au nettoyage temporaire DAVIDSEN n'a été trouvé. Le bouton local a été retiré ; la RPC distante reste à révoquer dans une migration après déploiement du code.
- Ce contrôle ne remplace pas un audit dynamique RLS/Storage avec deux cabinets de test et plusieurs profils.

## Dépendances et build

L'installation `npm ci` n'a pas abouti dans cet environnement. Le dossier `node_modules` est donc incomplet. `npm run build:all` échoue au premier build parce que l'exécutable `vite` n'est pas installé. La CI GitHub ajoutée effectuera une installation propre dans un runner disposant d'un accès au registre npm.

## Migrations Supabase

Le projet distant déclare 240 versions de migration appliquées. L'archive contient 180 préfixes de version distincts dans les trois principaux dossiers de migrations. Les noms date-only, les migrations futures et les dossiers de référence empêchent de conclure à une simple absence de fichiers ; la correspondance exacte doit être réconciliée avant tout `db push`.

Les dossiers de migrations principaux contiennent également des migrations datées après le 21 décembre 2026 :
- `supabase/migrations` : 4 ;
- `apps/Novacab-process-main/supabase/migrations` : 54 ;
- `apps/Novacab-compta-main/supabase/migrations` : 6.

Aucune migration n'a été appliquée.

## Bloqueurs avant intégration / production

1. Confirmer si la création/ouverture de prospects et clients doit être réintégrée dans Process/Compta ou si son absence est volontaire ; les 11 tests restants portent sur ce périmètre.
2. Installer les dépendances depuis un environnement propre et obtenir un build unifié réussi.
3. Réconcilier l'historique distant de 240 migrations avec les migrations locales avant toute application.
4. Activer la protection contre les mots de passe compromis dans Supabase Auth.
5. Ajouter une migration de révocation de la RPC temporaire DAVIDSEN après déploiement du retrait de son bouton.
6. Tester RLS et Storage avec au minimum deux cabinets isolés, un collaborateur, un responsable de cabinet et le Super Admin.
7. Vérifier les secrets et les paramètres des Edge Functions dans l'environnement distant.
8. Connecter le dépôt GitHub réel, protéger la branche principale et vérifier que la CI passe avant toute fusion.
9. Réaliser une sauvegarde et un test de restauration avant tout changement de schéma en production.

## Ce qui n'a pas été fait

- Aucun push GitHub.
- Aucun déploiement.
- Aucune migration SQL exécutée.
- Aucune modification de données Supabase.
- Aucun secret ou identifiant de connexion ajouté à l'archive.

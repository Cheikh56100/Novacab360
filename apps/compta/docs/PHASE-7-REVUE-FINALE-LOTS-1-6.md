# Novacab — Phase 7 : revue finale des lots 1 à 6

Date : 29 novembre 2026  
Périmètre : archives Process 0.6.302 et Compta 0.6.124, versions préparées Process 0.6.303 et Compta 0.6.125, six migrations candidates, Edge Functions et tests locaux.

## 1. Résultat de la comparaison des archives

Les versions préparées ont bien été comparées aux archives de départ, fichier par fichier :

- Process : 753 fichiers d'origine, 769 dans la version préparée, 16 nouveaux fichiers et 15 fichiers modifiés.
- Compta : 483 fichiers d'origine, 495 dans la version préparée, 12 nouveaux fichiers et 7 fichiers modifiés.
- Aucun fichier d'origine n'a été supprimé.

Les versions préparées contiennent notamment les écrans de transitions modifiés, les panneaux d'affectation en lecture seule, les fonctions front/API ajoutées, les migrations candidates, les Edge Functions et les tests complémentaires.

## 2. Corrections de revue intégrées dans les scripts candidats

La revue statique a trouvé plusieurs défauts qui auraient empêché ou fragilisé une mise en œuvre. Ils ont été corrigés dans les scripts et fonctions du pack de travail :

1. **Lot 1 — rôles** : le trigger ne laissait pas de voie de promotion via le tableau `roles` vers `admin`, `expert` ou `super_admin` pour un manager ; les rôles privilégiés existants sont également protégés. Le cas `actor_role IS NULL` est explicitement refusé.
2. **Lot 3 — nettoyage Storage** : la file de reprise refuse désormais les chemins qui ne commencent pas par le préfixe du portefeuille et du client supprimé, et rejette les séquences `..` et les antislashs.
3. **Lot 4 — confidentialité LCB-FT** : le rôle et l'appartenance au portefeuille sont désormais vérifiés sur la même ligne `team` que le portefeuille du dossier LCB-FT, plutôt que via deux helpers pouvant sélectionner des appartenances différentes.
4. **Lot 6 — Yousign** : suppression du paramètre par défaut placé avant un paramètre obligatoire dans `ldm_yousign_mark_signed`, situation invalide en PostgreSQL.
5. **Lot 6 — journal SharePoint** : la policy de lecture des scans vérifie maintenant le rôle dans la même appartenance portefeuille que la ligne consultée.
6. **Scanner SharePoint** : un nom de dossier client contenant `/` ou `\\` est traité comme ambigu ; un portefeuille retournant zéro client ne provoque plus le marquage de tous les documents connus comme absents.

Ces corrections sont des corrections de préparation. Elles n'ont pas été exécutées sur Supabase.

## 3. Tests réellement exécutés

| Vérification | Version d'origine | Version préparée |
|---|---:|---:|
| Process — tests passés | 684 | 692 |
| Process — échecs | 1 | 0 |
| Process — ignorés | 1 | 1 |
| Compta — tests passés | 265 | 269 |
| Compta — échecs | 1 | 0 |

Les suites complètes ont été exécutées avec `node --test` sur les deux versions préparées après les corrections de revue :

- Process : 693 tests, 692 réussis, 0 échec, 1 ignoré.
- Compta : 269 tests, 269 réussis, 0 échec, 0 ignoré.

Les quatre Edge Functions (Yousign create/sync, nettoyage Storage, scanner SharePoint) ont passé une vérification de parsing TypeScript avec `tsc --noEmit --noCheck`. Ce contrôle ne remplace pas une compilation Deno ni un test runtime.

## 4. Limites et éléments non validés

- `vite build` n'a pas pu être exécuté : `vite` n'est pas présent dans l'environnement (`sh: vite: not found`). Aucune installation de dépendances n'a été lancée.
- Aucun moteur PostgreSQL local ni `psql` n'est disponible ; les six scripts SQL n'ont donc pas été exécutés ni testés sur une base de recette.
- Aucun test d'intégration RLS, SECURITY DEFINER, transaction, trigger ou Storage n'a été exécuté.
- Le suivi distant `supabase_migrations.schema_migrations` était absent des vérifications antérieures. Il reste interdit de lancer `db push`, `migration repair` ou de rejouer les anciennes migrations sans rapprochement contrôlé.
- Les corps complets et actuels de toutes les fonctions distantes doivent encore être comparés avant application ; les exports fournis ne couvrent pas toutes les fonctions et triggers de production.
- L'écran budgétaire n'est pas encore basculé sur le nouveau modèle de prestations ; les modules API ajoutés ne sont pas encore reliés à cet écran. La reprise des montants historiques Bilan/AG ne peut pas être automatisée sans ventilation fiable.
- L'écran de gestion des délégations n'est pas intégré ; les endpoints/API de délégation sont préparés, mais l'administration opérationnelle de ces délégations reste à finaliser.
- Le scanner SharePoint est préparé, mais nécessite les secrets Microsoft Graph, le drive ID, le chemin racine et le mode de nommage exact des dossiers. L'interface et la planification périodique restent à intégrer.
- Le scanner SharePoint détecte la présence et les métadonnées d'un fichier ; il ne constitue pas une preuve de signature. La preuve doit provenir de Yousign/Devizen ou d'un contrôle documentaire validé.
- L'intégration Devizen reste ouverte : aucune API ni webhook exploitable n'était présent dans les sources examinées.
- Les appels réels à Yousign et Microsoft Graph n'ont pas été effectués.

## 5. Décision de livraison

Les versions Process 0.6.303 et Compta 0.6.125 peuvent être conservées comme **versions candidates de recette**, pas comme versions de production validées.

Les six scripts SQL restent des migrations candidates. Avant toute exécution, il faut :

1. exporter les définitions distantes exactes des fonctions et triggers concernés ;
2. rapprocher chaque signature et chaque colonne avec le schéma réellement déployé ;
3. corriger les divergences éventuelles dans un lot unique ;
4. tester les six scripts sur une copie/snapshot de la base avec les rôles anon, authenticated, service_role, admin, CDM, expert, collaborateur et délégataire ;
5. effectuer les tests de non-régression Process et Compta et le build Vite ;
6. seulement après validation explicite, produire le ZIP final d'application unique.

**Aucune modification de production, migration SQL ou Edge Function n'a été appliquée/déployée.**

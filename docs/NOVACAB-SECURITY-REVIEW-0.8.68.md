# Revue de sécurité Supabase — NOVACAB 360 0.8.68

Date de revue : 17 décembre 2026  
Projet : `ybewryneaksqhtlagvxk` (`eu-west-1`)

## Résumé exécutif

Revue en lecture seule de la configuration PostgreSQL/Supabase et relance de la suite automatisée locale. Aucune donnée métier, aucun abonnement, aucun paiement et aucun dossier client n'a été modifié pendant cette revue.

## Vérifications effectuées

- 239 fonctions `SECURITY DEFINER` dans `public` recensées.
- 239/239 disposent d'un `search_path` fixé.
- 0/239 sont exécutables par `anon`.
- 163/239 sont exécutables par `authenticated` : ce signal Supabase doit être traité fonction par fonction, car ces RPC constituent aussi des points d'entrée utilisés par les applications.
- Les 8 fonctions accessibles à `authenticated` qui ne présentaient pas de contrôle d'identité évident dans leur corps ont été examinées. Elles délèguent les contrôles à des fonctions de périmètre : `process_is_admin`, `pilotage_can_access_client_id`, `pilotage_my_portefeuille`, `pilotage_my_roles`, `lcbft_can_access_portefeuille` ou `social_can_access_client`. Les contrôles observés rattachent l'accès à `auth.uid()`, au portefeuille actif, aux rôles ou au dossier autorisé.
- 11 tables signalées « RLS enabled, no policy » ont été vérifiées : RLS est activé et aucun droit de table `anon`/`authenticated` n'est accordé. Les droits observés sont réservés à `postgres`, `service_role` et, pour certaines tables Process, `powerbi_readonly`. L'absence de policy bloque donc volontairement l'accès direct par les utilisateurs authentifiés.
- Deux avertissements de politiques SELECT permissives multiples subsistent (`novacab_cabinet_resources`, `portefeuilles`). Les politiques ont des périmètres différents (lecture cabinet / Super Admin) ; ne pas les fusionner sans tests de non-régression des rôles.
- Le contrôle Supabase « Leaked Password Protection » reste désactivé.

## Limites et actions non exécutées

1. Une tentative de durcissement des privilèges par défaut de fonctions créées par `supabase_admin` dans `public` a été refusée par PostgreSQL (`42501 permission denied to change default privileges`). Aucun changement n'a été appliqué. Il faudra le faire avec un rôle/accès d'administration autorisé ou via le Dashboard après vérification des conséquences.
2. La protection des mots de passe compromis est un paramètre Auth du Dashboard ; elle n'a pas été modifiée depuis SQL.
3. Le build Vite et la recette Edge/navigateurs réels restent à effectuer : les dépendances `node_modules` ne sont pas présentes dans cet environnement.
4. Les fonctions `SECURITY DEFINER` exposées à `authenticated` nécessitent une recette fonctionnelle par parcours et rôle. Une révocation globale serait dangereuse et n'a pas été effectuée.

## Tests automatisés

`npm run test:all` :

| Suite | Réussis | Ignorés | Échecs |
|---|---:|---:|---:|
| Core | 94 | 0 | 0 |
| Process | 756 | 1 | 0 |
| Compta | 532 | 0 | 0 |
| Portal | 38 | 0 | 0 |
| UI | 2 | 0 | 0 |
| Auto-Saisie | 44 | 0 | 0 |
| Suivi Avis | 7 | 0 | 0 |
| Suivi AGO | 1 | 0 | 0 |
| **Total** | **1 474** | **1** | **0** |

Commande terminée avec code de sortie `0`.

## Conclusion

Aucun défaut d'exposition anonyme n'a été observé parmi les fonctions `SECURITY DEFINER` de `public` examinées. Les avertissements restants ne doivent pas être masqués par des révocations générales : ils nécessitent des changements ciblés et une recette avec les vrais rôles. La revue statique et les tests automatisés sont satisfaisants, mais ne remplacent ni le build de production ni les tests réels dans Edge.

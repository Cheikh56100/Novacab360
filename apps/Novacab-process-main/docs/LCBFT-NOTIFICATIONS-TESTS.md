# Scénario hors ligne — ciblage des notifications LCB-FT

## Périmètre

Ce scénario vérifie la règle métier de ciblage avec trois profils du portefeuille A :

- `user-createur` : expert, crée et soumet le questionnaire ;
- `user-valideur` : collaborateur avec le rôle secondaire `associe` ;
- `user-collaborateur` : collaborateur sans rôle valideur.

Un quatrième profil `user-autre-cabinet` est placé dans le portefeuille B pour contrôler l'isolation.

## Résultats attendus à la soumission

| Profil | Rôle reconnu | Même portefeuille | Quatre yeux actifs | Reçoit `SUBMITTED` |
|---|---|---:|---:|---:|
| Créateur/soumissionnaire | expert | oui | oui | Non |
| Valideur | associe (rôle secondaire) | oui | oui | Oui |
| Collaborateur | collaborateur | oui | oui | Non |
| Membre externe | admin | non | oui | Non |

## Variantes testées

1. Paramètres absents : rôles par défaut `expert`, `associe`, `admin`, `super_admin` ; auto-validation désactivée.
2. `allow_self_approval = false` : le créateur/soumissionnaire est exclu.
3. `allow_self_approval = true` : le créateur qui possède un rôle valideur peut recevoir `SUBMITTED`.
4. Rôle valideur présent dans `team.roles` : il est pris en compte, même si `team.role` vaut `collaborateur`.
5. Aucun valideur éligible dans le portefeuille : aucune notification `SUBMITTED` n'est créée.
6. Plusieurs lignes `team` pour un même utilisateur : la simulation déduplique le destinataire.

## Résultats des tests locaux

La suite Node exécute les tests métier simulés et quelques assertions statiques sur le SQL. Ils vérifient l'intention fonctionnelle, mais **n'exécutent pas la fonction PL/pgSQL, les triggers ni les policies RLS**.

Pour lever cette limite, il faudra une base PostgreSQL/Supabase de test isolée, avec une copie de schéma anonymisée. Aucun test de ce document ne doit être réalisé sur le projet Supabase partagé en production.

## Contrôles restant à faire dans une base isolée

- Vérifier les colonnes et types réels de `public.team` (`auth_user_id`, `portefeuille_id`, `role`, `roles`).
- Vérifier que les rôles en base ont la même casse et les mêmes libellés que `ldm_settings.approver_roles`.
- Vérifier l'absence de doublons `auth_user_id` dans `team` ou dédupliquer côté trigger SQL.
- Tester réellement `SUBMITTED`, `REJECTED`, `VALIDATED`, `REVISION_STARTED` et le marquage `read_at` avec trois sessions authentifiées.
- Confirmer que la fonction trigger `SECURITY DEFINER` appartient à un rôle autorisé à insérer malgré RLS et que son `search_path` est sûr.

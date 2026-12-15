# Déploiement — Novacab Process 0.6.241

## 1. Migration SQL obligatoire

Ouvrir Supabase > SQL Editor, examiner puis exécuter manuellement :

`supabase/migrations/20270118_process_platform_update_user_roles.sql`

Cette migration remplace le corps du trigger `enforce_team_role_permissions()` en conservant les contrôles existants et en ajoutant une exception étroite pour la RPC propriétaire. Elle crée la RPC `process_platform_update_user_roles(text, text, text[])`.

Ne pas exécuter cette migration avant d'avoir vérifié que la migration d'activation 0.6.240 a bien été appliquée. Le nouveau corps du trigger reprend cette exception d'activation.

## 2. Frontend

Déployer le frontend à partir de cette archive. Aucun changement d'Edge Function n'est requis.

## 3. Tests conseillés

1. En tant que propriétaire de plateforme, ouvrir Plateforme > Utilisateurs.
2. Modifier les rôles d'un utilisateur d'essai avec un seul rôle.
3. Modifier les rôles avec deux puis trois rôles cumulés.
4. Vérifier que la liste affiche les rôles enregistrés et que le rôle principal est le premier sélectionné.
5. Vérifier l'événement `platform.users.roles.update` dans Audit.
6. Vérifier qu'une tentative d'attribution de `super_admin` est refusée par la RPC.
7. Vérifier qu'un utilisateur non propriétaire ne peut pas appeler la RPC.
8. Vérifier que les autres champs du membre et les autres fonctions d'administration n'ont pas changé.

## 4. Sécurité et périmètre

- La RPC appelle `process_platform_assert_owner()`.
- Exécution révoquée à `public` et `anon`, accordée à `authenticated`.
- La RPC refuse les rôles hors liste, les doublons, zéro rôle, plus de trois rôles et `super_admin`.
- Les comptes ayant déjà le rôle `super_admin` sont protégés.
- Les policies RLS ne sont pas modifiées.
- Ne pas modifier ni déployer Novacab Compta.

## 5. Validation technique

Les tests automatisés passent : 586 réussis, 0 échec, 1 ignoré. Le build Vite n'a pas pu être exécuté car le binaire `vite` n'est pas présent dans l'environnement (`vite: not found`).

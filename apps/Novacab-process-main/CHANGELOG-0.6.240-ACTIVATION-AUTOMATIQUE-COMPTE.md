# Novacab Process 0.6.240 — Activation automatique du compte invité

## Évolution
Après avoir défini son mot de passe depuis le lien d'invitation, le nouvel utilisateur déclenche `process_activate_invited_team_member()`. Sa fiche `public.team` passe alors de `en_attente` à `actif`, et l'invitation passe de `sent` à `accepted`.

## Sécurité
- L'exception ajoutée à `enforce_team_role_permissions()` ne permet que l'activation de sa propre fiche.
- Le changement doit être strictement limité à `statut: en_attente -> actif` ; tous les autres champs sont inchangés.
- Un mot de passe réellement enregistré est exigé via `auth.users.encrypted_password`.
- Une invitation correspondante au statut `sent` est exigée.
- Les règles RLS ne sont pas modifiées.
- Les règles ordinaires de gestion de l'équipe sont conservées.

## Déploiement
Exécuter manuellement et après revue la migration `supabase/migrations/20270117_process_activate_invited_team_member.sql` dans le SQL Editor Supabase. La migration n'a pas été exécutée par l'assistant.

Le frontend 0.6.240 appelle déjà la RPC après `auth.updateUser({ password, data: ... })`. Aucun redéploiement de l'Edge Function d'invitation n'est requis pour cette correction.

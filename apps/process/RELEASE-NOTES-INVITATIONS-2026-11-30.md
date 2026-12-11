# Novacab Process — Consolidation du parcours d'invitation

## Sources intégrées

- `supabase/migrations/20270204_process_platform_list_users_read_only.sql` : la consultation des utilisateurs ne modifie plus le statut des invitations.
- `supabase/migrations/20270205_process_platform_invitation_atomic_create.sql` : sécurisation de l'INSERT plateforme et création transactionnelle de la fiche `team`, du suivi `process_platform_user_invitations` et de l'audit.
- `supabase/functions/process-platform-invite-user/index.ts` : l'Edge Function délègue désormais la création transactionnelle à la RPC et n'insère plus une seconde ligne de suivi.

## État de déploiement déclaré

L'utilisateur a confirmé le 30 novembre 2026 que les migrations SQL 0.1 et 0.2 ont été exécutées et que l'Edge Function corrigée a été déployée. Trois comptes vérifiés dans la base avaient `invitation_status=accepted`, `team_status=actif`, `email_confirmed=true` et `password_set=true`.

Cette note reprend la confirmation utilisateur ; elle ne constitue pas une vérification indépendante du projet Supabase distant.

## Préproduction / production

Avant tout déploiement du ZIP, comparer ces fichiers au contenu réellement déployé dans Supabase et vérifier l'historique `supabase_migrations.schema_migrations`. Ne pas rejouer les migrations 20270204/20270205 si elles sont déjà appliquées. Ne pas lancer un `db push` global sans rapprochement exhaustif des migrations locales et distantes.

## Limites de recette

Les trois invitations déjà contrôlées démontrent le bon état de ces comptes, mais les scénarios d'autorisation administrateur / portefeuille croisé / propriétaire de plateforme doivent encore être testés avec des comptes dédiés. La fenêtre entre l'envoi du courriel Auth et l'appel RPC demeure documentée dans le README du correctif 0.2.

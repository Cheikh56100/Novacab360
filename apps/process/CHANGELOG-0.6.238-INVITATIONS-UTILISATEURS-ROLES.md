# Novacab Process 0.6.238 — Invitations utilisateurs et rôles cumulables

## Inclus
- Invitation d'un utilisateur depuis l'espace propriétaire de la plateforme.
- Sélection du cabinet de rattachement et d'un ou plusieurs rôles métier.
- Envoi via Supabase Auth `inviteUserByEmail` : l'utilisateur définit lui-même son mot de passe depuis le lien reçu.
- Création de la ligne `team` côté Edge Function uniquement.
- Conservation de la clé `service_role` exclusivement dans les secrets serveur de la fonction Edge.
- Contrôle du propriétaire via `process_platform_open` dans le contexte de l'appelant.
- Traçabilité dans `process_platform_audit_log` et suivi dans `process_platform_user_invitations`.
- Rôle principal stocké dans `team.role`, rôles complémentaires dans `team.roles`.
- Le rôle `super_admin` est volontairement exclu de l'attribution depuis l'administration des cabinets.
- Détection d'un membre déjà présent avec la même adresse e-mail.
- Compensation par suppression du compte Auth provisoire si l'insertion métier ou le suivi échoue.

## Hors périmètre de cette version
- Suspension/réactivation des cabinets ou utilisateurs.
- Renvoi/révocation d'une invitation.
- Modification ultérieure des rôles ou transfert d'un utilisateur vers un autre cabinet.
- Modification des politiques RLS métier existantes.

## Pré-requis de déploiement
- Appliquer manuellement `supabase/migrations/20270116_process_platform_user_invitations.sql` après revue.
- Déployer l'Edge Function `process-platform-invite-user`.
- Vérifier les secrets `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` dans l'environnement Edge Function.
- Vérifier dans Supabase Auth l'URL du site, les URL de redirection autorisées et le modèle e-mail d'invitation.
- Configurer un fournisseur SMTP fiable dans Supabase Auth avant les invitations réelles.

## Sécurité et limites
La clé `service_role` n'est jamais intégrée au bundle navigateur. L'Edge Function authentifie l'appelant puis vérifie son statut de propriétaire avant toute opération privilégiée. L'invitation Auth et l'écriture Postgres ne pouvant pas former une transaction distribuée unique, la fonction applique une compensation en supprimant le compte provisoire si l'écriture métier ou le suivi échoue. L'e-mail peut néanmoins avoir été déclenché avant cette compensation ; dans ce cas le lien reçu devient invalide avec la suppression du compte.

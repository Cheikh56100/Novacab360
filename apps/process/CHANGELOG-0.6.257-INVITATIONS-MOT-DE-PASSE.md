# Novacab Process 0.6.257 — Sécurisation de l’activation des invitations

- Conservation du parcours d’invitation avec création obligatoire d’un mot de passe personnel avant l’accès à l’espace.
- Correction du parcours de récupération : un changement de mot de passe ordinaire ne déclenche plus la RPC réservée à l’activation d’une invitation plateforme.
- L’activation métier reste réalisée côté serveur uniquement pour une invitation plateforme identifiée par `invited_by_platform`.
- Aucun changement de schéma ni de droits RLS.

## Déploiement
Déployer le nouveau build. La migration `20270117_process_activate_invited_team_member.sql` doit déjà avoir été appliquée sur Supabase Process. Vérifier l’URL du site, les URL de redirection autorisées et le modèle d’e-mail Supabase.

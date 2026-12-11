# Lire avant déploiement — Novacab Process 0.6.238

1. Mettre à jour le front avec cette archive.
2. Relire puis exécuter manuellement la migration `20270116_process_platform_user_invitations.sql` dans le projet Supabase de Novacab Process.
3. Déployer `supabase/functions/process-platform-invite-user/index.ts` sous le nom `process-platform-invite-user`.
4. Vérifier les trois secrets Supabase côté Edge Function. Ne jamais ajouter `SUPABASE_SERVICE_ROLE_KEY` à `.env` du front ou à une variable `VITE_*`.
5. Vérifier le Site URL, les Redirect URLs et la configuration SMTP des e-mails d'invitation dans Supabase Auth.
6. Tester avec une adresse e-mail de test et un cabinet de test avant toute invitation réelle.

La migration n'a pas été exécutée et l'Edge Function n'a pas été déployée par cette livraison.

## Vérifications après installation
- Le propriétaire voit le bouton « Inviter un utilisateur » dans l'onglet Utilisateurs.
- La liste des cabinets doit être chargée pour alimenter le choix du cabinet.
- Un seul rôle ou plusieurs rôles peuvent être sélectionnés.
- L'utilisateur reçoit un e-mail d'invitation et définit son mot de passe via Supabase Auth.
- La ligne équipe est rattachée au portefeuille sélectionné.
- Les rôles sont restitués dans la liste Plateforme.
- Un appel direct à l'Edge Function par un non-propriétaire doit être refusé.

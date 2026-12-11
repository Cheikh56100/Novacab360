# À lire avant déploiement — Novacab Process 0.6.240

1. Vérifier que la migration `20270117_process_activate_invited_team_member.sql` correspond bien au schéma Supabase du projet.
2. L'exécuter manuellement dans Supabase SQL Editor. Elle remplace `enforce_team_role_permissions()` en conservant les contrôles existants et ajoute l'exception d'activation strictement limitée.
3. Déployer le frontend Novacab Process 0.6.240.
4. Ne pas redéployer `process-platform-invite-user` pour ce seul correctif.
5. Tester avec une invitation de test : lien reçu, création du mot de passe, statut `team.statut` devenu `actif`, invitation `accepted`, déconnexion puis reconnexion avec e-mail et mot de passe.

## Important
- Ne pas exécuter la migration plusieurs fois en parallèle avec d'autres modifications du trigger.
- La migration n'a pas été exécutée par l'assistant.
- Aucune policy RLS ni table métier partagée n'est modifiée.
- Novacab Compta n'est pas modifié.

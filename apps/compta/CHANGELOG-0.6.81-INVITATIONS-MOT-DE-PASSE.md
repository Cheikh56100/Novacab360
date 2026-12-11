# Novacab Compta 0.6.81 — Activation obligatoire des invitations

- Détection des sessions issues d’une invitation plateforme via `user_metadata.invited_by_platform`.
- Blocage du chargement du portefeuille et de l’espace de production tant que le mot de passe personnel n’est pas défini et confirmé.
- Ajout du formulaire de création du mot de passe (8 caractères minimum, confirmation obligatoire).
- Enregistrement via Supabase Auth `updateUser`.
- Activation de la fiche équipe via la RPC serveur `process_activate_invited_team_member` uniquement pour les invitations plateforme.
- Correction du parcours `PASSWORD_RECOVERY` : une réinitialisation ordinaire ne tente pas d’activer une invitation.
- Aucun secret privilégié dans le navigateur ; aucune migration supplémentaire.

## Déploiement
Déployer le nouveau build Compta. Le parcours d’invitation suppose que la migration `20270117_process_activate_invited_team_member.sql` est déjà appliquée dans le projet Supabase partagé avec Process. Autoriser les URL de retour des deux applications dans Supabase Auth.

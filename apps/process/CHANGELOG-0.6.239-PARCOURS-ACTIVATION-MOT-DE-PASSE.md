# Novacab Process 0.6.239 — Activation des invitations et création du mot de passe

## Objectif
Empêcher un utilisateur invité d'entrer directement dans Novacab Process sans avoir défini son mot de passe.

## Changements
- Détection du marqueur `user_metadata.invited_by_platform` posé par l'Edge Function d'invitation.
- Affichage obligatoire d'un écran de création et de confirmation du mot de passe lorsqu'un compte invité ouvre sa session.
- Enregistrement du mot de passe avec `supabase.auth.updateUser`.
- Marquage de l'activation avec `invited_by_platform: false` et `password_setup_completed: true`.
- Blocage du chargement de l'espace de travail tant que le mot de passe n'a pas été défini.
- Prise en charge du flux `PASSWORD_RECOVERY` pour le parcours de récupération du mot de passe.
- Aucune modification des règles RLS, des tables métier, de Novacab Compta ou des deux Edge Functions historiques.

## Déploiement
1. Déployer le nouveau build de Novacab Process (version 0.6.239).
2. Ne pas redéployer l'Edge Function si elle est déjà en place et si elle ajoute bien `invited_by_platform: true` dans `user_metadata` lors de l'invitation.
3. Tester avec un compte invité de test : ouvrir le lien reçu, définir deux fois le même mot de passe (8 caractères minimum), enregistrer, puis se déconnecter et se reconnecter avec l'e-mail et ce mot de passe.

## Remarque sur les invitations déjà envoyées
Le marqueur `invited_by_platform: true` est déjà ajouté par l'Edge Function 0.6.238. Les comptes invités qui n'ont pas encore terminé l'activation doivent donc être redirigés vers le formulaire de création du mot de passe dès qu'ils ouvrent Novacab Process avec une session valide.

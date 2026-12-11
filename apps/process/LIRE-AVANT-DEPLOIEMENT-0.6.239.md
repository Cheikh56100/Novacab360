# Déploiement — Novacab Process 0.6.239

- Cette version concerne uniquement Novacab Process.
- Aucun SQL à exécuter.
- Aucune migration Supabase supplémentaire.
- Aucun changement dans Novacab Compta.
- Le parcours de création du mot de passe s'appuie sur `invited_by_platform: true` déjà posé dans les métadonnées Auth par `process-platform-invite-user`.

Après déploiement, un utilisateur invité doit voir « Créer votre mot de passe », renseigner un mot de passe d'au moins 8 caractères, le confirmer puis cliquer sur « Enregistrer mon mot de passe ». Il pourra ensuite se déconnecter et se reconnecter normalement.

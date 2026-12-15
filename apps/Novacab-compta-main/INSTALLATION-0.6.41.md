# Installation Novacab Compta 0.6.41

1. Sauvegarder la version actuellement déployée.
2. Déployer le contenu de cette archive comme nouvelle version de l'application.
3. Conserver les variables Supabase existantes (`.env.local` ou variables d'environnement de l'hébergeur).
4. Aucune migration SQL n'est requise pour les nouveaux suivis Social et Formalités juridiques : ils sont enregistrés dans les colonnes JSONB `clients.data` déjà présentes.
5. Les demandes d'inscription créent un compte avec le marqueur `user_metadata.access_status = pending`. L'activation doit être réalisée par un administrateur dans la gestion des utilisateurs Supabase avant la première connexion.

La suite utilise le même logo `/novacab-mark.png` que le dépôt existant.

Vérifications locales : `node --test` — 148 tests réussis. Le build Vite n'a pas pu être exécuté dans l'environnement de préparation car les dépendances installées sont incomplètes.

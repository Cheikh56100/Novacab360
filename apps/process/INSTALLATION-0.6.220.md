# Installation Novacab Process 0.6.220

1. Sauvegarder la version actuellement déployée.
2. Déployer le contenu de cette archive comme nouvelle version de Novacab Process.
3. Conserver les variables Supabase et les réglages de déploiement existants.
4. Aucune migration SQL n'est ajoutée pour cette version.
5. Les demandes d'inscription utilisent `user_metadata.access_status = pending`. Un administrateur doit activer le compte dans la gestion des utilisateurs Supabase avant toute connexion.

Vérifications locales : `node --test tests/*.test.js` — 495 réussis, 1 ignoré. Compilation Vite non exécutée dans l'environnement de préparation car les dépendances installées sont incomplètes.

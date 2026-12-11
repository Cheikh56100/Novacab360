# Novacab Process 0.6.41 — Catalogue de procédures

Cette version ajoute l'éditeur du catalogue de modèles de procédures.

- Création / modification des modèles et activation / désactivation.
- Ajout, édition, réordonnancement par position et retrait des étapes.
- Étapes obligatoires ou facultatives, pondération et délai cible.
- Migration RLS dédiée pour autoriser le retrait d'une étape de modèle dans son portefeuille.
- Les procédures existantes et leurs étapes copiées sont conservées.

Validation locale : 179 tests réussis. Build Vite non vérifié : le dossier `node_modules` de l'environnement ne contient pas les exécutables Vite/Esbuild. Aucun changement n'a été appliqué à Supabase.

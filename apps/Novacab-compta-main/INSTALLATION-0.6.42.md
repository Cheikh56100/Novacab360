# Installation — Novacab Compta 0.6.42

1. Sauvegarder la version actuellement déployée.
2. Décompresser l'archive et déployer le contenu du projet.
3. Conserver les variables Supabase habituelles dans l'environnement de production.
4. Aucune migration SQL n'est requise pour les nouveaux suivis Social et Formalités juridiques : ils utilisent les champs JSONB `clients.data` et les tables de missions déjà présentes.
5. Après inscription, l'utilisateur doit être approuvé et rattaché par un administrateur au référentiel `team` (`auth_user_id`) avant d'utiliser le logiciel.
6. Vérifier les droits RLS existants sur `clients`, `pilotage_client_profiles`, `tax_declarations` et le référentiel de missions.

La compilation Vite n'a pas été exécutée dans l'environnement de préparation, faute de dépendances npm installées. Exécuter `npm ci` puis `npm run build` dans l'environnement de déploiement avant mise en production.

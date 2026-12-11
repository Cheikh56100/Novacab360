# Release 0.6.40 — Interface procédures clients

- Ajout de l'espace Procédures clients dans la navigation et le tableau de bord.
- Liste, recherche, filtre par statut et indicateurs opérationnels.
- Création de procédures liées au référentiel clients Novacab.
- Copie des étapes depuis les modèles actifs et suivi du statut des étapes.
- Calcul de progression pondérée selon les étapes obligatoires.
- Historisation des créations et changements de statut.
- Les espaces Facturation et Encaissements ne sont plus affichés dans la navigation ni dans les raccourcis du tableau de bord ; code et données conservés.
- Ajout d'une migration séparée de modèles de démarrage par portefeuille.

Tests : `node --test` — 176 réussis, 0 échec.
Build Vite : non vérifié, dépendances Vite indisponibles dans l'environnement de travail.
Déploiement Supabase : non effectué. Appliquer les migrations uniquement après contrôle du journal et sauvegarde.

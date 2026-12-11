# Novacab Process 0.6.259 — Complétude du répertoire

- Ajout de la colonne « Fiche complétée » au répertoire des dossiers.
- Calcul fondé sur la fonction `completeness()` de la fiche client.
- Chargement des données du profil partagé (juridique, activité, dirigeants et contacts) sans modifier les données sources.
- Seuils visuels : vert ≥ 80 %, orange de 40 à 79 %, rouge < 40 %.

Tests : 603 réussis, 0 échec, 1 ignoré. Analyse syntaxique des fichiers modifiés : OK. Compilation Vite non vérifiée (dépendances indisponibles dans l'environnement).

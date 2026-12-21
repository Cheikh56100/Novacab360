# NOVACAB 0.8.84 — Formulaires collaborateurs et lettres de mission

## Périmètre

Poursuite isolée de la refonte ergonomique des formulaires, sur la base de l'archive de travail livrée en 0.8.83 (dont le dossier racine de l'archive source porte encore le nom 0.8.82). Ce lot couvre les affectations d'équipe sur les dossiers, les lettres de mission et l'invitation / gestion des rôles des utilisateurs.

## Modifications

- **Process et Compta — Lettres de mission** : cartes mieux hiérarchisées, étapes de signature plus faciles à lire, zones de date et de note agrandies, formulaire d'ajout plus clair, historique mieux structuré et adaptation mobile renforcée.
- **Process et Compta — Équipe affectée au dossier** : cartes d'affectation en grille sur ordinateur, présentation plus claire des rôles et des personnes, historique mieux délimité, affichage en colonne sur mobile. Le panneau reste en lecture seule et les transitions obligatoires restent le seul parcours de modification.
- **Process — Administration plateforme** : formulaire d'invitation et de modification des rôles plus spacieux, champs d'au moins 44 px, sélection des rôles plus lisible, modal défilante et actions accessibles sur mobile.
- **Thèmes clair et sombre** : adaptation aux variables de thème déjà utilisées par les applications.

## Préservation fonctionnelle

Modifications CSS uniquement dans ce lot. Aucun composant React, calcul, validation, workflow, permission, requête Supabase, schéma SQL ou donnée n'a été modifié. Aucune migration Supabase n'est incluse.

## Tests exécutés

- `npm --prefix apps/Novacab-process-main test` : 756 réussis, 1 ignoré, 0 échec (757 tests).
- `npm --prefix apps/Novacab-compta-main test` : 532 réussis, 0 ignoré, 0 échec.
- Total : 1 288 réussis, 1 ignoré, 0 échec.
- Contrôle syntaxique CSS par équilibrage des accolades : à effectuer dans la vérification de livraison.

## Limites

Les builds Vite et les essais visuels en navigateur ne sont pas exécutés : les dépendances frontend ne sont pas installées dans l'environnement de travail. Cette livraison est une amélioration ergonomique CSS vérifiée par les suites de tests, pas une recette visuelle complète.

## Statut

Branche de travail isolée 0.8.84. Ne pas fusionner dans la version principale sans validation explicite de l'utilisateur.

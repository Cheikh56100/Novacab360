# Version 0.8.55 — Gestion documentaire du cabinet

## Nouveautés
- Activation de l’espace « Ressources du cabinet » dans la famille Gestion documentaire du portail NOVACAB 360.
- Bibliothèque classée par thèmes : guide utilisateur, banque et organisation du cabinet, avec recherche.
- Ajout des quatre ressources fournies dans le référentiel du cabinet AXE Experts.
- Ajout d’un espace « Réunions du cabinet » pour enregistrer la date, les participants, le résumé des échanges, les décisions et les actions à suivre.
- Historique des comptes rendus, modification par leur auteur ou le management et archivage.
- Stockage privé Supabase pour les PDF, liens de consultation temporaires et dépôt/remplacement réservé au management.
- Isolation par portefeuille et contrôle des accès via l’habilitation logicielle `paperasse` et les politiques RLS.

## Ressources préparées
Les quatre PDF sources sont conservés dans `docs/ressources-cabinet/`. Les fiches documentaires et le stockage privé sont créés dans Supabase. Un responsable doit déposer chaque PDF une seule fois depuis la bibliothèque pour le rendre consultable à toute l’équipe.

## Vérifications
- Tests du portail : 19/19.
- Suite `npm run test:all` : exécutée avec succès (voir le rapport de livraison).
- Contrôle syntaxique JSX/JS : réussi.
- Build Vite non exécuté : les dépendances npm du dépôt ne sont pas installées dans cet environnement.
- Migrations Supabase appliquées et vérifiées sur le projet central.

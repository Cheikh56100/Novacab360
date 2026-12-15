# Novacab Compta 0.6.80 — Statuts des dossiers dans la révision comptable

## Modifications
- Ajout en haut de la page Révision comptable des quatre cadres de statut repris du portefeuille Clients Novacab : Dossiers actifs, Dossiers inactifs, Dossiers en transfert et Dossiers archivés.
- Les cadres affichent le nombre de clients correspondant, indiquent la liste actuellement affichée et sont entièrement cliquables.
- La sélection d'un cadre filtre le tableau d'état d'avancement sur la catégorie choisie et réinitialise la sélection d'un client.
- Les filtres de recherche, collaborateur et état s'appliquent ensuite au périmètre sélectionné.
- Les mêmes règles de classification que dans `PortfolioPage` sont utilisées : archivés via `isArchived`, transfert via `statut_dossier`, inactifs via `statut_dossier`, actifs pour les autres dossiers non archivés.
- Les cadres réutilisent les classes visuelles `portfolio-status-grid`, `portfolio-status-card` et `portfolio-status-icon` de Clients Novacab afin de conserver les mêmes couleurs, proportions et comportements responsives.

## Périmètre et données
- Modification limitée au module Révision comptable et à sa feuille de style.
- Aucune modification de schéma, migration Supabase ou suppression de données.
- Les sélecteurs Client des onglets Validation et Journal conservent l'ensemble des clients accessibles.

## Déploiement
Déployer le front Novacab Compta 0.6.80. Aucune migration SQL n'est nécessaire.

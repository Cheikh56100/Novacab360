# Novacab Process 0.6.249 — Planning & Échéances

## Ajouts
- Ajout de l'entrée « Planning & Échéances » dans le menu latéral de Novacab Process.
- Raccordement de l'icône calendrier du bandeau supérieur à la page Planning & Échéances (route `calendar`), au lieu d'une route sans écran associé.
- Reprise de l'interface et des fonctionnalités de Planning & Échéances de Novacab Compta : liste et calendrier mensuel, indicateurs de tâches actives/en retard/à échéance sous 7 jours/terminées, recherche, filtres par statut et collaborateur, création et modification de tâches, priorités, catégories, récurrence enregistrée, archivage et historique.
- Chargement des collaborateurs actifs du portefeuille pour l'affectation des tâches.
- Utilisation des tables partagées `novacab_mission_tasks` et `novacab_mission_events` : les tâches restent communes entre Process et Compta.
- Les événements de planning créés depuis Process sont identifiés par `source: process`.

## Données et migrations
- Aucune nouvelle table ni migration Supabase : le module utilise le schéma partagé déjà en place pour les tâches autonomes et leurs événements.
- Les données et historiques existants sont conservés.

## Vérifications
- 598 tests réussis, 0 échec, 1 test ignoré.
- Vérification de l'intégration menu/route, de la lecture du portefeuille et de la conversion des statuts/priorités.
- Build Vite non exécuté : le binaire `vite` n'est pas présent dans l'environnement de vérification.

# NOVACAB 360 0.8.48 — Répartition des dossiers repliable

## Modification
- NOVACAB COMPTA : le panneau « Répartition de mes dossiers » est désormais replié par défaut.
- NOVACAB PROCESS : ajout du même panneau dans « Clients Novacab », replié par défaut.
- Le bouton « Afficher » permet d'ouvrir le détail à la demande ; « Masquer » le replie.
- Dans Process, le bouton « Voir les dossiers » filtre le répertoire sur le responsable sélectionné.

## Périmètre
Modification de l'interface uniquement. Aucun changement de schéma, migration ou donnée Supabase.
Les numéros de version du monorepo et des applications sont conservés.

## Vérifications effectuées
- 8 tests de répartition réussis (4 COMPTA + 4 PROCESS).
- Transpilation de syntaxe JSX/JS des deux fichiers `main.jsx` réussie.
- La compilation Vite complète n'a pas été exécutée dans cet environnement : l'installation des dépendances a expiré.

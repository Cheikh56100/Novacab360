# Novacab Process 0.6.66 — accès direct aux prospects

## Correction
- Ajout d’une entrée « Prospects & offres » directement dans la navigation latérale.
- Cette entrée ouvre directement l’onglet de prospection commerciale, sans devoir passer par les Lettres de mission.
- Conservation d’une entrée distincte « Lettres de mission ».
- Les autres passerelles métiers restent accessibles dans la navigation.

## Pourquoi
La version 0.6.65 contenait bien `ProspectsPage` et le parcours d’ouverture, mais la page n’était pas accessible depuis la navigation : `LettersPage` n’était pas raccordée à un accès direct « Prospects & offres ».

## Base de données
Aucune migration SQL supplémentaire. La migration corrective du 23/12/2026 déjà appliquée reste suffisante.

## Vérifications
Tests automatisés : 249 attendus. Build Vite non exécuté (installation des dépendances indisponible dans l’environnement de préparation).

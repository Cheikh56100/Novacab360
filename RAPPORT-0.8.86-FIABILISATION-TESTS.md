# NOVACAB 0.8.86 — Fiabilisation des tests et contrôle global

## Objet

Correctif de qualité appliqué à la branche de travail issue de NOVACAB 0.8.85. Aucun écran métier, calcul, workflow, droit d'accès, schéma Supabase ou style de production n'a été modifié dans ce lot.

## Anomalies corrigées

Deux tests du portail vérifiaient une ancienne couche graphique « Snow » qui n'est plus celle chargée par les applications. Les entrées actuelles chargent `novacab-original-brand.css` et `novacab-form-system.css`.

- Le test du portail vérifie désormais les imports réels et les variables de l'identité officielle bleu marine / cyan ainsi que le socle de formulaires.
- Le test de cohérence des applications vérifie les deux feuilles communes réellement importées par les six applications autonomes.
- Aucun import de thème obsolète n'a été ajouté pour faire passer les tests.

## Résultats des tests

Commande : `npm run test:all`

| Suite | Tests | Réussis | Ignorés | Échecs |
|---|---:|---:|---:|---:|
| Socle commun | 94 | 94 | 0 | 0 |
| Process | 757 | 756 | 1 | 0 |
| Compta | 532 | 532 | 0 | 0 |
| Portail | 44 | 44 | 0 | 0 |
| UI | 25 | 25 | 0 | 0 |
| Auto-saisie | 44 | 44 | 0 | 0 |
| Suivi Avis | 7 | 7 | 0 | 0 |
| Suivi AGO | 1 | 1 | 0 | 0 |
| Temps | 11 | 11 | 0 | 0 |
| Facturation | 50 | 50 | 0 | 0 |
| **Total** | **1 565** | **1 564** | **1** | **0** |

## Builds

La commande `npm run build:all` a été tentée mais s'arrête parce que `vite` n'est pas installé (`sh: vite: not found`). Une tentative d'installation des dépendances a dépassé le délai disponible ; Vite reste absent. Les builds Vite ne sont donc pas déclarés validés.

## Périmètre et sécurité

- Version principale non modifiée ; travail maintenu dans une archive de branche isolée.
- Aucun accès à Supabase ni aucune migration appliquée.
- Aucun changement des données de production.
- Les tests complets sont exécutés localement avec Node.js et réussissent, à l'exception d'un test déjà marqué comme ignoré.

## Suite recommandée

Rétablir l'accès au registre de dépendances pour installer les paquets, exécuter tous les builds Vite, puis réaliser une recette visuelle sur ordinateur et mobile avant toute intégration.

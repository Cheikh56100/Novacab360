# Correctif 0.6.97 — Ouverture Administration & Direction

## Problème corrigé

L’ouverture du cockpit Administration & Direction provoquait une erreur React pour les profils de direction : les composants visuels `Kpi` et `Domain` étaient utilisés dans le rendu mais n’étaient pas définis.

## Correction

- Ajout du composant `Kpi` pour les indicateurs du cockpit.
- Ajout du composant `Domain` pour les raccourcis des domaines administratifs.
- Ajout d’un test de non-régression vérifiant que ces deux composants sont définis.

Aucune migration Supabase n’est nécessaire pour ce correctif.

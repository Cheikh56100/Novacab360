# NOVACAB 360 — 0.8.171

## Correctifs SEPA
- Réinitialisation des champs de coordonnées bancaires lors du changement de prospect.
- Rechargement du mandat lorsque le statut ou l'instantané du devis du prospect évolue, afin de prendre en compte l'acceptation et les conditions de paiement.
- Affichage robuste des mandats dont l'IBAN n'a pas encore été renseigné : l'écran indique désormais « IBAN à compléter » au lieu de tenter de lire une valeur nulle.

## Vérification
- `npm run test:entree-mission` : 24 tests réussis.
- `npm run build:entree-mission` non exécuté avec succès : dépendance Vite absente de l'environnement (`vite: not found`).

Aucune donnée de production n'a été modifiée par ce correctif UI.

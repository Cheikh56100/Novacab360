# NOVACAB Facturation 0.8.138 — Harmonisation des boutons et sélections

## Corrections
- Le bouton « Encaisser » dans le tableau « Factures à encaisser » utilise désormais le même langage visuel que les actions « Ouvrir » et « Avoir » : fond bleu très clair, texte bleu NOVACAB, bordure fine, coins arrondis, états hover/focus et état désactivé.
- Les cases de sélection des factures (en-tête et lignes) sont remplacées par des cases personnalisées cohérentes avec l'interface : coins arrondis, contour discret, coche blanche sur fond accent, survol et focus clavier visibles.
- Les comportements de sélection, de sélection globale et d'encaissement sont inchangés.

## Vérifications
- `npm run test:facturation` : 47 tests réussis, 0 échec.
- Transpilation JSX de `BillingPage.jsx` et `CollectionsPage.jsx` : aucune erreur.
- Le build Vite complet n'a pas été exécuté dans cet environnement.
- Aucune migration Supabase nécessaire.

# NOVACAB Facturation 0.8.139 — Boutons, préfixes facultatifs et édition des devis

## Modifications
- Le bouton « Réinitialiser » des filtres devis/factures utilise désormais le style secondaire NOVACAB, avec icône de remise à zéro, bordure, coins arrondis, états hover et focus clavier.
- Les préfixes devis, facture et avoir acceptent une valeur vide. Les champs affichent « Aucun préfixe » comme indication et n'imposent plus une valeur de repli à l'affichage.
- Les devis existants s'ouvrent directement dans l'éditeur avec l'action « Modifier » au lieu de basculer vers l'aperçu PDF.
- Le numéro du devis existant est correctement repris dans l'éditeur.
- L'enregistrement d'une modification conserve le statut existant du devis au lieu de le remettre automatiquement en brouillon.
- Les valeurs vides sont conservées comme chaînes vides ; le mécanisme de numérotation SQL utilise COALESCE et accepte donc le préfixe vide sans migration.

## Vérifications
- `npm run test:facturation` : 49 tests réussis, 0 échec.
- Transpilation TypeScript/JSX de `BillingPage.jsx` : réussie.
- Aucune migration Supabase nécessaire.
- Build Vite non exécuté dans cet environnement.

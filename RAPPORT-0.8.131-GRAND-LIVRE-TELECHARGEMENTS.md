# Rapport de livraison — NOVACAB Facturation 0.8.131

## Livré
Le nouvel onglet Grand livre client regroupe les factures et les règlements affectés. Chaque ligne propose un lien « Voir PDF » qui ouvre le document correspondant dans le rendu PDF existant de NOVACAB. Les filtres client et période sont disponibles. Le tableau calcule le débit, le crédit et le solde progressif.

Dans la liste Factures, des cases permettent de sélectionner les documents individuellement ou en bloc. L'export Excel reprend uniquement les factures sélectionnées. L'export PDF groupé ouvre une vue imprimable avec une page par facture ; l'utilisateur choisit « Enregistrer au format PDF » dans le navigateur. L'ouverture individuelle utilise toujours le PDF existant de NOVACAB.

## Vérifications
- `npm run test:facturation` : 38 tests réussis, 0 échec.
- Build Vite non exécuté : dépendances `node_modules` absentes de cet environnement.
- Aucune migration Supabase nécessaire.
- Les données du grand livre sont lues depuis `pilotage_invoices` et `pilotage_receipt_allocations`.

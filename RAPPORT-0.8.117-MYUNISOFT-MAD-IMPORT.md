# Rapport de livraison 0.8.117 — Import MyUnisoft

## Base
`NOVACAB-FACTURATION-AUTONOMIE-0_8_116(1).zip`

## Éléments ajoutés
- `apps/novacab-facturation/src/billing/myUnisoftMad.js`
- `apps/novacab-facturation/src/billing/MyUnisoftImportPanel.jsx`
- `apps/novacab-facturation/tests/myunisoft-mad.test.js`
- `supabase/migrations/20261218215000_novacab_myunisoft_mad_import.sql`

## Contrôles effectués
- Tests Node de facturation, d'isolation et du parseur MAD : 15 tests réussis.
- Vérification syntaxique du module MAD : `node --check`.
- Analyse syntaxique JSX/JS effectuée avec TypeScript sans émission de fichiers ; test de lecture d’une archive ZIP MAD déflatée avec PDF associé réussi. Compilation Vite non exécutée : dépendances du monorepo absentes (`vite: not found`) et tentative de réinstallation npm arrivée à expiration.
- Migration Supabase non appliquée : à exécuter après revue sur le projet cible.

## Sécurité / intégrité
- RLS sur les deux tables d'import avec isolation par `portefeuille_id`.
- Bucket privé avec lecture et écriture restreintes au portefeuille.
- Pas d'écrasement de `pilotage_invoices` ou des autres tables de facturation existantes.
- Les liens GED externes n'acceptent que le protocole HTTPS dans l'interface.

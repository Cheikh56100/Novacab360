# NOVACAB Facturation 0.8.134 — Nommage des exports

## Nommage
- Export PDF groupé : nom du client + mission + date (titre de la fenêtre d'impression, utilisé comme nom proposé par le navigateur).
- Export Excel sélectionné : même convention, extension `.xlsx`.
- Export Excel global : même convention calculée à partir des factures exportées.
- En cas de sélection multi-clients ou multi-missions, le nom indique `Selection-multi-clients` ou `Missions-multiples`; les dates extrêmes sont indiquées.

## Vérifications
- `npm run test:facturation` : 43 tests réussis, 0 échec.
- Archive contrôlée.
- Build Vite non exécuté (Vite/node_modules absents).

## Limite importante
Cette version ne prétend pas encore archiver ni réutiliser un PDF source définitif : le schéma actuel des factures conserve les données du document mais aucun chemin de PDF permanent n'a été confirmé. La mise en place d'un archivage PDF immuable dans Supabase Storage et l'assemblage des fichiers PDF originaux restent nécessaires avant de pouvoir garantir que les exports groupés sont des copies strictement identiques aux pièces initiales.

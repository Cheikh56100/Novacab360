# Novacab Process 0.6.334 — exclusion des dossiers archivés

- Ajout d'une règle commune `isOperationalNovacabClient` reconnaissant l'archivage administratif et les statuts d'archive, y compris les formes normalisées et les champs historiques.
- Les dossiers archivés sont exclus des listes de travail et des données opérationnelles transmises aux modules concernés.
- Les dossiers et leurs données historiques restent conservés dans le registre/archives.
- Test de non-régression ajouté pour l'exclusion des dossiers archivés.

Cette livraison prépare le comportement côté application. Les contrôles RLS/API en production et le déploiement restent à vérifier séparément.

## Validation de la livraison

Tests automatisés : Process 745 réussis, 0 échec, 1 ignoré ; Compta 524 réussis, 0 échec, 0 ignoré.

Build Vite non exécuté : la commande échoue car le binaire `vite` n’est pas présent (`vite: not found`). Aucun déploiement Supabase ou production n’a été effectué.

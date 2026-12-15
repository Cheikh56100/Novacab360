# Novacab Process 0.6.65 — sécurisation de l'ouverture des dossiers

## Évolutions
- Ajout d'une file dédiée « Demandes d’ouverture à valider » pour les utilisateurs dont le rôle figure parmi les approbateurs configurés.
- Les demandes en attente peuvent être ouvertes directement depuis cette file.
- La décision interne reste distincte de la signature de la lettre de mission et de la validation LCB-FT.

## Sécurité SQL
- Les fonctions de demande, de refus, de liste d'équipe et de création s'appuient désormais sur `public.is_super_admin()` pour reconnaître le super-administrateur global.
- Le contrôle de portefeuille n'est plus fondé uniquement sur `team.role`.
- Les rôles approbateurs configurés et la règle des quatre yeux restent appliqués.

## Migration
Après confirmation que la migration `20261222_pilotage_client_opening.sql` est déjà appliquée, exécuter une seule fois :
`supabase/migrations/20261223_pilotage_client_opening_scope_fix.sql`

Cette migration remplace uniquement quatre définitions de fonctions. Elle ne modifie ni ne supprime aucun prospect ou dossier client.

## Vérifications
- Tests Node : à exécuter avec `npm test`.
- Build Vite : à exécuter avec `npm run build`.
- Aucun appel de création réelle n'est lancé par cette livraison.

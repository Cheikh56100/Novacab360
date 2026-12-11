# Changelog — NOVACAB 360 0.6.0

## Ajouts
- Audit statique de la matrice des rôles et des habilitations Process / Compta.
- Distinction documentée entre rôle métier `super_admin` et propriétaire de plateforme `process_platform_owners`.
- Inventaire des permissions actuelles : périmètre dossiers, Administration & Direction, budgets, paramètres, LCB-FT confidentiel et gestion des rôles.
- Proposition de permissions canoniques et liste de tests de non-régression à réaliser.

## Validation
- `npm run test:core` : 21 tests réussis, 0 échec.
- Aucun SQL exécuté sur la base Supabase distante ; aucun droit de production modifié.

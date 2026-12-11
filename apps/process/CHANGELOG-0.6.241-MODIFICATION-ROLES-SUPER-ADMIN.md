# Novacab Process 0.6.241 — Modification des rôles par le propriétaire de plateforme

## Nouveautés
- Ajout d'une action « Modifier les rôles » dans la liste Plateforme > Utilisateurs.
- Sélection de 1 à 3 rôles cumulés parmi les rôles métier autorisés.
- Le premier rôle sélectionné est enregistré comme rôle principal.
- Ajout du rôle « Gestionnaire de paie » et suppression des options non reconnues `associe` et `direction`.
- Le rôle `super_admin` ne peut être ni attribué ni modifié depuis cet écran.
- Ajout d'une RPC SECURITY DEFINER dédiée, qui vérifie le propriétaire de plateforme et journalise les changements.
- Exception ciblée dans `enforce_team_role_permissions()` : uniquement la modification de `role` et `roles` par la RPC propriétaire. Les autres champs et les protections existantes restent protégés.
- Limitation de l'interface d'invitation à trois rôles, conformément aux règles de la base.

## Fichiers principaux
- `src/platform/PlatformPage.jsx`
- `src/platform/platformApi.js`
- `supabase/migrations/20270118_process_platform_update_user_roles.sql`

## Hors périmètre
- Aucune modification de Novacab Compta.
- Aucune modification des politiques RLS métier.
- Aucune modification des anciennes Edge Functions d'invitation.
- Aucune migration exécutée automatiquement.

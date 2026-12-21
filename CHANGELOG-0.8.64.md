# NOVACAB 360 — 0.8.64

## Sécurité des habilitations
- Ajout d’un trigger serveur sur `team` qui empêche les administrateurs de cabinet de promouvoir un membre en Super Admin, de rattacher directement un compte Auth existant ou de déplacer un membre vers un autre cabinet.
- Les opérations des Edge Functions de confiance utilisant `service_role` restent compatibles avec les invitations.
- Le Super Admin conserve la gestion complète de la plateforme.
- La policy UPDATE de `team` empêche aussi l’attribution de `super_admin` dans la colonne `roles`.

## Vérifications
- Suite complète : 1 461 tests réussis, 1 ignoré, 0 échec (1 462 tests).
- Migrations appliquées et règles RLS relues dans Supabase.
- Transpilation JSX : 0 diagnostic.
- Build Vite non exécuté : dépendances de build absentes. Voir `docs/NOVACAB-SECURITY-REVIEW-0.8.64.md`.

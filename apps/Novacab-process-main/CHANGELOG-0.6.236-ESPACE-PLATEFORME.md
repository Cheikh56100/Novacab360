# Novacab Process 0.6.236 — Espace Plateforme

## Ajouts
- Ajout d'un espace Plateforme réservé aux utilisateurs explicitement inscrits comme propriétaires dans `process_platform_owners`.
- Ajout des vues en lecture seule : Vue d'ensemble, Cabinets, Utilisateurs, Contrôles, État technique et Audit.
- Ajout d'un journal append-only alimenté par les fonctions SQL de consultation et à chaque ouverture de l'espace.
- Ajout d'une migration additive préfixée `process_platform_` et d'un script SQL séparé pour l'enregistrement manuel du premier propriétaire.
- Ajout de tests de permissions, de routage et de contrôles statiques SQL.

## Sécurité et limites
- Le rôle historique `team.role = 'super_admin'` conserve exactement son comportement cabinet ; il ne donne pas accès à l'espace Plateforme.
- Aucune table partagée, policy RLS existante ou fonction existante n'est modifiée. Aucune migration n'est exécutée par la livraison.
- L'espace est strictement en lecture seule. Les invitations, changements de rôles et suspensions nécessitent des écritures dans les tables partagées `team`/`auth` et feront l'objet d'une version ultérieure, à valider explicitement avant toute évolution.
- Le contrôle d'authentification renforcée `aal2` pourra être ajouté dans `process_platform_assert_owner()` sans modifier les fonctions de consultation.
- Le premier propriétaire doit être ajouté manuellement via `supabase/process_platform_first_owner.sql`, après remplacement de l'UUID réservé et après diagnostic de la base partagée.

## Déploiement
- Ne pas appliquer la migration avant lecture et comparaison du diagnostic Supabase partagé.
- La présence d'une migration dans le dépôt ne prouve pas qu'elle a été appliquée.

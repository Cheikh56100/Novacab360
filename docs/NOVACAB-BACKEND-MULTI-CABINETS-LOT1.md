# NOVACAB 360 — Backend multi-cabinets, lot 1

## Base Supabase
Projet existant conservé : `Pilotage Cabinet comptable` (PostgreSQL 17, région eu-west-1). Aucun nouveau projet ni branche n'a été créé.

## Socle déjà présent
- `portefeuilles` : cabinets.
- `team` : membres et rôles.
- `cabinet_subscriptions` : abonnement par cabinet.
- `cabinet_product_states` : état de modules métier.
- `process_platform_*` : administration/invitations historiques.
- RLS activée sur les 208 tables publiques recensées lors de l'audit initial.

## Ajouts de ce lot
- `novacab_platform_families` : catalogue des familles.
- `novacab_platform_software` : catalogue des logiciels NOVACAB et statut de cycle de vie.
- `novacab_cabinet_software_access` : activation d'un logiciel par le Super Admin pour un cabinet.
- `novacab_team_software_access` : dérogation individuelle par collaborateur, gérée par l'admin du cabinet dans le périmètre accordé.
- Fonctions privées `private.novacab_*` pour vérifier l'identité, l'appartenance, le rôle admin et l'accès effectif à un logiciel.
- RLS sur les quatre tables, accès Data API explicitement accordés à `authenticated`, sans accès `anon`.

## Catalogue initial
Familles : Gestion comptable, Gestion financière, Solutions bancaires, Automatisation, Gestion documentaire.
Logiciels : NOVACAB Process, NOVACAB Compta, Encaissement, OFX Bridge, Auto-Saisie, Révision, Paperasse.

## Préservation des accès existants
Les logiciels Process, Compta et OFX Bridge ont été pré-activés uniquement pour les cabinets disposant déjà d'un abonnement `active` ou `trialing` au moment de la migration. Les autres cabinets et logiciels restent désactivés par défaut. Aucune ligne de données métier existante n'a été modifiée.

## Vérifications
- RLS activée sur les 4 nouvelles tables, 4 politiques par table.
- Le Super Admin est reconnu par la fonction privée.
- L'admin du cabinet voit les 5 familles et 7 logiciels du catalogue.
- L'accès effectif du cabinet actif est vrai pour Process, Compta et OFX Bridge.
- L'accès effectif à Auto-Saisie, encore planifié, est faux.
- Test d'ajout temporaire d'une dérogation collaborateur exécuté puis annulé par rollback.
- Un défaut de portée dans une première policy (comparaison d'une colonne à elle-même) a été détecté, corrigé par la migration `20261216192122`, puis durci par `20261216192150`.
- Aucun finding critique Supabase après application.

## Limites / lot suivant
- Raccorder le portail aux nouvelles tables pour lire le catalogue et les droits réels.
- Brancher les actions Super Admin d'activation par cabinet et les actions d'admin cabinet pour les droits individuels.
- Appliquer `private.novacab_has_software_access(slug)` aux tables métier correspondant à chaque logiciel, après cartographie table par table. À ce stade, le moteur d'accès catalogue est en place mais les politiques RLS des 208 tables métier n'ont pas toutes été étendues par logiciel.
- Les rubriques de gestion existantes ne sont pas encore des workflows CRUD complets.
- Les contrôles Supabase signalaient déjà une alerte sur la protection des mots de passe compromis désactivée et un ensemble d'alertes SECURITY DEFINER préexistantes ; elles nécessitent un audit ciblé distinct et ne sont pas neutralisées en bloc.

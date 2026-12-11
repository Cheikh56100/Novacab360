# Novacab Normal 0.5.0 — Production comptable et passerelles métiers

> Restructuration en cours : voir `ETAPE-3-RESTRUCTURATION-NORMAL.md` (menu, révision, suivi fusionné, décisions à valider).

Novacab Compta est l’application de production comptable du cabinet. Novacab Process reste l’application d’administration et de pilotage. Les deux applications utilisent le même projet Supabase et le même référentiel de clients.

## Organisation de la navigation

Production comptable : Mon espace, portefeuille clients, Planning & Échéances, Révision comptable, TVA & Fiscalité, Social, Juridique, Temps & Activité, Suivi des dossiers et alertes. Les rubriques Suivi de production, Bilans & Liasses fiscales et Documents & Pièces comptables sont retirées (interfaces seules, tables conservées).

La rubrique **PASSERELLES MÉTIERS** reprend les sept entrées de Novacab Process :

1. Outils administratifs — dont le suivi et les procédures EBICS ;
2. Suivi documents clients ;
3. Création de clients ;
4. Suivi des dépôts de bilans ;
5. Reprises de dossiers ;
6. Fin de missions ;
7. AGE / AGO.

Les anciennes entrées de premier niveau « Demandes à l’administration », « Suivi EBICS » et « AGE / AGO » ont été retirées du menu de Novacab Compta. Leurs fonctions qui sont dans la passerelle sont accessibles depuis les modules repris de Process.

## Architecture et synchronisation

- `src/novacabBridge.js` et `src/novacabMapping.js` chargent le référentiel partagé en réutilisant la logique de lecture de Novacab Process.
- Les passerelles sont alimentées par les données clients et le profil chargés depuis le même Supabase.
- Le chargement des clients de Novacab Compta est paginé par lots de 500 ; il n’est plus plafonné à 1 000 dossiers.
- Les modules de passerelle conservent leurs tables métier Process : reprises, fins de mission, AGE/AGO, suivi des bilans, lettres de mission, EBICS et documents clients.
- Les composants réutilisés écrivent dans les tables métier prévues par Process ; aucun nouveau référentiel client parallèle n’est créé.

## Migrations Supabase

Les migrations historiques nécessaires aux passerelles ont été placées dans `supabase/process-migrations-reference/`. Ce dossier est volontairement séparé de `supabase/migrations/` : Supabase CLI ne les applique donc pas automatiquement.

**Ne pas exécuter ces migrations en bloc sur la base partagée.** Novacab Process utilise déjà cette base ; les tables et fonctions peuvent donc être déjà présentes. Avant toute intervention, comparer les migrations de référence avec l’historique réel de `supabase_migrations.schema_migrations` et vérifier les tables, fonctions RPC, buckets Storage et politiques RLS. N’appliquer que les éléments réellement manquants, dans l’ordre de dépendance, après sauvegarde et test en préproduction.

La migration AGE/AGO et les autres migrations déjà présentes dans `supabase/migrations/` de Novacab Compta sont conservées.

## Installation

1. Copier `.env.example` vers `.env.local`.
2. Renseigner exactement les mêmes `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY` que Novacab Process.
3. Installer les dépendances avec `npm install`.
4. Démarrer avec `npm run dev`.

## Contrôles

- `npm test` : tests Node des règles métier de Novacab Compta.
- `npm run build` : compilation Vite à effectuer dans un environnement où les dépendances npm sont installées.
- Les tests de connexion, RLS et opérations d’écriture doivent être effectués sur le Supabase de préproduction avant mise en service.

## Sécurité et périmètre

Les règles de rôles et de droits déjà configurées par le cabinet sont conservées. Cette étape ne les redéfinit pas. Les politiques RLS Supabase restent l’autorité d’accès aux données.

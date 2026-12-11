# Évolution 0.6.113 — Synchronisation Novacab → Novacab Process : facturation électronique

## Périmètre
- Transmission immédiate des dossiers, même incomplets.
- Novacab reste la source des informations saisies par les comptables.
- Novacab Process conserve les champs de suivi administratif.
- Aucun transfert du bloc `facturationElectronique.acces` (URL, identifiant, mot de passe, notes d'accès).
- Aucun traitement du FEC.

## Mise en place Supabase
Appliquer après les migrations FE existantes :
1. `20261228_pilotage_administration_fe_followup.sql`
2. `20261229_pilotage_fe_pa_client_choice.sql`
3. `20270102_pilotage_fe_novacab_sync.sql`

La dernière migration ajoute les colonnes `source_*`, installe le trigger sur `public.clients` et effectue une reprise initiale des clients existants. Elle conserve les champs administratifs déjà saisis.

## Droits
- Lecture : membres actifs du portefeuille selon la politique existante.
- Écriture des champs administratifs : rôle `admin` ou `super_admin` uniquement, vérifié par RLS.
- Le déclencheur de synchronisation est exécuté côté base et ne dépend pas de l'ouverture de Novacab Process.

## Contrôle
Les tests unitaires du projet passent (363 réussis, 1 ignoré). La compilation Vite n'a pas pu être exécutée dans cet environnement car les dépendances npm ne sont pas installées.

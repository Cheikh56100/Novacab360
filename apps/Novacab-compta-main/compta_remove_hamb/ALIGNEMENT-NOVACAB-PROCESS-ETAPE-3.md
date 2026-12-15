# Étape 3 — Reprise des passerelles métiers de Novacab Process

## Livré dans cette étape

- Reprise de la navigation **PASSERELLES MÉTIERS** avec les sept intitulés exacts : Outils administratifs, Suivi documents clients, Création de clients, Suivi des dépôts de bilans, Reprises de dossiers, Fin de mission, AGE / AGO.
- Branchement des vrais composants métier issus de Novacab Process 0.6.195, et non de simples pages de présentation.
- EBICS est inclus dans Outils administratifs, via le module Process `EbicsPage`.
- Retrait du menu de premier niveau des anciennes entrées « Demandes à l’administration », « Suivi EBICS » et « AGE / AGO » de Novacab Compta, ainsi que du code des trois anciennes vues sommaires.
- Réutilisation du `novacabBridge` et du mapping de Process pour charger le référentiel clients commun depuis Supabase.
- Pagination du chargement du portefeuille Novacab Compta par lots de 500, sans plafond fixe de 1 000 clients.
- Conservation des modules de production propres à Novacab Compta.
- Conservation des règles de droits existantes : aucun changement demandé aux profils ou aux politiques d'accès.

## Fichiers repris

Les composants proviennent des répertoires Process `administration`, `procedures`, `engagement`, `documentary`, `clients`, `bilans`, `takeover`, `closure`, `ageAgo` et `utils`, ainsi que des utilitaires de mapping et de passerelle. Les imports Supabase pointent sur le `src/supabase.js` de Novacab Compta afin de partager la configuration existante.

## Synchronisation

Les pages utilisent les tables et RPC métiers existants de Process dans le même projet Supabase. Le chargement de référence utilise la session authentifiée et respecte les politiques RLS. Les opérations d'écriture restent celles des modules Process repris. Aucun script de copie ou de migration de données client n'a été exécuté.

## Migrations

Les migrations Process identifiées comme dépendances des modules sont conservées à titre de référence dans `supabase/process-migrations-reference/`. Elles ne sont pas dans le dossier actif `supabase/migrations/` pour éviter de rejouer à l'aveugle des migrations sur le Supabase déjà utilisé par Process. Vérifier leur état dans la base réelle avant toute application.

## Validation réalisée

- Contrôle statique des imports relatifs : aucune dépendance locale manquante détectée.
- `npm test` : 27 tests réussis, 0 échec.
- `npm run build` non exécuté avec succès : l'environnement de travail ne disposait pas des dépendances Vite installées et l'installation npm n'a pas pu aboutir dans cet environnement. Il reste donc à lancer le build dans l'environnement de développement du cabinet.
- Aucune connexion au projet Supabase réel n'a été effectuée ; le comportement RLS et les opérations d'écriture restent à vérifier en préproduction.

## À contrôler avant mise en production

1. Vérifier que les migrations référencées sont déjà appliquées sur le Supabase partagé.
2. Tester l'ouverture des sept modules avec un compte comptable réel.
3. Tester la lecture des clients, l'EBICS, la création d'un client, les reprises, les fins de mission et les mises à jour AGE/AGO.
4. Vérifier que les modifications sont visibles dans Novacab Process.
5. Vérifier les politiques RLS avec plusieurs profils du cabinet.

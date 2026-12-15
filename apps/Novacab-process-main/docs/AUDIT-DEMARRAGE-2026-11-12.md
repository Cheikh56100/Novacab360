# Démarrage de la refonte Pilotage — audit du 12 novembre 2026

## État initial observé

- Application React 18 / Vite 5, version déclarée 0.6.39.
- Authentification Supabase et passerelle de lecture vers `clients` et `team` dans `src/novacabBridge.js`.
- La passerelle lit la ligne `team` du compte courant et respecte les politiques RLS pour `clients` ; elle ne modifie pas les tables partagées.
- Les modules LCB-FT, lettres de mission, maintien, reprise et fin de mission sont présents dans le code.
- Les écrans facturation et encaissements sont encore importés et présents dans la navigation de `src/main.jsx`.
- Une ancienne page `src/missions/MissionsPage.jsx` et son test subsistent dans le dépôt, alors que l'entrée de navigation a disparu : cela explique l'échec isolé du test `missions.test.js` qui attend encore l'ancien import.
- Exécution locale de `node --test` : 176 tests, 175 réussis, 1 échec (test d'intégration ancien module Missions).
- `npm run build` n'a pas pu démarrer dans cet environnement : exécutable Vite indisponible (`sh: vite: not found`). Ce résultat ne constitue pas un diagnostic de compilation du code.

## Première livraison technique

Ajout de `supabase/migrations/20261210_pilotage_procedure_engine.sql` et de `docs/PROCEDURE-ENGINE-PHASE-1.md`.

La migration crée un modèle générique en cinq tables, avec RLS portefeuille et journal d'événements append-only. Elle ne touche pas aux tables partagées Novacab et ne migre aucune donnée existante.

## Points à vérifier avant application

1. Comparer le journal réel des migrations Supabase à la série de fichiers du dépôt.
2. Faire une sauvegarde avant application.
3. Valider la migration sur un projet de test, notamment les politiques RLS pour un collaborateur, un responsable de portefeuille et un super administrateur.
4. Contrôler les types réels de `team.portefeuille_id` et des identifiants clients sur la base cible.
5. Ne pas exécuter la migration historique `20261202_remove_pilotage_missions.sql` sans confirmation de son état d'application et des usages réels.

## Hors périmètre de cette première livraison

Aucune migration n'a été exécutée sur Supabase. Aucune donnée n'a été modifiée. Les écrans facturation/encaissements ne sont pas encore retirés de l'interface. Le raccordement des passerelles existantes au nouveau moteur sera fait dans une phase séparée, après validation du schéma et des autorisations.

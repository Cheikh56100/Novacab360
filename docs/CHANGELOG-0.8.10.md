# NOVACAB 360 — Changelog 0.8.10

## Workflows partagés dans NOVACAB CORE

- Création du package `@novacab/workflows`.
- Centralisation des quatre types d'affectation de dossier, de la lecture des clés historiques, de la validation de saisie des transitions et de la construction du payload de transfert.
- Mutualisation du client API de délégation nominative et révocable ; Process et Compta utilisent désormais une façade identique.
- Centralisation des motifs, catégories, initiatives et statuts de fin de mission, y compris les alias historiques nécessaires à l'affichage des dossiers existants.
- Les règles serveur de portefeuille, de passation, de validation indépendante, de date d'effet et d'historique restent dans les RPC Supabase.

## Audit et correction de la traçabilité des fins de mission

L'audit a identifié que la création/modification d'une fin de mission et l'insertion de son événement historique étaient deux requêtes séparées. La suppression logique faisait également deux requêtes distinctes. Un incident entre les deux pouvait laisser un journal incomplet ou incohérent.

La migration `20261211_novacab360_atomic_fin_mission_workflows.sql` ajoute :

- `pilotage_save_fin_mission` : création ou modification, vérification du membre actif et du portefeuille, contrôle du client lié, validation de la structure JSON et écriture du journal dans la même transaction ;
- `pilotage_archive_fin_mission_request` : archivage logique et événement `deleted` atomiques, avec verrouillage de la ligne après contrôle d'accès ;
- retrait des droits directs `INSERT`/`UPDATE` sur la table des fins de mission et `INSERT` sur le journal aux rôles API ; les opérations passent par les RPC.

Le changement de statut et l'archivage/restauration du client restent effectués par `pilotage_update_fin_mission_status`, qui verrouille la mission et le client, met à jour le statut, synchronise le registre client et écrit l'événement dans une même transaction.

## Contrôles de sécurité confirmés dans les sources

- Transition : le repreneur confirme la passation ; les mouvements sensibles et groupés attendent une validation distincte ; le demandeur ne peut pas valider sa propre transition ; l'application contrôle l'affectation précédente sous verrou et ajoute l'historique.
- Suppression définitive client : demande et approbation séparées ; le demandeur ne peut pas être le valideur ; approbateur limité aux rôles habilités et au portefeuille ; suppression physique appelée dans la transaction d'approbation.
- Fin de mission : le contenu confidentiel d'une éventuelle déclaration de soupçon est exclu du document exporté ; seuls les éléments administratifs non confidentiels de clôture sont présentés.
- Les fonctions de l'interface ne remplacent jamais les contrôles Supabase/RLS/RPC.

## Vérifications

- CORE : 50 réussis, 0 échec.
- Process : 766 réussis, 1 ignoré, 0 échec.
- Compta : 320 réussis, 0 échec.
- Total : **1 136 réussis, 1 ignoré, 0 échec**.
- Archive ZIP testée avec `unzip -t`.
- Inventaire : Process 872 fichiers, Compta 580, 165 chemins communs, 107 identiques, 58 divergents.
- Builds Vite non exécutés dans cet environnement ; aucun test fonctionnel avec un compte réel n'a été réalisé.
- La migration est incluse dans l'archive source mais **n'a pas été appliquée à Supabase**. Aucun déploiement applicatif n'a été effectué.

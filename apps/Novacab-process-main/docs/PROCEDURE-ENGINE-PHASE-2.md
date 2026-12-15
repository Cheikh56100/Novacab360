# Moteur de procédures — Phase 2 : interface opérationnelle

## Livré dans cette phase
- Entrée « Procédures clients » dans la navigation.
- Liste filtrable par statut et recherche client/intitulé.
- Indicateurs : total, en cours, en retard, terminées.
- Création d'une procédure rattachée à un client du référentiel Novacab.
- Initialisation des étapes depuis un modèle actif.
- Détail d'une procédure et mise à jour des statuts d'étapes.
- Historique des créations et changements de statut via `pilotage_procedure_events`.
- Calcul pondéré de progression sur les étapes obligatoires.

## Modèles de démarrage
La migration `20261211_pilotage_procedure_templates_seed.sql` ajoute des modèles par portefeuille : EBICS, Box, facturation électronique, reprise, fin de mission, engagement et maintien annuel. Elle ne modifie pas les tables partagées.

## Déploiement
1. Sauvegarder la base.
2. Vérifier le journal des migrations et l'état réel des cinq tables moteur.
3. Si la migration moteur n'est pas appliquée, appliquer d'abord `20261210_pilotage_procedure_engine.sql`.
4. Appliquer ensuite `20261211_pilotage_procedure_templates_seed.sql`.
5. Tester avec deux utilisateurs de portefeuilles différents et un super administrateur.
6. Vérifier création, progression, historique et accès inter-portefeuilles.

Aucune migration n'est exécutée automatiquement par l'application. La facturation et les encaissements restent dans le code historique mais ne sont plus exposés dans la navigation principale.

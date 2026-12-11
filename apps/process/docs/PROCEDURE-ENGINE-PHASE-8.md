# Phase 8 — procédure EBICS

Le modèle EBICS comporte désormais cinq étapes obligatoires :
1. Récupérer le RIB auprès du client.
2. Préparer le mandat EBICS.
3. Obtenir la signature du client et de l’expert-comptable.
4. Envoyer le mandat signé à la banque.
5. Confirmer l’activation de l’EBICS.

La migration `20261215_pilotage_ebics_workflow_update.sql` met à jour les modèles EBICS existants dans chaque portefeuille. Elle ne modifie pas les étapes des procédures clients déjà créées : celles-ci conservent leur historique.

À appliquer après les migrations du moteur de procédures (`20261210` et migrations dépendantes), uniquement après vérification du journal des migrations et sauvegarde Supabase. Cette migration n’a pas été exécutée sur la base distante.

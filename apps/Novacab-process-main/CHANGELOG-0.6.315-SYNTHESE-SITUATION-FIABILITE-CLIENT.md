# Novacab Process 0.6.315 — Synthèse de la situation et fiabilité client

## Évolutions
- Remplacement de l’ancienne évaluation succincte du dirigeant par une fiche structurée de situation globale du client.
- Ajout des critères relatifs au dirigeant, à l’organisation administrative et au relais administratif, à l’autonomie, à la transmission comptable, à la qualité des pièces et à la réactivité.
- Suivi séparé des honoraires du cabinet, de l’URSSAF, de la retraite complémentaire (dont Malakoff Humanis), de la mutuelle/prévoyance, des autres caisses, de la TVA, de l’IS, de la CFE, des autres taxes, des déclarations et du paiement des salaires.
- Ajout de l’état de santé financière, de la relation avec le cabinet et d’une appréciation humaine du CDM avec évaluateur et commentaire.
- Calcul d’un indice sur 5 : 85 % de critères factuels et 15 % d’appréciation du CDM lorsque les deux composantes sont renseignées. Les critères non renseignés sont exclus du calcul ; « Non concerné » est neutre et « Non vérifié » reste incomplet. Le taux de renseignement accompagne toujours la note.
- Dans Process, enrichissement de la Synthèse de la situation des clients avec une lecture portefeuille des principales dimensions, de la note et de son taux de renseignement.

## Données et déploiement
- Les informations sont enregistrées dans `pilotage_client_profiles.relationship.healthProfile`, champ JSONB déjà existant et partagé entre Process et Compta.
- Aucune migration SQL supplémentaire n’est nécessaire.
- Les champs historiques de la fiche sont conservés dans le même objet ; les nouvelles informations complètent la structure existante.

## Vérifications
- Tests automatisés : voir les résultats de validation fournis avec cette livraison.
- Vérification syntaxique JSX effectuée sur les composants modifiés.
- Le build Vite n’a pas pu être exécuté dans l’environnement de préparation, les dépendances `node_modules` n’étant pas installées et le cache npm hors ligne étant incomplet.

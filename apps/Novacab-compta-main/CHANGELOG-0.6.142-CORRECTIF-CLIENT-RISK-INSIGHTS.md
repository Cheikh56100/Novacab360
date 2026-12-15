# Novacab Compta 0.6.142 — Correctif module de fiabilité client

- Ajout de `src/clients/clientRiskInsights.js`, importé par `ClientHealthProfileSection.jsx` mais absent de l’archive 0.6.141.
- Le module fournit `getClientRiskFactors` et les fonctions d’analyse des risques client utilisées par la synthèse.
- Aucun changement de base de données ni migration SQL requis.
